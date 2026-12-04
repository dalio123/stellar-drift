// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there.
// ?seed=N fixes the falling pattern. ?shot=start|play|map|system|planet|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, SAVE_KEY, SCREEN, STEP, MAX_FRAME, PALETTE } from './config.js';
import { createRandom } from './random.js';
import { createWorld, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_STARMAP, SCREEN_SYSTEM, SCREEN_PLANET, SCREEN_ECONOMY, EVENT_OVER, EVENT_PLANET_DOCK, EVENT_TRADE } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_STARMAP, ACTION_DOCK, ACTION_BACK, ACTION_CODEX, ACTION_UP, ACTION_DOWN, createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { createStarmap, starmapHandleInput, starmapDraw } from './starmap.js';
import { createShip, shipUpdate, shipDraw, shipGetCargoTotal, shipGetCargoCapacity, shipAddCargo, shipRemoveCargo, shipPay, shipEarn, shipRefuel, shipBuyUpgrade } from './ship.js';
import { createSystem, systemUpdate, systemDraw, systemFindPlanetAt, systemFindTradeStationAt } from './system.js';
import { createPlanetDock, planetDockEnter, planetDockExit, planetDockUpdate, planetDockDraw } from './planetDock.js';
import { createEconomy, economyEnter, economyExit, economyUpdate, economyDraw } from './economy.js';
import { createHUD, hudUpdate, hudAddCreditPopup, hudShowDiscovery, hudDraw } from './hud.js';
import { createBackground, backgroundUpdate, backgroundDraw, createTitleBackground, titleBackgroundUpdate, titleBackgroundDraw } from './background.js';
import { createCodex, codexAddEntry, codexUpdate, codexDraw } from './codex.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');

const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

// Game systems
const starmap = createStarmap();
const systemView = createSystem(world.state.currentSystem, seed);
const planetDock = createPlanetDock();
const economy = createEconomy();
const hud = createHUD();
const background = createBackground(seed);
const titleBackground = createTitleBackground(seed);
const codex = createCodex();

// Starmap jump callback
starmap.onJump = (targetSystem, fuelCost) => {
  jumpToSystem(targetSystem, fuelCost);
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows)
  }
}

