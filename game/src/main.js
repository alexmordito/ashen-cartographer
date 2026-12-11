// main.js — the state machine of Ashen Cartographer: screens, input and
// the road between rooms. Wires clicks and keys to state.js / combat.js
// and re-renders after every action. Also hosts ?autoplay=1, which plays
// random legal moves until the run ends, for automated play-testing.

import { newRun, addRelic, healPlayer, advanceFloor, logLine, RELICS } from './state.js';
import { startCombat, playCard, endTurn, currentIntent } from './combat.js';
import { floorEnemyPool, floorElitePool, enemyById, BOSS_ID } from './enemies.js';
import { pickRewardCards, cardById } from './cards.js';
import { nodeById } from './mapgen.js';
import { renderAll } from './render.js';
import { setupShot } from './shots.js';
import * as sfx from './audio.js';

const root = document.getElementById('app');
const params = new URLSearchParams(window.location.search);
let state = null;

function render() {
  renderAll(state, root);
}

function startNewRun(seed) {
  state = newRun(seed || 1);
  state.screen = 'title';
  render();
}

function pick(arr) {
  return arr[Math.floor(state.rng() * arr.length)];
}

function enterNode(nodeId) {
  const node = nodeById(state.map, nodeId);
  if (!node) return;
  node.done = true;
  state.currentNodeId = node.id;
  sfx.playClickSound();
  if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
    let enemyId;
    if (node.type === 'boss') enemyId = BOSS_ID;
    else if (node.type === 'elite') enemyId = pick(floorElitePool(state.floor));
    else enemyId = pick(floorEnemyPool(state.floor));
    startCombat(state, enemyId, { elite: node.type === 'elite', boss: node.type === 'boss', nodeType: node.type });
  } else if (node.type === 'rest') {
    state.screen = 'rest';
  } else if (node.type === 'treasure') {
    state.gold += 40;
    const relicPool = RELICS.filter((r) => !state.relics.includes(r.id));
    state.reward = { from: 'treasure', cards: [], relic: relicPool.length ? pick(relicPool).id : null };
    state.screen = 'treasure';
  } else if (node.type === 'event') {
    state.event = pick(EVENTS);
    state.screen = 'event';
  }
  render();
}

const EVENTS = [
  {
    title: 'The Drowned Shrine',
    text: 'A shrine rises from the shallows, its offering bowl full of black ink. Something below the water is listening.',
    options: [
      { label: 'Drink from the bowl — heal 12 HP, lose 10 gold', apply(s) { healPlayer(s, 12); s.gold = Math.max(0, s.gold - 10); } },
      { label: 'Leave an offering — lose 15 gold, gain a relic', apply(s) { s.gold = Math.max(0, s.gold - 15); offerRelic(s); } },
    ],
  },
  {
    title: 'A Stranded Cartographer',
    text: 'Another map-maker, half-mad, offers you a page torn from her own atlas — for a price.',
    options: [
      { label: 'Buy the page — 20 gold, add a random card', apply(s) { s.gold = Math.max(0, s.gold - 20); s.deck.push(pickRewardCards(s.rng, 1, s.deck)[0].id); } },
      { label: 'Walk on — she curses your charts', apply(s) { s.hp = Math.max(1, s.hp - 5); } },
    ],
  },
  {
    title: 'The Fog Thickens',
    text: 'The fog rolls in so thick the compass spins. You can push through it, or wait it out by the fire.',
    options: [
      { label: 'Push through the fog — take 6 damage, gain 25 gold', apply(s) { s.hp = Math.max(1, s.hp - 6); s.gold += 25; } },
      { label: 'Wait by the fire — heal 8 HP', apply(s) { healPlayer(s, 8); } },
    ],
  },
];

function offerRelic(s) {
  const pool = RELICS.filter((r) => !s.relics.includes(r.id));
  if (pool.length) addRelic(s, pick(pool).id);
}

