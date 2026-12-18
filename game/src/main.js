// main.js — boots Paper Lanterns: Ember Duel, routes between title, table and
// end screens, sequences player and rival turns, and wires every control.

import { BALANCE, DIFFICULTIES, LANE_NAMES, MODES, SUIT_BY_ID, modeDescription, suitSvg } from "./config.js";
import { findCombos } from "./cards.js";
import { canAct, checkMatchEnd, createMatch, passTurn, playCard, resolveRound, rivalForLadder, roundFinished, startNextRound } from "./engine.js";
import { chooseAiMove, describeAiIntent, suggestPlayerMove } from "./ai.js";
import { createSoundKit } from "./audio.js";
import { floatDamage, renderEndScreen, renderHud, renderLanes, renderPlayerHand, renderRivalHand, renderTitleStats, renderTurnLabel, showBanner, showMessage } from "./render.js";
import { activeSegmentValue, bindKeyboard, bindSegmented } from "./input.js";
import { buildShotState, readShotParams } from "./shots.js";

const els = {
  topbar: document.getElementById("topbar"),
  rivalName: document.getElementById("rival-name"),
  rivalAvatar: document.getElementById("rival-avatar"),
  rivalHp: document.getElementById("rival-hp"),
  playerHp: document.getElementById("player-hp"),
  rivalHpFill: document.getElementById("rival-hp-fill"),
  playerHpFill: document.getElementById("player-hp-fill"),
  rivalLanes: document.getElementById("rival-lanes"),
  playerLanes: document.getElementById("player-lanes"),
  roundLabel: document.getElementById("round-label"),
  trumpLabel: document.getElementById("trump-label"),
  turnLabel: document.getElementById("turn-label"),
  rivalHand: document.getElementById("rival-hand"),
  rivalHandLabel: document.getElementById("rival-hand-label"),
  rivalEnergy: document.getElementById("rival-energy"),
  playerEnergy: document.getElementById("player-energy"),
  lanes: document.getElementById("lanes"),
  banner: document.getElementById("banner"),
  message: document.getElementById("message"),
  playerHand: document.getElementById("player-hand"),
  status: document.getElementById("status"),
  screenTitle: document.getElementById("screen-title"),
  screenTable: document.getElementById("screen-table"),
  screenEnd: document.getElementById("screen-end"),
  modeSelect: document.getElementById("mode-select"),
  difficultySelect: document.getElementById("difficulty-select"),
  modeDescription: document.getElementById("mode-description"),
  titleStats: document.getElementById("title-stats"),
  btnPlayCard: document.getElementById("btn-play-card"),
  endArt: document.getElementById("end-art"),
  endTitle: document.getElementById("end-title"),
  endSubtitle: document.getElementById("end-subtitle"),
  endStats: document.getElementById("end-stats"),
  btnNextRival: document.getElementById("btn-next-rival"),
  modalHowto: document.getElementById("modal-howto"),
  howtoBody: document.getElementById("howto-body"),
  howtoPageLabel: document.getElementById("howto-page-label"),
  modalPause: document.getElementById("modal-pause"),
};

const sound = createSoundKit();
const sessionStats = { wins: 0, losses: 0, bestCombo: 0, ladderBest: 0 };
let state = null;
let selectedCardId = null;
let selectedLane = null;
let busy = false;
let paused = false;
let howtoPage = 0;
let ladderLevel = 0;

