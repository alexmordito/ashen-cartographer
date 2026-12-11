// shots.js — deterministic screenshot hooks for Ashen Cartographer.
// ?shot=cover   mid-combat, full hand, clear enemy intent
// ?shot=map     the branching room map
// ?shot=reward  the pick-1-of-3 reward screen
// ?shot=victory the victory screen
// Add &seed=N to replay the exact same state. Every setup is deterministic.

import { newRun, addRelic } from './state.js';
import { startCombat, playCard, drawCards } from './combat.js';
import { pickRewardCards } from './cards.js';
import { floorEnemyPool } from './enemies.js';

function seedFrom(params) {
  const s = Number(params.get('seed'));
  return Number.isFinite(s) && s > 0 ? Math.floor(s) : 1;
}

export function setupShot(shot, params) {
  const seed = seedFrom(params);
  const state = newRun(seed);

  if (shot === 'map') {
    state.screen = 'map';
    state.floor = 1;
    state.hp = 58;
    state.gold = 46;
    state.relics = ['brass-compass'];
    return state;
  }

  if (shot === 'reward') {
    state.screen = 'reward';
    state.hp = 47;
    state.gold = 62;
    state.relics = ['brass-compass', 'salt-charm'];
    state.reward = {
      from: 'Salt Golem',
      cards: pickRewardCards(state.rng, 3, []),
      relic: null,
    };
    return state;
  }

  if (shot === 'victory') {
    state.screen = 'victory';
    state.floor = 3;
    state.hp = 31;
    state.gold = 128;
    state.kills = 14;
    state.turnsPlayed = 61;
    state.deck = state.deck.concat(['storm-chart', 'ink-barrage', 'lantern-light', 'salt-ward']);
    state.upgraded['storm-chart'] = true;
    state.relics = ['brass-compass', 'salt-charm', 'inkwell'];
    state.result = { victory: true, floor: 3, kills: 14 };
    return state;
  }

  // Default: cover — a mid-combat scene on floor 2 against a Chart-Eater.
  state.floor = 2;
  state.hp = 52;
  state.gold = 54;
  state.relics = ['brass-compass'];
  state.deck = state.deck.concat(['ink-barrage', 'salt-ward', 'lantern-light', 'brine-lash']);
  const pool = floorEnemyPool(2);
  const enemyId = pool[Math.floor(state.rng() * pool.length)];
  startCombat(state, enemyId, { nodeType: 'combat' });
  // Play one cheap attack so the scene reads as mid-fight, then draw back
  // up to a full five-card hand for the cover shot.
  const c = state.combat;
  const slash = c.hand.findIndex((id) => id === 'ink-slash');
  if (slash >= 0 && c.ink >= 1) playCard(state, slash);
  c.floaters = [];
  drawCards(state, 1);
  return state;
}
