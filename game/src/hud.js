// hud.js: In-game HUD for system view - fuel, credits, ore, score, mini-map
import { MAX_FUEL } from './config.js';

export function createHUD() {
  return {
    // Animation states
    fuelWarning: false,
    fuelWarningTimer: 0,
    creditPopup: [], // Array of {text, x, y, life, color}
    discoveryPopup: null,
  };
}

export function hudUpdate(hud, dt, ship, world) {
  // Fuel warning
  const fuelPct = ship.fuel / (MAX_FUEL * ship.upgrades.tank);
  if (fuelPct < 0.15 && ship.fuel > 0) {
    hud.fuelWarning = true;
    hud.fuelWarningTimer += dt;
  } else {
    hud.fuelWarning = false;
    hud.fuelWarningTimer = 0;
  }

  // Update credit popups
  for (let i = hud.creditPopup.length - 1; i >= 0; i--) {
    const p = hud.creditPopup[i];
    p.life -= dt;
    p.y -= dt * 30;
    if (p.life <= 0) hud.creditPopup.splice(i, 1);
  }

  // Discovery popup
  if (hud.discoveryPopup) {
    hud.discoveryPopup.life -= dt;
    if (hud.discoveryPopup.life <= 0) hud.discoveryPopup = null;
  }
}

export function hudAddCreditPopup(hud, amount, x, y) {
  hud.creditPopup.push({
    text: `+${amount} CR`,
    x, y,
    life: 2.0,
    color: '#f2c94c',
  });
}

export function hudShowDiscovery(hud, planetName, value) {
  hud.discoveryPopup = {
    name: planetName,
    value,
    life: 4.0,
  };
}

export function hudDraw(hud, ship, system, ctx, canvas, camera) {
  const { width, height } = canvas;

  // Top-left: Main stats
  drawMainStats(hud, ship, ctx, canvas);

  // Top-right: Mini-map
  if (system) drawMiniMap(hud, ship, system, ctx, canvas, camera);

  // Bottom-left: Cargo summary
  drawCargoSummary(hud, ship, ctx, canvas);

  // Bottom-center: Controls hint
  drawControlsHint(ctx, canvas);

  // Popups
  drawCreditPopups(hud, ctx, canvas);
  drawDiscoveryPopup(hud, ctx, canvas);

  // Fuel warning
  if (hud.fuelWarning && Math.floor(hud.fuelWarningTimer * 4) % 2 === 0) {
    drawFuelWarning(ctx, canvas);
  }
}

function drawMainStats(hud, ship, ctx, canvas) {
  const x = 20;
  const y = 20;
  const width = 260;
  const height = 100;

  ctx.fillStyle = 'rgba(17, 20, 27, 0.9)';
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = '#4fc3f7';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, height);

  const maxFuel = MAX_FUEL * ship.upgrades.tank;
  const fuelPct = ship.fuel / maxFuel;
  const fuelColor = fuelPct < 0.15 ? '#e5534b' : fuelPct < 0.3 ? '#f2c94c' : '#4fc3f7';

  ctx.fillStyle = '#eef1f5';
  ctx.font = '14px system-ui';
  ctx.textAlign = 'left';

  // Fuel bar
  ctx.fillText('FUEL', x + 12, y + 22);
  drawBar(ctx, x + 12, y + 28, width - 24, 14, fuelPct, fuelColor, `${ship.fuel.toFixed(1)} / ${maxFuel}`);
  ctx.textAlign = 'left';

  // Credits
  ctx.fillStyle = '#f2c94c';
  ctx.fillText(`CREDITS: ${ship.credits}`, x + 12, y + 60);

  // Score
  ctx.fillStyle = '#4fc3f7';
  ctx.fillText(`SCORE: ${ship.score || 0}`, x + 12, y + 80);
}

function drawCargoSummary(hud, ship, ctx, canvas) {
  const { height } = canvas;
  const x = 20;
  const y = height - 178;
  const width = 300;
  const panelHeight = 158;
  const cargoTotal = shipGetCargoTotal(ship);
  const cargoCapacity = shipGetCargoCapacity(ship);

  ctx.fillStyle = 'rgba(17, 20, 27, 0.9)';
  ctx.fillRect(x, y, width, panelHeight);
  ctx.strokeStyle = '#f2c94c';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, panelHeight);

  ctx.fillStyle = '#eef1f5';
  ctx.font = '14px system-ui';
  ctx.textAlign = 'left';
  ctx.fillText(`CARGO: ${cargoTotal} / ${cargoCapacity}`, x + 12, y + 22);

  const entries = Object.entries(ship.cargo);
  if (entries.length === 0) {
    ctx.fillStyle = '#8b93a3';
    ctx.fillText('(Empty)', x + 12, y + 48);
  } else {
    let lineY = y + 48;
    for (const [type, amount] of entries.slice(0, 4)) {
      ctx.fillStyle = '#eef1f5';
      ctx.fillText(`${type.toUpperCase()}: ${amount}`, x + 12, lineY);
      lineY += 17;
    }
    if (entries.length > 4) {
      ctx.fillStyle = '#8b93a3';
      ctx.fillText(`+${entries.length - 4} more`, x + 12, lineY);
    }
  }

  ctx.fillStyle = '#8b93a3';
  ctx.font = '11px system-ui';
  ctx.fillText(
    `ENG ${ship.upgrades.thrust.toFixed(1)}x  TANK ${ship.upgrades.tank.toFixed(1)}x  SCAN ${ship.upgrades.scanner.toFixed(1)}x  CARGO ${ship.upgrades.cargo.toFixed(1)}x`,
    x + 12, y + 140
  );
}

