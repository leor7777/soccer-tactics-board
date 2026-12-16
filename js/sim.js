// Match simulator. From any starting position the team on the ball makes its own
// decisions (pass, through ball, switch, dribble, shot), teammates move into the team's
// shape around the ball and the other team defends automatically. Passes can be cut
// out and dribbles tackled, so possession can change and the other side counters.
// The result is an ordinary play: it plays, edits and saves like any other.
// Seeded, so the same seed from the same start always gives the same sim.

import { buildTimeline, RECEIVE_RADIUS } from './playback.js';
import { teamShapes } from './shape.js';
import { rand } from './defense.js';
import { PITCH, clamp, dist } from './geometry.js';
import { uid, newStep } from './sample.js';

const L = PITCH.L, W = PITCH.W, MID = W / 2;
const RUN_SPEED = 6.6;          // m/s for off-ball movement
const TEMP = 0.024;             // decision randomness (softmax temperature on expected value)

// Attack coordinates: every team attacks toward x = 105. Mirrors x only (an involution).
const toA = (p, side) => (side === 'away' ? { x: L - p.x, y: p.y } : { x: p.x, y: p.y });
const fromA = toA;
const inPitch = (p, m = 1.5) => ({ x: clamp(p.x, m, L - m), y: clamp(p.y, m, W - m) });

// Chance of scoring from a spot (attack coordinates), open play, unblocked.
export function xgAt(a) {
  const dx = Math.max(0.5, L - a.x), dy = Math.abs(a.y - MID);
  const d = Math.hypot(dx, dy);
  const half = PITCH.goalW / 2;
  const ang = Math.abs(Math.atan2(half - dy, dx) + Math.atan2(half + dy, dx));
  return 1 / (1 + Math.exp(-(-1.0 + 1.6 * ang - 0.09 * d)));
}

// How dangerous it is to have the ball here: a share of the chance of scoring from
// the spot plus a small reward for territory.
const threat = (a) => 0.6 * xgAt(a) + 0.12 * Math.pow(clamp(a.x / L, 0, 1), 2);
// Cost of losing the ball here: worse the closer it is to your own goal.
const lossCost = (a) => 0.06 + 0.26 * Math.pow(1 - clamp(a.x / L, 0, 1), 2);

function segInfo(o, p, q) {
  const vx = q.x - p.x, vy = q.y - p.y, len2 = vx * vx + vy * vy || 1;
  const t = clamp(((o.x - p.x) * vx + (o.y - p.y) * vy) / len2, 0, 1);
  const c = { x: p.x + vx * t, y: p.y + vy * t };
  return { d: dist(o, c), t, c };
}

const attr = (ratings, id, k) => clamp(ratings?.[id]?.[k] ?? 3, 1, 5);
const lerp3 = (v, lo, hi) => lo + ((v - 1) / 4) * (hi - lo); // rating 1..5 -> lo..hi

