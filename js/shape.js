// Team shape that responds to the ball. Given where the ball is and who has it, works out
// where every player should stand: the team in possession spreads, pushes up and follows
// each player's duty; the team without it shifts, presses and marks (defense.js).
// Pure functions; positions are meters, home attacks toward x = 105.

import { clamp, dist, PITCH } from './geometry.js';
import { roleBase } from './data.js';
import { defendStep } from './defense.js';

// ---- Team tactics ------------------------------------------------------------

export const TACTIC_OPTIONS = {
  width: [['narrow', 'Narrow'], ['normal', 'Normal'], ['wide', 'Wide']],
  push: [['cautious', 'Cautious'], ['balanced', 'Balanced'], ['aggressive', 'Aggressive']],
  buildUp: [['short', 'Play short'], ['mixed', 'Mixed'], ['direct', 'Go direct']],
  block: [['low', 'Low'], ['mid', 'Mid'], ['high', 'High']],
  press: [['passive', 'Passive'], ['balanced', 'Balanced'], ['aggressive', 'Aggressive']],
  onLose: [['counterpress', 'Counter-press'], ['regroup', 'Drop and regroup']],
  onWin: [['counter', 'Counter fast'], ['patient', 'Keep the ball']],
  state: [['level', 'Level'], ['leading', 'Protect a lead'], ['trailing', 'Chasing the game']],
  ourGoalKick: [['short', 'Play out short'], ['mixed', 'Mixed'], ['long', 'Go long']],
  theirGoalKick: [['press', 'Press high'], ['midblock', 'Mid-block'], ['drop', 'Drop off']],
};

export const SITUATIONS = [
  { id: 'buildUp', title: 'Building from the back' },
  { id: 'final', title: 'In the final third' },
  { id: 'defending', title: 'Defending our box' },
  { id: 'transition', title: 'When we win or lose the ball' },
  { id: 'setPieces', title: 'Set pieces' },
];

export const DEFAULT_TACTICS = {
  width: 'normal', push: 'balanced', buildUp: 'mixed', block: 'mid', press: 'balanced',
  onLose: 'counterpress', onWin: 'counter', state: 'level', ourGoalKick: 'mixed', theirGoalKick: 'midblock',
  notes: {},
};

export const tacticsOf = (team) => ({ ...DEFAULT_TACTICS, ...(team?.tactics || {}), notes: { ...(team?.tactics?.notes || {}) } });

// Game state nudges the plan: protect a lead sits deeper, chasing pushes up and presses.
export function effectiveTactics(team) {
  const t = tacticsOf(team);
  if (t.state === 'leading') return { ...t, push: 'cautious', block: t.block === 'high' ? 'mid' : 'low', press: t.press === 'aggressive' ? 'balanced' : t.press };
  if (t.state === 'trailing') return { ...t, push: 'aggressive', block: 'high', press: 'aggressive' };
  return t;
}

// ---- Player duties ------------------------------------------------------------

export const DUTIES = {
  gk: [['sweeper', 'Sweep behind the line'], ['line', 'Stay on the line']],
  cb: [['hold', 'Hold the line'], ['step', 'Step into midfield'], ['split', 'Split wide to build']],
  fb: [['overlap', 'Overlap'], ['underlap', 'Underlap inside'], ['invert', 'Invert into midfield'], ['stay', 'Stay back']],
  wb: [['overlap', 'Bomb on'], ['invert', 'Tuck inside'], ['stay', 'Stay back']],
  dm: [['screen', 'Screen the back line'], ['drop', 'Drop between the center backs'], ['forward', 'Get forward']],
  b2b: [['box', 'Arrive in the box'], ['hold', 'Hold position'], ['wide', 'Drift wide']],
  am: [['pockets', 'Find pockets between the lines'], ['box', 'Arrive in the box'], ['wide', 'Drift wide']],
  wing: [['wide', 'Hold the width'], ['inside', 'Cut inside'], ['drop', 'Drop to receive']],
  st: [['behind', 'Run in behind'], ['drop', 'Drop to link play'], ['central', 'Stay central']],
  tf: [['target', 'Be the target'], ['behind', 'Run in behind'], ['drop', 'Drop to link play']],
};
export const FREEDOM = [['hold', 'Stay in position'], ['balanced', 'Balanced'], ['roam', 'Free to roam']];
export const DEF_DUTIES = [['zonal', 'Zonal'], ['press', 'Press first'], ['mark', 'Man-mark'], ['hold', 'Hold position']];

