// starmap.js: Star map screen with pan/zoom, system selection, jump costs fuel
import { GALAXY } from './config.js';

export const STARMAP_MODE = {
  IDLE: 0,
  PANNING: 1,
  ZOOMING: 2,
};

export function createStarmap() {
  return {
    // Camera state
    camera: { x: 0, y: 0, zoom: 1 },
    // Interaction state
    mode: STARMAP_MODE.IDLE,
    dragStart: { x: 0, y: 0 },
    cameraStart: { x: 0, y: 0 },
    // Selected system
    selectedSystemId: -1,
    hoverSystemId: -1,
    // Animation
    zoomTarget: 1,
    panTarget: { x: 0, y: 0 },
    // Transition callback
    onJump: null,
  };
}

export function starmapHandleInput(starmap, input, canvas, world) {
  const { camera } = starmap;
  const rect = canvas.getBoundingClientRect();
  const mouseX = input.mouseX - rect.left;
  const mouseY = input.mouseY - rect.top;

  // Convert screen to galaxy coordinates
  const galaxyX = (mouseX - canvas.width / 2) / camera.zoom + camera.x;
  const galaxyY = (mouseY - canvas.height / 2) / camera.zoom + camera.y;

  // Find hovered system
  starmap.hoverSystemId = -1;
  for (const system of world.state.galaxy) {
    const dx = system.x - galaxyX;
    const dy = system.y - galaxyY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const radius = system.starSize * camera.zoom * 2;
    if (dist < radius) {
      starmap.hoverSystemId = system.id;
      break;
    }
  }

  // Mouse wheel zoom
  if (input.wheelDelta !== 0) {
    const zoomFactor = input.wheelDelta > 0 ? 1.1 : 0.9;
    starmap.zoomTarget = Math.max(0.3, Math.min(3, camera.zoom * zoomFactor));
    input.wheelDelta = 0;
  }

  // Pan with right mouse or middle mouse
  if (input.mouseRightDown) {
    if (starmap.mode === STARMAP_MODE.IDLE) {
      starmap.mode = STARMAP_MODE.PANNING;
      starmap.dragStart = { x: input.mouseX, y: input.mouseY };
      starmap.cameraStart = { x: camera.x, y: camera.y };
    }
  } else if (starmap.mode === STARMAP_MODE.PANNING) {
    starmap.mode = STARMAP_MODE.IDLE;
  }

  if (starmap.mode === STARMAP_MODE.PANNING) {
    const dx = (input.mouseX - starmap.dragStart.x) / camera.zoom;
    const dy = (input.mouseY - starmap.dragStart.y) / camera.zoom;
    camera.x = starmap.cameraStart.x - dx;
    camera.y = starmap.cameraStart.y - dy;
  }

  // Smooth zoom
  camera.zoom += (starmap.zoomTarget - camera.zoom) * 0.15;

  // Click to select/jump
  if (input.mouseClicked && !input.mouseRightDown) {
    if (starmap.hoverSystemId !== -1) {
      starmap.selectedSystemId = starmap.hoverSystemId;
      const targetSystem = world.state.galaxy.find(s => s.id === starmap.selectedSystemId);
      const currentSystem = world.state.ship.system;
      if (targetSystem && targetSystem.id !== currentSystem.id) {
        const dx = targetSystem.x - currentSystem.x;
        const dy = targetSystem.y - currentSystem.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const fuelCost = Math.ceil(distance * 0.05); // Fuel cost based on distance
        if (world.state.ship.fuel >= fuelCost && starmap.onJump) {
          starmap.onJump(targetSystem, fuelCost);
        }
      }
    } else {
      starmap.selectedSystemId = -1;
    }
  }
}

