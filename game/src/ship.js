// ship.js: Ship physics - rotation, thrust, inertia, fuel consumption, particles
import { SYSTEM_THRUST, FUEL_CONSUMPTION_PER_SECOND, MAX_FUEL, PLANET_RADIUS_SCALE } from './config.js';

export function createShip() {
  return {
    // Position & velocity (world coordinates in system)
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    // Orientation (radians, 0 = pointing right)
    angle: -Math.PI / 2, // Start pointing up
    angularVelocity: 0,
    // Resources
    fuel: MAX_FUEL,
    maxFuel: MAX_FUEL,
    credits: 0,
    cargo: {}, // oreType -> amount
    // Upgrades
    upgrades: {
      thrust: 1.0,    // Engine power multiplier
      tank: 1.0,     // Fuel capacity multiplier
      scanner: 1.0,  // Scan range/speed multiplier
      cargo: 1.0,    // Cargo capacity multiplier
    },
    // State
    isDocked: false,
    dockedPlanet: null,
    // Input state
    thrusting: false,
    rotatingLeft: false,
    rotatingRight: false,
    // Visual
    engineParticles: [],
    trailParticles: [],
    // Constants
    rotationSpeed: 3.0,      // rad/s
    rotationDamping: 0.95,   // per frame at 60fps
    linearDamping: 0.99,     // space friction per frame
    maxSpeed: 400,           // pixels/s
    thrustPower: SYSTEM_THRUST,
  };
}

export function shipUpdate(ship, dt, input, system) {
  if (ship.isDocked) return;

  // Handle rotation input
  ship.rotatingLeft = Boolean(input.rotateLeft);
  ship.rotatingRight = Boolean(input.rotateRight);

  // Apply rotation
  let targetAngularVel = 0;
  if (ship.rotatingLeft) targetAngularVel -= ship.rotationSpeed;
  if (ship.rotatingRight) targetAngularVel += ship.rotationSpeed;

  ship.angularVelocity += (targetAngularVel - ship.angularVelocity) * 0.3;
  ship.angle += ship.angularVelocity * dt;

  // Normalize angle
  if (ship.angle > Math.PI) ship.angle -= Math.PI * 2;
  if (ship.angle < -Math.PI) ship.angle += Math.PI * 2;

  // Handle thrust input
  ship.thrusting = input.thrust;

  // Apply thrust
  if (ship.thrusting && ship.fuel > 0) {
    const thrust = ship.thrustPower * ship.upgrades.thrust;
    const fx = Math.cos(ship.angle) * thrust;
    const fy = Math.sin(ship.angle) * thrust;
    ship.vx += fx * dt;
    ship.vy += fy * dt;

    // Consume fuel
    const fuelRate = FUEL_CONSUMPTION_PER_SECOND * ship.upgrades.thrust / ship.upgrades.tank;
    ship.fuel = Math.max(0, ship.fuel - fuelRate * dt);

    // Spawn engine particles
    spawnEngineParticles(ship);
  } else {
    ship.thrusting = false;
  }

  // Apply damping (space friction)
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

  // Wrap around system bounds (system is ~5000x5000)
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
}

function spawnEngineParticles(ship) {
  // Spawn 2-3 particles per frame when thrusting
  const count = 2 + Math.floor(Math.random() * 2);
  const backX = ship.x - Math.cos(ship.angle) * 20;
  const backY = ship.y - Math.sin(ship.angle) * 20;

  for (let i = 0; i < count; i++) {
    const spread = (Math.random() - 0.5) * 0.5; // radians
    const speed = 100 + Math.random() * 200;
    const angle = ship.angle + Math.PI + spread; // Opposite to thrust direction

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

  // Also add subtle trail particles occasionally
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
    if (p.life <= 0) {
      particles.splice(i, 1);
    }
  }
}

function checkPlanetProximity(ship, system) {
  if (!system || !system.planets) return;

  for (const planet of system.planets) {
    // Planets are positioned in a ring around the star
    // We need to know planet positions - they'll be set by system.js
    if (planet.orbitRadius !== undefined) {
      const px = planet.orbitX || 0;
      const py = planet.orbitY || 0;
      const dx = ship.x - px;
      const dy = ship.y - py;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const planetRadius = planet.size * PLANET_RADIUS_SCALE;

      // Docking range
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

export function shipDraw(ship, ctx, camera) {
  // Draw trail particles first (behind ship)
  for (const p of ship.trailParticles) {
    const alpha = p.life / p.maxLife;
    ctx.fillStyle = p.color.replace('0.5', alpha * 0.5);
    ctx.beginPath();
    ctx.arc(
      (p.x - camera.x) * camera.zoom + ctx.canvas.width / 2,
      (p.y - camera.y) * camera.zoom + ctx.canvas.height / 2,
      Math.max(0.5, p.size * camera.zoom),
      0, Math.PI * 2
    );
    ctx.fill();
  }

  // Draw engine particles
  for (const p of ship.engineParticles) {
    const alpha = p.life / p.maxLife;
    const color = p.color.includes('4fc3f7')
      ? `rgba(79, 195, 247, ${alpha})`
      : `rgba(242, 201, 76, ${alpha})`;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(
      (p.x - camera.x) * camera.zoom + ctx.canvas.width / 2,
      (p.y - camera.y) * camera.zoom + ctx.canvas.height / 2,
      Math.max(0.5, p.size * camera.zoom * alpha),
      0, Math.PI * 2
    );
    ctx.fill();
  }

  // Draw ship
  const sx = (ship.x - camera.x) * camera.zoom + ctx.canvas.width / 2;
  const sy = (ship.y - camera.y) * camera.zoom + ctx.canvas.height / 2;
  const size = 16 * camera.zoom;

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);

  // Ship body (triangle)
  ctx.fillStyle = '#4fc3f7';
  ctx.beginPath();
  ctx.moveTo(size * 1.5, 0);
  ctx.lineTo(-size, -size * 0.7);
  ctx.lineTo(-size * 0.5, 0);
  ctx.lineTo(-size, size * 0.7);
  ctx.closePath();
  ctx.fill();

  // Cockpit
  ctx.fillStyle = '#8fd3f7';
  ctx.beginPath();
  ctx.arc(size * 0.3, 0, size * 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Engine glow when thrusting
  if (ship.thrusting && ship.fuel > 0) {
    const gradient = ctx.createRadialGradient(-size * 0.5, 0, 0, -size * 0.5, 0, size * 1.2);
    gradient.addColorStop(0, 'rgba(79, 195, 247, 1)');
    gradient.addColorStop(0.5, 'rgba(79, 195, 247, 0.5)');
    gradient.addColorStop(1, 'rgba(79, 195, 247, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(-size * 0.8, 0, size * 1.2, size * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Docking indicator
  if (ship.canDock && ship.dockedPlanet) {
    ctx.fillStyle = '#4fc3f7';
    ctx.font = 'bold 14px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('Press SPACE to dock', sx, sy - size * 3);
  }
}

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
  if (!Object.hasOwn(costs, upgradeType)) return false;
  const level = Math.round((ship.upgrades[upgradeType] - 1) * 2);
  if (level < 0 || level >= costs[upgradeType].length) return false;
  const cost = costs[upgradeType][level];
  if (shipPay(ship, cost)) {
    ship.upgrades[upgradeType] += 0.5;
    if (upgradeType === 'tank') ship.maxFuel = MAX_FUEL * ship.upgrades.tank;
    return true;
  }
  return false;
}