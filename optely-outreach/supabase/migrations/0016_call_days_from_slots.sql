-- =============================================================================
-- 0016 – Ringdagar styrs av ringtiderna (beslut 2026-12-03).
--   Veckoplanen tas bort ur appen. En ringdag är en dag med minst en ringtid i
--   settings.call_slots (veckoschema minus strukna tider, plus enstaka tider).
--   Finns inga ringtider alls räknas måndag–fredag som ringdagar.
--   Nya kalla samtal släpps bara in på ringdagar, och nya försök läggs på nästa ringdag.
--   Övriga kanaler (mejl) går på vardagar. settings.week_plan läses inte längre (raden får ligga kvar).
-- Kräver 0001–0015. Idempotent – säker att köra igen.
-- =============================================================================

create or replace function public.is_call_day(p_day date)
returns boolean
language plpgsql
stable
as $$
declare
  v jsonb;
  v_dow text := trim(to_char(p_day, 'day'));
begin
  select value into v from public.settings where key = 'call_slots';
  if v is null
     or (jsonb_array_length(coalesce(v -> 'weekly', '[]'::jsonb)) = 0
         and jsonb_array_length(coalesce(v -> 'extra', '[]'::jsonb)) = 0) then
    return extract(isodow from p_day) between 1 and 5;
  end if;

  if exists (select 1 from jsonb_array_elements(coalesce(v -> 'extra', '[]'::jsonb)) e
              where e ->> 'date' = to_char(p_day, 'YYYY-MM-DD')) then
    return true;
  end if;

  return exists (
    select 1 from jsonb_array_elements(coalesce(v -> 'weekly', '[]'::jsonb)) w
     where w ->> 'day' = v_dow
       and not exists (select 1 from jsonb_array_elements(coalesce(v -> 'skip', '[]'::jsonb)) k
                        where k ->> 'date' = to_char(p_day, 'YYYY-MM-DD') and k ->> 'start' = w ->> 'start'));
end;
$$;

-- Första dag EFTER p_after med kanalen. Samtal: ringdagar enligt ringtiderna. Övrigt: nästa vardag.
create or replace function public.next_channel_date(p_channel text, p_after date default null)
returns date
language plpgsql
stable
as $$
declare
  v_after date := coalesce(p_after, public.helsinki_today());
  v_day date;
begin
  if p_channel = 'phone' then
    for i in 1..21 loop
      v_day := v_after + i;
      if public.is_call_day(v_day) then return v_day; end if;
    end loop;
    return v_after + 1;
  end if;

  for i in 1..7 loop
    v_day := v_after + i;
    if extract(isodow from v_day) between 1 and 5 then return v_day; end if;
  end loop;
  return v_after + 1;
end;
$$;

-- Ingång till ringkön: dagens kvot bara på ringdagar (annars som i 0005).
create or replace function public.release_new_calls(p_count int default null)
returns int
language plpgsql
as $$
declare
  v_today date := public.helsinki_today();
  v_limit int;
  v_done int := 0;
  r record;
begin
  if p_count is null then
    if not public.is_call_day(v_today) then
      return 0;
    end if;
    select count(*) into v_done from public.companies
     where released_at >= public.helsinki_at(v_today, '00:00');
    v_limit := greatest(coalesce(public.ringpass_setting('new_per_day')::int, 15) - v_done, 0);
  else
    v_limit := greatest(p_count, 0);
  end if;

  v_done := 0;
  for r in
    select c.id, c.name,
           (select k.id from public.contacts k where k.company_id = c.id and not k.do_not_contact
             order by k.is_primary desc, k.created_at limit 1) as contact_id
      from public.companies c
     where c.status = 'new' and not c.do_not_contact and c.partner_id is null
       and not exists (select 1 from public.tasks t where t.company_id = c.id and t.status = 'open' and t.type = 'call')
     order by (coalesce(c.industry, '') ilike '%bygg%'), c.created_at, c.name
     limit v_limit
  loop
    update public.companies
       set status = 'in_sequence', call_attempt = 0, released_at = now(), sequence_started_at = now(),
           sequence_contact_id = coalesce(sequence_contact_id, r.contact_id)
     where id = r.id;
    perform public.schedule_call(r.id, r.contact_id, now(), 'Försök 1: ' || r.name, 1);
    v_done := v_done + 1;
  end loop;
  return v_done;
end;
$$;

revoke execute on function public.is_call_day(date) from public, anon;
grant execute on function public.is_call_day(date) to authenticated, service_role;
revoke execute on function public.release_new_calls(int) from public, anon;
grant execute on function public.release_new_calls(int) to authenticated, service_role;
