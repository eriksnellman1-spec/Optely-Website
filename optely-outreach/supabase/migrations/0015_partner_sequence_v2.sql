-- =============================================================================
-- 0015 – Ny partnersekvens (beslut 2026-12-02).
--   Dag 1 första mejlet → dag 3 samtal → dag 6 mejl → dag 9 samtal + påminnelse om sms
--   → dag 14 sista mejlet → +3 mån ny kontakt.
--   Partner utan telefon hoppar över samtalsstegen.
--   Samtal blir aldrig försenade (de fördelas på ringtider i en senare omgång).
--   partners.became_partner_at sparar när ett möte bokades (för veckostatistiken).
-- Kräver 0001–0014. Idempotent – säker att köra igen.
-- =============================================================================

alter table public.partners add column if not exists became_partner_at timestamptz;

alter table public.partners drop constraint if exists partners_sequence_step_check;
alter table public.partners add constraint partners_sequence_step_check
  check (sequence_step is null or sequence_step in
    ('call', 'mail_2', 'call_2', 'last_mail', 'reconnect', 'call_back', 'checkin',
     -- äldre steg (0012), flyttas nedan men tillåts för säkerhets skull
     'nudge_mail', 'example_mail'));

-- Dagar efter första mejlet (dag 1 = dag 0 här).
create or replace function public.partner_step_offset(p_step text)
returns int
language sql
immutable
as $$
  select case p_step
    when 'call' then 2 when 'mail_2' then 5 when 'call_2' then 8 when 'last_mail' then 13
    when 'nudge_mail' then 5 when 'example_mail' then 5
  end
$$;

create or replace function public.partner_step_channel(p_step text)
returns text
language sql
immutable
as $$
  select case p_step
    when 'call' then 'samtal' when 'call_2' then 'samtal' when 'call_back' then 'samtal'
    when 'mail_2' then 'mejl' when 'last_mail' then 'mejl'
    when 'nudge_mail' then 'mejl' when 'example_mail' then 'mejl'
    when 'reconnect' then 'mejl/samtal' when 'checkin' then 'valfri'
  end
$$;

-- Nästa steg i sekvensen. Utan telefon hoppas samtalen över. null = sekvensen slut (ny kontakt sätts separat).
create or replace function public.partner_next_seq_step(p_step text, p_has_phone boolean)
returns text
language sql
immutable
as $$
  select case
    when p_step is null then case when p_has_phone then 'call' else 'mail_2' end
    when p_step = 'call' then 'mail_2'
    when p_step in ('mail_2', 'nudge_mail', 'example_mail') then case when p_has_phone then 'call_2' else 'last_mail' end
    when p_step = 'call_2' then 'last_mail'
    when p_step = 'last_mail' then 'reconnect'
  end
$$;

create or replace function public.partner_step_done(p_partner uuid, p_channel text, p_at timestamptz)
returns void
language plpgsql
as $$
declare
  p public.partners%rowtype;
  v_day date := (p_at at time zone 'Europe/Helsinki')::date;
  v_start date;
  v_ch text;
  v_phone boolean;
  v_next text;
begin
  select * into p from public.partners where id = p_partner for update;
  if not found then return; end if;
  v_phone := nullif(trim(coalesce(p.phone, '')), '') is not null;

  -- Första mejlet startar sekvensen.
  if p.sequence_status is null then
    if p_channel <> 'mejl' then return; end if;
    v_next := public.partner_next_seq_step(null, v_phone);
    update public.partners
       set sequence_started_at = p_at,
           sequence_status = 'aktiv',
           sequence_step = v_next,
           sequence_due = public.weekday_on_or_after(v_day + public.partner_step_offset(v_next)),
           paused_until = null
     where id = p_partner;
    return;
  end if;

  if p.sequence_status = 'partner' then
    update public.partners
       set sequence_step = 'checkin',
           sequence_due = public.weekday_on_or_after(v_day + p.checkin_interval_days)
     where id = p_partner;
    return;
  end if;

  if p.sequence_status not in ('aktiv', 'vilande') or p.sequence_step is null then return; end if;

  v_ch := public.partner_step_channel(p.sequence_step);
  if not (v_ch = p_channel or (v_ch = 'mejl/samtal' and p_channel in ('mejl', 'samtal'))) then return; end if;

  -- Ny kontakt / Ring upp avslutar sekvensen.
  if p.sequence_step in ('reconnect', 'call_back') then
    update public.partners
       set sequence_status = 'avslutad', sequence_step = null, sequence_due = null, paused_until = null
     where id = p_partner;
    return;
  end if;

  v_start := (coalesce(p.sequence_started_at, p_at) at time zone 'Europe/Helsinki')::date;
  v_next := public.partner_next_seq_step(p.sequence_step, v_phone);
  update public.partners
     set sequence_status = 'aktiv',
         sequence_step = v_next,
         sequence_due = case
           when v_next = 'reconnect' then public.weekday_on_or_after((v_day + interval '3 months')::date)
           else public.weekday_on_or_after(greatest(v_start + public.partner_step_offset(v_next), v_day + 1))
         end,
         paused_until = null
   where id = p_partner;
