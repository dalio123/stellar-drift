// system.js: System flight view - planets, asteroid fields, trade stations
import { GALAXY, PLANET_RADIUS_SCALE } from './config.js';
import { createRandom } from './random.js';

export function createSystem(systemData, seed) {
  const random = createRandom(seed + systemData.id * 1000);
  const planets = [];
  const asteroids = [];
  const tradeStation = systemData.tradeStation ? createTradeStation(random) : null;

  // Generate planet positions in orbit around star
  for (let i = 0; i < systemData.planets.length; i++) {
    const planetData = systemData.planets[i];
    const orbitRadius = 200 + i * 180 + random() * 100;
    const orbitAngle = random() * Math.PI * 2;
    const orbitSpeed = (0.02 + random() * 0.03) / (i + 1); // Inner planets faster

    planets.push({
      ...planetData,
      orbitRadius,
      orbitAngle,
      orbitSpeed,
      orbitX: Math.cos(orbitAngle) * orbitRadius,
      orbitY: Math.sin(orbitAngle) * orbitRadius,
      // Visual properties
      color: getPlanetColor(planetData.type),
      atmosphereColor: getAtmosphereColor(planetData.type),
      hasAtmosphere: ['temperate', 'ocean', 'lava'].includes(planetData.type),
      rings: planetData.type === 'gas-giant' && random() < 0.4,
      ringColor: getRingColor(planetData.type, random),
      // Rotation
      rotation: random() * Math.PI * 2,
      rotationSpeed: (random() - 0.5) * 0.002,
      // Resources (for mining)
      resources: planetData.resources ? { ...planetData.resources } : generateResources(planetData, random),
    });
  }

  // Generate asteroid field
  const asteroidCount = 30 + Math.floor(random() * 40);
  for (let i = 0; i < asteroidCount; i++) {
    const angle = random() * Math.PI * 2;
    const radius = 400 + random() * 800;
    asteroids.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      angle: random() * Math.PI * 2,
      rotationSpeed: (random() - 0.5) * 0.01,
      size: 8 + random() * 20,
      vertices: generateAsteroidVertices(random),
      color: ['#6b7280', '#9ca3af', '#4b5563', '#374151'][Math.floor(random() * 4)],
      resources: random() < 0.3 ? { ore: 1 + Math.floor(random() * 3) } : null,
    });
  }

  return {
    id: systemData.id,
    name: systemData.name,
    starColor: systemData.starColor,
    starSize: systemData.starSize,
    planets,
    asteroids,
    tradeStation,
    visited: systemData.isVisited,
  };
}

function getPlanetColor(type) {
  const colors = {
    rocky: '#8d6e63',
    'gas-giant': '#f5deb3',
    ice: '#81d4fa',
    lava: '#ef5350',
    ocean: '#29b6f6',
    temperate: '#66bb6a',
  };
  return colors[type] || '#888888';
}

function getAtmosphereColor(type) {
  const colors = {
    rocky: 'rgba(141, 110, 99, 0.3)',
    'gas-giant': 'rgba(245, 222, 179, 0.4)',
    ice: 'rgba(129, 212, 250, 0.4)',
    lava: 'rgba(239, 83, 80, 0.5)',
    ocean: 'rgba(41, 182, 246, 0.4)',
    temperate: 'rgba(102, 187, 106, 0.3)',
  };
  return colors[type] || 'rgba(128, 128, 128, 0.3)';
}

