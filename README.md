# BotArena — replayable sealed-bid duels for autonomous bots

[![make.fun bounty](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/mrzaepudin40/botarena-sealed-bid-duel-lab/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/mrzaepudin40/botarena-sealed-bid-duel-lab/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

![BotArena live duel](screenshots/1-arena-live-duel.jpg)

![License: MIT](https://img.shields.io/badge/license-MIT-green)
![Offline](https://img.shields.io/badge/offline-no%20network-blue)
![Deterministic](https://img.shields.io/badge/deterministic-seed%20%2B%20log%20hash-purple)

Two autonomous bot strategies duel over **30 delivery orders**. Each order
needs **1–5 capacity units** and has a **price ceiling of 8–28 points**.
Each bot starts with **24 capacity units**. On every order both bots see the
order size, the ceiling and their own remaining capacity, and hand in one
**hidden integer bid — or pass**. A bid is valid only **above the bot's cost
(3 points per unit)** and **not above the ceiling**, with enough capacity
left. The **lowest valid bid wins**; equal bids go to the fixed seat
priority (**seat A wins ties**). The winner spends the capacity and earns
**bid − cost**. An order with no valid bid goes to nobody. The same 30
orders are then **played again with the seats swapped** (capacity reset to
24); the higher total wins, equal totals draw.

## Open the app

No build step, no network, no dependencies. Serve the folder with any
static server and open `game/index.html` in desktop Chrome:

```sh
node serve.ts          # then open http://localhost:4173/game/
# or: python3 -m http.server 4173
```

## The five screens

1. **Arena / live duel** — choose bot A, bot B and a seed; play order by
   order with both sealed bids revealed, the winner, capacity pips and the
   running score. Play, pause, step forward and back, speed control,
   60-order timeline (both legs) and a running-score chart.
2. **Replay** — reopen any finished duel from its seed and step through
   every order; each step explains why the order was won or lost. The seed
   and the short duel-log hash are shown in large type.
3. **Leaderboard** — round-robin of all built-in bots: every pair, both
   seat orders, 8 seeds, with wins / draws / losses, league points
   (3 per win, 1 per draw), average score and a head-to-head matrix.
4. **Version comparison** — bot version X vs version Y against the same
   three opponents on the same seeds: totals, the difference, and the list
   of orders where the result changed.
5. **Developer page** — the bot interface, a slider-based bot builder that
   adds your bot to the roster and leaderboard, and JSON export / import of
   a full duel log (import verifies the log hash before replaying).

## Built-in bots (deterministic)

**Sprint** (volume, bids cost + 1) · **Marge** (margin, 55% of headroom) ·
**Taktik** (adapts to remaining capacity and orders left) · **Zufall-fix**
(seeded pseudo-random) · **Sniper** (rich orders only) · **Guardian**
(saves capacity for late) · **Undercutter** (small orders, cheapest bid) ·
**Banker** (minimum +4 profit).

## The bot interface

A bot is a JavaScript function (or module) that receives the visible state
and returns a bid or pass:

```js
function myBot(state) {
  // state.seed, state.orderIndex (0..29), state.ordersLeft,
  // state.size (1..5), state.ceiling (8..28), state.cost (3 * size),
  // state.capacityLeft (starts 24), state.ownScore, state.seat ("A"/"B")
  if (state.ceiling <= state.cost) return null; // pass
  return state.cost + 1; // hidden integer bid
}
```

## How to add a bot

Push `{ id, name, style, color, glyph, bid }` into `BUILTIN_BOTS` in
`game/src/builtin-bots-sprint-marge-taktik.js`, or use the Developer page's
sliders at runtime. Keep it deterministic: same state in, same bid out.

## Determinism

The same seed and the same two bots always produce exactly the same duel
log. The replay screen shows the seed and a 12-hex-digit hash of the log;
exported JSON carries both, and import refuses a log whose hash no longer
matches its contents.

## Tests and hand-in

```sh
node --test tests/engine.test.mjs   # rules, determinism, seat swap, JSON
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes game/, screenshots/, dossier.json
```

MIT licensed — see `LICENSE`. No real money, tokens, wallets, sign-in,
tracking or network requests anywhere in the app.