end;
$$;

create or replace function public.partner_skip_step(p_partner uuid)
returns void
language plpgsql
as $$
declare
  p public.partners%rowtype;
  v_today date := public.helsinki_today();
  v_phone boolean;
  v_next text;
begin
  select * into p from public.partners where id = p_partner for update;
  if not found then raise exception 'Partnern finns inte'; end if;
  if p.sequence_status = 'svar' then raise exception 'Hantera svaret först'; end if;
  v_phone := nullif(trim(coalesce(p.phone, '')), '') is not null;

  if p.sequence_status is null then
    v_next := public.partner_next_seq_step(null, v_phone);
    update public.partners
       set sequence_started_at = now(), sequence_status = 'aktiv', sequence_step = v_next,
           sequence_due = public.weekday_on_or_after(v_today + public.partner_step_offset(v_next))
     where id = p_partner;
    return;
  end if;

  if p.sequence_status = 'partner' then
    update public.partners set sequence_due = public.weekday_on_or_after(v_today + p.checkin_interval_days) where id = p_partner;
    return;
  end if;

  if p.sequence_step is null then raise exception 'Inget steg att hoppa över'; end if;

  v_next := public.partner_next_seq_step(p.sequence_step, v_phone);
  update public.partners
     set sequence_status = case when v_next is null then 'avslutad' else 'aktiv' end,
         sequence_step = v_next,
         sequence_due = case
           when v_next = 'reconnect' then public.weekday_on_or_after((v_today + interval '3 months')::date)
           when v_next is not null then public.weekday_on_or_after(
             v_today + greatest(public.partner_step_offset(v_next) - coalesce(public.partner_step_offset(p.sequence_step), 0), 1))
         end,
         paused_until = null
   where id = p_partner;
end;
$$;

create or replace function public.partner_handle(p_partner uuid, p_action text, p_until date default null)
returns void
language plpgsql
as $$
declare
  v_today date := public.helsinki_today();
begin
  perform 1 from public.partners where id = p_partner for update;
  if not found then raise exception 'Partnern finns inte'; end if;

  if p_action = 'meeting' then
    update public.partners
       set sequence_status = 'partner', sequence_step = 'checkin',
           sequence_due = public.weekday_on_or_after(v_today + checkin_interval_days), paused_until = null,
           became_partner_at = coalesce(became_partner_at, now())
     where id = p_partner;
  elsif p_action = 'call' then
    update public.partners
       set sequence_status = 'aktiv', sequence_step = 'call_back',
           sequence_due = public.weekday_on_or_after(v_today), paused_until = null
     where id = p_partner;
  elsif p_action = 'not_now' then
    if p_until is null or p_until <= v_today then raise exception 'Välj ett datum framåt'; end if;
    update public.partners
       set sequence_status = 'vilande', sequence_step = 'reconnect',
           sequence_due = public.weekday_on_or_after(p_until), paused_until = p_until
     where id = p_partner;
  elsif p_action = 'no' then
    update public.partners
       set sequence_status = 'avslutad', sequence_step = null, sequence_due = null, paused_until = null
     where id = p_partner;
  else
    raise exception 'Okänt val: %', p_action;
  end if;

  update public.partner_emails set handled_at = now()
   where partner_id = p_partner and direction = 'received' and handled_at is null;
end;
$$;

