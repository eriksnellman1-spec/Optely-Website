-- =============================================================================
-- 0021 – Uppföljningssamtal mellan Smartlead-mejlen för bolag (beslut 2026-12-03).
--   Sekvensen: mejl dag 1 → samtal dag 3–5 → mejl dag 6 → samtal dag 9 + sms → sista mejl dag 14.
--   Mejlen skickas av Smartlead. När appen får "skickat" för mejl 1 läggs ett samtal på första
--   ringdagen från dag 3, och för mejl 2 på första ringdagen från dag 9 (med sms-text att skicka
--   från telefonen). Eriks regel: hinner nästa mejl gå innan samtalet är ringt tas det gamla
--   samtalet bort ur kön. Ej svar = nytt försök nästa ringtid tills nästa mejl går.
--   Andra utfall (t.ex. Ring senare) gör samtalet till ett vanligt samtal som ligger kvar.
--   Bolag utan telefonnummer får inga samtal. Svar stoppar allt som förut (handle_reply).
-- Kräver 0001–0020. Idempotent – säker att köra igen.
-- =============================================================================

alter table public.tasks add column if not exists coldmail_step smallint check (coldmail_step between 1 and 3);
comment on column public.tasks.coldmail_step is
  'Samtal som följer Smartlead-mejl nr N (1 eller 2). Tas bort när nästa mejl skickas. null = vanligt samtal.';

-- Sms-text till samtalet efter mejl 2 (redigeras i Företagshjärnan → Mejlmallar).
insert into public.context_entries (kind, slug, title, content, sort_order) values
  ('template', 'sms-sekvens-dag-9', 'SMS: efter samtalet dag 9 (kall e-post)',
$md$Hej {{förnamn}}! Erik här. Jag har skickat ett par mejl och försökte ringa dig i dag. Svara gärna här om det låter intressant, så hör jag av mig när det passar dig. /Erik$md$, 305)
on conflict (slug) do nothing;

-- Smartlead har skickat mejl nr p_step till bolaget: städa bort samtal från tidigare mejl och lägg nästa.
create or replace function public.coldmail_followup_after_sent(
  p_company uuid, p_contact uuid, p_step int, p_at timestamptz
)
returns uuid
language plpgsql
as $$
declare
  c public.companies%rowtype;
  v_contact uuid;
  v_phone text;
  v_sent date := (p_at at time zone 'Europe/Helsinki')::date;
  v_due timestamptz;
  v_sms text;
  v_id uuid;
begin
  -- Eriks regel: ett samtal som inte hunnits före nästa mejl tas bort ur kön.
  update public.tasks set status = 'skipped', completed_at = now()
   where company_id = p_company and status = 'open' and type = 'call'
     and coldmail_step is not null and coldmail_step < p_step;

  if p_step not in (1, 2) then
    return null;
  end if;

  select * into c from public.companies where id = p_company;
  if not found or c.do_not_contact or c.status <> 'in_sequence' then
    return null;
  end if;
  -- Bara ett öppet samtal per bolag: ett samtal Erik själv lagt (t.ex. Ring senare) får ligga kvar.
  if exists (select 1 from public.tasks where company_id = p_company and status = 'open' and type = 'call') then
    return null;
  end if;

  v_contact := coalesce(p_contact, c.sequence_contact_id,
    (select k.id from public.contacts k where k.company_id = c.id and not k.do_not_contact
      order by k.is_primary desc, k.created_at limit 1));
  select coalesce(nullif(trim(k.phone), ''), nullif(trim(c.phone), '')) into v_phone
    from (select 1) x left join public.contacts k on k.id = v_contact;
  v_phone := coalesce(v_phone, nullif(trim(c.phone), ''));
  if v_phone is null then
    return null;
  end if;

  -- Mejl 1 dag 1 → samtal första ringdagen från dag 3. Mejl 2 dag 6 → första ringdagen från dag 9.
  v_due := public.helsinki_at(
    public.next_channel_date('phone', v_sent + case when p_step = 1 then 1 else 2 end),
    coalesce(public.ringpass_setting('am'), '09:00'));

  if p_step = 2 then
    select 'Sms om du inte når dem (skicka från telefonen):' || E'\n'
           || trim(public.fill_template(e.content, v_contact, c.id))
      into v_sms
      from public.context_entries e where e.slug = 'sms-sekvens-dag-9';
  end if;

  insert into public.tasks (type, title, description, priority, company_id, contact_id, due_at, coldmail_step)
  values ('call',
          case when p_step = 1 then 'Samtal efter mejl 1: ' else 'Samtal efter mejl 2 + sms: ' end || c.name,
          v_sms, 2, c.id, v_contact, v_due, p_step)
  returning id into v_id;
  return v_id;
