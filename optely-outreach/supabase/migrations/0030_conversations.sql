-- Uppföljning efter svar (Erik 13.12.2026).
-- En konversation per bolag eller partner som har svarat:
--   your_turn  = de har svarat, Erik har inte svarat än ("Din tur")
--   waiting    = Erik har svarat, de är tysta ("Väntar på svar") → uppföljningssekvens
--   snoozed    = de bad Erik höra av sig senare → påminnelse på datumet, ingen sekvens
--   closed     = nej tack / avregistrerad
-- Sekvens efter Eriks svar: mejl dag 2, samtal dag 4–5, mejl med något nytt dag 7,
-- samtal + sms dag 10, sista mejl dag 14, sedan vilande och nytt mejl ca 3 mån senare.
-- Ett nytt svar stoppar sekvensen. Svarstexten sparas (ersätter beslutet 2.12 om bara signal).

create table if not exists public.conversations (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid references public.companies (id) on delete cascade,
  partner_id    uuid references public.partners (id) on delete cascade,
  contact_id    uuid references public.contacts (id) on delete set null,
  email         text,
  state         text not null default 'your_turn'
                check (state in ('your_turn', 'waiting', 'snoozed', 'closed')),
  last_in_at    timestamptz,
  last_out_at   timestamptz,
  last_in_text  text,
  ai_category   text,
  ai_priority   int not null default 2,
  ai_summary    text,
  ai_referral   text,
  remind_at     date,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint conversations_one_owner check (num_nonnulls(company_id, partner_id) = 1)
);

create unique index if not exists conversations_company_uidx on public.conversations (company_id) where company_id is not null;
create unique index if not exists conversations_partner_uidx on public.conversations (partner_id) where partner_id is not null;
create index if not exists conversations_state_idx on public.conversations (state);

alter table public.conversations enable row level security;
drop policy if exists "authenticated_all" on public.conversations;
create policy "authenticated_all" on public.conversations for all to authenticated using (true) with check (true);

-- Uppgifter i uppföljningssekvensen (1–6) och påminnelser (99) markeras med sitt steg.
alter table public.tasks add column if not exists conversation_step int;

insert into public.context_entries (kind, slug, title, content, sort_order, offer) values
  ('template', 'sms-uppfoljning-svar', 'SMS: uppföljning när de inte svarat på mitt svar (dag 10)',
$md$Hej {{förnamn}}! Erik här. Jag mejlade dig för några dagar sedan, hann du kolla det? Ring eller svara gärna här när det passar. Mvh Erik$md$, 320, null)
on conflict (slug) do nothing;

-- Ett samtal i sekvensen. Finns redan ett öppet samtal för bolaget blir det en uppgift i stället.
create or replace function public.conversation_add_call(p_conv uuid, p_step int, p_due timestamptz, p_title text, p_desc text)
returns void
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v public.conversations%rowtype;
  v_type public.task_type := 'follow_up';
begin
  select * into v from public.conversations where id = p_conv;
  if not found then return; end if;
  if v.company_id is not null
     and not exists (select 1 from public.tasks where company_id = v.company_id and status = 'open' and type = 'call') then
    v_type := 'call';
  end if;
  insert into public.tasks (type, title, description, priority, company_id, partner_id, contact_id, due_at, conversation_step)
  values (v_type, p_title, p_desc, 2, v.company_id, v.partner_id, v.contact_id, p_due, p_step);
end;
$$;

-- -----------------------------------------------------------------------------
-- Schemalägg sekvensen efter Eriks svar
-- -----------------------------------------------------------------------------
create or replace function public.conversation_schedule(p_conv uuid, p_at timestamptz)
returns void
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v public.conversations%rowtype;
  v_day date := (p_at at time zone 'Europe/Helsinki')::date;
  v_name text;
  v_phone text;
  v_contact uuid;
  v_am text := coalesce(public.ringpass_setting('am'), '09:00');
