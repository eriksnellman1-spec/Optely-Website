-- =============================================================================
-- 0026 – Nyckeltal för Översikt (Eriks beslut 2026-12-08)
--   overview_metrics(p_offer, p_weeks) returnerar allt Översikt visar som jsonb:
--     funnel      kontaktade → svar → möten → kunder per kanal (unika bolag)
--     weekly      möten per 100 kontaktade, vecka för vecka per kanal
--     call_heat   samtal och nådda per veckodag och timme (Helsingfors-tid)
--     outcomes    samtalsutfall per erbjudande
--     email_steps kall e-post per steg: skickat, studs, svar, avregistrerade
--     industries  möten per 100 kontaktade per bransch
--     money       vunna €, pipeline €, möten per ringtimme, dagar till möte
--   Läser bara data. Kräver 0001–0025. Idempotent – säker att köra igen.
-- =============================================================================

create or replace function public.overview_metrics(p_offer text default null, p_weeks int default 8)
returns jsonb
language plpgsql
volatile
set search_path = public, pg_temp
as $$
declare
  v_weeks int := greatest(least(coalesce(p_weeks, 8), 26), 1);
  v_from timestamptz := (date_trunc('week', now() at time zone 'Europe/Helsinki') - make_interval(weeks => v_weeks - 1))
                        at time zone 'Europe/Helsinki';
  v_out jsonb := '{}'::jsonb;
