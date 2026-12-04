# Stellar Drift: Deep Field

A procedural galaxy explorer built for the **Make the best space exploration game** bounty on make.fun.

Explore a living galaxy of 120 star systems, each with unique planets to discover, scan, and mine. Trade resources at space stations to upgrade your ship's engines, fuel tanks, scanner, and cargo capacity. Every playthrough is deterministic from a seed — perfect for speedruns and fair competition.

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/dalio123/stellar-drift-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/dalio123/stellar-drift-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

## Play

```bash
# Serve locally
node serve.ts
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