const HOWTO_PAGES = [
  `<h3>Goal</h3><p>Dim the rival's lanterns: reduce their HP to 0, or lead on HP when the rounds run out. You win lanes to deal damage.</p>
   <h3>Each round</h3><ul><li>Trump suit rotates — trump cards get <b>+2 power</b>.</li><li>You and the rival each play up to <b>3 cards</b> across <b>3 lanes</b>, paying energy (⚡7 per round).</li><li>Higher lane power wins the lane and deals <b>2–5 damage</b>. Tied lanes deal nothing.</li></ul>
   <div class="howto-suits">${["ember", "tide", "leaf", "star"].map((id) => `<span class="howto-suit-chip suit-${id}">${suitSvg(id)} ${SUIT_BY_ID[id].name}</span>`).join("")}</div>`,
  `<h3>Combos (per lane)</h3><ul><li><b>Pair</b> — two cards of the same value: <b>+3</b></li><li><b>Flush</b> — three cards of one suit: <b>+3</b></li><li><b>Run</b> — three values in a row (like 4-5-6): <b>+4</b></li></ul>
   <h3>Lantern specials</h3><ul><li><b>8 Surge</b>: +2 power if played second in its lane — perfect counter.</li><li><b>9 Herald</b>: draw a card when played.</li><li><b>10 Sovereign</b>: +3 power, but costs 4 energy.</li></ul><p>Costs: 1–3 cost 1⚡, 4–6 cost 2⚡, 7–8 cost 3⚡, 9–10 cost 4⚡.</p>`,
  `<h3>Rivals & modes</h3><ul><li><b>Pip (Easy)</b> plays loose. <b>Sera (Rival)</b> hunts trump and pairs. <b>Master Orin</b> counters your strongest lane and saves Sovereigns.</li><li><b>Quick Duel</b>: 12 HP, 5 rounds. <b>Classic Duel</b>: 20 HP, 9 rounds. <b>Lantern Ladder</b>: win to climb to sharper rivals.</li></ul>
   <h3>Controls</h3><p>Click a card, then click a lane (or the Play button). Keys: 1–6 card, Q/W/E lane, Enter play, P pass, ←/→ change card, H help, M mute, Esc pause. The Hint button suggests a strong play.</p>`,
];

function showScreen(name) {
  els.screenTitle.hidden = name !== "title";
  els.screenTable.hidden = name !== "table";
  els.screenEnd.hidden = name !== "end";
  els.topbar.hidden = name === "title";
}

function renderAll() {
  if (!state) return;
  renderHud(state, els);
  renderTurnLabel(state, els, busy);
  renderRivalHand(state, els);
  renderPlayerHand(state, els, selectedCardId, pickCard);
  renderLanes(state, els, selectedCardId, chooseLane);
  const card = state.player.hand.find((c) => c.id === selectedCardId);
  els.btnPlayCard.disabled = !(card && selectedLane !== null && !busy && !paused && card.cost <= state.player.energy);
  els.btnPlayCard.textContent = card && selectedLane !== null ? `Play ${card.value} → ${LANE_NAMES[selectedLane]}` : "Play card";
}

function selectedCard() {
  return state ? state.player.hand.find((c) => c.id === selectedCardId) : null;
}

function pickCard(cardId) {
  if (!state || busy || paused || state.phase !== "playing") return;
  const card = state.player.hand.find((c) => c.id === cardId);
  if (!card) return;
  selectedCardId = selectedCardId === cardId ? null : cardId;
  sound.play("select");
  if (selectedCardId && card.cost > state.player.energy) {
    showMessage(els, `That card costs ${card.cost}⚡ — you have ${state.player.energy}⚡. Pick a cheaper card or pass.`);
  } else if (selectedCardId) {
    showMessage(els, `${card.value} of ${SUIT_BY_ID[card.suit].name} selected. Now click a lane${card.suit === state.trump ? " — trump gives +2!" : "."}`);
  } else {
    showMessage(els, "Pick a card, then a lane.");
  }
  renderAll();
}

function chooseLane(laneIndex) {
  if (!state || busy || paused || state.phase !== "playing") return;
  selectedLane = laneIndex;
  sound.play("click");
  if (selectedCardId) { confirmPlay(); return; }
  showMessage(els, `${LANE_NAMES[laneIndex]} chosen. Now pick a card to play there.`);
  renderAll();
}