const DEFAULT_DUTY = {
  gk: 'line', sk: 'sweeper', cb: 'hold', bpd: 'split', fb: 'overlap', ifb: 'invert', wb: 'overlap',
  dm: 'screen', dlp: 'drop', b2b: 'box', am: 'pockets', wing: 'wide', if: 'inside', st: 'behind', f9: 'drop', pf: 'behind', tf: 'target',
};

export function dutyGroup(role) {
  const b = roleBase(role);
  return DUTIES[b] ? b : b === 'gk' ? 'gk' : 'b2b';
}

export function instructionsFor(p) {
  const i = p?.instr || {};
  const group = dutyGroup(p?.role);
  const valid = DUTIES[group].map(([k]) => k);
  const duty = valid.includes(i.duty) ? i.duty : valid.includes(DEFAULT_DUTY[p?.role]) ? DEFAULT_DUTY[p?.role] : valid[0];
  return { duty, freedom: i.freedom || 'balanced', def: i.def || 'zonal', notes: i.notes || {} };
}

// ---- In-possession shape ------------------------------------------------------------

const WIDTH = { narrow: 0.78, normal: 0.95, wide: 1.1 };
const PUSH = { cautious: 0.45, balanced: 0.6, aggressive: 0.76 };
const ATTRACT = { hold: 0.04, balanced: 0.12, roam: 0.24 };