function afterCombatWin() {
  const c = state.combat;
  const isBoss = c.isBoss;
  if (isBoss) {
    state.screen = 'victory';
    state.result = { victory: true, floor: 3, kills: state.kills };
    sfx.playWinSound();
    render();
    return;
  }
  // Reward: pick 1 of 3 cards, plus a relic on elite wins.
  let relic = null;
  if (c.isElite) {
    const pool = RELICS.filter((r) => !state.relics.includes(r.id));
    if (pool.length) relic = pick(pool).id;
  }
  state.reward = {
    from: c.enemy.name,
    cards: pickRewardCards(state.rng, 3, state.deck),
    relic,
  };
  state.combat = null;
  state.screen = 'reward';
  render();
}

function continueFromReward() {
  state.reward = null;
  afterRoom();
}

// After a non-combat room (or a reward), either move to the next floor
// when the last column is cleared, or back to the map.
function afterRoom() {
  const node = nodeById(state.map, state.currentNodeId);
  const lastCol = Math.max(...state.map.nodes.map((n) => n.col));
  if (node && node.col === lastCol && state.floor < 3) advanceFloor(state);
  else state.screen = 'map';
  render();
}

function handleAction(action, el) {
  const idx = Number(el.dataset.idx);
  if (action === 'start-run') {
    state.screen = 'map';
    sfx.playClickSound();
  } else if (action === 'enter-node') {
    enterNode(el.dataset.node);
    return;
  } else if (action === 'play-card') {
    const before = state.combat ? state.combat.enemyHp : 0;
    const msg = playCard(state, idx);
    if (msg === 'win') { sfx.playWinSound(); afterCombatWin(); return; }
    if (msg && msg !== 'Not enough Ink.') sfx.playCardSound();
    if (state.combat && state.combat.enemyHp < before) sfx.playHitSound();
    if (state.screen === 'defeat') { sfx.playLoseSound(); }
  } else if (action === 'end-turn') {
    endTurn(state);
    sfx.playTurnSound();
    if (state.screen === 'defeat') sfx.playLoseSound();
  } else if (action === 'deck') {
    state.showDeck = true;
  } else if (action === 'close-overlay') {
    state.showDeck = false;
  } else if (action === 'pick-reward') {
    const card = state.reward.cards[idx];
    if (card) {
      state.deck.push(card.id);
      logLine(state, `Added ${card.name} to the deck.`);
    }
    continueFromReward();
    return;
  } else if (action === 'skip-reward') {
    continueFromReward();
    return;
  } else if (action === 'pick-relic') {
    if (state.reward && state.reward.relic) {
      addRelic(state, state.reward.relic);
      logLine(state, `Relic gained: ${state.reward.relic}.`);
      state.reward.relic = null;
    }
    render();
    return;
  } else if (action === 'skip-relic') {
    if (state.reward) state.reward.relic = null;
    render();
    return;
  } else if (action === 'rest-heal') {
    healPlayer(state, Math.round(state.maxHp * 0.3));
    afterRoom();
    return;
  } else if (action === 'rest-upgrade') {
    const id = pick(state.deck);
    state.upgraded[id] = true;
    logLine(state, `Upgraded ${cardById(id).name}.`);
    afterRoom();
    return;
  } else if (action === 'event-choice') {
    const opt = state.event.options[idx];
    if (opt) {
      opt.apply(state);
      logLine(state, `Event: ${opt.label}`);
    }
    state.event = null;
    afterRoom();
    return;
  } else if (action === 'treasure-done') {
    afterRoom();
    return;
  } else if (action === 'restart') {
    startNewRun(state.seed + 1);
    return;
  } else if (action === 'to-title') {
    state.screen = 'title';
  }
  render();
}

root.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  if (el.disabled) return;
  handleAction(el.dataset.action, el);
});

document.addEventListener('keydown', (e) => {
  if (!state) return;
  if (e.key === 'Escape') {
    state.showDeck = false;
    render();
    return;
  }
  if (state.showDeck) return;
  if (state.screen === 'combat' && state.combat && !state.combat.over) {
    if (e.key >= '1' && e.key <= '7') {
      handleAction('play-card', { dataset: { idx: String(Number(e.key) - 1) } });
    } else if (e.key === 'e' || e.key === 'E') {
      handleAction('end-turn', { dataset: {} });
    }
  }
  if (e.key === 'd' || e.key === 'D') {
    state.showDeck = !state.showDeck;
    render();
  }
  if ((e.key === 'r' || e.key === 'R') && (state.screen === 'victory' || state.screen === 'defeat')) {
    startNewRun(state.seed + 1);
  }
});

