// Play library: ready-made open-play patterns that adapt to any formation. Each play
// casts its players by role and flank from your team, starts from the team's shape
// for that ball position (shape.js), and can run down either side.

import { teamShapes } from './shape.js';
import { uid, newStep } from './sample.js';
import { roleBase } from './data.js';
import { PITCH, clamp } from './geometry.js';

export const LIBRARY_GROUPS = ['Build-up', 'Wide play', 'Through the middle', 'Transition', 'Finishing'];

// Every play is written for the left flank (low y); the right version mirrors it.
export const LIBRARY = [
  {
    id: 'overlap', name: 'Overlap on the wing', group: 'Wide play',
    summary: 'Find the winger, the fullback overlaps, the winger drives inside and slips him in behind for a low cross.',
    ballAt: [32, 25], starter: { roles: ['cb', 'bpd'], lane: 'near', line: 'back' },
    cast: {
      fb: { roles: ['fb', 'wb', 'ifb'], lane: 'near' },
      cm: { roles: ['b2b', 'dm', 'dlp', 'am'], lane: 'near', line: 'mid' },
      w: { roles: ['wing', 'if', 'am', 'wb'], lane: 'near', line: 'front' },
      st: { roles: ['st', 'tf', 'pf', 'f9'], lane: 'center', line: 'front' },
      far: { roles: ['wing', 'if', 'am', 'st', 'tf'], lane: 'far', line: 'front' },
    },
    steps: (b) => {
      b.step('Center back finds the near-side midfielder', 2, [b.pass('start', 'cm'), b.run('fb', b.at('fb', 14, 5)), b.run('w', b.at('w', -4, 9))]);
      b.step('Midfielder plays it wide as the fullback overlaps', 2, [b.pass('cm', 'w'), b.run('fb', b.at('w', 14, 4), 2), b.run('cm', b.at('cm', 8, 20))]);
      b.step('Winger drives inside and drags the defender', 1.8, [b.dribble('w', b.at('w', 7, 18), -2), b.run('fb', b.at('fb', 10, 5))]);
      const spot = b.at('fb', 7, 7);
      b.step('Slip the overlapping fullback in behind', 2, [b.passTo('w', spot), b.run('fb', spot), b.run('st', b.abs(91, 30)), b.run('far', b.abs(92, 44))]);
      b.step('Low cross to the near post', 1.5, [b.pass('fb', 'st', { height: 'driven' })]);
      b.step('Finish', 1.2, [b.shot('st', 31.5)]);
    },
  },
  {
    id: 'third-man', name: 'Third-man run', group: 'Through the middle',
    summary: 'Center back to the holding midfielder, into the striker dropping short, who sets it for a midfielder running past.',
    ballAt: [30, 30], starter: { roles: ['cb', 'bpd'], lane: 'center', line: 'back' },
    cast: {
      dm: { roles: ['dm', 'dlp', 'b2b'], lane: 'center', line: 'mid' },
      st: { roles: ['st', 'tf', 'f9', 'pf'], lane: 'center', line: 'front' },
      cm: { roles: ['b2b', 'am', 'dm', 'dlp'], lane: 'near', line: 'mid' },
    },
    steps: (b) => {
      b.step('Center back steps in and finds the pivot', 1.8, [b.pass('start', 'dm'), b.run('st', b.at('st', -12, 31))]);
      b.step('Pivot fires it into the striker as the third man goes', 1.8, [b.pass('dm', 'st', { height: 'driven' }), b.run('cm', b.at('st', 16, 26), 3)]);
      b.step('Striker sets it first time for the runner', 1.4, [b.pass('st', 'cm')]);
      b.step('Runner drives at the box', 1.6, [b.dribble('cm', b.at('cm', 8, 29))]);
      b.step('Shot', 1.1, [b.shot('cm', 35)]);
    },
  },
  {
    id: 'switch', name: 'Switch of play', group: 'Wide play',
    summary: 'Draw the opposition to one side, then hit a driven diagonal to the far winger and attack the isolated fullback.',
    ballAt: [55, 15], starter: { roles: ['b2b', 'dm', 'dlp', 'am', 'fb', 'wb'], lane: 'near', line: 'mid' },
    cast: {
      fw: { roles: ['wing', 'if', 'wb', 'am'], lane: 'far', line: 'front' },
      ffb: { roles: ['fb', 'wb', 'ifb'], lane: 'far' },
      st: { roles: ['st', 'tf', 'pf', 'f9'], lane: 'center', line: 'front' },
    },
    steps: (b) => {
      b.step('Draw them toward the ball', 1.6, [b.dribble('start', b.at('start', 5, 16)), b.run('fw', b.at('fw', 2, 64))]);
      b.step('Driven diagonal to the far winger', 2.4, [b.pass('start', 'fw', { height: 'driven', curve: -4 }), b.run('ffb', b.at('fw', 6, 62)), b.run('st', b.abs(86, 34))]);
      b.step('Winger attacks the isolated fullback', 2, [b.dribble('fw', b.at('fw', 11, 56)), b.run('ffb', b.at('ffb', 12, 64)), b.run('st', b.abs(91, 33))]);
      b.step('Cross for the striker', 1.6, [b.pass('fw', 'st', { height: 'lofted' })]);
      b.step('Header or volley', 1.1, [b.shot('st', 33)]);
    },
  },
  {
    id: 'build-press', name: 'Play out against a press', group: 'Build-up',
    summary: 'Goal kick short: center backs split wide, the pivot drops in, and the ball goes through the press to a high fullback.',
    ballAt: [5, 34], starter: { roles: ['gk', 'sk'] },
    cast: {
      cb: { roles: ['cb', 'bpd'], lane: 'near', line: 'back' },
      cb2: { roles: ['cb', 'bpd'], lane: 'far', line: 'back' },
      dm: { roles: ['dm', 'dlp', 'b2b'], lane: 'center', line: 'mid' },
      fb: { roles: ['fb', 'wb', 'ifb'], lane: 'near' },
    },
    steps: (b) => {
      b.step('Center backs split, the pivot shows', 1.8, [b.run('cb', b.abs(14, 15)), b.run('cb2', b.abs(14, 53)), b.run('dm', b.abs(24, 32)), b.run('fb', b.abs(32, 4))]);
      b.step('Keeper to the split center back', 1.6, [b.pass('start', 'cb')]);
      b.step('Into the pivot between the pressers', 1.6, [b.pass('cb', 'dm')]);
      b.step('Pivot turns away from pressure', 1.4, [b.dribble('dm', b.at('dm', 6, 28))]);
      b.step('Out to the fullback in space', 1.8, [b.pass('dm', 'fb', { height: 'driven' })]);
      b.step('Fullback carries into midfield', 2, [b.dribble('fb', b.at('fb', 14, 6))]);
    },
  },
  {
    id: 'through-ball', name: 'Through ball in behind', group: 'Through the middle',
    summary: 'The playmaker carries, the striker checks then spins in behind between center back and fullback.',
    ballAt: [60, 34], starter: { roles: ['am', 'b2b', 'dlp', 'dm'], lane: 'center', line: 'mid' },
    cast: {
      st: { roles: ['st', 'pf', 'tf', 'f9'], lane: 'center', line: 'front' },
      w: { roles: ['wing', 'if', 'am', 'wb'], lane: 'near', line: 'front' },
    },
    steps: (b) => {
      b.step('Playmaker carries; the striker checks short', 1.6, [b.dribble('start', b.at('start', 6, 34)), b.run('st', b.at('st', -3, 31)), b.run('w', b.at('w', 4, 6))]);
      const spot = b.abs(93, 27);
      b.step('Striker spins in behind; through ball', 2.2, [b.passTo('start', spot), b.run('st', spot, 4)]);
      b.step('One on one', 1.1, [b.shot('st', 36)]);
    },
  },
  {
    id: 'one-two', name: 'One-two at the edge', group: 'Through the middle',
    summary: 'Into the striker, run past, and take the first-time return into the box.',
    ballAt: [72, 30], starter: { roles: ['am', 'b2b', 'if', 'wing'], lane: 'center', line: 'mid' },
    cast: { st: { roles: ['st', 'tf', 'f9', 'pf'], lane: 'center', line: 'front' } },
    steps: (b) => {
      b.step('Play into the striker', 1.4, [b.pass('start', 'st'), b.run('st', b.at('st', -4, 32))]);
      const spot = b.abs(90, 30);
      b.step('Go past him for the return', 1.6, [b.run('start', spot, 2), b.passTo('st', spot)]);
      b.step('Finish', 1.1, [b.shot('start', 35.5)]);
    },
  },
  {
    id: 'counter', name: 'Counterattack 3 v 2', group: 'Transition',
    summary: 'Win it in midfield and break: the carrier drives, wide runners stretch the back line, square it for a tap-in.',
    ballAt: [36, 34], starter: { roles: ['dm', 'b2b', 'dlp', 'am'], lane: 'center', line: 'mid' },
    cast: {
      w: { roles: ['wing', 'if', 'am', 'wb'], lane: 'near', line: 'front' },
      st: { roles: ['st', 'pf', 'tf', 'f9'], lane: 'center', line: 'front' },
      far: { roles: ['wing', 'if', 'am', 'st'], lane: 'far', line: 'front' },
    },
    steps: (b) => {
      b.step('Win it and drive', 2.2, [b.dribble('start', b.abs(54, 33)), b.run('w', b.at('w', 16, 10)), b.run('st', b.at('st', 8, 36)), b.run('far', b.at('far', 14, 58))]);
      b.step('Release the wide runner', 1.8, [b.pass('start', 'w', { height: 'driven' }), b.run('start', b.at('start', 14, 31))]);
      b.step('Attack the space', 1.8, [b.dribble('w', b.at('w', 12, 14)), b.run('st', b.abs(91, 31)), b.run('far', b.abs(90, 45))]);
      b.step('Square it', 1.4, [b.pass('w', 'far')]);
      b.step('Tap-in', 1, [b.shot('far', 35)]);
    },
  },
  {
    id: 'cutback', name: 'Byline cut-back', group: 'Finishing',
    summary: 'Get to the byline, pull it back to a runner arriving at the penalty spot.',
    ballAt: [80, 10], starter: { roles: ['wing', 'if', 'wb', 'fb'], lane: 'near', line: 'front' },
    cast: {
      st: { roles: ['st', 'tf', 'pf', 'f9'], lane: 'center', line: 'front' },
      run: { roles: ['b2b', 'am', 'if', 'wing', 'dlp'], lane: 'center', line: 'mid' },
    },
    steps: (b) => {
      b.step('Drive to the byline; striker pulls to the near post', 1.8, [b.dribble('start', b.abs(101, 13), 2), b.run('st', b.abs(99, 30)), b.run('run', b.abs(92, 32), -3)]);
      b.step('Cut it back', 1.3, [b.pass('start', 'run')]);
      b.step('Shot from the spot', 1, [b.shot('run', 35.5)]);
    },
  },
  {
    id: 'target-man', name: 'Long ball to the target man', group: 'Transition',
    summary: 'Go direct to the big striker, flick it on for a runner in behind.',
    ballAt: [24, 40], starter: { roles: ['cb', 'bpd', 'gk', 'sk'], lane: 'center', line: 'back' },
    cast: {
      tf: { roles: ['tf', 'st', 'pf', 'f9'], lane: 'center', line: 'front' },
      run: { roles: ['st', 'pf', 'if', 'wing', 'am'], lane: 'near', line: 'front' },
    },
    steps: (b) => {
      b.step('Long ball to the target man', 2.4, [b.pass('start', 'tf', { height: 'lofted' }), b.run('run', b.at('run', 4, 24))]);
      const spot = b.at('run', 13, 26);
      b.step('Flick it on for the runner', 1.6, [b.passTo('tf', spot, { height: 'lofted' }), b.run('run', spot)]);
      b.step('Into the box', 1.4, [b.dribble('run', b.at('run', 7, 30))]);
      b.step('Finish', 1, [b.shot('run', 35)]);
    },
  },
  {
    id: 'cut-inside', name: 'Winger cuts inside and shoots', group: 'Finishing',
    summary: 'The fullback overlaps as a decoy while the winger cuts in onto the stronger foot and curls it far post.',
    ballAt: [76, 12], starter: { roles: ['wing', 'if', 'am'], lane: 'near', line: 'front' },
    cast: {
      fb: { roles: ['fb', 'wb', 'ifb'], lane: 'near' },
      st: { roles: ['st', 'tf', 'pf', 'f9'], lane: 'center', line: 'front' },
    },
    steps: (b) => {
      b.step('Cut inside as the fullback overlaps', 2.2, [b.dribble('start', b.abs(86, 24), 3), b.run('fb', b.at('fb', 22, 5)), b.run('st', b.abs(92, 38))]);
      b.step('Curl it into the far corner', 1.3, [b.shot('start', 36.6, { curve: -3 })]);
    },
  },
  {
    id: 'rotation', name: 'Wing rotation', group: 'Wide play',
    summary: 'The winger drops to receive, the midfielder runs into the space he left, and the cross comes in early.',
    ballAt: [52, 7], starter: { roles: ['fb', 'wb', 'ifb'], lane: 'near' },
    cast: {
      w: { roles: ['wing', 'if', 'am'], lane: 'near', line: 'front' },
      cm: { roles: ['b2b', 'am', 'dm'], lane: 'near', line: 'mid' },
      st: { roles: ['st', 'tf', 'pf', 'f9'], lane: 'center', line: 'front' },
    },
    steps: (b) => {
      b.step('Winger drops; midfielder runs into the channel', 2, [b.pass('start', 'w'), b.run('w', b.at('w', -10, 12)), b.run('cm', b.abs(76, 7), 3)]);
      const spot = b.abs(84, 6);
      b.step('First-time ball into the channel', 1.8, [b.passTo('w', spot), b.run('cm', spot), b.run('st', b.abs(92, 34))]);
      b.step('Early cross', 1.6, [b.pass('cm', 'st', { height: 'lofted' })]);
      b.step('Finish', 1, [b.shot('st', 33)]);
    },
  },
  {
    id: 'underlap', name: 'Fullback underlap', group: 'Wide play',
    summary: 'The winger holds the width while the fullback runs inside him into the half-space and cuts it back.',
    ballAt: [70, 8], starter: { roles: ['wing', 'if', 'wb'], lane: 'near', line: 'front' },
    cast: {
      fb: { roles: ['fb', 'wb', 'ifb'], lane: 'near' },
      run: { roles: ['b2b', 'am', 'st', 'if'], lane: 'center', line: 'mid' },
    },
    steps: (b) => {
      b.step('Fullback underlaps into the half-space', 2, [b.dribble('start', b.at('start', 3, 7)), b.run('fb', b.abs(86, 18), -3)]);
      b.step('Slide him in', 1.4, [b.pass('start', 'fb'), b.run('run', b.abs(92, 32))]);
      b.step('Cut-back', 1.3, [b.pass('fb', 'run')]);
      b.step('Finish', 1, [b.shot('run', 34)]);
    },
  },
];