// Where the team with the ball stands. base: shape positions {id: {x,y}};
// ball: {x, y}; opponents: their positions (for the offside line).
export function attackShape({ players, side, base, ball, tactics, opponents = [] }) {
  const away = side === 'away';
  const depth = (p) => (away ? PITCH.L - p.x : p.x);
  const fromDepth = (d, y) => ({ x: away ? PITCH.L - d : d, y });
  const bd = depth(ball);
  const t = tactics || DEFAULT_TACTICS;
  const wScale = WIDTH[t.width] || 0.95;
  const shift = clamp((bd - 40) * (PUSH[t.push] || 0.6), -12, 30);
  const oppLine = opponents.length ? Math.min(98, Math.max(...opponents.map((o) => depth(o)).sort((a, b) => b - a).slice(1, 2).concat(60))) : 98;
  const out = {};
  const ballSide = Math.sign(ball.y - PITCH.W / 2) || 1;
  const directBuild = t.buildUp === 'direct' && bd < 35;
  const shortBuild = t.buildUp === 'short' && bd < 35;

  for (const p of players) {
    const b = base[p.id] || p;
    const ins = instructionsFor(p);
    const rb = roleBase(p.role);
    let d = depth(b);
    let y = PITCH.W / 2 + (b.y - PITCH.W / 2) * wScale;
    const own = Math.sign(b.y - PITCH.W / 2) || 1; // which flank this player lives on
    const onBallSide = own === ballSide;

    if (rb === 'gk' || p.gk) {
      d = ins.duty === 'sweeper' ? clamp(5 + Math.max(0, bd - 35) * 0.22, 4, 22) : clamp(3 + Math.max(0, bd - 50) * 0.06, 2, 7);
      y = PITCH.W / 2 + (ball.y - PITCH.W / 2) * 0.1;
      out[p.id] = fromDepth(d, y);
      continue;
    }

    if (rb === 'cb') {
      d = Math.min(d + shift * 0.85, bd - 10, 56);
      if (ins.duty === 'step' && bd > 50) d += 6;
      if ((ins.duty === 'split' || shortBuild) && bd < 32) y = PITCH.W / 2 + own * 17;
    } else if (rb === 'fb' || rb === 'wb') {
      d = d + shift;
      if (ins.duty === 'overlap') {
        if (onBallSide && bd > 42) { d = Math.max(d, bd + 5); y = PITCH.W / 2 + own * 30.5; }
        else y = PITCH.W / 2 + own * 28;
      } else if (ins.duty === 'underlap') {
        if (onBallSide && bd > 42) { d = Math.max(d, bd + 3); y = PITCH.W / 2 + own * 13; }
      } else if (ins.duty === 'invert') {
        d = clamp(bd - 16, 22, 55); y = PITCH.W / 2 + own * 8;
      } else if (ins.duty === 'stay') {
        d = Math.min(d, bd - 14, 45);
      }
      if (shortBuild && bd < 30 && ins.duty !== 'invert') { d = Math.max(d, 28); y = PITCH.W / 2 + own * 30; }
    } else if (rb === 'dm') {
      d = d + shift * 0.9;
      if (ins.duty === 'drop' && bd < 45) { d = Math.max(8, Math.min(d, bd - 8)); y = PITCH.W / 2; }
      else if (ins.duty === 'forward') d += 6;
      else d = Math.min(d, bd - 4);
    } else if (rb === 'b2b' || rb === 'am') {
      d = d + shift;
      if (ins.duty === 'box' && bd > 62) { d = Math.max(d, 86); y = PITCH.W / 2 + own * 6; }
      else if (ins.duty === 'hold') d = Math.min(d, bd + 2);
      else if (ins.duty === 'wide') y = PITCH.W / 2 + own * 24;
      else if (ins.duty === 'pockets') { d = Math.min(Math.max(d, bd + 6), oppLine - 9); y = PITCH.W / 2 + own * 11; }
    } else if (rb === 'wing') {
      d = d + shift * 0.85;
      if (ins.duty === 'wide') y = PITCH.W / 2 + own * 31;
      else if (ins.duty === 'inside') { y = PITCH.W / 2 + own * 13; d += 2; }
      else if (ins.duty === 'drop' && bd < 60) d = Math.min(d, bd + 6);
      d = Math.min(d, oppLine - 0.5);
    } else if (rb === 'st' || rb === 'tf') {
      d = d + shift * 0.75;
      if (ins.duty === 'behind') d = oppLine - 0.5;
      else if (ins.duty === 'drop') d = Math.min(d, bd + 9, oppLine - 8);
      else if (ins.duty === 'target' && directBuild) d = Math.max(d, 62);
      else d = Math.min(d, oppLine - 0.5);
      if (ins.duty === 'central') y = PITCH.W / 2 + (y - PITCH.W / 2) * 0.4;
    }

    // Support the ball: players near it come a little closer to offer an angle.
    const here = fromDepth(d, y);
    const dd = dist(here, ball);
    if (dd > 8 && dd < 30) {
      const pull = ATTRACT[ins.freedom] || 0.12;
      d += (bd - d) * pull * 0.6;
      y += (ball.y - y) * pull;
    }
    d = clamp(d, 3, 100);
    y = clamp(y, 1.5, PITCH.W - 1.5);
    out[p.id] = fromDepth(d, y);
  }

  // Keep teammates spread so there are passing lanes.
  const ids = Object.keys(out).filter((id) => !players.find((p) => p.id === id)?.gk);
  for (let it = 0; it < 4; it++) {
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const a = out[ids[i]], c = out[ids[j]];
      const d = dist(a, c);
      if (d < 6 && d > 0.001) {
        const push = (6 - d) / 2, ux = (a.x - c.x) / d, uy = (a.y - c.y) / d;
        out[ids[i]] = { x: clamp(a.x + ux * push, 1, PITCH.L - 1), y: clamp(a.y + uy * push, 1, PITCH.W - 1) };
        out[ids[j]] = { x: clamp(c.x - ux * push, 1, PITCH.L - 1), y: clamp(c.y - uy * push, 1, PITCH.W - 1) };
      }
    }
  }
  return out;
}