-- Samma kolumner som i 0012 (vyn followup_calls bygger på den), nya etiketter och
-- inga försenade samtal.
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
      when p.sequence_status is null then 'first_mail'
      else p.sequence_step
    end as step,
    case
      when p.sequence_status = 'svar' then public.helsinki_today()
      when p.sequence_status is null then public.helsinki_today()
      else p.sequence_due
    end as due_date,
    p.sequence_started_at, p.paused_until,
    coalesce(r.thread_id, lm.thread_id) as thread_id,
    r.subject as reply_subject, r.snippet as reply_snippet, r.occurred_at as reply_at
  from public.partners p
  left join last_mail lm on lm.partner_id = p.id
  left join reply r on r.partner_id = p.id
)
select
  b.*,
  case b.step
    when 'reply' then 'Svar att hantera'
    when 'first_mail' then 'Skicka första mejlet'
    when 'call' then 'Ring och följ upp mejlet'
    when 'mail_2' then 'Andra mejlet'
    when 'call_2' then 'Ring igen och skicka sms'
    when 'last_mail' then 'Sista mejlet'
    when 'nudge_mail' then 'Andra mejlet'
    when 'example_mail' then 'Andra mejlet'
    when 'reconnect' then 'Ny kontakt med något nytt'
    when 'call_back' then 'Ring upp'
    when 'checkin' then 'Check-in'
  end as step_label,
  case b.step
    when 'reply' then 'mejl'
    when 'first_mail' then 'mejl'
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

-- Uppföljningssamtal: båda samtalsstegen i sekvensen.
create or replace view public.followup_calls
with (security_invoker = true) as
select
  'partner'::text as kind,
  s.id as ref_id,
  null::uuid as company_id,
  s.name,
  s.contact_name,
  s.phone,
  s.step_label as title,
  'Partnersekvens'::text as source,
  (select 'Senaste mejl: ' || coalesce(e.subject, '(utan ämne)') || ' · '
          || to_char(e.occurred_at at time zone 'Europe/Helsinki', 'DD.MM.YYYY')
     from public.partner_emails e
    where e.partner_id = s.id and e.direction = 'sent'
    order by e.occurred_at desc limit 1) as context,
  s.due_date,
  s.overdue,
  'optely'::public.offer as offer
from public.partner_next_step s
where s.step in ('call', 'call_2', 'call_back') and s.due_date <= public.helsinki_today()
union all
select
  'deal',
  d.id,
  c.id,
  c.name,
  trim(k.first_name || ' ' || coalesce(k.last_name, '')),
  coalesce(k.phone, c.phone),
  d.next_action,
  'Pipeline · ' || case d.stage
    when 'kontaktad' then 'Kontaktad' when 'svar' then 'Svar' when 'mote_bokat' then 'Möte bokat'
    when 'mote_hallet' then 'Möte hållet' when 'offert' then 'Offert' when 'kund' then 'Kund' else d.stage::text end,
  nullif(regexp_replace(coalesce(c.notes, ''), '^.*\n', ''), ''),
  (d.next_action_at at time zone 'Europe/Helsinki')::date,
  false,
  c.offer
from public.deals d
join public.companies c on c.id = d.company_id
left join public.contacts k on k.id = coalesce(
  c.sequence_contact_id,
  (select k2.id from public.contacts k2 where k2.company_id = c.id order by k2.is_primary desc, k2.created_at limit 1))
where d.stage <> 'forlorad'
  and d.next_action_channel = 'samtal'
  and d.next_action_at is not null
  and (d.next_action_at at time zone 'Europe/Helsinki')::date <= public.helsinki_today()
  and not c.do_not_contact
  and not exists (select 1 from public.tasks t where t.company_id = c.id and t.status = 'open' and t.type = 'call');

-- Partner mitt i den gamla sekvensen flyttas till närmaste nya steg. Datumet behålls.
update public.partners set sequence_step = 'mail_2'
 where sequence_step in ('nudge_mail', 'example_mail');

-- Aktiva partner som redan har bokat möte: använd senaste check-in som ungefärligt datum.
update public.partners set became_partner_at = coalesce(last_checkin_at, now())
 where sequence_status = 'partner' and became_partner_at is null;

revoke execute on function public.partner_next_seq_step(text, boolean) from public, anon;
grant execute on function public.partner_next_seq_step(text, boolean) to authenticated, service_role;
revoke execute on function public.partner_skip_step(uuid) from public, anon;
revoke execute on function public.partner_handle(uuid, text, date) from public, anon;
revoke execute on function public.partner_step_done(uuid, text, timestamptz) from public, anon;
grant execute on function public.partner_skip_step(uuid) to authenticated, service_role;
grant execute on function public.partner_handle(uuid, text, date) to authenticated, service_role;
grant execute on function public.partner_step_done(uuid, text, timestamptz) to authenticated, service_role;
