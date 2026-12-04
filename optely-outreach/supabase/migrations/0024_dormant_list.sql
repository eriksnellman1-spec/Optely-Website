-- =============================================================================
-- 0024 – Vilande-lista: bolag som inte svarat på kall e-post (Eriks beslut 2026-12-04)
--   * companies.dormant_exported_at: när bolaget exporterades till vilande-mejlet.
--   * dormant_due (vy): bolag där sista kalla mejlet (steg 3) gick för minst 3 månader
--     sedan, som fortfarande är I sekvens (inget svar, inget utfall i telefon), inte är
--     Kontakta ej och inte redan exporterats till vilande-mejlet.
--   * dormant_export(): hämtar bolagen som CSV-rader till Smartlead och markerar dem.
--   * coldmail_followup_after_sent: inga nya samtal efter vilande-mejlet.
-- Kräver 0001–0023. Idempotent – säker att köra igen.
-- =============================================================================

alter table public.companies add column if not exists dormant_exported_at timestamptz;
comment on column public.companies.dormant_exported_at is 'När bolaget exporterades till vilande-mejlet (Smartlead), ca 3 mån efter sista kalla mejlet.';

create or replace view public.dormant_due
with (security_invoker = true) as
with cm as (
  select e.company_id,
         min(e.sent_at) as first_sent_at,
         max(e.sent_at) filter (where e.sequence_step >= 3) as last_step3_at
    from public.emails e
   where e.template is null and e.external_id is not null and e.sent_at is not null
   group by e.company_id
)
select c.id as company_id, c.name, c.offer, c.city, c.business_id, c.website,
       coalesce(cm.first_sent_at, c.sequence_started_at) as first_contact_at,
       cm.last_step3_at,
       (cm.last_step3_at + interval '3 months') as due_at,
       k.id as contact_id, k.email, k.first_name, k.last_name,
       coalesce(nullif(trim(k.phone), ''), c.phone) as phone
  from public.companies c
  join cm on cm.company_id = c.id and cm.last_step3_at is not null
  left join lateral (
    select k.* from public.contacts k
     where k.company_id = c.id and not k.do_not_contact and coalesce(trim(k.email), '') <> ''
     order by (k.id = c.sequence_contact_id) desc, k.is_primary desc, k.created_at
     limit 1
  ) k on true
 where c.status = 'in_sequence' and not c.do_not_contact and c.dormant_exported_at is null
   and not exists (select 1 from public.replies r where r.company_id = c.id and r.received_at > cm.first_sent_at);

create or replace function public.dormant_export(p_offer text default null)
returns jsonb
language plpgsql
as $$
declare
  v_rows jsonb;
begin
  with picked as (
    select d.* from public.dormant_due d
     where d.due_at <= now() and d.email is not null
       and (p_offer is null or d.offer::text = p_offer)
  ), marked as (
    update public.companies c set dormant_exported_at = now()
      from picked p where c.id = p.company_id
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
           'phone', coalesce(p.phone, ''),
           'first_contact_at', p.first_contact_at
         ) order by p.name), '[]'::jsonb)
    into v_rows
    from picked p
   where p.company_id in (select id from marked);
  return v_rows;
end;
$$;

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
  if not found or c.do_not_contact or c.status <> 'in_sequence' or c.dormant_exported_at is not null then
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
      from public.context_entries e
     where e.slug in ('sms-sekvens-dag-9-' || c.offer::text, 'sms-sekvens-dag-9')
     order by (e.slug = 'sms-sekvens-dag-9-' || c.offer::text) desc
     limit 1;
  end if;

  insert into public.tasks (type, title, description, priority, company_id, contact_id, due_at, coldmail_step)
  values ('call',
          case when p_step = 1 then 'Samtal efter mejl 1: ' else 'Samtal efter mejl 2 + sms: ' end || c.name,
          v_sms, 2, c.id, v_contact, v_due, p_step)
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.dormant_export(text) from public, anon;
grant execute on function public.dormant_export(text) to authenticated, service_role;
revoke execute on function public.coldmail_followup_after_sent(uuid, uuid, int, timestamptz) from public, anon, authenticated;
grant execute on function public.coldmail_followup_after_sent(uuid, uuid, int, timestamptz) to service_role;
grant select on public.dormant_due to authenticated, service_role;