begin
  select * into v from public.conversations where id = p_conv;
  if not found then return; end if;

  update public.tasks set status = 'skipped', completed_at = now()
   where status = 'open' and conversation_step is not null
     and (company_id = v.company_id or partner_id = v.partner_id);

  if v.company_id is not null then
    select c.name, coalesce(nullif(trim(k.phone), ''), nullif(trim(c.phone), '')),
           coalesce(v.contact_id, c.sequence_contact_id)
      into v_name, v_phone, v_contact
      from public.companies c left join public.contacts k on k.id = coalesce(v.contact_id, c.sequence_contact_id)
     where c.id = v.company_id;
  else
    select pa.name, nullif(trim(pa.phone), '') into v_name, v_phone from public.partners pa where pa.id = v.partner_id;
  end if;

  insert into public.tasks (type, title, description, priority, company_id, partner_id, contact_id, due_at, conversation_step)
  values
    ('follow_up', 'Uppföljningsmejl: ' || v_name, 'Kort påminnelse om ditt senaste svar.', 2,
     v.company_id, v.partner_id, v_contact, public.helsinki_at(v_day + 2, '09:00'), 1),
    ('follow_up', 'Mejl med något nytt: ' || v_name, 'Ett case, en idé eller en fråga, inte bara "hann du läsa?".', 2,
     v.company_id, v.partner_id, v_contact, public.helsinki_at(v_day + 7, '09:00'), 3),
    ('follow_up', 'Sista mejlet: ' || v_name, 'Avsluta vänligt: hör av dig om det blir aktuellt.', 2,
     v.company_id, v.partner_id, v_contact, public.helsinki_at(v_day + 14, '09:00'), 5),
    ('follow_up', 'Vilande: nytt kort mejl till ' || v_name, 'Tre månader sedan sista uppföljningen.', 3,
     v.company_id, v.partner_id, v_contact, public.helsinki_at(v_day + 104, '09:00'), 6);

  -- Samtalet dag 4–5. Samtalet dag 10 läggs när det här är klart (bara ett öppet samtal per bolag).
  if v_phone is not null then
    perform public.conversation_add_call(p_conv, 2, public.helsinki_at(public.next_channel_date('phone', v_day + 3), v_am),
                                         'Samtal: följ upp ditt svar till ' || v_name, null);
  end if;
end;
$$;

-- När samtalet dag 4–5 är avklarat läggs samtalet + sms dag 10 (om de fortfarande inte svarat).
create or replace function public.conversation_next_call()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v public.conversations%rowtype;
  v_name text;
  v_sms text;
  v_due timestamptz;
begin
  if new.conversation_step <> 2 or old.status <> 'open' or new.status = 'open' then
    return new;
  end if;
  select * into v from public.conversations
   where (new.company_id is not null and company_id = new.company_id)
      or (new.company_id is null and new.partner_id is not null and partner_id = new.partner_id)
   limit 1;
  if not found or v.state <> 'waiting' or v.last_out_at is null then
    return new;
  end if;
  if v.company_id is not null then
    select name into v_name from public.companies where id = v.company_id;
    select trim(public.fill_template(e.content, v.contact_id, v.company_id, '{}'::jsonb)) into v_sms
      from public.context_entries e where e.slug = 'sms-uppfoljning-svar';
  else
    select name into v_name from public.partners where id = v.partner_id;
  end if;
  v_due := public.helsinki_at(
    public.next_channel_date('phone', greatest((v.last_out_at at time zone 'Europe/Helsinki')::date + 9, current_date)),
    coalesce(public.ringpass_setting('am'), '09:00'));
  perform public.conversation_add_call(v.id, 4, v_due, 'Samtal + sms: följ upp ditt svar till ' || coalesce(v_name, 'kontakten'),
    case when v_sms is not null then 'Sms om du inte når dem (skicka från telefonen):' || E'\n' || v_sms end);
  return new;
end;
$$;

drop trigger if exists conversation_next_call on public.tasks;
create trigger conversation_next_call after update of status on public.tasks
  for each row when (new.conversation_step = 2) execute function public.conversation_next_call();

-- -----------------------------------------------------------------------------
-- Inkommande svar. p_ai = {category, priority, summary, remind_date, referral}
-- category: interested | question | later | out_of_office | wrong_person | no | unsubscribe | other
-- -----------------------------------------------------------------------------
create or replace function public.conversation_inbound(
  p_company uuid, p_partner uuid, p_contact uuid, p_email text, p_text text, p_at timestamptz, p_ai jsonb default null)
returns uuid
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_cat text := lower(coalesce(p_ai ->> 'category', 'other'));
  v_prio int := least(greatest(coalesce(nullif(p_ai ->> 'priority', '')::int, 2), 1), 3);
  v_remind date;
  v_id uuid;
  v_state text;
  v_name text;
