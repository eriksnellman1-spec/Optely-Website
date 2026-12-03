-- =============================================================================
-- 0020 – Partner från Smartlead kopplas alltid (beslut 2026-12-03).
--   1. Exakt adress i partners.email.
--   2. Samma företagsdomän som partnerns e-post (som Gmail-synken; gmail.com m.fl. räknas inte).
--   3. Samma domän som webben i partnerns anteckning ("Webb: ...") hos en partner utan e-post
--      (flera träffar: den äldsta). Adressen sparas då på partnern, så att Gmail-synken hittar den.
--   4. Ingen träff och kampanjens namn börjar med "Partner": en ny partner skapas
--      (bara för skickat och svar).
--   n8n skickar campaign_name, company_name, first_name och last_name med händelsen.
-- Kräver 0019. Idempotent – säker att köra igen.
-- =============================================================================

create or replace function public.coldmail_partner(p jsonb)
returns uuid
language plpgsql
as $$
declare
  v_email text := lower(nullif(trim(p ->> 'email'), ''));
  v_event text := lower(coalesce(p ->> 'event', ''));
  v_domain text := public.norm_domain(lower(nullif(trim(p ->> 'email'), '')));
  v_campaign text := coalesce(nullif(trim(p ->> 'campaign_name'), ''), '');
  v_person text := nullif(trim(concat_ws(' ', nullif(trim(p ->> 'first_name'), ''), nullif(trim(p ->> 'last_name'), ''))), '');
  v_company text := nullif(trim(p ->> 'company_name'), '');
  v_id uuid;
begin
  if v_email is null then return null; end if;

  select pa.id into v_id from public.partners pa where lower(pa.email) = v_email order by pa.created_at limit 1;
  if v_id is not null then return v_id; end if;

  if v_domain is not null then
    select pa.id into v_id from public.partners pa
     where public.norm_domain(pa.email) = v_domain order by pa.created_at limit 1;
    if v_id is not null then return v_id; end if;

    select pa.id into v_id from public.partners pa
     where coalesce(trim(pa.email), '') = ''
       and public.norm_domain(substring(pa.notes from '(?i)webb:\s*(\S+)')) = v_domain
     order by pa.created_at, pa.name limit 1;
    if v_id is not null then
      update public.partners set email = v_email where id = v_id;
      return v_id;
    end if;
  end if;

  if v_campaign ilike 'partner%' and v_event in ('sent', 'reply') then
    insert into public.partners (name, type, contact_name, email, notes)
    values (coalesce(v_company, v_person, v_email), 'other', v_person, v_email,
            'Skapad automatiskt från Smartlead-kampanjen "' || v_campaign || '" '
              || to_char(now() at time zone 'Europe/Helsinki', 'DD.MM.YYYY') || '. Kontrollera bolag och typ.')
    returning id into v_id;
    return v_id;
  end if;

  return null;
end;
$$;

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
  -- Partnerkampanj: hitta partnern (adress, domän, webb i anteckningen) eller skapa den,
  -- och för in händelsen i partnersekvensen via partner_emails (samma väg som Gmail-mejlen).
  if v_company is null and v_email is not null then
    v_partner := public.coldmail_partner(p);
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
        update public.partners set sequence_status = 'avslutad'
         where id = v_partner and sequence_status in ('aktiv', 'vilande', 'svar');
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

revoke execute on function public.log_coldmail_event(jsonb) from public, anon, authenticated;
grant execute on function public.log_coldmail_event(jsonb) to service_role;
revoke execute on function public.coldmail_partner(jsonb) from public, anon, authenticated;
grant execute on function public.coldmail_partner(jsonb) to service_role;
