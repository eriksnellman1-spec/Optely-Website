-- =============================================================================
-- 0020 – Partner kommer in i appen först när de svarar (beslut 2026-12-03).
--   * Utskicken till partner sköts i Smartlead. Partnersekvensen i appen (mejl, samtal på Idag)
--     används inte längre: skickade mejl loggas bara.
--   * partners.archived_at: partner som inte svarat är arkiverade och syns inte under Partner.
--     Ett svar (Smartlead eller Gmail) ger status Svar och tar fram partnern igen.
--   * Svar i en Smartlead-kampanj vars namn börjar med "Partner" skapar partnern om den saknas.
--     Matchning: exakt adress, företagsdomän (som Gmail-synken), webben i partnerns anteckning.
--   * Importerade partner arkiveras direkt (de är bara underlag för matchningen).
-- Kräver 0019. Idempotent – säker att köra igen.
-- =============================================================================

alter table public.partners add column if not exists archived_at timestamptz;
create index if not exists partners_visible_idx on public.partners (name) where archived_at is null;

-- Engångsflytt: alla som inte svarat arkiveras, och sekvensen nollas.
do $$
begin
  if not exists (select 1 from public.partners where archived_at is not null) then
    update public.partners p
       set archived_at = now(),
           sequence_status = case when p.sequence_status = 'avslutad' then 'avslutad' end,
           sequence_step = null, sequence_due = null, paused_until = null
     where coalesce(p.sequence_status, '') not in ('svar', 'partner')
       and not exists (select 1 from public.partner_emails e where e.partner_id = p.id and e.direction = 'received');
  end if;
end;
$$;

-- Hitta partnern för en adress: exakt, samma företagsdomän, eller webben i anteckningen hos en
-- partner utan e-post (adressen sparas då på partnern så att Gmail-synken hittar den).
create or replace function public.coldmail_find_partner(p_email text)
returns uuid
language plpgsql
as $$
declare
  v_email text := lower(nullif(trim(p_email), ''));
  v_domain text := public.norm_domain(lower(nullif(trim(p_email), '')));
  v_id uuid;
begin
  if v_email is null then return null; end if;
  select pa.id into v_id from public.partners pa where lower(pa.email) = v_email order by pa.created_at limit 1;
  if v_id is not null then return v_id; end if;
  if v_domain is null then return null; end if;
  select pa.id into v_id from public.partners pa
   where public.norm_domain(pa.email) = v_domain order by pa.created_at limit 1;
  if v_id is not null then return v_id; end if;
  select pa.id into v_id from public.partners pa
   where coalesce(trim(pa.email), '') = ''
     and public.norm_domain(substring(pa.notes from '(?i)webb:\s*(\S+)')) = v_domain
   order by pa.created_at, pa.name limit 1;
  if v_id is not null then
    update public.partners set email = v_email where id = v_id;
  end if;
  return v_id;
end;
$$;

-- Ingen partnersekvens längre: bara bekräftade partner (check-in) har ett nästa steg.
create or replace function public.partner_step_done(p_partner uuid, p_channel text, p_at timestamptz)
returns void
language plpgsql
as $$
declare
  p public.partners%rowtype;
  v_day date := (p_at at time zone 'Europe/Helsinki')::date;
begin
  select * into p from public.partners where id = p_partner for update;
  if not found then return; end if;
  if p.sequence_status = 'partner' then
    update public.partners
       set sequence_step = 'checkin',
           sequence_due = public.weekday_on_or_after(v_day + p.checkin_interval_days)
     where id = p_partner;
  end if;
end;
$$;

-- Svar: status Svar och partnern tas fram ur arkivet. Skickade mejl loggas som check-in.
create or replace function public.partner_email_checkin()
returns trigger
language plpgsql
as $$
declare
  v_last_sent timestamptz;
  v_manual uuid;
begin
  insert into public.partner_checkins (partner_id, notes, checked_in_at, channel)
  values (
    new.partner_id,
    case when new.direction = 'sent' then 'Mejl skickat' else 'Svar' end
      || coalesce(': ' || nullif(trim(new.subject), ''), ''),
    new.occurred_at,
    case when new.direction = 'sent' then 'mejl' else 'svar' end
  );

  if new.direction = 'sent' then
    select id into v_manual from public.partner_checkins
     where partner_id = new.partner_id and manual and channel = 'mejl' and matched_email_id is null
       and checked_in_at between new.occurred_at - interval '3 days' and new.occurred_at + interval '3 days'
     order by checked_in_at limit 1;
    if v_manual is not null then
      update public.partner_checkins set matched_email_id = new.id where id = v_manual;
    else
      perform public.partner_step_done(new.partner_id, 'mejl', new.occurred_at);
    end if;
  else
    select max(occurred_at) into v_last_sent from public.partner_emails
     where partner_id = new.partner_id and direction = 'sent';
    if v_last_sent is null or new.occurred_at > v_last_sent then
      update public.partners
         set sequence_status = case when sequence_status = 'partner' then 'partner' else 'svar' end,
             sequence_step = case when sequence_status = 'partner' then sequence_step end,
             sequence_due = case when sequence_status = 'partner' then sequence_due end,
             archived_at = null
       where id = new.partner_id;
    end if;
  end if;
  return new;