// Both teams for a given ball position and possession.
//   teams: { home, away } (plan teams);  base: {id: {x,y}} shape positions
//   possession: 'home' | 'away';  ball: {x, y, owner}
//   lostBall: true right after a turnover (the team that lost it counter-presses or regroups)
export function teamShapes({ teams, base, possession, ball, lostBall = false }) {
  const att = possession, def = possession === 'home' ? 'away' : 'home';
  const attTeam = teams[att], defTeam = teams[def];
  const defBase = Object.fromEntries(defTeam.players.map((p) => [p.id, base[p.id] || p]));
  // Goal kicks: ball inside the attacking team's own six-yard area.
  const ownDepth = att === 'away' ? PITCH.L - ball.x : ball.x;
  const goalKick = ownDepth < 7 && Math.abs(ball.y - PITCH.W / 2) < 11;
  let at = effectiveTactics(attTeam);
  if (goalKick) at = { ...at, buildUp: at.ourGoalKick === 'long' ? 'direct' : at.ourGoalKick };
  const attPos = attackShape({ players: attTeam.players, side: att, base, ball, tactics: at, opponents: Object.values(defBase) });
  // The ball carrier stands on the ball.
  if (ball.owner && attPos[ball.owner]) attPos[ball.owner] = { x: ball.x, y: ball.y };

  let dt = effectiveTactics(defTeam);
  if (goalKick) dt = { ...dt, ...(dt.theirGoalKick === 'press' ? { block: 'high', press: 'aggressive' } : dt.theirGoalKick === 'drop' ? { block: 'low', press: 'passive' } : { block: 'mid' }) };
  const counter = lostBall && dt.onLose === 'counterpress';
  const duty = Object.fromEntries(defTeam.players.map((p) => [p.id, instructionsFor(p).def]));
  const gk = defTeam.players.find((p) => p.gk)?.id || null;
  const { targets } = defendStep({
    side: def, ids: defTeam.players.map((p) => p.id), gk, attackers: attTeam.players.map((p) => p.id),
    base: defBase, start: defBase, end: attPos, ball, fixed: new Set(), duration: 20,
    block: counter ? 'high' : lostBall && dt.onLose === 'regroup' ? 'low' : dt.block,
    press: counter ? 'aggressive' : dt.press, quality: 'sharp', seed: 'shape', step: 0, duty,
  });
  const defPos = { ...defBase, ...targets };
  return { [att]: attPos, [def]: defPos };
}

// Where a player plays: their position across a grid of ball positions, with and without
// the ball. Returns { attack: [{x,y}], defend: [{x,y}] }.
export function playerZone({ teams, base, id }) {
  const side = teams.home.players.some((p) => p.id === id) ? 'home' : 'away';
  const other = side === 'home' ? 'away' : 'home';
  const out = { attack: [], defend: [] };
  for (const bx of [15, 32, 50, 68, 86]) {
    for (const by of [8, 22, 34, 46, 60]) {
      const ball = { x: side === 'home' ? bx : PITCH.L - bx, y: by, owner: null };
      out.attack.push(teamShapes({ teams, base, possession: side, ball })[side][id]);
      const ballD = { x: side === 'home' ? PITCH.L - bx : bx, y: by, owner: null };
      out.defend.push(teamShapes({ teams, base, possession: other, ball: ballD })[side][id]);
    }
  }
  return out;
}

// Convex hull (for drawing a player's zone).
export function hull(points) {
  const pts = points.filter(Boolean).map((p) => [p.x, p.y]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts.map(([x, y]) => ({ x, y }));
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [], upper = [];
  for (const p of pts) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop(); lower.push(p); }
  for (const p of pts.slice().reverse()) { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop(); upper.push(p); }
  return lower.slice(0, -1).concat(upper.slice(0, -1)).map(([x, y]) => ({ x, y }));
}
