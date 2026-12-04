// planetDock.js: Planet docking, scanning, mining, discovery log
import { DISCOVERY_VALUE_BASE } from './config.js';

export const PLANET_SCREEN_MODE = {
  SCANNING: 0,
  SCAN_COMPLETE: 1,
  MINING: 2,
  DOCKED: 3,
};

export function createPlanetDock() {
  return {
    mode: PLANET_SCREEN_MODE.SCANNING,
    planet: null,
    scanProgress: 0,
    scanTime: 3.0, // seconds
    scanResults: null,
    miningProgress: 0,
    miningTarget: null,
    miningRate: 2, // ore per second
    discoveryLog: [], // Array of {name, type, value, resources, timestamp}
    message: '',
    messageTimer: 0,
  };
}

export function planetDockEnter(dock, planet, ship) {
  dock.planet = planet;
  dock.mode = planet.isScanned ? PLANET_SCREEN_MODE.DOCKED : PLANET_SCREEN_MODE.SCANNING;
  dock.scanProgress = 0;
  dock.scanResults = planet.isScanned
    ? { value: planet.discoveryValue || DISCOVERY_VALUE_BASE, resources: planet.resources, type: planet.type }
    : null;
  dock.miningProgress = 0;
  dock.miningTarget = null;
  dock.message = planet.isScanned ? 'Welcome to ' + planet.name : 'Initiating planetary scan...';
  dock.messageTimer = 2;
}

export function planetDockExit(dock) {
  dock.planet = null;
  dock.mode = PLANET_SCREEN_MODE.SCANNING;
}

export function planetDockUpdate(dock, dt, input, ship, world) {
  if (!dock.planet) return;

  // Update message timer
  if (dock.messageTimer > 0) {
    dock.messageTimer -= dt;
    if (dock.messageTimer <= 0) dock.message = '';
  }

  switch (dock.mode) {
    case PLANET_SCREEN_MODE.SCANNING:
      dock.scanProgress += dt / dock.scanTime * (ship.upgrades.scanner || 1);
      if (dock.scanProgress >= 1) {
        dock.scanProgress = 1;
        completeScan(dock, ship, world);
      }
      break;

    case PLANET_SCREEN_MODE.MINING:
      if (dock.miningTarget && dock.miningProgress < 1) {
        dock.miningProgress += dt * dock.miningRate / 10;
        if (dock.miningProgress >= 1) {
          dock.miningProgress = 1;
          collectMinedOre(dock, ship, world);
        }
      } else if (dock.miningProgress >= 1) {
        // Mining complete, return to docked
        dock.mode = PLANET_SCREEN_MODE.DOCKED;
        dock.miningTarget = null;
        dock.miningProgress = 0;
      }
      break;

    case PLANET_SCREEN_MODE.DOCKED:
    case PLANET_SCREEN_MODE.SCAN_COMPLETE:
      // Handle input for mining
      if (input.mineKey && (dock.mode === PLANET_SCREEN_MODE.DOCKED || dock.mode === PLANET_SCREEN_MODE.SCAN_COMPLETE)) {
        startMining(dock, ship);
      }
      break;
  }
}

function completeScan(dock, ship, world) {
  const planet = dock.planet;
  planet.isScanned = true;
  syncPlanetState(world, planet);

  // Calculate discovery value
  const baseValue = planet.discoveryValue || DISCOVERY_VALUE_BASE;
  const bonus = Math.floor(Object.keys(planet.resources || {}).length * 5);
  const totalValue = baseValue + bonus;

  // Award discovery score
  ship.score += totalValue;
  ship.credits += totalValue; // Also give credits for discovery

  // Add to discovery log
  const logEntry = {
    name: planet.name,
    type: planet.type,
    value: totalValue,
    resources: { ...planet.resources },
    system: world.state.ship.system.name,
    timestamp: Date.now(),
  };
  dock.discoveryLog.unshift(logEntry);
  if (dock.discoveryLog.length > 50) dock.discoveryLog.pop();
  world.state.discoveryLog.unshift(logEntry);
  if (world.state.discoveryLog.length > 50) world.state.discoveryLog.pop();

  // Mark system as visited
  world.state.ship.system.isVisited = true;

  dock.scanResults = {
    value: totalValue,
    resources: planet.resources,
    type: planet.type,
  };

  dock.mode = PLANET_SCREEN_MODE.SCAN_COMPLETE;
  dock.message = `Discovery! ${planet.name} (${planet.type}) - ${totalValue} credits`;
  dock.messageTimer = 4;
}

function startMining(dock, ship) {
  const planet = dock.planet;
  const resources = planet.resources;
  if (!resources || Object.keys(resources).length === 0) {
    dock.message = 'No resources to mine here';
    dock.messageTimer = 2;
    return;
  }

  // Find the most abundant resource
  let bestResource = null;
  let bestAmount = 0;
  for (const [type, amount] of Object.entries(resources)) {
    if (amount > bestAmount) {
      bestAmount = amount;
      bestResource = type;
    }
  }

  if (!bestResource) {
    dock.message = 'Depleted';
    dock.messageTimer = 2;
    return;
  }

  dock.miningTarget = bestResource;
  dock.miningProgress = 0;
  dock.mode = PLANET_SCREEN_MODE.MINING;
  dock.message = `Mining ${bestResource}...`;
}

