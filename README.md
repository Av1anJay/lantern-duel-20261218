# Lantern Duel — Festival of Four Suits

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Av1anJay/lantern-duel-20261218/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/Av1anJay/lantern-duel-20261218)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Av1anJay/lantern-duel-20261218/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000/Av1anJay/lantern-duel-20261218)

A lane card battler on a festival-night table. Four suits — **Ember** (flame),
**Tide** (wave), **Gale** (spiral) and **Stone** (diamond) — 24 original cards,
three lanes, and a rival who plays back. Pure static HTML/canvas: no libraries,
no image or audio files, nothing fetched. Every card face, portrait, lantern
and sound effect is generated in code (vector art + WebAudio synthesis), and
the whole game runs offline in a desktop browser at 1280×720, CSS-scaled to
fit the window.

## How to play

- Both heroes start with a life total (you: 20). Reduce the rival to 0 first.
- Each round your **lanterns** (energy) refill and grow, up to 8, and you draw
  a card. Click a card in your hand, then click an empty lane to play it —
  playing a card costs lanterns equal to the number on its lantern badge.
- Press **End Turn**: the rival plays their hand (face-down along the top,
  flipping as cards land), then every lane clashes. Cards facing each other
  fight; a card with no opponent strikes the opposing hero directly.
- Surviving cards stay in their lane and clash again next round, so board
  control compounds. If a deck runs out, fatigue damage grows each draw.

### Keywords

| Keyword | Effect |
| --- | --- |
| **Shield** | Blocks the first hit it takes. |
| **Swift** | Strikes first in its lane — a kill prevents the counter-hit. |
| **Splash** | When it strikes, neighbouring enemy cards take 2. |
| **Drain** | Damage it deals heals your hero. |
| **Surge** | +2 Attack when played. |
| **Guard** | Neighbouring allies take 1 less damage. |
| **Rally** | When played, neighbouring allies gain +1 Attack. |
| **Mend** | When played, heal your hero for 3. |

Cards show cost (lantern, top-left), Attack (red badge) and Health (green
badge), suit glyph, rarity frame (silver / gold / violet for common / rare /
epic) and their keyword text right on the card.

## Modes

- **Quick Duel** — one duel against a festival challenger at Novice, Adept or
  Master difficulty (AI quality, deck strength and rival life all scale).
- **Festival Ladder** — five named rivals with portraits and themed decks:
  Pip the Lantern Apprentice, Maren the Tide Caller, Boro the Stone Warden,
  Sable the Ember Dancer, and The Lantern Keeper. Beating one unlocks the
  next; progress, win/loss record, fastest win and mute preference are saved
  in `localStorage`.
- **Card Gallery** — browse all 24 cards, filterable by suit.
- **How to Play** — rules, keyword glossary and controls (also available
  mid-duel).

In a duel you can pause, restart, mute and open help from the top-right
buttons. The AI values clean kills, surviving trades, hero pressure and
lethal, protects its Drain cards, puts Guard in the middle lane, and makes
difficulty-appropriate mistakes.

## Controls

- **Mouse / touch:** click a hand card, then click a lane. Click End Turn.
- **Keyboard:** `1`–`8` select a hand card, `←`/`→` choose a lane, `Enter`
  plays, `Space`/`E` ends the turn, `H` help, `M` mute, `Esc` pause/deselect.
- `?seed=N` makes the shuffle and AI reproducible.

## Running locally

```sh
node serve.ts          # serves game/ at http://localhost:8080
```

Node 22, standard library only — no install, no build step. Or open
`game/index.html` through any static file server.

## Building the submission dossier

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` into `out/` and writes
`out/dossier.json` with the vendored make.fun library in `vendor/`.

## Layout

```
game/index.html        page shell (canvas + status line)
game/src/cards.js      suits, keywords, the 24-card pool, rivals, deck building, seeded RNG
game/src/art.js        all vector art: backdrop, lanterns, card faces/backs, portraits, motifs
game/src/audio.js      synthesized WebAudio sound effects
game/src/main.js       scenes (title/ladder/gallery/help/duel), duel engine, AI, input, effects
screenshots/           1-cover.jpg (mid-battle), 2-title.jpg, 3-victory.jpg, 4-defeat.jpg
shots.json             staged ?shot= states the screenshots were captured from
main.ts / serve.ts     kit entry point and local static server (unchanged from the starter)
vendor/makefun-game.ts vendored make.fun dossier library (unchanged from the kit)
```