function confirmPlay() {
  const card = selectedCard();
  if (!card || selectedLane === null || busy || paused) return;
  if (card.cost > state.player.energy) {
    showMessage(els, `Not enough energy: that card costs ${card.cost}⚡, you have ${state.player.energy}⚡.`);
    return;
  }
  const result = playCard(state, "player", card.id, selectedLane);
  if (!result) return;
  sound.play("play");
  selectedCardId = null;
  const laneCards = state.lanes[selectedLane].filter((e) => e.side === "player").map((e) => e.card);
  const combos = findCombos(laneCards);
  if (combos.length > 0) {
    const bonus = combos.reduce((n, c) => n + c.bonus, 0);
    state.stats.bestCombo = Math.max(state.stats.bestCombo, bonus);
    showBanner(els, `Combo! ${combos.map((c) => c.label).join(" · ")}`, "good");
    sound.play("combo");
  } else {
    showBanner(els, `You play ${card.value} ${SUIT_BY_ID[card.suit].name} → ${LANE_NAMES[selectedLane]}`, "info");
  }
  showMessage(els, result.drew ? "Herald! You draw a card." : "Played. Watch the rival's answer.");
  selectedLane = null;
  renderAll();
  afterAction();
}

function playerPass() {
  if (!state || busy || paused || state.phase !== "playing") return;
  passTurn(state, "player");
  sound.play("pass");
  selectedCardId = null;
  selectedLane = null;
  showBanner(els, "You pass — lanes resolve after the rival finishes.", "info");
  renderAll();
  afterAction();
}

function afterAction() {
  if (roundFinished(state)) { resolveAndContinue(); return; }
  if (canAct(state, "rival")) { rivalTurn(); return; }
  if (!canAct(state, "player")) { resolveAndContinue(); return; }
  showMessage(els, "Your play again — the rival cannot act.");
  renderAll();
}

function rivalTurn() {
  busy = true;
  renderAll();
  setTimeout(() => {
    if (!state || state.phase !== "playing") { busy = false; return; }
    const move = chooseAiMove(state);
    showMessage(els, describeAiIntent(state, move));
    if (move.type === "pass") {
      passTurn(state, "rival");
      sound.play("pass");
      showBanner(els, `${DIFFICULTIES[state.difficulty].rivalShort} passes.`, "info");
    } else {
      const result = playCard(state, "rival", move.cardId, move.laneIndex);
      sound.play("flip");
      if (result) {
        const laneCards = state.lanes[move.laneIndex].filter((e) => e.side === "rival").map((e) => e.card);
        const combos = findCombos(laneCards);
        if (combos.length > 0) {
          showBanner(els, `Rival combo! ${combos.map((c) => c.label).join(" · ")}`, "");
          sound.play("combo");
        } else {
          showBanner(els, `${DIFFICULTIES[state.difficulty].rivalShort} plays ${result.card.value} ${SUIT_BY_ID[result.card.suit].name} → ${LANE_NAMES[move.laneIndex]}`, "");
        }
      }
    }
    busy = false;
    renderAll();
    if (roundFinished(state)) { resolveAndContinue(); return; }
    if (!canAct(state, "player") && canAct(state, "rival")) { rivalTurn(); return; }
    if (!canAct(state, "player")) { resolveAndContinue(); return; }
    showMessage(els, "Your play. Trump lanes and combos win rounds — the Hint button can help.");
  }, 750);
}

function resolveAndContinue() {
  busy = true;
  const round = resolveRound(state);
  sound.play(round.playerDamage > round.rivalDamage ? "combo" : "damage");
  const summary = round.results.map((r) => {
    if (r.winner === "player") return `${LANE_NAMES[r.lane]}: you win ${r.player}–${r.rival} (−${r.damage} rival HP)`;
    if (r.winner === "rival") return `${LANE_NAMES[r.lane]}: rival wins ${r.rival}–${r.player} (−${r.damage} your HP)`;
    return `${LANE_NAMES[r.lane]}: tied ${r.player}–${r.rival}`;
  }).join(" · ");
  showBanner(els, `Round ${round.round} resolved!`, round.playerDamage >= round.rivalDamage ? "good" : "");
  showMessage(els, summary);
  renderAll();
  round.results.forEach((r) => { if (r.damage > 0) floatDamage(els, r.lane, `−${r.damage} HP`); });
  const winner = checkMatchEnd(state);
  setTimeout(() => {
    busy = false;
    if (winner) { endMatch(); return; }
    startNextRound(state);
    sound.play("deal");
    showBanner(els, `Round ${state.round} — trump is ${SUIT_BY_ID[state.trump].name}!`, "info");
    showMessage(els, state.firstPlayer === "rival" ? "The rival leads this round." : "You lead this round. Pick a card, then a lane.");
    selectedCardId = null;
    selectedLane = null;
    renderAll();
    if (state.firstPlayer === "rival" && canAct(state, "rival")) rivalTurn();
  }, 2100);
}

