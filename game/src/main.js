// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there.
// ?seed=N fixes the falling pattern. ?shot=start|play|map|system|planet|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, SAVE_KEY, SCREEN, STEP, MAX_FRAME, PALETTE } from './config.js';
import { createRandom } from './random.js';
import { createWorld, SCREEN_TITLE, SCREEN_PAUSED, SCREEN_OVER, SCREEN_STARMAP, SCREEN_SYSTEM, SCREEN_PLANET, SCREEN_ECONOMY, EVENT_OVER, EVENT_PLANET_DOCK, EVENT_TRADE } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_STARMAP, ACTION_DOCK, ACTION_BACK, ACTION_CODEX, ACTION_UP, ACTION_DOWN, createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { createStarmap, starmapHandleInput } from './starmap.js';

import { createSystem, systemUpdate } from './system.js';
import { createPlanetDock, planetDockEnter, planetDockExit, planetDockUpdate } from './planetDock.js';
import { createEconomy, TRADE_MODE, economyEnter, economyExit, economyUpdate } from './economy.js';
import { createHUD, hudUpdate, hudShowDiscovery } from './hud.js';
import { createBackground, backgroundUpdate, createTitleBackground, titleBackgroundUpdate } from './background.js';
import { createCodex, codexAddEntry, codexUpdate, codexDraw } from './codex.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');

const world = createWorld(createRandom(seed), seed);
const renderer = createRenderer(canvas);

