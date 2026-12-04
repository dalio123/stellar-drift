// economy.js: Trade stations, buying/selling, upgrades
import { MAX_FUEL } from './config.js';

export const TRADE_MODE = {
  MAIN: 0,
  SELL: 1,
  BUY_FUEL: 2,
  BUY_UPGRADES: 3,
};

export function createEconomy() {
  return {
    mode: TRADE_MODE.MAIN,
    station: null,
    selectedItem: 0,
    message: '',
    messageTimer: 0,
  };
}

export function economyEnter(econ, station, ship) {
  econ.station = station;
  econ.mode = TRADE_MODE.MAIN;
  econ.selectedItem = 0;
  econ.message = 'Welcome to the Trade Station';
  econ.messageTimer = 2;
}

export function economyExit(econ) {
  econ.station = null;
  econ.mode = TRADE_MODE.MAIN;
}

export function economyUpdate(econ, dt, input, ship) {
  if (!econ.station) return;

  if (econ.messageTimer > 0) {
    econ.messageTimer -= dt;
    if (econ.messageTimer <= 0) econ.message = '';
  }

  // Navigation
  const maxItems = getMaxItems(econ.mode, ship);
  if (input.upPressed) {
    econ.selectedItem = (econ.selectedItem - 1 + maxItems) % maxItems;
  }
  if (input.downPressed) {
    econ.selectedItem = (econ.selectedItem + 1) % maxItems;
  }

  // Confirm action
  if (input.confirmPressed) {
    const result = handleConfirm(econ, ship);
    if (result === 'exit') return 'exit';
  }

  // Back
  if (input.backPressed) {
    if (econ.mode === TRADE_MODE.MAIN) {
      // Exit trade
      econ.message = 'Leaving station...';
      econ.messageTimer = 1;
      return 'exit';
    } else {
      econ.mode = TRADE_MODE.MAIN;
      econ.selectedItem = 0;
    }
  }

  return null;
}

function getMaxItems(mode, ship) {
  switch (mode) {
    case TRADE_MODE.MAIN: return 4;
    case TRADE_MODE.SELL: return Object.keys(ship.cargo).length || 1;
    case TRADE_MODE.BUY_FUEL: return 1;
    case TRADE_MODE.BUY_UPGRADES: return 4;
    default: return 1;
  }
}

function handleConfirm(econ, ship) {
  const station = econ.station;
  const item = econ.selectedItem;

  switch (econ.mode) {
    case TRADE_MODE.MAIN:
      if (item === 0) econ.mode = TRADE_MODE.SELL;
      else if (item === 1) econ.mode = TRADE_MODE.BUY_FUEL;
      else if (item === 2) econ.mode = TRADE_MODE.BUY_UPGRADES;
      else if (item === 3) return 'exit';
      econ.selectedItem = 0;
      break;

    case TRADE_MODE.SELL:
      sellCargo(econ, ship, item);
      break;

    case TRADE_MODE.BUY_FUEL:
      buyFuel(econ, ship);
      break;

    case TRADE_MODE.BUY_UPGRADES:
      buyUpgrade(econ, ship, item);
      break;
  }
}

function sellCargo(econ, ship, index) {
  const cargoEntries = Object.entries(ship.cargo);
  if (cargoEntries.length === 0) {
    econ.message = 'No cargo to sell';
    econ.messageTimer = 2;
    return;
  }

  const [type, amount] = cargoEntries[index];
  const basePrices = {
    iron: 10, copper: 25, gold: 100, uranium: 250, crystal: 500, gas: 50,
  };
  const basePrice = basePrices[type] || 10;
  const price = Math.floor(basePrice * econ.station.priceMultiplier * amount);

  shipRemoveCargo(ship, type, amount);
  shipEarn(ship, price);
  econ.message = `Sold ${amount} ${type} for ${price} credits`;
  econ.messageTimer = 2;

  // If cargo empty, go back to main
  if (Object.keys(ship.cargo).length === 0) {
    econ.mode = TRADE_MODE.MAIN;
    econ.selectedItem = 0;
  }
}

function buyFuel(econ, ship) {
  const station = econ.station;
  const maxFuel = MAX_FUEL * ship.upgrades.tank;
  const needed = maxFuel - ship.fuel;
  if (needed <= 0) {
    econ.message = 'Fuel tanks full';
    econ.messageTimer = 2;
    return;
  }

  const pricePerUnit = station.fuelPrice;
  const maxAffordable = Math.floor(ship.credits / pricePerUnit);
  const toBuy = Math.min(needed, maxAffordable, 10); // Buy in chunks of 10

  if (toBuy <= 0) {
    econ.message = `Need ${pricePerUnit} credits per fuel unit`;
    econ.messageTimer = 2;
    return;
  }

  const cost = toBuy * pricePerUnit;
  shipPay(ship, cost);
  shipRefuel(ship, toBuy);
  econ.message = `Bought ${toBuy} fuel for ${cost} credits`;
  econ.messageTimer = 2;
}