function drawMiniMap(hud, ship, system, ctx, canvas, camera) {
  const { width, height } = canvas;
  const mapSize = 180;
  const x = width - mapSize - 20;
  const y = 20;

  ctx.fillStyle = 'rgba(17, 20, 27, 0.9)';
  ctx.fillRect(x, y, mapSize, mapSize);
  ctx.strokeStyle = '#4fc3f7';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, mapSize, mapSize);

  // Map scale: system is ~10000 units, map is 180px
  const scale = mapSize / 10000;
  const cx = x + mapSize / 2;
  const cy = y + mapSize / 2;

  // Draw star at center
  ctx.fillStyle = system.starColor;
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();

  // Draw planets
  for (const planet of system.planets) {
    const px = cx + planet.orbitX * scale;
    const py = cy + planet.orbitY * scale;
    const pr = Math.max(2, planet.size * 2 * scale);

    ctx.fillStyle = planet.isScanned ? '#4fc3f7' : planet.color;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();

    if (planet.isScanned) {
      ctx.strokeStyle = '#4fc3f7';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, pr + 2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Draw trade station
  if (system.tradeStation) {
    const ts = system.tradeStation;
    const tx = cx + ts.x * scale;
    const ty = cy + ts.y * scale;
    ctx.fillStyle = '#4fc3f7';
    ctx.fillRect(tx - 3, ty - 3, 6, 6);
  }

  // Draw ship
  const sx = cx + ship.x * scale;
  const sy = cy + ship.y * scale;
  ctx.fillStyle = '#f2c94c';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 5);
  ctx.lineTo(sx - 3, sy + 3);
  ctx.lineTo(sx + 3, sy + 3);
  ctx.closePath();
  ctx.fill();

  // Ship direction indicator
  ctx.strokeStyle = '#f2c94c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx + Math.cos(ship.angle) * 8, sy + Math.sin(ship.angle) * 8);
  ctx.stroke();

  // Label
  ctx.fillStyle = '#8b93a3';
  ctx.font = '10px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('SYSTEM MAP', cx, y - 6);
}

function drawControlsHint(ctx, canvas) {
  const { width, height } = canvas;
  const hints = [
    'W/↑: Thrust  A/D/←→: Rotate  SPACE: Dock/Scan  M: Starmap  P: Pause',
  ];

  ctx.fillStyle = 'rgba(17, 20, 27, 0.7)';
  ctx.fillRect(width / 2 - 300, height - 35, 600, 30);

  ctx.fillStyle = '#8b93a3';
  ctx.font = '12px system-ui';
  ctx.textAlign = 'center';
  for (const hint of hints) {
    ctx.fillText(hint, width / 2, height - 14);
  }
}

function drawCreditPopups(hud, ctx, canvas) {
  ctx.font = 'bold 16px system-ui';
  ctx.textAlign = 'center';
  for (const p of hud.creditPopup) {
    const alpha = Math.min(1, p.life);
    ctx.fillStyle = p.color.replace(')', `, ${alpha})`).replace('rgb', 'rgba');
    ctx.fillText(p.text, p.x, p.y);
  }
}

function drawDiscoveryPopup(hud, ctx, canvas) {
  if (!hud.discoveryPopup) return;
  const { width, height } = canvas;
  const p = hud.discoveryPopup;
  const alpha = Math.min(1, p.life / 2);

  const boxWidth = 400;
  const boxHeight = 80;
  const x = (width - boxWidth) / 2;
  const y = height / 2 - 100;

  ctx.fillStyle = `rgba(17, 20, 27, ${0.95 * alpha})`;
  ctx.fillRect(x, y, boxWidth, boxHeight);
  ctx.strokeStyle = `rgba(79, 195, 247, ${alpha})`;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, boxWidth, boxHeight);

  ctx.fillStyle = `rgba(79, 195, 247, ${alpha})`;
  ctx.font = 'bold 20px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('NEW DISCOVERY', width / 2, y + 30);

  ctx.fillStyle = `rgba(242, 201, 76, ${alpha})`;
  ctx.font = 'bold 24px system-ui';
  ctx.fillText(`${p.name} (${p.value} cr)`, width / 2, y + 60);
}

function drawFuelWarning(ctx, canvas) {
  const { width, height } = canvas;
  ctx.fillStyle = 'rgba(229, 83, 75, 0.9)';
  ctx.font = 'bold 24px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('⚠ LOW FUEL ⚠', width / 2, height / 2 - 100);
}

function drawBar(ctx, x, y, width, height, progress, color, label) {
  // Background
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillRect(x, y, width, height);

  // Fill
  const fillWidth = width * progress;
  const gradient = ctx.createLinearGradient(x, y, x + fillWidth, y);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, lightenColor(color, 40));
  ctx.fillStyle = gradient;
  ctx.fillRect(x, y, fillWidth, height);

  // Border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, height);

  // Label
  ctx.fillStyle = '#eef1f5';
  ctx.font = '11px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + width / 2, y + height - 2);
}

function lightenColor(hex, percent) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgb(${Math.min(255, r + percent)}, ${Math.min(255, g + percent)}, ${Math.min(255, b + percent)})`;
}

export function shipGetCargoTotal(ship) {
  return Object.values(ship.cargo).reduce((a, b) => a + b, 0);
}

export function shipGetCargoCapacity(ship) {
  return 50 * ship.upgrades.cargo;
}