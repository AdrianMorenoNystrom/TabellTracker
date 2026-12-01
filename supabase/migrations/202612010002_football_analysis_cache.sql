begin;
-- Independent, server-only cache. No changes to tips, results or memberships.
create table public.football_analysis_cache (
  cache_key text primary key check(length(cache_key)<=500),
  payload jsonb, expires_at timestamptz not null default '-infinity',
  lease_token uuid, leased_until timestamptz
);
create table public.football_analysis_budget (
  singleton boolean primary key default true check(singleton),
  request_day date not null default (now() at time zone 'UTC')::date,
  calls integer not null default 0,
  next_at timestamptz not null default '-infinity',
  blocked_until timestamptz not null default '-infinity',
  inflight_until timestamptz, inflight_token uuid,
  remaining_minute integer
);
alter table public.football_analysis_cache enable row level security;
alter table public.football_analysis_budget enable row level security;
revoke all on public.football_analysis_cache,public.football_analysis_budget from public,anon,authenticated;
grant all on public.football_analysis_cache,public.football_analysis_budget to service_role;

create function public.football_cache_claim(p_key text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c public.football_analysis_cache; b public.football_analysis_budget; t uuid; wait_until timestamptz;
begin
  if length(p_key)>500 then raise exception 'Invalid cache key'; end if;
  insert into public.football_analysis_budget(singleton) values(true) on conflict do nothing;
  select * into b from public.football_analysis_budget where singleton for update;
  insert into public.football_analysis_cache(cache_key) values(p_key) on conflict do nothing;
  select * into c from public.football_analysis_cache where cache_key=p_key for update;
  if c.expires_at>clock_timestamp() and c.payload is not null then return jsonb_build_object('cached',c.payload); end if;
  wait_until:=greatest(b.next_at,b.blocked_until,coalesce(b.inflight_until,'-infinity'),coalesce(c.leased_until,'-infinity'));
  if wait_until>clock_timestamp() then
    return jsonb_build_object('state','wait','waitMs',case when b.inflight_until>clock_timestamp() and b.blocked_until<=clock_timestamp() then 500 else ceil(extract(epoch from(wait_until-clock_timestamp()))*1000) end,
      'stale',case when (c.payload->>'at')::timestamptz>clock_timestamp()-interval '7 days' then c.payload else null end);
  end if;
  t:=gen_random_uuid();
  update public.football_analysis_cache set lease_token=t,leased_until=clock_timestamp()+interval '20 seconds' where cache_key=p_key;
  update public.football_analysis_budget set calls=case when request_day=(now() at time zone 'UTC')::date then calls+1 else 1 end,
    request_day=(now() at time zone 'UTC')::date,next_at=clock_timestamp()+interval '7 seconds',inflight_until=clock_timestamp()+interval '20 seconds',inflight_token=t where singleton;
  return jsonb_build_object('state','fetch','token',t,'callsToday',(select calls from public.football_analysis_budget where singleton),'stale',case when (c.payload->>'at')::timestamptz>clock_timestamp()-interval '7 days' then c.payload else null end);
end $$;
create function public.football_cache_finish(p_key text,p_token uuid,p_payload jsonb,p_ttl integer) returns void
language plpgsql security definer set search_path='' as $$
begin
  update public.football_analysis_budget set inflight_until=null,inflight_token=null where singleton and inflight_token=p_token;
  update public.football_analysis_cache set payload=coalesce(p_payload,payload),
    expires_at=case when p_payload is null then expires_at else clock_timestamp()+make_interval(secs=>greatest(30,least(p_ttl,2592000))) end,
    lease_token=null,leased_until=null where cache_key=p_key and lease_token=p_token;
end $$;
create function public.football_api_observe(p_remaining integer,p_retry_seconds integer default 0) returns void
language plpgsql security definer set search_path='' as $$
begin
  update public.football_analysis_budget set remaining_minute=coalesce(p_remaining,remaining_minute),
    blocked_until=greatest(blocked_until,case when p_retry_seconds>0 then clock_timestamp()+make_interval(secs=>least(p_retry_seconds,3600)) else '-infinity'::timestamptz end) where singleton;
end $$;
revoke all on function public.football_cache_claim(text),public.football_cache_finish(text,uuid,jsonb,integer),public.football_api_observe(integer,integer) from public,anon,authenticated;
grant execute on function public.football_cache_claim(text),public.football_cache_finish(text,uuid,jsonb,integer),public.football_api_observe(integer,integer) to service_role;
commit;
