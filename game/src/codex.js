// codex.js: Codex/Discovery log panel visible during play
export function createCodex() {
  return {
    entries: [], // Full discovery log
    visible: true,
    expanded: false,
    scrollOffset: 0,
  };
}

export function codexAddEntry(codex, entry) {
  // entry: {name, type, value, resources, system, timestamp}
  codex.entries.unshift({ ...entry, id: Date.now() + Math.random() });
  if (codex.entries.length > 100) codex.entries.pop();
}

export function codexUpdate(codex, input) {
  if (input.codexToggle) {
    codex.expanded = !codex.expanded;
    codex.scrollOffset = 0;
  }
  if (codex.expanded && input.scrollUp) {
    codex.scrollOffset = Math.max(0, codex.scrollOffset - 1);
  }
  if (codex.expanded && input.scrollDown) {
    codex.scrollOffset = Math.min(
      Math.max(0, codex.entries.length - 8),
      codex.scrollOffset + 1
    );
  }
}

export function codexDraw(codex, ctx, canvas) {
  const { width, height } = canvas;

  if (codex.expanded) {
    drawExpandedCodex(codex, ctx, canvas);
  } else {
    drawCompactCodex(codex, ctx, canvas);
  }
}

function drawCompactCodex(codex, ctx, canvas) {
  const { width, height } = canvas;
  const x = width - 320;
  const y = 220;
  const w = 300;
  const maxEntries = 5;

  ctx.fillStyle = 'rgba(17, 20, 27, 0.9)';
  ctx.fillRect(x, y, w, 40 + maxEntries * 22);
  ctx.strokeStyle = '#4fc3f7';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, 40 + maxEntries * 22);

  // Header
  ctx.fillStyle = '#4fc3f7';
  ctx.font = 'bold 14px system-ui';
  ctx.textAlign = 'left';
  ctx.fillText('CODEX - DISCOVERIES', x + 12, y + 24);
  ctx.fillStyle = '#f2c94c';
  ctx.fillText(`${codex.entries.length} entries`, x + w - 100, y + 24);

  // Entries
  ctx.font = '12px system-ui';
  for (let i = 0; i < Math.min(codex.entries.length, maxEntries); i++) {
    const entry = codex.entries[i];
    const ey = y + 40 + i * 22;
    ctx.fillStyle = '#eef1f5';
    ctx.fillText(entry.name, x + 12, ey);
    ctx.fillStyle = '#f2c94c';
    ctx.fillText(`+${entry.value}`, x + w - 60, ey);
  }

  // Hint
  ctx.fillStyle = '#8b93a3';
  ctx.font = '10px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('Press C to expand', x + w / 2, y + 40 + maxEntries * 22 - 8);
}

function drawExpandedCodex(codex, ctx, canvas) {
  const { width, height } = canvas;
  const panelW = 500;
  const panelH = height - 100;
  const x = (width - panelW) / 2;
  const y = 50;
  const maxVisible = 12;

  // Backdrop
  ctx.fillStyle = 'rgba(8, 10, 16, 0.98)';
  ctx.fillRect(0, 0, width, height);

  // Panel
  ctx.fillStyle = 'rgba(17, 20, 27, 0.95)';
  ctx.fillRect(x, y, panelW, panelH);
  ctx.strokeStyle = '#4fc3f7';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, panelW, panelH);

  // Header
  ctx.fillStyle = '#4fc3f7';
  ctx.font = 'bold 24px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('STELLAR CODEX', width / 2, y + 40);

  ctx.fillStyle = '#f2c94c';
  ctx.font = '16px system-ui';
  ctx.fillText(`${codex.entries.length} Planets Discovered`, width / 2, y + 65);

  // Total score
  const totalValue = codex.entries.reduce((sum, e) => sum + e.value, 0);
  ctx.fillStyle = '#eef1f5';
  ctx.font = '14px system-ui';
  ctx.fillText(`Total Discovery Value: ${totalValue} credits`, width / 2, y + 85);

  // Column headers
  const colX = x + 20;
  ctx.fillStyle = '#8b93a3';
  ctx.font = 'bold 12px system-ui';
  ctx.textAlign = 'left';
  ctx.fillText('PLANET', colX, y + 115);
  ctx.fillText('TYPE', colX + 180, y + 115);
  ctx.fillText('SYSTEM', colX + 280, y + 115);
  ctx.fillText('VALUE', colX + 380, y + 115);
  ctx.fillText('RESOURCES', colX + 440, y + 115);

  // Separator
  ctx.strokeStyle = 'rgba(79, 195, 247, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 15, y + 120);
  ctx.lineTo(x + panelW - 15, y + 120);
  ctx.stroke();

  // Entries
  ctx.font = '13px system-ui';
  for (let i = 0; i < maxVisible; i++) {
    const idx = codex.scrollOffset + i;
    if (idx >= codex.entries.length) break;

    const entry = codex.entries[idx];
    const ey = y + 140 + i * 26;

    // Highlight if hovered (would need mouse tracking)
    ctx.fillStyle = '#eef1f5';
    ctx.textAlign = 'left';
    ctx.fillText(truncate(entry.name, 22), colX, ey);

    ctx.fillStyle = '#8b93a3';
    ctx.fillText(entry.type, colX + 180, ey);

    ctx.fillStyle = '#8b93a3';
    ctx.fillText(truncate(entry.system, 12), colX + 280, ey);

    ctx.fillStyle = '#f2c94c';
    ctx.textAlign = 'right';
    ctx.fillText(`+${entry.value}`, colX + 380, ey);

    ctx.fillStyle = '#8b93a3';
    ctx.textAlign = 'left';
    const resStr = Object.keys(entry.resources || {}).join(', ').toUpperCase();
    ctx.fillText(truncate(resStr || '—', 20), colX + 440, ey);
  }

  // Scroll indicator
  if (codex.entries.length > maxVisible) {
    ctx.fillStyle = '#8b93a3';
    ctx.font = '11px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(
      `↑/↓ to scroll  (${codex.scrollOffset + 1}-${Math.min(codex.scrollOffset + maxVisible, codex.entries.length)} of ${codex.entries.length})`,
      width / 2,
      y + panelH - 20
    );
  }

  // Close hint
  ctx.fillStyle = '#8b93a3';
  ctx.font = '12px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('Press C to close', width / 2, y + panelH + 20);
}

function truncate(str, maxLen) {
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen - 1) + '…';
}