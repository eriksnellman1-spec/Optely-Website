-- Click and conversion log for optely.eu (no cookies, no personal data).
-- Written by the website's /api/track route with the publishable key: insert only.
create table if not exists public.site_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  event text not null check (char_length(event) between 1 and 60),
  path text check (char_length(path) <= 300),
  location text check (char_length(location) <= 60),
  locale text check (char_length(locale) <= 5),
  visitor text check (char_length(visitor) <= 40),
  referrer text check (char_length(referrer) <= 300),
  device text check (device in ('mobile', 'desktop')),
  props jsonb not null default '{}'::jsonb check (pg_column_size(props) <= 2000)
);

create index if not exists site_events_created_at_idx on public.site_events (created_at desc);
create index if not exists site_events_event_idx on public.site_events (event, created_at desc);

alter table public.site_events enable row level security;

drop policy if exists "site_events anon insert" on public.site_events;
create policy "site_events anon insert" on public.site_events
  for insert to anon with check (true);

-- Only signed-in users of the outreach app can read the log
drop policy if exists "site_events authenticated read" on public.site_events;
create policy "site_events authenticated read" on public.site_events
  for select to authenticated using (true);

grant insert on public.site_events to anon;
grant select on public.site_events to authenticated;

-- Daily summary per event for quick reading
create or replace view public.site_events_daily
with (security_invoker = true) as
select
  date_trunc('day', created_at at time zone 'Europe/Helsinki')::date as day,
  event,
  count(*) as events,
  count(distinct visitor) as visitors
from public.site_events
group by 1, 2;

grant select on public.site_events_daily to authenticated;

-- anon may only insert
revoke select, update, delete on public.site_events from anon;
revoke all on public.site_events_daily from anon;