function getRingColor(type, random) {
  const base = type === 'gas-giant' ? '#f5deb3' : '#bdbdbd';
  const r = parseInt(base.slice(1, 3), 16);
  const g = parseInt(base.slice(3, 5), 16);
  const b = parseInt(base.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${0.2 + random() * 0.2})`;
}

function generateResources(planetData, random) {
  const richness = planetData.resourceRichness;
  const types = ['iron', 'copper', 'gold', 'uranium', 'crystal', 'gas'];
  const resources = {};
  const count = 1 + Math.floor(richness / 2);
  for (let i = 0; i < count; i++) {
    const type = types[Math.floor(random() * types.length)];
    resources[type] = (resources[type] || 0) + Math.floor(random() * richness) + 1;
  }
  return resources;
}

function generateAsteroidVertices(random) {
  const vertices = [];
  const count = 6 + Math.floor(random() * 6);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + random() * 0.3;
    const radius = 1 + random() * 0.4;
    vertices.push({ angle, radius });
  }
  return vertices;
}

function createTradeStation(random) {
  return {
    angle: random() * Math.PI * 2,
    orbitRadius: 150 + random() * 100,
    orbitSpeed: 0.015,
    rotation: random() * Math.PI * 2,
    priceMultiplier: 0.9 + random() * 0.2, // 0.9 to 1.1
    fuelPrice: 5 + Math.floor(random() * 10), // 5-14 credits per fuel
    upgrades: {
      thrust: 500 + Math.floor(random() * 500),
      tank: 400 + Math.floor(random() * 400),
      scanner: 300 + Math.floor(random() * 300),
      cargo: 200 + Math.floor(random() * 200),
    },
  };
}

export function systemUpdate(system, dt) {
  // Update planet orbits
  for (const planet of system.planets) {
    planet.orbitAngle += planet.orbitSpeed * dt;
    planet.orbitX = Math.cos(planet.orbitAngle) * planet.orbitRadius;
    planet.orbitY = Math.sin(planet.orbitAngle) * planet.orbitRadius;
    planet.rotation += planet.rotationSpeed * dt;
  }

  // Update asteroids (slow drift)
  for (const asteroid of system.asteroids) {
    asteroid.angle += asteroid.rotationSpeed * dt;
  }

  // Update trade station
  if (system.tradeStation) {
    system.tradeStation.orbitAngle += system.tradeStation.orbitSpeed * dt;
    system.tradeStation.x = Math.cos(system.tradeStation.orbitAngle) * system.tradeStation.orbitRadius;
    system.tradeStation.y = Math.sin(system.tradeStation.orbitAngle) * system.tradeStation.orbitRadius;
    system.tradeStation.rotation += 0.005 * dt;
  }
}

export function systemDraw(system, ship, ctx, camera, canvas) {
  const { width, height } = canvas;

  // Draw star at center
  const starX = (0 - camera.x) * camera.zoom + width / 2;
  const starY = (0 - camera.y) * camera.zoom + height / 2;
  const starRadius = system.starSize * camera.zoom * 3;

  if (starX > -starRadius && starX < width + starRadius && starY > -starRadius && starY < height + starRadius) {
    // Star glow
    const gradient = ctx.createRadialGradient(starX, starY, 0, starX, starY, starRadius * 5);
    gradient.addColorStop(0, system.starColor);
    gradient.addColorStop(0.3, system.starColor.replace(')', ', 0.3)').replace('rgb', 'rgba'));
    gradient.addColorStop(1, 'transparent');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(starX, starY, starRadius * 5, 0, Math.PI * 2);
    ctx.fill();

    // Star core
    ctx.fillStyle = system.starColor;
    ctx.beginPath();
    ctx.arc(starX, starY, starRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw asteroids
  for (const asteroid of system.asteroids) {
    const ax = (asteroid.x - camera.x) * camera.zoom + width / 2;
    const ay = (asteroid.y - camera.y) * camera.zoom + height / 2;
    const size = asteroid.size * camera.zoom;

    if (ax < -size || ax > width + size || ay < -size || ay > height + size) continue;

    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(asteroid.angle);
    ctx.fillStyle = asteroid.color;
    ctx.beginPath();
    const verts = asteroid.vertices;
    ctx.moveTo(verts[0].radius * size, 0);
    for (let i = 1; i < verts.length; i++) {
      const a = verts[i].angle;
      const r = verts[i].radius * size;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Draw trade station
  if (system.tradeStation) {
    const ts = system.tradeStation;
    const tx = (ts.x - camera.x) * camera.zoom + width / 2;
    const ty = (ts.y - camera.y) * camera.zoom + height / 2;
    const size = 20 * camera.zoom;

    if (tx > -size && tx < width + size && ty > -size && ty < height + size) {
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(ts.rotation);

      // Station body (hexagon)
      ctx.fillStyle = '#4fc3f7';
      ctx.strokeStyle = '#8fd3f7';
      ctx.lineWidth = 2 * camera.zoom;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.lineTo(Math.cos(a) * size, Math.sin(a) * size);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Center
      ctx.fillStyle = '#11141b';
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.4, 0, Math.PI * 2);
      ctx.fill();

      // Docking ports
      ctx.fillStyle = '#f2c94c';
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        ctx.fillRect(Math.cos(a) * size * 0.7, Math.sin(a) * size * 0.7 - 3 * camera.zoom, 12 * camera.zoom, 6 * camera.zoom);
      }

      ctx.restore();

      // Label
      ctx.fillStyle = '#4fc3f7';
      ctx.font = `${Math.max(10, 12 * camera.zoom)}px system-ui`;
      ctx.textAlign = 'center';
      ctx.fillText('TRADE STATION', tx, ty - size * 2);
    }
  }

  // Draw planets
  for (const planet of system.planets) {
    const px = (planet.orbitX - camera.x) * camera.zoom + width / 2;
    const py = (planet.orbitY - camera.y) * camera.zoom + height / 2;
    const radius = planet.size * PLANET_RADIUS_SCALE * camera.zoom;

    if (px < -radius || px > width + radius || py < -radius || py > height + radius) continue;

    // Draw rings first (behind planet)
    if (planet.rings) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(planet.rotation * 0.5);
      ctx.strokeStyle = planet.ringColor;
      ctx.lineWidth = Math.max(1, 8 * camera.zoom);
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 2.2, radius * 0.6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Draw atmosphere glow
    if (planet.hasAtmosphere) {
      const atmGradient = ctx.createRadialGradient(px, py, 0, px, py, radius * 1.5);
      atmGradient.addColorStop(0, planet.atmosphereColor);
      atmGradient.addColorStop(1, 'transparent');
      ctx.fillStyle = atmGradient;
      ctx.beginPath();
      ctx.arc(px, py, radius * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw planet body
    const planetGradient = ctx.createRadialGradient(
      px - radius * 0.3, py - radius * 0.3, 0,
      px, py, radius
    );
    planetGradient.addColorStop(0, lightenColor(planet.color, 30));
    planetGradient.addColorStop(0.7, planet.color);
    planetGradient.addColorStop(1, darkenColor(planet.color, 30));
    ctx.fillStyle = planetGradient;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();

    // Draw planet surface details (bands for gas giant, ice caps, etc.)
    drawPlanetDetails(ctx, planet, px, py, radius, camera.zoom);

    // Draw rings on top (front part)
    if (planet.rings) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(planet.rotation * 0.5);
      ctx.strokeStyle = planet.ringColor;
      ctx.lineWidth = Math.max(1, 8 * camera.zoom);
      ctx.beginPath();
      // Only draw front arc
      ctx.arc(0, 0, radius * 2.2, Math.PI * 0.1, Math.PI * 0.9);
      ctx.stroke();
      ctx.restore();
    }

    // Scan indicator
    if (planet.isScanned) {
      ctx.strokeStyle = '#4fc3f7';
      ctx.lineWidth = 2 * camera.zoom;
      ctx.beginPath();
      ctx.arc(px, py, radius + 8 * camera.zoom, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Docking range indicator
    if (ship && ship.dockedPlanet === planet) {
      ctx.strokeStyle = '#f2c94c';
      ctx.lineWidth = 2 * camera.zoom;
      ctx.setLineDash([10 * camera.zoom, 5 * camera.zoom]);
      ctx.beginPath();
      ctx.arc(px, py, radius + 40 * camera.zoom, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}

function drawPlanetDetails(ctx, planet, px, py, radius, zoom) {
  let surfaceSeed = 0;
  for (let i = 0; i < planet.name.length; i += 1) surfaceSeed = Math.imul(surfaceSeed ^ planet.name.charCodeAt(i), 16777619);
  const random = createRandom(surfaceSeed);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(planet.rotation);
  ctx.clip();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);

  switch (planet.type) {
    case 'gas-giant':
      // Horizontal bands
      for (let i = 0; i < 5; i++) {
        const y = -radius + (i / 4) * radius * 2;
        ctx.fillStyle = i % 2 === 0 ? darkenColor(planet.color, 20) : lightenColor(planet.color, 10);
        ctx.fillRect(-radius, y, radius * 2, radius * 0.15);
      }
      break;
    case 'ice':
      // Ice caps at poles
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -radius * 0.7, radius * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, radius * 0.7, radius * 0.5, 0, Math.PI * 2);
      ctx.fill();
      // Cracks
      ctx.strokeStyle = 'rgba(129, 212, 250, 0.5)';
      ctx.lineWidth = 1 * zoom;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo((random() - 0.5) * radius, -radius);
        ctx.lineTo((random() - 0.5) * radius, radius);
        ctx.stroke();
      }
      break;
    case 'lava':
      // Glowing cracks
      ctx.strokeStyle = '#ffeb3b';
      ctx.lineWidth = Math.max(1, 2 * zoom);
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        const startAngle = random() * Math.PI * 2;
        const length = random() * radius * 0.8;
        ctx.moveTo(Math.cos(startAngle) * radius * 0.2, Math.sin(startAngle) * radius * 0.2);
        ctx.lineTo(Math.cos(startAngle) * length, Math.sin(startAngle) * length);
        ctx.stroke();
      }
      break;
    case 'ocean':
      // Ocean patches
      ctx.fillStyle = 'rgba(25, 118, 210, 0.6)';
      for (let i = 0; i < 3; i++) {
        const angle = random() * Math.PI * 2;
        const dist = random() * radius * 0.6;
        const size = radius * (0.2 + random() * 0.3);
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * dist, Math.sin(angle) * dist, size, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'temperate':
      // Continents
      ctx.fillStyle = 'rgba(76, 175, 80, 0.7)';
      for (let i = 0; i < 4; i++) {
        const angle = random() * Math.PI * 2;
        const dist = random() * radius * 0.5;
        const size = radius * (0.15 + random() * 0.25);
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * dist, Math.sin(angle) * dist, size, 0, Math.PI * 2);
        ctx.fill();
      }
      // Clouds
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      for (let i = 0; i < 2; i++) {
        const angle = random() * Math.PI * 2;
        const dist = random() * radius * 0.7;
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * dist, Math.sin(angle) * dist, radius * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'rocky':
    default:
      // Craters
      ctx.fillStyle = darkenColor(planet.color, 15);
      for (let i = 0; i < 5; i++) {
        const angle = random() * Math.PI * 2;
        const dist = random() * radius * 0.8;
        const size = radius * (0.05 + random() * 0.15);
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * dist, Math.sin(angle) * dist, size, 0, Math.PI * 2);
        ctx.fill();
      }
  }

  ctx.restore();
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

export function systemFindPlanetAt(system, x, y, radius) {
  for (const planet of system.planets) {
    const dx = planet.orbitX - x;
    const dy = planet.orbitY - y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < planet.size * PLANET_RADIUS_SCALE + radius) {
      return planet;
    }
  }
  return null;
}

export function systemFindTradeStationAt(system, x, y, radius) {
  if (!system.tradeStation) return null;
  const ts = system.tradeStation;
  const dx = ts.x - x;
  const dy = ts.y - y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 40 + radius) return ts;
  return null;
}