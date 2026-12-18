// audio.js — tiny WebAudio sound kit for Paper Lanterns: Ember Duel.
// No audio files: every sound is synthesized (paper thock, chime, fanfare).

export function createSoundKit() {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  }

  function tone(freq, start, duration, type = "sine", gainValue = 0.16) {
    const ac = ensureContext();
    if (!ac || muted) return;
    if (ac.state === "suspended") ac.resume();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime + start);
    gain.gain.setValueAtTime(gainValue, ac.currentTime + start);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + start + duration);
    osc.connect(gain).connect(ac.destination);
    osc.start(ac.currentTime + start);
    osc.stop(ac.currentTime + start + duration + 0.02);
  }

  function thock(start = 0) {
    const ac = ensureContext();
    if (!ac || muted) return;
    if (ac.state === "suspended") ac.resume();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(180, ac.currentTime + start);
    osc.frequency.exponentialRampToValueAtTime(70, ac.currentTime + start + 0.09);
    gain.gain.setValueAtTime(0.28, ac.currentTime + start);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + start + 0.11);
    osc.connect(gain).connect(ac.destination);
    osc.start(ac.currentTime + start);
    osc.stop(ac.currentTime + start + 0.13);
  }

  return {
    play(name) {
      if (muted) return;
      try {
        if (name === "select") tone(620, 0, 0.07, "sine", 0.08);
        else if (name === "deal") { thock(0); thock(0.07); thock(0.14); }
        else if (name === "play") thock(0);
        else if (name === "flip") tone(880, 0, 0.06, "triangle", 0.1);
        else if (name === "combo") { tone(660, 0, 0.12); tone(880, 0.08, 0.14); tone(1100, 0.16, 0.18); }
        else if (name === "damage") { tone(220, 0, 0.16, "sawtooth", 0.12); tone(160, 0.08, 0.2, "sawtooth", 0.1); }
        else if (name === "win") { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.11, 0.3, "triangle", 0.18)); }
        else if (name === "lose") { [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.13, 0.3, "triangle", 0.15)); }
        else if (name === "click") tone(500, 0, 0.05, "sine", 0.07);
        else if (name === "pass") tone(340, 0, 0.09, "sine", 0.08);
      } catch (err) { /* sound is decoration; never break the game for it */ }
    },
    setMuted(value) { muted = Boolean(value); },
    isMuted() { return muted; },
  };
}
