// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour.
import { FIELD, FONT, PALETTE } from './config.js';
import { SCREEN } from './config.js';
import { backgroundDraw, titleBackgroundDraw } from './background.js';
import { systemDraw } from './system.js';
import { starmapDraw } from './starmap.js';
import { planetDockDraw } from './planetDock.js';
import { economyDraw } from './economy.js';
import { hudDraw } from './hud.js';
import { codexDraw } from './codex.js';
import { SCREEN_SYSTEM, SCREEN_STARMAP, SCREEN_PLANET, SCREEN_ECONOMY } from './world.js';

export const SCREEN_TITLE = SCREEN.TITLE;
export const SCREEN_PLAY = SCREEN.PLAY;
export const SCREEN_PAUSED = SCREEN.PAUSED;
export const SCREEN_OVER = SCREEN.OVER;

const PANEL = { width: 600, top: 134, line: 34, bottom: 70 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawPanel(title, lines, prompt, titleColor) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = titleColor || PALETTE.highlight;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 48, titleColor || PALETTE.highlight, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 40, 24, PALETTE.credits, 'center');
  }

  const TITLE_LINES = [
    'Explore the galaxy. Discover planets. Mine resources. Trade for upgrades.',
    'WASD/Arrows: Move  SPACE: Dock/Scan  M: Starmap  C: Codex  P: Pause',
    '',
  ];

  const PAUSED_LINES = ['The galaxy waits for your return.'];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, extra) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);

    const { systemView, starmap, planetDock, economy, hud, background, titleBackground, codex, camera, input } = extra || {};

    switch (screen) {
      case SCREEN_TITLE:
        // Draw animated title background
        if (titleBackground) {
          titleBackgroundDraw(titleBackground, context, canvas, view);
        }
        context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
        TITLE_LINES[2] = bestLabel(best);
        drawPanel('STELLAR DRIFT: DEEP FIELD', TITLE_LINES, 'Press Space to begin', PALETTE.highlight);
        break;

      case SCREEN_SYSTEM:
        // System view: background, system, ship, HUD, codex
        if (background) {
          context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
          backgroundDraw(background, context, canvas, camera);
        }
        if (systemView) {
          context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
          systemDraw(systemView, state.ship, context, camera, canvas);
        }
        // Draw ship with particles
        if (state.ship) {
          context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
          shipDraw(state.ship, context, camera);
        }
        // Draw HUD (screen space)
        context.setTransform(1, 0, 0, 1, 0, 0);
        if (hud) hudDraw(hud, state.ship, systemView, context, canvas, camera);
        // Draw codex
        if (codex) codexDraw(codex, context, canvas);
        break;

      case SCREEN_STARMAP:
        if (starmap) {
          context.setTransform(1, 0, 0, 1, 0, 0);
          // starmapDraw expects the world object ({ state }), not the bare state
          starmapDraw(starmap, { state }, context, canvas);
        }
        break;

      case SCREEN_PLANET:
        if (planetDock) {
          context.setTransform(1, 0, 0, 1, 0, 0);
          planetDockDraw(planetDock, state.ship, context, canvas);
        }
        break;

      case SCREEN_ECONOMY:
        if (economy) {
          context.setTransform(1, 0, 0, 1, 0, 0);
          economyDraw(economy, state.ship, context, canvas);
        }
        break;

      case SCREEN_PAUSED:
        context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
        // Draw system in background (dimmed)
        if (systemView) {
          context.globalAlpha = 0.3;
          systemDraw(systemView, state.ship, context, camera, canvas);
          if (state.ship) shipDraw(state.ship, context, camera);
          context.globalAlpha = 1;
        }
        drawPanel('PAUSED', PAUSED_LINES, 'Press P to resume', PALETTE.credits);
        break;

      case SCREEN_OVER:
        context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
        const finalScore = state.ship ? state.ship.score : 0;
        const OVER_LINES = [scoreLabel(finalScore), bestLabel(best)];
        drawPanel('GAME OVER', OVER_LINES, 'Press Space to play again', PALETTE.warning);
        break;
    }
  }

  // Import draw functions from other modules (they're called with context)
  function shipDraw(ship, ctx, camera) {
    // Draw trail particles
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

    // Ship body
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath();
    ctx.moveTo(size * 1.5, 0);
    ctx.lineTo(-size, -size * 0.7);
    ctx.lineTo(-size * 0.5, 0);
    ctx.lineTo(-size, size * 0.7);
    ctx.closePath();
    ctx.fill();

    // Cockpit
    ctx.fillStyle = PALETTE.playerGlow;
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
      ctx.fillStyle = PALETTE.highlight;
      ctx.font = 'bold 14px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('Press SPACE to dock', sx, sy - size * 3);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}