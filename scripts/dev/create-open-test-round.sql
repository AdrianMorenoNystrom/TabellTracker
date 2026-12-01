-- Test data only. Run through create-open-test-round.mjs, which pins the DEV project.
-- Uses the existing import RPC; does not change schema, functions, auth or old coupons.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '15s';
select pg_advisory_xact_lock(4971002);

do $fixture$
declare
  fixture_name constant text := 'dev-realtime-test-v1';
  coupon bigint;
  captured timestamptz := clock_timestamp();
  closes timestamptz := captured + interval '2 days';
  events jsonb;
  payload jsonb;
begin
  -- Re-running this script never clears anyone's test selections.
  select d.draw_number into coupon
  from public.live_draws d
  where d.status = 'open' and d.reg_close_time > captured
    and exists (select 1 from public.live_observations o
      where o.draw_number = d.draw_number and o.raw->>'fixture' = fixture_name)
  order by d.reg_close_time limit 1;
  if coupon is not null then
    if (select count(*) from public.live_events e where e.draw_number = coupon) <> 13 then
      raise exception 'Den befintliga testkupongen saknar matcher. Ingen data har ändrats.';
    end if;
    return;
  end if;

  if (select count(*) from public.live_rotation) <> 4
    or exists (select 1 from public.live_rotation r left join public.live_members m
      on m.player_id = r.player_id where m.player_id is null or not m.active) then
    raise exception 'Fyra befintliga aktiva spelare krävs. Ingen identitet eller behörighet ändras.';
  end if;

  coupon := 900000000000 + floor(extract(epoch from captured))::bigint;
  while exists (select 1 from public.live_draws d where d.draw_number = coupon) loop
    coupon := coupon + 1;
  end loop;

  select jsonb_agg(jsonb_build_object(
    'event_number', n, 'match_id', 'dev-test-' || coupon || '-' || n,
    'home_team', 'TEST ' || home, 'away_team', 'TEST ' || away,
    'kickoff', closes, 'league', 'TEST · liveuppdatering', 'country', 'Test',
    'sport_event_status', 'NotStarted', 'cancelled', false,
    'odds', jsonb_build_array(1.8, 3.5, 4.2),
    'crowd', jsonb_build_array(0.55, 0.25, 0.20),
    'odds_source_updated_at', captured, 'crowd_source_updated_at', captured
  ) order by n) into events from (values
    (1,'Arsenal','Chelsea'), (2,'Liverpool','Everton'), (3,'Leeds','Burnley'),
    (4,'Fulham','Brentford'), (5,'Newcastle','Sunderland'),
    (6,'Brighton','Bournemouth'), (7,'Tottenham','West Ham'),
    (8,'Aston Villa','Nottingham'), (9,'Derby','Watford'),
    (10,'Norwich','Coventry'), (11,'Blackburn','Bristol City'),
    (12,'Southampton','Swansea'), (13,'Middlesbrough','Millwall')
  ) as teams(n,home,away);

  payload := jsonb_build_object('draw_number', coupon,
    'reg_open_time', captured - interval '1 minute', 'reg_close_time', closes,
    'draw_state', 'Open', 'row_price', 1, 'events', events);

  -- Normal automatic market sync is not due during this synthetic coupon's lifetime.
  -- This coupon tests picks/Realtime, not the external football provider.
  perform public.live_import_draw(payload,
    jsonb_build_object('fixture', fixture_name, 'test', true), captured, closes);
end
$fixture$;

select d.draw_number, d.round_number, d.status, d.reg_close_time,
  (select count(*) from public.live_events e where e.draw_number = d.draw_number) as matches,
  (select count(*) from public.live_events e where e.draw_number = d.draw_number
    and e.player_id is not null) as claimed_matches
from public.live_draws d
where d.status = 'open' and d.reg_close_time > clock_timestamp()
  and exists (select 1 from public.live_observations o where o.draw_number = d.draw_number
    and o.raw->>'fixture' = 'dev-realtime-test-v1')
order by d.reg_close_time limit 1;
commit;
