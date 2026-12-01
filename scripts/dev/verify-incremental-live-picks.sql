-- DEV only. Exercise the deployed RPC using existing members on a temporary
-- coupon. All test rows and picks roll back; existing coupons are never edited.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '15s';
select pg_advisory_xact_lock(4971002);
do $verify$
declare
  source public.live_draws;
  scratch public.live_draws;
  actor_id bigint; actor_uid uuid; other_id bigint; other_uid uuid;
  quota integer; n integer; saved jsonb; match_id text;
begin
  select d.* into strict source from public.live_draws d
    where d.status='open' and d.reg_close_time>clock_timestamp()
      and exists(select 1 from public.live_observations o where o.draw_number=d.draw_number
        and o.raw->>'fixture'='dev-realtime-test-v1') order by d.reg_close_time limit 1;
  select player_id,auth_user_id into strict actor_id,actor_uid from public.live_members
    where active and not is_admin and auth_user_id is not null order by player_id limit 1;
  select player_id,auth_user_id into strict other_id,other_uid from public.live_members
    where active and not is_admin and auth_user_id is not null and player_id<>actor_id order by player_id limit 1;

  scratch := source;
  scratch.draw_number := source.draw_number+1;
  while exists(select 1 from public.live_draws where draw_number=scratch.draw_number) loop
    scratch.draw_number := scratch.draw_number+1;
  end loop;
  select max(round_number)+1 into scratch.round_number from public.live_draws where season_id=source.season_id;
  scratch.round_id := null;
  scratch.reg_open_time := clock_timestamp()-interval '1 minute';
  scratch.reg_close_time := clock_timestamp()+interval '1 hour';
  insert into public.live_draws select (scratch).*;
  insert into public.live_events(draw_number,event_number,match_id,home_team,away_team)
    select scratch.draw_number,event_number,'rollback-test-'||scratch.draw_number||'-'||event_number,home_team,away_team
      from public.live_events where draw_number=source.draw_number;
  quota := case when actor_id=scratch.four_player_id then 4 else 3 end;
  perform set_config('request.jwt.claim.sub',actor_uid::text,true);
  for n in 1..quota loop
    match_id := 'rollback-test-'||scratch.draw_number||'-'||n;
    saved := public.live_save_pick(scratch.draw_number,n,'1',match_id,0,actor_id);
    if saved->>'pick'<>'1' or (saved->>'player_id')::bigint<>actor_id then
      raise exception 'First sign was not saved and claimed';
    end if;
  end loop;
  if (select complete from public.live_status(scratch.draw_number) where player_id=actor_id) then
    raise exception 'Partial row was incorrectly marked complete';
  end if;
  match_id := 'rollback-test-'||scratch.draw_number||'-1';
  perform set_config('request.jwt.claim.sub',other_uid::text,true);
  begin
    perform public.live_save_pick(scratch.draw_number,1,'X',match_id,1,other_id);
    raise exception 'Another player stole the first-sign reservation';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub',actor_uid::text,true);
  for n in 1..2 loop
    perform public.live_save_pick(scratch.draw_number,n,'1X','rollback-test-'||scratch.draw_number||'-'||n,1,actor_id);
  end loop;
  if not (select complete from public.live_status(scratch.draw_number) where player_id=actor_id) then
    raise exception 'Complete row was not recognized';
  end if;
  perform public.live_save_pick(scratch.draw_number,1,'1',match_id,2,actor_id);
  if (select complete from public.live_status(scratch.draw_number) where player_id=actor_id) then
    raise exception 'Removing a half sign did not mark the row incomplete';
  end if;
  saved := public.live_save_pick(scratch.draw_number,1,'',match_id,3,actor_id);
  if saved->>'player_id' is not null then raise exception 'Clearing all signs did not release ownership'; end if;
  perform set_config('request.jwt.claim.sub',other_uid::text,true);
  saved := public.live_save_pick(scratch.draw_number,1,'2',match_id,4,other_id);
  if (saved->>'player_id')::bigint<>other_id then raise exception 'Released match could not be claimed'; end if;
end
$verify$;
rollback;
