// cards.js — the card pool of Ashen Cartographer.
// Every card is a plain data object; combat.js interprets the fields.
// Types: Attack, Skill, Power. Costs are paid in Ink (energy).
// Weak on an enemy: it deals 25% less damage. Vulnerable: it takes 50% more damage.

export const CARD_POOL = [
  { id: 'ink-slash', name: 'Ink Slash', cost: 1, type: 'Attack', dmg: 6, text: 'Deal 6 damage.' },
  { id: 'compass-thrust', name: 'Compass Thrust', cost: 2, type: 'Attack', dmg: 9, text: 'Deal 9 damage.' },
  { id: 'quill-flurry', name: 'Quill Flurry', cost: 0, type: 'Attack', dmg: 3, draw: 1, text: 'Deal 3 damage. Draw 1 card.' },
  { id: 'ink-barrage', name: 'Ink Barrage', cost: 1, type: 'Attack', dmg: 3, hits: 3, text: 'Deal 3 damage 3 times.' },
  { id: 'brine-lash', name: 'Brine Lash', cost: 1, type: 'Attack', dmg: 5, weak: 1, text: 'Deal 5 damage. Apply 1 Weak.' },
  { id: 'tide-turn', name: 'Tide Turn', cost: 1, type: 'Skill', vuln: 2, text: 'Apply 2 Vulnerable.' },
  { id: 'fog-hex', name: 'Fog Hex', cost: 1, type: 'Skill', weak: 2, text: 'Apply 2 Weak.' },
  { id: 'storm-chart', name: 'Storm Chart', cost: 3, type: 'Attack', dmg: 18, text: 'Deal 18 damage.' },
  { id: 'anchor-drop', name: 'Anchor Drop', cost: 2, type: 'Attack', dmg: 14, exhaust: true, text: 'Deal 14 damage. Exhaust.' },
  { id: 'ink-siphon', name: 'Ink Siphon', cost: 1, type: 'Attack', dmg: 7, heal: 3, text: 'Deal 7 damage. Heal 3 HP.' },
  { id: 'parchment-guard', name: 'Parchment Guard', cost: 1, type: 'Skill', block: 5, text: 'Gain 5 Block.' },
  { id: 'ink-wall', name: 'Ink Wall', cost: 2, type: 'Skill', block: 10, text: 'Gain 10 Block.' },
  { id: 'salt-ward', name: 'Salt Ward', cost: 1, type: 'Skill', block: 4, draw: 1, text: 'Gain 4 Block. Draw 1 card.' },
  { id: 'lantern-light', name: 'Lantern Light', cost: 1, type: 'Attack', dmg: 7, block: 3, text: 'Deal 7 damage. Gain 3 Block.' },
  { id: 'deep-current', name: 'Deep Current', cost: 0, type: 'Skill', draw: 2, text: 'Draw 2 cards.' },
  { id: 'cartographers-eye', name: "Cartographer's Eye", cost: 1, type: 'Skill', draw: 2, exhaust: true, text: 'Draw 2 cards. Exhaust.' },
  { id: 'inkwell-surge', name: 'Inkwell Surge', cost: 0, type: 'Power', gainInk: 2, exhaust: true, text: 'Gain 2 Ink this turn. Exhaust.' },
  { id: 'torn-page', name: 'Torn Page', cost: 0, type: 'Skill', draw: 1, exhaust: true, text: 'Draw 1 card. Exhaust.' },
];

export function cardById(id) {
  return CARD_POOL.find((c) => c.id === id) || null;
}

export function starterDeck() {
  return [
    'ink-slash', 'ink-slash', 'ink-slash', 'ink-slash',
    'parchment-guard', 'parchment-guard', 'parchment-guard',
    'compass-thrust', 'compass-thrust',
    'deep-current',
  ];
}

// Pick n distinct reward cards, avoiding ids already in `exclude` and
// avoiding a third copy of a card the deck already holds twice.
export function pickRewardCards(rng, n, exclude) {
  const owned = {};
  for (const id of exclude) owned[id] = (owned[id] || 0) + 1;
  const pool = CARD_POOL.filter((c) => !exclude.includes(c.id) || owned[c.id] < 2)
    .filter((c) => (owned[c.id] || 0) < 2);
  const out = [];
  const bag = pool.slice();
  while (out.length < n && bag.length > 0) {
    const i = Math.floor(rng() * bag.length);
    out.push(bag.splice(i, 1)[0]);
  }
  return out;
}

// A one-line summary used by the deck viewer and the reward screen.
export function cardSummary(card, upgraded) {
  const up = upgraded ? ' +' : '';
  const parts = [];
  if (card.dmg) parts.push(`${card.dmg + (upgraded ? 3 : 0)} dmg${card.hits ? ' x' + card.hits : ''}`);
  if (card.block) parts.push(`${card.block + (upgraded ? 3 : 0)} block`);
  if (card.draw) parts.push(`draw ${card.draw}`);
  if (card.gainInk) parts.push(`+${card.gainInk} ink`);
  if (card.weak) parts.push(`Weak ${card.weak}`);
  if (card.vuln) parts.push(`Vulnerable ${card.vuln}`);
  if (card.heal) parts.push(`heal ${card.heal}`);
  if (card.exhaust) parts.push('Exhaust');
  return `${card.name}${up} — ${parts.join(', ') || card.text}`;
}
