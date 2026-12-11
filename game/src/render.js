// render.js — draws every screen of Ashen Cartographer into the DOM.
// Screens: title, map, combat, reward, rest, event, treasure, victory,
// defeat. All art is inline SVG sigils and CSS; no images, no network.

import { cardById, cardSummary } from './cards.js';
import { availableNodes, nodeLabel } from './mapgen.js';
import { currentIntent } from './combat.js';
import { intentFor } from './enemies.js';
import { relicById } from './state.js';

// One geometric sigil per enemy, drawn as inline SVG.
export function sigilSVG(sigil, size) {
  const s = size || 150;
  const inner = {
    eel: '<path d="M20 110 Q50 40 80 95 T140 70" stroke="#7fd4c1" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="138" cy="66" r="7" fill="#ffe9a8"/><circle cx="140" cy="64" r="2.5" fill="#0b1c2c"/>',
    wisp: '<circle cx="80" cy="80" r="34" fill="#b9a7ff" opacity="0.85"/><circle cx="80" cy="80" r="18" fill="#efe8ff"/><circle cx="70" cy="74" r="4" fill="#0b1c2c"/><circle cx="90" cy="74" r="4" fill="#0b1c2c"/>',
    hound: '<path d="M30 120 L55 45 L80 90 L105 45 L130 120 Z" fill="#8fb7d9"/><circle cx="62" cy="80" r="4" fill="#0b1c2c"/><circle cx="98" cy="80" r="4" fill="#0b1c2c"/>',
    imp: '<path d="M80 25 L125 80 L80 135 L35 80 Z" fill="#e07856"/><circle cx="68" cy="72" r="5" fill="#fff3d6"/><circle cx="92" cy="72" r="5" fill="#fff3d6"/><path d="M66 100 Q80 110 94 100" stroke="#fff3d6" stroke-width="4" fill="none"/>',
    eater: '<circle cx="80" cy="80" r="48" fill="#d9c27a"/><path d="M45 80 L115 80 M55 60 L105 60 M55 100 L105 100" stroke="#0b1c2c" stroke-width="6"/><circle cx="80" cy="80" r="10" fill="#0b1c2c"/>',
    golem: '<rect x="40" y="35" width="80" height="90" rx="8" fill="#9aa7b5"/><rect x="55" y="55" width="14" height="14" fill="#0b1c2c"/><rect x="91" y="55" width="14" height="14" fill="#0b1c2c"/><rect x="60" y="95" width="40" height="6" fill="#0b1c2c"/>',
    sailor: '<circle cx="80" cy="62" r="26" fill="#7fd4c1"/><path d="M80 88 L80 128 M55 105 Q80 135 105 105" stroke="#7fd4c1" stroke-width="8" fill="none" stroke-linecap="round"/><circle cx="71" cy="58" r="3.5" fill="#0b1c2c"/><circle cx="89" cy="58" r="3.5" fill="#0b1c2c"/>',
    king: '<path d="M35 120 L35 60 L60 90 L80 40 L100 90 L125 60 L125 120 Z" fill="#e8c15a"/><circle cx="80" cy="32" r="8" fill="#ffe9a8"/><circle cx="62" cy="98" r="4" fill="#0b1c2c"/><circle cx="98" cy="98" r="4" fill="#0b1c2c"/>',
  }[sigil] || '<circle cx="80" cy="80" r="45" fill="#888"/>';
  return `<svg viewBox="0 0 160 160" width="${s}" height="${s}" aria-hidden="true">${inner}</svg>`;
}

function hpBar(hp, max, cls) {
  const pct = Math.max(0, Math.min(100, Math.round((hp / max) * 100)));
  return `<div class="hpbar ${cls || ''}"><div class="hpfill" style="width:${pct}%"></div><span class="hptext">${hp} / ${max}</span></div>`;
}

