# Paper Lanterns: Ember Duel

[![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/kampungamanah/card-game-b25/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/kampungamanah/card-game-b25/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

Two lantern-keepers. Three lanes. One deck of forty paper cards in four suits — flame, droplet, leaf and star. **Paper Lanterns: Ember Duel** is a complete, original card game for desktop and phone browsers: win lanes to dim the rival's lanterns, and never waste a Sovereign.

## Play it

Serve the `game/` folder with any static file server and open `index.html`, or simply open that file in Chrome. Everything runs offline: the art is hand-drawn inline SVG, the sounds are synthesized with WebAudio, and there are no downloads, fonts or libraries.

```sh
node serve.ts          # then open http://localhost:8080
```

To rebuild the make.fun hand-in (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## The duel

A match is a series of rounds. Each round:

1. **Trump rotates** — cards of the trump suit gain +2 power, shown with a gold TRUMP tag.
2. **Energy refreshes** to 7. Card costs are printed as orbs: values 1–3 cost 1, 4–6 cost 2, 7–8 cost 3, 9–10 cost 4.
3. **Alternate plays** — up to three cards each, placed into the Ember, Tide or Leaf lane. Passing is always legal; unplayed cards stay in hand.
4. **Lanes resolve** — higher power wins the lane and deals 2 damage, +1 per full 5 points of margin (max 5). Ties deal nothing.

Lane power is readable at a glance: card values, +2 per trump card, then combos — **pair +3**, **three of a suit +3**, **run of three +4** — plus lantern specials: **8 Surge** gains +2 when played second in a lane, **9 Herald** draws a card, **10 Sovereign** adds +3. First to 0 HP loses; if rounds run out, higher HP (then lanes won) takes the duel.

Strategy lives in the counters: hold a Surge until the rival commits, bait a Sovereign into a lane you have already abandoned, and remember the rival's intent line always tells you what they are building.

## Modes & rivals

| Mode | HP | Rounds | Feel |
| --- | --- | --- | --- |
| Quick Duel | 12 | 5 | Snappy, swingy |
| Classic Duel | 20 | 9 | The full duel |
| Lantern Ladder | 16 | 7 | Win to climb; each next rival is sharper and tougher |

| Rival | Difficulty | Behaviour |
| --- | --- | --- |
| Pip the Novice | Easy | Bright and loose; great for learning |
| Sera the Rival | Normal | Greedy lane maths; hunts trump and pairs |
| Master Orin | Hard | Counters your strongest lane, conserves energy, saves Sovereigns |

## Controls & features

- Mouse/touch: tap a card, tap a lane (or the Play button). Keyboard: `1–6` card, `Q/W/E` lane, `Enter` play, `P` pass, `←/→` change card, `H` help, `M` mute, `Esc` pause.
- Three-page illustrated tutorial, a Hint button that suggests a strong play, pause with restart/concede, rematch and ladder progression.
- Animated dealing, card flips, combo banners, floating damage, HP bars, and distinct win/defeat screens with match statistics (damage dealt, lanes won, best combo, all-time record).
- Fits short phone viewports (tested at 360×640, 360×700, 390×844 and desktop) with the full table — HUD, lanes, hand and controls — visible without scrolling.

## Code map

The game is split into single-purpose modules so the source outline reads like the design:

- `game/src/config.js` — suits (colour + shape), modes, rivals, balance constants, suit artwork
- `game/src/cards.js` — deck building, costs, combo detection, lane-power maths
- `game/src/engine.js` — match state, drawing, playing, round resolution, win checks
- `game/src/ai.js` — Pip/Sera/Orin decision-making, rival intent lines, player hints
- `game/src/render.js` — card, lane, HUD, title-stat and end-screen rendering
- `game/src/audio.js` — synthesized paper-thock, chime and fanfare sound kit
- `game/src/input.js` — keyboard controls and mode/rival pickers
- `game/src/shots.js` — deterministic `?shot=table|title|win|loss&seed=7` screenshot states
- `game/src/main.js` — boot, screen routing, turn sequencing
- `game/src/styles.css` — the bright paper-and-ink table, responsive to short viewports
- `main.ts` — make.fun hand-in: copies `game/` and `screenshots/`, writes `dossier.json` via `vendor/makefun-game.ts`

## License

MIT — see `LICENSE`. An original game: no commercial names, art, music or levels were copied.
