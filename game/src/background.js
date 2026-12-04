// background.js: Parallax starfield background for system view and starmap
import { createRandom } from './random.js';

export function createBackground(seed, layerCount = 3) {
  const random = createRandom(seed);
  const layers = [];

  for (let i = 0; i < layerCount; i++) {
    const starCount = 100 + i * 50; // Farther layers have more stars
    const stars = [];
    const depth = 0.1 + i * 0.3; // Parallax depth factor (0.1, 0.4, 0.7)
    const sizeRange = [0.5, 1.5];
    const brightnessRange = [0.2, 0.8];

    for (let j = 0; j < starCount; j++) {
      stars.push({
        x: (random() - 0.5) * 20000,
        y: (random() - 0.5) * 20000,
        size: sizeRange[0] + random() * (sizeRange[1] - sizeRange[0]),
        brightness: brightnessRange[0] + random() * (brightnessRange[1] - brightnessRange[0]),
        twinklePhase: random() * Math.PI * 2,
        twinkleSpeed: 0.5 + random() * 1.5,
        color: pickStarColor(random),
        depth,
      });
    }

    layers.push({ stars, depth, parallaxFactor: depth });
  }

  // Nebula clouds (far background)
  const nebulae = [];
  for (let i = 0; i < 5; i++) {
    nebulae.push({
      x: (random() - 0.5) * 20000,
      y: (random() - 0.5) * 20000,
      radius: 2000 + random() * 3000,
      color: pickNebulaColor(random),
      opacity: 0.02 + random() * 0.05,
      rotation: random() * Math.PI * 2,
      rotationSpeed: (random() - 0.5) * 0.0001,
    });
  }

  return { layers, nebulae, time: 0 };
}

function pickStarColor(random) {
  const colors = [
    '#ffffff', // White
    '#fff8e7', // Warm white
    '#ffe4b5', // Moccasin
    '#add8e6', // Light blue
    '#ffd700', // Gold
    '#ffb6c1', // Light pink
  ];
  return colors[Math.floor(random() * colors.length)];
}

function pickNebulaColor(random) {
  const colors = [
    'rgba(138, 43, 226, 0.3)',   // Purple
    'rgba(79, 195, 247, 0.3)',   // Cyan
    'rgba(242, 201, 76, 0.3)',   // Gold
    'rgba(229, 83, 75, 0.3)',    // Red
    'rgba(102, 187, 106, 0.3)',  // Green
  ];
  return colors[Math.floor(random() * colors.length)];
}

export function backgroundUpdate(bg, dt, cameraVelocity) {
  bg.time += dt;

  // Update nebula rotation
  for (const nebula of bg.nebulae) {
    nebula.rotation += nebula.rotationSpeed * dt * 60;
  }

  // Stars twinkle automatically via time in draw
}

export function backgroundDraw(bg, ctx, canvas, camera) {
  const { width, height } = canvas;
  const time = bg.time;

  // Draw nebulae first (farthest)
  for (const nebula of bg.nebulae) {
    const nx = (nebula.x - camera.x * nebula.parallaxFactor) * camera.zoom + width / 2;
    const ny = (nebula.y - camera.y * nebula.parallaxFactor) * camera.zoom + height / 2;
    const nr = nebula.radius * camera.zoom;

    if (nx + nr < 0 || nx - nr > width || ny + nr < 0 || ny - nr > height) continue;

    ctx.save();
    ctx.translate(nx, ny);
    ctx.rotate(nebula.rotation);

    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, nr);
    gradient.addColorStop(0, nebula.color.replace('0.3)', `${nebula.opacity})`));
    gradient.addColorStop(1, 'transparent');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(0, 0, nr, nr * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Draw star layers (back to front)
  for (const layer of bg.layers) {
    const parallaxX = camera.x * layer.parallaxFactor;
    const parallaxY = camera.y * layer.parallaxFactor;

    for (const star of layer.stars) {
      // Twinkle effect
      const twinkle = Math.sin(time * star.twinkleSpeed + star.twinklePhase) * 0.3 + 0.7;
      const brightness = star.brightness * twinkle;

      const sx = (star.x - parallaxX) * camera.zoom + width / 2;
      const sy = (star.y - parallaxY) * camera.zoom + height / 2;
      const size = Math.max(0.5, star.size * camera.zoom);

      // Skip if off-screen
      if (sx < -size || sx > width + size || sy < -size || sy > height + size) continue;

      ctx.fillStyle = hexToRgba(star.color, brightness);
      ctx.beginPath();
      ctx.arc(sx, sy, size, 0, Math.PI * 2);
      ctx.fill();

      // Occasional bright star with cross
      if (star.size > 1.2 && brightness > 0.9) {
        ctx.strokeStyle = hexToRgba(star.color, brightness * 0.5);
        ctx.lineWidth = Math.max(0.5, camera.zoom * 0.5);
        const crossSize = size * 3;
        ctx.beginPath();
        ctx.moveTo(sx - crossSize, sy);
        ctx.lineTo(sx + crossSize, sy);
        ctx.moveTo(sx, sy - crossSize);
        ctx.lineTo(sx, sy + crossSize);
        ctx.stroke();
      }
    }
  }
}

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Simpler starfield for title screen
export function createTitleBackground(seed) {
  const random = createRandom(seed);
  const stars = [];

  for (let i = 0; i < 300; i++) {
    stars.push({
      x: random() * 1280,
      y: random() * 720,
      size: 0.5 + random() * 2,
      brightness: 0.3 + random() * 0.7,
      twinklePhase: random() * Math.PI * 2,
      twinkleSpeed: 0.5 + random() * 1.5,
      color: pickStarColor(random),
      driftX: (random() - 0.5) * 0.5,
      driftY: (random() - 0.5) * 0.5,
    });
  }

  return { stars, time: 0 };
}

export function titleBackgroundUpdate(bg, dt) {
  bg.time += dt;
  for (const star of bg.stars) {
    star.x += star.driftX * dt * 60;
    star.y += star.driftY * dt * 60;
    // Wrap
    if (star.x < 0) star.x = 1280;
    if (star.x > 1280) star.x = 0;
    if (star.y < 0) star.y = 720;
    if (star.y > 720) star.y = 0;
  }
}

export function titleBackgroundDraw(bg, ctx, canvas, view) {
  const { width, height } = canvas;
  const time = bg.time;

  // Dark backdrop
  ctx.fillStyle = '#080a10';
  ctx.fillRect(0, 0, width, height);

  // Apply view transform
  ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

  for (const star of bg.stars) {
    const twinkle = Math.sin(time * star.twinkleSpeed + star.twinklePhase) * 0.3 + 0.7;
    const brightness = star.brightness * twinkle;
    const size = Math.max(0.5, star.size);

    ctx.fillStyle = hexToRgba(star.color, brightness);
    ctx.beginPath();
    ctx.arc(star.x, star.y, size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Reset transform
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}