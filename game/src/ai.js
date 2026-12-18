// ai.js — the rival's brain. Pip plays loose, Sera plays greedy lane maths, and
// Master Orin counters your strongest lane while saving his Sovereigns. Every
// move comes with a readable intent line so you can see what the rival is doing.

import { BALANCE, DIFFICULTIES, LANE_NAMES, SUIT_BY_ID } from "./config.js";
import { findCombos, lanePower } from "./cards.js";
import { affordableCards, laneCardsFor, laneSecondFor, sidePlaysLeft } from "./engine.js";

function laneSwing(state, laneIndex, card, side) {
  const mine = laneCardsFor(state, laneIndex, side);
  const theirs = laneCardsFor(state, laneIndex, side === "player" ? "rival" : "player");
  const myFlags = laneSecondFor(state, laneIndex, side);
  const before = lanePower(mine, state.trump, myFlags) - lanePower(theirs, state.trump, laneSecondFor(state, laneIndex, side === "player" ? "rival" : "player"));
  const playedSecond = theirs.length > 0;
  const after = lanePower([...mine, card], state.trump, [...myFlags, playedSecond]) - lanePower(theirs, state.trump, laneSecondFor(state, laneIndex, side === "player" ? "rival" : "player"));
  return after - before;
}

function moveScore(state, card, laneIndex, difficulty) {
  const swing = laneSwing(state, laneIndex, card, "rival");
  const mine = laneCardsFor(state, laneIndex, "rival");
  const theirs = laneCardsFor(state, laneIndex, "player");
  const combosBefore = findCombos(mine).length;
  const combosAfter = findCombos([...mine, card]).length;
  let score = swing * 2 + (combosAfter - combosBefore) * 3;
  if (card.suit === state.trump) score += 2;
  if (difficulty === "hard") {
    // Counter the player's strongest lane; conserve big cards early in the round.
    const playerPower = lanePower(theirs, state.trump, laneSecondFor(state, laneIndex, "player"));
    const myPower = lanePower(mine, state.trump, laneSecondFor(state, laneIndex, "rival"));
    if (playerPower > myPower) score += 4;
    if (card.value === 10 && sidePlaysLeft(state, "rival") > 1 && theirs.length === 0) score -= 6;
    if (card.value === 9) score += 1.5;
    score -= card.cost * 0.4;
  }
  if (difficulty === "normal") {
    if (card.value === 10 && theirs.length === 0) score -= 2;
  }
  return score;
}

export function chooseAiMove(state) {
  const options = affordableCards(state, "rival");
  if (options.length === 0 || sidePlaysLeft(state, "rival") <= 0) return { type: "pass" };
  const difficulty = state.difficulty;
  if (difficulty === "easy") {
    if (state.rng() < 0.18) return { type: "pass" };
    const card = options[Math.floor(state.rng() * options.length)];
    const laneIndex = Math.floor(state.rng() * 3);
    return { type: "play", cardId: card.id, laneIndex };
  }
  let best = null;
  for (const card of options) {
    for (let laneIndex = 0; laneIndex < 3; laneIndex++) {
      const score = moveScore(state, card, laneIndex, difficulty) + state.rng() * (difficulty === "hard" ? 0.4 : 1.6);
      if (!best || score > best.score) best = { type: "play", cardId: card.id, laneIndex, score };
    }
  }
  if (difficulty === "hard" && best && best.score < 1 && sidePlaysLeft(state, "rival") === 1) return { type: "pass" };
  return best || { type: "pass" };
}

export function describeAiIntent(state, move) {
  const name = DIFFICULTIES[state.difficulty].rivalShort;
  if (!move || move.type === "pass") return `${name} passes and guards their lanterns.`;
  const card = state.rival.hand.find((c) => c.id === move.cardId);
  const laneName = LANE_NAMES[move.laneIndex];
  if (!card) return `${name} plays to ${laneName}.`;
  const mine = laneCardsFor(state, move.laneIndex, "rival");
  const combos = findCombos([...mine, card]);
  if (combos.length > findCombos(mine).length) return `${name} completes a combo in ${laneName}!`;
  if (card.suit === state.trump) return `${name} leans on trump ${SUIT_BY_ID[card.suit].name} in ${laneName}.`;
  if (card.value >= 9) return `${name} brings out a ${card.value} in ${laneName} — counter it!`;
  return `${name} contests ${laneName}.`;
}

export function suggestPlayerMove(state) {
  const options = affordableCards(state, "player");
  if (options.length === 0) return null;
  let best = null;
  for (const card of options) {
    for (let laneIndex = 0; laneIndex < 3; laneIndex++) {
      const swing = laneSwing(state, laneIndex, card, "player");
      const combos = findCombos([...laneCardsFor(state, laneIndex, "player"), card]).length;
      const score = swing * 2 + combos * 3 + (card.suit === state.trump ? 2 : 0) - card.cost * 0.3;
      if (!best || score > best.score) best = { cardId: card.id, laneIndex, score };
    }
  }
  return best;
}

export { BALANCE };