begin
  -- Händelser per bolag (samma definition som offer_stats_weekly).
  create temp table if not exists _ev (company_id uuid, offer text, channel text, at timestamptz, kind text) on commit drop;
  truncate _ev;
  insert into _ev
  select a.company_id, a.offer::text, a.channel, a.occurred_at, 'kontakt'
    from public.activities a
   where a.company_id is not null and a.occurred_at >= v_from
     and (a.channel = 'samtal' or (a.channel in ('e-post', 'sms', 'linkedin') and a.type in ('skickat', 'studsat')))
  union all
  select a.company_id, a.offer::text, a.channel, a.occurred_at, 'svar'
    from public.activities a
   where a.company_id is not null and a.occurred_at >= v_from
     and ((a.channel = 'samtal' and a.outcome not in ('no_answer', 'voicemail'))
          or (a.channel = 'e-post' and a.type = 'svar' and a.outcome not in ('out_of_office', 'unclassified'))
          or (a.channel = 'linkedin' and a.type = 'svar'))
  union all
  select m.company_id, c.offer::text, public.attributed_channel(m.company_id, m.created_at), m.created_at, 'bokat'
    from public.meetings m join public.companies c on c.id = m.company_id
   where m.created_at >= v_from
  union all
  select d.company_id, d.offer::text, public.attributed_channel(d.company_id, d.won_at), d.won_at, 'avtal'
    from public.deals d where d.won_at is not null and d.won_at >= v_from;
  delete from _ev where offer is null or (p_offer is not null and offer <> p_offer);

  -- Tratt per kanal + alla kanaler
  v_out := v_out || jsonb_build_object('funnel', coalesce((
    select jsonb_agg(jsonb_build_object(
             'channel', ch, 'contacted', contacted, 'replies', replies, 'booked', booked, 'won', won)
             order by ch = 'alla' desc, contacted desc)
      from (
        select coalesce(channel, 'alla') as ch,
               count(distinct company_id) filter (where kind = 'kontakt')::int as contacted,
               count(distinct company_id) filter (where kind = 'svar')::int as replies,
               count(*) filter (where kind = 'bokat')::int as booked,
               count(*) filter (where kind = 'avtal')::int as won
          from _ev group by grouping sets ((channel), ())
      ) f
     where contacted > 0 or booked > 0 or won > 0), '[]'::jsonb));

  -- Vecka för vecka
  v_out := v_out || jsonb_build_object('weekly', coalesce((
    select jsonb_agg(jsonb_build_object('week', wk, 'channel', ch, 'contacted', contacted, 'booked', booked, 'replies', replies)
             order by wk, ch)
      from (
        select date_trunc('week', at at time zone 'Europe/Helsinki')::date as wk,
               coalesce(channel, 'alla') as ch,
               count(distinct company_id) filter (where kind = 'kontakt')::int as contacted,
               count(distinct company_id) filter (where kind = 'svar')::int as replies,
               count(*) filter (where kind = 'bokat')::int as booked
          from _ev
         group by grouping sets ((date_trunc('week', at at time zone 'Europe/Helsinki')::date, channel),
                                 (date_trunc('week', at at time zone 'Europe/Helsinki')::date))
      ) w), '[]'::jsonb));

  -- Branscher
  v_out := v_out || jsonb_build_object('industries', coalesce((
    select jsonb_agg(jsonb_build_object('industry', industry, 'contacted', contacted, 'booked', booked, 'won', won)
             order by booked desc, contacted desc)
      from (
        select coalesce(nullif(trim(c.industry), ''), 'Okänd bransch') as industry,
               count(distinct e.company_id) filter (where e.kind = 'kontakt')::int as contacted,
               count(*) filter (where e.kind = 'bokat')::int as booked,
               count(*) filter (where e.kind = 'avtal')::int as won
          from _ev e join public.companies c on c.id = e.company_id
         group by 1
         having count(distinct e.company_id) filter (where e.kind = 'kontakt') > 0
         order by 3 desc, 2 desc
         limit 12
      ) i), '[]'::jsonb));

  -- Samtal per veckodag och timme
  v_out := v_out || jsonb_build_object('call_heat', coalesce((
    select jsonb_agg(jsonb_build_object('dow', dow, 'hour', hr, 'calls', calls, 'reached', reached) order by dow, hr)
      from (
        select extract(isodow from x.called_at at time zone 'Europe/Helsinki')::int as dow,
               extract(hour from x.called_at at time zone 'Europe/Helsinki')::int as hr,
               count(*)::int as calls,
               count(*) filter (where x.outcome::text not in ('no_answer', 'voicemail'))::int as reached
          from public.calls x join public.companies c on c.id = x.company_id
         where x.called_at >= v_from and (p_offer is null or c.offer::text = p_offer)
         group by 1, 2
      ) h), '[]'::jsonb));

  -- Samtalsutfall
  v_out := v_out || jsonb_build_object('outcomes', coalesce((
    select jsonb_agg(jsonb_build_object('offer', offer, 'outcome', outcome, 'n', n) order by offer, n desc)
      from (
        select c.offer::text as offer, x.outcome::text as outcome, count(*)::int as n
          from public.calls x join public.companies c on c.id = x.company_id
         where x.called_at >= v_from and (p_offer is null or c.offer::text = p_offer)
         group by 1, 2
      ) o), '[]'::jsonb));

  -- Kall e-post per steg (Smartlead: mallös med external_id)
  v_out := v_out || jsonb_build_object('email_steps', coalesce((
    select jsonb_agg(jsonb_build_object('step', step, 'sent', sent, 'bounced', bounced, 'replies', replies, 'unsubscribed', unsub)
             order by step)
      from (
        select coalesce(e.sequence_step, 1) as step,
               count(distinct e.id)::int as sent,
               count(distinct e.id) filter (where e.status = 'bounced')::int as bounced,
               count(distinct r.id) filter (where r.classification not in ('unsubscribe', 'out_of_office', 'unclassified'))::int as replies,
               count(distinct r.id) filter (where r.classification = 'unsubscribe')::int as unsub
          from public.emails e
          join public.companies c on c.id = e.company_id
          left join public.replies r on r.email_id = e.id
         where e.template is null and e.external_id is not null
           and coalesce(e.sent_at, e.created_at) >= v_from
           and e.status in ('sent', 'replied', 'bounced')
           and (p_offer is null or c.offer::text = p_offer)
         group by 1
      ) s), '[]'::jsonb));

  -- Pengar och tid
  v_out := v_out || jsonb_build_object('money', (
    select jsonb_build_object(
      'won_eur', coalesce((select sum(d.value_eur) from public.deals d
                            where d.won_at >= v_from and (p_offer is null or d.offer::text = p_offer)), 0),
      'won_count', (select count(*) from public.deals d
                     where d.won_at >= v_from and (p_offer is null or d.offer::text = p_offer)),
      'pipeline_eur', coalesce((select sum(d.value_eur) from public.deals d
                                 where d.won_at is null and d.stage not in ('kund', 'forlorad')
                                   and (p_offer is null or d.offer::text = p_offer)), 0),
      'pipeline_count', (select count(*) from public.deals d
                          where d.won_at is null and d.stage in ('mote_bokat', 'mote_hallet', 'offert')
                            and (p_offer is null or d.offer::text = p_offer)),
      -- Ringtid: samtalets längd, annars 5 minuter (Eriks ringtider räknar 5 min per samtal)
      'call_hours', coalesce((select round(sum(coalesce(nullif(x.duration_seconds, 0), 300)) / 3600.0, 1)
                               from public.calls x join public.companies c on c.id = x.company_id
                              where x.called_at >= v_from and (p_offer is null or c.offer::text = p_offer)), 0),
      'call_booked', (select count(*) from _ev where kind = 'bokat' and channel = 'samtal'),
      'days_to_meeting', (
        select percentile_cont(0.5) within group (order by extract(epoch from m.created_at - fc.first_at) / 86400.0)
          from public.meetings m
          join public.companies c on c.id = m.company_id
          join lateral (
            select min(a.occurred_at) as first_at from public.activities a
             where a.company_id = m.company_id
               and (a.channel = 'samtal' or (a.channel in ('e-post', 'sms', 'linkedin') and a.type in ('skickat', 'studsat')))
          ) fc on fc.first_at is not null and fc.first_at <= m.created_at
         where m.created_at >= v_from and (p_offer is null or c.offer::text = p_offer)),
      'meetings_held', (select count(*) from public.meetings m join public.companies c on c.id = m.company_id
                         where m.starts_at >= v_from and m.status = 'held' and (p_offer is null or c.offer::text = p_offer)),
      'meetings_no_show', (select count(*) from public.meetings m join public.companies c on c.id = m.company_id
                            where m.starts_at >= v_from and m.status = 'no_show' and (p_offer is null or c.offer::text = p_offer))
    )));

  return v_out || jsonb_build_object('from', v_from, 'weeks', v_weeks);
end;
$$;

revoke execute on function public.overview_metrics(text, int) from public, anon;
grant execute on function public.overview_metrics(text, int) to authenticated, service_role;
