// Match simulator. From any starting position the game just carries on for as long as
// you ask (two minutes by default): the team on the ball weighs passes, through balls,
// crosses, dribbles and shots; teammates move into the team's shape; the other side
// defends, cuts passes out, tackles and fouls. Shots are scored, saved, parried, blocked
// or missed, and the ball goes out of play, so there are kick-offs, goal kicks,
// throw-ins, corners, free kicks and penalties.
//
// Each team gets a playing style from its tactics plus a random lean (tempo, how direct,
// how much it dribbles and shoots), so no two sims play out the same way.
// The result is an ordinary play: it plays, edits and saves like any other, and the
// same seed from the same start always gives the same sim.

import { buildTimeline, RECEIVE_RADIUS } from './playback.js';
import { teamShapes, effectiveTactics } from './shape.js';
import { rand } from './defense.js';
import { PITCH, clamp, dist } from './geometry.js';
import { uid, newStep } from './sample.js';
import { roleBase, mix } from './data.js';

const L = PITCH.L, W = PITCH.W, MID = W / 2;
const RUN_SPEED = 6.6;  // m/s for supporting runs
const BOX_X = L - PITCH.boxD, BOX_HALF = PITCH.boxW / 2;

// Attack coordinates: every team attacks toward x = 105. Mirrors x only (an involution).
const toA = (p, side) => (side === 'away' ? { x: L - p.x, y: p.y } : { x: p.x, y: p.y });
const fromA = toA;
const inPitch = (p, m = 1.5) => ({ x: clamp(p.x, m, L - m), y: clamp(p.y, m, W - m) });
const inBoxA = (a) => a.x > BOX_X && Math.abs(a.y - MID) < BOX_HALF;

// Chance of scoring from a spot (attack coordinates), open play, unblocked.
export function xgAt(a) {
  const dx = Math.max(0.5, L - a.x), dy = Math.abs(a.y - MID);
  const d = Math.hypot(dx, dy);
  const half = PITCH.goalW / 2;
  const ang = Math.abs(Math.atan2(half - dy, dx) + Math.atan2(half + dy, dx));
  return 1 / (1 + Math.exp(-(-1.0 + 1.6 * ang - 0.09 * d)));
}

const threat = (a) => 0.6 * xgAt(a) + 0.12 * Math.pow(clamp(a.x / L, 0, 1), 2);
const lossCost = (a) => 0.1 + 0.3 * Math.pow(1 - clamp(a.x / L, 0, 1), 2);

function segInfo(o, p, q) {
  const vx = q.x - p.x, vy = q.y - p.y, len2 = vx * vx + vy * vy || 1;
  const t = clamp(((o.x - p.x) * vx + (o.y - p.y) * vy) / len2, 0, 1);
  const c = { x: p.x + vx * t, y: p.y + vy * t };
  return { d: dist(o, c), t, c };
}

// Each action reads the stats that decide it (stored 1-100, averaged on a 1..5 scale).
const SKILL = {
  intercept: ['interceptions', 'defAwareness', 'reactions'],
  passShort: ['shortPassing', 'vision', 'composure'],
  passLong: ['longPassing', 'vision'],
  finish: ['finishing', 'composure', 'offBall'],
  distance: ['longShots', 'shotPower'],
  head: ['heading', 'jumping', 'offBall'],
  penalty: ['finishing', 'composure', 'shotPower'],
  freekick: ['setPieces', 'shotPower'],
  save: ['shotStopping', 'reactions'],
  claim: ['commandOfArea', 'handling', 'jumping'],
  aerial: ['heading', 'jumping', 'strength'],
  cross: ['crossing'],
  runPace: ['acceleration', 'sprintSpeed', 'offBall'],
  chasePace: ['acceleration', 'sprintSpeed', 'reactions'],
  topSpeed: ['sprintSpeed'],
  race: ['acceleration', 'sprintSpeed', 'reactions'],
  through: ['vision', 'longPassing'],
  carry: ['dribbling', 'agility', 'acceleration'],
  beat: ['dribbling', 'ballControl', 'balance', 'agility'],
  tackle: ['tackling', 'defAwareness'],
};
const attr = (ratings, id, k) => mix(ratings?.[id], SKILL[k] || [k]);
const lerp3 = (v, lo, hi) => lo + ((v - 1) / 4) * (hi - lo); // rating 1..5 -> lo..hi

function laneRisk(p, q, opps, pos, height, ratings, from) {
  const len = dist(p, q);
  let keep = 1, best = null, bestP = 0;
  for (const o of opps) {
    const op = pos[o];
    const s = segInfo(op, p, q);
    if (s.t < 0.12 && dist(op, p) > 3) continue;
    let r, w;
    if (height === 'lofted') { if (s.t < 0.82) continue; r = 2.6; w = 0.75; }
    else { r = 1.5 + 0.045 * len * s.t; w = height === 'driven' ? 0.7 : 0.85; }
    const pi = Math.exp(-((s.d / r) ** 2)) * w * lerp3(attr(ratings, o, 'intercept'), 0.75, 1.2);
    keep *= 1 - pi;
    if (pi > bestP) { bestP = pi; best = { id: o, at: s.c, t: s.t }; }
  }
  let risk = 1 - keep;
  if (height === 'lofted') risk += 0.06 + len * 0.0015;
  risk += Math.max(0, len - 25) * 0.003;
  risk *= lerp3(attr(ratings, from, height === 'ground' ? 'passShort' : 'passLong'), 1.35, 0.7);
  return { risk: clamp(risk, 0.01, 0.95), by: best };
}

