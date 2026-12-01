import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('DEV fixture imports 13 free matches, preserves history and reuses existing test picks', async () => {
  const db = new PGlite();
  try {
    const original = await readFile(new URL('../../supabase/migrations/202609160001_live_tipping.sql', import.meta.url), 'utf8');
    const current = await readFile(new URL('../../supabase/migrations/202609160003_free_match_choice.sql', import.meta.url), 'utf8');
    const fixture = await readFile(new URL('./create-open-test-round.sql', import.meta.url), 'utf8');
    await db.exec(`
      create table players(id bigint primary key, name text not null);
      create table seasons(id bigint primary key, is_current boolean not null);
      create table rounds(id bigint primary key, season_id bigint references seasons(id), roundnumber integer);
      create table round_players(round_id bigint references rounds(id), player_id bigint references players(id), matches_picked integer);
      create table live_rotation(position integer, player_id bigint primary key references players(id));
      create table live_members(player_id bigint primary key references players(id), active boolean not null);
      insert into players values (1,'Ompen'),(2,'Sillen'),(3,'Adrian'),(4,'Danne');
      insert into seasons values (1,true);
      insert into rounds values (27,1,27);
      insert into round_players values (27,1,4),(27,2,3),(27,3,3),(27,4,3);
      insert into live_rotation values (1,1),(2,2),(3,3),(4,4);
      insert into live_members values (1,true),(2,true),(3,true),(4,true);
    `);
    // Real table definitions and import/rotation functions, in an in-memory database only.
    await db.exec(original.slice(original.indexOf('create table public.live_draws ('), original.indexOf('create table public.live_sync_state (')));
    await db.exec(original.match(/create function public\.live_next_round\(\)[\s\S]*?\$\$;/)[0]);
    await db.exec(current.match(/create or replace function public\.live_import_draw\([\s\S]*?end \$\$;/)[0]);
    await db.exec(`insert into live_draws(draw_number,season_id,round_number,round_id,four_player_id,reg_close_time,draw_state,row_price,status,retrieved_at,next_fetch_at)
      values(4971,1,27,27,1,now()-interval '1 day','Closed',1,'settled',now(),now());`);
    const history = JSON.stringify((await db.query('select * from live_draws where draw_number=4971')).rows);
    await db.exec(fixture);
    const { rows: [draw] } = await db.query('select * from live_draws where draw_number<>4971');
    assert.equal(draw.status, 'open');
    assert.equal(draw.round_number, 28);
    assert.equal(Number(draw.four_player_id), 2);
    assert.equal(draw.round_id, null);
    assert.ok(new Date(draw.reg_close_time).getTime() > Date.now() + 86400000);
    const { rows: events } = await db.query('select * from live_events where draw_number=$1 order by event_number', [draw.draw_number]);
    assert.equal(events.length, 13);
    assert.ok(events.every(event => event.player_id === null && event.home_team.startsWith('TEST ') && event.away_team.startsWith('TEST ')));
    assert.equal((await db.query('select * from live_picks')).rows.length, 0);
    assert.equal((await db.query('select * from live_results')).rows.length, 0);
    assert.equal(JSON.stringify((await db.query('select * from live_draws where draw_number=4971')).rows), history);

    await db.query('update live_events set player_id=3 where draw_number=$1 and event_number=1', [draw.draw_number]);
    await db.query("insert into live_picks(draw_number,event_number,pick,match_id,revision) values($1,1,'1X',$2,1)", [draw.draw_number, events[0].match_id]);
    await db.exec(fixture);
    assert.equal((await db.query('select * from live_draws')).rows.length, 2, 'retry must reuse the open test coupon');
    assert.equal((await db.query('select pick from live_picks')).rows[0].pick, '1X', 'retry must preserve test selections');
    assert.equal(JSON.stringify((await db.query('select * from live_draws where draw_number=4971')).rows), history);
  } finally { await db.close(); }
});