function collectMinedOre(dock, ship, world) {
  const planet = dock.planet;
  const resource = dock.miningTarget;
  const amount = Math.min(5, planet.resources[resource] || 0); // Mine up to 5 at a time

  if (amount > 0) {
    const added = shipAddCargo(ship, resource, amount);
    planet.resources[resource] -= added;
    if (planet.resources[resource] <= 0) delete planet.resources[resource];

    dock.message = added > 0 ? `Mined ${added} ${resource}` : 'Cargo hold full';
    dock.messageTimer = 2;
  } else {
    dock.message = 'Depleted';
    dock.messageTimer = 2;
  }
  dock.miningTarget = null;
  dock.miningProgress = 0;
  dock.mode = PLANET_SCREEN_MODE.DOCKED;
  syncPlanetState(world, planet);
}

function syncPlanetState(world, planet) {
  const savedPlanet = world.state.ship.system.planets.find(entry => entry.name === planet.name);
  if (!savedPlanet) return;
  savedPlanet.isScanned = Boolean(planet.isScanned);
  savedPlanet.resources = { ...planet.resources };
}

export function planetDockDraw(dock, ship, ctx, canvas) {
  const { width, height } = canvas;
  const planet = dock.planet;

  if (!planet) return;

  // Dark backdrop
  ctx.fillStyle = '#080a10';
  ctx.fillRect(0, 0, width, height);

  // Draw planet in background (large)
  drawPlanetBackground(ctx, canvas, planet);

  // Draw UI panels
  drawPlanetInfoPanel(ctx, canvas, planet, dock);
  drawShipCargoPanel(ctx, canvas, ship);
  drawDiscoveryLog(ctx, canvas, dock.discoveryLog);

  // Draw scan progress or mining progress
  if (dock.mode === PLANET_SCREEN_MODE.SCANNING) {
    drawProgressBar(ctx, canvas, 'PLANETARY SCAN', dock.scanProgress, '#4fc3f7');
  } else if (dock.mode === PLANET_SCREEN_MODE.MINING) {
    drawProgressBar(ctx, canvas, `MINING ${dock.miningTarget?.toUpperCase()}`, dock.miningProgress, '#f2c94c');
  }

  // Draw message
  if (dock.message) {
    ctx.fillStyle = '#f2c94c';
    ctx.font = 'bold 18px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(dock.message, width / 2, height - 60);
  }

  // Draw controls hint
  drawControlsHint(ctx, canvas, dock.mode);
}

