// Static reference data: formations, roles, kits, tags, pitch themes.

// Formation slots use team-relative coordinates: d = depth from own goal line (0..1),
// w = across the pitch from the team's own left touchline (0..1).
const slot = (label, role, d, w) => ({ label, role, d, w });
const GK = slot('GK', 'gk', 0.045, 0.5);
const BACK4 = [slot('LB', 'fb', 0.27, 0.1), slot('LCB', 'cb', 0.25, 0.37), slot('RCB', 'cb', 0.25, 0.63), slot('RB', 'fb', 0.27, 0.9)];
const BACK3 = [slot('LCB', 'cb', 0.25, 0.25), slot('CB', 'cb', 0.24, 0.5), slot('RCB', 'cb', 0.25, 0.75)];

const BACK4W = [slot('LB', 'fb', 0.3, 0.09), slot('LCB', 'cb', 0.25, 0.37), slot('RCB', 'cb', 0.25, 0.63), slot('RB', 'fb', 0.3, 0.91)];
const BACK5 = [slot('LWB', 'wb', 0.3, 0.07), slot('LCB', 'cb', 0.24, 0.28), slot('CB', 'cb', 0.23, 0.5), slot('RCB', 'cb', 0.24, 0.72), slot('RWB', 'wb', 0.3, 0.93)];
const F = (id, group, slots, extra = {}) => ({ id, name: extra.name || id, group, slots, alias: extra.alias || '', common: !!extra.common });

export const FORMATION_GROUPS = ['Back four', 'Back three', 'Back five', 'Classic'];