const nearest = (p, ids, pos, skip) => {
  let best = null, bd = Infinity;
  for (const id of ids) { if (id === skip) continue; const d = dist(pos[id], p); if (d < bd) { bd = d; best = id; } }
  return { id: best, d: bd };
};

function label(info, id) {
  const p = info[id];
  if (!p) return 'a player';
  return p.name ? p.name.split(' ').slice(-1)[0] : `#${p.num}`;
}

// A team's way of playing: from its tactics, plus a random lean for this sim.
function teamStyle(team, r) {
  const t = effectiveTactics(team);
  const direct = clamp(({ short: 0.2, mixed: 0.45, direct: 0.75 }[t.buildUp] ?? 0.45) + (r(1) - 0.5) * 0.3, 0.05, 0.95);
  return {
    direct,
    tempo: 0.75 + r(2) * 0.55 + (t.onWin === 'counter' ? 0.08 : 0) + (t.state === 'trailing' ? 0.2 : t.state === 'leading' ? -0.15 : 0),
    dribble: 0.8 + r(3) * 0.45,
    shoot: 0.8 + r(4) * 0.45,
    counter: t.onWin === 'counter',
  };
}

// Everything the carrier could do, each with an expected value.
function options(ctx) {
  const { carrier, side, pos, mates, opps, ratings, info, prevPasser, gks, urgency, carries, style, mode } = ctx;
  const fwd = (dx) => (dx > 0 ? 0.0032 * urgency * style.tempo : 0.0045) * dx;
  const P = pos[carrier], A = toA(P, side);
  const out = [];
  const isGK = info[carrier]?.gk;
  const rb = roleBase(info[carrier]?.role);
  const press = nearest(P, opps, pos).d;
  const oppGK = gks[side === 'home' ? 'away' : 'home'];
  const oppAx = opps.map((o) => toA(pos[o], side).x).sort((a, b) => b - a);
  const offLine = Math.max(oppAx[1] ?? L / 2, A.x, L / 2);

  // Shots.
  const shotXg = (mult = 1, skill = dist(A, { x: L, y: MID }) > 20 ? 'distance' : 'finish') => {
    let xg = xgAt(A) * mult;
    let blocker = null;
    const goalPt = fromA({ x: L, y: MID }, side);
    for (const o of opps) {
      if (o === oppGK) continue;
      const s = segInfo(pos[o], P, goalPt);
      if (s.t > 0.05 && s.d < 1.6) { xg *= 0.55; blocker = blocker || o; }
    }
    xg *= lerp3(attr(ratings, carrier, skill), 0.7, 1.3);
    if (oppGK) xg *= lerp3(attr(ratings, oppGK, 'save'), 1.25, 0.8);
    return { xg: clamp(xg, 0.01, 0.85), blocker };
  };
  if (mode === 'penalty') {
    return [{ kind: 'shot', ev: 1, xg: clamp(0.76 * lerp3(attr(ratings, carrier, 'penalty'), 0.9, 1.08), 0.6, 0.86), penalty: true }];
  }
  if (!isGK && A.x > 68 && mode !== 'corner') {
    const s = mode === 'header' ? shotXg(0.38, 'head')
      : mode === 'freekick' && !inBoxA(A) ? { xg: clamp(0.03 + 0.025 * (attr(ratings, carrier, 'freekick') - 1) + (A.x > 82 ? 0.04 : 0), 0.02, 0.16) }
        : shotXg();
    const bias = (rb === 'st' || rb === 'tf' ? 0.008 : 0) + (attr(ratings, carrier, 'finish') >= 4 ? 0.008 : 0);
    out.push({ kind: 'shot', ev: s.xg * 1.15 * style.shoot + bias + (A.x > 88 ? 0.015 : -0.012 - (88 - A.x) * 0.0015) + (mode === 'freekick' ? 0.03 : 0), xg: s.xg, blocker: s.blocker, header: mode === 'header', freekick: mode === 'freekick' });
  }

  // Passes to feet.
  for (const m of mates) {
    if (m === carrier) continue;
    const Q = pos[m], QA = toA(Q, side);
    const len = dist(P, Q);
    if (len < 6 || len > 62) continue;
    if (mode === 'header' && len > 16) continue;
    if (info[m]?.gk && A.x > 30) continue;
    if (QA.x > offLine + 0.5) continue;
    const height = len > 34 ? 'lofted' : len > 20 && QA.x > A.x ? 'driven' : 'ground';
    const { risk, by } = laneRisk(P, Q, opps, pos, height, ratings, carrier);
    const open = clamp(nearest(Q, opps, pos).d / 9, 0, 1);
    const styleBonus = len > 28 ? (style.direct - 0.45) * 0.05 : len < 16 ? (0.45 - style.direct) * 0.03 : 0;
    const gain = threat(QA) + fwd(QA.x - A.x) + 0.04 * open + styleBonus + (m === prevPasser ? -0.05 : 0) - (Math.abs(Q.y - P.y) > 28 ? 0.035 : 0);
    out.push({ kind: 'pass', to: m, height, risk, by, ev: (1 - risk) * gain - risk * lossCost(A), len });
  }
  if (mode === 'header') return out;

  if (mode === 'corner') return out.concat(crosses());
  // Through balls.
  if (!isGK && A.x > 35) {
    for (const m of mates) {
      if (m === carrier || info[m]?.gk) continue;
      const RA = toA(pos[m], side);
      if (RA.x < 55 || RA.x > offLine + 0.3) continue;
      const toward = Math.sign(MID - RA.y) * Math.min(7, Math.abs(MID - RA.y) * 0.45);
      const runLen = clamp(offLine - RA.x + 8, 9, 17);
      const TA = { x: Math.min(L - 4, RA.x + runLen), y: clamp(RA.y + toward, 4, W - 4) };
      const T = fromA(TA, side);
      const tR = dist(pos[m], T) / lerp3(attr(ratings, m, 'runPace'), 6.2, 8.2);
      let beat = null, tD = Infinity;
      for (const o of opps) {
        const t = dist(pos[o], T) / lerp3(attr(ratings, o, 'chasePace'), 6.0, 7.8) + 0.25;
        if (t < tD) { tD = t; beat = o; }
      }
      const race = 1 / (1 + Math.exp(-(tD - tR) * 2.4));
      const lane = laneRisk(P, T, opps.filter((o) => o !== beat), pos, 'ground', ratings, carrier);
      const vis = lerp3(attr(ratings, carrier, 'through'), 0.75, 1.15);
      const ok = clamp(race * (1 - lane.risk) * vis * 0.75, 0.02, 0.85);
      out.push({ kind: 'through', to: m, at: T, beat, ok, ev: ok * (threat(TA) + fwd(TA.x - A.x) + 0.03) - (1 - ok) * lossCost(A) });
    }
  }

  // Crosses from wide in the final third (or a cut-back from the byline).
  function crosses() {
  const out = [];
  if (!isGK && A.x > 72 && Math.abs(A.y - MID) > 12) {
    const nearSide = Math.sign(A.y - MID) || 1;
    const spots = [
      { a: { x: L - 5, y: MID + nearSide * 3.5 }, name: 'near post', h: 'driven' },
      { a: { x: L - 10.5, y: MID - nearSide * 1 }, name: 'penalty spot', h: 'lofted' },
      { a: { x: L - 4, y: MID - nearSide * 6 }, name: 'back post', h: 'lofted' },
    ];
    if (A.x > 95) spots.push({ a: { x: L - 15, y: MID + nearSide * 2 }, name: 'edge of the box', h: 'ground', cut: true });
    const runners = mates.filter((m) => m !== carrier && !info[m]?.gk && toA(pos[m], side).x > 60);
    const used = new Set();
    for (const sp of spots) {
      let best = null, bd = Infinity;
      for (const m of runners) { if (used.has(m)) continue; const d = dist(toA(pos[m], side), sp.a); if (d < bd && d < 26) { bd = d; best = m; } }
      if (!best) continue;
      used.add(best);
      const T = fromA(sp.a, side);
      let contest = 0, winner = null;
      for (const o of opps) {
        const isK = o === oppGK;
        const d = dist(pos[o], T);
        const pi = isK ? (sp.a.x > L - 6.5 ? 0.26 : sp.a.x > L - 12 ? 0.09 : 0) * lerp3(attr(ratings, o, 'claim'), 0.7, 1.2)
          : Math.exp(-((d / 4.5) ** 2)) * 0.8 * lerp3(attr(ratings, o, 'aerial'), 0.8, 1.2);
        if (pi > contest) { contest = pi; winner = o; }
      }
      const ok = clamp((1 - contest) * 0.62 * lerp3(attr(ratings, carrier, 'cross'), 0.75, 1.15) * lerp3(attr(ratings, best, 'head'), 0.85, 1.15), 0.05, 0.8);
      const value = 0.6 * xgAt(sp.a) * (sp.cut ? 0.8 : 0.38);
      out.push({ kind: 'cross', to: best, at: T, spot: sp, winner, ok, ev: ok * (value + 0.04) - (1 - ok) * lossCost(A) * 0.6 });
    }
  }
  return out;
  }
  if (mode !== 'corner') out.push(...crosses());

  // Dribbles.
  if (!isGK && A.x < 94 && mode !== 'freekick') {
    const reach = lerp3(attr(ratings, carrier, 'carry'), 7, 11);
    const roleBias = rb === 'wing' ? 0.012 : rb === 'am' ? 0.006 : rb === 'cb' ? -0.02 : 0;
    for (const deg of [0, 30, -30, 55, -55]) {
      const r = (deg * Math.PI) / 180;
      const TA = { x: A.x + Math.cos(r) * reach, y: A.y + Math.sin(r) * reach };
      if (TA.x > L - 3 || TA.y < 2 || TA.y > W - 2) continue;
      const T = fromA(TA, side);
      let keep = 1, tackler = null, tp = 0;
      for (const o of opps) {
        const s = segInfo(pos[o], P, T);
        const pi = Math.exp(-((s.d / 2.6) ** 2)) * 0.6 * lerp3(attr(ratings, o, 'tackle'), 0.7, 1.25);
        keep *= 1 - pi;
        if (pi > tp) { tp = pi; tackler = { id: o, at: s.c }; }
      }
      const risk = clamp((1 - keep) * lerp3(attr(ratings, carrier, 'beat'), 1.35, 0.6), 0.03, 0.9);
      const gain = (threat(TA) + fwd(TA.x - A.x) - 0.025 * carries + roleBias) * style.dribble;
      out.push({ kind: 'dribble', at: T, risk, tackler, ev: (1 - risk) * gain - risk * lossCost(A) });
    }
  }

  // Under pressure deep in your own half: clear it.
  if (press < 3.2 && A.x < 40 && !mode) out.push({ kind: 'clear', ev: threat(A) * 0.2 + 0.02 + (style.direct - 0.45) * 0.03 });
  return out;
}