function topBar(state) {
  const relics = state.relics.map((id) => {
    const r = relicById(id);
    return `<span class="relic" title="${r.text}">${r.name}</span>`;
  }).join('');
  return `<header class="topbar">
    <div class="tb-left"><span class="game-title">ASHEN CARTOGRAPHER</span><span class="floor-tag">Floor ${state.floor} / 3</span></div>
    <div class="tb-mid">${hpBar(state.hp, state.maxHp, 'player')}<span class="gold">◈ ${state.gold} gold</span></div>
    <div class="tb-right"><span class="deckcount" data-action="deck">Deck: ${state.deck.length} cards [D]</span>${relics}</div>
  </header>`;
}

function cardHTML(state, id, idx, playable) {
  const card = cardById(id);
  const up = !!state.upgraded[id];
  const inCombat = !!state.combat && state.screen === 'combat';
  const afford = !inCombat || !state.combat || card.cost <= state.combat.ink;
  return `<button class="card ${card.type.toLowerCase()}${up ? ' upgraded' : ''}${playable && afford ? ' playable' : ''}${playable && !afford ? ' too-costly' : ''}"
    data-action="play-card" data-idx="${idx}" ${playable ? '' : 'disabled'}>
    <span class="cost">${card.cost}</span>
    <span class="card-name">${card.name}${up ? ' +' : ''}</span>
    <span class="card-type">${card.type}</span>
    <span class="card-text">${card.text}</span>
  </button>`;
}

function renderTitle(state) {
  return `<div class="screen title-screen">
    <div class="title-block">
      <div class="title-kicker">A ROGUELIKE DECKBUILDER</div>
      <h1>ASHEN<br>CARTOGRAPHER</h1>
      <p class="title-sub">Chart the ink-drowned isles. Three floors of fog, beasts and
      half-erased roads — and at the end of the chart, the Uncharted King.</p>
      <button class="big-btn" data-action="start-run">Begin the Expedition</button>
      <p class="title-help">Click a card to play it · 1–7 play cards · E end turn · D view deck · R restart</p>
      <p class="title-rules">70 HP · 3 Ink each turn · Draw 5 · Beat the boss on Floor 3 to finish the chart.</p>
    </div>
  </div>`;
}

function renderMap(state) {
  const avail = availableNodes(state.map, state.currentNodeId);
  const availIds = new Set(avail.map((n) => n.id));
  const edges = [];
  for (const n of state.map.nodes) {
    for (const t of n.next) {
      const m = state.map.nodes.find((x) => x.id === t);
      if (m) edges.push(`<line x1="${n.x}" y1="${n.y}" x2="${m.x}" y2="${m.y}" class="map-edge${n.done ? ' done' : ''}"/>`);
    }
  }
  const nodes = state.map.nodes.map((n) => {
    const isCurrent = state.currentNodeId === n.id;
    const cls = n.done ? 'done' : availIds.has(n.id) ? 'avail' : 'locked';
    const icon = { combat: '⚔', elite: '◆', rest: '✚', treasure: '◈', event: '?', boss: '♛' }[n.type];
    return `<button class="map-node ${cls} type-${n.type}${isCurrent ? ' current' : ''}" style="left:${n.x}%;top:${n.y}%"
      data-action="enter-node" data-node="${n.id}" ${availIds.has(n.id) ? '' : 'disabled'}>
      <span class="node-icon">${icon}</span><span class="node-label">${isCurrent ? 'YOU ARE HERE' : nodeLabel(n.type)}</span></button>`;
  }).join('');
  return `<div class="screen map-screen">
    ${topBar(state)}
    <div class="map-head"><h2>THE CHART — FLOOR ${state.floor}</h2>
    <p>Choose your next room. The road ahead splits; every choice is inked in.</p></div>
    <div class="map-wrap"><svg class="map-svg" viewBox="0 0 100 100" preserveAspectRatio="none">${edges.join('')}</svg>${nodes}</div>
    <div class="map-legend"><span>⚔ Battle</span><span>◆ Elite</span><span>✚ Rest Site</span><span>◈ Treasure</span><span>? Strange Event</span><span>♛ Boss</span></div>
  </div>`;
}