export const FORMATIONS = [
  // ---- Back four
  F('4-4-2', 'Back four', [GK, ...BACK4,
    slot('LM', 'wing', 0.5, 0.11), slot('LCM', 'dm', 0.47, 0.38), slot('RCM', 'b2b', 0.47, 0.62), slot('RM', 'wing', 0.5, 0.89),
    slot('LS', 'tf', 0.73, 0.4), slot('RS', 'st', 0.73, 0.6)], { common: true, alias: 'Flat four' }),
  F('4-3-3', 'Back four', [GK, ...BACK4,
    slot('CDM', 'dm', 0.4, 0.5), slot('LCM', 'b2b', 0.5, 0.32), slot('RCM', 'b2b', 0.5, 0.68),
    slot('LW', 'wing', 0.69, 0.15), slot('ST', 'st', 0.76, 0.5), slot('RW', 'wing', 0.69, 0.85)], { common: true }),
  F('4-2-3-1', 'Back four', [GK, ...BACK4,
    slot('LDM', 'dm', 0.4, 0.38), slot('RDM', 'b2b', 0.4, 0.62),
    slot('LAM', 'wing', 0.6, 0.14), slot('CAM', 'am', 0.6, 0.5), slot('RAM', 'wing', 0.6, 0.86),
    slot('ST', 'st', 0.76, 0.5)], { common: true }),
  F('4-1-4-1', 'Back four', [GK, ...BACK4,
    slot('CDM', 'dm', 0.38, 0.5),
    slot('LM', 'wing', 0.55, 0.11), slot('LCM', 'b2b', 0.53, 0.36), slot('RCM', 'am', 0.53, 0.64), slot('RM', 'wing', 0.55, 0.89),
    slot('ST', 'st', 0.75, 0.5)], { common: true }),
  F('4-4-1-1', 'Back four', [GK, ...BACK4,
    slot('LM', 'wing', 0.48, 0.11), slot('LCM', 'dm', 0.45, 0.38), slot('RCM', 'b2b', 0.45, 0.62), slot('RM', 'wing', 0.48, 0.89),
    slot('SS', 'f9', 0.63, 0.5), slot('ST', 'st', 0.77, 0.5)]),
  F('4-1-2-1-2', 'Back four', [GK, ...BACK4W,
    slot('CDM', 'dm', 0.38, 0.5), slot('LCM', 'b2b', 0.48, 0.32), slot('RCM', 'b2b', 0.48, 0.68), slot('CAM', 'am', 0.6, 0.5),
    slot('LS', 'st', 0.74, 0.4), slot('RS', 'st', 0.74, 0.6)], { alias: 'Diamond' }),
  F('4-3-2-1', 'Back four', [GK, ...BACK4,
    slot('CDM', 'dm', 0.4, 0.5), slot('LCM', 'b2b', 0.47, 0.3), slot('RCM', 'b2b', 0.47, 0.7),
    slot('LAM', 'am', 0.62, 0.36), slot('RAM', 'am', 0.62, 0.64), slot('ST', 'st', 0.76, 0.5)], { alias: 'Christmas tree' }),
  F('4-5-1', 'Back four', [GK, ...BACK4,
    slot('LM', 'wing', 0.47, 0.11), slot('LCM', 'b2b', 0.44, 0.32), slot('CM', 'dm', 0.42, 0.5), slot('RCM', 'b2b', 0.44, 0.68), slot('RM', 'wing', 0.47, 0.89),
    slot('ST', 'tf', 0.72, 0.5)]),
  F('4-2-2-2', 'Back four', [GK, ...BACK4W,
    slot('LDM', 'dm', 0.4, 0.38), slot('RDM', 'b2b', 0.4, 0.62), slot('LAM', 'am', 0.6, 0.25), slot('RAM', 'am', 0.6, 0.75),
    slot('LS', 'st', 0.75, 0.4), slot('RS', 'st', 0.75, 0.6)], { alias: 'Magic square' }),
  F('4-3-1-2', 'Back four', [GK, ...BACK4W,
    slot('LCM', 'b2b', 0.45, 0.3), slot('CM', 'dm', 0.43, 0.5), slot('RCM', 'b2b', 0.45, 0.7), slot('CAM', 'am', 0.61, 0.5),
    slot('LS', 'st', 0.75, 0.4), slot('RS', 'tf', 0.75, 0.6)]),
  F('4-1-3-2', 'Back four', [GK, ...BACK4,
    slot('CDM', 'dm', 0.38, 0.5), slot('LM', 'wing', 0.52, 0.14), slot('CM', 'b2b', 0.52, 0.5), slot('RM', 'wing', 0.52, 0.86),
    slot('LS', 'st', 0.74, 0.4), slot('RS', 'st', 0.74, 0.6)]),
  F('4-2-4', 'Back four', [GK, ...BACK4,
    slot('LCM', 'dlp', 0.45, 0.4), slot('RCM', 'b2b', 0.45, 0.6),
    slot('LW', 'wing', 0.7, 0.12), slot('LS', 'st', 0.76, 0.4), slot('RS', 'st', 0.76, 0.6), slot('RW', 'wing', 0.7, 0.88)]),
  F('4-6-0', 'Back four', [GK, ...BACK4,
    slot('CDM', 'dm', 0.42, 0.5), slot('LCM', 'dlp', 0.5, 0.34), slot('RCM', 'am', 0.52, 0.66),
    slot('LW', 'if', 0.64, 0.18), slot('F9', 'f9', 0.66, 0.5), slot('RW', 'if', 0.64, 0.82)], { alias: 'Strikerless' }),
  // ---- Back three
  F('3-5-2', 'Back three', [GK, ...BACK3,
    slot('LWB', 'wb', 0.48, 0.06), slot('LCM', 'b2b', 0.48, 0.32), slot('CDM', 'dm', 0.4, 0.5), slot('RCM', 'am', 0.48, 0.68), slot('RWB', 'wb', 0.48, 0.94),
    slot('LS', 'st', 0.74, 0.38), slot('RS', 'tf', 0.74, 0.62)], { common: true }),
  F('3-4-3', 'Back three', [GK, ...BACK3,
    slot('LWB', 'wb', 0.48, 0.07), slot('LCM', 'dm', 0.45, 0.38), slot('RCM', 'b2b', 0.45, 0.62), slot('RWB', 'wb', 0.48, 0.93),
    slot('LW', 'wing', 0.69, 0.16), slot('ST', 'st', 0.76, 0.5), slot('RW', 'wing', 0.69, 0.84)], { common: true }),
  F('3-4-2-1', 'Back three', [GK, ...BACK3,
    slot('LWB', 'wb', 0.5, 0.06), slot('LCM', 'dm', 0.43, 0.4), slot('RCM', 'b2b', 0.43, 0.6), slot('RWB', 'wb', 0.5, 0.94),
    slot('LAM', 'am', 0.64, 0.34), slot('RAM', 'am', 0.64, 0.66), slot('ST', 'st', 0.77, 0.5)]),
  F('3-4-1-2', 'Back three', [GK, ...BACK3,
    slot('LWB', 'wb', 0.5, 0.06), slot('LCM', 'dm', 0.43, 0.4), slot('RCM', 'b2b', 0.43, 0.6), slot('RWB', 'wb', 0.5, 0.94),
    slot('CAM', 'am', 0.6, 0.5), slot('LS', 'st', 0.75, 0.4), slot('RS', 'st', 0.75, 0.6)]),
  F('3-1-4-2', 'Back three', [GK, ...BACK3,
    slot('CDM', 'dm', 0.38, 0.5), slot('LM', 'wb', 0.52, 0.08), slot('LCM', 'b2b', 0.5, 0.36), slot('RCM', 'b2b', 0.5, 0.64), slot('RM', 'wb', 0.52, 0.92),
    slot('LS', 'st', 0.74, 0.4), slot('RS', 'tf', 0.74, 0.6)]),
  F('3-5-1-1', 'Back three', [GK, ...BACK3,
    slot('LWB', 'wb', 0.47, 0.06), slot('LCM', 'b2b', 0.46, 0.32), slot('CDM', 'dm', 0.4, 0.5), slot('RCM', 'b2b', 0.46, 0.68), slot('RWB', 'wb', 0.47, 0.94),
    slot('SS', 'f9', 0.63, 0.5), slot('ST', 'st', 0.77, 0.5)]),
  F('3-3-3-1', 'Back three', [GK, ...BACK3,
    slot('LM', 'wb', 0.45, 0.12), slot('CDM', 'dm', 0.42, 0.5), slot('RM', 'wb', 0.45, 0.88),
    slot('LAM', 'if', 0.6, 0.25), slot('CAM', 'am', 0.6, 0.5), slot('RAM', 'if', 0.6, 0.75), slot('ST', 'st', 0.76, 0.5)]),
  F('3-2-4-1', 'Back three', [GK, slot('LCB', 'bpd', 0.22, 0.27), slot('CB', 'cb', 0.2, 0.5), slot('RCB', 'bpd', 0.22, 0.73),
    slot('LDM', 'dm', 0.4, 0.42), slot('RDM', 'dlp', 0.4, 0.58),
    slot('LW', 'wing', 0.68, 0.07), slot('LAM', 'am', 0.62, 0.35), slot('RAM', 'am', 0.62, 0.65), slot('RW', 'wing', 0.68, 0.93),
    slot('ST', 'st', 0.79, 0.5)], { alias: 'Box midfield' }),
  F('3-3-1-3', 'Back three', [GK, ...BACK3,
    slot('LM', 'wb', 0.46, 0.08), slot('CDM', 'dm', 0.42, 0.5), slot('RM', 'wb', 0.46, 0.92), slot('CAM', 'am', 0.58, 0.5),
    slot('LW', 'wing', 0.72, 0.12), slot('ST', 'st', 0.77, 0.5), slot('RW', 'wing', 0.72, 0.88)]),
  F('3-4-3 diamond', 'Back three', [GK, slot('LCB', 'bpd', 0.24, 0.3), slot('CB', 'cb', 0.22, 0.5), slot('RCB', 'bpd', 0.24, 0.7),
    slot('CDM', 'dlp', 0.38, 0.5), slot('LCM', 'b2b', 0.5, 0.3), slot('RCM', 'b2b', 0.5, 0.7), slot('CAM', 'am', 0.62, 0.5),
    slot('LW', 'wing', 0.72, 0.07), slot('ST', 'f9', 0.77, 0.5), slot('RW', 'wing', 0.72, 0.93)]),
  F('3-6-1', 'Back three', [GK, ...BACK3,
    slot('LWB', 'wb', 0.46, 0.07), slot('LDM', 'dm', 0.4, 0.38), slot('RDM', 'dm', 0.4, 0.62), slot('RWB', 'wb', 0.46, 0.93),
    slot('LAM', 'am', 0.6, 0.33), slot('RAM', 'am', 0.6, 0.67), slot('ST', 'tf', 0.75, 0.5)]),
  // ---- Back five
  F('5-3-2', 'Back five', [GK, ...BACK5,
    slot('LCM', 'b2b', 0.46, 0.3), slot('CM', 'dm', 0.43, 0.5), slot('RCM', 'b2b', 0.46, 0.7),
    slot('LS', 'st', 0.72, 0.4), slot('RS', 'tf', 0.72, 0.6)], { common: true }),
  F('5-4-1', 'Back five', [GK, ...BACK5,
    slot('LM', 'wing', 0.45, 0.12), slot('LCM', 'dm', 0.43, 0.38), slot('RCM', 'b2b', 0.43, 0.62), slot('RM', 'wing', 0.45, 0.88),
    slot('ST', 'st', 0.68, 0.5)]),
  F('5-2-3', 'Back five', [GK, slot('LWB', 'wb', 0.32, 0.07), slot('LCB', 'cb', 0.24, 0.28), slot('CB', 'cb', 0.23, 0.5), slot('RCB', 'cb', 0.24, 0.72), slot('RWB', 'wb', 0.32, 0.93),
    slot('LCM', 'dm', 0.43, 0.4), slot('RCM', 'b2b', 0.43, 0.6),
    slot('LW', 'if', 0.68, 0.2), slot('ST', 'st', 0.75, 0.5), slot('RW', 'if', 0.68, 0.8)]),
  F('5-2-2-1', 'Back five', [GK, ...BACK5,
    slot('LDM', 'dm', 0.42, 0.4), slot('RDM', 'b2b', 0.42, 0.6), slot('LAM', 'am', 0.6, 0.32), slot('RAM', 'am', 0.6, 0.68),
    slot('ST', 'st', 0.74, 0.5)]),
  // ---- Classic
  F('2-3-5', 'Classic', [GK, slot('LB', 'cb', 0.22, 0.35), slot('RB', 'cb', 0.22, 0.65),
    slot('LH', 'b2b', 0.42, 0.2), slot('CH', 'dm', 0.42, 0.5), slot('RH', 'b2b', 0.42, 0.8),
    slot('OL', 'wing', 0.72, 0.08), slot('IL', 'am', 0.7, 0.32), slot('CF', 'st', 0.75, 0.5), slot('IR', 'am', 0.7, 0.68), slot('OR', 'wing', 0.72, 0.92)], { alias: 'Pyramid' }),
  F('3-2-2-3', 'Classic', [GK, slot('LB', 'cb', 0.22, 0.25), slot('CH', 'cb', 0.2, 0.5), slot('RB', 'cb', 0.22, 0.75),
    slot('LH', 'dm', 0.38, 0.35), slot('RH', 'dm', 0.38, 0.65), slot('LI', 'am', 0.56, 0.36), slot('RI', 'am', 0.56, 0.64),
    slot('LW', 'wing', 0.75, 0.08), slot('CF', 'tf', 0.78, 0.5), slot('RW', 'wing', 0.75, 0.92)], { alias: 'WM' }),
  F('2-3-2-3', 'Classic', [GK, slot('LB', 'cb', 0.22, 0.35), slot('RB', 'cb', 0.22, 0.65),
    slot('LH', 'b2b', 0.4, 0.22), slot('CH', 'dlp', 0.38, 0.5), slot('RH', 'b2b', 0.4, 0.78),
    slot('LI', 'am', 0.56, 0.36), slot('RI', 'am', 0.56, 0.64),
    slot('LW', 'wing', 0.74, 0.08), slot('CF', 'st', 0.77, 0.5), slot('RW', 'wing', 0.74, 0.92)], { alias: 'Metodo (WW)' }),
  F('3-2-3-2', 'Classic', [GK, slot('LB', 'cb', 0.22, 0.3), slot('CB', 'cb', 0.2, 0.5), slot('RB', 'cb', 0.22, 0.7),
    slot('LH', 'dm', 0.38, 0.38), slot('RH', 'b2b', 0.38, 0.62),
    slot('LW', 'wing', 0.62, 0.1), slot('CF', 'f9', 0.58, 0.5), slot('RW', 'wing', 0.62, 0.9),
    slot('LI', 'st', 0.76, 0.38), slot('RI', 'st', 0.76, 0.62)], { alias: 'MM, deep-lying forward' }),
  F('1-4-3-2', 'Classic', [GK, slot('SW', 'bpd', 0.12, 0.5),
    slot('LB', 'wb', 0.28, 0.08), slot('LCB', 'cb', 0.2, 0.37), slot('RCB', 'cb', 0.2, 0.63), slot('RB', 'fb', 0.22, 0.9),
    slot('LCM', 'b2b', 0.42, 0.3), slot('CM', 'dlp', 0.4, 0.5), slot('RCM', 'b2b', 0.42, 0.7),
    slot('LS', 'st', 0.68, 0.4), slot('RS', 'if', 0.68, 0.6)], { alias: 'Catenaccio libero' }),
];
export const FORMATION_BY_ID = Object.fromEntries(FORMATIONS.map((f) => [f.id, f]));