// Autoplay: play random legal moves until the run ends. Used by the
// play-test harness (?autoplay=1); reports the result on the page title.
function autoplayStep() {
  if (!state) return;
  if (state.screen === 'title') { state.screen = 'map'; render(); }
  else if (state.screen === 'map') {
    const options = state.currentNodeId
      ? nodeById(state.map, state.currentNodeId).next.map((id) => nodeById(state.map, id))
      : state.map.nodes.filter((n) => n.col === 0);
    // Test player: avoid elites while hurt, prefer rest when low on HP.
    let pool = options.filter(Boolean);
    if (state.hp < state.maxHp * 0.5) {
      const safe = pool.filter((n) => n.type !== 'elite' && n.type !== 'boss');
      if (safe.length) pool = safe;
    }
    if (state.hp < state.maxHp * 0.6) {
      const rest = pool.filter((n) => n.type === 'rest');
      if (rest.length && state.rng() < 0.7) pool = rest;
    }
    const node = pool[Math.floor(state.rng() * pool.length)] || options[0];
    if (node) enterNode(node.id);
  } else if (state.screen === 'combat' && state.combat) {
    const c = state.combat;
    if (c.over === 'win') {
      afterCombatWin();
    } else if (!c.over) {
      // Greedy test player: attacks first (biggest first), then block
      // when the enemy is about to hit, then draw/utility, then end turn.
      const intent = currentIntent(state);
      const hand = c.hand.map((id, i) => ({ card: cardById(id), i }))
        .filter((x) => x.card && x.card.cost <= c.ink);
      const attacks = hand.filter((x) => x.card.dmg).sort((a, b) => b.card.dmg - a.card.dmg);
      const blocks = hand.filter((x) => x.card.block).sort((a, b) => b.card.block - a.card.block);
      const rest = hand.filter((x) => !x.card.dmg && !x.card.block);
      let choice = null;
      if (attacks.length) choice = attacks[0];
      else if (blocks.length && intent.kind !== 'block' && intent.kind !== 'buff' && intent.kind !== 'debuff') choice = blocks[0];
      else if (rest.length) choice = rest[0];
      else if (blocks.length) choice = blocks[0];
      if (choice) {
        const msg = playCard(state, choice.i);
        if (msg === 'win') afterCombatWin();
      } else {
        endTurn(state);
      }
      render();
    }
  } else if (state.screen === 'reward') {
    const r = state.reward;
    if (r && r.relic && state.rng() < 0.7) addRelic(state, r.relic);
    if (r && r.cards.length) state.deck.push(r.cards[Math.floor(state.rng() * r.cards.length)].id);
    continueFromReward();
  } else if (state.screen === 'rest') {
    if (state.rng() < 0.5) healPlayer(state, Math.round(state.maxHp * 0.3));
    else { const id = pick(state.deck); state.upgraded[id] = true; }
    afterRoom();
  } else if (state.screen === 'event') {
    const opt = state.event.options[Math.floor(state.rng() * state.event.options.length)];
    opt.apply(state);
    state.event = null;
    afterRoom();
  } else if (state.screen === 'treasure') {
    if (state.reward && state.reward.relic) addRelic(state, state.reward.relic);
    afterRoom();
  }
  if (state.screen === 'victory' || state.screen === 'defeat') {
    const result = state.screen.toUpperCase();
    document.title = `AUTOPLAY ${result} floor=${state.floor} kills=${state.kills} turns=${state.turnsPlayed} hp=${state.hp}`;
    console.log(`AUTOPLAY_RESULT ${result} floor=${state.floor} kills=${state.kills} turns=${state.turnsPlayed} hp=${state.hp} gold=${state.gold}`);
    window.__autoplayDone = true;
    return;
  }
  setTimeout(autoplayStep, 5);
}

function init() {
  const shot = params.get('shot');
  if (shot) {
    state = setupShot(shot, params);
    document.title = `Ashen Cartographer — ${shot}`;
  } else {
    const seed = Number(params.get('seed'));
    startNewRun(Number.isFinite(seed) && seed > 0 ? Math.floor(seed) : 1);
  }
  render();
  if (params.get('autoplay') === '1') {
    setTimeout(autoplayStep, 50);
  }
}

init();