function buyUpgrade(econ, ship, index) {
  const upgradeTypes = ['thrust', 'tank', 'scanner', 'cargo'];
  const type = upgradeTypes[index];
  const costs = {
    thrust: [500, 1500, 4000, 10000],
    tank: [400, 1200, 3500, 9000],
    scanner: [300, 1000, 3000, 8000],
    cargo: [200, 800, 2500, 7000],
  };

  const level = Math.round((ship.upgrades[type] - 1) * 2); // 1.0->0, 1.5->1, 2.0->2...
  if (level >= costs[type].length) {
    econ.message = `${type.toUpperCase()} maxed out`;
    econ.messageTimer = 2;
    return;
  }

  const cost = costs[type][level];
  if (!shipPay(ship, cost)) {
    econ.message = `Need ${cost} credits`;
    econ.messageTimer = 2;
    return;
  }

  ship.upgrades[type] += 0.5;
  if (type === 'tank') ship.maxFuel = MAX_FUEL * ship.upgrades.tank;
  econ.message = `${type.toUpperCase()} upgraded to ${ship.upgrades[type].toFixed(1)}x`;
  econ.messageTimer = 2;
}

export function economyDraw(econ, ship, ctx, canvas) {
  const { width, height } = canvas;

  // Backdrop
  ctx.fillStyle = '#080a10';
  ctx.fillRect(0, 0, width, height);

  // Station background
  drawStationBackground(ctx, canvas, econ.station);

  // Main panel
  const panelWidth = 500;
  const panelX = (width - panelWidth) / 2;
  const panelY = 80;

  let lines = [];
  let selectedIndex = econ.selectedItem;

  switch (econ.mode) {
    case TRADE_MODE.MAIN:
      lines = [
        'TRADE STATION',
        '',
        '1. SELL CARGO',
        '2. BUY FUEL',
        '3. BUY UPGRADES',
        '4. DEPART',
      ];
      break;

    case TRADE_MODE.SELL:
      lines = ['SELL CARGO', ''];
      const cargoEntries = Object.entries(ship.cargo);
      if (cargoEntries.length === 0) {
        lines.push('  (Empty)');
      } else {
        const basePrices = { iron: 10, copper: 25, gold: 100, uranium: 250, crystal: 500, gas: 50 };
        for (let i = 0; i < cargoEntries.length; i++) {
          const [type, amount] = cargoEntries[i];
          const price = Math.floor((basePrices[type] || 10) * econ.station.priceMultiplier * amount);
          lines.push(`  ${type.toUpperCase()}: ${amount}  →  ${price} cr`);
        }
      }
      lines.push('', 'ESC: Back');
      break;

    case TRADE_MODE.BUY_FUEL:
      const maxFuel = MAX_FUEL * ship.upgrades.tank;
      const needed = maxFuel - ship.fuel;
      const price = econ.station.fuelPrice;
      lines = [
        'BUY FUEL',
        '',
        `Current: ${ship.fuel.toFixed(1)} / ${maxFuel}`,
        `Price: ${price} cr/unit`,
        `Credits: ${ship.credits}`,
        '',
        needed > 0 ? `Fill ${Math.min(needed, 10)} units (${Math.min(needed, 10) * price} cr)` : 'Tanks full',
        '',
        'ESC: Back',
      ];
      break;

    case TRADE_MODE.BUY_UPGRADES:
      lines = ['BUY UPGRADES', '', `Credits: ${ship.credits}`, ''];
      const upgradeTypes = ['thrust', 'tank', 'scanner', 'cargo'];
      const costs = {
        thrust: [500, 1500, 4000, 10000],
        tank: [400, 1200, 3500, 9000],
        scanner: [300, 1000, 3000, 8000],
        cargo: [200, 800, 2500, 7000],
      };
      const desc = {
        thrust: 'Engine power & speed',
        tank: 'Fuel capacity',
        scanner: 'Scan speed & range',
        cargo: 'Cargo capacity',
      };
      for (let i = 0; i < upgradeTypes.length; i++) {
        const type = upgradeTypes[i];
        const level = Math.round((ship.upgrades[type] - 1) * 2);
        if (level >= costs[type].length) {
          lines.push(`  ${type.toUpperCase()}: MAXED`);
        } else {
          const cost = costs[type][level];
          const canAfford = ship.credits >= cost ? '' : ' (insufficient)';
          lines.push(`  ${type.toUpperCase()} → ${(ship.upgrades[type] + 0.5).toFixed(1)}x  ${cost} cr${canAfford}`);
          lines.push(`    ${desc[type]}`);
        }
      }
      lines.push('', 'ESC: Back');
      break;
  }

  const lineHeight = 28;
  const panelHeight = 40 + lines.length * lineHeight;

  // Panel background
  ctx.fillStyle = 'rgba(17, 20, 27, 0.95)';
  ctx.fillRect(panelX, panelY, panelWidth, panelHeight);
  ctx.strokeStyle = '#4fc3f7';
  ctx.lineWidth = 2;
  ctx.strokeRect(panelX, panelY, panelWidth, panelHeight);

  // Draw lines
  ctx.textAlign = 'left';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const y = panelY + 30 + i * lineHeight;
    const isSelectable = isLineSelectable(econ.mode, i, ship);

    if (isSelectable && selectedIndex === getSelectableIndex(econ.mode, i, ship)) {
      // Highlight
      ctx.fillStyle = 'rgba(79, 195, 247, 0.2)';
      ctx.fillRect(panelX + 10, y - 4, panelWidth - 20, lineHeight);
      ctx.fillStyle = '#4fc3f7';
      ctx.font = 'bold 18px system-ui';
      ctx.fillText('► ' + line, panelX + 20, y + 20);
    } else {
      const color = line.startsWith('  ') ? '#8b93a3' : '#eef1f5';
      ctx.fillStyle = color;
      ctx.font = line.startsWith('    ') ? '14px system-ui' : '18px system-ui';
      ctx.fillText(line, panelX + 20, y + 20);
    }
  }

  // Message
  if (econ.message) {
    ctx.fillStyle = '#f2c94c';
    ctx.font = 'bold 18px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(econ.message, width / 2, height - 40);
  }
}

