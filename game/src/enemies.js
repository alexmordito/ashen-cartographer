// enemies.js — the creatures of the ink-drowned isles.
// Each enemy cycles a fixed intent pattern, one intent per turn, so the
// player can always read what is coming and plan around it.
// Intent kinds: attack {dmg, hits}, block {amount}, buff {dmg},
// debuff {name: 'Weak' | 'Vulnerable'}, attackBlock {dmg, block}.

export const ENEMIES = [
  {
    id: 'ink-eel', name: 'Ink Eel', hp: 24, sigil: 'eel', gold: 14,
    pattern: [
      { kind: 'attack', dmg: 7, label: 'Attack 7' },
      { kind: 'attack', dmg: 7, label: 'Attack 7' },
      { kind: 'attackBlock', dmg: 4, block: 6, label: 'Attack 4 · Block 6' },
    ],
  },
  {
    id: 'fog-wisp', name: 'Fog Wisp', hp: 18, sigil: 'wisp', gold: 12,
    pattern: [
      { kind: 'attack', dmg: 5, label: 'Attack 5' },
      { kind: 'debuff', name: 'Weak', label: 'Hex: Weak' },
      { kind: 'attack', dmg: 8, label: 'Attack 8' },
    ],
  },
  {
    id: 'tide-hound', name: 'Tide Hound', hp: 28, sigil: 'hound', gold: 15,
    pattern: [
      { kind: 'attack', dmg: 9, label: 'Attack 9' },
      { kind: 'attack', dmg: 6, hits: 2, label: 'Attack 6 x2' },
      { kind: 'block', amount: 8, label: 'Block 8' },
    ],
  },
  {
    id: 'brine-imp', name: 'Brine Imp', hp: 20, sigil: 'imp', gold: 13,
    pattern: [
      { kind: 'attack', dmg: 4, hits: 2, label: 'Attack 4 x2' },
      { kind: 'buff', dmg: 3, label: 'Sharpen +3' },
      { kind: 'attack', dmg: 10, label: 'Attack 10' },
    ],
  },
  {
    id: 'chart-eater', name: 'Chart-Eater', hp: 34, sigil: 'eater', gold: 18,
    pattern: [
      { kind: 'attack', dmg: 11, label: 'Attack 11' },
      { kind: 'block', amount: 10, label: 'Block 10' },
      { kind: 'attack', dmg: 8, label: 'Attack 8' },
      { kind: 'debuff', name: 'Vulnerable', label: 'Hex: Vulnerable' },
    ],
  },
  {
    id: 'salt-golem', name: 'Salt Golem', hp: 42, sigil: 'golem', gold: 20,
    pattern: [
      { kind: 'block', amount: 12, label: 'Block 12' },
      { kind: 'attack', dmg: 12, label: 'Attack 12' },
      { kind: 'attack', dmg: 12, label: 'Attack 12' },
    ],
  },
  {
    id: 'drowned-sailor', name: 'Drowned Sailor', hp: 38, sigil: 'sailor', gold: 19,
    pattern: [
      { kind: 'attack', dmg: 10, label: 'Attack 10' },
      { kind: 'debuff', name: 'Weak', label: 'Hex: Weak' },
      { kind: 'attack', dmg: 8, hits: 2, label: 'Attack 8 x2' },
    ],
  },
  {
    id: 'uncharted-king', name: 'The Uncharted King', hp: 72, sigil: 'king', gold: 60, boss: true,
    pattern: [
      { kind: 'attack', dmg: 14, label: 'Attack 14' },
      { kind: 'attackBlock', dmg: 8, block: 10, label: 'Attack 8 · Block 10' },
      { kind: 'attack', dmg: 9, hits: 2, label: 'Attack 9 x2' },
      { kind: 'debuff', name: 'Weak', label: 'Hex: Weak' },
      { kind: 'buff', dmg: 4, label: 'Crown +4' },
    ],
  },
];

export const BOSS_ID = 'uncharted-king';

export function enemyById(id) {
  return ENEMIES.find((e) => e.id === id) || null;
}

// The intent an enemy shows on a given turn (0-based), from its pattern.
export function intentFor(enemy, turn) {
  return enemy.pattern[turn % enemy.pattern.length];
}

// Elites are tougher copies of mid-tier enemies, fought on elite nodes.
export function eliteVersion(enemy) {
  const copy = JSON.parse(JSON.stringify(enemy));
  copy.hp = Math.round(enemy.hp * 1.45);
  copy.name = 'Elite ' + enemy.name;
  copy.gold = enemy.gold + 12;
  copy.elite = true;
  copy.pattern = copy.pattern.map((it) => {
    const n = { ...it };
    if (n.dmg) n.dmg += 2;
    if (n.amount) n.amount += 2;
    // Bump only the first number (the damage) so "Attack 6 x2" stays x2.
    n.label = n.label.replace(/\d+/, (m) => String(Number(m) + 2));
    return n;
  });
  return copy;
}

// Which enemies can appear as ordinary fights on a given floor (1-3).
export function floorEnemyPool(floor) {
  if (floor === 1) return ['ink-eel', 'fog-wisp', 'tide-hound', 'brine-imp'];
  if (floor === 2) return ['tide-hound', 'brine-imp', 'chart-eater', 'drowned-sailor'];
  return ['chart-eater', 'salt-golem', 'drowned-sailor', 'tide-hound'];
}

export function floorElitePool(floor) {
  if (floor === 1) return ['chart-eater', 'tide-hound'];
  if (floor === 2) return ['salt-golem', 'drowned-sailor'];
  return ['salt-golem', 'chart-eater'];
}
