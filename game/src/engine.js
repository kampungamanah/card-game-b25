// engine.js — match state and turn flow for Paper Lanterns: Ember Duel.
// A match is rounds of three plays per side across three lanes. Win a lane to deal
// damage; reduce the rival to 0 HP (or lead when rounds run out) to win the duel.

import { BALANCE, DIFFICULTIES, MODES, SUITS } from "./config.js";
import { buildDeck, laneDamage, lanePower, makeRng, shuffleDeck, sortHand } from "./cards.js";

export function createMatch({ mode = "classic", difficulty = "easy", seed = 1, ladderLevel = 0 } = {}) {
  const modeDef = MODES[mode] || MODES.classic;
  const rng = makeRng(seed);
  const rivalHpBonus = mode === "ladder" ? Math.min(6, ladderLevel * 2) : 0;
  const state = {
    mode,
    difficulty,
    seed,
    ladderLevel,
    rng,
    deck: shuffleDeck(buildDeck(), rng),
    discard: [],
    player: { hp: modeDef.hp, maxHp: modeDef.hp, hand: [], energy: BALANCE.energyPerRound, lanesWon: 0, plays: 0 },
    rival: { hp: modeDef.hp + rivalHpBonus, maxHp: modeDef.hp + rivalHpBonus, hand: [], energy: BALANCE.energyPerRound, lanesWon: 0, plays: 0 },
    lanes: [[], [], []],
    laneSecond: [[], [], []],
    trump: SUITS[Math.floor(rng() * SUITS.length)].id,
    round: 1,
    maxRounds: modeDef.maxRounds,
    turn: "player",
    firstPlayer: "player",
    passed: { player: false, rival: false },
    phase: "playing",
    winner: null,
    stats: { playerCombos: 0, rivalCombos: 0, bestCombo: 0, playerDamage: 0, rivalDamage: 0, roundsPlayed: 0 },
    lastRound: null,
  };
  drawCards(state, "player", BALANCE.handSize);
  drawCards(state, "rival", BALANCE.handSize);
  return state;
}

export function drawCards(state, side, count) {
  const who = state[side];
  for (let i = 0; i < count; i++) {
    if (who.hand.length >= BALANCE.maxHand) break;
    if (state.deck.length === 0) {
      state.deck = shuffleDeck(state.discard, state.rng);
      state.discard = [];
      if (state.deck.length === 0) break;
    }
    who.hand.push(state.deck.pop());
  }
  who.hand = sortHand(who.hand);
}

export function sidePlaysLeft(state, side) {
  return BALANCE.playsPerRound - state[side].plays;
}

export function affordableCards(state, side) {
  return state[side].hand.filter((c) => c.cost <= state[side].energy);
}

export function canAct(state, side) {
  return state.phase === "playing" && !state.passed[side] && sidePlaysLeft(state, side) > 0 && affordableCards(state, side).length > 0;
}

export function roundFinished(state) {
  const done = (side) => state.passed[side] || sidePlaysLeft(state, side) <= 0 || affordableCards(state, side).length === 0;
  return done("player") && done("rival");
}

export function playCard(state, side, cardId, laneIndex) {
  const who = state[side];
  const at = who.hand.findIndex((c) => c.id === cardId);
  if (at < 0 || who.energy < who.hand[at].cost || sidePlaysLeft(state, side) <= 0) return null;
  const [card] = who.hand.splice(at, 1);
  who.energy -= card.cost;
  who.plays += 1;
  const playedSecond = state.lanes[laneIndex].some((entry) => entry.side !== side);
  state.lanes[laneIndex].push({ side, card });
  state.laneSecond[laneIndex].push(playedSecond);
  let drew = false;
  if (card.value === 9) { drawCards(state, side, 1); drew = true; }
  return { card, laneIndex, playedSecond, drew };
}

export function passTurn(state, side) {
  state.passed[side] = true;
}

export function laneCardsFor(state, laneIndex, side) {
  return state.lanes[laneIndex].filter((e) => e.side === side).map((e) => e.card);
}

export function laneSecondFor(state, laneIndex, side) {
  const flags = [];
  state.lanes[laneIndex].forEach((entry, i) => { if (entry.side === side) flags.push(state.laneSecond[laneIndex][i]); });
  return flags;
}

export function lanePowers(state, laneIndex) {
  return {
    player: lanePower(laneCardsFor(state, laneIndex, "player"), state.trump, laneSecondFor(state, laneIndex, "player")),
    rival: lanePower(laneCardsFor(state, laneIndex, "rival"), state.trump, laneSecondFor(state, laneIndex, "rival")),
  };
}

export function resolveRound(state) {
  const results = [];
  let playerDamage = 0;
  let rivalDamage = 0;
  for (let lane = 0; lane < 3; lane++) {
    const powers = lanePowers(state, lane);
    let winner = null;
    let damage = 0;
    if (powers.player > powers.rival) { winner = "player"; damage = laneDamage(powers.player, powers.rival); }
    else if (powers.rival > powers.player) { winner = "rival"; damage = laneDamage(powers.rival, powers.player); }
    if (winner === "player") { state.rival.hp = Math.max(0, state.rival.hp - damage); state.player.lanesWon += 1; playerDamage += damage; }
    if (winner === "rival") { state.player.hp = Math.max(0, state.player.hp - damage); state.rival.lanesWon += 1; rivalDamage += damage; }
    results.push({ lane, ...powers, winner, damage });
  }
  state.stats.playerDamage += playerDamage;
  state.stats.rivalDamage += rivalDamage;
  state.stats.roundsPlayed += 1;
  state.lastRound = { results, playerDamage, rivalDamage, round: state.round };
  return state.lastRound;
}

export function startNextRound(state) {
  for (const lane of state.lanes) for (const entry of lane) state.discard.push(entry.card);
  state.lanes = [[], [], []];
  state.laneSecond = [[], [], []];
  state.round += 1;
  state.player.energy = BALANCE.energyPerRound;
  state.rival.energy = BALANCE.energyPerRound;
  state.player.plays = 0;
  state.rival.plays = 0;
  state.passed = { player: false, rival: false };
  const trumpIndex = SUITS.findIndex((s) => s.id === state.trump);
  state.trump = SUITS[(trumpIndex + 1) % SUITS.length].id;
  state.firstPlayer = state.firstPlayer === "player" ? "rival" : "player";
  state.turn = state.firstPlayer;
  drawCards(state, "player", BALANCE.handSize - state.player.hand.length);
  drawCards(state, "rival", BALANCE.handSize - state.rival.hand.length);
}

export function checkMatchEnd(state) {
  if (state.rival.hp <= 0 && state.player.hp > 0) { state.winner = "player"; }
  else if (state.player.hp <= 0 && state.rival.hp > 0) { state.winner = "rival"; }
  else if (state.player.hp <= 0 && state.rival.hp <= 0) { state.winner = state.stats.playerDamage >= state.stats.rivalDamage ? "player" : "rival"; }
  else if (state.round >= state.maxRounds && state.lastRound && state.lastRound.round === state.round) {
    if (state.player.hp !== state.rival.hp) state.winner = state.player.hp > state.rival.hp ? "player" : "rival";
    else if (state.player.lanesWon !== state.rival.lanesWon) state.winner = state.player.lanesWon > state.rival.lanesWon ? "player" : "rival";
    else state.winner = "player";
  }
  if (state.winner) state.phase = "ended";
  return state.winner;
}

export function rivalForLadder(level) {
  if (level <= 0) return "easy";
  if (level === 1) return "normal";
  return "hard";
}

export function rivalDisplayName(state) {
  return DIFFICULTIES[state.difficulty].rivalName;
}