begin
  if p_company is null and p_partner is null then return null; end if;
  begin
    v_remind := nullif(p_ai ->> 'remind_date', '')::date;
  exception when others then
    v_remind := null;
  end;

  -- Frånvaromeddelanden startar ingen konversation.
  if v_cat = 'out_of_office' then
    return null;
  end if;

  v_state := case
    when v_cat in ('no', 'unsubscribe') then 'closed'
    when v_cat = 'later' and v_remind is not null and v_remind > current_date then 'snoozed'
    else 'your_turn'
  end;

  -- Raden finns alltid först (en per bolag eller partner), sedan uppdateras den.
  if p_company is not null then
    insert into public.conversations (company_id) values (p_company)
    on conflict (company_id) where company_id is not null do nothing;
  else
    insert into public.conversations (partner_id) values (p_partner)
    on conflict (partner_id) where partner_id is not null do nothing;
  end if;

  update public.conversations cv
     set state = v_state,
         last_in_at = greatest(cv.last_in_at, p_at),
         last_in_text = coalesce(left(p_text, 4000), cv.last_in_text),
         contact_id = coalesce(p_contact, cv.contact_id),
         email = coalesce(lower(p_email), cv.email),
         ai_category = case when p_ai is not null then v_cat end,
         ai_priority = v_prio,
         ai_summary = nullif(trim(p_ai ->> 'summary'), ''),
         ai_referral = nullif(trim(p_ai ->> 'referral'), ''),
         remind_at = case when v_state = 'snoozed' then v_remind end,
         updated_at = now()
   where (p_company is not null and cv.company_id = p_company)
      or (p_company is null and cv.partner_id = p_partner)
  returning cv.id into v_id;

  -- Ett nytt svar stoppar uppföljningssekvensen.
  update public.tasks set status = 'skipped', completed_at = now()
   where status = 'open' and conversation_step is not null
     and ((p_company is not null and company_id = p_company) or (p_partner is not null and partner_id = p_partner));

  if v_state = 'snoozed' then
    if p_company is not null then
      select name into v_name from public.companies where id = p_company;
    else
      select name into v_name from public.partners where id = p_partner;
    end if;
    insert into public.tasks (type, title, description, priority, company_id, partner_id, contact_id, due_at, conversation_step)
    values ('follow_up', 'Påminnelse: hör av dig till ' || coalesce(v_name, 'kontakten'),
            coalesce(nullif(trim(p_ai ->> 'summary'), ''), 'De bad dig höra av dig nu.'), 1,
            p_company, p_partner, p_contact, public.helsinki_at(v_remind, '09:00'), 99);
  end if;
  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Erik har svarat (från inkorgen, Gmail eller knappen "Jag har svarat").
-- -----------------------------------------------------------------------------
create or replace function public.conversation_outbound(p_company uuid, p_partner uuid, p_at timestamptz default now())
returns uuid
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v public.conversations%rowtype;
begin
  select * into v from public.conversations
   where (p_company is not null and company_id = p_company) or (p_partner is not null and partner_id = p_partner)
   limit 1;
  if not found then return null; end if;
  -- Gamla mejl (före senaste svaret) ändrar inget.
  if v.last_in_at is not null and p_at < v.last_in_at then return v.id; end if;
  if v.last_out_at is not null and p_at <= v.last_out_at then return v.id; end if;

  update public.conversations set last_out_at = p_at, updated_at = now() where id = v.id;
  -- "Läs svaret" är gjort när Erik har svarat.
  update public.tasks set status = 'done', completed_at = now()
   where status = 'open' and type = 'follow_up' and reply_id is not null
     and ((v.company_id is not null and company_id = v.company_id) or (v.partner_id is not null and partner_id = v.partner_id));
  if v.state in ('your_turn', 'waiting') then
    update public.conversations set state = 'waiting' where id = v.id;
    perform public.conversation_schedule(v.id, p_at);
  end if;
  return v.id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Vy för Översikt: Din tur, Väntar på svar, Pausad, Vilande.
-- -----------------------------------------------------------------------------
create or replace view public.conversation_list
with (security_invoker = true) as
select
  cv.id,
  cv.company_id,
  cv.partner_id,
  coalesce(c.name, pa.name) as name,
  case when cv.partner_id is not null then 'partner' else 'bolag' end as kind,
  coalesce(c.offer::text, 'optely') as offer,
  coalesce(nullif(trim(k.first_name || ' ' || coalesce(k.last_name, '')), ''), pa.contact_name) as contact_name,
  cv.email,
  case
    when cv.state = 'waiting' and cv.last_out_at < now() - interval '15 days' then 'dormant'
    else cv.state
  end as state,
  cv.last_in_at,
  cv.last_out_at,
  cv.last_in_text,
  cv.ai_category,
  cv.ai_priority,
  cv.ai_summary,
  cv.ai_referral,
  cv.remind_at,
  nt.id as next_task_id,
  nt.title as next_task_title,
  nt.type::text as next_task_type,
  nt.due_at as next_task_due,
  nt.conversation_step as next_task_step
