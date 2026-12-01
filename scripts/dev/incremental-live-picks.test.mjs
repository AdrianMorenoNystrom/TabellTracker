import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const migrationUrl = name => new URL(`../../supabase/migrations/${name}`, import.meta.url);
test('incremental picks keep server ownership, quotas, permissions and settlement rules', async t => {
  const db = new PGlite();
  try {
    const original = await readFile(migrationUrl('202609160001_live_tipping.sql'), 'utf8');
    const freeChoice = await readFile(migrationUrl('202609160003_free_match_choice.sql'), 'utf8');
    const incremental = await readFile(migrationUrl('202612010001_incremental_live_picks.sql'), 'utf8');
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
      $$;
      create table players(id bigint primary key, name text);
      create table seasons(id bigint primary key, is_current boolean);
      create table rounds(id bigint generated always as identity primary key,
        season_id bigint references seasons(id), roundnumber integer, week integer, totalscore integer);
      create table round_players(round_id bigint references rounds(id), player_id bigint references players(id),
        matches_picked integer, score integer);
      insert into players values (1,'Ompen'),(2,'Sillen'),(3,'Adrian'),(4,'Danne');
      insert into seasons values (1,true);
      insert into auth.users select ('00000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid from generate_series(1,4) n;
    `);
    await db.exec(original.slice(original.indexOf('create table public.live_members ('), original.indexOf('create function public.live_player_id()')));
    for (const name of ['live_player_id', 'live_is_admin', 'live_settle']) {
      await db.exec(original.match(new RegExp(`create function public\\.${name}\\([\\s\\S]*?\\$\\$;`))[0]);
    }
    await db.exec(freeChoice.match(/create or replace function public\.live_status\([\s\S]*?\$\$;/)[0]);
    await db.exec(incremental);
    await db.exec(`
      update live_members set auth_user_id=('00000000-0000-0000-0000-'||lpad(player_id::text,12,'0'))::uuid;
      insert into live_draws(draw_number,season_id,round_number,four_player_id,reg_close_time,draw_state,row_price,status,retrieved_at,next_fetch_at)
        values(1,1,1,1,now()+interval '1 day','Open',1,'open',now(),now()+interval '1 day');
      insert into live_events(draw_number,event_number,match_id,home_team,away_team)
        select 1,n,'match-'||n,'Home','Away' from generate_series(1,13) n;
    `);
    const actor = n => db.query("select set_config('request.jwt.claim.sub',$1,false)", [n ? `00000000-0000-0000-0000-${String(n).padStart(12,'0')}` : '']);
    const save = async (n,pick,revision=0,player=null,match=`match-${n}`) =>
      (await db.query('select public.live_save_pick(1,$1,$2,$3,$4,$5) as saved', [n,pick,match,revision,player])).rows[0].saved;
    const status = async player => (await db.query('select * from public.live_status(1) where player_id=$1',[player])).rows[0];
    const reset = async () => {
      await db.exec(`delete from live_pick_audit; delete from live_results; delete from live_picks;
        update live_events set player_id=null;
        update live_draws set status='open',reg_close_time=now()+interval '1 day',round_id=null;
        delete from round_players; delete from rounds;`);
      await actor(3);
    };

    await t.test('first sign claims immediately, rejects other owners/stale revisions, last sign releases', async () => {
      await reset();
      const first = await save(1,'1');
      assert.equal(Number(first.player_id),3);
      assert.equal(first.pick,'1');
      assert.equal((await status(3)).complete,false);
      await actor(2);
      await assert.rejects(save(1,'X',1), /redan tagen/);
      await actor(3);
      await assert.rejects(save(1,'1X',0), /annan enhet/);
      await assert.rejects(save(1,'1X',1,null,'replaced-match'), /Matchen har ändrats/);
      await assert.rejects(save(2,'1',0,2), /redan tagen/);
      await assert.rejects(save(2,'1X2'), /Högst två tecken/);
      const cleared = await save(1,'',1);
      assert.equal(cleared.player_id,null);
      assert.equal(cleared.revision,2);
      await actor(2);
      assert.equal(Number((await save(1,'2',2)).player_id),2);
      assert.equal((await db.query('select * from live_pick_audit')).rows.length,3);
      await actor(null);
      await assert.rejects(save(2,'1'), /Aktivt medlemskap/);
      const privileges = (await db.query(`select
        has_function_privilege('authenticated','public.live_save_pick(bigint,integer,text,text,integer,bigint)','execute') as member,
        has_function_privilege('anon','public.live_save_pick(bigint,integer,text,text,integer,bigint)','execute') as anon`)).rows[0];
      assert.deepEqual(privileges,{member:true,anon:false});
    });

    await t.test('temporary single signs persist within 3/4 match quotas; completion still needs two halves', async () => {
      await reset();
      for (const n of [1,2,3]) assert.equal((await save(n,'1')).pick,'1');
      assert.equal((await status(3)).complete,false);
      await assert.rejects(save(4,'1'), /redan valt dina 3/);
      await save(1,'1X',1); await save(2,'1X',1);
      assert.equal((await status(3)).complete,true);
      await assert.rejects(save(3,'1X',1), /Högst två halvgarderingar/);
      await save(1,'1',2);
      assert.equal((await status(3)).complete,false);
      assert.equal((await db.query('select player_id from live_events where event_number=1')).rows[0].player_id,3);
      await actor(1);
      for (const n of [4,5,6,7]) await save(n,'X');
      await assert.rejects(save(8,'1'), /redan valt dina 4/);
      assert.equal((await status(1)).complete,false);
      await save(4,'1X',1); await save(5,'X2',1);
      assert.equal((await status(1)).complete,true);
    });

    await t.test('deadline preserves partial picks; incomplete rows cannot settle even with all 13 results', async () => {
      await reset();
      await db.exec(`
        update live_events set player_id=case when event_number<=4 then 1 when event_number<=7 then 2 when event_number<=10 then 3 else 4 end;
        insert into live_picks(draw_number,event_number,match_id,pick)
          select draw_number,event_number,match_id,'1' from live_events;
        insert into live_results(draw_number,event_number,match_id,outcome)
          select draw_number,event_number,match_id,'1' from live_events;
        update live_draws set status='locked',reg_close_time=now()-interval '1 minute';
      `);
      await assert.rejects(save(8,'1X',1), /efter spelstopp/);
      assert.equal((await db.query('select public.live_settle(1) as settled')).rows[0].settled,false);
      assert.equal((await db.query('select * from rounds')).rows.length,0);
      assert.equal((await db.query('select count(*) as count from live_picks where pick=\'1\'')).rows[0].count,13);
      await db.exec(`with ranked as (select event_number,row_number() over(partition by player_id order by event_number) as rank from live_events)
        update live_picks p set pick='1X' from ranked r where r.event_number=p.event_number and r.rank<=2;`);
      assert.equal((await db.query('select public.live_settle(1) as settled')).rows[0].settled,true);
      assert.equal((await db.query('select totalscore from rounds')).rows[0].totalscore,13);
      await db.exec('update live_members set is_admin=true where player_id=1');
      await actor(1);
      await assert.rejects(save(1,'1',1), /måste förbli komplett/);
    });
  } finally { await db.close(); }
});
