# Soccer Tactics Board

A tactics board for soccer coaches. Set up formations, draw plays and set pieces, play them back with a broadcast-style camera, and plan for each opponent.

**Open it:** https://leor7777.github.io/soccer-tactics-board/

It runs in any modern browser on a laptop, tablet or phone. There's nothing to install and no account to make.

## For coaches

- **Teams.** Coach more than one side? Use the team switcher at the top left. Each team keeps its own squad, game plans, opponents, set pieces and saved shapes.
- **Ratings.** Each player has 30 stats in 8 groups (Pace, Shooting, Passing, Dribbling, Defending, Physical, Mental, Goalkeeping), rated 1–100 and color-coded from red to green. Drag a bar, use the arrow keys (Shift for steps of 10) or type a number; the radar and group ratings update as you go. Role fit weighs every stat by how much it matters in that role: the big weights follow the EA Sports FC position-rating formulas, and every other outfield stat gets a small share. The sim uses the stat that decides each action (finishing or long shots for shots, heading for headers, crossing for crosses, tackling and aggression for tackles and fouls, shot stopping for saves). Each player gets an **Overall**: the plain weighted average of their stats in the role that suits them best at their primary position (the first position listed); pick a different primary position or role on their profile. Role fit (used for lineups, system fit and the optimizer) uses the same FIFA-style formula: the role's weighted average, minus 5 for an unfamiliar role and 40 for a keeper outfield or an outfielder in goal, plus 1 for a player on their stronger foot's side. Nothing is stretched, so a player whose stats are in the 80s fits in the 80s. Opponent strengths are rated 1–100 too. Older saves convert automatically.
- **Shapes.** 33 formations (4-3-3, 4-3-2-1, 3-4-2-1, diamonds, back fives, the WM and more) plus 62 famous sides, from Guardiola's City and Klopp's Liverpool to Sacchi's Milan and Hungary 1953. The board tells you which famous side your shape resembles ("Shades of…").
- **Plays.** Pick a tool on the left (pass, dribble, run, shot, press) and drag from a player. Passes can go along the ground, driven or lofted, and curve either way. Actions in the same step happen together; add steps below the pitch. Steps are only for building: in Flow playback (the default) the whole play runs as one continuous movement, with players carrying their speed from one step into the next. Coach playback goes step by step with the arrows.
- **Play library.** Twenty ready-made patterns (overlaps, underlaps, wall passes, third-man runs, false-nine drops, lay-offs, switches and overload-to-isolate, through balls, one-twos, cut-backs, back-post crosses, counters, diagonals over the top, playing out against a press, inverted-fullback build-up) built for your formation, down either side.
- **Sim.** Press **Sim** (or **I**) and the game plays on by itself from where you are (the live shape, the current step of a play, or the board) for 2 minutes, or 30 seconds or 5 minutes, with a live score and match clock. Players pass, cross, dribble, run in behind and shoot using their ratings and the scouted opponent's; the other side cuts passes out, tackles and fouls. Shots are scored, saved, parried, blocked or missed, so there are kick-offs, goal kicks, throw-ins, corners, free kicks and the odd penalty. Each team plays to its tactics with a random lean (tempo, directness, dribbling, shooting), so every run is different. **Run it again** for a new game from the same start; every sim is saved as a normal play you can edit.
- **Live shape.** Press **B**, then tap players to pass it around: both formations shift as the ball moves, following your team tactics and each player's duty.
- **Tactics and instructions.** Team settings for width, pushing up, build-up, block, pressing, transitions, goal kicks and game state (level, protecting a lead, chasing). Each player gets a duty (overlap, invert, cut inside, run in behind, drop to link…), freedom, a defensive job, situation notes and a "where they play" map.
- **Automatic defense.** The team without the ball shifts, presses and tracks runners every step, with realistic mistakes, so there's still space to attack. Each team's block and pressing come from its tactics; defense quality is under View.
- **Set pieces.** Corners, free kicks from any spot, long throws, penalties, kick-offs and goal kicks, saved once and ready in every game plan.
- **Present.** Full-screen playback with captions, sound and a camera that follows the ball, for showing the team.
- **Plan for the opponent.** Rate your players and the opponent, then **Optimize formation** ranks every shape with a suggested lineup.

### Where your work is saved

Everything saves automatically in the browser you're using. It doesn't sync between devices or coaches. To move or share work:

- **A game plan:** Plans menu (top bar) → *Game plan file*, then *Import plan* on the other device.
- **A whole team:** team switcher → edit a team → *Back up team*, then *Import team* on the other device.
- **A picture:** Plans menu → *Board image* or *Storyboard*.

Clearing your browser's site data erases your plans, so keep a backup of anything important.

## For developers

No build step and no dependencies to install: plain ES modules with [Preact](https://preactjs.com/) + [htm](https://github.com/developit/htm) loaded from a CDN.

```bash
python3 tools/serve.py          # dev server on http://localhost:5173
python3 tools/serve.py --build  # static site in dist/
npm test                        # unit tests (Node 18+)
```

On a Mac without Node, the tests also run on the built-in JavaScript engine:

```bash
/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tests/run.js
```

Every push to `main` runs the tests and deploys to GitHub Pages (`.github/workflows/pages.yml`).

| File | What it does |
| --- | --- |
| `index.html` | Styles and page shell (the document skeleton is added by `tools/serve.py`) |
| `js/geometry.js` | Pitch dimensions, zones, curved paths, view orientation |
| `js/playback.js` | Play timeline: possession, pass timing and height, frame interpolation, sound events |
| `js/defense.js` | Automatic defensive reactions and the space map |
| `js/shape.js` | Team tactics, player duties, shape that responds to the ball, "where they play" zones |
| `js/library.js` | Play library: patterns cast from your players and formation |
| `js/sim.js` | Match simulator: decisions (pass, through ball, cross, dribble, shot), interceptions, tackles, fouls, xG, restarts |
| `js/analysis.js` | Zone counts, matchup report, role fit, formation ranking and optimizer, "shades of" |
| `js/setpieces.js` | Set-piece templates, free kicks from any spot, long throws |
| `js/data.js`, `js/systems.js` | Formations, roles, attributes, tags, pitch themes, famous sides |
| `js/store.js` | State, teams, undo/redo, autosave, all editing actions |
| `js/pitch.js` | The SVG board, camera, effects and every pointer interaction |
| `js/audio.js` | Synthesized sound effects |
| `js/panel-*.js` | Side panels and the Teams manager |
