// world.js: Holds the state of the game world (Galaxy, Ship, Systems)
import { generateGalaxy } from './galaxy.js';
import { createRandom } from './random.js';
import { SCREEN, EVENT, MAX_FUEL, DISCOVERY_VALUE_BASE, TRADE_STATION_CHANCE } from './config.js';

export const SCREEN_TITLE = SCREEN.TITLE;
export const SCREEN_PLAY = SCREEN.PLAY;
export const SCREEN_PAUSED = SCREEN.PAUSED;
export const SCREEN_OVER = SCREEN.OVER;
export const SCREEN_STARMAP = SCREEN.STARMAP;
export const SCREEN_SYSTEM = SCREEN.SYSTEM;
export const SCREEN_PLANET = SCREEN.PLANET;
export const SCREEN_ECONOMY = SCREEN.ECONOMY;

export const EVENT_HIT = EVENT.HIT;
export const EVENT_OVER = EVENT.OVER;
export const EVENT_SYSTEM_JUMP = EVENT.SYSTEM_JUMP;
export const EVENT_PLANET_SCAN = EVENT.PLANET_SCAN;
export const EVENT_PLANET_DOCK = EVENT.PLANET_DOCK;
export const EVENT_TRADE = EVENT.TRADE;

export function createWorld(random) {
  const galaxy = generateGalaxy(random);
  const startSystem = galaxy[0];

  const ship = {
    // Position & velocity (world coordinates in system)
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    // Orientation
    angle: -Math.PI / 2,
    angularVelocity: 0,
    // Resources
    fuel: MAX_FUEL,
    maxFuel: MAX_FUEL,
    credits: 0,
    cargo: {},
    score: 0,
    // Upgrades
    upgrades: {
      thrust: 1.0,
      tank: 1.0,
      scanner: 1.0,
      cargo: 1.0,
    },
    // State
    isDocked: false,
    dockedPlanet: null,
    canDock: false,
    currentSystemId: startSystem.id,
    system: startSystem,
    // Input state (set by main.js)
    thrusting: false,
    rotatingLeft: false,
    rotatingRight: false,
    // Visual
    engineParticles: [],
    trailParticles: [],
    // Constants
    rotationSpeed: 3.0,
    rotationDamping: 0.95,
    linearDamping: 0.99,
    maxSpeed: 400,
    thrustPower: 500,
  };

  return {
    state: {
      screen: SCREEN_TITLE,
      ship: ship,
      galaxy: galaxy,
      currentSystem: startSystem,
      // For starmap
      starmapSelectedSystem: -1,
      starmapHoverSystem: -1,
      // For planet dock
      dockedPlanet: null,
      // For economy
      tradeStation: null,
      // Discovery log
      discoveryLog: [],
    },
    reset: () => {
      const newGalaxy = generateGalaxy(random);
      const newStartSystem = newGalaxy[0];
      const newShip = {
        x: 0, y: 0, vx: 0, vy: 0,
        angle: -Math.PI / 2, angularVelocity: 0,
        fuel: MAX_FUEL, maxFuel: MAX_FUEL, credits: 0, cargo: {}, score: 0,
        upgrades: { thrust: 1.0, tank: 1.0, scanner: 1.0, cargo: 1.0 },
        isDocked: false, dockedPlanet: null, canDock: false,
        currentSystemId: newStartSystem.id, system: newStartSystem,
        thrusting: false, rotatingLeft: false, rotatingRight: false,
        engineParticles: [], trailParticles: [],
        rotationSpeed: 3.0, rotationDamping: 0.95, linearDamping: 0.99,
        maxSpeed: 400, thrustPower: 500,
      };
      return {
        state: {
          screen: SCREEN_TITLE,
          ship: newShip,
          galaxy: newGalaxy,
          currentSystem: newStartSystem,
          starmapSelectedSystem: -1,
          starmapHoverSystem: -1,
          dockedPlanet: null,
          tradeStation: null,
          discoveryLog: [],
        },
      };
    },
    step: (dt, input, isTitleScreen) => {
      if (isTitleScreen) return 0;

      const state = this.state;
      const ship = state.ship;
      const system = state.currentSystem;

      // Handle screen-specific logic
      switch (state.screen) {
        case SCREEN_SYSTEM:
          return stepSystem(this, dt, input, ship, system);
        case SCREEN_STARMAP:
          return stepStarmap(this, dt, input);
        case SCREEN_PLANET:
          return stepPlanet(this, dt, input);
        case SCREEN_ECONOMY:
          return stepEconomy(this, dt, input);
        default:
          return 0;
      }
    },
  };
}