export const LIBRARY_BY_ID = Object.fromEntries(LIBRARY.map((p) => [p.id, p]));

const LINE = { back: [0, 35], mid: [35, 70], front: [70, 105] };

// Create a library play for the plan's home team. flank: 'left' | 'right'.
export function buildLibraryPlay(id, plan, { flank = 'left', name } = {}) {
  const def = LIBRARY_BY_ID[id];
  if (!def) throw new Error('Unknown play ' + id);
  const right = flank === 'right';
  const Y = (y) => (right ? PITCH.W - y : y);
  const home = plan.teams.home.players;
  const base = {};
  for (const side of ['home', 'away']) for (const p of plan.teams[side].players) base[p.id] = { x: p.x, y: p.y };

  // Cast players by role, flank and line, best fit first.
  const used = new Set();
  const laneY = { near: Y(10), far: Y(58), center: 34 };
  const pick = (spec) => {
    let best = null, bestScore = Infinity;
    for (const p of home) {
      if (used.has(p.id)) continue;
      const wantGK = spec.roles.some((r) => roleBase(r) === 'gk');
      if (!!p.gk !== wantGK) continue;
      const i = spec.roles.indexOf(p.role) >= 0 ? spec.roles.indexOf(p.role) : spec.roles.indexOf(roleBase(p.role));
      let score = i < 0 ? 40 : i * 4;
      if (spec.lane) score += Math.abs(base[p.id].y - laneY[spec.lane]) * 0.35;
      if (spec.line) { const [a, z] = LINE[spec.line]; const x = base[p.id].x; score += x < a ? (a - x) * 0.3 : x > z ? (x - z) * 0.3 : 0; }
      if (score < bestScore) { bestScore = score; best = p; }
    }
    if (best) used.add(best.id);
    return best?.id;
  };
  const cast = { start: pick(def.starter) };
  for (const [k, spec] of Object.entries(def.cast)) cast[k] = pick(spec);

  // Start from the team's shape with the ball at the starting spot.
  const ball = { x: def.ballAt[0], y: Y(def.ballAt[1]), owner: cast.start };
  const sh = teamShapes({ teams: plan.teams, base, possession: 'home', ball });
  const startPos = { ...sh.home, ...sh.away };
  const cur = { ...startPos };

  const steps = [];
  const A = (type, from, extra) => ({ id: uid('ac_'), type, from, to: null, target: null, curve: 0, delay: 0, lofted: false, move: false, color: null, ...extra });
  const clampP = (p) => ({ x: clamp(p.x, 0.5, PITCH.L - 0.5), y: clamp(p.y, 0.5, PITCH.W - 0.5) });
  const b = {
    // Point relative to a player's current spot (dx forward), at an absolute (flank-relative) width.
    at: (k, dx, y) => clampP({ x: cur[cast[k]].x + dx, y: Y(y) }),
    abs: (x, y) => clampP({ x, y: Y(y) }),
    run: (k, target, curve = 0) => A('run', cast[k], { target, curve: right ? -curve : curve }),
    dribble: (k, target, curve = 0) => A('dribble', cast[k], { target, curve: right ? -curve : curve }),
    pass: (k, to, o = {}) => A('pass', cast[k], { to: cast[to], height: o.height || 'ground', lofted: o.height === 'lofted', curve: right ? -(o.curve || 0) : o.curve || 0 }),
    passTo: (k, target, o = {}) => A('pass', cast[k], { target, height: o.height || 'ground', lofted: o.height === 'lofted' }),
    shot: (k, goalY, o = {}) => A('shot', cast[k], { target: { x: PITCH.L + 1.1, y: Y(goalY) }, height: o.height || 'driven', curve: right ? -(o.curve || 0) : o.curve || 0 }),
    step: (caption, duration, actions) => {
      const st = { ...newStep(duration), caption, actions: actions.filter((a) => a.from) };
      steps.push(st);
      for (const a of st.actions) if ((a.type === 'run' || a.type === 'dribble') && a.target) cur[a.from] = a.target;
    },
  };
  def.steps(b);

  return {
    id: uid('play_'),
    name: name || `${def.name}${def.id === 'third-man' || def.id === 'through-ball' || def.id === 'one-two' ? '' : right ? ' (right)' : ' (left)'}`,
    library: def.id,
    start: { pos: startPos, ball: { owner: cast.start } },
    steps,
  };
}
