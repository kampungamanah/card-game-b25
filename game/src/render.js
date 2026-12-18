// render.js — DOM rendering for Paper Lanterns: Ember Duel: cards, lanes, HUD,
// title stats and end screens. Rendering is a pure function of match state.

import { DIFFICULTIES, LANE_KEYS, LANE_NAMES, SUIT_BY_ID, suitSvg } from "./config.js";
import { cardAbility, cardTitle, findCombos } from "./cards.js";
import { laneCardsFor, lanePowers } from "./engine.js";

export function cardElement(card, { trump = "", selected = false, mini = false, played = false, affordable = true, index = 0 } = {}) {
  const el = document.createElement(played || mini ? "div" : "button");
  el.className = `card suit-${card.suit}${mini ? " card-mini" : ""}${played ? " is-played" : ""}${selected ? " is-selected" : ""}${!affordable ? " is-unaffordable" : ""}`;
  el.dataset.cardId = String(card.id);
  el.style.animationDelay = `${Math.min(index, 8) * 0.05}s`;
  if (!played && !mini) {
    el.type = "button";
    el.setAttribute("aria-label", `${cardTitle(card)}, value ${card.value}, cost ${card.cost}${card.suit === trump ? ", trump suit" : ""}. ${cardAbility(card)}`);
    el.setAttribute("aria-pressed", selected ? "true" : "false");
  }
  const orbs = Array.from({ length: card.cost }, () => `<span class="cost-orb"></span>`).join("");
  const trumpMark = card.suit === trump ? `<span class="card-trump-mark">TRUMP +2</span>` : "";
  const ability = cardAbility(card);
  el.innerHTML = `
    ${trumpMark}
    <span class="card-top"><span class="card-value">${card.value}</span><span class="card-cost">${orbs}</span></span>
    <span class="card-suit-art">${suitSvg(card.suit)}</span>
    <span class="card-name">${cardTitle(card)}</span>
    ${ability ? `<span class="card-ability">${ability}</span>` : ""}`;
  return el;
}

export function cardBackElement(index = 0) {
  const el = document.createElement("div");
  el.className = "card-back";
  el.style.animationDelay = `${index * 0.05}s`;
  el.textContent = "🏮";
  el.setAttribute("aria-hidden", "true");
  return el;
}

export function renderHud(state, els) {
  const rival = DIFFICULTIES[state.difficulty];
  els.rivalName.textContent = rival.rivalName + (state.mode === "ladder" ? ` · Ladder ${state.ladderLevel + 1}` : "");
  els.rivalAvatar.textContent = rival.avatar;
  els.rivalHp.textContent = String(state.rival.hp);
  els.playerHp.textContent = String(state.player.hp);
  els.rivalHpFill.style.width = `${(state.rival.hp / state.rival.maxHp) * 100}%`;
  els.playerHpFill.style.width = `${(state.player.hp / state.player.maxHp) * 100}%`;
  els.rivalLanes.textContent = `${state.rival.lanesWon} lanes`;
  els.playerLanes.textContent = `${state.player.lanesWon} lanes`;
  els.roundLabel.textContent = `Round ${state.round} / ${state.maxRounds}`;
  const trump = SUIT_BY_ID[state.trump];
  els.trumpLabel.textContent = `Trump: ${trump.name} +2`;
  els.trumpLabel.className = `trump-label trump-${state.trump}`;
  els.playerEnergy.textContent = `⚡ ${state.player.energy}`;
  els.rivalEnergy.textContent = `⚡ ${state.rival.energy}`;
  els.rivalHandLabel.textContent = `${rival.rivalShort}'s hand (${state.rival.hand.length})`;
}

export function renderTurnLabel(state, els, busy) {
  if (state.phase === "ended") els.turnLabel.textContent = state.winner === "player" ? "You win the duel" : "Rival wins the duel";
  else if (busy) els.turnLabel.textContent = `${DIFFICULTIES[state.difficulty].rivalShort} is playing…`;
  else els.turnLabel.textContent = "Your play";
}

export function renderRivalHand(state, els) {
  els.rivalHand.replaceChildren(...state.rival.hand.map((_, i) => cardBackElement(i)));
}

export function renderPlayerHand(state, els, selectedCardId, onPick) {
  const nodes = state.player.hand.map((card, i) => {
    const el = cardElement(card, {
      trump: state.trump,
      selected: card.id === selectedCardId,
      affordable: card.cost <= state.player.energy,
      index: i,
    });
    el.addEventListener("click", () => onPick(card.id));
    return el;
  });
  els.playerHand.replaceChildren(...nodes);
}

