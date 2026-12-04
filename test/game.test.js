import test from 'node:test';
import assert from 'node:assert/strict';
import { createRandom } from '../game/src/random.js';
import { createWorld, EVENT_PLANET_DOCK, SCREEN_PLANET, SCREEN_SYSTEM } from '../game/src/world.js';
import { generateGalaxy } from '../game/src/galaxy.js';
import { createSystem } from '../game/src/system.js';
import { createPlanetDock, planetDockEnter, planetDockUpdate, PLANET_SCREEN_MODE } from '../game/src/planetDock.js';
import { createShip, shipAddCargo, shipBuyUpgrade, shipGetCargoTotal } from '../game/src/ship.js';
import { createEconomy, TRADE_MODE, economyEnter, economyUpdate } from '../game/src/economy.js';
import { createInput, ACTION_PAUSE, ACTION_BACK, ACTION_UP } from '../game/src/input.js';

test('galaxy generation is deterministic and contains 120 systems', () => {
  const first = generateGalaxy(createRandom(123456));
  const second = generateGalaxy(createRandom(123456));
  const other = generateGalaxy(createRandom(123457));
  assert.equal(first.length, 120);
  assert.deepEqual(first, second);
  assert.notDeepEqual(first, other);
  assert.ok(first.every(system => system.planets.length >= 1 && system.planets.length <= 6));
});

test('world reset restores the seeded starting state', () => {
  const world = createWorld(createRandom(99), 99);
  const firstGalaxy = world.state.galaxy.map(system => ({ id: system.id, x: system.x, y: system.y }));
  world.state.ship.credits = 900;
  world.state.ship.score = 250;
  world.state.ship.fuel = 3;
  world.reset();
  assert.equal(world.state.ship.credits, 0);
  assert.equal(world.state.ship.score, 0);
  assert.equal(world.state.ship.fuel, 100);
  assert.deepEqual(world.state.galaxy.map(system => ({ id: system.id, x: system.x, y: system.y })), firstGalaxy);
});

test('world step updates movement and releases rotation input', () => {
  const world = createWorld(createRandom(7), 7);
  const view = createSystem(world.state.ship.system, 7);
  world.state.currentSystem = view;
  world.state.screen = SCREEN_SYSTEM;
  const ship = world.state.ship;
  world.step(1 / 60, { rotateLeft: true, rotateRight: false, thrust: true }, false);
  assert.ok(ship.vx * ship.vx + ship.vy * ship.vy > 0);
  assert.equal(ship.rotatingLeft, true);
  world.step(1 / 60, { rotateLeft: false, rotateRight: false, thrust: false }, false);
  assert.equal(ship.rotatingLeft, false);
  assert.equal(ship.thrusting, false);
});

test('planet docking is reachable and switches the world screen', () => {
  const world = createWorld(createRandom(22), 22);
  const view = createSystem(world.state.ship.system, 22);
  world.state.currentSystem = view;
  world.state.screen = SCREEN_SYSTEM;
  const planet = view.planets[0];
  const radius = planet.size * 5;
  world.state.ship.x = planet.orbitX + radius + 20;
  world.state.ship.y = planet.orbitY;
  const firstStep = world.step(1 / 60, { rotateLeft: false, rotateRight: false, thrust: false, dock: false }, false);
  assert.equal(firstStep, 0);
  assert.equal(world.state.ship.canDock, true);
  const dockEvent = world.step(1 / 60, { rotateLeft: false, rotateRight: false, thrust: false, dock: true }, false);
  assert.equal(dockEvent, EVENT_PLANET_DOCK);
  assert.equal(world.state.screen, SCREEN_PLANET);
});