from public.conversations cv
left join public.companies c on c.id = cv.company_id
left join public.partners pa on pa.id = cv.partner_id
left join public.contacts k on k.id = cv.contact_id
left join lateral (
  select t.id, t.title, t.type, t.due_at, t.conversation_step
    from public.tasks t
   where t.status = 'open' and t.conversation_step is not null
     and ((cv.company_id is not null and t.company_id = cv.company_id)
       or (cv.partner_id is not null and t.partner_id = cv.partner_id))
   order by t.due_at
   limit 1
) nt on true;

grant select on public.conversation_list to authenticated;
grant execute on function public.conversation_outbound(uuid, uuid, timestamptz) to authenticated;

-- -----------------------------------------------------------------------------
-- Kall e-post: svarstext + AI-sortering in, och konversationen uppdateras.
-- -----------------------------------------------------------------------------
create or replace function public.log_coldmail_event(p jsonb)
returns jsonb
language plpgsql
set search_path = public, pg_temp
as $function$
declare
  v_event text := lower(coalesce(p ->> 'event', ''));
  v_email text := lower(nullif(trim(p ->> 'email'), ''));
  v_bid text := nullif(trim(p ->> 'business_id'), '');
  v_at timestamptz := coalesce(nullif(p ->> 'occurred_at', '')::timestamptz, now());
  v_step int := greatest(coalesce(nullif(p ->> 'step', '')::int, 1), 1);
  v_text text := nullif(trim(p ->> 'text'), '');
  v_ai jsonb := case when jsonb_typeof(p -> 'ai') = 'object' then p -> 'ai' end;
  v_cat text := lower(coalesce(p -> 'ai' ->> 'category', ''));
  v_class public.reply_classification;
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
        insert into public.partner_emails (partner_id, direction, external_id, from_address, subject, snippet, occurred_at)
        values (v_partner, 'received', 'coldmail-reply:' || v_email || ':' || extract(epoch from v_at)::bigint,
                v_email, nullif(trim(p ->> 'subject'), ''), left(v_text, 500), v_at)
        on conflict (partner_id, external_id) do nothing;
        perform public.conversation_inbound(null, v_partner, null, v_email, v_text, v_at, v_ai);
        if v_cat = 'unsubscribe' or v_cat = 'no' then
          update public.partners set sequence_status = 'avslutad', sequence_step = null, sequence_due = null
           where id = v_partner;
        end if;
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

  v_class := case
    when v_event = 'unsubscribe' or v_cat = 'unsubscribe' then 'unsubscribe'
    when v_cat = 'no' then 'negative'
    when v_cat = 'interested' then 'positive'
    when v_cat = 'out_of_office' then 'out_of_office'
    else 'neutral'
  end::public.reply_classification;

  -- Triggern handle_reply stoppar alla kanaler. 'neutral' ger uppgiften "Läs svaret" under Svar att behandla.
  insert into public.replies (email_id, company_id, contact_id, from_address, subject, body, classification, ai_summary, received_at)
  values (v_email_id, v_company, v_contact, v_email, nullif(trim(p ->> 'subject'), ''),
          case when v_event = 'reply' then coalesce(v_text, 'Svar på kall e-post. Läs det i Smartleads inkorg.')
               else 'Avregistrerade sig från kall e-post.' end,
          v_class, nullif(trim(p -> 'ai' ->> 'summary'), ''), v_at)
  returning id into v_id;

  if v_event = 'reply' then
    perform public.conversation_inbound(v_company, null, v_contact, v_email, v_text, v_at, v_ai);
  end if;
  return jsonb_build_object('ok', true, 'matched', true, 'reply_id', v_id);
end;
$function$;

-- -----------------------------------------------------------------------------
-- Gmail (partner): mottaget = nytt svar, skickat = Erik har svarat.
-- -----------------------------------------------------------------------------
create or replace function public.log_gmail_message(p jsonb)
returns jsonb
language plpgsql
set search_path = public, pg_temp
as $function$
declare
  v_dir text := case when p ->> 'direction' = 'sent' then 'sent' else 'received' end;
  v_id text := nullif(trim(p ->> 'id'), '');
  v_emails text[];
  v_domains text[];
  v_at timestamptz;
  v_names text[] := '{}';
  v_count int := 0;
  r record;
