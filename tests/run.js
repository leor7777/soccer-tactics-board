// Unit tests for the pure modules. Run with macOS JavaScriptCore:
//   /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tests/run.js
// or open tests/index.html in a browser.

import { separate, dist, zoneOf, makePath, viewMatrix, applyM, invertM, handlePoint, curveFromHandle, CHANNELS } from '../js/geometry.js';
import { FORMATIONS, ROLE_BY_ID, PROFILES, fromFive, toFive, clampStat, expandAttrs, ATTR_GROUPS, ATTR_IDS, OUTFIELD_ATTRS, groupRating } from '../js/data.js';
// Fixtures are written as the old nine 1-5 ratings; players get the 30 stats from them.
const H5 = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, fromFive(v)]));
const H = (o) => expandAttrs(H5(o));
import { SYSTEMS } from '../js/systems.js';
import { playerOverall, roleRating, OUT_OF_POSITION, optimizeFormation, assign, shapeSimilarity, shadesOf, squadSystemFit, slotsToPoints, zoneCounts, matchupReport, roleFit, topRoles, rankFormations, suggestLineup, formationFeatures } from '../js/analysis.js';
import { buildTimeline, frameAt, RECEIVE_RADIUS, eventsBetween, isGoal } from '../js/playback.js';
import { simulate, xgAt } from '../js/sim.js';
import { SET_PIECE_TYPES, buildSetPiece } from '../js/setpieces.js';
import { defendStep, PRESS, spaceControl } from '../js/defense.js';
import { attackShape, teamShapes, playerZone, hull, instructionsFor, DUTIES, DEFAULT_TACTICS } from '../js/shape.js';
import { makeSampleWorkspace, makeTeam } from '../js/sample.js';
import { LIBRARY, buildLibraryPlay } from '../js/library.js';