export function renderLanes(state, els, selectedCardId, onLane) {
  const nodes = [0, 1, 2].map((laneIndex) => {
    const lane = document.createElement("div");
    lane.className = `lane lane-tint-${["ember", "tide", "leaf"][laneIndex]}`;
    lane.dataset.lane = String(laneIndex);
    lane.setAttribute("role", "button");
    lane.setAttribute("tabindex", "0");
    const powers = lanePowers(state, laneIndex);
    const playerCards = laneCardsFor(state, laneIndex, "player");
    const rivalCards = laneCardsFor(state, laneIndex, "rival");
    const playerCombos = findCombos(playerCards).map((c) => c.label).join(" · ");
    const rivalCombos = findCombos(rivalCards).map((c) => c.label).join(" · ");
    if (state.lastRound && state.phase !== "playing") {
      const result = state.lastRound.results[laneIndex];
      if (result && result.winner === "player") lane.classList.add("is-won-player");
      if (result && result.winner === "rival") lane.classList.add("is-won-rival");
    }
    if (selectedCardId) lane.classList.add("is-target");
    lane.setAttribute("aria-label", `${LANE_NAMES[laneIndex]}. Your power ${powers.player}, rival power ${powers.rival}. Activate to play the selected card here.`);
    const head = document.createElement("div");
    head.className = "lane-head";
    head.innerHTML = `<span>${LANE_NAMES[laneIndex]}</span><span class="lane-key">${LANE_KEYS[laneIndex]}</span>`;
    const rivalSide = document.createElement("div");
    rivalSide.className = "lane-side";
    if (rivalCards.length === 0) rivalSide.innerHTML = `<span class="lane-empty">Rival: empty</span>`;
    else rivalCards.forEach((card, i) => rivalSide.appendChild(cardElement(card, { trump: state.trump, played: true, index: i })));
    const divider = document.createElement("div");
    divider.className = "lane-divider";
    divider.textContent = `Rival ${powers.rival}  vs  You ${powers.player}${playerCombos ? ` · You: ${playerCombos}` : ""}${rivalCombos ? ` · Rival: ${rivalCombos}` : ""}`;
    const playerSide = document.createElement("div");
    playerSide.className = "lane-side";
    if (playerCards.length === 0) playerSide.innerHTML = `<span class="lane-empty">You: empty — play here</span>`;
    else playerCards.forEach((card, i) => playerSide.appendChild(cardElement(card, { trump: state.trump, played: true, index: i })));
    lane.append(head, rivalSide, divider, playerSide);
    lane.addEventListener("click", () => onLane(laneIndex));
    lane.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onLane(laneIndex); }
    });
    return lane;
  });
  els.lanes.replaceChildren(...nodes);
}

export function showBanner(els, text, kind = "") {
  els.banner.textContent = text;
  els.banner.className = `banner${kind ? ` banner-${kind}` : ""}`;
}

export function showMessage(els, text) {
  els.message.textContent = text;
  els.status.textContent = text;
}

export function floatDamage(els, laneIndex, text) {
  const lane = els.lanes.children[laneIndex];
  if (!lane) return;
  const el = document.createElement("span");
  el.className = "float-damage";
  el.textContent = text;
  el.style.left = "38%";
  el.style.top = "34%";
  lane.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

export function renderTitleStats(els, stats) {
  els.titleStats.textContent = `Wins ${stats.wins} · Losses ${stats.losses} · Best combo +${stats.bestCombo} · Ladder best ${stats.ladderBest}`;
}

export function renderEndScreen(state, els, stats) {
  const won = state.winner === "player";
  els.endArt.textContent = won ? "🏮" : "🌧️";
  els.endTitle.textContent = won ? "Victory!" : "Defeat";
  els.endTitle.className = `end-title${won ? "" : " is-loss"}`;
  const rival = DIFFICULTIES[state.difficulty].rivalName;
  els.endSubtitle.textContent = won
    ? `Your lanterns outshine ${rival}. Final HP ${state.player.hp}–${state.rival.hp}.`
    : `${rival} dims your lanterns this time. Final HP ${state.player.hp}–${state.rival.hp}. Study the trump lanes and rematch!`;
  const tiles = [
    { value: `${state.player.hp}–${state.rival.hp}`, label: "Final HP (you–rival)" },
    { value: `${state.player.lanesWon}–${state.rival.lanesWon}`, label: "Lanes won" },
    { value: String(state.stats.playerDamage), label: "Damage you dealt" },
    { value: `+${state.stats.bestCombo}`, label: "Best combo bonus" },
    { value: String(state.stats.roundsPlayed), label: "Rounds played" },
    { value: `${stats.wins}–${stats.losses}`, label: "All-time wins–losses" },
  ];
  els.endStats.replaceChildren(...tiles.map((tile) => {
    const div = document.createElement("div");
    div.className = "end-stat";
    div.innerHTML = `<div class="end-stat-value">${tile.value}</div><div class="end-stat-label">${tile.label}</div>`;
    return div;
  }));
  els.btnNextRival.hidden = !(state.mode === "ladder" && won);
}
