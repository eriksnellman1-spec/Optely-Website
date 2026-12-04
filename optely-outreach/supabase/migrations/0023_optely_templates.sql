-- =============================================================================
-- 0023 – Eriks godkända Optely-mallar i appen (beslut 2026-12-04).
--   Sms dag 9 för Optely-bolag (huvudkopia: mallar/outreach-mallar.md). Samtalet efter mejl 2
--   visar mallen för bolagets erbjudande, annars den gemensamma (sms-sekvens-dag-9).
-- Kräver 0021. Idempotent – säker att köra igen.
-- =============================================================================

insert into public.context_entries (kind, slug, title, content, sort_order, offer) values
  ('template', 'sms-sekvens-dag-9-optely', 'SMS: efter samtalet dag 9 (Optely, kall e-post)',
$md$Hej! Erik från Optely här, försökte nå dig angående mejlet om offertuppföljning. Ring eller svara gärna här när det passar. Mvh Erik$md$, 304, 'optely')
on conflict (slug) do update set content = excluded.content, title = excluded.title;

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

revoke execute on function public.coldmail_followup_after_sent(uuid, uuid, int, timestamptz) from public, anon, authenticated;
grant execute on function public.coldmail_followup_after_sent(uuid, uuid, int, timestamptz) to service_role;