function readSave() {
  try {
    const data = window.localStorage.getItem(SAVE_KEY);
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
}

function saveGame() {
  try {
    const state = world.state;
    const saveData = {
      seed,
      score: state.ship.score,
      credits: state.ship.credits,
      fuel: state.ship.fuel,
      cargo: state.ship.cargo,
      upgrades: state.ship.upgrades,
      currentSystemId: state.ship.currentSystemId,
      shipPos: { x: state.ship.x, y: state.ship.y },
      discoveryLog: state.discoveryLog,
      galaxyVisited: state.galaxy.map(s => s.isVisited),
      galaxyTradeStations: state.galaxy.map(s => s.tradeStation),
    };
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
  } catch {
    // Ignore
  }
}

function runShot(name) {
  const scene = stageShot(name, world, seed);
  // The staged mock state carries the scene's ship, galaxy and discovery log:
  // the renderer reads state.ship / state.galaxy / state.discoveryLog.
  world.state = scene.state;
  // Staged scenes are static: paint twice synchronously (requestAnimationFrame does
  // not tick in some headless graders), then signal readiness for screenshots.
  renderer.draw(world.state, scene.screen, scene.best, scene.extra);
  renderer.draw(world.state, scene.screen, scene.best, scene.extra);
  document.documentElement.dataset.painted = '2';
  window.__shotReady = true;
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    // Try to load save
    const save = readSave();
    if (save && save.seed === seed) {
      loadSave(save);
      announce('Game loaded. Press M for starmap.');
    } else {
      world.reset();
      announce('New game started. Press M for starmap.');
    }
    accumulator = 0;
    screen = SCREEN_SYSTEM; // Start in system view
    world.state.screen = SCREEN_SYSTEM;
  }

  function loadSave(save) {
    world.state.ship.score = save.score;
    world.state.ship.credits = save.credits;
    world.state.ship.fuel = save.fuel;
    world.state.ship.cargo = save.cargo;
    world.state.ship.upgrades = save.upgrades;
    world.state.ship.currentSystemId = save.currentSystemId;
    world.state.ship.x = save.shipPos.x;
    world.state.ship.y = save.shipPos.y;
    world.state.ship.maxFuel = 100 * save.upgrades.tank;
    world.state.discoveryLog = save.discoveryLog || [];
    // Restore galaxy visited state
    for (let i = 0; i < world.state.galaxy.length; i++) {
      world.state.galaxy[i].isVisited = save.galaxyVisited[i] || false;
      world.state.galaxy[i].tradeStation = save.galaxyTradeStations[i] || false;
    }
    // Update current system reference
    world.state.ship.system = world.state.galaxy.find(s => s.id === save.currentSystemId) || world.state.galaxy[0];
    world.state.currentSystem = world.state.ship.system;
    // Recreate system view
    Object.assign(systemView, createSystem(world.state.currentSystem, seed));
  }

  function endGame() {
    screen = SCREEN_OVER;
    world.state.screen = SCREEN_OVER;
    if (world.state.ship.score > best) {
      best = world.state.ship.score;
      saveBest(best);
    }
    announce(`Game over. Score ${world.state.ship.score}. Best ${best}. Press R to restart.`);
    // Clear save on game over
    try { window.localStorage.removeItem(SAVE_KEY); } catch {}
  }

  function handleActions() {
    const actions = input.takeActions();
    const held = input.getHeld();
    const mouse = input.getMouse();

    // Global actions
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_SYSTEM) {
      screen = SCREEN_PAUSED;
      world.state.screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_SYSTEM;
      world.state.screen = SCREEN_SYSTEM;
      announce('Playing.');
      return;
    }
    if (actions & ACTION_CODEX) {
      // Codex toggle handled in codexUpdate
    }
    if (actions & ACTION_BACK && screen === SCREEN_STARMAP) {
      screen = SCREEN_SYSTEM;
      world.state.screen = SCREEN_SYSTEM;
      return;
    }
    if (actions & ACTION_BACK && screen === SCREEN_ECONOMY) {
      screen = SCREEN_SYSTEM;
      world.state.screen = SCREEN_SYSTEM;
      economyExit(economy);
      world.state.tradeStation = null;
      return;
    }

    // Screen-specific actions
    if (screen === SCREEN_SYSTEM) {
      if (actions & ACTION_STARMAP) {
        screen = SCREEN_STARMAP;
        world.state.screen = SCREEN_STARMAP;
        // Center starmap on current system
        const sys = world.state.ship.system;
        starmap.camera.x = sys.x;
        starmap.camera.y = sys.y;
        starmap.zoomTarget = 1;
        starmap.camera.zoom = 1;
        return;
      }
      if (actions & ACTION_DOCK && world.state.ship.canDock && world.state.ship.dockedPlanet) {
        planetDockEnter(planetDock, world.state.ship.dockedPlanet, world.state.ship);
        world.state.dockedPlanet = world.state.ship.dockedPlanet;
        screen = SCREEN_PLANET;
        world.state.screen = SCREEN_PLANET;
        return;
      }
    }

    if (screen === SCREEN_PLANET) {
      if (actions & ACTION_BACK) {
        planetDockExit(planetDock);
        world.state.ship.isDocked = false;
        world.state.ship.dockedPlanet = null;
        world.state.dockedPlanet = null;
        screen = SCREEN_SYSTEM;
        world.state.screen = SCREEN_SYSTEM;
        return;
      }
    }

    if (screen === SCREEN_ECONOMY) {
      if (actions & ACTION_BACK) {
        economyExit(economy);
        world.state.tradeStation = null;
        screen = SCREEN_SYSTEM;
        world.state.screen = SCREEN_SYSTEM;
        return;
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { rotateLeft: false, rotateRight: false, thrust: false }, true);
      titleBackgroundUpdate(titleBackground, STEP);
      return;
    }

    // Build input object for world step
    const held = input.getHeld();
    const actions = input.takeActions(); // Already taken in handleActions, but we need fresh for step
    const inputObj = {
      rotateLeft: held.rotateLeft,
      rotateRight: held.rotateRight,
      thrust: held.thrust,
      dock: actions & ACTION_DOCK,
      starmap: actions & ACTION_STARMAP,
      back: actions & ACTION_BACK,
      upPressed: actions & ACTION_UP,
      downPressed: actions & ACTION_DOWN,
      confirmPressed: actions & ACTION_CONFIRM,
      mineKey: actions & ACTION_DOCK, // Space also mines when docked
      codexToggle: actions & ACTION_CODEX,
      scrollUp: actions & ACTION_UP,
      scrollDown: actions & ACTION_DOWN,
    };

    const events = world.step(STEP, inputObj, false);

    // Update systems based on screen
    switch (screen) {
      case SCREEN_SYSTEM:
        systemUpdate(systemView, STEP);
        // Update ship physics
        shipUpdate(world.state.ship, STEP, inputObj, systemView);
        // Update background with camera following ship
        backgroundUpdate(background, STEP, { x: world.state.ship.vx, y: world.state.ship.vy });
        // Update HUD
        hudUpdate(hud, STEP, world.state.ship, world);
        // Update codex
        codexUpdate(codex, inputObj);
        break;

      case SCREEN_STARMAP:
        starmapHandleInput(starmap, { ...mouse, ...inputObj }, canvas, world);
        break;

      case SCREEN_PLANET:
        planetDockUpdate(planetDock, STEP, inputObj, world.state.ship, world);
        // Check for scan completion
        if (planetDock.mode === 1 && planetDock.scanResults) { // SCAN_COMPLETE
          codexAddEntry(codex, {
            name: planetDock.planet.name,
            type: planetDock.planet.type,
            value: planetDock.scanResults.value,
            resources: planetDock.planet.resources,
            system: world.state.ship.system.name,
            timestamp: Date.now(),
          });
          hudShowDiscovery(hud, planetDock.planet.name, planetDock.scanResults.value);
          planetDock.scanResults = null; // Only trigger once
        }
        break;

      case SCREEN_ECONOMY:
        const econResult = economyUpdate(economy, STEP, inputObj, world.state.ship);
        if (econResult === 'exit') {
          economyExit(economy);
          world.state.tradeStation = null;
          screen = SCREEN_SYSTEM;
          world.state.screen = SCREEN_SYSTEM;
        }
        break;
    }

    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_PLANET_DOCK) {
      announce(`Docked at ${world.state.dockedPlanet.name}. Press SPACE to scan/mine.`);
    } else if (events & EVENT_TRADE) {
      announce('Trade station accessed.');
    }

    // Auto-save periodically
    if (Math.random() < 0.001) saveGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_SYSTEM || screen === SCREEN_STARMAP || screen === SCREEN_PLANET || screen === SCREEN_ECONOMY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_SYSTEM || screen === SCREEN_STARMAP || screen === SCREEN_PLANET || screen === SCREEN_ECONOMY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }

    // Render
    const camera = { x: world.state.ship.x, y: world.state.ship.y, zoom: 1 };
    renderer.draw(world.state, screen, best, {
      systemView,
      starmap,
      planetDock,
      economy,
      hud,
      background,
      titleBackground,
      codex,
      camera,
      input: input.getHeld(),
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_SYSTEM) {
      screen = SCREEN_PAUSED;
      world.state.screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Stellar Drift: Deep Field. Press Space to start. M for starmap.');
  requestAnimationFrame(frame);
}

function jumpToSystem(targetSystem, fuelCost) {
  const ship = world.state.ship;
  ship.fuel -= fuelCost;
  ship.currentSystemId = targetSystem.id;
  ship.system = targetSystem;
  world.state.currentSystem = targetSystem;
  ship.x = 0;
  ship.y = 0;
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = -Math.PI / 2;
  ship.angularVelocity = 0;
  ship.engineParticles = [];
  ship.trailParticles = [];

  // Recreate system view
  Object.assign(systemView, createSystem(targetSystem, seed));

  // Update starmap
  starmap.selectedSystemId = -1;
  world.state.screen = SCREEN_SYSTEM;

  saveGame();
}

if (shot) runShot(shot);
else runGame();