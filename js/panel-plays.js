import { html, useState } from './lib.js';
import { useStore, activePlan, activePlay, newPlay, selectPlay, renamePlay, duplicatePlay, deletePlay, setUI, setStep, addLibraryPlay } from './store.js';
import { LIBRARY, LIBRARY_GROUPS } from './library.js';
import { stop } from './player.js';
import { ACTIONS } from './data.js';
import { Icon } from './icons.js';
import { Section, Btn, ConfirmBtn, TextInput, Empty, cx } from './ui.js';

export function PlaysPanel() {
  const plan = useStore(activePlan);
  const play = useStore(activePlay);
  const ui = useStore((s) => s.ui);

  return html`<div class="panel-body">
    <${PlayLibrary} />
    <${Section} title="Plays" aside=${html`<${Btn} size="sm" variant="primary" icon="plus" onClick=${() => newPlay()}>New play<//>`}>
      <button type="button" class=${cx('board-row', !play && 'on')} onClick=${() => { stop(); setUI({ playId: null, step: 0, sel: null }); }}>
        <${Icon} name="layers" size=${18} />
        <span><strong>Board</strong><small>Base shape, no movement</small></span>
      </button>
      ${plan.plays.length ? html`<ul class="play-list">
        ${plan.plays.map((p) => html`<li class=${cx('play-row', play?.id === p.id && 'on')}>
          <button type="button" class="play-hit" onClick=${() => { stop(); selectPlay(p.id); }}>
            <span class="play-steps tnum">${p.steps.length}</span>
            <span class="play-name"><strong>${p.name}</strong><small>${p.steps.length} step${p.steps.length === 1 ? '' : 's'} · ${p.steps.reduce((n, s) => n + s.actions.length, 0)} actions</small></span>
          </button>
        </li>`)}
      </ul>` : html`<${Empty} icon="pen" title="No plays yet">Pick a tool on the left and drag from a player, or start a blank play.<//>`}
    <//>

    ${play ? html`<${Section} title="This play">
      <div class="field">
        <label class="field-label" for="play-name">Name</label>
        <${TextInput} id="play-name" value=${play.name} onCommit=${(v) => renamePlay(play.id, v || 'Untitled play')} />
      </div>
      <ol class="step-outline">
        ${play.steps.map((s, i) => html`<li class=${cx(i === ui.step && 'on')}>
          <button type="button" onClick=${() => { stop(); setStep(i); }}>
            <span class="tnum">${i + 1}</span>
            <span>${s.caption || html`<em class="muted">No caption</em>`}</span>
            <span class="step-icons">${s.actions.slice(0, 6).map((a) => html`<${Icon} name=${a.type} size=${14} />`)}</span>
          </button>
        </li>`)}
      </ol>
      <div class="row gap-s wrap">
        <${Btn} size="sm" icon="copy" onClick=${() => duplicatePlay(play.id)}>Duplicate<//>
        <${ConfirmBtn} label="Delete play" onConfirm=${() => deletePlay(play.id)} />
      </div>
    <//>` : null}

    <${Section} title="Line styles">
      <ul class="legend">
        ${ACTIONS.filter((a) => a.id !== 'select').map((a) => html`<li>
          <span class=${'legend-ic line-' + a.id}><${Icon} name=${a.id} size=${22} /></span>
          <span><strong>${a.name} <kbd>${a.key}</kbd></strong><small>${a.hint}</small></span>
        </li>`)}
      </ul>
      <p class="muted small">Each step's actions happen at the same time. Only the player on the ball can pass, dribble or shoot; a pass into space is collected by whoever runs onto it.</p>
    <//>
  </div>`;
}

// Ready-made patterns that cast your own players and start from your team's shape.
const CENTRAL = new Set(['third-man', 'through-ball', 'one-two']);
function PlayLibrary() {
  const [group, setGroup] = useState('All');
  const [flank, setFlank] = useState('left');
  const list = LIBRARY.filter((p) => group === 'All' || p.group === group);
  return html`<${Section} title=${`Play library (${LIBRARY.length})`}>
    <p class="muted small">Pick a pattern and it's built for your formation: the right players, starting from your team's shape, with the opponent reacting. Edit it like any play.</p>
    <div class="row gap-s wrap">
      <select class="input lib-filter" value=${group} aria-label="Play type" onChange=${(e) => setGroup(e.currentTarget.value)}>
        ${['All', ...LIBRARY_GROUPS].map((g) => html`<option value=${g}>${g}</option>`)}
      </select>
      <div class="seg seg-sm" role="radiogroup" aria-label="Flank">
        ${[['left', 'Left side'], ['right', 'Right side']].map(([v, l]) => html`<button type="button" role="radio" aria-checked=${String(flank === v)} class=${cx(flank === v && 'on')} onClick=${() => setFlank(v)}><span>${l}</span></button>`)}
      </div>
    </div>
    <ul class="lib-list">
      ${list.map((p, i) => html`<li style=${`animation-delay:${i * 30}ms`}>
        <button type="button" class="lib-card" onClick=${() => { stop(); addLibraryPlay(p.id, flank); }}>
          <span class="lib-group">${p.group}</span>
          <strong>${p.name}${CENTRAL.has(p.id) ? '' : html`<em>${flank === 'left' ? ' · left' : ' · right'}</em>`}</strong>
          <small>${p.summary}</small>
          <span class="lib-add"><${Icon} name="plus" size=${14} />Add to plan</span>
        </button>
      </li>`)}
    </ul>
  <//>`;
}