const P = (summary, strengths, weaknesses, suits) => ({ summary, strengths, weaknesses, suits });
export const PROFILES = {
  '4-4-2': P('Two banks of four with a front pair. Simple, compact and easy to coach.',
    ['Two strikers occupy both center backs', 'Natural width from wide midfielders', 'Compact defensive block that is easy to organize'],
    ['Only two central midfielders, so a three can outnumber them', 'Gaps between the lines for a No. 10 to find', 'Wide players must cover a lot of ground'],
    ['4-3-3 teams that leave fullbacks high', 'Back threes that struggle against two strikers', 'Long-ball opponents (second balls)']),
  '4-3-3': P('A holding midfielder behind two eights, with wingers stretching the pitch.',
    ['Width in the final third from both wingers', 'Midfield triangle for keeping the ball', 'Front three can press a back three or four'],
    ['Holding midfielder can be overloaded either side', 'Fullbacks exposed if wingers do not track back', 'Lone striker can get isolated'],
    ['Back threes with slow wingbacks', 'Opponents who sit deep (stretch them)', 'Teams that play out from the back (press them)']),
  '4-2-3-1': P('A double pivot protects the back four; a No. 10 links play behind one striker.',
    ['Double pivot gives cover in transition', 'No. 10 occupies space between the lines', 'Flexible: becomes 4-4-1-1 out of possession'],
    ['Lone striker needs support quickly', 'Pivot can be bypassed by direct balls', 'Wide players must defend and attack'],
    ['Opponents with one holding midfielder', 'High-pressing teams (extra passing option)', 'Teams that counterattack']),
  '4-1-4-1': P('A screening midfielder behind a flat four. Solid between the lines.',
    ['Defensive midfielder screens the back four', 'Five across midfield out of possession', 'Good for pressing in a mid-block'],
    ['Lone striker isolated', 'Slow to get numbers into the box', 'Needs a disciplined holding player'],
    ['Opponents with a No. 10', '4-2-3-1 teams', 'Teams that press high (extra midfield body)']),
  '4-4-1-1': P('A 4-4-2 with one forward dropping between the lines to link play.',
    ['Second striker connects midfield and attack', 'Still compact in two banks of four', 'Hard for a holding midfielder to track'],
    ['Lone striker can get isolated', 'Two central midfielders can be outnumbered', 'Relies on the second striker working back'],
    ['Teams with a single holding midfielder', 'Back fours that hold a deep line', 'Opponents who press with two strikers']),
  '4-1-2-1-2': P('The diamond: a holding midfielder, two shuttlers and a No. 10 behind two strikers.',
    ['Numbers through the middle', 'Two strikers plus a No. 10 near the box', 'Short passing triangles everywhere'],
    ['No natural width, so fullbacks must do everything', 'Vulnerable to switches of play', 'Shuttlers cover huge distances'],
    ['Narrow opponents with one striker', 'Teams that defend in a flat 4-4-2', 'Opponents with slow central midfielders']),
  '4-3-2-1': P('The Christmas tree: three midfielders, two No. 10s in the half-spaces and one striker.',
    ['Two creative players between the lines', 'Very strong centrally', 'Midfield three gives balance'],
    ['Width comes only from fullbacks', 'Lone striker needs runners', 'Can be stretched by wide overloads'],
    ['Teams with one holding midfielder', 'Opponents who defend narrow but deep', 'Back fours that step up aggressively']),
  '4-5-1': P('A defensive shape with five across midfield and one target striker.',
    ['Hard to play through the middle', 'Easy to keep compact', 'Wide midfielders can double up on wingers'],
    ['Striker isolated, few counterattacks', 'Little presence in the box', 'Can sit too deep and invite pressure'],
    ['Stronger possession teams', 'Protecting a lead', 'Opponents with dangerous wingers']),
  '4-2-2-2': P('The magic square: two holding midfielders, two narrow 10s and two strikers.',
    ['Four attackers ready for counterattacks', 'Strong rest defense with the double pivot', 'Narrow 10s overload the half-spaces'],
    ['Width comes only from fullbacks', 'Gaps on the flanks when defending', 'Demanding for the two pivots'],
    ['Narrow back threes', 'Opponents who leave space between the lines', 'Teams that commit fullbacks forward']),
  '4-3-1-2': P('A flat midfield three with a No. 10 behind two strikers.',
    ['Strong central presence', 'Two strikers plus a 10 attack the box', 'Midfield three covers the width of the pitch'],
    ['Narrow in attack', 'Fullbacks overloaded without wingers ahead of them', 'Needs a mobile midfield three'],
    ['4-4-2 teams (win the middle)', 'Opponents with slow center backs', 'Teams without a holding midfielder']),
  '4-1-3-2': P('A holding midfielder supporting a line of three behind two strikers.',
    ['Two strikers and wide midfielders give an attacking edge', 'Holding midfielder protects the back four', 'Good balance of width and presence in the box'],
    ['One holding player can be bypassed', 'Central midfielder has to cover a lot', 'Transitions can leave the back four exposed'],
    ['Opponents with one striker', 'Teams that sit deep', 'Back fours with slow fullbacks']),
  '4-2-4': P('An old-school attacking shape: two midfielders and four forwards.',
    ['Four players attacking the back line', 'Width and presence in the box at the same time', 'Overwhelms back fours'],
    ['Only two midfielders', 'Very open to counterattacks', 'Exhausting for the central pair'],
    ['Chasing a game late on', 'Weak, deep-lying opponents', 'Back threes with slow wingbacks']),
  '4-6-0': P('Strikerless: a false nine and inside forwards rotate through the front line.',
    ['Defenders have no one to mark', 'Huge numbers in midfield', 'Constant rotation pulls defenders out of shape'],
    ['Little presence in the box', 'Needs very technical players', 'Can lack a cutting edge'],
    ['Back lines that man-mark', 'Teams that defend deep', 'Opponents with a weak holding midfielder']),
  '3-5-2': P('Three center backs, wingbacks for width and a midfield three with two strikers.',
    ['Numbers in midfield (5 in the middle third)', 'Two strikers occupy a back four', 'Spare center back covers runs in behind'],
    ['Wingbacks alone on the flanks', 'Wide areas in the final third can be empty', 'Demanding fitness for wingbacks'],
    ['4-4-2 teams (win the midfield)', 'Long-ball opponents (aerial cover)', 'Opponents with one striker']),
  '3-4-3': P('Back three, two central midfielders and a front three. Aggressive and wide.',
    ['Front three presses high', 'Width from wingbacks and wide forwards', 'Lots of options in the final third'],
    ['Two central midfielders can be outnumbered', 'Space behind wingbacks on the counter', 'Center backs pulled wide'],
    ['Teams that play out from the back', 'Opponents who sit deep', '4-4-2 teams with slow fullbacks']),
  '3-4-2-1': P('Back three, wingbacks and two No. 10s behind a lone striker.',
    ['Two 10s overload the half-spaces', 'Solid base of three plus two', 'Wingbacks provide all the width'],
    ['Lone striker can get isolated', 'Wingbacks exposed if they are caught high', 'Two central midfielders do a lot of running'],
    ['Back fours with a single holding midfielder', 'Teams that defend in a 4-4-2', 'Opponents with slow fullbacks']),
  '3-4-1-2': P('Back three with a No. 10 behind two strikers.',
    ['Two strikers occupy center backs', 'No. 10 finds space between the lines', 'Strong through the middle'],
    ['Wingbacks alone on the flanks', 'Central midfield pair can be outnumbered', 'Little width in the final third'],
    ['Back fours with slow center backs', 'Opponents with one holding midfielder', 'Teams that do not press']),
  '3-1-4-2': P('An anchor behind a midfield four, with two strikers.',
    ['Anchor screens the back three', 'Lots of midfield bodies', 'Two strikers up top'],
    ['Space either side of the anchor', 'Wide midfielders must defend deep', 'Center backs pulled wide on counters'],
    ['4-4-2 teams', 'Opponents who play through the middle', 'Teams without wide forwards']),
  '3-5-1-1': P('A 3-5-2 with one forward dropping in behind the striker.',
    ['Very crowded midfield', 'Second striker links play', 'Hard to break down'],
    ['Lone striker can be isolated', 'Few runners beyond the striker', 'Can become too defensive'],
    ['Possession teams with a No. 10', 'Opponents with a three-man midfield', 'Protecting a lead']),
  '3-3-3-1': P('A layered shape: three at the back, three in midfield, three attacking midfielders and a striker.',
    ['Triangles all over the pitch', 'Strong positional structure', 'Many passing angles'],
    ['Wide midfielders defend alone', 'Lone striker', 'Needs disciplined positional play'],
    ['Teams that press man-to-man', 'Opponents with narrow midfields', 'Possession battles']),
  '3-2-4-1': P('A back three and a box midfield: two pivots, two 10s and wingers holding the width.',
    ['Box midfield controls the center', 'Strong rest defense of five', 'Wingers isolate fullbacks'],
    ['Needs a very technical back three', 'Lone striker', 'Vulnerable if the box is bypassed by long balls'],
    ['Teams that sit in a mid-block', 'Opponents with two strikers pressing', 'Back fours without wide support']),
  '3-3-1-3': P('A Bielsa favourite: three at the back, an anchor, wingbacks, a No. 10 and three forwards.',
    ['Huge attacking width', 'Front three plus a 10 press high', 'Man-to-man friendly structure'],
    ['Very exposed if the press is beaten', 'Anchor alone in front of the defense', 'Physically exhausting'],
    ['Teams that build slowly from the back', 'Back fours with slow fullbacks', 'Opponents who sit deep']),
  '3-4-3 diamond': P('Cruyff-style: a back three, a diamond midfield and true wingers.',
    ['Triangles everywhere', 'Wingers stretch the pitch to its full width', 'Pivot controls the tempo'],
    ['Only three defenders', 'Very demanding on positional discipline', 'Exposed to fast counters'],
    ['Opponents who defend deep', 'Teams with a lone striker', 'Possession battles']),
  '3-6-1': P('Six in midfield behind a target striker.',
    ['Controls central areas', 'Hard to play through', 'Two 10s support the striker'],
    ['Lone striker', 'Few runners in behind', 'Can lack penetration'],
    ['Possession teams', 'Opponents with strong midfields', 'Away games where control matters']),
  '5-3-2': P('A low, compact block with five across the back and a counterattacking front pair.',
    ['Hard to break down centrally', 'Covers the full width of the box', 'Strong against crosses and set pieces'],
    ['Few players high up the pitch', 'Hard to keep the ball under pressure', 'Can invite sustained pressure'],
    ['Stronger opponents with wide overloads', 'Set-piece threats', 'Protecting a lead late on']),
  '5-4-1': P('The deepest block: five defenders, four midfielders and one striker.',
    ['Extremely hard to break down', 'Covers every lane across the pitch', 'Strong against crosses'],
    ['Almost no attacking threat', 'Striker very isolated', 'Invites constant pressure'],
    ['Much stronger opponents', 'Defending a lead', 'Teams that rely on crosses']),
  '5-2-3': P('A back five with two midfielders and a front three ready to counter.',
    ['Solid back line', 'Three forwards for fast counterattacks', 'Front three can press'],
    ['Only two midfielders', 'Big gap between midfield and attack', 'Wingbacks must defend and attack'],
    ['Teams that play out from the back', 'Opponents with attacking fullbacks', 'Counterattacking games']),
  '5-2-2-1': P('A back five with a double pivot and two 10s behind a striker.',
    ['Very solid base', 'Two 10s link counterattacks', 'Compact through the middle'],
    ['Little width going forward', 'Lone striker', 'Can be too passive'],
    ['Strong possession teams', 'Opponents with a No. 10', 'Away games']),
  '2-3-5': P('The Pyramid: the dominant shape of the late 1800s, with five forwards.',
    ['Five attackers up front', 'Wingers stay wide', 'Halfbacks support every attack'],
    ['Only two defenders', 'Easily exploited by the modern offside law', 'No defensive depth'],
    ['Historical study', 'Chasing a game at any cost', 'Very weak opponents']),
  '3-2-2-3': P("The WM: Herbert Chapman's answer to the 1925 offside law.",
    ['Center half protects the middle', 'Inside forwards link the play', 'Balanced for its era'],
    ['Wide open by modern standards', 'Rigid marking assignments', 'Midfield can be overrun'],
    ['Teams that play the Pyramid', 'Opponents without a center forward', 'Historical study']),
  '2-3-2-3': P("The Metodo (WW): Vittorio Pozzo's Italy, a forerunner of the modern holding midfielder.",
    ['Center half controls the game from deep', 'Inside forwards drop to help', 'Compact for its era'],
    ['Only two defenders', 'Wingers isolated defensively', 'Open to fast counters'],
    ['WM teams', 'Opponents with a weak center forward', 'Historical study']),
  '3-2-3-2': P('The MM: the Hungarian Golden Team, with a deep-lying center forward pulling defenders out.',
    ['Deep-lying forward confuses man-markers', 'Inside forwards attack the space left behind', 'Fluid and creative'],
    ['Open defensively', 'Needs very clever forwards', 'Midfield pair can be overrun'],
    ['Teams that man-mark the center forward', 'WM sides', 'Historical study']),
  '1-4-3-2': P('Catenaccio: man-markers in front of a free sweeper, built to counterattack.',
    ['Sweeper covers every mistake', 'Very hard to break down', 'Dangerous on the counter'],
    ['Cedes possession and territory', 'Vulnerable to clever movement', 'Few attackers'],
    ['Stronger attacking sides', 'Protecting a lead', 'Teams that rely on one striker']),
};