function endMatch() {
  const won = state.winner === "player";
  if (won) sessionStats.wins += 1; else sessionStats.losses += 1;
  sessionStats.bestCombo = Math.max(sessionStats.bestCombo, state.stats.bestCombo);
  if (state.mode === "ladder") {
    if (won) { ladderLevel += 1; sessionStats.ladderBest = Math.max(sessionStats.ladderBest, ladderLevel); }
    else ladderLevel = 0;
  }
  sound.play(won ? "win" : "lose");
  renderEndScreen(state, els, sessionStats);
  renderTitleStats(els, sessionStats);
  showScreen("end");
  els.status.textContent = won ? "Victory. You win the duel." : "Defeat. The rival wins the duel.";
}

function startMatch() {
  const mode = activeSegmentValue(els.modeSelect, "mode") || "classic";
  let difficulty = activeSegmentValue(els.difficultySelect, "difficulty") || "easy";
  if (mode !== "ladder") ladderLevel = 0;
  else difficulty = rivalForLadder(ladderLevel);
  const seed = (Date.now() % 2147483647) || 1;
  state = createMatch({ mode, difficulty, seed, ladderLevel });
  selectedCardId = null;
  selectedLane = null;
  busy = false;
  paused = false;
  showScreen("table");
  sound.play("deal");
  showBanner(els, `${MODES[mode].name} vs ${DIFFICULTIES[difficulty].rivalName} — trump is ${SUIT_BY_ID[state.trump].name}!`, "info");
  showMessage(els, "Pick a card, then a lane. Win lanes to deal damage. Need help? Press H.");
  renderAll();
}

function goTitle() {
  state = null;
  busy = false;
  paused = false;
  els.modalPause.hidden = true;
  renderTitleStats(els, sessionStats);
  showScreen("title");
}

function openHowto() {
  howtoPage = 0;
  renderHowto();
  els.modalHowto.hidden = false;
  sound.play("click");
}

function renderHowto() {
  els.howtoBody.innerHTML = HOWTO_PAGES[howtoPage];
  els.howtoPageLabel.textContent = `${howtoPage + 1} / ${HOWTO_PAGES.length}`;
  document.getElementById("btn-howto-prev").disabled = howtoPage === 0;
  document.getElementById("btn-howto-next").disabled = howtoPage === HOWTO_PAGES.length - 1;
}

function setSoundUi() {
  const label = sound.isMuted() ? "Sound: off" : "Sound: on";
  for (const id of ["btn-sound", "btn-table-sound"]) {
    const btn = document.getElementById(id);
    btn.textContent = label;
    btn.setAttribute("aria-pressed", sound.isMuted() ? "false" : "true");
  }
}

function toggleMute() {
  sound.setMuted(!sound.isMuted());
  setSoundUi();
  if (!sound.isMuted()) sound.play("click");
}

function useHint() {
  if (!state || busy || paused || state.phase !== "playing") return;
  const hint = suggestPlayerMove(state);
  if (!hint) { showMessage(els, "No affordable card — pass to resolve the round."); return; }
  selectedCardId = hint.cardId;
  selectedLane = hint.laneIndex;
  const card = selectedCard();
  sound.play("select");
  showBanner(els, `Hint: play ${card.value} ${SUIT_BY_ID[card.suit].name} → ${LANE_NAMES[hint.laneIndex]}`, "info");
  showMessage(els, "Hint selected — press Play card (or Enter) to confirm, or pick something else.");
  renderAll();
}