// Game systems
const starmap = createStarmap();
const systemView = createSystem(world.state.ship.system, seed);
world.state.currentSystem = systemView;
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
      galaxyPlanets: state.galaxy.map(system => system.planets.map(planet => ({
        isScanned: Boolean(planet.isScanned),
        resources: planet.resources || null,
      }))),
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
  let pendingActions = 0;
  let pendingMouse = null;
  let saveTimer = 0;

  function announce(message) {
    status.textContent = message;
  }

  function resetRunViews() {
    Object.assign(systemView, createSystem(world.state.ship.system, seed));
    world.state.currentSystem = systemView;
    Object.assign(starmap, createStarmap());
    starmap.onJump = jumpToSystem;
    Object.assign(planetDock, createPlanetDock());
    Object.assign(economy, createEconomy());
    Object.assign(hud, createHUD());
    Object.assign(background, createBackground(seed));
    Object.assign(titleBackground, createTitleBackground(seed));
    Object.assign(codex, createCodex());
  }

  function loadSave(save) {
    if (!save || !save.shipPos || !save.upgrades || !Number.isInteger(save.currentSystemId)) return false;
    const ship = world.state.ship;
    ship.score = Number(save.score) || 0;
    ship.credits = Number(save.credits) || 0;
    ship.fuel = Math.max(0, Number(save.fuel) || 0);
    ship.cargo = save.cargo && typeof save.cargo === 'object' ? save.cargo : {};
    ship.upgrades = { thrust: 1, tank: 1, scanner: 1, cargo: 1, ...save.upgrades };
    ship.maxFuel = 100 * ship.upgrades.tank;
    ship.currentSystemId = save.currentSystemId;
    ship.x = Number(save.shipPos.x) || 0;
    ship.y = Number(save.shipPos.y) || 0;
    world.state.discoveryLog = Array.isArray(save.discoveryLog) ? save.discoveryLog : [];
    for (let i = 0; i < world.state.galaxy.length; i += 1) {
      world.state.galaxy[i].isVisited = Boolean(save.galaxyVisited?.[i]);
      world.state.galaxy[i].tradeStation = Boolean(save.galaxyTradeStations?.[i]);
      for (let j = 0; j < world.state.galaxy[i].planets.length; j += 1) {
        const savedPlanet = save.galaxyPlanets?.[i]?.[j];
        if (savedPlanet) {
          world.state.galaxy[i].planets[j].isScanned = Boolean(savedPlanet.isScanned);
          if (savedPlanet.resources) world.state.galaxy[i].planets[j].resources = { ...savedPlanet.resources };
        }
      }
    }
    ship.system = world.state.galaxy.find(system => system.id === save.currentSystemId) || world.state.galaxy[0];
    ship.currentSystemId = ship.system.id;
    world.state.currentSystem = ship.system;
    resetRunViews();
    codex.entries = world.state.discoveryLog.slice();
    return true;
  }

  function startGame() {
    const save = readSave();
    if (!save || save.seed !== seed || !loadSave(save)) {
      world.reset();
      resetRunViews();
      announce('New game started. Press M for starmap.');
    } else {
      announce('Game loaded. Press M for starmap.');
    }
    accumulator = 0;
    pendingActions = 0;
    screen = SCREEN_SYSTEM;
    world.state.screen = SCREEN_SYSTEM;
  }

  function endGame() {
    screen = SCREEN_OVER;
    world.state.screen = SCREEN_OVER;
    if (world.state.ship.score > best) {
      best = world.state.ship.score;
      saveBest(best);
    }
    announce(`Game over. Score ${world.state.ship.score}. Best ${best}. Press Space to restart.`);
    try { window.localStorage.removeItem(SAVE_KEY); } catch {}
  }

  function handleActions() {
    pendingActions |= input.takeActions();
    const actions = pendingActions;
    const mouseNow = input.getMouse();
    pendingMouse = {
      ...mouseNow,
      mouseClicked: mouseNow.mouseClicked || Boolean(pendingMouse?.mouseClicked),
      wheelDelta: mouseNow.wheelDelta || pendingMouse?.wheelDelta || 0,
    };

    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_SYSTEM) {
      pendingActions &= ~(ACTION_PAUSE | ACTION_BACK);
      screen = SCREEN_PAUSED;
      world.state.screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      pendingActions &= ~(ACTION_PAUSE | ACTION_CONFIRM | ACTION_BACK);
      screen = SCREEN_SYSTEM;
      world.state.screen = SCREEN_SYSTEM;
      announce('Playing.');
      return;
    }
    if (actions & ACTION_BACK && screen === SCREEN_STARMAP) {
      pendingActions &= ~(ACTION_BACK | ACTION_PAUSE);
      screen = SCREEN_SYSTEM;
      world.state.screen = SCREEN_SYSTEM;
      return;
    }
    if (actions & ACTION_BACK && screen === SCREEN_ECONOMY) {
      pendingActions &= ~(ACTION_BACK | ACTION_PAUSE);
      if (economy.mode !== TRADE_MODE.MAIN) {
        economy.mode = TRADE_MODE.MAIN;
        economy.selectedItem = 0;
      } else {
        screen = SCREEN_SYSTEM;
        world.state.screen = SCREEN_SYSTEM;
        economyExit(economy);
        world.state.tradeStation = null;
      }
      return;
    }
    if (screen === SCREEN_SYSTEM && actions & ACTION_STARMAP) {
      pendingActions &= ~ACTION_STARMAP;
      screen = SCREEN_STARMAP;
      world.state.screen = SCREEN_STARMAP;
      const current = world.state.ship.system;
      starmap.camera.x = current.x;
      starmap.camera.y = current.y;
      starmap.zoomTarget = 1;
      starmap.camera.zoom = 1;
      return;
    }
    if (screen === SCREEN_PLANET && actions & ACTION_BACK) {
      pendingActions &= ~(ACTION_BACK | ACTION_PAUSE);
      planetDockExit(planetDock);
      world.state.ship.isDocked = false;
      world.state.ship.dockedPlanet = null;
      world.state.dockedPlanet = null;
      screen = SCREEN_SYSTEM;
      world.state.screen = SCREEN_SYSTEM;
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      titleBackgroundUpdate(titleBackground, STEP);
      return;
    }

    const actions = pendingActions;
    pendingActions = 0;
    const mouse = pendingMouse || input.getMouse();
    pendingMouse = null;
    const held = input.getHeld();
    const inputObj = {
      rotateLeft: held.rotateLeft,
      rotateRight: held.rotateRight,
      thrust: held.thrust,
      dock: Boolean(actions & ACTION_DOCK),
      starmap: Boolean(actions & ACTION_STARMAP),
      back: Boolean(actions & ACTION_BACK),
      upPressed: Boolean(actions & ACTION_UP),
      downPressed: Boolean(actions & ACTION_DOWN),
      confirmPressed: Boolean(actions & ACTION_CONFIRM),
      mineKey: Boolean(actions & ACTION_DOCK),
      codexToggle: Boolean(actions & ACTION_CODEX),
      scrollUp: Boolean(actions & ACTION_UP),
      scrollDown: Boolean(actions & ACTION_DOWN),
    };

    if (screen === SCREEN_SYSTEM) systemUpdate(systemView, STEP);
    const events = world.step(STEP, inputObj, false);

    if (events & EVENT_PLANET_DOCK) {
      planetDockEnter(planetDock, world.state.dockedPlanet, world.state.ship);
      inputObj.mineKey = false;
      announce(`Docked at ${world.state.dockedPlanet.name}. Press SPACE to scan/mine.`);
    } else if (events & EVENT_TRADE) {
      economyEnter(economy, world.state.tradeStation, world.state.ship);
      announce('Trade station accessed.');
    }

    screen = world.state.screen;

    switch (screen) {
      case SCREEN_SYSTEM:
        backgroundUpdate(background, STEP, { x: world.state.ship.vx, y: world.state.ship.vy });
        hudUpdate(hud, STEP, world.state.ship, world);
        codexUpdate(codex, inputObj);
        break;

      case SCREEN_STARMAP:
        starmapHandleInput(starmap, { ...mouse, ...inputObj }, canvas, world);
        screen = world.state.screen;
        break;

      case SCREEN_PLANET:
        planetDockUpdate(planetDock, STEP, inputObj, world.state.ship, world);
        if (planetDock.mode === 1 && planetDock.scanResults && !planetDock.scanResults.announced) {
          codexAddEntry(codex, {
            name: planetDock.planet.name,
            type: planetDock.planet.type,
            value: planetDock.scanResults.value,
            resources: planetDock.planet.resources,
            system: world.state.ship.system.name,
            timestamp: Date.now(),
          });
          hudShowDiscovery(hud, planetDock.planet.name, planetDock.scanResults.value);
          planetDock.scanResults.announced = true;
        }
        break;

      case SCREEN_ECONOMY: {
        const econResult = economyUpdate(economy, STEP, inputObj, world.state.ship);
        if (econResult === 'exit') {
          economyExit(economy);
          world.state.tradeStation = null;
          screen = SCREEN_SYSTEM;
          world.state.screen = SCREEN_SYSTEM;
        }
        break;
      }
    }

    if (events & EVENT_OVER) endGame();

    saveTimer += STEP;
    if (saveTimer >= 5) {
      saveTimer = 0;
      saveGame();
    }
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
      saveGame();
      announce('Paused.');
    }
  });
  window.addEventListener('pagehide', saveGame);

  announce('Stellar Drift: Deep Field. Press Space to start. M for starmap.');
  requestAnimationFrame(frame);
}
function jumpToSystem(targetSystem, fuelCost) {
  const ship = world.state.ship;
  ship.fuel -= fuelCost;
  ship.currentSystemId = targetSystem.id;
  ship.system = targetSystem;
  world.state.currentSystem = systemView;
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
  targetSystem.isVisited = true;

  // Update starmap
  starmap.selectedSystemId = -1;
  world.state.screen = SCREEN_SYSTEM;

  saveGame();
}

if (shot) runShot(shot);
else runGame();