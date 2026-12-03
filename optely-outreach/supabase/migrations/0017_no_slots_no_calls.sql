-- =============================================================================
-- 0017 – Inga ringtider = inga ringdagar (beslut 2026-12-03).
--   Ersätter reservregeln i 0016 (måndag–fredag när inga ringtider finns).
--   En ringdag är bara en dag med minst en ringtid. Finns ingen ringtid en vecka
--   släpps inga nya kalla samtal in den veckan.
-- Kräver 0016. Idempotent – säker att köra igen.
-- =============================================================================

create or replace function public.is_call_day(p_day date)
returns boolean
language plpgsql
stable
as $$
declare
  v jsonb;
  v_date text := to_char(p_day, 'YYYY-MM-DD');
  v_dow text := trim(to_char(p_day, 'day'));
begin
  select value into v from public.settings where key = 'call_slots';
  if v is null then
    return false;
  end if;

  if exists (select 1 from jsonb_array_elements(coalesce(v -> 'extra', '[]'::jsonb)) e
              where e ->> 'date' = v_date) then
    return true;
  end if;

  return exists (
    select 1 from jsonb_array_elements(coalesce(v -> 'weekly', '[]'::jsonb)) w
     where w ->> 'day' = v_dow
       and not exists (select 1 from jsonb_array_elements(coalesce(v -> 'skip', '[]'::jsonb)) k
                        where k ->> 'date' = v_date and k ->> 'start' = w ->> 'start'));
end;
$$;

revoke execute on function public.is_call_day(date) from public, anon;
grant execute on function public.is_call_day(date) to authenticated, service_role;