// Runs end a few meters from every other player (and from the ball).
function spreadOut(actions, pos, side, sideOf, ball, keep) {
  const ends = { ...pos };
  for (const a of actions) if ((a.type === 'run' || a.type === 'dribble') && a.target) ends[a.from] = a.target;
  const runs = actions.filter((a) => a.type === 'run' && (!side || sideOf[a.from] === side) && !keep.has(a.from));
  for (let it = 0; it < 4; it++) {
    for (const a of runs) {
      let p = a.target;
      for (const id in ends) {
        if (id === a.from) continue;
        const q = ends[id], d = dist(p, q), min = 4.2;
        if (d < min) {
          const ux = d > 0.01 ? (p.x - q.x) / d : 0, uy = d > 0.01 ? (p.y - q.y) / d : 1;
          p = inPitch({ x: p.x + ux * (min - d) * 0.6, y: p.y + uy * (min - d) * 0.6 });
        }
      }
      if (ball && dist(p, ball) < 3.5) { const d = dist(p, ball) || 0.01; p = inPitch({ x: ball.x + ((p.x - ball.x) / d) * 3.5, y: ball.y + ((p.y - ball.y) / d) * 3.5 }); }
      a.target = p; ends[a.from] = p;
    }
  }
}

function choose(opts, r, temp) {
  const best = Math.max(...opts.map((o) => o.ev));
  const w = opts.map((o) => Math.exp((o.ev - best) / temp));
  const tot = w.reduce((a, b) => a + b, 0);
  let x = r * tot;
  for (let i = 0; i < opts.length; i++) { x -= w[i]; if (x <= 0) return opts[i]; }
  return opts[opts.length - 1];
}