// How strong an opponent is in each area, rated 1-100. Used by the optimizer and the sim.
export const OPP_RATINGS = [
  { id: 'blPace', name: 'Back line pace', hint: 'How quick their defenders are' },
  { id: 'blAir', name: 'Back line in the air', hint: 'Heading and physical duels' },
  { id: 'midControl', name: 'Midfield control', hint: 'How well they keep the ball centrally' },
  { id: 'press', name: 'Pressing', hint: 'How hard they press your build-up' },
  { id: 'attPace', name: 'Attacking pace', hint: 'Speed of their forwards' },
  { id: 'wide', name: 'Wide threat', hint: 'Wingers, crosses, overlapping fullbacks' },
];

// Ratings (player attributes and opponent strengths) are stored 1-100. The
// engine's formulas were written on a 1-5 scale, so they read through toFive.
export const STAT_DEFAULT = 50;
export const clampStat = (v) => Math.max(1, Math.min(100, Math.round(+v || STAT_DEFAULT)));
export const toFive = (v) => 1 + (4 * (clampStat(v ?? STAT_DEFAULT) - 1)) / 99;
export const fromFive = (v) => clampStat(1 + ((v - 1) * 99) / 4);
export const stat = (obj, k, d = STAT_DEFAULT) => toFive(obj?.[k] ?? d);

