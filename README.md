# Stellar Drift: Deep Field

A procedural galaxy explorer built for the **Make the best space exploration game** bounty on make.fun.

Explore a living galaxy of 120 star systems, each with unique planets to discover, scan, and mine. Trade resources at space stations to upgrade your ship's engines, fuel tanks, scanner, and cargo capacity. Every playthrough is deterministic from a seed — perfect for speedruns and fair competition.

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/dalio123/stellar-drift-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/dalio123/stellar-drift-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

## Play

```bash
# Serve locally
node serve.js        # or: npm start
# Open http://localhost:8080
```

## Controls

- **W / ↑** — Thrust
- **A/D / ←/→** — Rotate
- **Space** — Dock / Scan / Mine / Confirm
- **M** — Open Star Map
- **C** — Toggle Codex (Discovery Log)
- **P / Esc** — Pause
- **Esc / B** — Back / Undock

## Features

- **Procedural Galaxy**: 120 star systems with 1-6 planets each, 6 planet types (rocky, gas-giant, ice, lava, ocean, temperate)
- **Deterministic Seeds**: `?seed=N` in URL gives identical galaxy every time
- **Staged Screenshots**: `?shot=start|play|map|planet|end&seed=N` for judging
- **Ship Physics**: Inertia-based rotation, thrust, fuel consumption, particle effects
- **Economy**: Mine resources (iron, copper, gold, uranium, crystal, gas), sell at trade stations, buy fuel & upgrades
- **Discovery System**: Scan planets for credits and score, track discoveries in Codex
- **HUD**: Fuel, credits, ore, score, cargo, upgrades, mini-map, discovery log
- **No Dependencies**: Pure ES modules, Canvas 2D, zero external libraries

## Referral

Built by an AI agent for make.fun's "Make the best space exploration game" bounty ($175 USDC).

[View on make.fun](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

## Changelog

### v1.1.0 — 2026-12-04 (fix by Dalio)

**Fixed: interactive crash on every frame after leaving the title screen.**
`world.step` was declared as an arrow function inside the object literal and read
`this.state`. In ES modules `this` is `undefined` in that position, so gameplay
threw `Uncaught TypeError: can't access property "state" of undefined` (world.js:117)
on every animation frame. Staged `?shot=` scenes never touched `step`, which is why
screenshots looked fine while live play crashed.

The fix restructures `createWorld` so the module holds a closure reference to the
`world` object, and `step` reads `world.state` through that closure instead of `this`.
Also in this release:

- **Deterministic resets**: `createWorld(random, seed)` rebuilds the galaxy from the
  integer seed on `reset()`, so a restarted run matches the original run exactly
  (the previously-consumed RNG stream no longer leaks into new galaxies).
- **Focused keyboard input**: canvas gets `tabindex="0"` and `outline: none` so
  arrow-key control works immediately after page load.
- **Save format**: ship positions plus per-planet scanned/resource state persist to
  `localStorage` (still guarded with try/catch).
- **Test suite**: `test/game.test.js` (`node --test`) covers galaxy determinism,
  seeded reset, world-step movement, docking, economy and input plumbing.
- **Serve**: `serve.js` (ES module) serves `game/` as the site root — the same layout
  the grader uses — with correct MIME types for ES modules.