const RESTART = {
  kickoff: { dur: 6, text: 'Back to the center circle for the kick-off' },
  goalkick: { dur: 4, text: 'Goal kick' },
  throwin: { dur: 3.2, text: 'Throw-in' },
  corner: { dur: 4.6, text: 'Corner' },
  freekick: { dur: 4, text: 'Free kick' },
  penalty: { dur: 5.5, text: 'Penalty' },
};

// opts: { teams, base (formation spots), start: {pos, ball}, sideOf, defense, carry, seed, ratings, seconds }
// Returns { steps, score: {home, away}, events: [{type, side, step, time}], seconds }.
// Build the finished play's timeline with { base } so it matches the sim exactly.
export function simulate(o) {
  const { teams, sideOf, seed = 'sim', ratings = {} } = o;
  const seconds = o.seconds ?? 120;
  const carry = o.carry ?? 2.6;
  const defense = { ...(o.defense || {}), mode: 'both' };
  const shapeBase = o.base;
  const info = {};
  const ids = { home: [], away: [] };
  for (const side of ['home', 'away']) for (const p of teams[side].players) { info[p.id] = { ...p, side }; ids[side].push(p.id); }
  const gks = { home: teams.home.players.find((p) => p.gk)?.id, away: teams.away.players.find((p) => p.gk)?.id };
  const R = (...k) => rand(seed, ...k);
  const A = (type, from, extra) => ({ id: uid('ac_'), type, from, to: null, target: null, curve: 0, delay: 0, lofted: false, move: false, color: null, ...extra });
  const style = { home: teamStyle(teams.home, (k) => R('style', 'home', k)), away: teamStyle(teams.away, (k) => R('style', 'away', k)) };
  const temp = 0.019 + R('temp') * 0.014;
  const other = (s) => (s === 'home' ? 'away' : 'home');
  const name = (id) => label(info, id);

  const steps = [], events = [];
  const score = { home: 0, away: 0 };
  let cur = { pos: { ...o.start.pos }, ball: o.start.ball?.owner ? { owner: o.start.ball.owner } : { owner: null, x: o.start.ball?.x ?? 52.5, y: o.start.ball?.y ?? 34 } };
  let lastPoss = o.start.ball?.owner ? sideOf[o.start.ball.owner] : 'home';
  let time = 0;
  const queue = [];                     // what has to happen next (restarts, a tackle finishing)
  let mode = null, modeFor = null;      // 'header' | 'freekick' | 'penalty' for the next touch
  let prevPasser = null, possSide = lastPoss, possFrom = 0;
  const carriesRun = { id: null, n: 0 };

  const push = (step) => {
    const tl = buildTimeline({ start: cur, steps: [step] }, sideOf, { carry, defense, base: shapeBase, k0: steps.length, lastPoss });
    steps.push(step);
    time += step.duration;
    cur = tl.states[1];
    lastPoss = tl.lastPoss;
  };
  // Nobody covers more ground than a sprint allows.
  const sprint = (step) => {
    for (const a of step.actions) {
      if (a.type !== 'run' && a.type !== 'dribble') continue;
      const from = cur.pos[a.from], d = dist(from, a.target), max = (a.type === 'run' ? 8.6 : 7.4) * step.duration;
      if (d > max) a.target = inPitch({ x: from.x + ((a.target.x - from.x) * max) / d, y: from.y + ((a.target.y - from.y) * max) / d }, 0.3);
    }
  };
  // Supporting movement for the team that will have the ball.
  const support = (step, side, ballEnd, owner, movers, lost) => {
    const pos = cur.pos;
    const b = inPitch(ballEnd, 0);
    const shape = teamShapes({ teams, base: shapeBase, possession: side, ball: { x: b.x, y: b.y, owner }, lostBall: lost });
    for (const m of ids[side]) {
      if (movers.has(m) || m === owner) continue;
      const from = pos[m], to = shape[side][m];
      if (!to || dist(from, to) < 1.8) continue;
      const d = dist(from, to), max = RUN_SPEED * step.duration * lerp3(attr(ratings, m, 'topSpeed'), 0.85, 1.1), f = Math.min(1, max / d);
      step.actions.push(A('run', m, { target: inPitch({ x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f }) }));
    }
    spreadOut(step.actions, pos, side, sideOf, b, new Set([...movers, owner]));
  };
  // Who gets to a loose ball first.
  const race = (T, exclude) => {
    let best = null, bt = Infinity;
    for (const id in cur.pos) {
      if (id === exclude || info[id]?.gk) continue;
      const t = dist(cur.pos[id], T) / lerp3(attr(ratings, id, 'race'), 6, 8) + R('race', steps.length, id) * 0.5;
      if (t < bt) { bt = t; best = id; }
    }
    return best;
  };
  const scoreText = () => `${teams.home.name} ${score.home}–${score.away} ${teams.away.name}`;

  // Put the ball back in play: the taker goes to the ball, everyone else to their spot.
  const restart = (kind, side, spot, taker) => {
    const pos = cur.pos, sign = side === 'home' ? 1 : -1;
    const R0 = RESTART[kind];
    const step = { ...newStep(R0.dur), actions: [], restart: { owner: null, kind } };
    let targets = {};
    if (kind === 'kickoff') {
      for (const s of ['home', 'away']) for (const id of ids[s]) {
        const b = shapeBase[id] || pos[id];
        targets[id] = { x: s === 'home' ? Math.min(b.x, 50.5) : Math.max(b.x, 54.5), y: b.y };
      }
      const fw = ids[side].filter((m) => !info[m].gk).sort((a, b) => toA(shapeBase[b], side).x - toA(shapeBase[a], side).x);
      taker = fw[0];
      targets[fw[1]] = { x: L / 2 - sign * 2.5, y: MID + 9 };
    } else {
      if (!taker) taker = kind === 'goalkick' ? gks[side] : ids[side].filter((m) => !info[m].gk).sort((a, b) => dist(pos[a], spot) - dist(pos[b], spot))[0];
      const sh = teamShapes({ teams, base: shapeBase, possession: side, ball: { x: spot.x, y: spot.y, owner: taker } });
      targets = { ...sh.home, ...sh.away };
    }
    const SA = toA(spot, side);
    const fixed = new Set([taker]);
    if (kind === 'corner') {
      const nearSide = Math.sign(SA.y - MID) || 1;
      const boxSpots = [[L - 5, MID + nearSide * 3], [L - 6, MID - nearSide * 3], [L - 11, MID], [L - 4, MID - nearSide * 7], [L - 17, MID + nearSide * 4]];
      const att = ids[side].filter((m) => m !== taker && !info[m].gk)
        .sort((a, b) => attr(ratings, b, 'aerial') - attr(ratings, a, 'aerial') || toA(shapeBase[b], side).x - toA(shapeBase[a], side).x);
      boxSpots.forEach(([x, y], i) => { if (att[i]) { targets[att[i]] = fromA({ x, y }, side); fixed.add(att[i]); } });
      // Defenders: zonal at the posts and in the six-yard box, the rest goal-side of a runner.
      const def = ids[other(side)].filter((m) => !info[m].gk);
      const zonal = [[L - 2, MID + nearSide * 3], [L - 5, MID], [L - 5, MID - nearSide * 4], [L - 9, MID + nearSide * 2], [L - 9, MID - nearSide * 3]];
      def.forEach((m, i) => {
        if (zonal[i]) { targets[m] = fromA({ x: zonal[i][0], y: zonal[i][1] }, side); fixed.add(m); return; }
        const a = att[i - zonal.length];
        if (a && i - zonal.length < boxSpots.length) { const t = toA(targets[a], side); targets[m] = fromA({ x: Math.min(L - 1, t.x + 1.2), y: t.y + 0.8 }, side); fixed.add(m); }
      });
      if (gks[other(side)]) { targets[gks[other(side)]] = fromA({ x: L - 1, y: MID + nearSide }, side); fixed.add(gks[other(side)]); }
    }
    if (kind === 'penalty') {
      for (const id in targets) {
        const a = toA(targets[id], side);
        if (a.x > BOX_X - 1.5) targets[id] = fromA({ x: BOX_X - 2 - R('pen', id) * 5, y: clamp(a.y, MID - 18, MID + 18) }, side);
      }
      if (gks[other(side)]) { targets[gks[other(side)]] = fromA({ x: L - 0.5, y: MID }, side); fixed.add(gks[other(side)]); }
    }
    // Opponents give the taker room (9.15 m at free kicks, corners and kick-offs).
    if (kind === 'freekick' || kind === 'corner' || kind === 'kickoff') {
      for (const id of ids[other(side)]) {
        const t = targets[id];
        if (!t || fixed.has(id)) continue;
        const d = dist(t, spot);
        if (d < 9.5) {
          const ux = d > 0.1 ? (t.x - spot.x) / d : -sign, uy = d > 0.1 ? (t.y - spot.y) / d : 0;
          targets[id] = inPitch({ x: spot.x + ux * 9.5, y: spot.y + uy * 9.5 }, 0.5);
        }
      }
    }
    // A free kick in shooting range gets a wall.
    if (kind === 'freekick' && SA.x > 72 && Math.abs(SA.y - MID) < 22) {
      const g = fromA({ x: L, y: MID }, side), d = dist(spot, g);
      const ux = (g.x - spot.x) / d, uy = (g.y - spot.y) / d;
      const wallC = { x: spot.x + ux * 9.15, y: spot.y + uy * 9.15 };
      const wallers = ids[other(side)].filter((m) => !info[m].gk).sort((a, b) => dist(targets[a], wallC) - dist(targets[b], wallC)).slice(0, 4);
      wallers.forEach((m, i) => { targets[m] = inPitch({ x: wallC.x - uy * (i - 1.5) * 0.9, y: wallC.y + ux * (i - 1.5) * 0.9 }, 0.5); fixed.add(m); });
    }
    targets[taker] = inPitch({ x: kind === 'kickoff' ? L / 2 - sign * carry : spot.x - sign * carry, y: spot.y }, 0.2);
    step.restart.owner = taker;
    for (const id in targets) if (pos[id] && dist(pos[id], targets[id]) > 0.5) step.actions.push(A('run', id, { target: targets[id] }));
    spreadOut(step.actions, pos, null, sideOf, spot, fixed);
    sprint(step);
    step.caption = kind === 'kickoff' ? `${R0.text}. ${scoreText()}`
      : kind === 'goalkick' ? `Goal kick to ${teams[side].name}`
        : kind === 'throwin' ? `Throw-in to ${teams[side].name}`
          : `${R0.text} to ${teams[side].name}, ${name(taker)} over it`;
    push(step);
    mode = kind === 'penalty' ? 'penalty' : kind === 'freekick' ? 'freekick' : kind === 'corner' ? 'corner' : null; modeFor = taker;
    prevPasser = null; possSide = side; possFrom = steps.length;
  };

  let guard = 0;
  while (time < seconds && guard++ < 600) {
    if (queue.length) { queue.shift()(); continue; }
    const pos = cur.pos;
    let carrier = cur.ball.owner;
    if (!carrier) {
      const n = nearest(cur.ball, Object.keys(pos), pos);
      if (n.d <= RECEIVE_RADIUS) carrier = n.id;
      else {
        // Loose ball: first to it wins it.
        const w = race(cur.ball);
        const s = sideOf[w];
        const step = { ...newStep(1.4), actions: [], caption: `${name(w)} gets to the loose ball first` };
        step.actions.push(A('run', w, { target: inPitch({ x: cur.ball.x, y: cur.ball.y }, 0.3) }));
        support(step, s, cur.ball, w, new Set([w]), false);
        sprint(step);
        push(step);
        continue;
      }
    }
    const side = sideOf[carrier], opp = other(side);
    if (side !== possSide) { possSide = side; possFrom = steps.length; prevPasser = null; }
    const mates = ids[side], opps = ids[opp];
    const nm = name(carrier);
    const P = pos[carrier], PA = toA(P, side);
    const step = { ...newStep(2), actions: [] };
    let ballEnd = P, receiver = carrier, lost = false;
    const movers = new Set([carrier]);
    const myMode = modeFor === carrier ? mode : null;
    mode = null; modeFor = null;
    const since = steps.length - possFrom;
    const urgency = 1 + 0.16 * since + (style[side].counter && since < 3 && possFrom > 0 ? 0.6 : 0);
    const opts = options({ carrier, side, pos, mates, opps, ratings, info, prevPasser, gks, urgency, carries: carriesRun.id === carrier ? carriesRun.n : 0, style: style[side], mode: myMode });
    if (!opts.length) break;
    // A little noise per option so the same situation doesn't always go the same way.
    for (const op of opts) op.ev += (R('n', steps.length, op.kind, op.to || '', op.at ? Math.round(op.at.x) + ',' + Math.round(op.at.y) : '') - 0.5) * 0.035;
    const c = choose(opts, R('pick', steps.length), temp);
    const roll = R('roll', steps.length);
    if (c.kind !== 'dribble') carriesRun.id = null;

    if (c.kind === 'shot') {
      const gk = gks[opp];
      const far = dist(P, fromA({ x: L, y: MID }, side));
      const post = R('post', steps.length) < 0.5 ? -1 : 1;
      const yy = R('y', steps.length);
      let g;
      if (roll < c.xg) g = 'goal';
      else if (c.blocker && R('blk', steps.length) < 0.45) g = 'blocked';
      else g = gk && R('on', steps.length) < (c.penalty ? 0.75 : 0.55) ? 'saved' : 'wide';
      step.duration = c.penalty ? 1.4 : 1.15;
      const what = c.penalty ? 'steps up' : c.header ? 'heads it' : c.freekick ? 'curls the free kick' : far > 22 ? 'tries from distance' : 'shoots';
      let tgt;
      if (g === 'goal') {
        tgt = fromA({ x: L + 1.1, y: MID + post * (PITCH.goalW / 2 - 0.6 - yy * 1.6) }, side);
        if (gk) step.actions.push(A('run', gk, { target: inPitch(fromA({ x: L - 1, y: MID - post * 1.2 }, side), 0.3) }));
        score[side]++;
        events.push({ type: 'goal', side, step: steps.length, time: time + step.duration });
        step.caption = `${nm} ${what}… GOAL! ${scoreText()}`;
        queue.push(() => restart('kickoff', opp, { x: L / 2, y: MID }));
      } else if (g === 'blocked') {
        tgt = { ...pos[c.blocker] };
        step.actions.push(A('run', c.blocker, { target: inPitch(tgt, 0.3) }));
        step.caption = `${nm} ${what}, blocked by ${name(c.blocker)}`;
      } else if (g === 'saved') {
        tgt = fromA({ x: L - 1.2, y: MID + post * (1.2 + yy * 2.2) }, side);
        step.actions.push(A('run', gk, { target: inPitch(tgt, 0.3) }));
        const what2 = R('hold', steps.length);
        if (what2 < 0.5) step.caption = `${nm} ${what}, saved and held by the keeper`;
        else if (what2 < 0.75) {
          step.caption = `${nm} ${what}, tipped round the post by the keeper`;
          queue.push(() => restart('corner', side, fromA({ x: L - 0.4, y: post > 0 ? W - 0.4 : 0.4 }, side)));
        } else {
          step.caption = `${nm} ${what}, the keeper parries it`;
          queue.push(() => {
            const T = inPitch(fromA({ x: L - 8 - R('rb', steps.length) * 6, y: MID + (R('rby', steps.length) - 0.5) * 22 }, side));
            const w = race(T, gk);
            const st2 = { ...newStep(1.4), actions: [A('pass', gk, { target: T, height: 'ground' }), A('run', w, { target: T })], caption: `Rebound… ${name(w)} reacts first` };
            sprint(st2);
            push(st2);
          });
        }
      } else {
        tgt = fromA({ x: L + 1.5, y: MID + post * (PITCH.goalW / 2 + 0.8 + yy * 3.5) }, side);
        step.caption = `${nm} ${what}, ${c.freekick ? 'over the bar' : 'just wide'}`;
        queue.push(() => restart('goalkick', opp, fromA({ x: 5.5, y: MID + post * 4 }, opp)));
      }
      step.actions.unshift(A('shot', carrier, { target: tgt, height: c.header || far > 18 ? 'driven' : 'ground', curve: c.freekick ? -post * 4 : far > 16 ? post * 2 : 0 }));
      sprint(step);
      push(step);
      continue;
    }

    if (c.kind === 'pass' || c.kind === 'clear') {
      const len = c.kind === 'clear' ? 45 : c.len;
      step.duration = clamp(0.8 + len / 26, 1, 2.4);
      if (c.kind === 'clear') {
        const TA = { x: Math.min(L - 8, PA.x + 38 + R('cl', steps.length) * 14), y: 6 + R('cly', steps.length) * (W - 12) };
        const out = R('clo', steps.length) < 0.28;
        const T = out ? fromA({ x: TA.x, y: TA.y < MID ? -2 : W + 2 }, side) : fromA(TA, side);
        step.actions.push(A('pass', carrier, { target: T, height: 'lofted', lofted: true }));
        if (out) {
          step.caption = `${nm} clears it into the stands`;
          queue.push(() => restart('throwin', opp, { x: clamp(T.x, 1, L - 1), y: T.y < MID ? 0.2 : W - 0.2 }));
          receiver = null; ballEnd = T;
        } else {
          const w = race(T, carrier);
          step.actions.push(A('run', w, { target: T }));
          movers.add(w); receiver = w; ballEnd = T;
          lost = sideOf[w] !== side;
          step.caption = `${nm} clears it long${lost ? `, ${name(w)} wins it` : `, ${name(w)} chases it down`}`;
        }
      } else {
        const fail = roll < c.risk && c.by;
        if (fail && R('outp', steps.length) < 0.22) {
          // Overhit or miscontrolled: out of play.
          const Q = pos[c.to];
          const T = { x: clamp(Q.x + (Q.x - P.x) * 0.3, 1, L - 1), y: Q.y < MID ? -2 : W + 2 };
          step.actions.push(A('pass', carrier, { target: T, height: c.height, lofted: c.height === 'lofted' }));
          step.caption = `${nm} looks for ${name(c.to)} but it runs out of play`;
          queue.push(() => restart('throwin', opp, { x: T.x, y: T.y < MID ? 0.2 : W - 0.2 }));
          receiver = null; ballEnd = T;
        } else if (fail) {
          const at = inPitch(c.by.at);
          step.actions.push(A('run', c.by.id, { target: at }));
          step.actions.push(A('pass', carrier, { to: c.by.id, height: c.height, lofted: c.height === 'lofted' }));
          step.caption = `${nm} tries to find ${name(c.to)}, cut out by ${name(c.by.id)}`;
          receiver = c.by.id; ballEnd = at; movers.add(c.by.id); lost = true;
        } else {
          const QA = toA(pos[c.to], side);
          const verb = Math.abs(pos[c.to].y - P.y) > 30 ? 'switches it to' : QA.x - PA.x > 12 ? (c.height === 'ground' ? 'plays it forward into' : 'finds') : QA.x < PA.x - 4 ? (info[c.to]?.gk ? 'goes back to the keeper,' : 'recycles it to') : 'passes to';
          step.caption = `${nm} ${verb} ${name(c.to)}`;
          step.actions.push(A('pass', carrier, { to: c.to, height: c.height, lofted: c.height === 'lofted', curve: len > 25 ? (R('c', steps.length) - 0.5) * 6 : 0 }));
          receiver = c.to; ballEnd = pos[c.to];
          prevPasser = carrier;
          const q = pos[c.to], d = dist(q, P);
          if (d > 8 && !info[c.to].gk) {
            const t = inPitch({ x: q.x + ((P.x - q.x) / d) * 2, y: q.y + ((P.y - q.y) / d) * 2 });
            step.actions.push(A('run', c.to, { target: t }));
            ballEnd = t; movers.add(c.to);
          }
        }
      }
    } else if (c.kind === 'through') {
      const win = roll < c.ok;
      step.duration = clamp(1.4 + dist(P, c.at) / 30, 1.6, 2.4);
      step.actions.push(A('run', c.to, { target: c.at, curve: (R('cv', steps.length) - 0.5) * 4 }));
      movers.add(c.to);
      if (win) {
        step.actions.push(A('pass', carrier, { target: c.at, height: 'ground' }));
        step.caption = `${nm} slips ${name(c.to)} in behind`;
        receiver = c.to; ballEnd = c.at; prevPasser = carrier;
      } else {
        const at = inPitch({ x: c.at.x + (pos[c.beat].x - c.at.x) * 0.25, y: c.at.y + (pos[c.beat].y - c.at.y) * 0.25 });
        step.actions.push(A('run', c.beat, { target: at }));
        step.actions.push(A('pass', carrier, { to: c.beat, height: 'ground' }));
        step.caption = `${nm} looks for ${name(c.to)} in behind, ${name(c.beat)} gets there first`;
        receiver = c.beat; ballEnd = at; movers.add(c.beat); lost = true;
      }
    } else if (c.kind === 'cross') {
      const win = roll < c.ok;
      const len = dist(P, c.at);
      step.duration = clamp(1.2 + len / 30, 1.4, 2.2);
      const h = c.spot.h;
      step.actions.push(A('run', c.to, { target: c.at, curve: (R('xr', steps.length) - 0.5) * 5 }));
      movers.add(c.to);
      const kind = c.spot.cut ? 'cuts it back for' : h === 'driven' ? 'drives a cross toward' : 'crosses for';
      if (win || !c.winner) {
        step.actions.push(A('pass', carrier, { to: c.to, height: h, lofted: h === 'lofted', curve: (Math.sign(P.y - MID) || 1) * (side === 'home' ? 1 : -1) * 3 }));
        step.caption = `${nm} ${kind} ${name(c.to)} at the ${c.spot.name}`;
        receiver = c.to; ballEnd = c.at; prevPasser = carrier;
        mode = c.spot.cut ? null : 'header'; modeFor = c.to;
      } else {
        const wpos = pos[c.winner];
        const at = info[c.winner].gk
          ? inPitch({ x: wpos.x + (c.at.x - wpos.x) * 0.7, y: wpos.y + (c.at.y - wpos.y) * 0.7 })
          : inPitch({ x: c.at.x + (wpos.x - c.at.x) * 0.3, y: c.at.y + (wpos.y - c.at.y) * 0.3 });
        step.actions.push(A('run', c.winner, { target: at }));
        step.actions.push(A('pass', carrier, { to: c.winner, height: h, lofted: h === 'lofted' }));
        step.caption = info[c.winner].gk ? `${nm} ${kind} ${name(c.to)}, the keeper claims it` : `${nm} ${kind} ${name(c.to)}, ${name(c.winner)} heads it clear`;
        receiver = c.winner; ballEnd = at; movers.add(c.winner); lost = true;
      }
    } else if (c.kind === 'dribble') {
      const tackled = roll < c.risk && c.tackler;
      step.duration = 1.6;
      carriesRun.n = carriesRun.id === carrier ? carriesRun.n + 1 : 1; carriesRun.id = carrier;
      if (tackled) {
        const meet = inPitch({ x: P.x + (c.tackler.at.x - P.x) * 0.85, y: P.y + (c.tackler.at.y - P.y) * 0.85 });
        const t = c.tackler.id;
        step.actions.push(A('dribble', carrier, { target: meet }));
        step.actions.push(A('run', t, { target: inPitch({ x: meet.x + (side === 'home' ? 1.6 : -1.6), y: meet.y }) }));
        step.caption = `${nm} takes on ${name(t)}`;
        movers.add(t); ballEnd = meet;
        const MA = toA(meet, side);
        const foul = R('foul', steps.length) < (0.12 + (5 - attr(ratings, t, 'tackle')) * 0.04 + (attr(ratings, t, 'aggression') - 3) * 0.02) * (inBoxA(toA(meet, side)) ? 0.35 : 1);
        queue.push(() => {
          if (foul) {
            const pen = inBoxA(MA);
            if (pen) restart('penalty', side, fromA({ x: L - PITCH.spot, y: MID }, side), carrier);
            else restart('freekick', side, inPitch(meet, 0.5), carrier);
            steps[steps.length - 1].caption = pen ? `Foul by ${name(t)} in the box. Penalty to ${teams[side].name}!` : `Foul by ${name(t)}. Free kick to ${teams[side].name}`;
            return;
          }
          const tp = cur.pos[t], cp = cur.pos[carrier];
          const st2 = { ...newStep(1.1), actions: [], caption: `Tackled! ${name(t)} wins it back` };
          st2.actions.push(A('run', t, { target: inPitch({ x: tp.x + (cp.x - tp.x) * 0.4, y: tp.y + (cp.y - tp.y) * 0.4 }) }));
          st2.actions.push(A('pass', carrier, { to: t, height: 'ground' }));
          support(st2, sideOf[t], tp, t, new Set([t, carrier]), true);
          sprint(st2);
          push(st2);
        });
      } else {
        const TA = toA(c.at, side);
        step.actions.push(A('dribble', carrier, { target: c.at, curve: (R('dc', steps.length) - 0.5) * 3 }));
        step.caption = PA.x > 86 ? `${nm} takes a touch to set up the shot` : TA.x > 85 ? `${nm} drives into the box` : Math.abs(c.at.y - MID) < Math.abs(P.y - MID) - 3 ? `${nm} cuts inside` : TA.x - PA.x > 6 ? `${nm} carries it forward` : `${nm} shifts it into space`;
        ballEnd = c.at;
      }
    }
    if (lost) step.caption += '. Turnover!';
    const possNext = receiver ? sideOf[receiver] : side;
    support(step, possNext, ballEnd, receiver || carrier, movers, lost);
    sprint(step);
    push(step);
  }
  return { steps, score, events, seconds: Math.round(time), style };
}