function drawPlanetBackground(ctx, canvas, planet) {
  const { width, height } = canvas;
  const cx = width / 2;
  const cy = height / 2 + 10;
  const radius = Math.min(width, height) * 0.35;

  // Atmosphere glow
  if (planet.hasAtmosphere) {
    const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.4);
    gradient.addColorStop(0, planet.atmosphereColor);
    gradient.addColorStop(1, 'transparent');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rings
  if (planet.rings) {
    ctx.strokeStyle = planet.ringColor;
    ctx.lineWidth = 12;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(planet.rotation * 0.5);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 2, radius * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Planet body
  const planetGradient = ctx.createRadialGradient(
    cx - radius * 0.3, cy - radius * 0.3, 0,
    cx, cy, radius
  );
  planetGradient.addColorStop(0, lightenColor(planet.color, 40));
  planetGradient.addColorStop(0.7, planet.color);
  planetGradient.addColorStop(1, darkenColor(planet.color, 40));
  ctx.fillStyle = planetGradient;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  // Surface details (simplified for background)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(planet.rotation);
  ctx.clip();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);

  if (planet.type === 'gas-giant') {
    for (let i = 0; i < 6; i++) {
      const y = -radius + (i / 5) * radius * 2;
      ctx.fillStyle = i % 2 === 0 ? darkenColor(planet.color, 25) : lightenColor(planet.color, 15);
      ctx.fillRect(-radius, y, radius * 2, radius * 0.12);
    }
  }

  ctx.restore();

  // Rings front
  if (planet.rings) {
    ctx.strokeStyle = planet.ringColor;
    ctx.lineWidth = 12;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(planet.rotation * 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 2, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();
    ctx.restore();
  }

  // Scanned indicator
  if (planet.isScanned) {
    ctx.strokeStyle = '#4fc3f7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 15, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawPlanetInfoPanel(ctx, canvas, planet, dock) {
  const x = 20;
  const y = 20;
  const width = 320;
  const lineHeight = 24;
  const lines = [
    `PLANET: ${planet.name}`,
    `TYPE: ${planet.type.toUpperCase()}`,
    `SIZE: ${planet.size.toFixed(1)}`,
    `RICHNESS: ${planet.resourceRichness}/5`,
    '',
    planet.isScanned ? 'STATUS: SCANNED' : 'STATUS: SCANNING...',
  ];

  if (planet.isScanned && dock.scanResults) {
    lines.push('', `DISCOVERY VALUE: ${dock.scanResults.value} credits`, '');
    lines.push('RESOURCES:');
    for (const [type, amount] of Object.entries(dock.scanResults.resources || {})) {
      lines.push(`  ${type.toUpperCase()}: ${amount}`);
    }
    if (Object.keys(dock.scanResults.resources || {}).length === 0) {
      lines.push('  (None detected)');
    }
  }

  const height = 20 + lines.length * lineHeight + 20;

  ctx.fillStyle = 'rgba(17, 20, 27, 0.95)';
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = '#4fc3f7';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, height);

  ctx.fillStyle = '#eef1f5';
  ctx.font = '14px system-ui';
  ctx.textAlign = 'left';
  for (let i = 0; i < lines.length; i++) {
    const color = lines[i].startsWith('  ') ? '#8b93a3' : '#eef1f5';
    ctx.fillStyle = color;
    ctx.fillText(lines[i], x + 16, y + 20 + i * lineHeight);
  }
}

function drawShipCargoPanel(ctx, canvas, ship) {
  const width = 280;
  const x = canvas.width - width - 20;
  const y = 20;
  const cargoTotal = shipGetCargoTotal(ship);
  const cargoCapacity = shipGetCargoCapacity(ship);
  const lines = [
    `FUEL: ${ship.fuel.toFixed(1)} / ${ship.maxFuel}`,
    `CREDITS: ${ship.credits}`,
    `CARGO: ${cargoTotal} / ${cargoCapacity}`,
    '',
    'UPGRADES:',
    `  ENGINE: ${ship.upgrades.thrust.toFixed(1)}x`,
    `  TANK: ${ship.upgrades.tank.toFixed(1)}x`,
    `  SCANNER: ${ship.upgrades.scanner.toFixed(1)}x`,
    `  CARGO: ${ship.upgrades.cargo.toFixed(1)}x`,
    '',
    'CARGO HOLD:',
  ];

  const cargoEntries = Object.entries(ship.cargo);
  if (cargoEntries.length === 0) {
    lines.push('  (Empty)');
  } else {
    for (const [type, amount] of cargoEntries) {
      lines.push(`  ${type.toUpperCase()}: ${amount}`);
    }
  }

  const height = 20 + lines.length * 20 + 20;

  ctx.fillStyle = 'rgba(17, 20, 27, 0.95)';
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = '#f2c94c';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, height);

  ctx.fillStyle = '#eef1f5';
  ctx.font = '13px system-ui';
  ctx.textAlign = 'left';
  for (let i = 0; i < lines.length; i++) {
    const color = lines[i].startsWith('  ') ? '#8b93a3' : '#eef1f5';
    ctx.fillStyle = color;
    ctx.fillText(lines[i], x + 14, y + 20 + i * 20);
  }
}

function drawDiscoveryLog(ctx, canvas, log) {
  const x = 20;
  const y = canvas.height - 220;
  const width = 400;
  const height = 200;

  ctx.fillStyle = 'rgba(17, 20, 27, 0.9)';
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = '#4fc3f7';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, height);

  ctx.fillStyle = '#4fc3f7';
  ctx.font = 'bold 14px system-ui';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', x + 12, y + 22);

  ctx.font = '12px system-ui';
  const maxEntries = 8;
  for (let i = 0; i < Math.min(log.length, maxEntries); i++) {
    const entry = log[i];
    const entryY = y + 40 + i * 20;
    ctx.fillStyle = '#eef1f5';
    ctx.fillText(`${entry.name} (${entry.type})`, x + 12, entryY);
    ctx.fillStyle = '#f2c94c';
    ctx.fillText(`+${entry.value} cr`, x + width - 80, entryY);
  }
}

function drawProgressBar(ctx, canvas, label, progress, color) {
  const width = 400;
  const height = 40;
  const x = (canvas.width - width) / 2;
  const y = canvas.height / 2 - 20;

  ctx.fillStyle = 'rgba(17, 20, 27, 0.9)';
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, width, height);

  // Fill
  ctx.fillStyle = color;
  ctx.fillRect(x + 2, y + 2, (width - 4) * progress, height - 4);

  // Label
  ctx.fillStyle = '#eef1f5';
  ctx.font = 'bold 16px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(`${label} ${Math.floor(progress * 100)}%`, canvas.width / 2, y - 10);
}

function drawControlsHint(ctx, canvas, mode) {
  const hints = {
    [0]: 'Scanning... please wait',
    [1]: 'SPACE: Mine resources  |  ESC: Undock',
    [2]: 'Mining in progress...',
    [3]: 'SPACE: Mine resources  |  ESC: Undock',
  };
  const hint = hints[mode] || hints[3];

  ctx.fillStyle = '#8b93a3';
  ctx.font = '12px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(hint, canvas.width / 2, canvas.height - 20);
}

function lightenColor(hex, percent) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgb(${Math.min(255, r + percent)}, ${Math.min(255, g + percent)}, ${Math.min(255, b + percent)})`;
}

function darkenColor(hex, percent) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgb(${Math.max(0, r - percent)}, ${Math.max(0, g - percent)}, ${Math.max(0, b - percent)})`;
}

// Re-export ship cargo helpers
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