const log = typeof print === 'function' ? print : console.log;
let passed = 0, failed = 0;
const results = [];
function test(name, fn) {
  try { fn(); passed++; results.push({ name, ok: true }); log(`  ok  ${name}`); }
  catch (e) { failed++; results.push({ name, ok: false, err: e.message }); log(`FAIL  ${name}\n      ${e.message}`); }
}
const eq = (a, b, msg = '') => { if (a !== b) throw new Error(`${msg} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };
const near = (a, b, tol = 0.05, msg = '') => { if (Math.abs(a - b) > tol) throw new Error(`${msg} expected ~${b}, got ${a}`); };
const ok = (v, msg) => { if (!v) throw new Error(msg || 'expected truthy'); };
const F = Object.fromEntries(FORMATIONS.map((f) => [f.id, f]));

// ---- geometry
test('zoneOf: corners and channel edges', () => {
  eq(zoneOf(0, 0).index, 0);
  eq(zoneOf(104.9, 67.9).index, 14);
  eq(zoneOf(52.5, 34).index, 7, 'center spot');
  eq(zoneOf(10, CHANNELS[1] - 0.01).channel, 0);
  eq(zoneOf(10, CHANNELS[1]).channel, 1);
  eq(zoneOf(35, 34).third, 1, 'x = 35 starts the middle third');
  eq(zoneOf(70, 34).third, 2);
});

test('path arc length and endpoints', () => {
  const p = makePath({ x: 0, y: 0 }, { x: 30, y: 40 }, 0);
  near(p.len, 50, 0.01);
  near(p.at(0.5).x, 15, 0.01);
  const c = makePath({ x: 0, y: 0 }, { x: 20, y: 0 }, 5);
  ok(c.len > 20, 'curved path is longer than chord');
  near(c.at(1).x, 20, 0.01);
});

test('curve handle round-trips', () => {
  const a = { x: 10, y: 10 }, b = { x: 40, y: 22 };
  const h = handlePoint(a, b, 6.5);
  near(curveFromHandle(a, b, h), 6.5, 1e-9);
  const p = makePath(a, b, 6.5);
  const mid = p.at(0.5);
  near(Math.hypot(mid.x - h.x, mid.y - h.y), 0, 0.6, 'path passes near its handle');
});

test('view matrices invert for every orientation', () => {
  for (const o of ['h', 'v']) for (const f of [false, true]) {
    const m = viewMatrix(o, f), inv = invertM(m);
    const p = { x: 17.2, y: 51.3 };
    const back = applyM(inv, applyM(m, p));
    near(back.x, p.x, 1e-9); near(back.y, p.y, 1e-9);
  }
  const v = viewMatrix('v', false);
  ok(applyM(v, { x: 105, y: 34 }).y < applyM(v, { x: 0, y: 34 }).y, 'vertical: home attacks up the screen');
});

// ---- zones & matchup
test('every formation has 11 slots, a goalkeeper first, valid roles and a profile', () => {
  for (const f of FORMATIONS) {
    eq(f.slots.length, 11, f.id); eq(f.slots[0].role, 'gk', f.id);
    for (const sl of f.slots) ok(ROLE_BY_ID[sl.role], `${f.id} ${sl.label} role ${sl.role}`);
    ok(PROFILES[f.id], `${f.id} profile`);
    eq(new Set(f.slots.map((x) => x.label)).size, 11, `${f.id} unique labels`);
  }
  ok(FORMATIONS.length >= 30, `formations: ${FORMATIONS.length}`);
  ok(FORMATIONS.some((f) => f.id === '4-3-2-1'));
});

test('zoneCounts excludes goalkeepers by default', () => {
  const home = slotsToPoints(F['4-4-2'].slots, 'home');
  const away = slotsToPoints(F['4-4-2'].slots, 'away');
  const z = zoneCounts(home, away);
  eq(z.reduce((n, q) => n + q.home, 0), 10);
  eq(z.reduce((n, q) => n + q.away, 0), 10);
  const z2 = zoneCounts(home, away, { includeGK: true });
  eq(z2.reduce((n, q) => n + q.home + q.away, 0), 22);
});

test('mirror match: 4-4-2 v 4-4-2 is even overall', () => {
  const r = matchupReport(slotsToPoints(F['4-4-2'].slots, 'home'), slotsToPoints(F['4-4-2'].slots, 'away'));
  eq(r.summary.width.home, r.summary.width.away);
  eq(r.summary.midfield.home, r.summary.midfield.away);
});

test('4-3-3 v 3-5-2: wing overload and midfield shortfall', () => {
  const r = matchupReport(slotsToPoints(F['4-3-3'].slots, 'home'), slotsToPoints(F['3-5-2'].slots, 'away'));
  const s = r.summary;
  eq(s.width.home, 4, 'home wide players'); eq(s.width.away, 2, 'away wide players');
  eq(s.midfield.home, 3, 'home midfield'); eq(s.midfield.away, 5, 'away midfield');
  eq(s.front.home, 3, 'home front line'); eq(s.front.away, 3, 'their back three');
  // Final-third wings: home winger 1 v 0 on both sides.
  eq(r.zones[10].diff, 1, 'final third left wing'); eq(r.zones[14].diff, 1, 'final third right wing');
  ok(r.findings.some((f) => f.tone === 'good' && /Width 4 v 2/.test(f.title)), 'width finding');
  ok(r.findings.some((f) => f.tone === 'risk' && /Midfield 3 v 5/.test(f.title)), 'midfield finding');
  ok(r.findings.some((f) => /3 center backs/.test(f.text)), 'names their center backs');
});

test('matchup report: every finding has one plain line and zones', () => {
  for (const a of FORMATIONS) for (const b of FORMATIONS) {
    const r = matchupReport(slotsToPoints(a.slots, 'home'), slotsToPoints(b.slots, 'away'));
    for (const f of r.findings) { ok(f.text && !f.text.includes('undefined'), `${a.id} v ${b.id}: ${f.text}`); ok(Array.isArray(f.zones)); }
  }
});

// ---- roles
const winger = { id: 'w', attrs: H({ pace: 5, shooting: 3, passing: 3, dribbling: 5, vision: 3, defending: 1, physical: 2, stamina: 3, goalkeeping: 1 }), positions: ['LW'] };
const anchor = { id: 'a', attrs: H({ pace: 2, shooting: 2, passing: 4, dribbling: 2, vision: 3, defending: 5, physical: 4, stamina: 4, goalkeeping: 1 }), positions: ['CDM'] };
const keeper = { id: 'k', attrs: H({ pace: 2, shooting: 1, passing: 3, dribbling: 1, vision: 3, defending: 2, physical: 4, stamina: 3, goalkeeping: 5 }), positions: ['GK'] };

test('role fit: wingers fit winger, anchors fit DM', () => {
  ok(roleFit(winger, 'wing') > roleFit(winger, 'cb'), 'winger');
  ok(roleFit(anchor, 'dm') > roleFit(anchor, 'wing'), 'anchor');
  ok(['wing', 'if'].includes(topRoles(winger)[0].role), 'winger top role');
  ok(roleFit(winger, 'gk') < 30, 'outfield player is a poor goalkeeper');
  ok(['gk', 'sk'].includes(topRoles(keeper)[0].role), 'keeper top role');
});

test('fit scores stay within 0..100', () => {
  const lo = { attrs: expandAttrs(Object.fromEntries(['pace','shooting','passing','dribbling','vision','defending','physical','stamina','goalkeeping'].map((k) => [k, 1]))) };
  const hi = { attrs: expandAttrs(Object.fromEntries(['pace','shooting','passing','dribbling','vision','defending','physical','stamina','goalkeeping'].map((k) => [k, 100]))), positions: ['ST'] };
  for (const r of ['gk', 'sk', 'cb', 'bpd', 'ifb', 'dlp', 'st', 'f9', 'wing', 'if']) { ok(roleFit(lo, r) >= 0); ok(roleFit(hi, r) <= 100); }
});

// ---- suggestions
test('ranking: presses high + slow center backs gives ranked list with reasons', () => {
  const ranked = rankFormations(FORMATIONS, { slots: F['4-4-2'].slots, tags: ['presses-high', 'slow-cbs'] });
  eq(ranked.length, FORMATIONS.length);
  for (let i = 1; i < ranked.length; i++) ok(ranked[i - 1].score >= ranked[i].score, 'sorted');
  ok(ranked[0].reasons.some((r) => r.tag === 'presses-high'), 'press reason');
  ok(ranked[0].reasons.some((r) => r.tag === 'slow-cbs'), 'slow CB reason');
  const f352 = formationFeatures(F['3-5-2'].slots), f4141 = formationFeatures(F['4-1-4-1'].slots);
  ok(f352.strikers === 2 && f4141.strikers === 1);
});

test('lineup: goalkeeper in goal, no player used twice', () => {
  const roster = [keeper, winger, anchor, ...Array.from({ length: 12 }, (_, i) => ({ id: 'p' + i, attrs: H({ pace: 1 + (i % 5), passing: 3, dribbling: 1 + ((i + 2) % 5), defending: 1 + ((i + 3) % 5), stamina: 3 }), positions: [] }))];
  const { lineup } = suggestLineup(F['4-3-3'].slots, roster, ['slow-cbs']);
  eq(lineup[0].player.id, 'k');
  const ids = lineup.map((l) => l.player.id);
  eq(new Set(ids).size, 11);
  eq(lineup.find((l) => l.label === 'LW').player.id, 'w');
});

test('assignment finds the optimal pairing', () => {
  const pick = assign([[4, 1, 3], [2, 0, 5], [3, 2, 2]]);
  eq(pick.reduce((a, j, i) => a + [[4, 1, 3], [2, 0, 5], [3, 2, 2]][i][j], 0), 5);
  eq(new Set(pick).size, 3);
  const rect = assign([[9, 1, 9, 9], [1, 9, 9, 9]]);
  eq(rect[0], 1); eq(rect[1], 0);
});

test('systems: 11 slots, keeper first, valid roles', () => {
  const ids = new Set();
  for (const sys of SYSTEMS) {
    eq(sys.slots.length, 11, sys.id); ok(['gk', 'sk'].includes(sys.slots[0].role), sys.id);
    for (const sl of sys.slots) ok(ROLE_BY_ID[sl.role] && sl.d >= 0 && sl.d <= 1 && sl.w >= 0 && sl.w <= 1, `${sys.id} ${sl.label}`);
    ok(!ids.has(sys.id), 'duplicate ' + sys.id); ids.add(sys.id);
    ok(FORMATIONS.some((f) => f.id === sys.family), `${sys.id} family ${sys.family}`);
  }
  ok(SYSTEMS.length >= 55, `systems: ${SYSTEMS.length}`);
});

test('shades of: a system matches itself, and a 4-3-3 resembles 4-3-3 systems', () => {
  for (const sys of SYSTEMS) eq(shapeSimilarity(slotsToPoints(sys.slots, 'home'), sys.slots), 100, sys.id);
  const top = shadesOf(slotsToPoints(F['4-3-3'].slots, 'home'), SYSTEMS);
  eq(top[0].system.family, '4-3-3');
  ok(top[0].similarity >= 70, `similarity ${top[0].similarity}`);
  const away = shadesOf(slotsToPoints(F['3-5-2'].slots, 'away'), SYSTEMS, 'away');
  eq(away[0].system.family, '3-5-2');
});

test('squad fit ranks systems and reports gaps', () => {
  const roster = [keeper, winger, anchor, ...Array.from({ length: 12 }, (_, i) => ({ id: 'q' + i, attrs: H({ pace: 1 + (i % 5), shooting: 3, passing: 3, dribbling: 1 + ((i + 2) % 5), defending: 1 + ((i + 3) % 5), stamina: 3 }), positions: [] }))];
  const res = squadSystemFit(roster, SYSTEMS);
  eq(res.length, SYSTEMS.length);
  for (let i = 1; i < res.length; i++) ok(res[i - 1].average >= res[i].average);
  ok(res.every((r) => r.lineup.filter((l) => l.player).length === 11));
});

test('separation: no opposing players overlap and zone counts are unchanged', () => {
  for (const a of FORMATIONS) for (const b of FORMATIONS) {
    const h = slotsToPoints(a.slots, 'home'), w0 = slotsToPoints(b.slots, 'away');
    const w = separate(w0, h);
    for (const p of w) for (const q of h) ok(dist(p, q) >= 4.2 - 1e-6, `${a.id} v ${b.id}`);
    eq(zoneCounts(h, w).map((z) => z.diff).join(), zoneCounts(h, w0).map((z) => z.diff).join(), `${a.id} v ${b.id} zones`);
  }
});

test('stats: 30 in 8 groups; group weights and role weights sum to 1', () => {
  ok(ATTR_IDS.length === 30 && new Set(ATTR_IDS).size === 30, '30 distinct stats');
  for (const g of ATTR_GROUPS) ok(Math.abs(g.attrs.reduce((a, x) => a + x.w, 0) - 1) < 1e-9, `${g.id} group weights`);
  const all50 = Object.fromEntries(ATTR_IDS.map((k) => [k, 50]));
  ok(ATTR_GROUPS.every((g) => groupRating(all50, g.id) === 50), 'all-50 player rates 50 everywhere');
  const old = expandAttrs({ pace: 90, shooting: 20 });
  ok(old.sprintSpeed === 90 && old.finishing === 20 && old.tackling === 50, 'old ratings spread to their stats');
});

test('roles: every outfield stat is weighted, by how much it matters', () => {
  const groupW = (r, g) => ATTR_GROUPS.find((x) => x.id === g).attrs.reduce((a, x) => a + (r.w[x.id] || 0), 0);
  for (const r of Object.values(ROLE_BY_ID)) {
    ok(Math.abs(Object.values(r.w).reduce((a, b) => a + b, 0) - 1) < 1e-9, `${r.id} weights sum to 1`);
    for (const k of OUTFIELD_ATTRS) ok(r.w[k] > 0, `${r.id} weights ${k}`);
  }
  const st = ROLE_BY_ID.st, cb = ROLE_BY_ID.cb;
  ok(groupW(st, 'defending') - st.w.heading < 0.03 && st.w.finishing > 0.15, 'striker: tackling/marking barely count, finishing most');
  ok(groupW(cb, 'shooting') < groupW(cb, 'dribbling') && groupW(cb, 'dribbling') < 0.08, 'center back: shooting < dribbling, both small');
  ok(!('shotStopping' in st.w) && ROLE_BY_ID.gk.w.shotStopping > 0.3, 'keeper stats only for keepers');
});

test('overall: rated at the primary position in its best role, or the coach\'s pick', () => {
  const all = (v) => Object.fromEntries(ATTR_IDS.map((k) => [k, v]));
  ok(roleRating({ attrs: all(70) }, 'st') === 70, 'a flat 70 player rates 70 in any role');
  const fin = { ...all(60), finishing: 95, offBall: 90, shotPower: 85, heading: 40, strength: 40, jumping: 40 };
  const o = playerOverall({ attrs: fin, positions: ['ST', 'LW'] });
  ok(o.position === 'ST' && ['st', 'pf', 'tf', 'f9'].includes(o.role) && o.role !== 'tf' && o.auto, 'best striker role, not target forward');
  ok(o.ovr === Math.max(...o.options.map((x) => x.ovr)), 'auto picks the highest');
  const lw = playerOverall({ attrs: fin, positions: ['LW', 'ST'] });
  ok(lw.position === 'LW' && ['wing', 'if'].includes(lw.role), 'first position is primary');
  const pick = playerOverall({ attrs: fin, positions: ['ST'], primaryRole: 'tf' });
  ok(pick.role === 'tf' && !pick.auto && pick.ovr === roleRating({ attrs: fin }, 'tf'), 'coach can pick the role');
  ok(playerOverall({ attrs: fin, positions: ['ST'], primaryRole: 'cb' }).role !== 'cb', 'a role not played at that position falls back to auto');
});

test('role fit: FIFA style, so stats in the 80s fit in the 80s (never stretched to 100)', () => {
  const all = (v) => Object.fromEntries(ATTR_IDS.map((k) => [k, v]));
  const p = { attrs: { ...all(84), shotStopping: 10, handling: 10, commandOfArea: 10, kicking: 10 }, positions: ['CM'] };
  const cm = roleFit(p, 'b2b');
  ok(cm === roleRating(p, 'b2b') && cm >= 80 && cm <= 85, `natural role equals the overall formula (${cm})`);
  ok(roleFit(p, 'st') === roleRating(p, 'st') - OUT_OF_POSITION, 'unfamiliar role drops a few points');
  ok(roleFit(p, 'gk') < 20, 'outfielder in goal is hopeless');
  const ovr = playerOverall(p);
  ok(ovr.ovr === roleFit(p, ovr.role), 'overall and role fit agree at the primary position');
});

test('ratings: 1-100 scale maps onto the engine scale and clamps', () => {
  ok(toFive(1) === 1 && toFive(100) === 5 && Math.abs(toFive(50) - 2.98) < 0.01, 'endpoints');
  ok(fromFive(3) === 51 && fromFive(1) === 1 && fromFive(5) === 100, 'old dots convert');
  ok(clampStat(140) === 100 && clampStat(-3) === 1 && clampStat('') === 50, 'clamps');
});

test('optimizer: ranks shapes using squad, opponent shape, tags and ratings', () => {
  const roster = Array.from({ length: 16 }, (_, i) => ({ id: 'o' + i, attrs: H({ pace: i % 2 ? 5 : 2, shooting: 3, passing: 3, dribbling: 3, vision: 3, defending: 3, physical: 3, stamina: 3, goalkeeping: i === 0 ? 5 : 1 }), positions: i === 0 ? ['GK'] : [] }));
  const opp = { slots: F['4-4-2'].slots, tags: ['presses-high', 'slow-cbs'], ratings: H5({ blPace: 1, press: 5 }) };
  const res = optimizeFormation(FORMATIONS, { roster, opponent: opp });
  eq(res.length, FORMATIONS.length);
  for (let i = 1; i < res.length; i++) ok(res[i - 1].total >= res[i].total, 'sorted');
  const top = res[0];
  ok(top.parts.squad != null && top.parts.matchup != null && top.parts.exploit != null, 'all parts scored');
  ok(top.reasons.some((r) => /slow/.test(r.text)), 'mentions slow back line');
  eq(top.lineup.filter((l) => l.player).length, 11);
  const noSquad = optimizeFormation(FORMATIONS, { roster: [], opponent: opp });
  eq(noSquad[0].parts.squad, null);
});

test('set pieces: every template places 22 players and the taker can play the ball', () => {
  const plan = makeSampleWorkspace().plans[0];
  const sideOf = {};
  for (const sd of ['home', 'away']) for (const p of plan.teams[sd].players) sideOf[p.id] = sd;
  const spots = { 'fk-spot': [[60, 10], [70, 34], [80, 22], [84, 46], [90, 60], [96, 30], [100, 8]], 'long-throw': [[72, 0], [88, 68], [102, 0]] };
  for (const t of SET_PIECE_TYPES) {
    for (const sp of spots[t.id] || [null]) {
      const play = buildSetPiece(t.id, plan, null, sp ? { x: sp[0], y: sp[1] } : null);
      const ids = Object.keys(play.start.pos);
      eq(ids.length, 22, t.id);
      for (const id of ids) { const p = play.start.pos[id]; ok(p.x >= -0.01 && p.x <= 105 && p.y >= -0.01 && p.y <= 68, `${t.id} ${id} on pitch`); }
      const ball = play.start.ball;
      const near = ids.filter((id) => dist(play.start.pos[id], ball) <= RECEIVE_RADIUS);
      ok(near.length >= 1, `${t.id} ${sp} taker next to ball`);
      const taker = near.sort((a, b) => dist(play.start.pos[a], ball) - dist(play.start.pos[b], ball))[0];
      const mate = ids.find((id) => id !== taker && sideOf[id] === sideOf[taker] && !id.endsWith('1'));
      play.steps[0].actions = [{ id: 'k', type: 'pass', from: taker, to: mate }];
      const tl = buildTimeline(play, sideOf, { carry: 2 });
      ok(!tl.invalid.size, `${t.id} kick is valid`);
    }
  }
});

test('set pieces: free-kick wall stands 9.15 m from the ball', () => {
  const plan = makeSampleWorkspace().plans[0];
  const play = buildSetPiece('fk-spot', plan, null, { x: 82, y: 30 });
  const ball = play.start.ball;
  const close = Object.entries(play.start.pos).filter(([id]) => id.startsWith('a')).map(([, p]) => dist(p, ball)).filter((d) => d < 9);
  eq(close.length, 0, 'no defender inside 9.15 m');
});

// ---- auto defense
function defenseCase() {
  const plan = makeSampleWorkspace().plans[0];
  const sideOf = {}, base = {};
  for (const sd of ['home', 'away']) for (const p of plan.teams[sd].players) { sideOf[p.id] = sd; base[p.id] = { x: p.x, y: p.y }; }
  const gk = { home: 'h1', away: 'a1' };
  return { plan, sideOf, base, gk, defense: { mode: 'both', block: 'mid', press: 'balanced', gk } };
}

test('auto defense: block shifts toward the ball side', () => {
  const { sideOf, base, gk } = defenseCase();
  const awayIds = Object.keys(sideOf).filter((id) => sideOf[id] === 'away');
  const homeIds = Object.keys(sideOf).filter((id) => sideOf[id] === 'home');
  const res = defendStep({ side: 'away', ids: awayIds, gk: gk.away, attackers: homeIds, base, start: base, end: base,
    ball: { x: 70, y: 6, owner: 'h9' }, fixed: new Set(), duration: 2.5, block: 'mid', press: 'balanced' });
  const avg = (pos) => awayIds.filter((id) => id !== 'a1').reduce((a, id) => a + (pos[id] || base[id]).y, 0) / 10;
  ok(avg(res.targets) < avg(base) - 3, `block moved toward the left touchline: ${avg(base).toFixed(1)} -> ${avg(res.targets).toFixed(1)}`);
  ok(Object.values(res.roles).includes('press'), 'someone presses the ball');
});

test('auto defense: runner into the box is tracked goal-side', () => {
  const { sideOf, base, gk } = defenseCase();
  const awayIds = Object.keys(sideOf).filter((id) => sideOf[id] === 'away');
  const homeIds = Object.keys(sideOf).filter((id) => sideOf[id] === 'home');
  const end = { ...base, h10: { x: 96, y: 32 } };
  const start = { ...base, a3: { x: 92, y: 37 } }; // a center back already near the box
  const res = defendStep({ side: 'away', ids: awayIds, gk: gk.away, attackers: homeIds, base, start, end,
    ball: { x: 75, y: 20, owner: 'h7' }, fixed: new Set(), duration: 2.5, block: 'mid', press: 'balanced', quality: 'sharp' });
  const marker = Object.keys(res.roles).find((id) => res.roles[id] === 'mark' && dist(res.targets[id], end.h10) < 3);
  ok(marker, 'a defender picks up the striker');
  ok(res.targets[marker].x > end.h10.x, 'marker stays goal-side');
  const g = res.targets.a1 || base.a1;
  ok(105 - g.x <= 6.1 && g.y > 30 && g.y < 38, 'keeper stays near goal');
  // A run that starts far from every defender can beat them: speed limits keep it fair.
  const late = defendStep({ side: 'away', ids: awayIds, gk: gk.away, attackers: homeIds, base, start: base, end,
    ball: { x: 75, y: 20, owner: 'h7' }, fixed: new Set(), duration: 2.5, block: 'mid', press: 'balanced' });
  ok(Object.keys(late.targets).every((id) => dist(base[id], late.targets[id]) <= PRESS.balanced.speed * 2.5 + 1e-6), 'nobody outruns the speed limit');
});

test('auto defense: speed limits, coach overrides and off switch', () => {
  const { sideOf, base, gk } = defenseCase();
  const awayIds = Object.keys(sideOf).filter((id) => sideOf[id] === 'away');
  const homeIds = Object.keys(sideOf).filter((id) => sideOf[id] === 'home');
  const res = defendStep({ side: 'away', ids: awayIds, gk: gk.away, attackers: homeIds, base, start: base, end: base,
    ball: { x: 100, y: 60, owner: 'h11' }, fixed: new Set(['a5']), duration: 1, block: 'high', press: 'aggressive' });
  for (const id in res.targets) ok(dist(base[id], res.targets[id]) <= PRESS.aggressive.speed * 1 + 1e-6, `${id} speed`);
  ok(!res.targets.a5, 'player moved by the coach is left alone');
});

test('auto defense: sample play stays consistent with reactions on', () => {
  const { plan, sideOf, defense } = defenseCase();
  const play = plan.plays[0];
  const tl = buildTimeline(play, sideOf, { carry: 2, defense });
  eq(tl.invalid.size, 0, 'no invalid actions');
  ok(tl.steps.some((st) => Object.values(st.paths).some((m) => m.auto)), 'defenders react');
  for (let k = 0; k < play.steps.length; k++) {
    const f1 = frameAt(tl, k, 1, { flow: true });
    for (const id in tl.states[k + 1].pos) near(f1.pos[id].x, tl.states[k + 1].pos[id].x, 1e-6, `step ${k} ${id}`);
  }
  const off = buildTimeline(play, sideOf, { carry: 2, defense: { ...defense, mode: 'off' } });
  ok(!off.steps.some((st) => Object.values(st.paths).some((m) => m.auto)), 'off means off');
  const opp = buildTimeline(play, sideOf, { carry: 2, defense: { ...defense, mode: 'opponent' } });
  ok(opp.steps.every((st) => Object.entries(st.paths).every(([id, m]) => !m.auto || sideOf[id] === 'away')), 'opponent-only mode moves only the opponent');
});

test('defense quality: realistic leaves more space than sharp, and is repeatable', () => {
  const { sideOf, base, gk } = defenseCase();
  const awayIds = Object.keys(sideOf).filter((id) => sideOf[id] === 'away');
  const homeIds = Object.keys(sideOf).filter((id) => sideOf[id] === 'home');
  const end = { ...base, h10: { x: 95, y: 32 }, h9: { x: 92, y: 12 }, h11: { x: 90, y: 55 } };
  const run = (quality, seed = 'play-1') => defendStep({ side: 'away', ids: awayIds, gk: gk.away, attackers: homeIds, base, start: base, end,
    ball: { x: 78, y: 22, owner: 'h7' }, fixed: new Set(), duration: 2.4, block: 'mid', press: 'balanced', quality, seed, step: 1 });
  const space = (res) => {
    const pos = { ...base, ...res.targets };
    const att = ['h9', 'h10', 'h11', 'h7'];
    return att.reduce((a, id) => a + Math.min(...awayIds.filter((d) => d !== 'a1').map((d) => dist(pos[d], end[id] || base[id]))), 0) / att.length;
  };
  // Average over several seeds so the comparison isn't luck.
  const avg = (q) => ['a', 'b', 'c', 'd', 'e', 'f'].reduce((a, sd) => a + space(run(q, sd)), 0) / 6;
  ok(avg('realistic') > avg('sharp'), `realistic ${avg('realistic').toFixed(2)} m > sharp ${avg('sharp').toFixed(2)} m of space`);
  ok(avg('sloppy') > avg('realistic'), 'sloppy leaves the most space');
  eq(JSON.stringify(run('realistic')), JSON.stringify(run('realistic')), 'same seed, same result');
  const d = run('realistic').delays;
  ok(Object.values(d).some((v) => v > 0.15) && new Set(Object.values(d).map((v) => v.toFixed(2))).size > 2, 'players react at different times');
});

test('space map covers the pitch and favors the team that is closer', () => {
  const runs = spaceControl([{ x: 20, y: 34 }], [{ x: 90, y: 34 }]);
  const area = runs.reduce((a, r) => a + (r.x1 - r.x0) * (r.y1 - r.y0), 0);
  near(area, 105 * 68, 1e-6);
  const at = (x, y) => runs.find((r) => x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1).side;
  eq(at(10, 10), 'home'); eq(at(100, 60), 'away');
});

// ---- shape that responds to the ball
function shapeCase() {
  const plan = makeSampleWorkspace().plans[0];
  const base = {};
  for (const sd of ['home', 'away']) for (const p of plan.teams[sd].players) base[p.id] = { x: p.x, y: p.y };
  return { plan, base };
}
const withDuty = (team, id, duty) => ({ ...team, players: team.players.map((p) => (p.id === id ? { ...p, instr: { ...(p.instr || {}), duty } } : p)) });

test('shape: the team pushes up as the ball advances and stays on the pitch', () => {
  const { plan, base } = shapeCase();
  const home = plan.teams.home;
  const avg = (pos) => home.players.filter((p) => !p.gk).reduce((a, p) => a + pos[p.id].x, 0) / 10;
  const deep = attackShape({ players: home.players, side: 'home', base, ball: { x: 20, y: 34 }, tactics: DEFAULT_TACTICS });
  const high = attackShape({ players: home.players, side: 'home', base, ball: { x: 85, y: 34 }, tactics: DEFAULT_TACTICS });
  ok(avg(high) > avg(deep) + 15, `pushes up: ${avg(deep).toFixed(1)} -> ${avg(high).toFixed(1)}`);
  for (const pos of [deep, high]) for (const id in pos) ok(pos[id].x >= 0 && pos[id].x <= 105 && pos[id].y >= 0 && pos[id].y <= 68, id);
});

test('shape: duties change where players stand', () => {
  const { plan, base } = shapeCase();
  const lb = plan.teams.home.players.find((p) => p.label === 'LB');
  const lw = plan.teams.home.players.find((p) => p.label === 'LW');
  const ball = { x: 70, y: 12 };
  const run = (team) => attackShape({ players: team.players, side: 'home', base, ball, tactics: DEFAULT_TACTICS });
  const over = run(withDuty(plan.teams.home, lb.id, 'overlap'))[lb.id];
  const inv = run(withDuty(plan.teams.home, lb.id, 'invert'))[lb.id];
  ok(over.x > ball.x && over.y < 8, 'overlapping fullback goes past the ball, wide');
  ok(inv.y > 20 && inv.x < ball.x, 'inverted fullback tucks into midfield');
  const wide = run(withDuty(plan.teams.home, lw.id, 'wide'))[lw.id];
  const inside = run(withDuty(plan.teams.home, lw.id, 'inside'))[lw.id];
  ok(inside.y > wide.y + 8, 'cutting inside moves the winger off the touchline');
  eq(instructionsFor({ role: 'ifb' }).duty, 'invert'); eq(instructionsFor({ role: 'f9' }).duty, 'drop');
  for (const g of Object.values(DUTIES)) ok(g.length >= 2);
});

test('shape: both teams respond; the carrier is on the ball and the defense presses', () => {
  const { plan, base } = shapeCase();
  const ball = { x: 60, y: 20, owner: 'h7' };
  const sh = teamShapes({ teams: plan.teams, base, possession: 'home', ball });
  near(sh.home.h7.x, 60, 1e-9); near(sh.home.h7.y, 20, 1e-9);
  const nearest = Math.min(...plan.teams.away.players.map((p) => dist(sh.away[p.id], ball)));
  ok(nearest < 6, `someone closes the ball down (${nearest.toFixed(1)} m)`);
  const flipped = teamShapes({ teams: plan.teams, base, possession: 'away', ball: { x: 30, y: 50, owner: 'a9' } });
  ok(Object.keys(flipped.home).length === 11 && Object.keys(flipped.away).length === 11);
  const lost = teamShapes({ teams: plan.teams, base, possession: 'away', ball: { x: 50, y: 34, owner: 'a7' }, lostBall: true });
  ok(Object.values(lost.home).every((p) => p.x >= 0 && p.x <= 105));
});

test('shape: a player zone covers where they play with and without the ball', () => {
  const { plan, base } = shapeCase();
  const z = playerZone({ teams: plan.teams, base, id: 'h2' });
  eq(z.attack.length, 25); eq(z.defend.length, 25);
  const hA = hull(z.attack);
  ok(hA.length >= 3, 'zone has an outline');
  const spanX = Math.max(...z.attack.map((p) => p.x)) - Math.min(...z.attack.map((p) => p.x));
  ok(spanX > 10, 'fullback covers ground up and down the line');
});

test('play library: every play works on both flanks in common formations', () => {
  const ws = makeSampleWorkspace();
  const forms = ['4-3-3', '4-4-2', '3-5-2', '4-2-3-1', '5-3-2', '3-4-3', '4-1-4-1', '4-3-2-1'];
  let built = 0;
  for (const f of forms) {
    const plan = JSON.parse(JSON.stringify(ws.plans[0]));
    plan.teams.home = makeTeam('home', f, { name: 'Us' });
    plan.teams.away.players = separate(plan.teams.away.players, plan.teams.home.players);
    const sideOf = {};
    for (const sd of ['home', 'away']) for (const p of plan.teams[sd].players) sideOf[p.id] = sd;
    for (const def of LIBRARY) for (const flank of ['left', 'right']) {
      const play = buildLibraryPlay(def.id, plan, { flank });
      ok(play.steps.length >= 2, `${def.id} has steps`);
      for (const st of play.steps) for (const a of st.actions) ok(a.from && (a.type !== 'pass' || a.to || a.target), `${f} ${def.id} ${flank}: cast filled`);
      for (const mode of ['off', 'both']) {
        const tl = buildTimeline(play, sideOf, { carry: 2, defense: { mode, block: 'mid', press: 'balanced', gk: { home: 'h1', away: 'a1' } } });
        ok(tl.invalid.size === 0, `${f} ${def.id} ${flank} (${mode}): ${[...tl.invalid.values()].join('; ')}`);
      }
      built++;
    }
  }
  ok(built === forms.length * LIBRARY.length * 2);
});

test('sim: xG is higher close in and central', () => {
  ok(xgAt({ x: 99, y: 34 }) > xgAt({ x: 94, y: 34 }) && xgAt({ x: 94, y: 34 }) > xgAt({ x: 80, y: 34 }));
  ok(xgAt({ x: 94, y: 34 }) > xgAt({ x: 94, y: 10 }));
  near(xgAt({ x: 94, y: 34 }), 0.28, 0.06, 'penalty spot');
});

test('sim: two minutes of continuous, valid play with restarts, goals and variety', () => {
  const { plan, sideOf, base, defense } = defenseCase();
  const starts = [];
  for (const [bx, by, poss] of [[30, 34, 'home'], [60, 20, 'home'], [8, 34, 'home'], [40, 34, 'away']]) {
    const team = plan.teams[poss].players.filter((p) => !p.gk);
    const owner = team.sort((a, b) => Math.hypot(a.x - bx, a.y - by) - Math.hypot(b.x - bx, b.y - by))[0].id;
    starts.push({ pos: { ...base }, ball: { owner } });
  }
  const kinds = new Set(), openers = new Set();
  let goals = 0, n = 0;
  for (const start of starts) for (let i = 0; i < 4; i++) {
    const r = simulate({ teams: plan.teams, base, start, sideOf, defense, seed: 'long' + i, seconds: 120 });
    n++;
    ok(r.seconds >= 118 && r.seconds < 135, `length ${r.seconds}s`);
    const play = { start, steps: r.steps };
    const tl = buildTimeline(play, sideOf, { carry: 2.6, defense, base });
    eq(tl.invalid.size, 0, `seed ${i}: ${[...tl.invalid.values()].slice(0, 3).join('; ')}`);
    // Built whole, the play matches the sim step for step: every ball is where the sim left it.
    let scored = { home: 0, away: 0 };
    tl.steps.forEach((st, k) => {
      const g = st.ballGeo;
      if (g && g.kind === 'shot' && isGoal(g)) scored[sideOf[g.from]]++;
      if (r.steps[k].restart) kinds.add(r.steps[k].restart.kind);
      for (const id in st.paths) if (!st.paths[id].auto) ok(st.paths[id].path.len / r.steps[k].duration < 12, `speed ${id}`);
      ok(r.steps[k].caption, 'caption');
    });
    eq(scored.home, r.score.home, 'home goals match'); eq(scored.away, r.score.away, 'away goals match');
    goals += r.score.home + r.score.away;
    for (const st of tl.states) for (const id in st.pos) ok(st.pos[id].x >= 0 && st.pos[id].x <= 105 && st.pos[id].y >= 0 && st.pos[id].y <= 68, 'on the pitch');
    openers.add(r.steps.slice(0, 4).map((x) => x.caption).join('|'));
    const again = simulate({ teams: plan.teams, base, start, sideOf, defense, seed: 'long' + i, seconds: 120 });
    eq(again.steps.map((x) => x.caption).join('|'), r.steps.map((x) => x.caption).join('|'), 'same seed, same sim');
  }
  ok(goals > 0 && goals < n * 4, `goals ${goals} in ${n} sims`);
  ok(kinds.has('kickoff') || kinds.has('goalkick'), `restarts seen: ${[...kinds]}`);
  ok(kinds.size >= 3, `restart variety: ${[...kinds]}`);
  ok(openers.size >= n / 2, `different seeds play out differently (${openers.size}/${n})`);
});

// ---- playback
const sideOf = { a: 'home', b: 'home', c: 'home', x: 'away' };
const play = {
  start: { pos: { a: { x: 30, y: 30 }, b: { x: 50, y: 20 }, c: { x: 60, y: 50 }, x: { x: 70, y: 30 } }, ball: { owner: 'a' } },
  steps: [
    { duration: 2, actions: [{ id: 's1p', type: 'pass', from: 'a', to: 'b' }, { id: 's1r', type: 'run', from: 'c', target: { x: 80, y: 50 } }] },
    { duration: 2, actions: [{ id: 's2d', type: 'dribble', from: 'b', target: { x: 70, y: 15 }, curve: 4 }] },
    { duration: 2, actions: [{ id: 's3p', type: 'pass', from: 'b', target: { x: 85, y: 48 }, lofted: true }, { id: 's3r', type: 'run', from: 'c', target: { x: 85, y: 49 } }] },
    { duration: 2, actions: [{ id: 's4bad', type: 'pass', from: 'a', to: 'b' }, { id: 's4s', type: 'shot', from: 'c', target: { x: 106, y: 34 } }] },
  ],
};

test('timeline: possession follows passes, dribbles and runs onto through balls', () => {
  const tl = buildTimeline(play, sideOf, { carry: 2 });
  eq(tl.states.length, 5);
  eq(tl.states[1].ball.owner, 'b', 'after pass');
  eq(tl.states[2].ball.owner, 'b', 'after dribble');
  near(tl.states[2].pos.b.x, 70, 1e-9);
  eq(tl.states[3].ball.owner, 'c', 'runner collects pass into space');
  eq(tl.states[4].ball.owner, null, 'after shot');
});

test('timeline: pass from a player without the ball is flagged', () => {
  const tl = buildTimeline(play, sideOf, { carry: 2 });
  ok(tl.invalid.has('s4bad'));
  ok(!tl.invalid.has('s4s'));
});

test('frames: start and end of every step match the states', () => {
  const tl = buildTimeline(play, sideOf, { carry: 2 });
  for (let k = 0; k < play.steps.length; k++) {
    const f0 = frameAt(tl, k, 0), f1 = frameAt(tl, k, 1);
    for (const id in tl.states[k].pos) {
      near(f0.pos[id].x, tl.states[k].pos[id].x, 1e-6, `step ${k} start ${id}`);
      near(f1.pos[id].x, tl.states[k + 1].pos[id].x, 1e-6, `step ${k} end ${id}`);
    }
  }
});

test('frames: ball is continuous across step boundaries', () => {
  const tl = buildTimeline(play, sideOf, { carry: 2 });
  for (let k = 0; k < play.steps.length - 1; k++) {
    const end = frameAt(tl, k, 1).ball, next = frameAt(tl, k + 1, 0).ball;
    near(Math.hypot(end.x - next.x, end.y - next.y), 0, 0.01, `between step ${k} and ${k + 1}`);
  }
});

test('frames: lofted ball rises mid-flight, ground pass stays down', () => {
  const tl = buildTimeline(play, sideOf, { carry: 2 });
  const g = tl.steps[2].ballGeo;
  const mid = frameAt(tl, 2, (g.td + g.ta) / 2).ball;
  ok(mid.z > 1, `lofted ball height ${mid.z}`);
  const g0 = tl.steps[0].ballGeo;
  eq(frameAt(tl, 0, (g0.td + g0.ta) / 2).ball.z, 0);
});

test('flow playback: continuous runs do not stop at step boundaries', () => {
  const tl = buildTimeline(play, sideOf, { carry: 2 });
  // Player c runs in step 1 and again in step 3 (not 2); player b dribbles in step 2 only.
  const sp = (k, t, id, flow) => { const a = frameAt(tl, k, t, { flow }).pos[id], b = frameAt(tl, k, t + 0.01, { flow }).pos[id]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const cont = { start: { pos: { a: { x: 10, y: 10 } }, ball: { owner: null, x: 50, y: 50 } }, steps: [
    { actions: [{ id: 'r1', type: 'run', from: 'a', target: { x: 30, y: 10 } }] },
    { actions: [{ id: 'r2', type: 'run', from: 'a', target: { x: 50, y: 20 } }] }] };
  const t2 = buildTimeline(cont, { a: 'home' }, { carry: 2 });
  const v = (k, t, flow) => { const p = frameAt(t2, k, t, { flow }).pos.a, q = frameAt(t2, k, t + 0.005, { flow }).pos.a; return Math.hypot(p.x - q.x, p.y - q.y); };
  ok(v(0, 0.99, true) > 0.05 && v(1, 0.0, true) > 0.05, 'keeps moving through the boundary in flow mode');
  ok(v(0, 0.994, false) < 0.02, 'eases to a stop in coach mode');
  // Speed (m/s) matches on both sides of the boundary: one continuous movement.
  const ms = (k, t) => v(k, t, true) / 0.005 / 2;
  const before = ms(0, 0.995), after = ms(1, 0);
  ok(Math.abs(before - after) / after < 0.08, `speed carries through: ${before.toFixed(2)} vs ${after.toFixed(2)} m/s`);
  // A full reversal stops the player instead of snapping round.
  const rev = { start: { pos: { a: { x: 10, y: 10 } }, ball: { owner: null, x: 50, y: 50 } }, steps: [
    { actions: [{ id: 'r1', type: 'run', from: 'a', target: { x: 30, y: 10 } }] },
    { actions: [{ id: 'r2', type: 'run', from: 'a', target: { x: 10, y: 10 } }] }] };
  const t4 = buildTimeline(rev, { a: 'home' }, { carry: 2 });
  const vr = frameAt(t4, 0, 0.995, { flow: true }).pos.a, vr2 = frameAt(t4, 0, 1, { flow: true }).pos.a;
  ok(Math.hypot(vr.x - vr2.x, vr.y - vr2.y) < 0.01, 'reversal eases to a stop');
  // Runs never step backwards along their path.
  for (const st of tl.steps) for (const id in st.paths) {
    let prev = -1;
    for (let i = 0; i <= 40; i++) {
      const k = tl.steps.indexOf(st), p = frameAt(tl, k, i / 40, { flow: true }).pos[id];
      const d = Math.hypot(p.x - st.paths[id].path.p0.x, p.y - st.paths[id].path.p0.y);
      ok(d >= prev - 1e-6 || st.paths[id].path.len < 1, `monotone ${id}`);
      prev = d;
    }
  }
  near(frameAt(t2, 0, 1, { flow: true }).pos.a.x, 30, 1e-9);
});

test('flow playback: the whole play is continuous (positions and ball) at every boundary', () => {
  const { plan, sideOf: so, defense } = defenseCase();
  for (const pl of [play, plan.plays[0]]) {
    const tl = buildTimeline(pl, pl === play ? sideOf : so, { carry: 2, defense: pl === play ? undefined : defense });
    for (let k = 0; k < tl.steps.length - 1; k++) {
      const a = frameAt(tl, k, 1, { flow: true }), b = frameAt(tl, k + 1, 0, { flow: true });
      for (const id in a.pos) near(Math.hypot(a.pos[id].x - b.pos[id].x, a.pos[id].y - b.pos[id].y), 0, 1e-6, `pos ${id} @${k}`);
      near(Math.hypot(a.ball.x - b.ball.x, a.ball.y - b.ball.y), 0, 0.01, `ball @${k}`);
    }
    // The ball leaves the passer's feet with no jump at the kick.
    tl.steps.forEach((st, k) => {
      const g = st.ballGeo;
      if (!g || g.kind === 'dribble' || g.loose) return;
      const a = frameAt(tl, k, g.td, { flow: true }).ball, b = frameAt(tl, k, g.td + 0.002, { flow: true }).ball;
      ok(Math.hypot(a.x - b.x, a.y - b.y) < 0.4, `kick jump ${k}`);
    });
  }
});

test('set piece: loose ball is kicked from its spot', () => {
  const sp = { start: { pos: { a: { x: 104, y: 1 }, b: { x: 99, y: 30 } }, ball: { owner: null, x: 104.6, y: 0.6 } },
    steps: [{ actions: [{ id: 'c', type: 'pass', from: 'a', to: 'b', lofted: true }] }] };
  const tl = buildTimeline(sp, { a: 'home', b: 'home' }, { carry: 2 });
  ok(!tl.invalid.size, 'taker next to a loose ball can play it');
  const f = frameAt(tl, 0, 0).ball;
  near(f.x, 104.6, 1e-9); near(f.y, 0.6, 1e-9);
  eq(tl.states[1].ball.owner, 'b');
});

test('passes: driven is faster and low, lofted is slower and high, curve bends the path', () => {
  const mk = (extra) => ({ start: { pos: { a: { x: 30, y: 30 }, b: { x: 70, y: 30 } }, ball: { owner: 'a' } },
    steps: [{ actions: [{ id: 'p', type: 'pass', from: 'a', to: 'b', ...extra }] }] });
  const geo = (extra) => buildTimeline(mk(extra), { a: 'home', b: 'home' }, { carry: 2 }).steps[0].ballGeo;
  const g = geo({}), d = geo({ height: 'driven' }), l = geo({ height: 'lofted' }), c = geo({ curve: 6 });
  ok(d.ta - d.td < g.ta - g.td && g.ta - g.td < l.ta - l.td, 'flight times: driven < ground < lofted');
  eq(g.height, 0); ok(d.height > 0 && d.height < 1.5, 'driven stays low'); ok(l.height > 4, 'lofted goes high');
  ok(geo({ lofted: true }).height === l.height, 'old lofted flag still works');
  const mid = c.path.at(0.5);
  ok(Math.abs(mid.y - 30) > 2, 'curved pass bends away from the straight line');
});

test('frames: through ball arrives with the runner', () => {
  const tl = buildTimeline(play, sideOf, { carry: 2 });
  const g = tl.steps[2].ballGeo;
  eq(g.ta, 1, 'arrives at end of step');
  ok(g.td > 0, 'leaves after the run starts');
});

test('frames: ball speed decreases along a pass (decelerates)', () => {
  const tl = buildTimeline(play, sideOf, { carry: 2 });
  const g = tl.steps[0].ballGeo;
  const at = (u) => frameAt(tl, 0, g.td + (g.ta - g.td) * u).ball;
  const early = Math.hypot(at(0.1).x - at(0.05).x, at(0.1).y - at(0.05).y);
  const late = Math.hypot(at(0.95).x - at(0.9).x, at(0.95).y - at(0.9).y);
  ok(early > late, `early ${early} > late ${late}`);
});

test('sound events: kick and touch on passes, taps on dribbles, goal on shots', () => {
  const tl = buildTimeline(play, sideOf, { carry: 2 });
  const all = (k) => eventsBetween(tl, k, -1e-6, 1).map((e) => e.type);
  eq(all(0).join(), 'kick,touch', 'pass');
  ok(all(1).length >= 2 && all(1).every((x) => x === 'dribble'), 'dribble taps');
  eq(all(2).join(), 'kick,touch', 'through ball collected by the runner');
  eq(all(3).join(), 'shot,goal', 'shot into the net');
  // Splitting the step into frames gives each event exactly once.
  let n = 0; for (let t = 0; t < 1; t += 0.05) n += eventsBetween(tl, 0, t === 0 ? -1e-6 : t, t + 0.05).length;
  eq(n, 2, 'no duplicates across frames');
});

log(`\n${passed} passed, ${failed} failed`);
if (typeof globalThis !== 'undefined') globalThis.__testResults = { passed, failed, results };
if (failed && typeof process !== 'undefined') process.exit(1);
