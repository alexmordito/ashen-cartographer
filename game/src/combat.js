// combat.js — turn-based combat: draw, play cards, end turn, enemy acts.
// One enemy per combat. Block resets each turn. Weak cuts the enemy's
// damage by 25%, Vulnerable raises the damage it takes by 50%.
// All randomness comes from state.rng so a seed replays the same combat.

import { cardById } from './cards.js';
import { enemyById, eliteVersion, intentFor } from './enemies.js';
import { hasRelic, healPlayer, logLine } from './state.js';

export function startCombat(state, enemyId, opts) {
  const o = opts || {};
  const base = enemyById(enemyId);
  const def = o.elite ? eliteVersion(base) : JSON.parse(JSON.stringify(base));
  const extraDraw = hasRelic(state, 'fog-lantern') ? 1 : 0;
  const c = {
    enemy: def,
    enemyHp: def.hp,
    enemyMaxHp: def.hp,
    enemyBlock: 0,
    enemyWeak: 0,
    enemyVuln: 0,
    enemyBuff: 0,
    playerBlock: hasRelic(state, 'inkwell') ? 3 : 0,
    playerWeak: 0,
    playerVuln: 0,
    turn: 1,
    maxInk: 3,
    ink: 3 + (hasRelic(state, 'brass-compass') ? 1 : 0),
    handSize: 5 + extraDraw,
    drawPile: shuffledDeck(state),
    discardPile: [],
    exhaustPile: [],
    hand: [],
    selected: null,
    floaters: [],
    over: null,
    isBoss: !!o.boss,
    isElite: !!o.elite,
    nodeType: o.nodeType || 'combat',
  };
  state.combat = c;
  state.screen = 'combat';
  drawCards(state, c.handSize);
  logLine(state, `A ${def.name} blocks the charted road!`);
  return c;
}