function stepSystem(world, dt, input, ship, system) {
  if (ship.isDocked) return 0;

  // Rotation input
  if (input.rotateLeft) ship.rotatingLeft = true;
  if (input.rotateRight) ship.rotatingRight = true;

  // Apply rotation
  let targetAngularVel = 0;
  if (ship.rotatingLeft) targetAngularVel -= ship.rotationSpeed;
  if (ship.rotatingRight) targetAngularVel += ship.rotationSpeed;
  ship.angularVelocity += (targetAngularVel - ship.angularVelocity) * 0.3;
  ship.angle += ship.angularVelocity * dt;

  // Normalize angle
  if (ship.angle > Math.PI) ship.angle -= Math.PI * 2;
  if (ship.angle < -Math.PI) ship.angle += Math.PI * 2;

  // Thrust input
  ship.thrusting = input.thrust;

  // Apply thrust
  if (ship.thrusting && ship.fuel > 0) {
    const thrust = ship.thrustPower * ship.upgrades.thrust;
    const fx = Math.cos(ship.angle) * thrust;
    const fy = Math.sin(ship.angle) * thrust;
    ship.vx += fx * dt;
    ship.vy += fy * dt;

    // Consume fuel
    const fuelRate = 0.1 * ship.upgrades.thrust / ship.upgrades.tank;
    ship.fuel = Math.max(0, ship.fuel - fuelRate * dt);

    // Spawn engine particles
    spawnEngineParticles(ship);
  } else {
    ship.thrusting = false;
  }

  // Apply damping
  ship.vx *= Math.pow(ship.linearDamping, dt * 60);
  ship.vy *= Math.pow(ship.linearDamping, dt * 60);
  ship.angularVelocity *= Math.pow(ship.rotationDamping, dt * 60);

  // Clamp max speed
  const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  if (speed > ship.maxSpeed) {
    ship.vx = (ship.vx / speed) * ship.maxSpeed;
    ship.vy = (ship.vy / speed) * ship.maxSpeed;
  }

  // Update position
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Wrap around system bounds
  const BOUND = 5000;
  if (ship.x > BOUND) ship.x = -BOUND;
  if (ship.x < -BOUND) ship.x = BOUND;
  if (ship.y > BOUND) ship.y = -BOUND;
  if (ship.y < -BOUND) ship.y = BOUND;

  // Update particles
  updateParticles(ship.engineParticles, dt);
  updateParticles(ship.trailParticles, dt);

  // Check planet proximity for docking
  checkPlanetProximity(ship, system);

  // Handle docking
  if (input.dock && ship.canDock && ship.dockedPlanet) {
    ship.isDocked = true;
    world.state.dockedPlanet = ship.dockedPlanet;
    world.state.screen = SCREEN_PLANET;
    return EVENT_PLANET_DOCK;
  }

  // Handle trade station
  if (input.dock && system.tradeStation) {
    const ts = system.tradeStation;
    const dx = ship.x - ts.x;
    const dy = ship.y - ts.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 60) {
      world.state.tradeStation = ts;
      world.state.screen = SCREEN_ECONOMY;
      return EVENT_TRADE;
    }
  }

  // Handle starmap
  if (input.starmap) {
    world.state.screen = SCREEN_STARMAP;
    return 0;
  }

  // Check death conditions
  if (ship.fuel <= 0) {
    // Stranded - check if can afford fuel at any trade station
    const canAffordFuel = ship.credits >= 5; // Minimum fuel price
    if (!canAffordFuel) {
      return EVENT_OVER;
    }
  }

  return 0;
}

function stepStarmap(world, dt, input) {
  // Starmap logic handled in main.js via starmap.js
  // Just handle exit
  if (input.starmap || input.back) {
    world.state.screen = SCREEN_SYSTEM;
  }
  return 0;
}

function stepPlanet(world, dt, input) {
  // Planet dock logic handled in main.js via planetDock.js
  if (input.back) {
    world.state.ship.isDocked = false;
    world.state.ship.dockedPlanet = null;
    world.state.dockedPlanet = null;
    world.state.screen = SCREEN_SYSTEM;
  }
  return 0;
}

