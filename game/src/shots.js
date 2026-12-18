// shots.js — deterministic screenshot states for Paper Lanterns: Ember Duel.
// ?shot=title|table|win|loss&seed=7 renders a fixed, readable state so the
// entry's screenshots are real renders of this game's own code.

import { createMatch } from "./engine.js";
import { sortHand } from "./cards.js";

function findCard(state, side, suit, value) {
  const hand = state[side].hand;
  let at = hand.findIndex((c) => c.suit === suit && c.value === value);
  if (at < 0) {
    const deckAt = state.deck.findIndex((c) => c.suit === suit && c.value === value);
    if (deckAt >= 0) { hand.push(state.deck.splice(deckAt, 1)[0]); at = hand.length - 1; }
  }
  return at >= 0 ? hand.splice(at, 1)[0] : null;
}

function placeCard(state, side, suit, value, laneIndex, second = false) {
  const card = findCard(state, side, suit, value);
  if (!card) return;
  state.lanes[laneIndex].push({ side, card });
  state.laneSecond[laneIndex].push(second);
  state[side].plays += 1;
  state[side].energy -= card.cost;
}

function giveCard(state, side, suit, value) {
  const card = findCard(state, side, suit, value);
  if (card) state[side].hand.push(card);
  state[side].hand = sortHand(state[side].hand);
}

export function buildShotState(shot, seed) {
  if (shot === "title") return null;
  const state = createMatch({ mode: "classic", difficulty: "normal", seed });
  // A lively mid-duel: trump Ember, round 3, both lanterns partly dimmed.
  state.trump = "ember";
  state.round = 3;
  state.player.hp = 14;
  state.rival.hp = 11;
  state.player.lanesWon = 3;
  state.rival.lanesWon = 2;
  placeCard(state, "rival", "tide", 6, 0);
  placeCard(state, "player", "ember", 7, 0, true);
  placeCard(state, "player", "tide", 7, 0, true);
  placeCard(state, "rival", "leaf", 5, 1);
  placeCard(state, "player", "star", 8, 1, true);
  placeCard(state, "rival", "star", 9, 2);
  giveCard(state, "player", "ember", 10);
  giveCard(state, "player", "tide", 9);
  giveCard(state, "player", "leaf", 4);
  state.player.energy = 4;
  state.rival.energy = 5;
  if (shot === "win") {
    state.round = 6;
    state.rival.hp = 0;
    state.player.hp = 9;
    state.player.lanesWon = 7;
    state.rival.lanesWon = 4;
    state.stats = { playerCombos: 5, rivalCombos: 2, bestCombo: 7, playerDamage: 20, rivalDamage: 11, roundsPlayed: 6 };
    state.winner = "player";
    state.phase = "ended";
  }
  if (shot === "loss") {
    state.round = 6;
    state.player.hp = 0;
    state.rival.hp = 8;
    state.player.lanesWon = 4;
    state.rival.lanesWon = 7;
    state.stats = { playerCombos: 2, rivalCombos: 5, bestCombo: 4, playerDamage: 12, rivalDamage: 20, roundsPlayed: 6 };
    state.winner = "rival";
    state.phase = "ended";
  }
  return state;
}

export function readShotParams() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get("shot");
  const seed = Number(params.get("seed") || 7);
  return { shot: ["title", "table", "win", "loss"].includes(shot) ? shot : null, seed: Number.isFinite(seed) ? seed : 7 };
}