function shuffledDeck(state) {
  const deck = state.deck.slice();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(state.rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function drawCards(state, n) {
  const c = state.combat;
  for (let i = 0; i < n; i++) {
    // A hand never grows past 10 cards, so draw loops cannot run away.
    if (c.hand.length >= 10) break;
    if (c.drawPile.length === 0) {
      if (c.discardPile.length === 0) break;
      c.drawPile = c.discardPile;
      c.discardPile = [];
      for (let j = c.drawPile.length - 1; j > 0; j--) {
        const k = Math.floor(state.rng() * (j + 1));
        [c.drawPile[j], c.drawPile[k]] = [c.drawPile[k], c.drawPile[j]];
      }
      logLine(state, 'The discard pile is shuffled back into the deck.');
    }
    c.hand.push(c.drawPile.pop());
  }
}

export function currentIntent(state) {
  const c = state.combat;
  return intentFor(c.enemy, c.turn - 1);
}

function addFloater(c, target, text, kind) {
  c.floaters.push({ target, text, kind: kind || 'dmg', id: Math.random() });
  if (c.floaters.length > 8) c.floaters.shift();
}

export function damageEnemy(state, raw, hits) {
  const c = state.combat;
  let total = 0;
  for (let h = 0; h < (hits || 1); h++) {
    let dmg = raw;
    // Weak on the player cuts the damage the player deals by 25%.
    if (c.playerWeak > 0) dmg = Math.round(dmg * 0.75);
    if (c.enemyVuln > 0) dmg = Math.round(dmg * 1.5);
    const blocked = Math.min(c.enemyBlock, dmg);
    c.enemyBlock -= blocked;
    const dealt = dmg - blocked;
    c.enemyHp = Math.max(0, c.enemyHp - dealt);
    total += dealt;
    if (dealt > 0) addFloater(c, 'enemy', '-' + dealt, 'dmg');
  }
  return total;
}

export function damagePlayer(state, raw, hits) {
  const c = state.combat;
  let total = 0;
  for (let h = 0; h < (hits || 1); h++) {
    let dmg = raw;
    // Weak on the enemy cuts the damage it deals; Vulnerable on the
    // player raises the damage the player takes.
    if (c.enemyWeak > 0) dmg = Math.round(dmg * 0.75);
    if (c.playerVuln > 0) dmg = Math.round(dmg * 1.5);
    if (c.enemyBuff) dmg += c.enemyBuff;
    const blocked = Math.min(c.playerBlock, dmg);
    c.playerBlock -= blocked;
    const dealt = dmg - blocked;
    state.hp = Math.max(0, state.hp - dealt);
    total += dealt;
    if (dealt > 0) addFloater(c, 'player', '-' + dealt, 'hurt');
  }
  return total;
}

// Play the card at hand index `i`. Returns a message for the log, or null
// when the card cannot be played (not enough Ink).
export function playCard(state, i) {
  const c = state.combat;
  if (!c || c.over || i < 0 || i >= c.hand.length) return null;
  const id = c.hand[i];
  const card = cardById(id);
  if (!card) return null;
  if (card.cost > c.ink) return 'Not enough Ink.';
  const up = !!state.upgraded[id];
  c.ink -= card.cost;
  c.hand.splice(i, 1);
  const dmgBonus = up ? 3 : 0;
  const blockBonus = up ? 3 : 0;
  let msg = card.name;
  if (card.dmg) {
    const dealt = damageEnemy(state, card.dmg + dmgBonus, card.hits || 1);
    msg += ` deals ${dealt} damage`;
  }
  if (card.block) {
    c.playerBlock += card.block + blockBonus;
    msg += `, +${card.block + blockBonus} Block`;
  }
  if (card.draw) {
    drawCards(state, card.draw);
    msg += `, draw ${card.draw}`;
  }
  if (card.gainInk) {
    c.ink += card.gainInk;
    msg += `, +${card.gainInk} Ink`;
  }
  if (card.weak) {
    c.enemyWeak += card.weak;
    msg += `, Weak ${card.weak}`;
  }
  if (card.vuln) {
    c.enemyVuln += card.vuln;
    msg += `, Vulnerable ${card.vuln}`;
  }
  if (card.heal) {
    const healed = healPlayer(state, card.heal);
    msg += `, heal ${healed}`;
  }
  if (card.exhaust) c.exhaustPile.push(id);
  else c.discardPile.push(id);
  logLine(state, msg + '.');
  if (c.enemyHp <= 0) return winCombat(state);
  return msg;
}

export function winCombat(state) {
  const c = state.combat;
  c.over = 'win';
  state.combatsWon += 1;
  state.kills += 1;
  const gold = c.enemy.gold + Math.floor(state.rng() * 6);
  state.gold += gold;
  if (hasRelic(state, 'salt-charm')) healPlayer(state, 4);
  logLine(state, `${c.enemy.name} is erased from the chart! +${gold} gold.`);
  return 'win';
}

export function loseCombat(state) {
  const c = state.combat;
  c.over = 'lose';
  state.screen = 'defeat';
  state.result = { victory: false, floor: state.floor, kills: state.kills };
  logLine(state, 'The ink closes over the cartographer...');
  return 'lose';
}

// End the player's turn: the enemy acts on its intent, debuffs tick down,
// then a fresh hand is drawn.
export function endTurn(state) {
  const c = state.combat;
  if (!c || c.over) return;
  c.discardPile.push(...c.hand);
  c.hand = [];
  const intent = currentIntent(state);
  let msg = `${c.enemy.name} — ${intent.label}`;
  if (intent.kind === 'attack') {
    const dealt = damagePlayer(state, intent.dmg, intent.hits || 1);
    msg += `: hits you for ${dealt}`;
  } else if (intent.kind === 'attackBlock') {
    c.enemyBlock += intent.block;
    const dealt = damagePlayer(state, intent.dmg, 1);
    msg += `: hits you for ${dealt}, gains ${intent.block} Block`;
  } else if (intent.kind === 'block') {
    c.enemyBlock += intent.amount;
    msg += `: gains ${intent.amount} Block`;
  } else if (intent.kind === 'buff') {
    c.enemyBuff += intent.dmg;
    msg += `: sharpens its edge (+${intent.dmg} damage)`;
  } else if (intent.kind === 'debuff') {
    if (intent.name === 'Weak') c.playerWeak += 1;
    else c.playerVuln += 1;
    msg += `: you are ${intent.name}ened`;
  }
  logLine(state, msg + '.');
  if (state.hp <= 0) return loseCombat(state);
  c.playerBlock = 0;
  if (c.enemyWeak > 0) c.enemyWeak -= 1;
  if (c.enemyVuln > 0) c.enemyVuln -= 1;
  if (c.playerWeak > 0) c.playerWeak -= 1;
  if (c.playerVuln > 0) c.playerVuln -= 1;
  c.turn += 1;
  state.turnsPlayed += 1;
  c.ink = c.maxInk;
  drawCards(state, c.handSize);
  return msg;
}
