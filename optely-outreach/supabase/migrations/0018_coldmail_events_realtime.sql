-- =============================================================================
-- 0018 – Kall e-post (Smartlead via n8n) och realtid (beslut 2026-12-03).
--   * coldmail_export(): bolag att ladda upp som CSV i Smartlead. Bolagen markeras
--     "I sekvens" direkt så att de inte samtidigt släpps in som kalla samtal.
--   * log_coldmail_event(): n8n skickar skickat / svar / studs / avregistrering.
--     Matchning på kontaktens e-post, annars FO-nummer.
--     Svar: bolaget stoppas i alla kanaler och hamnar under "Svar att behandla"
--     (bara en signal, svarstexten sparas inte). Avregistrering = Kontakta ej.
--   * Realtid: tabellerna som ändras av svar och samtal läggs i supabase_realtime
--     så att appen uppdateras utan omladdning.
-- Kräver 0001–0017. Idempotent – säker att köra igen.
-- =============================================================================

create unique index if not exists emails_external_id_key on public.emails (external_id) where external_id is not null;
create index if not exists contacts_email_lower_idx on public.contacts (lower(email));

-- -----------------------------------------------------------------------------
-- Export till Smartlead
-- -----------------------------------------------------------------------------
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
           sequence_contact_id = coalesce(c.sequence_contact_id, p.contact_id)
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

-- -----------------------------------------------------------------------------
-- Händelser från kall e-post
--   p = { event: sent|reply|bounce|unsubscribe, email, business_id, step, subject,
--         message_id, campaign, occurred_at }
-- -----------------------------------------------------------------------------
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
begin
  if v_event not in ('sent', 'reply', 'bounce', 'unsubscribe') then
    return jsonb_build_object('ok', false, 'reason', 'unknown_event');
  end if;

  if v_email is not null then
    select k.id, k.company_id into v_contact, v_company
      from public.contacts k where lower(k.email) = v_email
     order by k.is_primary desc, k.created_at limit 1;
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

revoke execute on function public.coldmail_export(text, int) from public, anon;
grant execute on function public.coldmail_export(text, int) to authenticated, service_role;
revoke execute on function public.log_coldmail_event(jsonb) from public, anon, authenticated;
grant execute on function public.log_coldmail_event(jsonb) to service_role;

-- -----------------------------------------------------------------------------
-- Realtid
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    return;
  end if;
  foreach t in array array['tasks', 'replies', 'emails', 'partner_emails', 'meetings', 'calls'] loop
    if not exists (select 1 from pg_publication_tables
                    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;