// Player attributes: 30 stats in 8 groups, rated 1-100. A group's rating (the
// six radar categories, plus Mental and Goalkeeping) is a weighted blend of its stats.
export const ATTR_GROUPS = [
  { id: 'pace', name: 'Pace', short: 'PAC', attrs: [
    { id: 'acceleration', name: 'Acceleration', w: 0.45 },
    { id: 'sprintSpeed', name: 'Sprint speed', w: 0.55 },
  ] },
  { id: 'shooting', name: 'Shooting', short: 'SHO', attrs: [
    { id: 'finishing', name: 'Finishing', w: 0.45 },
    { id: 'shotPower', name: 'Shot power', w: 0.2 },
    { id: 'longShots', name: 'Long shots', w: 0.2 },
    { id: 'offBall', name: 'Attacking movement', w: 0.15 },
  ] },
  { id: 'passing', name: 'Passing', short: 'PAS', attrs: [
    { id: 'shortPassing', name: 'Short passing', w: 0.35 },
    { id: 'longPassing', name: 'Long passing', w: 0.2 },
    { id: 'crossing', name: 'Crossing', w: 0.15 },
    { id: 'vision', name: 'Vision', w: 0.2 },
    { id: 'setPieces', name: 'Set pieces', w: 0.1 },
  ] },
  { id: 'dribbling', name: 'Dribbling', short: 'DRI', attrs: [
    { id: 'dribbling', name: 'Dribbling', w: 0.4 },
    { id: 'ballControl', name: 'Ball control', w: 0.35 },
    { id: 'agility', name: 'Agility', w: 0.15 },
    { id: 'balance', name: 'Balance', w: 0.1 },
  ] },
  { id: 'defending', name: 'Defending', short: 'DEF', attrs: [
    { id: 'defAwareness', name: 'Defensive awareness', w: 0.3 },
    { id: 'tackling', name: 'Tackling', w: 0.35 },
    { id: 'interceptions', name: 'Interceptions', w: 0.25 },
    { id: 'heading', name: 'Heading', w: 0.1 },
  ] },
  { id: 'physical', name: 'Physical', short: 'PHY', attrs: [
    { id: 'strength', name: 'Strength', w: 0.4 },
    { id: 'stamina', name: 'Stamina', w: 0.3 },
    { id: 'aggression', name: 'Aggression', w: 0.2 },
    { id: 'jumping', name: 'Jumping', w: 0.1 },
  ] },
  { id: 'mental', name: 'Mental', short: 'MEN', attrs: [
    { id: 'composure', name: 'Composure', w: 0.35 },
    { id: 'reactions', name: 'Reactions', w: 0.35 },
    { id: 'workRate', name: 'Work rate', w: 0.3 },
  ] },
  { id: 'goalkeeping', name: 'Goalkeeping', short: 'GK', attrs: [
    { id: 'shotStopping', name: 'Shot stopping', w: 0.5 },
    { id: 'handling', name: 'Handling', w: 0.2 },
    { id: 'commandOfArea', name: 'Command of area', w: 0.2 },
    { id: 'kicking', name: 'Kicking', w: 0.1 },
  ] },
];
export const ATTRS = ATTR_GROUPS.flatMap((g) => g.attrs.map((a) => ({ ...a, group: g.id })));
export const ATTR_IDS = ATTRS.map((a) => a.id);
export const GK_ATTRS = ATTR_GROUPS.find((g) => g.id === 'goalkeeping').attrs.map((a) => a.id);
export const OUTFIELD_ATTRS = ATTR_IDS.filter((k) => !GK_ATTRS.includes(k));
export const GROUP_BY_ID = Object.fromEntries(ATTR_GROUPS.map((g) => [g.id, g]));
export const RADAR_GROUPS = ATTR_GROUPS.filter((g) => !['mental', 'goalkeeping'].includes(g.id));