test('scanning awards score and mining returns to the docked state', () => {
  const world = createWorld(createRandom(42), 42);
  const view = createSystem(world.state.ship.system, 42);
  world.state.currentSystem = view;
  const ship = world.state.ship;
  const dock = createPlanetDock();
  planetDockEnter(dock, view.planets[0], ship);
  for (let i = 0; i < 40; i += 1) {
    planetDockUpdate(dock, 0.1, { mineKey: false }, ship, world);
  }
  assert.equal(dock.mode, PLANET_SCREEN_MODE.SCAN_COMPLETE);
  assert.ok(ship.score > 0);
  assert.equal(world.state.discoveryLog.length, 1);
  planetDockUpdate(dock, 1 / 60, { mineKey: true }, ship, world);
  assert.equal(dock.mode, PLANET_SCREEN_MODE.MINING);
  for (let i = 0; i < 60 && dock.mode === PLANET_SCREEN_MODE.MINING; i += 1) {
    planetDockUpdate(dock, 0.1, { mineKey: false }, ship, world);
  }
  assert.equal(dock.mode, PLANET_SCREEN_MODE.DOCKED);
  assert.ok(shipGetCargoTotal(ship) > 0);
  const savedPlanet = world.state.ship.system.planets.find(entry => entry.name === view.planets[0].name);
  assert.equal(savedPlanet.isScanned, true);
  assert.deepEqual(savedPlanet.resources, view.planets[0].resources);
  const reloadedSystem = createSystem(world.state.ship.system, 42);
  assert.equal(reloadedSystem.planets[0].isScanned, true);
  assert.deepEqual(reloadedSystem.planets[0].resources, view.planets[0].resources);
  planetDockEnter(dock, reloadedSystem.planets[0], ship);
  assert.equal(dock.mode, PLANET_SCREEN_MODE.DOCKED);
  assert.ok(dock.scanResults);
});

test('cargo capacity and tank upgrades are applied correctly', () => {
  const ship = createShip();
  ship.cargo = { iron: 49 };
  assert.equal(shipAddCargo(ship, 'copper', 5), 1);
  assert.equal(shipGetCargoTotal(ship), 50);
  ship.credits = 1000;
  assert.equal(shipBuyUpgrade(ship, 'tank'), true);
  assert.equal(ship.upgrades.tank, 1.5);
  assert.equal(ship.maxFuel, 150);
});

test('trade can sell cargo and the depart option exits', () => {
  const ship = createShip();
  ship.cargo = { iron: 5 };
  const economy = createEconomy();
  economyEnter(economy, { priceMultiplier: 1, fuelPrice: 5 }, ship);
  economy.mode = TRADE_MODE.SELL;
  economy.selectedItem = 0;
  economyUpdate(economy, 1 / 60, { confirmPressed: true }, ship);
  assert.equal(ship.cargo.iron, undefined);
  assert.equal(ship.credits, 50);
  economy.mode = TRADE_MODE.MAIN;
  economy.selectedItem = 3;
  assert.equal(economyUpdate(economy, 1 / 60, { confirmPressed: true }, ship), 'exit');
});



test('keyboard input separates held movement from one-shot actions', () => {
  const previousWindow = globalThis.window;
  const windowListeners = {};
  const targetListeners = {};
  globalThis.window = { addEventListener: (type, callback) => { windowListeners[type] = callback; } };
  try {
    const input = createInput({ addEventListener: (type, callback) => { targetListeners[type] = callback; } });
    const fire = (type, code) => windowListeners[type]({ code, repeat: false, preventDefault() {} });
    fire('keydown', 'ArrowUp');
    assert.equal(input.getHeld().thrust, true);
    assert.ok(input.takeActions() & ACTION_UP);
    fire('keyup', 'ArrowUp');
    assert.equal(input.getHeld().thrust, false);
    fire('keydown', 'Escape');
    const actions = input.takeActions();
    assert.ok(actions & ACTION_PAUSE);
    assert.ok(actions & ACTION_BACK);
    assert.ok(targetListeners.contextmenu);
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});

test('trade station charges the first upgrade tier correctly', () => {
  const ship = createShip();
  ship.credits = 500;
  const economy = createEconomy();
  economyEnter(economy, { priceMultiplier: 1, fuelPrice: 5 }, ship);
  economy.mode = TRADE_MODE.BUY_UPGRADES;
  economy.selectedItem = 0;
  economyUpdate(economy, 1 / 60, { confirmPressed: true }, ship);
  assert.equal(ship.upgrades.thrust, 1.5);
  assert.equal(ship.credits, 0);
});