end;
$$;

-- Nästa steg: arkiverade partner syns inte, och nya partner har inget "första mejl" att skicka.
create or replace view public.partner_next_step
with (security_invoker = true) as
with last_mail as (
  select distinct on (partner_id) partner_id, thread_id
    from public.partner_emails where thread_id is not null
   order by partner_id, occurred_at desc
), reply as (
  select distinct on (partner_id) partner_id, subject, snippet, occurred_at, thread_id
    from public.partner_emails where direction = 'received' and handled_at is null
   order by partner_id, occurred_at desc
), base as (
  select
    p.id, p.name, p.type, p.contact_name, p.email, p.phone, p.city, p.last_checkin_at,
    coalesce(p.sequence_status, 'ny') as status,
    case
      when p.sequence_status = 'svar' then 'reply'
      when p.sequence_status = 'partner' then p.sequence_step
    end as step,
    case
      when p.sequence_status = 'svar' then public.helsinki_today()
      when p.sequence_status = 'partner' then p.sequence_due
    end as due_date,
    p.sequence_started_at, p.paused_until,
    coalesce(r.thread_id, lm.thread_id) as thread_id,
    r.subject as reply_subject, r.snippet as reply_snippet, r.occurred_at as reply_at
  from public.partners p
  left join last_mail lm on lm.partner_id = p.id
  left join reply r on r.partner_id = p.id
  where p.archived_at is null
)
select
  b.*,
  case b.step
    when 'reply' then 'Svar att hantera'
    when 'call_back' then 'Ring upp'
    when 'checkin' then 'Check-in'
    when 'reconnect' then 'Ny kontakt med något nytt'
  end as step_label,
  case b.step
    when 'reply' then 'mejl'
    else public.partner_step_channel(b.step)
  end as step_channel,
  (b.due_date is not null and b.due_date < public.helsinki_today()
     and b.step not in ('call', 'call_2', 'call_back')) as overdue,
  case
    when b.step = 'reply' then 0
    when b.due_date < public.helsinki_today() then 1
    when b.due_date = public.helsinki_today() and b.status <> 'ny' then 2
    when b.status = 'ny' then 4
    when b.step is null then 5
    else 3
  end as sort_rank
from base b;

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

-- Importerade partner arkiveras direkt: de syns först när de svarar.
create or replace function public.import_partners(p_rows jsonb, p_skip_duplicates boolean default true)
returns jsonb
language plpgsql
as $$
declare
  v_preview jsonb := public.preview_partner_import(p_rows);
  r jsonb;
  i int := 0;
  v_name text;
  v_imported int := 0;
  v_skipped int := 0;
begin
  for r in select value from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) loop
    i := i + 1;
    v_name := nullif(trim(r ->> 'name'), '');
    if v_name is null
       or (p_skip_duplicates and jsonb_array_length(coalesce(v_preview -> (i - 1) -> 'duplicates', '[]'::jsonb)) > 0) then
      v_skipped := v_skipped + 1;
      continue;
    end if;

    insert into public.partners (name, type, contact_name, email, phone, city, notes, archived_at)
    values (
      v_name,
      public.partner_type_from_row(r),
      nullif(trim(r ->> 'contact_name'), ''),
      nullif(lower(trim(r ->> 'email')), ''),
      nullif(trim(r ->> 'phone'), ''),
      nullif(trim(r ->> 'city'), ''),
      nullif(concat_ws(E'\n',
        nullif(trim(r ->> 'notes'), ''),
        case when nullif(trim(r ->> 'website'), '') is not null then 'Webb: ' || trim(r ->> 'website') end
      ), ''),
      now()
    );
    v_imported := v_imported + 1;
  end loop;

  return jsonb_build_object('imported', v_imported, 'skipped', v_skipped);
end;
$$;

revoke execute on function public.log_coldmail_event(jsonb) from public, anon, authenticated;
grant execute on function public.log_coldmail_event(jsonb) to service_role;
revoke execute on function public.coldmail_find_partner(text) from public, anon, authenticated;
grant execute on function public.coldmail_find_partner(text) to service_role;