function stepEconomy(world, dt, input) {
  // Economy logic handled in main.js via economy.js
  if (input.back) {
    world.state.tradeStation = null;
    world.state.screen = SCREEN_SYSTEM;
  }
  return 0;
}

function spawnEngineParticles(ship) {
  const count = 2 + Math.floor(Math.random() * 2);
  const backX = ship.x - Math.cos(ship.angle) * 20;
  const backY = ship.y - Math.sin(ship.angle) * 20;

  for (let i = 0; i < count; i++) {
    const spread = (Math.random() - 0.5) * 0.5;
    const speed = 100 + Math.random() * 200;
    const angle = ship.angle + Math.PI + spread;

    ship.engineParticles.push({
      x: backX + (Math.random() - 0.5) * 10,
      y: backY + (Math.random() - 0.5) * 10,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.3 + Math.random() * 0.3,
      maxLife: 0.3 + Math.random() * 0.3,
      size: 3 + Math.random() * 4,
      color: Math.random() < 0.5 ? '#4fc3f7' : '#f2c94c',
    });
  }

  // Trail particles
  if (Math.random() < 0.3) {
    ship.trailParticles.push({
      x: ship.x + (Math.random() - 0.5) * 15,
      y: ship.y + (Math.random() - 0.5) * 15,
      vx: ship.vx * 0.1 + (Math.random() - 0.5) * 10,
      vy: ship.vy * 0.1 + (Math.random() - 0.5) * 10,
      life: 1.0 + Math.random() * 1.0,
      maxLife: 1.0 + Math.random() * 1.0,
      size: 1 + Math.random() * 2,
      color: 'rgba(79, 195, 247, 0.5)',
    });
  }
}

function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

function checkPlanetProximity(ship, system) {
  if (!system || !system.planets) {
    ship.canDock = false;
    ship.dockedPlanet = null;
    return;
  }

  for (const planet of system.planets) {
    if (planet.orbitRadius !== undefined) {
      const px = planet.orbitX || 0;
      const py = planet.orbitY || 0;
      const dx = ship.x - px;
      const dy = ship.y - py;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const planetRadius = planet.size * 20;

      if (dist < planetRadius + 40) {
        ship.canDock = true;
        ship.dockedPlanet = planet;
        return;
      }
    }
  }
  ship.canDock = false;
  ship.dockedPlanet = null;
}

// Helper functions for economy
export function shipGetCargoTotal(ship) {
  return Object.values(ship.cargo).reduce((a, b) => a + b, 0);
}

export function shipGetCargoCapacity(ship) {
  return 50 * ship.upgrades.cargo;
}

export function shipAddCargo(ship, type, amount) {
  const capacity = shipGetCargoCapacity(ship);
  const current = shipGetCargoTotal(ship);
  const canAdd = Math.min(amount, capacity - current);
  if (canAdd > 0) {
    ship.cargo[type] = (ship.cargo[type] || 0) + canAdd;
    return canAdd;
  }
  return 0;
}

export function shipRemoveCargo(ship, type, amount) {
  const have = ship.cargo[type] || 0;
  const remove = Math.min(amount, have);
  ship.cargo[type] = have - remove;
  if (ship.cargo[type] === 0) delete ship.cargo[type];
  return remove;
}

export function shipCanAfford(ship, cost) {
  return ship.credits >= cost;
}

export function shipPay(ship, cost) {
  if (ship.credits >= cost) {
    ship.credits -= cost;
    return true;
  }
  return false;
}

export function shipEarn(ship, amount) {
  ship.credits += amount;
}

export function shipRefuel(ship, amount) {
  const maxFuel = MAX_FUEL * ship.upgrades.tank;
  const added = Math.min(amount, maxFuel - ship.fuel);
  ship.fuel += added;
  return added;
}

export function shipBuyUpgrade(ship, upgradeType) {
  const costs = {
    thrust: [500, 1500, 4000, 10000],
    tank: [400, 1200, 3500, 9000],
    scanner: [300, 1000, 3000, 8000],
    cargo: [200, 800, 2500, 7000],
  };
  const level = Math.floor(ship.upgrades[upgradeType] * 2) - 1;
  if (level >= costs[upgradeType].length) return false;
  const cost = costs[upgradeType][level];
  if (shipPay(ship, cost)) {
    ship.upgrades[upgradeType] += 0.5;
    return true;
  }
  return false;
}