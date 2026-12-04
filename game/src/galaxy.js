// galaxy.js: Procedural generation logic for Stellar Drift: Deep Field
import { GALAXY, DISCOVERY_VALUE_BASE, TRADE_STATION_CHANCE } from './config.js';
import { createRandom } from './random.js';

function generatePlanet(random, systemId, planetIndex) {
  const type = GALAXY.planetTypes[Math.floor(random() * GALAXY.planetTypes.length)];
  const name = `Planet-${systemId}-${planetIndex}`;
  const resourceRichness = Math.floor(random() * 5) + 1;
  const discoveryValue = DISCOVERY_VALUE_BASE + Math.floor(random() * 10);
  return {
    name,
    type,
    resourceRichness,
    discoveryValue,
    isScanned: false,
    size: 10 + random() * 5,
  };
}

function generateStarSystem(random, systemId) {
  const planetCount = Math.floor(random() * GALAXY.maxPlanetsPerSystem) + 1;
  const planets = [];
  for (let i = 0; i < planetCount; i++) {
    planets.push(generatePlanet(random, systemId, i));
  }

  const x = random() * 5000 - 2500;
  const y = random() * 5000 - 2500;
  const starColor = ['#FFFFE0', '#FFFFFF', '#FFD700', '#FFA500'][Math.floor(random() * 4)];
  const starSize = 2 + random() * 5;

  return {
    id: systemId,
    name: `System-${systemId}`,
    x,
    y,
    starColor,
    starSize,
    planets,
    tradeStation: random() < TRADE_STATION_CHANCE,
    isVisited: false,
    discoveryValue: planets.reduce((sum, p) => sum + p.discoveryValue, 0),
  };
}

export function generateGalaxy(random) {
  const galaxy = [];
  for (let i = 0; i < GALAXY.size; i++) {
    galaxy.push(generateStarSystem(random, i));
  }
  return galaxy;
}