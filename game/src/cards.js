// cards.js — deck building, card costs and lane-power maths for Paper Lanterns: Ember Duel.
// A lane's power is readable at a glance: card values, +2 per trump card, then combos
// (pair +3, three-of-a-suit +3, run of three +4) and lantern specials on 8s, 9s and 10s.

import { BALANCE, SUITS, SUIT_BY_ID } from "./config.js";

let nextCardId = 1;

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function cardCost(value) {
  if (value <= 3) return 1;
  if (value <= 6) return 2;
  if (value <= 8) return 3;
  return 4;
}

export function cardTitle(card) {
  const suit = SUIT_BY_ID[card.suit].name;
  if (card.value === 10) return `${suit} Sovereign`;
  if (card.value === 9) return `${suit} Herald`;
  if (card.value === 8) return `${suit} Surge`;
  const words = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven"];
  return `${suit} ${words[card.value]}`;
}

export function cardAbility(card) {
  if (card.value === 10) return `Sovereign: +${BALANCE.sovereignBonus} power`;
  if (card.value === 9) return "Herald: draw a card";
  if (card.value === 8) return `Surge: +${BALANCE.surgeBonus} if played second`;
  return "";
}

export function buildDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (let value = 1; value <= 10; value++) {
      deck.push({ id: nextCardId++, suit: suit.id, value, cost: cardCost(value) });
    }
  }
  return deck;
}

export function shuffleDeck(deck, rng) {
  const cards = deck.slice();
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export function findCombos(cards) {
  const combos = [];
  if (cards.length < 2) return combos;
  const byValue = new Map();
  const bySuit = new Map();
  for (const card of cards) {
    byValue.set(card.value, (byValue.get(card.value) || 0) + 1);
    bySuit.set(card.suit, (bySuit.get(card.suit) || 0) + 1);
  }
  for (const [value, count] of byValue) {
    if (count >= 2) combos.push({ kind: "pair", label: `Pair of ${value}s +${BALANCE.pairBonus}`, bonus: BALANCE.pairBonus });
  }
  for (const [suit, count] of bySuit) {
    if (count >= 3) combos.push({ kind: "flush", label: `${SUIT_BY_ID[suit].name} flush +${BALANCE.flushBonus}`, bonus: BALANCE.flushBonus });
  }
  const values = [...new Set(cards.map((c) => c.value))].sort((a, b) => a - b);
  for (let i = 0; i + 2 < values.length; i++) {
    if (values[i + 1] === values[i] + 1 && values[i + 2] === values[i] + 2) {
      combos.push({ kind: "run", label: `Run ${values[i]}-${values[i + 2]} +${BALANCE.runBonus}`, bonus: BALANCE.runBonus });
      break;
    }
  }
  return combos;
}

export function lanePower(cards, trumpSuit, playedSecondFlags = []) {
  let power = 0;
  cards.forEach((card, index) => {
    power += card.value;
    if (card.suit === trumpSuit) power += BALANCE.trumpBonus;
    if (card.value === 10) power += BALANCE.sovereignBonus;
    if (card.value === 8 && playedSecondFlags[index]) power += BALANCE.surgeBonus;
  });
  for (const combo of findCombos(cards)) power += combo.bonus;
  return power;
}

export function laneDamage(winnerPower, loserPower) {
  const margin = Math.max(0, winnerPower - loserPower);
  return Math.min(BALANCE.maxLaneDamage, BALANCE.laneBaseDamage + Math.floor(margin / BALANCE.laneMarginStep));
}

export function sortHand(hand) {
  const order = { ember: 0, tide: 1, leaf: 2, star: 3 };
  return hand.slice().sort((a, b) => (order[a.suit] - order[b.suit]) || (a.value - b.value));
}
