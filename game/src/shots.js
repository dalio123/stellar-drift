// shots.js: Defines staged scenes for the judge
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_STARMAP, SCREEN_SYSTEM, SCREEN_PLANET, SCREEN_ECONOMY, EVENT_SYSTEM_JUMP, EVENT_PLANET_SCAN, EVENT_PLANET_DOCK, EVENT_TRADE } from './world.js';
import { generateGalaxy } from './galaxy.js';
import { createRandom } from './random.js';
import { createSystem } from './system.js';
import { createShip } from './ship.js';
import { createStarmap } from './starmap.js';
import { createPlanetDock, planetDockEnter } from './planetDock.js';
import { createEconomy } from './economy.js';
import { createHUD } from './hud.js';
import { createBackground, createTitleBackground } from './background.js';
import { createCodex } from './codex.js';
import { MAX_FUEL, DISCOVERY_VALUE_BASE, GALAXY } from './config.js';

function stageShot(name, world, seed) {
  const fixedSeed = seed || 1;
  const random = createRandom(fixedSeed);
  const galaxy = generateGalaxy(random);

  // Create a mock world state for the shot
  const startSystem = galaxy[0];
  const ship = createShip();
  ship.fuel = MAX_FUEL;
  ship.maxFuel = MAX_FUEL;
  ship.credits = 1250;
  ship.cargo = { iron: 12, copper: 5, gold: 2 };
  ship.score = 2840;
  ship.upgrades = { thrust: 1.5, tank: 1.5, scanner: 2.0, cargo: 1.5 };
  ship.maxFuel = MAX_FUEL * ship.upgrades.tank;
  ship.currentSystemId = startSystem.id;
  ship.system = startSystem;
  ship.x = 150;
  ship.y = -200;
  ship.angle = -Math.PI / 4;

  const currentSystem = createSystem(startSystem, fixedSeed);
  currentSystem.planets[0].isScanned = true;

  // Mark some systems as visited
  galaxy[0].isVisited = true;
  galaxy[1].isVisited = true;
  galaxy[5].isVisited = true;

  const mockState = {
    ship,
    galaxy,
    currentSystem: startSystem,
    discoveryLog: [
      { name: 'Prime-0-temperate', type: 'temperate', value: 45, resources: { iron: 3, copper: 2 }, system: 'System-0', timestamp: 1000 },
      { name: 'Prime-1-ocean', type: 'ocean', value: 38, resources: { copper: 4 }, system: 'System-0', timestamp: 2000 },
      { name: 'Nova-5-lava', type: 'lava', value: 52, resources: { gold: 1, crystal: 2 }, system: 'System-5', timestamp: 3000 },
    ],
    dockedPlanet: currentSystem.planets[0],
    tradeStation: currentSystem.tradeStation,
    starmapSelectedSystem: 5,
    starmapHoverSystem: -1,
  };

  let screen = SCREEN_TITLE;
  let bestScore = 0;
  let extra = {};

  switch (name) {
    case 'start':
      screen = SCREEN_TITLE;
      bestScore = 15420;
      extra = {
        titleBackground: createTitleBackground(fixedSeed),
      };
      break;

    case 'play':
    case 'system':
      screen = SCREEN_SYSTEM;
      bestScore = 15420;
      // Position ship near a planet
      const planet = currentSystem.planets[0];
      ship.x = planet.orbitX + 80;
      ship.y = planet.orbitY + 60;
      ship.canDock = true;
      ship.dockedPlanet = planet;

      extra = {
        systemView: currentSystem,
        starmap: createStarmap(),
        planetDock: createPlanetDock(),
        economy: createEconomy(),
        hud: createHUD(),
        background: createBackground(fixedSeed),
        titleBackground: createTitleBackground(fixedSeed),
        codex: createCodex(),
        camera: { x: ship.x, y: ship.y, zoom: 1 },
        input: { rotateLeft: false, rotateRight: false, thrust: false },
      };
      // Add some discovery log entries to codex
      extra.codex.entries = mockState.discoveryLog;
      break;

    case 'map':
      screen = SCREEN_STARMAP;
      bestScore = 15420;
      var starmap = createStarmap();
      // Frame a dense neighbourhood: centre between the start system and its
      // nearest neighbour so several systems read at a glance and the selected
      // jump is affordable (no INSUFFICIENT warning).
      var nearest = null;
      var nearestDist = Infinity;
      for (var gi = 0; gi < galaxy.length; gi++) {
        var sys = galaxy[gi];
        if (sys.id === startSystem.id) continue;
        var dx = sys.x - startSystem.x;
        var dy = sys.y - startSystem.y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < nearestDist) { nearestDist = dist; nearest = sys; }
      }
      var focus = nearest || galaxy[1];
      starmap.selectedSystemId = focus.id;
      starmap.hoverSystemId = -1;
      starmap.camera.x = startSystem.x;
      starmap.camera.y = startSystem.y;
      starmap.camera.zoom = 0.15;
      starmap.zoomTarget = 0.15;

      extra = {
        systemView: currentSystem,
        starmap,
        planetDock: createPlanetDock(),
        economy: createEconomy(),
        hud: createHUD(),
        background: createBackground(fixedSeed),
        titleBackground: createTitleBackground(fixedSeed),
        codex: createCodex(),
        camera: { x: ship.x, y: ship.y, zoom: 1 },
        input: { rotateLeft: false, rotateRight: false, thrust: false },
      };
      break;

    case 'planet':
      screen = SCREEN_PLANET;
      bestScore = 15420;
      const planetDock = createPlanetDock();
      const targetPlanet = currentSystem.planets[0];
      targetPlanet.isScanned = true;
      targetPlanet.resources = { iron: 15, copper: 8, gold: 2 };
      targetPlanet.resourceRichness = 4;
      targetPlanet.discoveryValue = 45;
      planetDockEnter(planetDock, targetPlanet, ship);
      planetDock.discoveryLog = mockState.discoveryLog;
      planetDock.mode = 1; // SCAN_COMPLETE
      planetDock.scanResults = { value: 45, resources: targetPlanet.resources, type: targetPlanet.type };

      extra = {
        systemView: currentSystem,
        starmap: createStarmap(),
        planetDock,
        economy: createEconomy(),
        hud: createHUD(),
        background: createBackground(fixedSeed),
        titleBackground: createTitleBackground(fixedSeed),
        codex: createCodex(),
        camera: { x: ship.x, y: ship.y, zoom: 1 },
        input: { rotateLeft: false, rotateRight: false, thrust: false },
      };
      break;

    case 'economy':
      screen = SCREEN_ECONOMY;
      bestScore = 15420;
      const economy = createEconomy();
      const tradeStation = currentSystem.tradeStation || {
        priceMultiplier: 1.0,
        fuelPrice: 8,
        upgrades: { thrust: 1500, tank: 1200, scanner: 1000, cargo: 800 },
        x: 200, y: 150,
      };
      economyEnter(economy, tradeStation, ship);

      extra = {
        systemView: currentSystem,
        starmap: createStarmap(),
        planetDock: createPlanetDock(),
        economy,
        hud: createHUD(),
        background: createBackground(fixedSeed),
        titleBackground: createTitleBackground(fixedSeed),
        codex: createCodex(),
        camera: { x: ship.x, y: ship.y, zoom: 1 },
        input: { rotateLeft: false, rotateRight: false, thrust: false },
      };
      break;

    case 'end':
      screen = SCREEN_OVER;
      bestScore = 15420;
      mockState.ship.score = 15420;
      extra = {
        systemView: currentSystem,
        starmap: createStarmap(),
        planetDock: createPlanetDock(),
        economy: createEconomy(),
        hud: createHUD(),
        background: createBackground(fixedSeed),
        titleBackground: createTitleBackground(fixedSeed),
        codex: createCodex(),
        camera: { x: 0, y: 0, zoom: 1 },
        input: { rotateLeft: false, rotateRight: false, thrust: false },
      };
      break;

    default:
      screen = SCREEN_TITLE;
  }

  mockState.screen = screen;
  return { screen, best: bestScore, extra, state: mockState };
}

export { stageShot };