function renderCombat(state) {
  const c = state.combat;
  const intent = currentIntent(state);
  const next = intentFor(c.enemy, c.turn);
  const enemyPct = Math.max(0, Math.round((c.enemyHp / c.enemyMaxHp) * 100));
  const floaters = c.floaters.map((f) =>
    `<span class="floater ${f.kind} ${f.target === 'enemy' ? 'on-enemy' : 'on-player'}">${f.text}</span>`).join('');
  const hand = c.hand.map((id, i) => cardHTML(state, id, i, true)).join('');
  const debuffs = [];
  if (c.enemyWeak) debuffs.push(`Weak ${c.enemyWeak}`);
  if (c.enemyVuln) debuffs.push(`Vulnerable ${c.enemyVuln}`);
  if (c.enemyBuff) debuffs.push(`Strength +${c.enemyBuff}`);
  return `<div class="screen combat-screen">
    ${topBar(state)}
    <div class="combat-top">
      <div class="turn-tag">Turn ${c.turn}${c.isBoss ? ' — FINAL BOSS' : c.isElite ? ' — ELITE' : ''}</div>
      <div class="intent-badge" title="What the enemy will do next"><span class="intent-label">INTENT</span><span class="intent-text">${intent.label}</span><span class="intent-next">Next: ${next.label}</span></div>
    </div>
    <div class="enemy-zone">
      <div class="enemy-card">
        <div class="enemy-sigil">${sigilSVG(c.enemy.sigil, 170)}</div>
        <div class="enemy-name">${c.enemy.name}</div>
        ${hpBar(c.enemyHp, c.enemyMaxHp, 'enemy')}
        <div class="enemy-block">${c.enemyBlock > 0 ? `🛡 ${c.enemyBlock} Block` : ''} ${debuffs.join(' · ')}</div>
      </div>
      ${floaters}
    </div>
    <div class="player-zone">
      <div class="player-info">
        <span class="block-chip">🛡 Block ${c.playerBlock}</span>
        <span class="weak-chip">${c.playerWeak ? `Weak ${c.playerWeak}` : ''}${c.playerVuln ? ` Vulnerable ${c.playerVuln}` : ''}</span>
      </div>
      <div class="piles">
        <span class="pile" data-action="deck">Draw ${c.drawPile.length}</span>
        <span class="pile">Discard ${c.discardPile.length}</span>
        <span class="pile">Exhaust ${c.exhaustPile.length}</span>
      </div>
    </div>
    <div class="hand-row">${hand}</div>
    <div class="combat-controls">
      <div class="ink-orb" title="Ink — energy for cards"><span class="ink-num">${c.ink}</span><span class="ink-label">INK</span></div>
      <button class="end-btn" data-action="end-turn">End Turn [E]</button>
      <div class="combat-log">${state.log.map((l) => `<div>${l}</div>`).join('')}</div>
    </div>
  </div>`;
}

function renderReward(state) {
  const r = state.reward;
  const cards = r.cards.map((card, i) =>
    `<button class="card reward-card ${card.type.toLowerCase()}" data-action="pick-reward" data-idx="${i}">
      <span class="cost">${card.cost}</span><span class="card-name">${card.name}</span>
      <span class="card-type">${card.type}</span><span class="card-text">${card.text}</span></button>`).join('');
  const relicChoice = r.relic ? `<div class="relic-pick">
    <h3>A relic surfaces from the fog</h3>
    <button class="relic-btn" data-action="pick-relic">${relicById(r.relic).name} — ${relicById(r.relic).text}</button>
    <button class="relic-btn ghost" data-action="skip-relic">Leave it</button></div>` : '';
  return `<div class="screen reward-screen">
    ${topBar(state)}
    <div class="reward-block"><h2>SPOILS OF THE ROAD</h2>
    <p>The ${r.from} is charted. Choose one card for your deck — or take none.</p>
    <div class="reward-cards">${cards}</div>
    <button class="ghost-btn" data-action="skip-reward">Skip — take no card</button>
    ${relicChoice}</div>
  </div>`;
}