end;
$$;

-- Utfall på samtal efter Smartlead-mejl. Ej svar: nytt försök nästa ringtid, samtalet följer
-- fortfarande mejlet (tas bort när nästa mejl går). Inga sms eller sista mejl från appen – det sköter Smartlead.
-- Övriga utfall: samtalet blir ett vanligt samtal och hanteras av den ordinarie logiken.
do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                  where n.nspname = 'public' and p.proname = 'apply_call_outcome_base') then
    alter function public.apply_call_outcome(uuid, text, text, boolean, jsonb) rename to apply_call_outcome_base;
  end if;
end $$;

create or replace function public.apply_call_outcome(
  p_task_id uuid,
  p_outcome text,
  p_notes text default null,
  p_voicemail boolean default false,
  p_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
as $$
declare
  t public.tasks%rowtype;
  c public.companies%rowtype;
  v_contact uuid;
begin
  select * into t from public.tasks where id = p_task_id for update;
  if found and t.status = 'open' and t.coldmail_step is not null and t.company_id is not null then
    if p_outcome = 'no_answer' then
      select * into c from public.companies where id = t.company_id;
      v_contact := coalesce(t.contact_id, c.sequence_contact_id,
        (select k.id from public.contacts k where k.company_id = c.id order by k.is_primary desc, k.created_at limit 1));
      insert into public.calls (company_id, contact_id, task_id, outcome, notes)
      values (c.id, v_contact, t.id,
              (case when p_voicemail then 'voicemail' else 'no_answer' end)::public.call_outcome,
              nullif(trim(p_notes), ''));
      update public.companies set last_call_at = now() where id = c.id;
      update public.tasks set due_at = public.next_call_slot(now()) where id = t.id;
      return jsonb_build_object('email_ids', '[]'::jsonb);
    end if;
    update public.tasks set coldmail_step = null where id = t.id;
  end if;
  return public.apply_call_outcome_base(p_task_id, p_outcome, p_notes, p_voicemail, p_payload);
end;
$$;

-- Loggar Smartlead-händelser (som i 0020) och lägger uppföljningssamtalen när ett bolagsmejl gått.
create or replace function public.log_coldmail_event(p jsonb)
returns jsonb
language plpgsql
as $$
declare
  v_event text := lower(coalesce(p ->> 'event', ''));
  v_email text := lower(nullif(trim(p ->> 'email'), ''));
  v_bid text := nullif(trim(p ->> 'business_id'), '');
  v_at timestamptz := coalesce(nullif(p ->> 'occurred_at', '')::timestamptz, now());
  v_step int := greatest(coalesce(nullif(p ->> 'step', '')::int, 1), 1);
  v_key text;
  v_company uuid;
  v_contact uuid;
  v_blocked boolean;
  v_email_id uuid;
  v_id uuid;
  v_partner uuid;
begin
  if v_event not in ('sent', 'reply', 'bounce', 'unsubscribe') then
    return jsonb_build_object('ok', false, 'reason', 'unknown_event');
  end if;

  if v_email is not null then
    select k.id, k.company_id into v_contact, v_company
      from public.contacts k where lower(k.email) = v_email
     order by k.is_primary desc, k.created_at limit 1;
  end if;
  -- Partner: hitta partnern (adress, domän, webben i anteckningen). Ett svar i en kampanj vars namn
  -- börjar med "Partner" skapar partnern om den inte finns. Skickade mejl skapar ingen partner.
  if v_company is null and v_email is not null then
    v_partner := public.coldmail_find_partner(v_email);
    if v_partner is null and v_event = 'reply' and coalesce(p ->> 'campaign_name', '') ilike 'partner%' then
      insert into public.partners (name, type, contact_name, email, notes, sequence_status)
      values (coalesce(nullif(trim(p ->> 'company_name'), ''),
                       nullif(trim(concat_ws(' ', nullif(trim(p ->> 'first_name'), ''), nullif(trim(p ->> 'last_name'), ''))), ''),
                       v_email),
              'other',
              nullif(trim(concat_ws(' ', nullif(trim(p ->> 'first_name'), ''), nullif(trim(p ->> 'last_name'), ''))), ''),
              v_email,
              'Skapad när partnern svarade i Smartlead-kampanjen "' || (p ->> 'campaign_name') || '". Kontrollera bolag och typ.',
              'svar')
      returning id into v_partner;
    end if;
    if v_partner is not null then
      if v_event = 'sent' then
        insert into public.partner_emails (partner_id, direction, external_id, to_addresses, subject, occurred_at)
        values (v_partner, 'sent',
                coalesce(nullif(trim(p ->> 'message_id'), ''), 'coldmail:' || coalesce(p ->> 'campaign', '') || ':' || v_email || ':' || v_step),
                array[v_email], nullif(trim(p ->> 'subject'), ''), v_at)
        on conflict (partner_id, external_id) do nothing;
      elsif v_event = 'reply' then
        insert into public.partner_emails (partner_id, direction, external_id, from_address, subject, occurred_at)
        values (v_partner, 'received', 'coldmail-reply:' || v_email || ':' || extract(epoch from v_at)::bigint,
                v_email, nullif(trim(p ->> 'subject'), ''), v_at)
        on conflict (partner_id, external_id) do nothing;
      elsif v_event = 'unsubscribe' then
        update public.partners set sequence_status = 'avslutad', sequence_step = null, sequence_due = null
         where id = v_partner;
      end if;
      return jsonb_build_object('ok', true, 'matched', true, 'partner_id', v_partner);
    end if;
  end if;

  if v_company is null and v_bid is not null then
    select c.id into v_company from public.companies c where c.business_id = v_bid;
  end if;
  if v_company is null then
    return jsonb_build_object('ok', true, 'matched', false);
  end if;

  v_key := coalesce(nullif(trim(p ->> 'message_id'), ''),
                    'coldmail:' || coalesce(p ->> 'campaign', '') || ':' || coalesce(v_email, v_bid) || ':' || v_step);

  select coalesce(c.do_not_contact, false) or coalesce(k.do_not_contact, false) into v_blocked
    from public.companies c left join public.contacts k on k.id = v_contact
   where c.id = v_company;

  if v_event = 'sent' then
    if exists (select 1 from public.emails where external_id = v_key) then
      return jsonb_build_object('ok', true, 'matched', true, 'duplicate', true);
    end if;
    if v_blocked then
      -- Ska inte hända: Smartlead mejlar någon som är Kontakta ej. Logga utan att spärra kedjan.
      return jsonb_build_object('ok', true, 'matched', true, 'warning', 'do_not_contact');
    end if;
    insert into public.emails (company_id, contact_id, sequence_step, subject, body, status, queued_at, sent_at, external_id)
    values (v_company, v_contact, v_step, coalesce(nullif(trim(p ->> 'subject'), ''), 'Kall e-post, steg ' || v_step), '',
            'sent', v_at, v_at, v_key)
    returning id into v_id;
    update public.companies
       set status = 'in_sequence', sequence_started_at = coalesce(sequence_started_at, v_at)
     where id = v_company and status = 'new';
    perform public.coldmail_followup_after_sent(v_company, v_contact, v_step, v_at);
    return jsonb_build_object('ok', true, 'matched', true, 'email_id', v_id);
  end if;

  -- Senaste kalla mejlet till samma mottagare (för koppling och studs).
  select e.id into v_email_id
    from public.emails e
   where e.company_id = v_company and (v_contact is null or e.contact_id = v_contact)
     and e.status in ('sent', 'replied', 'bounced')
   order by (e.external_id = v_key) desc, e.sent_at desc nulls last
   limit 1;

  if v_event = 'bounce' then
    if v_email_id is not null then
      update public.emails set status = 'bounced', error = 'Studsade' where id = v_email_id and status = 'sent';
    else
      insert into public.emails (company_id, contact_id, sequence_step, subject, body, status, sent_at, external_id, error)
      values (v_company, v_contact, v_step, coalesce(nullif(trim(p ->> 'subject'), ''), 'Kall e-post, steg ' || v_step), '',
              'bounced', v_at, v_key, 'Studsade')
      on conflict do nothing;
    end if;
    return jsonb_build_object('ok', true, 'matched', true);
  end if;

  if v_event = 'unsubscribe' and v_blocked then
    return jsonb_build_object('ok', true, 'matched', true, 'duplicate', true);
  end if;

  if exists (select 1 from public.replies r
              where r.company_id = v_company and r.received_at = v_at
                and coalesce(r.from_address, '') = coalesce(v_email, '')) then
    return jsonb_build_object('ok', true, 'matched', true, 'duplicate', true);
  end if;

  -- Triggern handle_reply stoppar alla kanaler. 'neutral' ger uppgiften "Läs svaret" under Svar att behandla.
  insert into public.replies (email_id, company_id, contact_id, from_address, subject, body, classification, received_at)
  values (v_email_id, v_company, v_contact, v_email, nullif(trim(p ->> 'subject'), ''),
          case v_event when 'reply' then 'Svar på kall e-post. Läs det i Smartleads inkorg.'
                       else 'Avregistrerade sig från kall e-post.' end,
          case v_event when 'reply' then 'neutral' else 'unsubscribe' end::public.reply_classification,
          v_at)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'matched', true, 'reply_id', v_id);
