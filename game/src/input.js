// input.js — keyboard controls for Paper Lanterns: Ember Duel.
// 1-6 pick a card, Q/W/E choose a lane, Enter plays, P passes, H help, M mute.

export function bindKeyboard(handlers) {
  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (key >= "1" && key <= "6") { handlers.pickCardAt(Number(key) - 1); return; }
    if (key === "q") handlers.chooseLane(0);
    else if (key === "w") handlers.chooseLane(1);
    else if (key === "e") handlers.chooseLane(2);
    else if (key === "enter") handlers.confirmPlay();
    else if (key === "p") handlers.pass();
    else if (key === "h") handlers.toggleHelp();
    else if (key === "m") handlers.toggleMute();
    else if (key === "escape") handlers.escape();
    else if (key === "arrowleft") handlers.moveSelection(-1);
    else if (key === "arrowright") handlers.moveSelection(1);
  });
}

export function bindSegmented(container, onChange) {
  container.querySelectorAll(".segment").forEach((button) => {
    button.addEventListener("click", () => {
      container.querySelectorAll(".segment").forEach((b) => b.classList.toggle("is-active", b === button));
      onChange(button.dataset);
    });
  });
}

export function activeSegmentValue(container, key) {
  const active = container.querySelector(".segment.is-active");
  return active ? active.dataset[key] : null;
}