// Risk that a ball from p to q is cut out, and by whom (world coordinates).
function laneRisk(p, q, opps, pos, height, ratings, from) {
  const len = dist(p, q);
  let keep = 1, best = null, bestP = 0;
  for (const o of opps) {
    const op = pos[o];
    const s = segInfo(op, p, q);
    if (s.t < 0.12 && dist(op, p) > 3) continue; // behind the passer
    let r, w;
    if (height === 'lofted') { if (s.t < 0.82) continue; r = 2.6; w = 0.75; }
    else { r = 1.5 + 0.045 * len * s.t; w = height === 'driven' ? 0.7 : 0.85; }
    const pi = Math.exp(-((s.d / r) ** 2)) * w * lerp3(attr(ratings, o, 'defending'), 0.75, 1.2);
    keep *= 1 - pi;
    if (pi > bestP) { bestP = pi; best = { id: o, at: s.c, t: s.t }; }
  }
  let risk = 1 - keep;
  if (height === 'lofted') risk += 0.06 + len * 0.0015;
  risk += Math.max(0, len - 25) * 0.003;
  risk *= lerp3(attr(ratings, from, 'passing'), 1.35, 0.7);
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

// Decide what the carrier does. Returns a list of options with expected value.
function options(ctx) {
  const { carrier, side, pos, mates, opps, ratings, info, prevPasser, gks, urgency = 1, carries = 0 } = ctx;
  // Going forward is worth more the longer the move goes on.
  const fwd = (dx) => (dx > 0 ? 0.0032 * urgency : 0.0045) * dx;
  const P = pos[carrier], A = toA(P, side);
  const out = [];
  const isGK = info[carrier]?.gk;
  const press = nearest(P, opps, pos).d;
  const vNow = threat(A);

  // Offside line: second-last defender (attack coordinates), never behind the ball.
  const oppAx = opps.map((o) => toA(pos[o], side).x).sort((a, b) => b - a);
  const offLine = Math.max(oppAx[1] ?? L / 2, A.x, L / 2);

  // Shot.
  if (!isGK && A.x > 70) {
    const goalPt = fromA({ x: L, y: MID }, side);
    let xg = xgAt(A);
    for (const o of opps) {
      if (o === gks[side === 'home' ? 'away' : 'home']) continue;
      const s = segInfo(pos[o], P, goalPt);
      if (s.t > 0.05 && s.d < 1.6) xg *= 0.55;
    }
    xg *= lerp3(attr(ratings, carrier, 'shooting'), 0.7, 1.3);
    const gk = gks[side === 'home' ? 'away' : 'home'];
    if (gk) xg *= lerp3(attr(ratings, gk, 'goalkeeping'), 1.25, 0.8);
    xg = clamp(xg, 0.01, 0.8);
    out.push({ kind: 'shot', ev: xg + 0.03 + (A.x > 84 ? 0.03 : 0), xg });
  }

  // Passes to feet.
  for (const m of mates) {
    if (m === carrier) continue;
    const Q = pos[m], QA = toA(Q, side);
    const len = dist(P, Q);
    if (len < 6 || len > 60) continue;
    if (info[m]?.gk && A.x > 30) continue;
    if (QA.x > offLine + 0.5) continue; // offside
    const height = len > 34 ? 'lofted' : len > 20 && QA.x > A.x ? 'driven' : 'ground';
    const { risk, by } = laneRisk(P, Q, opps, pos, height, ratings, carrier);
    const open = clamp(nearest(Q, opps, pos).d / 9, 0, 1);
    const gain = threat(QA) + fwd(QA.x - A.x) + 0.04 * open + (m === prevPasser ? -0.05 : 0) - (Math.abs(Q.y - P.y) > 30 ? 0.01 : 0);
    out.push({ kind: 'pass', to: m, height, risk, by, ev: (1 - risk) * gain - risk * lossCost(A), len });
  }

  // Through balls: a teammate on the shoulder of the last line runs in behind.
  if (!isGK && A.x > 35) {
    for (const m of mates) {
      if (m === carrier || info[m]?.gk) continue;
      const RA = toA(pos[m], side);
      if (RA.x < 55 || RA.x > offLine + 0.3) continue;
      const toward = Math.sign(MID - RA.y) * Math.min(7, Math.abs(MID - RA.y) * 0.45);
      const runLen = clamp(offLine - RA.x + 8, 9, 17);
      const TA = { x: Math.min(L - 4, RA.x + runLen), y: clamp(RA.y + toward, 4, W - 4) };
      const T = fromA(TA, side);
      const tR = dist(pos[m], T) / lerp3(attr(ratings, m, 'pace'), 6.2, 8.2);
      let beat = null, tD = Infinity;
      for (const o of opps) {
        const t = dist(pos[o], T) / lerp3(attr(ratings, o, 'pace'), 6.0, 7.8) + 0.25;
        if (t < tD) { tD = t; beat = o; }
      }
      const race = 1 / (1 + Math.exp(-(tD - tR) * 2.4));
      const lane = laneRisk(P, T, opps.filter((o) => o !== beat), pos, 'ground', ratings, carrier);
      const vis = lerp3(attr(ratings, carrier, 'vision'), 0.75, 1.15);
      const ok = clamp(race * (1 - lane.risk) * vis, 0.02, 0.9);
      out.push({ kind: 'through', to: m, at: T, beat, ok, ev: ok * (threat(TA) + fwd(TA.x - A.x) + 0.03) - (1 - ok) * lossCost(A) });
    }
  }

  // Dribbles: carry it forward, inside or outside.
  if (!isGK && A.x < 94) {
    const reach = lerp3(attr(ratings, carrier, 'dribbling'), 7, 11);
    for (const deg of [0, 30, -30, 55, -55]) {
      const r = (deg * Math.PI) / 180;
      const TA = { x: A.x + Math.cos(r) * reach, y: A.y + Math.sin(r) * reach };
      if (TA.x > L - 3 || TA.y < 2 || TA.y > W - 2) continue;
      const T = fromA(TA, side);
      let keep = 1, tackler = null, tp = 0;
      for (const o of opps) {
        const s = segInfo(pos[o], P, T);
        const pi = Math.exp(-((s.d / 2.6) ** 2)) * 0.6 * lerp3(attr(ratings, o, 'defending'), 0.7, 1.25);
        keep *= 1 - pi;
        if (pi > tp) { tp = pi; tackler = { id: o, at: s.c }; }
      }
      const risk = clamp((1 - keep) * lerp3(attr(ratings, carrier, 'dribbling'), 1.35, 0.6), 0.03, 0.9);
      out.push({ kind: 'dribble', at: T, risk, tackler, ev: (1 - risk) * (threat(TA) + fwd(TA.x - A.x) - 0.025 * carries) - risk * lossCost(A) });
    }
  }

  // Under heavy pressure deep in your own half, clearing it long is always an option.
  if (press < 3 && A.x < 40) out.push({ kind: 'clear', ev: vNow * 0.2 + 0.02 });
  return out;
}

// Supporting runs end at least a few meters from every other player, so they offer
// an angle instead of standing on a teammate or an opponent.
function spreadOut(actions, pos, side, sideOf, ball, keep) {
  const ends = { ...pos };
  for (const a of actions) if ((a.type === 'run' || a.type === 'dribble') && a.target) ends[a.from] = a.target;
  const runs = actions.filter((a) => a.type === 'run' && sideOf[a.from] === side && !keep.has(a.from));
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
      if (dist(p, ball) < 3.5) { const d = dist(p, ball) || 0.01; p = inPitch({ x: ball.x + ((p.x - ball.x) / d) * 3.5, y: ball.y + ((p.y - ball.y) / d) * 3.5 }); }
      a.target = p; ends[a.from] = p;
    }
  }
}

