// state.js — the run state: everything a run remembers, in one object.
// The game keeps no save file; a run lives in memory from title to victory
// or defeat. A seeded RNG (mulberry32) makes maps, draws and rewards
// repeatable from a seed, which the ?shot= hooks rely on.

import { starterDeck } from './cards.js';
import { generateFloor } from './mapgen.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const RELICS = [
  { id: 'brass-compass', name: 'Brass Compass', text: '+1 Ink on the first turn of each combat.' },
  { id: 'salt-charm', name: 'Salt Charm', text: 'Heal 4 HP after each combat.' },
  { id: 'inkwell', name: 'Inkwell', text: 'Start each combat with 3 Block.' },
  { id: 'torn-atlas', name: 'Torn Atlas', text: '+5 Max HP (applied at once).' },
  { id: 'fog-lantern', name: 'Fog Lantern', text: 'Start each combat with 1 extra card drawn.' },
];

export function relicById(id) {
  return RELICS.find((r) => r.id === id) || null;
}

export function newRun(seed) {
  const safeSeed = Number.isFinite(seed) && seed > 0 ? Math.floor(seed) : 1;
  const rng = mulberry32(safeSeed);
  return {
    version: 1,
    seed: safeSeed,
    rng,
    screen: 'title',
    floor: 1,
    map: generateFloor(1, rng),
    currentNodeId: null,
    hp: 70,
    maxHp: 70,
    gold: 30,
    deck: starterDeck(),
    upgraded: {},
    relics: [],
    kills: 0,
    combatsWon: 0,
    turnsPlayed: 0,
    combat: null,
    reward: null,
    event: null,
    restChoice: null,
    message: '',
    log: [],
    result: null,
  };
}

export function hasRelic(state, id) {
  return state.relics.includes(id);
}

export function addRelic(state, id) {
  if (state.relics.includes(id)) return;
  state.relics.push(id);
  if (id === 'torn-atlas') {
    state.maxHp += 5;
    state.hp = Math.min(state.maxHp, state.hp + 5);
  }
}

export function healPlayer(state, amount) {
  const before = state.hp;
  state.hp = Math.min(state.maxHp, state.hp + amount);
  return state.hp - before;
}

export function logLine(state, text) {
  state.log.unshift(text);
  if (state.log.length > 6) state.log.length = 6;
}

// Move to the next floor after a floor's last column is cleared.
export function advanceFloor(state) {
  state.floor += 1;
  state.map = generateFloor(state.floor, state.rng);
  state.currentNodeId = null;
  state.screen = 'map';
}