// A group rating (1-100) from a player's stats.
export function groupRating(attrs, groupId) {
  const g = GROUP_BY_ID[groupId];
  if (!g) return clampStat(attrs?.[groupId]);
  return clampStat(g.attrs.reduce((s, a) => s + a.w * clampStat(attrs?.[a.id] ?? STAT_DEFAULT), 0));
}
// Average of several stats on the engine's 1..5 scale.
export const mix = (attrs, keys) => keys.reduce((s, k) => s + stat(attrs, k), 0) / keys.length;

// Players saved with the old 9 ratings get all 30 stats, each from its closest old one.
const LEGACY = {
  acceleration: ['pace'], sprintSpeed: ['pace'],
  finishing: ['shooting'], shotPower: ['shooting'], longShots: ['shooting'], offBall: ['shooting', 'vision'],
  shortPassing: ['passing'], longPassing: ['passing'], crossing: ['passing'], vision: ['vision'], setPieces: ['passing', 'shooting'],
  dribbling: ['dribbling'], ballControl: ['dribbling', 'passing'], agility: ['dribbling'], balance: ['dribbling', 'physical'],
  defAwareness: ['defending'], tackling: ['defending'], interceptions: ['defending', 'vision'], heading: ['physical'],
  strength: ['physical'], stamina: ['stamina'], aggression: ['physical', 'defending'], jumping: ['physical'],
  composure: ['vision', 'dribbling'], reactions: ['vision'], workRate: ['stamina'],
  shotStopping: ['goalkeeping'], handling: ['goalkeeping'], commandOfArea: ['goalkeeping'], kicking: ['goalkeeping', 'passing'],
};
export const isLegacyAttrs = (a) => !!a && 'pace' in a && !('acceleration' in a);
export function expandAttrs(old = {}) {
  return Object.fromEntries(Object.entries(LEGACY).map(([k, from]) => [k, clampStat(from.reduce((s, f) => s + (old[f] ?? STAT_DEFAULT), 0) / from.length)]));
}

// Role weights. The big numbers follow the EA Sports FC position-rating formulas
// (e.g. striker: finishing, attacking movement, shot power, heading, ball control),
// mapped onto these 30 stats; modern roles tilt the nearest classic formula. Every
// other outfield stat then gets a small floor, so nothing is ignored: a striker's
// tackling barely registers, a center back's ball control counts more than their
// finishing. Weights are normalised to sum to 1.
const OUTFIELD_FLOOR = 0.8, GK_FLOOR = 0.3;
function weights(base, gk = false) {
  const w = {};
  for (const k of OUTFIELD_ATTRS) w[k] = base[k] ?? (gk ? GK_FLOOR : OUTFIELD_FLOOR);
  for (const k of GK_ATTRS) w[k] = base[k] ?? 0;
  const total = Object.values(w).reduce((a, b) => a + b, 0);
  return Object.fromEntries(Object.entries(w).filter(([, v]) => v > 0).map(([k, v]) => [k, v / total]));
}
const R = (id, base, name, short, w, gk = false) => ({ id, base, name, short, w: weights(w, gk) });

