-- =============================================================================
-- 0022 – Påminnelse "Pausa i Smartlead" när någon svarat i telefon (beslut 2026-12-04).
--   Smartlead-planen (Base) saknar API, så appen kan inte pausa leaden själv.
--   Utfallen Möte bokat, Svar – nej, Nej inte nu, Ring ej och Skicka info på ett bolag som
--   finns i den kalla e-posten ger en uppgift "Pausa i Smartlead: <bolag>" med e-postadresserna.
--   Den visas överst på Idag och i ringpasset tills Erik bockar av den.
--   companies.coldmail_exported_at sätts vid export till Smartlead (och fylls i bakåt från loggade mejl).
-- Kräver 0021. Idempotent – säker att köra igen.
-- =============================================================================

alter table public.companies add column if not exists coldmail_exported_at timestamptz;
comment on column public.companies.coldmail_exported_at is 'När bolaget exporterades till kall e-post (Smartlead).';

update public.companies c
   set coldmail_exported_at = x.first_sent
  from (select company_id, min(coalesce(sent_at, queued_at, created_at)) as first_sent
          from public.emails
         where template is null and external_id is not null
         group by company_id) x
 where x.company_id = c.id and c.coldmail_exported_at is null;

create or replace function public.coldmail_export(p_offer text default null, p_limit int default 100)
returns jsonb
language plpgsql
as $$
declare
  v_rows jsonb;
begin
  with picked as (
    select c.id as company_id, c.name, c.business_id, c.offer, c.city, c.website, c.phone,
           k.id as contact_id, k.email, k.first_name, k.last_name, k.phone as contact_phone
      from public.companies c
      join lateral (
        select k.* from public.contacts k
         where k.company_id = c.id and not k.do_not_contact and coalesce(trim(k.email), '') <> ''
         order by k.is_primary desc, k.created_at
         limit 1
      ) k on true
     where c.status = 'new' and not c.do_not_contact and c.partner_id is null
       and (p_offer is null or c.offer::text = p_offer)
       and not exists (select 1 from public.tasks t where t.company_id = c.id and t.status = 'open' and t.type = 'call')
     order by c.created_at, c.name
     limit greatest(least(coalesce(p_limit, 100), 1000), 0)
     for update of c skip locked
  ), marked as (
    update public.companies c
       set status = 'in_sequence', sequence_started_at = coalesce(c.sequence_started_at, now()),
           sequence_contact_id = coalesce(c.sequence_contact_id, p.contact_id),
           coldmail_exported_at = coalesce(c.coldmail_exported_at, now())
      from picked p
     where c.id = p.company_id
    returning c.id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'email', lower(trim(p.email)),
           'first_name', coalesce(p.first_name, ''),
           'last_name', coalesce(p.last_name, ''),
           'company_name', p.name,
           'business_id', coalesce(p.business_id, ''),
           'offer', p.offer::text,
           'city', coalesce(p.city, ''),
           'website', coalesce(p.website, ''),
           'phone', coalesce(p.contact_phone, p.phone, '')
         ) order by p.name), '[]'::jsonb)
    into v_rows
    from picked p
   where p.company_id in (select id from marked);
  return v_rows;
end;
$$;

-- Samtal efter Smartlead-mejl (som 0021) + påminnelsen "Pausa i Smartlead" efter svar i telefon.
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
  v_result jsonb;
  v_emails text;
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

  v_result := public.apply_call_outcome_base(p_task_id, p_outcome, p_notes, p_voicemail, p_payload);

  if t.company_id is not null and p_outcome in ('booked', 'no_need', 'not_now', 'do_not_call', 'send_info') then
    select * into c from public.companies where id = t.company_id;
    if (c.coldmail_exported_at is not null
        or exists (select 1 from public.emails e where e.company_id = c.id and e.template is null and e.external_id is not null))
       and not exists (select 1 from public.tasks x where x.company_id = c.id and x.status = 'open'
                          and x.title like 'Pausa i Smartlead:%') then
      select string_agg(distinct lower(trim(k.email)), ', ') into v_emails
        from public.contacts k where k.company_id = c.id and coalesce(trim(k.email), '') <> '';
      insert into public.tasks (type, title, description, priority, company_id, due_at)
      values ('other', 'Pausa i Smartlead: ' || c.name, v_emails, 1, c.id, now());
    end if;
  end if;
  return v_result;
end;
$$;

revoke execute on function public.apply_call_outcome(uuid, text, text, boolean, jsonb) from public, anon;
grant execute on function public.apply_call_outcome(uuid, text, text, boolean, jsonb) to authenticated, service_role;
