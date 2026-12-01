begin;
set local lock_timeout = '5s';
select pg_advisory_xact_lock(4971002);

-- Persist each sign immediately, including a single sign that may become a half.
-- Match quotas and at most two halves still apply. live_status/live_settle retain
-- the requirement of exactly two halves before a row is complete or can settle.
create or replace function public.live_save_pick(p_draw_number bigint,p_event_number integer,p_pick text,p_match_id text,
  p_revision integer,p_player_id bigint default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare d public.live_draws; e public.live_events; previous public.live_picks; saved public.live_picks;
  admin boolean; actor bigint; target bigint; quota integer; picked integer; halves integer;
begin
  perform pg_advisory_xact_lock(4971002);
  actor := public.live_player_id();
  admin := public.live_is_admin();
  if actor is null then raise exception 'Aktivt medlemskap krävs' using errcode='42501'; end if;
  select * into d from public.live_draws where draw_number=p_draw_number for update;
  if not found then raise exception 'Kupongen saknas'; end if;
  select * into e from public.live_events where draw_number=p_draw_number and event_number=p_event_number;
  if not found or e.match_id is distinct from p_match_id then raise exception 'Matchen har ändrats. Ladda om.'; end if;
  if not admin and (d.status<>'open' or d.reg_close_time<=clock_timestamp()
    or d.reg_open_time>clock_timestamp()) then
    raise exception 'Du får inte ändra detta tips efter spelstopp eller före öppning' using errcode='42501'; end if;
  if not admin and ((e.player_id is not null and e.player_id<>actor)
    or (p_player_id is not null and p_player_id<>actor)) then
    raise exception 'Matchen är redan tagen av en annan spelare' using errcode='42501'; end if;
  if e.player_id is not null and p_player_id is not null and e.player_id<>p_player_id then
    raise exception 'Matchen är redan tagen av en annan spelare'; end if;
  target := coalesce(e.player_id,p_player_id,actor);
  if not exists(select 1 from public.live_members where player_id=target and active) then
    raise exception 'Spelaren saknas eller är inaktiverad'; end if;
  quota := case when target=d.four_player_id then 4 else 3 end;
  if p_pick is null or p_pick not in ('','1','X','2','1X','12','X2') then raise exception 'Högst två tecken per match'; end if;
  select * into previous from public.live_picks where draw_number=p_draw_number and event_number=p_event_number;
  if coalesce(previous.revision,0) is distinct from p_revision then
    raise exception 'Tipset har ändrats på en annan enhet. Ladda om.' using errcode='40001'; end if;
  select count(*) filter(where p.pick<>''),count(*) filter(where length(p.pick)=2)
    into picked,halves
    from public.live_events ev join public.live_picks p using(draw_number,event_number,match_id)
    where ev.draw_number=p_draw_number and ev.player_id=target and ev.event_number<>p_event_number;
  if p_pick<>'' and picked>=quota then raise exception 'Du har redan valt dina % matcher',quota; end if;
  if length(p_pick)=2 and halves>=2 then raise exception 'Högst två halvgarderingar per spelare'; end if;
  if d.status='settled' and (p_pick='' or length(p_pick)<>length(previous.pick)) then
    raise exception 'En rättad omgång måste förbli komplett. Använd en samlad adminrättning.'; end if;
  update public.live_events set player_id=case when p_pick='' then null else target end
    where draw_number=p_draw_number and event_number=p_event_number;
  insert into public.live_picks(draw_number,event_number,pick,match_id,revision,updated_by,entered_by_admin)
    values(p_draw_number,p_event_number,p_pick,p_match_id,coalesce(previous.revision,0)+1,auth.uid(),admin)
  on conflict(draw_number,event_number) do update set pick=excluded.pick,match_id=excluded.match_id,
    revision=excluded.revision,updated_by=excluded.updated_by,entered_by_admin=excluded.entered_by_admin,updated_at=clock_timestamp()
  returning * into saved;
  insert into public.live_pick_audit(draw_number,event_number,old_pick,new_pick,match_id,updated_by,entered_by_admin)
    values(p_draw_number,p_event_number,previous.pick,p_pick,p_match_id,auth.uid(),admin);
  perform public.live_settle(p_draw_number);
  return to_jsonb(saved)||jsonb_build_object('player_id',case when p_pick='' then null else target end);
end $$;
revoke all on function public.live_save_pick(bigint,integer,text,text,integer,bigint) from public,anon;
grant execute on function public.live_save_pick(bigint,integer,text,text,integer,bigint) to authenticated;
commit;