function isLineSelectable(mode, lineIndex, ship) {
  if (mode === TRADE_MODE.MAIN) return lineIndex >= 2 && lineIndex <= 5;
  if (mode === TRADE_MODE.SELL) return lineIndex >= 2 && lineIndex < 2 + Object.keys(ship.cargo).length;
  if (mode === TRADE_MODE.BUY_FUEL) return lineIndex === 6 && ship.fuel < MAX_FUEL * ship.upgrades.tank;
  if (mode === TRADE_MODE.BUY_UPGRADES) {
    const upgradeTypes = ['thrust', 'tank', 'scanner', 'cargo'];
    const costs = {
      thrust: [500, 1500, 4000, 10000],
      tank: [400, 1200, 3500, 9000],
      scanner: [300, 1000, 3000, 8000],
      cargo: [200, 800, 2500, 7000],
    };
    const selectableLines = [];
    for (let i = 0; i < upgradeTypes.length; i++) {
      const type = upgradeTypes[i];
      const level = Math.round((ship.upgrades[type] - 1) * 2);
      if (level < costs[type].length) selectableLines.push(4 + i * 2);
    }
    return selectableLines.includes(lineIndex);
  }
  return false;
}

function getSelectableIndex(mode, lineIndex, ship) {
  if (mode === TRADE_MODE.MAIN) return lineIndex - 2;
  if (mode === TRADE_MODE.SELL) return lineIndex - 2;
  if (mode === TRADE_MODE.BUY_FUEL) return 0;
  if (mode === TRADE_MODE.BUY_UPGRADES) {
    const upgradeTypes = ['thrust', 'tank', 'scanner', 'cargo'];
    const costs = {
      thrust: [500, 1500, 4000, 10000],
      tank: [400, 1200, 3500, 9000],
      scanner: [300, 1000, 3000, 8000],
      cargo: [200, 800, 2500, 7000],
    };
    let idx = 0;
    for (let i = 0; i < upgradeTypes.length; i++) {
      const type = upgradeTypes[i];
      const level = Math.round((ship.upgrades[type] - 1) * 2);
      if (level < costs[type].length) {
        if (4 + i * 2 === lineIndex) return idx;
        idx++;
      }
    }
    return 0;
  }
  return 0;
}

function drawStationBackground(ctx, canvas, station) {
  const { width, height } = canvas;
  const time = Date.now() * 0.001;

  // Subtle animated geometric background
  ctx.strokeStyle = 'rgba(79, 195, 247, 0.05)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 10; i++) {
    const x = (i / 10) * width + Math.sin(time + i) * 20;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + Math.sin(time * 0.5 + i) * 40, height);
    ctx.stroke();
  }

  // Station silhouette
  ctx.fillStyle = 'rgba(79, 195, 247, 0.1)';
  ctx.beginPath();
  ctx.moveTo(width * 0.1, height * 0.8);
  ctx.lineTo(width * 0.15, height * 0.3);
  ctx.lineTo(width * 0.2, height * 0.5);
  ctx.lineTo(width * 0.25, height * 0.2);
  ctx.lineTo(width * 0.3, height * 0.6);
  ctx.lineTo(width * 0.35, height * 0.8);
  ctx.closePath();
  ctx.fill();
}

// Re-export ship helpers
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