function wireControls() {
  bindSegmented(els.modeSelect, (data) => {
    els.modeDescription.textContent = modeDescription(data.mode);
    sound.play("click");
  });
  bindSegmented(els.difficultySelect, () => sound.play("click"));
  document.getElementById("btn-play").addEventListener("click", () => { sound.play("click"); startMatch(); });
  document.getElementById("btn-howto").addEventListener("click", openHowto);
  document.getElementById("btn-end-howto").addEventListener("click", openHowto);
  document.getElementById("btn-sound").addEventListener("click", toggleMute);
  document.getElementById("btn-table-sound").addEventListener("click", toggleMute);
  els.btnPlayCard.addEventListener("click", confirmPlay);
  document.getElementById("btn-pass").addEventListener("click", playerPass);
  document.getElementById("btn-hint").addEventListener("click", useHint);
  document.getElementById("btn-pause").addEventListener("click", () => { paused = true; els.modalPause.hidden = false; sound.play("click"); });
  document.getElementById("btn-resume").addEventListener("click", () => { paused = false; els.modalPause.hidden = true; renderAll(); });
  document.getElementById("btn-restart").addEventListener("click", () => { els.modalPause.hidden = true; paused = false; startMatch(); });
  document.getElementById("btn-concede").addEventListener("click", () => {
    els.modalPause.hidden = true;
    paused = false;
    if (state) { state.player.hp = 0; state.winner = "rival"; state.phase = "ended"; endMatch(); }
  });
  document.getElementById("btn-pause-title").addEventListener("click", goTitle);
  document.getElementById("btn-rematch").addEventListener("click", () => { sound.play("click"); startMatch(); });
  document.getElementById("btn-next-rival").addEventListener("click", () => { sound.play("click"); startMatch(); });
  document.getElementById("btn-end-title").addEventListener("click", goTitle);
  document.getElementById("btn-howto-prev").addEventListener("click", () => { howtoPage = Math.max(0, howtoPage - 1); renderHowto(); });
  document.getElementById("btn-howto-next").addEventListener("click", () => { howtoPage = Math.min(HOWTO_PAGES.length - 1, howtoPage + 1); renderHowto(); });
  document.getElementById("btn-howto-close").addEventListener("click", () => { els.modalHowto.hidden = true; });
  els.modalHowto.addEventListener("click", (event) => { if (event.target === els.modalHowto) els.modalHowto.hidden = true; });
  bindKeyboard({
    pickCardAt: (index) => { if (state && state.player.hand[index]) pickCard(state.player.hand[index].id); },
    chooseLane,
    confirmPlay,
    pass: playerPass,
    toggleHelp: () => { if (els.modalHowto.hidden) openHowto(); else els.modalHowto.hidden = true; },
    toggleMute,
    escape: () => {
      if (!els.modalHowto.hidden) els.modalHowto.hidden = true;
      else if (state && state.phase === "playing") { paused = !paused; els.modalPause.hidden = !paused; renderAll(); }
    },
    moveSelection: (delta) => {
      if (!state || state.player.hand.length === 0) return;
      const hand = state.player.hand;
      const current = hand.findIndex((c) => c.id === selectedCardId);
      const next = hand[(current + delta + hand.length) % hand.length] || hand[0];
      pickCard(next.id);
    },
  });
}

function bootShot(shot, seed) {
  if (shot === "title") { showScreen("title"); return; }
  state = buildShotState(shot, seed);
  if (shot === "table") {
    showScreen("table");
    showBanner(els, "Combo! Pair of 7s +3", "good");
    showMessage(els, "Trump is Ember (+2). Sera contests Tide Lane — counter with a Surge or a trump card!");
    renderAll();
    return;
  }
  sessionStats.wins = shot === "win" ? 3 : 2;
  sessionStats.losses = shot === "win" ? 1 : 3;
  sessionStats.bestCombo = 7;
  renderHud(state, els);
  renderTurnLabel(state, els, false);
  renderEndScreen(state, els, sessionStats);
  showScreen("end");
}

function boot() {
  wireControls();
  els.modeDescription.textContent = modeDescription("classic");
  renderTitleStats(els, sessionStats);
  setSoundUi();
  const { shot, seed } = readShotParams();
  if (shot) bootShot(shot, seed);
  else showScreen("title");
  window.__paperLanterns = { getState: () => state, startMatch, pickCard, chooseLane, confirmPlay, playerPass };
}

boot();