function choose(opts, r) {
  const best = Math.max(...opts.map((o) => o.ev));
  const w = opts.map((o) => Math.exp((o.ev - best) / TEMP));
  const tot = w.reduce((a, b) => a + b, 0);
  let x = r * tot;
  for (let i = 0; i < opts.length; i++) { x -= w[i]; if (x <= 0) return opts[i]; }
  return opts[opts.length - 1];
}

// opts: { teams, base, start: {pos, ball}, sideOf, defense, carry, seed, ratings, maxSteps }
// Returns { steps, outcome: 'goal'|'saved'|'wide'|'kept'|'lost', turnovers, shots }.
export function simulate(o) {
  const { teams, base, sideOf, seed = 'sim', ratings = {}, maxSteps = 12 } = o;
  const carry = o.carry ?? 2.6;
  const defense = { ...(o.defense || {}), mode: 'both' };
  const info = {};
  const ids = { home: [], away: [] };
  for (const side of ['home', 'away']) for (const p of teams[side].players) { info[p.id] = { ...p, side }; ids[side].push(p.id); }
  const gks = { home: teams.home.players.find((p) => p.gk)?.id, away: teams.away.players.find((p) => p.gk)?.id };
  const play = { id: 'sim', start: o.start, steps: [] };
  const R = (...k) => rand(seed, ...k);
  const A = (type, from, extra) => ({ id: uid('ac_'), type, from, to: null, target: null, curve: 0, delay: 0, lofted: false, move: false, color: null, ...extra });
  let outcome = 'kept', turnovers = 0, prevPasser = null, pending = null, lostAt = -9;
  const carrierRun = { id: null, n: 0 }; // consecutive dribbles by the same player

  for (let k = 0; k < maxSteps + 2 && play.steps.length < maxSteps + 1; k++) {
    const tl = buildTimeline(play, sideOf, { carry, defense });
    const st = tl.states[tl.states.length - 1];
    const pos = st.pos;
    let carrier = st.ball.owner;
    if (!carrier) {
      const n = nearest(st.ball, Object.keys(pos), pos);
      if (n.d <= RECEIVE_RADIUS) carrier = n.id; else break;
    }
    const side = sideOf[carrier], other = side === 'home' ? 'away' : 'home';
    const mates = ids[side], opps = ids[other];
    const name = label(info, carrier);
    const step = { ...newStep(2), actions: [] };
    let ballEnd, receiver = carrier, movers = new Set([carrier]);

    if (pending) {
      // Finish a tackle started last step: the defender takes the ball off the carrier.
      const t = pending; pending = null;
      step.duration = 1.1;
      step.caption = `Tackled! ${label(info, t)} wins it back`;
      // The tackler steps through the ball (and is kept out of the automatic defense).
      const tp = pos[t], cp = pos[carrier];
      step.actions.push(A('run', t, { target: inPitch({ x: tp.x + (cp.x - tp.x) * 0.4, y: tp.y + (cp.y - tp.y) * 0.4 }) }));
      step.actions.push(A('pass', carrier, { to: t, height: 'ground' }));
      receiver = t; ballEnd = pos[t]; movers.add(t);
      turnovers++; lostAt = play.steps.length;
    } else {
      const opts = options({ carrier, side, pos, mates, opps, ratings, info, prevPasser, gks, carries: carrierRun.id === carrier ? carrierRun.n : 0, urgency: 1 + 0.18 * (play.steps.length - lostAt > 0 ? play.steps.length - Math.max(0, lostAt) : 0) });
      if (!opts.length) break;
      const c = choose(opts, R('pick', k));
      const roll = R('roll', k);
      const P = pos[carrier];
      if (c.kind === 'shot') {
        const gk = gks[other];
        const g = roll < c.xg ? 'goal' : roll < c.xg + (1 - c.xg) * 0.55 ? 'saved' : 'wide';
        const post = R('post', k) < 0.5 ? -1 : 1;
        let tgt;
        if (g === 'goal') tgt = fromA({ x: L + 1.1, y: MID + post * (PITCH.goalW / 2 - 0.7 - R('y', k) * 1.4) }, side);
        else if (g === 'saved' && gk) tgt = { ...pos[gk] };
        else tgt = fromA({ x: L + 1.5, y: MID + post * (PITCH.goalW / 2 + 1 + R('y', k) * 3) }, side);
        const far = dist(P, fromA({ x: L, y: MID }, side));
        step.duration = 1.2;
        step.caption = g === 'goal' ? `${name} shoots… GOAL!` : g === 'saved' ? `${name} shoots, saved by the keeper` : `${name} shoots, just wide`;
        step.actions.push(A('shot', carrier, { target: tgt, height: far > 18 ? 'driven' : 'ground', curve: far > 16 ? post * 2 : 0 }));
        play.steps.push(step);
        outcome = g;
        break;
      } else if (c.kind === 'pass' || c.kind === 'clear') {
        let to = c.to, height = c.height || 'lofted', caption;
        if (c.kind === 'clear') {
          const fw = mates.filter((m) => !info[m].gk).sort((a, b) => toA(pos[b], side).x - toA(pos[a], side).x)[0];
          to = fw; height = 'lofted';
          c.risk = 0.55; c.by = { id: nearest(pos[fw], opps, pos).id, at: pos[fw] };
        }
        const cut = roll < c.risk && c.by;
        const len = dist(P, pos[to]);
        step.duration = clamp(1.1 + len / 32, 1.2, 2.4);
        if (cut) {
          const at = inPitch(c.by.at);
          step.actions.push(A('run', c.by.id, { target: at }));
          step.actions.push(A('pass', carrier, { to: c.by.id, height, lofted: height === 'lofted' }));
          caption = `${name} tries to find ${label(info, to)}, cut out by ${label(info, c.by.id)}`;
          receiver = c.by.id; ballEnd = at; movers.add(c.by.id);
          turnovers++; lostAt = play.steps.length;
        } else {
          const QA = toA(pos[to], side), PA = toA(P, side);
          const kind = c.kind === 'clear' ? 'clears it long to' : Math.abs(pos[to].y - P.y) > 30 ? 'switches it to' : QA.x - PA.x > 12 ? (height === 'ground' ? 'plays it forward into' : 'finds') : QA.x < PA.x - 4 ? 'recycles it to' : 'passes to';
          caption = `${name} ${kind} ${label(info, to)}`;
          step.actions.push(A('pass', carrier, { to, height, lofted: height === 'lofted', curve: len > 25 ? (R('c', k) - 0.5) * 6 : 0 }));
          receiver = to; ballEnd = pos[to];
          prevPasser = carrier;
        }
        step.caption = caption;
      } else if (c.kind === 'through') {
        const win = roll < c.ok;
        step.duration = clamp(1.4 + dist(P, c.at) / 30, 1.6, 2.4);
        step.actions.push(A('run', c.to, { target: c.at, curve: (R('cv', k) - 0.5) * 4 }));
        movers.add(c.to);
        if (win) {
          step.actions.push(A('pass', carrier, { target: c.at, height: 'ground' }));
          step.caption = `${name} slips ${label(info, c.to)} in behind`;
          receiver = c.to; ballEnd = c.at; prevPasser = carrier;
        } else {
          const at = inPitch({ x: c.at.x + (pos[c.beat].x - c.at.x) * 0.25, y: c.at.y + (pos[c.beat].y - c.at.y) * 0.25 });
          step.actions.push(A('run', c.beat, { target: at }));
          step.actions.push(A('pass', carrier, { to: c.beat, height: 'ground' }));
          step.caption = `${name} looks for ${label(info, c.to)} in behind, ${label(info, c.beat)} gets there first`;
          receiver = c.beat; ballEnd = at; movers.add(c.beat);
          turnovers++; lostAt = play.steps.length;
        }
      } else if (c.kind === 'dribble') {
        const tackled = roll < c.risk && c.tackler;
        step.duration = 1.8;
        if (tackled) {
          const meet = inPitch({ x: P.x + (c.tackler.at.x - P.x) * 0.85, y: P.y + (c.tackler.at.y - P.y) * 0.85 });
          step.actions.push(A('dribble', carrier, { target: meet }));
          step.actions.push(A('run', c.tackler.id, { target: inPitch({ x: meet.x + (side === 'home' ? 1.6 : -1.6), y: meet.y }) }));
          step.caption = `${name} takes on ${label(info, c.tackler.id)}`;
          movers.add(c.tackler.id);
          ballEnd = meet;
          pending = c.tackler.id;
        } else {
          const TA = toA(c.at, side), PA = toA(P, side);
          step.actions.push(A('dribble', carrier, { target: c.at, curve: (R('dc', k) - 0.5) * 3 }));
          carrierRun.n = carrierRun.id === carrier ? carrierRun.n + 1 : 1; carrierRun.id = carrier;
          step.caption = PA.x > 86 ? `${name} takes a touch to set up the shot` : TA.x > 85 ? `${name} drives into the box` : Math.abs(c.at.y - MID) < Math.abs(P.y - MID) - 3 ? `${name} cuts inside` : TA.x - PA.x > 6 ? `${name} carries it forward` : `${name} shifts it into space`;
          ballEnd = c.at;
        }
      }
    }
    if (lostAt === play.steps.length && !step.caption.startsWith('Tackled')) step.caption += '. Turnover!';

    // Everyone else on the ball side moves into the team's shape for where the ball ends up.
    const possSide = sideOf[receiver] || side;
    const shape = teamShapes({ teams, base, possession: possSide, ball: { x: ballEnd.x, y: ballEnd.y, owner: receiver }, lostBall: lostAt === play.steps.length });
    for (const m of ids[possSide]) {
      if (movers.has(m) || m === receiver) continue;
      const from = pos[m], to = shape[possSide][m];
      if (!to) continue;
      const d = dist(from, to);
      if (d < 1.8) continue;
      const max = RUN_SPEED * step.duration * lerp3(attr(ratings, m, 'pace'), 0.85, 1.1);
      const f = Math.min(1, max / d);
      step.actions.push(A('run', m, { target: inPitch({ x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f }) }));
    }
    spreadOut(step.actions, pos, possSide, sideOf, ballEnd, new Set([...movers, receiver]));
    // The receiver of a pass to feet comes a couple of meters to meet it.
    if (receiver !== carrier && sideOf[receiver] === side && !movers.has(receiver) && !info[receiver].gk) {
      const q = pos[receiver], d = dist(q, pos[carrier]);
      if (d > 8) step.actions.push(A('run', receiver, { target: inPitch({ x: q.x + ((pos[carrier].x - q.x) / d) * 2, y: q.y + ((pos[carrier].y - q.y) / d) * 2 }) }));
    }
    // Nobody covers more than a sprint allows in the time.
    for (const a of step.actions) {
      if (a.type !== 'run' && a.type !== 'dribble') continue;
      const from = pos[a.from], d = dist(from, a.target), max = (a.type === 'run' ? 8.6 : 7.4) * step.duration;
      if (d > max) a.target = inPitch({ x: from.x + ((a.target.x - from.x) * max) / d, y: from.y + ((a.target.y - from.y) * max) / d });
    }
    play.steps.push(step);
    if (turnovers > 2) { outcome = 'lost'; break; }
  }
  if (outcome === 'kept' && turnovers) {
    const end = buildTimeline(play, sideOf, { carry, defense }).states.at(-1).ball.owner;
    const startOwner = o.start.ball?.owner;
    if (end && startOwner && sideOf[end] !== sideOf[startOwner]) outcome = 'lost';
  }
  return { steps: play.steps, outcome, turnovers };
}

export const OUTCOME_TEXT = { goal: 'Goal', saved: 'Saved', wide: 'Wide', kept: 'Still on the ball', lost: 'Lost the ball' };
