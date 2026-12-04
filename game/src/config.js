// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

// Galaxy generation
export const GALAXY = {
  size: 120,
  maxPlanetsPerSystem: 6,
  planetTypes: ['rocky', 'gas-giant', 'ice', 'lava', 'ocean', 'temperate'],
};

// Star map
export const STARMAP_SPEED = 0.005; // For parallax effect

// Ship physics
export const SYSTEM_THRUST = 500;
export const FUEL_CONSUMPTION_PER_SECOND = 0.1;
export const MAX_FUEL = 100.0;
export const PLANET_RADIUS_SCALE = 5;
export const SHIP_ROTATION_SPEED = 3.0;
export const SHIP_MAX_SPEED = 400;
export const SHIP_LINEAR_DAMPING = 0.99;
export const SHIP_ROTATION_DAMPING = 0.95;

// Discovery & Economy
export const DISCOVERY_VALUE_BASE = 10;
export const TRADE_STATION_CHANCE = 0.2;
export const SCAN_TIME = 3.0;
export const MINING_RATE = 2; // ore per second

// Screen
export const FIELD = { width: 1280, height: 720 };

// Game loop
export const STEP = 1 / 60;
export const MAX_FRAME = 0.25;

// Pool sizes
export const POOL_SIZE = 64;

// Colors
export const PALETTE = {
  backdrop: '#080a10',
  space: '#0d1117',
  panel: '#1a1f2e',
  panelBorder: '#2d3748',
  player: '#4fc3f7',
  playerGlow: '#8fd3f7',
  fuel: '#4fc3f7',
  fuelLow: '#e5534b',
  fuelWarn: '#f2c94c',
  credits: '#f2c94c',
  ore: '#a78bfa',
  score: '#66bb6a',
  text: '#eef1f5',
  muted: '#8b93a3',
  highlight: '#4fc3f7',
  warning: '#e5534b',
  success: '#66bb6a',
  star: '#fff8e7',
  starWarm: '#ffd700',
  starCool: '#add8e6',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_MONO = '"SF Mono", "Fira Code", "Monaco", monospace';

// LocalStorage keys
export const BEST_KEY = 'makefun-game.best';
export const SAVE_KEY = 'makefun-game.save';

// Screen identifiers (used by main.js and render.js)
export const SCREEN = {
  TITLE: 'title',
  PLAY: 'play',        // System view
  PAUSED: 'paused',
  OVER: 'over',
  STARMAP: 'starmap',
  SYSTEM: 'system',    // Alias for PLAY
  PLANET: 'planet',
  ECONOMY: 'economy',
};

// Event identifiers
export const EVENT = {
  HIT: 1,
  OVER: 2,
  SYSTEM_JUMP: 4,
  PLANET_SCAN: 8,
  PLANET_DOCK: 16,
  TRADE: 32,
};