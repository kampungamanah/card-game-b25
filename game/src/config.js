// config.js — Paper Lanterns: Ember Duel static data: suits, modes, rivals, balance.
// Every suit is told apart by colour AND shape (flame, droplet, leaf, star), never text alone.

export const SUITS = [
  { id: "ember", name: "Ember", color: "#d94f1e", shape: "flame" },
  { id: "tide", name: "Tide", color: "#14748f", shape: "droplet" },
  { id: "leaf", name: "Leaf", color: "#3f8f3a", shape: "leaf" },
  { id: "star", name: "Star", color: "#7b4fa6", shape: "star" },
];

export const SUIT_BY_ID = Object.fromEntries(SUITS.map((s) => [s.id, s]));

export const MODES = {
  quick: {
    id: "quick",
    name: "Quick Duel",
    hp: 12,
    maxRounds: 5,
    description: "Quick Duel: 12 HP, up to 5 rounds. A snappy lantern duel — first to dim the rival wins.",
  },
  classic: {
    id: "classic",
    name: "Classic Duel",
    hp: 20,
    maxRounds: 9,
    description: "Classic Duel: 20 HP, up to 9 rounds. Win two of three lanes each round to deal damage.",
  },
  ladder: {
    id: "ladder",
    name: "Lantern Ladder",
    hp: 16,
    maxRounds: 7,
    description: "Lantern Ladder: win to climb. Each rival you beat makes the next one sharper. How high can your lanterns climb?",
  },
};

export const DIFFICULTIES = {
  easy: {
    id: "easy",
    rivalName: "Pip the Novice",
    rivalShort: "Pip",
    avatar: "P",
    blurb: "Pip plays bright and loose — perfect for learning the lanes.",
  },
  normal: {
    id: "normal",
    rivalName: "Sera the Rival",
    rivalShort: "Sera",
    avatar: "S",
    blurb: "Sera hunts trump lanes and pairs. Read her plays and counter them.",
  },
  hard: {
    id: "hard",
    rivalName: "Master Orin",
    rivalShort: "Orin",
    avatar: "O",
    blurb: "Orin saves Sovereigns, counters your strongest lane, and wastes nothing.",
  },
};

export const BALANCE = {
  handSize: 5,
  maxHand: 6,
  playsPerRound: 3,
  energyPerRound: 7,
  trumpBonus: 2,
  pairBonus: 3,
  flushBonus: 3,
  runBonus: 4,
  surgeBonus: 2,
  sovereignBonus: 3,
  laneBaseDamage: 2,
  laneMarginStep: 5,
  maxLaneDamage: 5,
};

export const LANE_NAMES = ["Ember Lane", "Tide Lane", "Leaf Lane"];
export const LANE_KEYS = ["Q", "W", "E"];

export function suitSvg(suitId, sizeClass = "") {
  const suit = SUIT_BY_ID[suitId] || SUITS[0];
  const paths = {
    flame: "M50 4 C58 22 76 30 76 54 C76 74 64 88 50 88 C36 88 24 74 24 54 C24 40 34 30 40 20 C42 30 46 34 50 36 C46 24 47 12 50 4 Z",
    droplet: "M50 4 C62 26 80 44 80 62 C80 80 66 92 50 92 C34 92 20 80 20 62 C20 44 38 26 50 4 Z",
    leaf: "M82 14 C40 18 16 44 14 84 C54 82 80 56 82 14 Z M22 78 C34 56 52 38 74 24",
    star: "M50 4 L61 36 L95 37 L68 58 L78 92 L50 72 L22 92 L32 58 L5 37 L39 36 Z",
  };
  const d = paths[suit.shape] || paths.flame;
  return `<svg class="${sizeClass}" viewBox="0 0 100 100" role="img" aria-label="${suit.name} suit" fill="currentColor"><path d="${d}"></path></svg>`;
}

export function modeDescription(modeId) {
  return (MODES[modeId] || MODES.classic).description;
}