export function starmapDraw(starmap, world, ctx, canvas) {
  const { camera } = starmap;
  const { galaxy } = world.state;
  const ship = world.state.ship;

  // Draw backdrop
  ctx.fillStyle = '#080a10';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Draw parallax background stars
  drawBackgroundStars(ctx, canvas, camera);

  // Draw connections between nearby systems (subtle lines)
  ctx.strokeStyle = 'rgba(100, 120, 160, 0.15)';
  ctx.lineWidth = 1 / camera.zoom;
  for (let i = 0; i < galaxy.length; i++) {
    for (let j = i + 1; j < galaxy.length; j++) {
      const a = galaxy[i];
      const b = galaxy[j];
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 800) {
        const sx = (a.x - camera.x) * camera.zoom + canvas.width / 2;
        const sy = (a.y - camera.y) * camera.zoom + canvas.height / 2;
        const tx = (b.x - camera.x) * camera.zoom + canvas.width / 2;
        const ty = (b.y - camera.y) * camera.zoom + canvas.height / 2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
    }
  }

  // Draw systems
  for (const system of galaxy) {
    const sx = (system.x - camera.x) * camera.zoom + canvas.width / 2;
    const sy = (system.y - camera.y) * camera.zoom + canvas.height / 2;
    const size = Math.max(2, system.starSize * camera.zoom);

    // Skip if off-screen
    if (sx < -size || sx > canvas.width + size || sy < -size || sy > canvas.height + size) continue;

    // Selection glow
    if (system.id === starmap.selectedSystemId) {
      ctx.fillStyle = 'rgba(79, 195, 247, 0.3)';
      ctx.beginPath();
      ctx.arc(sx, sy, size * 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hover highlight
    if (system.id === starmap.hoverSystemId && system.id !== starmap.selectedSystemId) {
      ctx.strokeStyle = 'rgba(79, 195, 247, 0.6)';
      ctx.lineWidth = 2 / camera.zoom;
      ctx.beginPath();
      ctx.arc(sx, sy, size * 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Star glow
    const gradient = ctx.createRadialGradient(sx, sy, 0, sx, sy, size * 4);
    gradient.addColorStop(0, system.starColor);
    gradient.addColorStop(1, 'transparent');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(sx, sy, size * 4, 0, Math.PI * 2);
    ctx.fill();

    // Star core
    ctx.fillStyle = system.starColor;
    ctx.beginPath();
    ctx.arc(sx, sy, size, 0, Math.PI * 2);
    ctx.fill();

    // Visited marker
    if (system.isVisited) {
      ctx.strokeStyle = '#4fc3f7';
      ctx.lineWidth = 1.5 / camera.zoom;
      ctx.beginPath();
      ctx.arc(sx, sy, size * 1.8, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Current system indicator
    if (system.id === ship.currentSystemId) {
      ctx.strokeStyle = '#f2c94c';
      ctx.lineWidth = 2 / camera.zoom;
      ctx.beginPath();
      ctx.arc(sx, sy, size * 2.5, 0, Math.PI * 2);
      ctx.stroke();
      // Triangle indicator
      ctx.fillStyle = '#f2c94c';
      ctx.beginPath();
      ctx.moveTo(sx, sy - size * 3.5);
      ctx.lineTo(sx - size * 1.5, sy - size * 2);
      ctx.lineTo(sx + size * 1.5, sy - size * 2);
      ctx.closePath();
      ctx.fill();
    }

    // Trade station marker
    if (system.tradeStation) {
      ctx.fillStyle = '#4fc3f7';
      ctx.font = `${Math.max(10, 12 / camera.zoom)}px system-ui`;
      ctx.textAlign = 'center';
      ctx.fillText('◆', sx, sy + size * 3.5);
    }
  }

  // Draw jump info panel if system selected
  if (starmap.selectedSystemId !== -1) {
    const target = galaxy.find(s => s.id === starmap.selectedSystemId);
    const current = ship.system;
    if (target && current && target.id !== current.id) {
      const dx = target.x - current.x;
      const dy = target.y - current.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const fuelCost = Math.ceil(distance * 0.05);
      const canJump = ship.fuel >= fuelCost;

      drawInfoPanel(ctx, canvas, {
        title: target.name,
        lines: [
          `Distance: ${distance.toFixed(1)} ly`,
          `Jump Cost: ${fuelCost} fuel ${canJump ? '' : '(INSUFFICIENT)'}`,
          `Planets: ${target.planets.length}`,
          `Trade Station: ${target.tradeStation ? 'Yes' : 'No'}`,
          target.isVisited ? 'Visited' : 'Unexplored',
        ],
        prompt: canJump ? 'Click to Jump' : 'Not enough fuel',
        color: canJump ? '#4fc3f7' : '#e5534b',
      });
    } else if (target && target.id === current.id) {
      drawInfoPanel(ctx, canvas, {
        title: 'Current System',
        lines: [`You are already here`, `Planets: ${target.planets.length}`, `Trade Station: ${target.tradeStation ? 'Yes' : 'No'}`],
        prompt: 'Click empty space to deselect',
        color: '#f2c94c',
      });
    }
  }

  // Draw legend
  drawLegend(ctx, canvas);

  // Draw fuel/credits mini HUD
  drawMiniHUD(ctx, canvas, ship);
}

function drawBackgroundStars(ctx, canvas, camera) {
  // Deterministic starfield based on camera position
  const starCount = 200;
  for (let i = 0; i < starCount; i++) {
    // Use a simple hash for consistent positions
    const seedX = (i * 73856093) ^ 19349663;
    const seedY = (i * 19349663) ^ 83492791;
    const x = ((seedX * 0.000001) % 1) * 20000 - 10000;
    const y = ((seedY * 0.000001) % 1) * 20000 - 10000;
    const brightness = ((seedX * 0.000003) % 1) * 0.8 + 0.2;
    const size = ((seedY * 0.000002) % 1) * 1.5 + 0.5;

    const sx = (x - camera.x) * camera.zoom + canvas.width / 2;
    const sy = (y - camera.y) * camera.zoom + canvas.height / 2;

    if (sx >= 0 && sx <= canvas.width && sy >= 0 && sy <= canvas.height) {
      ctx.fillStyle = `rgba(255, 255, 255, ${brightness * camera.zoom})`;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(0.5, size * camera.zoom * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawInfoPanel(ctx, canvas, data) {
  const panelWidth = 280;
  const lineHeight = 22;
  const padding = 16;
  const height = padding * 2 + data.lines.length * lineHeight + 40;
  const x = canvas.width - panelWidth - 20;
  const y = 20;

  ctx.fillStyle = 'rgba(17, 20, 27, 0.95)';
  ctx.fillRect(x, y, panelWidth, height);
  ctx.strokeStyle = data.color;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, panelWidth, height);

  ctx.fillStyle = data.color;
  ctx.font = 'bold 18px system-ui';
  ctx.textAlign = 'left';
  ctx.fillText(data.title, x + padding, y + padding + 20);

  ctx.fillStyle = '#eef1f5';
  ctx.font = '14px system-ui';
  for (let i = 0; i < data.lines.length; i++) {
    ctx.fillText(data.lines[i], x + padding, y + padding + 50 + i * lineHeight);
  }

  ctx.fillStyle = data.color;
  ctx.font = 'bold 14px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(data.prompt, x + panelWidth / 2, y + height - padding - 8);
}

function drawLegend(ctx, canvas) {
  const items = [
    { color: '#f2c94c', label: 'Current System' },
    { color: '#4fc3f7', label: 'Selected System' },
    { color: '#4fc3f7', label: 'Visited (ring)' },
    { color: '#4fc3f7', label: '◆ Trade Station' },
  ];
  const x = 20;
  let y = canvas.height - 20 - items.length * 22;

  ctx.fillStyle = 'rgba(17, 20, 27, 0.9)';
  ctx.fillRect(x - 10, y - 10, 180, items.length * 22 + 20);

  ctx.font = '12px system-ui';
  ctx.textAlign = 'left';
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    ctx.fillStyle = item.color;
    ctx.fillText(item.label, x + 24, y + i * 22 + 16);
    if (item.label.includes('◆')) {
      ctx.fillText('◆', x, y + i * 22 + 16);
    } else if (item.label.includes('ring')) {
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x + 8, y + i * 22 + 8, 6, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.arc(x + 8, y + i * 22 + 8, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawMiniHUD(ctx, canvas, ship) {
  const x = 20;
  const y = 20;
  const width = 200;
  const height = 80;

  ctx.fillStyle = 'rgba(17, 20, 27, 0.9)';
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = '#4fc3f7';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, height);

  ctx.fillStyle = '#eef1f5';
  ctx.font = '13px system-ui';
  ctx.textAlign = 'left';
  ctx.fillText(`FUEL: ${ship.fuel.toFixed(1)} / ${ship.maxFuel || 100}`, x + 10, y + 22);
  ctx.fillText(`CREDITS: ${ship.credits}`, x + 10, y + 42);
  ctx.fillText(`ORE: ${Object.values(ship.cargo).reduce((a, b) => a + b, 0)}`, x + 10, y + 62);
}