function renderRest(state) {
  return `<div class="screen rest-screen">
    ${topBar(state)}
    <div class="panel"><h2>REST SITE</h2><p>A lantern burns in the fog. Catch your breath, cartographer.</p>
    <button class="big-btn" data-action="rest-heal">Rest — heal ${Math.round(state.maxHp * 0.3)} HP</button>
    <button class="big-btn" data-action="rest-upgrade">Sharpen a card — upgrade a random card</button>
    <p class="hint">Choose one, then the road continues.</p></div>
  </div>`;
}

function renderEvent(state) {
  const ev = state.event;
  return `<div class="screen event-screen">
    ${topBar(state)}
    <div class="panel"><h2>${ev.title}</h2><p>${ev.text}</p>
    ${ev.options.map((o, i) => `<button class="big-btn" data-action="event-choice" data-idx="${i}">${o.label}</button>`).join('')}
    </div>
  </div>`;
}

function renderTreasure(state) {
  return `<div class="screen treasure-screen">
    ${topBar(state)}
    <div class="panel"><h2>TREASURE CACHE</h2><p>Buried under a cairn of salt: <b>+40 gold</b> and a relic.</p>
    ${state.reward && state.reward.relic ? `<button class="relic-btn" data-action="pick-relic">${relicById(state.reward.relic).name} — ${relicById(state.reward.relic).text}</button>` : ''}
    <button class="big-btn" data-action="treasure-done">Take it and move on</button></div>
  </div>`;
}

function renderEnd(state) {
  const win = state.screen === 'victory';
  const r = state.result || {};
  return `<div class="screen end-screen ${win ? 'win' : 'lose'}">
    <div class="end-block">
      <div class="end-kicker">${win ? 'THE CHART IS COMPLETE' : 'THE INK CLOSES OVER'}</div>
      <h1>${win ? 'VICTORY' : 'DEFEAT'}</h1>
      <p class="end-sub">${win
        ? 'The Uncharted King is erased from the map. Every isle is charted, every road inked in gold.'
        : 'The cartographer falls on Floor ' + state.floor + '. The fog keeps its secrets — for now.'}</p>
      <div class="end-stats">
        <span>Floors charted: ${r.floor || state.floor}</span>
        <span>Enemies erased: ${state.kills}</span>
        <span>Turns played: ${state.turnsPlayed}</span>
        <span>Gold: ${state.gold}</span>
        <span>Deck: ${state.deck.length} cards</span>
      </div>
      <button class="big-btn" data-action="restart">Chart Again [R]</button>
      <button class="ghost-btn" data-action="to-title">Back to Title</button>
    </div>
  </div>`;
}

function renderDeckOverlay(state) {
  const counts = {};
  for (const id of state.deck) counts[id] = (counts[id] || 0) + 1;
  const rows = Object.keys(counts).sort().map((id) => {
    const card = cardById(id);
    return `<div class="deck-row"><span class="deck-count">x${counts[id]}</span><span class="deck-name">${cardSummary(card, !!state.upgraded[id])}</span><span class="deck-cost">${card.cost} ink · ${card.type}</span></div>`;
  }).join('');
  return `<div class="overlay" data-action="close-overlay">
    <div class="overlay-panel" onclick="event.stopPropagation()">
      <h2>YOUR DECK — ${state.deck.length} cards</h2>${rows}
      <button class="ghost-btn" data-action="close-overlay">Close [Esc]</button>
    </div></div>`;
}

export function renderAll(state, root) {
  let html = '';
  if (state.screen === 'title') html = renderTitle(state);
  else if (state.screen === 'map') html = renderMap(state);
  else if (state.screen === 'combat') html = renderCombat(state);
  else if (state.screen === 'reward') html = renderReward(state);
  else if (state.screen === 'rest') html = renderRest(state);
  else if (state.screen === 'event') html = renderEvent(state);
  else if (state.screen === 'treasure') html = renderTreasure(state);
  else if (state.screen === 'victory' || state.screen === 'defeat') html = renderEnd(state);
  if (state.showDeck) html += renderDeckOverlay(state);
  root.innerHTML = html;
}