// `base` groups modern variants under the classic role for zone and ranking logic.
export const ROLES = [
  R('gk', 'gk', 'Goalkeeper', 'GK', { shotStopping: 42, handling: 21, commandOfArea: 21, kicking: 5, reactions: 11 }, true),
  R('sk', 'gk', 'Sweeper keeper', 'SK', { shotStopping: 32, handling: 15, commandOfArea: 20, kicking: 13, reactions: 8, shortPassing: 5, acceleration: 4, composure: 3 }, true),
  R('cb', 'cb', 'Center back', 'CB', { tackling: 27, defAwareness: 14, interceptions: 13, strength: 10, heading: 10, aggression: 7, reactions: 5, shortPassing: 5, ballControl: 4, jumping: 3, sprintSpeed: 2 }),
  R('bpd', 'cb', 'Ball-playing defender', 'BPD', { tackling: 20, defAwareness: 12, interceptions: 12, shortPassing: 10, longPassing: 8, strength: 8, heading: 8, ballControl: 7, aggression: 5, reactions: 5, vision: 4, composure: 4, jumping: 3, sprintSpeed: 2 }),
  R('fb', 'fb', 'Fullback', 'FB', { tackling: 25, interceptions: 12, crossing: 9, stamina: 8, reactions: 8, defAwareness: 8, sprintSpeed: 7, ballControl: 7, shortPassing: 7, acceleration: 5, heading: 4 }),
  R('ifb', 'fb', 'Inverted fullback', 'IFB', { tackling: 20, interceptions: 13, shortPassing: 13, ballControl: 9, reactions: 8, defAwareness: 8, stamina: 7, longPassing: 6, vision: 6, sprintSpeed: 5, acceleration: 4, composure: 4 }),
  R('wb', 'wb', 'Wingback', 'WB', { tackling: 19, crossing: 12, interceptions: 12, stamina: 10, shortPassing: 10, reactions: 8, ballControl: 8, defAwareness: 7, sprintSpeed: 6, acceleration: 4, dribbling: 4 }),
  R('dm', 'dm', 'Defensive mid', 'DM', { tackling: 17, interceptions: 14, shortPassing: 14, ballControl: 10, longPassing: 10, defAwareness: 9, reactions: 7, stamina: 6, aggression: 5, strength: 4, vision: 4 }),
  R('dlp', 'dm', 'Deep-lying playmaker', 'DLP', { shortPassing: 17, longPassing: 16, vision: 16, ballControl: 13, reactions: 8, interceptions: 8, composure: 6, tackling: 6, stamina: 5, defAwareness: 5 }),
  R('b2b', 'b2b', 'Box-to-box mid', 'B2B', { shortPassing: 14, stamina: 12, ballControl: 12, longPassing: 9, vision: 9, tackling: 8, reactions: 8, interceptions: 7, offBall: 6, dribbling: 6, workRate: 6, longShots: 5, strength: 3 }),
  R('am', 'am', 'Attacking mid', 'AM', { shortPassing: 16, ballControl: 15, vision: 14, dribbling: 13, offBall: 9, finishing: 7, reactions: 7, longShots: 5, acceleration: 4, agility: 3, composure: 3, sprintSpeed: 2, shotPower: 2 }),
  R('wing', 'wing', 'Winger', 'W', { dribbling: 16, ballControl: 14, finishing: 10, crossing: 9, offBall: 9, shortPassing: 9, acceleration: 7, reactions: 7, sprintSpeed: 6, vision: 6, longShots: 4, agility: 3 }),
  R('if', 'wing', 'Inside forward', 'IF', { dribbling: 16, finishing: 15, ballControl: 13, offBall: 12, acceleration: 7, reactions: 7, sprintSpeed: 6, shortPassing: 6, vision: 5, longShots: 5, agility: 4, crossing: 3, shotPower: 3, composure: 3 }),
  R('st', 'st', 'Striker', 'ST', { finishing: 20, offBall: 13, ballControl: 10, heading: 10, shotPower: 10, reactions: 8, dribbling: 7, sprintSpeed: 5, strength: 5, shortPassing: 5, acceleration: 4, longShots: 3 }),
  R('f9', 'st', 'False nine', 'F9', { ballControl: 15, dribbling: 14, offBall: 13, finishing: 11, reactions: 9, shortPassing: 9, vision: 8, acceleration: 5, sprintSpeed: 5, shotPower: 5, longShots: 4, heading: 2 }),
  R('pf', 'st', 'Pressing forward', 'PF', { finishing: 16, offBall: 12, stamina: 9, workRate: 9, ballControl: 8, reactions: 8, sprintSpeed: 6, shotPower: 6, acceleration: 5, aggression: 5, dribbling: 5, heading: 5, tackling: 4, shortPassing: 4 }),
  R('tf', 'tf', 'Target forward', 'TF', { heading: 16, finishing: 15, strength: 14, offBall: 11, ballControl: 9, jumping: 8, shotPower: 8, reactions: 7, shortPassing: 7, balance: 3, composure: 2 }),
];
export const ROLE_BY_ID = Object.fromEntries(ROLES.map((r) => [r.id, r]));
export const roleBase = (id) => ROLE_BY_ID[id]?.base || id;

// Position labels a coach can pick, and the role each label usually implies.
export const POSITIONS = [
  ['GK', 'gk'], ['LB', 'fb'], ['LCB', 'cb'], ['CB', 'cb'], ['RCB', 'cb'], ['RB', 'fb'], ['LWB', 'wb'], ['RWB', 'wb'],
  ['CDM', 'dm'], ['LDM', 'dm'], ['RDM', 'dm'], ['LCM', 'b2b'], ['CM', 'b2b'], ['RCM', 'b2b'], ['LM', 'wing'], ['RM', 'wing'],
  ['CAM', 'am'], ['LAM', 'wing'], ['RAM', 'wing'], ['LW', 'wing'], ['RW', 'wing'], ['ST', 'st'], ['LS', 'st'], ['RS', 'st'], ['CF', 'tf'],
];
export const POSITION_ROLE = Object.fromEntries(POSITIONS);

