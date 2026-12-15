-- Svarsagent (Erik 14.12.2026): n8n skriver ett svarsförslag i Eriks ton på vanliga svar
-- (intresserad, senare, fel person, nej tack, avregistrering). Unika svar (frågor, övrigt) får inget förslag.
-- Erik skickar förslaget direkt från appen; det går ut från samma Smartlead-inkorg som kontakten svarade till.

alter table public.conversations add column if not exists inbox text;
alter table public.conversations add column if not exists in_subject text;
alter table public.conversations add column if not exists draft_subject text;
alter table public.conversations add column if not exists draft_body text;
alter table public.conversations add column if not exists draft_status text
  check (draft_status in ('pending', 'sent', 'dismissed'));
alter table public.conversations add column if not exists draft_sent_at timestamptz;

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
         inbox = coalesce(nullif(lower(trim(p_ai ->> 'inbox')), ''), cv.inbox),
         in_subject = coalesce(nullif(trim(p_ai ->> 'subject'), ''), cv.in_subject),
         -- Ett nytt svar ersätter ett gammalt förslag. Unika svar får inget förslag.
         draft_subject = nullif(trim(p_ai ->> 'draft_subject'), ''),
         draft_body = nullif(trim(p_ai ->> 'draft_body'), ''),
         draft_status = case when nullif(trim(p_ai ->> 'draft_body'), '') is not null then 'pending' end,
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
  nt.conversation_step as next_task_step,
  cv.inbox,
  cv.in_subject,
  cv.draft_subject,
  cv.draft_body,
  cv.draft_status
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