end;
$$;


-- Ringkön visar vilket mejl samtalet följer.
create or replace view public.ringpass_queue
with (security_invoker = true) as
select
  t.id as task_id,
  t.type as task_type,
  t.title,
  t.description,
  t.priority,
  t.due_at,
  t.reply_id,
  t.attempt,
  c.id as company_id,
  c.name as company_name,
  c.city,
  c.industry,
  c.website,
  c.employees,
  c.status as company_status,
  c.notes as company_notes,
  c.call_attempt,
  p.name as partner_name,
  (select count(*) from public.calls x where x.company_id = c.id)::int as previous_calls,
  k.id as contact_id,
  k.first_name,
  k.last_name,
  k.role,
  coalesce(k.phone, c.phone) as phone,
  k.email,
  c.offer,
  t.coldmail_step
from public.tasks t
join public.companies c on c.id = t.company_id
left join public.partners p on p.id = c.partner_id
left join public.contacts k on k.id = coalesce(
  t.contact_id, c.sequence_contact_id,
  (select k2.id from public.contacts k2 where k2.company_id = c.id order by k2.is_primary desc, k2.created_at limit 1))
where t.status = 'open'
  and t.type in ('call', 'follow_up')
  and not c.do_not_contact
  and t.due_at < public.helsinki_at(public.helsinki_today() + 1, '00:00');

revoke execute on function public.coldmail_followup_after_sent(uuid, uuid, int, timestamptz) from public, anon, authenticated;
grant execute on function public.coldmail_followup_after_sent(uuid, uuid, int, timestamptz) to service_role;
revoke execute on function public.apply_call_outcome(uuid, text, text, boolean, jsonb) from public, anon;
grant execute on function public.apply_call_outcome(uuid, text, text, boolean, jsonb) to authenticated, service_role;
revoke execute on function public.log_coldmail_event(jsonb) from public, anon, authenticated;
grant execute on function public.log_coldmail_event(jsonb) to service_role;