begin
  if v_id is null then raise exception 'Meddelandet saknar id'; end if;

  select coalesce(array_agg(distinct lower(m[1])), '{}')
    into v_emails
    from regexp_matches(
           case when v_dir = 'sent' then coalesce(p -> 'to', '[]'::jsonb)::text || ' ' || coalesce(p -> 'cc', '[]'::jsonb)::text
                else coalesce(p ->> 'from', '') end,
           '([A-Za-z0-9._%+''-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})', 'g') as m;

  select coalesce(array_agg(distinct d), '{}') into v_domains
    from (select public.norm_domain(e) as d from unnest(v_emails) e) x where d is not null;

  v_at := case
    when coalesce(p ->> 'date', '') ~ '^\d{12,}$' then to_timestamp((p ->> 'date')::bigint / 1000.0)
    when coalesce(p ->> 'date', '') <> '' then (p ->> 'date')::timestamptz
    else now()
  end;

  for r in
    with matched as (
      select pa.id, pa.name
        from public.partners pa
       where lower(coalesce(pa.email, '')) = any(v_emails)
          or (public.norm_domain(pa.email) is not null and public.norm_domain(pa.email) = any(v_domains))
    ), ins as (
      insert into public.partner_emails (partner_id, direction, external_id, thread_id, from_address, to_addresses,
                                         subject, snippet, occurred_at)
      select m.id, v_dir, v_id, nullif(p ->> 'thread_id', ''), nullif(p ->> 'from', ''),
             case when v_dir = 'sent' then v_emails else '{}' end,
             left(nullif(trim(p ->> 'subject'), ''), 300), left(nullif(trim(p ->> 'snippet'), ''), 500), v_at
        from matched m
      on conflict (partner_id, external_id) do nothing
      returning partner_id
    )
    select ins.partner_id, pa.name from ins join public.partners pa on pa.id = ins.partner_id
  loop
    v_count := v_count + 1;
    v_names := v_names || r.name;
    if v_dir = 'sent' then
      perform public.conversation_outbound(null, r.partner_id, v_at);
    else
      perform public.conversation_inbound(null, r.partner_id, null, v_emails[1],
                                          nullif(trim(p ->> 'snippet'), ''), v_at, null);
    end if;
  end loop;

  return jsonb_build_object('direction', v_dir, 'logged', v_count, 'partners', to_jsonb(v_names));
end;
$function$;

-- -----------------------------------------------------------------------------
-- Smartlead-inkorgarna (IMAP via n8n): ett mejl Erik skickat = Erik har svarat.
-- p = {direction: 'sent', to: [..], date, subject}. Mottagna mejl kommer via Smartleads webhook.
-- -----------------------------------------------------------------------------
create or replace function public.log_mailbox_message(p jsonb)
returns jsonb
language plpgsql
set search_path = public, pg_temp
as $function$
declare
  v_at timestamptz := coalesce(nullif(p ->> 'date', '')::timestamptz, now());
  v_emails text[];
  v_company uuid;
  v_partner uuid;
  v_conv uuid;
  e text;
begin
  if coalesce(p ->> 'direction', '') <> 'sent' then
    return jsonb_build_object('ok', true, 'ignored', 'not_sent');
  end if;
  select coalesce(array_agg(distinct lower(m[1])), '{}') into v_emails
    from regexp_matches(coalesce(p -> 'to', '[]'::jsonb)::text || ' ' || coalesce(p -> 'cc', '[]'::jsonb)::text,
                        '([A-Za-z0-9._%+''-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})', 'g') as m;
  foreach e in array v_emails loop
    v_company := null; v_partner := null;
    select k.company_id into v_company from public.contacts k where lower(k.email) = e
     order by k.is_primary desc, k.created_at limit 1;
    if v_company is null then
      select cv.company_id, cv.partner_id into v_company, v_partner from public.conversations cv where cv.email = e limit 1;
    end if;
    if v_company is null and v_partner is null then
      v_partner := public.coldmail_find_partner(e);
    end if;
    if v_company is not null or v_partner is not null then
      v_conv := public.conversation_outbound(v_company, case when v_company is null then v_partner end, v_at);
      if v_conv is not null then
        return jsonb_build_object('ok', true, 'matched', true, 'conversation_id', v_conv);
      end if;
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'matched', false);
end;
$function$;
