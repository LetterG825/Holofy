/**
 * Shared Solid & Multi-Stop Linear Gradient Color Utilities.
 * - Solid colors stay plain `#RRGGBB` strings (100% backwards-compatible).
 * - Gradients use canonical CSS strings: `linear-gradient(135deg, #FDE68A 0%, #B45309 100%)`.
 * - Provides parsing, serialization, luminance checks, Canvas2D fill resolution, and 256x1 LUT painting.
 */

export function normalizeHexColor(hex) {
  const raw = String(hex || '').trim().toUpperCase();
  const n = raw.startsWith('#') ? raw : `#${raw}`;
  if (/^#[0-9A-F]{3}$/.test(n)) {
    return `#${n[1]}${n[1]}${n[2]}${n[2]}${n[3]}${n[3]}`;
  }
  return /^#[0-9A-F]{6}$/.test(n) ? n : null;
}

export function isGradientColor(val) {
  return typeof val === 'string' && val.trim().toLowerCase().startsWith('linear-gradient(');
}

export function parseGradientColor(val) {
  if (!isGradientColor(val)) return null;
  const inner = val.trim().slice(val.indexOf('(') + 1, val.lastIndexOf(')'));
  const parts = inner.split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length < 2) return null;

  let angle = 135;
  let startIdx = 0;
  const degMatch = parts[0].match(/^(-?\d+(?:\.\d+)?)deg$/i);
  if (degMatch) {
    angle = ((Number(degMatch[1]) % 360) + 360) % 360;
    startIdx = 1;
  } else if (/^to\s+right$/i.test(parts[0])) {
    angle = 90;
    startIdx = 1;
  } else if (/^to\s+bottom$/i.test(parts[0])) {
    angle = 180;
    startIdx = 1;
  }

  const rawStops = parts.slice(startIdx);
  if (rawStops.length < 2) return null;

  const stops = [];
  for (let i = 0; i < rawStops.length; i++) {
    const tokens = rawStops[i].split(/\s+/).filter(Boolean);
    const hex = normalizeHexColor(tokens[0]);
    if (!hex) continue;
    let pos = i / Math.max(1, rawStops.length - 1);
    if (tokens[1] && tokens[1].endsWith('%')) {
      const pct = parseFloat(tokens[1]);
      if (Number.isFinite(pct)) pos = Math.max(0, Math.min(1, pct / 100));
    }
    stops.push({ pos: Math.round(pos * 100) / 100, color: hex });
  }
  if (stops.length < 2) return null;
  stops.sort((a, b) => a.pos - b.pos);
  return { angle, stops };
}

export function serializeGradientColor(angle, stops) {
  const cleanAngle = ((Math.round(Number(angle) || 135) % 360) + 360) % 360;
  const sorted = [...(stops || [])]
    .map((s) => ({
      pos: Math.max(0, Math.min(1, Number(s?.pos) || 0)),
      color: normalizeHexColor(s?.color) || '#FFFFFF'
    }))
    .sort((a, b) => a.pos - b.pos);
  if (sorted.length < 2) return sorted[0]?.color || '#FFFFFF';
  const stopStr = sorted.map((s) => `${s.color} ${Math.round(s.pos * 100)}%`).join(', ');
  return `linear-gradient(${cleanAngle}deg, ${stopStr})`;
}

export function normalizeColorOrGradient(val) {
  if (isGradientColor(val)) {
    const parsed = parseGradientColor(val);
    return parsed ? serializeGradientColor(parsed.angle, parsed.stops) : null;
  }
  return normalizeHexColor(val);
}

export function getRepresentativeHex(val, fallback = '#F5B971') {
  const parsed = parseGradientColor(val);
  if (parsed && parsed.stops.length > 0) {
    return parsed.stops[0].color;
  }
  return normalizeHexColor(val) || fallback;
}

export function isFillColorLight(val) {
  const parsed = parseGradientColor(val);
  const hexes = parsed ? parsed.stops.map((s) => s.color) : [normalizeHexColor(val) || '#0C1220'];
  let totalLuma = 0;
  for (const hex of hexes) {
    const c = hex.replace('#', '');
    const r = parseInt(c.slice(0, 2), 16) || 0;
    const g = parseInt(c.slice(2, 4), 16) || 0;
    const b = parseInt(c.slice(4, 6), 16) || 0;
    totalLuma += 0.299 * r + 0.587 * g + 0.114 * b;
  }
  return totalLuma / Math.max(1, hexes.length) > 155;
}

/**
 * Resolve a solid hex or `linear-gradient(...)` into a Canvas2D fillStyle / strokeStyle
 * aligned to the target bounding box `(x0, y0, x1, y1)`.
 */
export function resolveCanvasColor(ctx, val, x0, y0, x1, y1) {
  const parsed = parseGradientColor(val);
  if (!parsed) return normalizeHexColor(val) || String(val || '#FFFFFF');

  const cx = (x0 + x1) * 0.5;
  const cy = (y0 + y1) * 0.5;
  const w = Math.max(1, Math.abs(x1 - x0));
  const h = Math.max(1, Math.abs(y1 - y0));

  // CSS linear-gradient angle convention: 0deg = bottom->top, 90deg = left->right, 180deg = top->bottom
  const rad = (parsed.angle * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  const halfSpan = (Math.abs(dx) * w + Math.abs(dy) * h) * 0.5;

  const grad = ctx.createLinearGradient(
    cx - dx * halfSpan,
    cy - dy * halfSpan,
    cx + dx * halfSpan,
    cy + dy * halfSpan
  );
  for (const stop of parsed.stops) {
    grad.addColorStop(Math.max(0, Math.min(1, stop.pos)), stop.color);
  }
  return grad;
}

/**
 * Paint a solid hex or `linear-gradient(...)` into a 256x1 canvas LUT and return
 * the shader direction vector `(dirX, dirY)` in UV space (origin bottom-left).
 */
export function paintColorLUTCanvas(canvas, val, fallbackHex = '#0C1220') {
  const ctx = canvas.getContext('2d');
  const parsed = parseGradientColor(val);
  if (!parsed) {
    ctx.fillStyle = normalizeHexColor(val) || fallbackHex;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return { dirX: 0, dirY: -1 };
  }
  const g = ctx.createLinearGradient(0, 0, canvas.width, 0);
  for (const s of parsed.stops) {
    g.addColorStop(Math.max(0, Math.min(1, s.pos)), s.color);
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Convert CSS angle (0=up, 90=right, 180=down) to GLSL UV space (x right, y up)
  const rad = (parsed.angle * Math.PI) / 180;
  return { dirX: Math.sin(rad), dirY: Math.cos(rad) };
}