// The roles a player can be assigned at each position, for their overall rating.
export const POSITION_ROLES = {
  GK: ['gk', 'sk'],
  LCB: ['cb', 'bpd'], CB: ['cb', 'bpd'], RCB: ['cb', 'bpd'],
  LB: ['fb', 'ifb', 'wb'], RB: ['fb', 'ifb', 'wb'],
  LWB: ['wb', 'fb'], RWB: ['wb', 'fb'],
  CDM: ['dm', 'dlp', 'b2b'], LDM: ['dm', 'dlp', 'b2b'], RDM: ['dm', 'dlp', 'b2b'],
  LCM: ['b2b', 'dlp', 'am', 'dm'], CM: ['b2b', 'dlp', 'am', 'dm'], RCM: ['b2b', 'dlp', 'am', 'dm'],
  LM: ['wing', 'wb', 'b2b'], RM: ['wing', 'wb', 'b2b'],
  CAM: ['am', 'f9'], LAM: ['am', 'wing', 'if'], RAM: ['am', 'wing', 'if'],
  LW: ['wing', 'if'], RW: ['wing', 'if'],
  ST: ['st', 'pf', 'tf', 'f9'], LS: ['st', 'pf', 'tf'], RS: ['st', 'pf', 'tf'],
  CF: ['f9', 'tf', 'st'],
};

export const TAGS = [
  { id: 'presses-high', name: 'Presses high' },
  { id: 'sits-deep', name: 'Sits deep' },
  { id: 'long-balls', name: 'Long balls' },
  { id: 'plays-out', name: 'Plays out from the back' },
  { id: 'wide-overloads', name: 'Uses wide overloads' },
  { id: 'weak-left', name: 'Weak on the left' },
  { id: 'weak-right', name: 'Weak on the right' },
  { id: 'set-pieces', name: 'Set-piece threat' },
  { id: 'slow-cbs', name: 'Slow center backs' },
];
export const TAG_BY_ID = Object.fromEntries(TAGS.map((t) => [t.id, t]));

export const KIT_PRESETS = [
  { name: 'Navy', primary: '#1c2f5f', secondary: '#f3f5f7' },
  { name: 'Crimson', primary: '#b3122e', secondary: '#f6f1ea' },
  { name: 'Royal & gold', primary: '#2050d0', secondary: '#f2c230' },
  { name: 'Forest', primary: '#1d6a3c', secondary: '#f4ecd6' },
  { name: 'Black & gold', primary: '#151515', secondary: '#e2b13c' },
  { name: 'Sky', primary: '#74b9ef', secondary: '#13294b' },
  { name: 'Tangerine', primary: '#f26a1b', secondary: '#161616' },
  { name: 'White', primary: '#f4f4f0', secondary: '#1a1a1a' },
];

export const KIT_PATTERNS = [
  { id: 'solid', name: 'Solid' },
  { id: 'stripes', name: 'Stripes' },
  { id: 'hoops', name: 'Hoops' },
  { id: 'halves', name: 'Halves' },
  { id: 'sash', name: 'Sash' },
];

export const ACTIONS = [
  { id: 'select', name: 'Select', key: 'V', hint: 'Drag players. Drag empty space to box-select.' },
  { id: 'pass', name: 'Pass', key: 'P', hint: 'Drag from the ball carrier to a teammate or a spot.' },
  { id: 'dribble', name: 'Dribble', key: 'D', hint: 'Drag from the ball carrier to where they carry it.' },
  { id: 'run', name: 'Run', key: 'R', hint: 'Drag from any player to where they run.' },
  { id: 'shot', name: 'Shot', key: 'S', hint: 'Drag from the ball carrier toward goal.' },
  { id: 'press', name: 'Press / mark', key: 'M', hint: 'Drag from a player onto the opponent they press or mark.' },
];
export const ACTION_NAMES = Object.fromEntries(ACTIONS.map((a) => [a.id, a.name]));

// Pitch looks. Each theme carries its own default action colors so lines stay readable.
export const PITCH_THEMES = {
  grass: {
    name: 'Matchday', surround: '#1f5a33', stripeA: '#2f7a45', stripeB: '#2a703f', line: 'rgba(255,255,255,0.86)',
    actions: { pass: '#ffffff', run: '#bfe8ff', dribble: '#ffd35a', shot: '#ff6a4d', press: '#ff8ab8' },
    zoneGood: '#47e39a', zoneBad: '#ff5a5a', zoneEven: '#ffffff', ink: '#0d1f14', ghost: 'rgba(255,255,255,0.5)',
  },
  night: {
    name: 'Floodlit', surround: '#0d221b', stripeA: '#173a2d', stripeB: '#143428', line: 'rgba(214,240,226,0.62)',
    actions: { pass: '#f2f7f4', run: '#8fd6ff', dribble: '#ffcf4d', shot: '#ff6a4d', press: '#ff7fb0' },
    zoneGood: '#3fe39a', zoneBad: '#ff5c5c', zoneEven: '#d8efe4', ink: '#07120d', ghost: 'rgba(214,240,226,0.42)',
  },
  chalk: {
    name: 'Chalkboard', surround: '#1b2f29', stripeA: '#223a33', stripeB: '#223a33', line: 'rgba(238,236,224,0.8)',
    actions: { pass: '#f4f1e4', run: '#a6dcf5', dribble: '#f5d97a', shot: '#f39a80', press: '#f3a6c6' },
    zoneGood: '#7ee0ad', zoneBad: '#f58b8b', zoneEven: '#eeece0', ink: '#111c18', ghost: 'rgba(238,236,224,0.45)',
  },
  slate: {
    name: 'Analyst', surround: '#151d22', stripeA: '#1c262c', stripeB: '#1a2329', line: 'rgba(150,186,200,0.5)',
    actions: { pass: '#e9f1f4', run: '#7cc8ff', dribble: '#ffc94a', shot: '#ff6b57', press: '#ff7eb6' },
    zoneGood: '#36d68a', zoneBad: '#ff5757', zoneEven: '#9fb4bd', ink: '#0a0f12', ghost: 'rgba(170,200,212,0.42)',
  },
  paper: {
    name: 'Print', surround: '#e7ece5', stripeA: '#f6f8f3', stripeB: '#f6f8f3', line: 'rgba(52,84,66,0.55)',
    actions: { pass: '#1d2b24', run: '#1f6fd1', dribble: '#b8780a', shot: '#d23b1f', press: '#c2367a' },
    zoneGood: '#17a463', zoneBad: '#d63a3a', zoneEven: '#6b7d73', ink: '#ffffff', ghost: 'rgba(40,70,55,0.4)',
  },
};

export const ACTION_LINE = {
  pass: { width: 0.36, dash: null },
  dribble: { width: 0.32, dash: null, wavy: true },
  run: { width: 0.34, dash: '1.3 0.9' },
  shot: { width: 0.72, dash: null },
  press: { width: 0.3, dash: '0.05 0.75' },
};
