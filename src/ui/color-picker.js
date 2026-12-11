/**
 * Unified Inline HSV + Multi-Stop Gradient Color Picker & Photoshop-Style Custom Foil Gradient Editor.
 * - Every color control uses the same wide rectangular clickable swatch + trailing HEX/渐变 input bar.
 * - Gradient-capable targets reuse the exact same `.grad-bar` + draggable `.grad-stop-handle` editor inside `#palette-box`.
 */
import {
  getRepresentativeHex,
  isFillColorLight,
  isGradientColor,
  normalizeColorOrGradient,
  normalizeHexColor,
  parseGradientColor,
  serializeGradientColor
} from '../canvas/color-fill.js';
import { COLOR_SWATCHES, COLOR_TITLES, COLOR_TRIGGERS, GRADIENT_SWATCHES } from '../config/presets.js';

const GRADIENT_TARGETS = new Set([
  'accent',
  'backAccent',
  'back',
  'titleColor',
  'subtitleColor',
  'rarityColor',
  'editionColor',
  'backHeaderColor',
  'backNoteColor',
  'tcgBg'
]);

const GRADIENT_ANGLES = [
  { angle: 135, label: '斜向 135°' },
  { angle: 90, label: '水平 90°' },
  { angle: 180, label: '垂直 180°' }
];

function hsvToHex(h, s, v) {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (n) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0
  ];
}

function hexToHsv(hex) {
  const clean = (normalizeHexColor(hex) || '#FFFFFF').replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  if (h < 0) h += 360;
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

function shiftHexLightness(hex, deltaV = -0.24, deltaH = 26) {
  const { h, s, v } = hexToHsv(hex);
  const nextH = (h + deltaH + 360) % 360;
  const nextS = Math.min(1, Math.max(0.22, s + 0.14));
  const nextV = v > 0.45 ? Math.max(0.18, v + deltaV) : Math.min(0.96, v + 0.34);
  return hsvToHex(nextH, nextS, nextV);
}

function sampleStopsHexAt(stops, pos) {
  const sorted = [...stops].sort((a, b) => a.pos - b.pos);
  if (pos <= sorted[0].pos) return sorted[0].color;
  if (pos >= sorted[sorted.length - 1].pos) return sorted[sorted.length - 1].color;
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i], b = sorted[i + 1];
    if (pos >= a.pos && pos <= b.pos) {
      const t = b.pos > a.pos ? (pos - a.pos) / (b.pos - a.pos) : 0;
      const ca = hexToRgb(a.color), cb = hexToRgb(b.color);
      return `#${[0, 1, 2].map((k) => Math.round(ca[k] + (cb[k] - ca[k]) * t).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
    }
  }
  return sorted[0].color;
}

export function createColorAndGradientUI({ $, state, engine, refreshAllCardOverlays, markHoloPresetCustom, showToast }) {
  // Custom holographic foil palette stops
  const customPaletteStops = [
    { id: 1, pos: 0.0, color: '#FF6B8B' },
    { id: 2, pos: 0.34, color: '#FFD966' },
    { id: 3, pos: 0.68, color: '#5EEAD4' },
    { id: 4, pos: 1.0, color: '#A78BFA' }
  ];
  let nextStopId = 5;
  let activeGradStopId = 1;

  // Inline color picker state (supports solid & multi-stop gradient mode)
  let activeColorTarget = null;
  let paletteHSV = hexToHsv(getRepresentativeHex(state.meta.accentColor));
  let palGradMode = false;
  let palGradAngle = 135;
  let palGradStops = [];
  let palGradActiveStopId = 1;
  let palGradNextId = 100;

  const palettePopover = $('palette-box');
  const USED_COLORS_KEY = 'holofy_used_colors_v2';
  const MAX_USED_COLORS = 8;

  const normalizeHex = normalizeHexColor;

  let usedColors = [];
  function saveUsedColors() {
    try {
      localStorage.setItem(USED_COLORS_KEY, JSON.stringify(usedColors));
    } catch {}
  }

  (function initUsedColors() {
    let stored = [];
    try {
      const parsed = JSON.parse(localStorage.getItem(USED_COLORS_KEY) || '[]');
      if (Array.isArray(parsed)) stored = parsed.map(normalizeHex).filter(Boolean);
    } catch {}
    const initialCardColors = [
      state.meta.accentColor,
      state.meta.subtitleColor,
      state.meta.edgeColor1,
      state.meta.backColor,
      state.meta.titleColor,
      state.meta.edgeColor2,
      state.meta.backNoteColor,
      state.meta.rarityColor
    ].map((c) => getRepresentativeHex(c, '')).filter(Boolean);
    const merged = [];
    for (const c of [...stored, ...initialCardColors]) {
      if (!merged.includes(c)) merged.push(c);
      if (merged.length >= MAX_USED_COLORS) break;
    }
    usedColors = merged;
    saveUsedColors();
  })();

  const getActiveGradStop = () =>
    customPaletteStops.find((s) => s.id === activeGradStopId) || customPaletteStops[0];

  const getActivePalGradStop = () =>
    palGradStops.find((s) => s.id === palGradActiveStopId) || palGradStops[0];

  function drawSVCanvas(hue) {
    const canvas = $('sv-canvas');
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = `hsl(${hue}, 100%, 50%)`;
    ctx.fillRect(0, 0, w, h);

    const whiteGrad = ctx.createLinearGradient(0, 0, w, 0);
    whiteGrad.addColorStop(0, '#ffffff');
    whiteGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = whiteGrad;
    ctx.fillRect(0, 0, w, h);

    const blackGrad = ctx.createLinearGradient(0, 0, 0, h);
    blackGrad.addColorStop(0, 'rgba(0,0,0,0)');
    blackGrad.addColorStop(1, '#000000');
    ctx.fillStyle = blackGrad;
    ctx.fillRect(0, 0, w, h);
  }

  function syncPaletteVisual(hex) {
    const cleanHex = normalizeHex(hex) || '#FFFFFF';
    paletteHSV = hexToHsv(cleanHex);
    $('hue-slider').value = String(Math.round(paletteHSV.h));
    drawSVCanvas(paletteHSV.h);
    $('sv-cursor').style.left = `${paletteHSV.s * 100}%`;
    $('sv-cursor').style.top = `${(1 - paletteHSV.v) * 100}%`;
    document.querySelectorAll('#palette-box .swatch-dot[data-hex]').forEach((dot) => {
      dot.classList.toggle('active', dot.dataset.hex.toUpperCase() === cleanHex.toUpperCase());
    });
  }

  function formatColorInputDisplay(val) {
    return isGradientColor(val) ? '渐变' : (normalizeHex(val) || '#FFFFFF');
  }

  function applyStandardColor(target, metaKey, previewId, hexId, rawVal, syncPalette, onApply) {
    const allowGrad = GRADIENT_TARGETS.has(target);
    const n = allowGrad ? normalizeColorOrGradient(rawVal) : normalizeHex(rawVal);
    if (!n) {
      if ($(hexId)) $(hexId).value = formatColorInputDisplay(state.meta[metaKey]);
      return;
    }
    state.meta[metaKey] = n;
    if ($(previewId)) $(previewId).style.background = n;
    if ($(hexId)) $(hexId).value = formatColorInputDisplay(n);
    if (syncPalette && activeColorTarget === target) {
      syncPaletteFromTargetValue(target, n);
    }
    onApply(n);
  }

  const applyAccentColor = (val, sync = true) =>
    applyStandardColor('accent', 'accentColor', 'accent-preview', 'inp-accent-hex', val, sync, (n) => {
      engine.setAccentColor(getRepresentativeHex(n, '#F5B971'));
      refreshAllCardOverlays();
    });
  const applyBackAccentColor = (val, sync = true) =>
    applyStandardColor('backAccent', 'backAccentColor', 'back-accent-preview', 'inp-back-accent-hex', val, sync, (n) => {
      engine.setBackAccentColor(getRepresentativeHex(n, '#F5B971'));
      refreshAllCardOverlays();
    });
  const applyBackColor = (val, sync = true) =>
    applyStandardColor('back', 'backColor', 'back-color-preview', 'inp-back-color-hex', val, sync, (n) => {
      if (!state.backNoteColorCustom) {
        const autoNote = isFillColorLight(n) ? '#161B26' : '#EBF0FA';
        state.meta.backNoteColor = autoNote;
        if ($('back-note-color-preview')) $('back-note-color-preview').style.background = autoNote;
        if ($('inp-back-note-color-hex')) $('inp-back-note-color-hex').value = autoNote;
      }
      engine.setBackColor(n);
      refreshAllCardOverlays();
    });
  const applyEdgeColor1 = (hex, sync = true) =>
    applyStandardColor('edge1', 'edgeColor1', 'edge-color1-preview', 'inp-edge-color1-hex', hex, sync, (n) => {
      engine.setEdgeColor1(n);
      markHoloPresetCustom();
    });
  const applyEdgeColor2 = (hex, sync = true) =>
    applyStandardColor('edge2', 'edgeColor2', 'edge-color2-preview', 'inp-edge-color2-hex', hex, sync, (n) => {
      engine.setEdgeColor2(n);
      markHoloPresetCustom();
    });
  const applyTitleColor = (val, sync = true) =>
    applyStandardColor('titleColor', 'titleColor', 'title-color-preview', 'inp-title-color-hex', val, sync, () =>
      refreshAllCardOverlays()
    );
  const applySubtitleColor = (val, sync = true) =>
    applyStandardColor('subtitleColor', 'subtitleColor', 'subtitle-color-preview', 'inp-subtitle-color-hex', val, sync, () =>
      refreshAllCardOverlays()
    );
  const applyRarityColor = (val, sync = true) =>
    applyStandardColor('rarityColor', 'rarityColor', 'rarity-color-preview', 'inp-rarity-color-hex', val, sync, () =>
      refreshAllCardOverlays()
    );
  const applyEditionColor = (val, sync = true) =>
    applyStandardColor('editionColor', 'editionColor', 'edition-color-preview', 'inp-edition-color-hex', val, sync, () =>
      refreshAllCardOverlays()
    );
  const applyBackHeaderColor = (val, sync = true) =>
    applyStandardColor('backHeaderColor', 'backHeaderColor', 'back-header-color-preview', 'inp-back-header-color-hex', val, sync, () =>
      refreshAllCardOverlays()
    );
  const applyBackNoteColor = (val, sync = true) =>
    applyStandardColor('backNoteColor', 'backNoteColor', 'back-note-color-preview', 'inp-back-note-color-hex', val, sync, () => {
      state.backNoteColorCustom = true;
      refreshAllCardOverlays();
    });
  const applyTcgBgColor = (val, sync = true) =>
    applyStandardColor('tcgBg', 'tcgBgColor', 'tcg-bg-color-preview', 'inp-tcg-bg-color-hex', val, sync, () =>
      refreshAllCardOverlays()
    );
  const applyTcgAttrColor = (val, sync = true) =>
    applyStandardColor('tcgAttr', 'tcgAttrColor', 'tcg-attr-color-preview', 'inp-tcg-attr-color-hex', val, sync, () =>
      refreshAllCardOverlays()
    );

  function applyGradStopColor(hex, syncPalette = true) {
    const stop = getActiveGradStop();
    if (!stop) return;
    const n = normalizeHex(hex);
    if (!n) {
      if ($('inp-grad-stop-hex')) $('inp-grad-stop-hex').value = stop.color.toUpperCase();
      return;
    }
    stop.color = n;
    if (syncPalette && activeColorTarget === 'gradStop') syncPaletteVisual(n);
    engine.setCustomPaletteStops(customPaletteStops);
    renderCustomGradientUI();
    markHoloPresetCustom();
  }

  const targetAppliers = {
    accent: applyAccentColor,
    backAccent: applyBackAccentColor,
    back: applyBackColor,
    edge1: applyEdgeColor1,
    edge2: applyEdgeColor2,
    gradStop: applyGradStopColor,
    titleColor: applyTitleColor,
    subtitleColor: applySubtitleColor,
    rarityColor: applyRarityColor,
    editionColor: applyEditionColor,
    backHeaderColor: applyBackHeaderColor,
    backNoteColor: applyBackNoteColor,
    tcgBg: applyTcgBgColor,
    tcgAttr: applyTcgAttrColor
  };

  function applyColorByTarget(target, val, syncPalette = true) {
    (targetAppliers[target] || applyAccentColor)(val, syncPalette);
  }

  function getColorByTarget(target) {
    if (target === 'gradStop') return getActiveGradStop()?.color || '#FF6B8B';
    const keyMap = {
      accent: 'accentColor',
      backAccent: 'backAccentColor',
      back: 'backColor',
      edge1: 'edgeColor1',
      edge2: 'edgeColor2',
      titleColor: 'titleColor',
      subtitleColor: 'subtitleColor',
      rarityColor: 'rarityColor',
      editionColor: 'editionColor',
      backHeaderColor: 'backHeaderColor',
      backNoteColor: 'backNoteColor',
      tcgBg: 'tcgBgColor',
      tcgAttr: 'tcgAttrColor'
    };
    return state.meta[keyMap[target] || 'accentColor'];
  }

  // ==================== INLINE MULTI-STOP GRADIENT EDITOR (REUSING .grad-bar / .grad-stop-handle) ====================
  function updatePalGradAngleLabel() {
    const btn = $('btn-pal-grad-angle');
    if (!btn) return;
    const found = GRADIENT_ANGLES.find((a) => a.angle === palGradAngle);
    btn.textContent = found ? found.label : `${palGradAngle}°`;
  }

  function updatePalGradBarVisual() {
    const bar = $('pal-grad-bar');
    if (!bar || palGradStops.length < 2) return;
    const sorted = [...palGradStops].sort((a, b) => a.pos - b.pos);
    bar.style.background = `linear-gradient(to right, ${sorted.map((s) => `${s.color} ${(s.pos * 100).toFixed(1)}%`).join(', ')})`;
  }

  function syncPalGradReadout() {
    const stop = getActivePalGradStop();
    if (!stop) return;
    if ($('pal-grad-stop-pos')) $('pal-grad-stop-pos').textContent = `${Math.round(stop.pos * 100)}%`;
    if ($('btn-pal-grad-del')) $('btn-pal-grad-del').disabled = palGradStops.length <= 2;
    updatePalGradAngleLabel();
  }

  function syncPalGradHandleStates() {
    const track = $('pal-grad-stops-track');
    if (!track) return;
    track.querySelectorAll('.grad-stop-handle').forEach((el) => {
      const id = Number(el.dataset.stopId);
      const stop = palGradStops.find((s) => s.id === id);
      if (!stop) return;
      el.classList.toggle('active', id === palGradActiveStopId);
      el.style.left = `${(stop.pos * 100).toFixed(2)}%`;
      const chip = el.querySelector('.grad-stop-chip');
      if (chip) chip.style.background = stop.color;
    });
  }

  function commitPalGradientToTarget() {
    if (!activeColorTarget || !palGradMode || palGradStops.length < 2) return;
    const gradStr = serializeGradientColor(palGradAngle, palGradStops);
    applyColorByTarget(activeColorTarget, gradStr, false);
    document.querySelectorAll('#grad-swatch-row .swatch-dot').forEach((dot) => {
      dot.classList.toggle('active', dot.dataset.grad === gradStr);
    });
  }

  function renderPalGradientUI() {
    const bar = $('pal-grad-bar');
    const track = $('pal-grad-stops-track');
    if (!bar || !track) return;
    updatePalGradBarVisual();
    track.innerHTML = '';

    const sorted = [...palGradStops].sort((a, b) => a.pos - b.pos);
    for (const s of sorted) {
      const handle = document.createElement('div');
      handle.className = `grad-stop-handle${s.id === palGradActiveStopId ? ' active' : ''}`;
      handle.dataset.stopId = String(s.id);
      handle.style.left = `${(s.pos * 100).toFixed(2)}%`;
      handle.title = `拖动调整色标位置 (${Math.round(s.pos * 100)}%)`;
      handle.innerHTML = `<span class="grad-stop-chip" style="background:${s.color}"></span>`;

      handle.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        palGradActiveStopId = s.id;
        syncPalGradHandleStates();
        syncPalGradReadout();
        syncPaletteVisual(s.color);

        const barRect = bar.getBoundingClientRect();
        const onMove = (ev) => {
          const nextPos = Math.round(Math.max(0, Math.min(1, (ev.clientX - barRect.left) / barRect.width)) * 100) / 100;
          if (nextPos === s.pos) return;
          s.pos = nextPos;
          updatePalGradBarVisual();
          syncPalGradHandleStates();
          syncPalGradReadout();
          commitPalGradientToTarget();
        };
        const onUp = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      });

      track.appendChild(handle);
    }
    syncPalGradReadout();
  }

  function syncPaletteFromTargetValue(target, val) {
    const supportsGrad = GRADIENT_TARGETS.has(target);
    const toggleBtn = $('btn-palette-grad-toggle');
    const gradSec = $('palette-grad-section');
    const gradSwatchGroup = $('grad-swatch-group');

    toggleBtn?.classList.toggle('hidden', !supportsGrad);

    if (supportsGrad && isGradientColor(val)) {
      const parsed = parseGradientColor(val);
      palGradMode = true;
      palGradAngle = parsed?.angle ?? 135;
      palGradStops = (parsed?.stops || [
        { pos: 0, color: '#FFF3B0' },
        { pos: 1, color: '#B6762A' }
      ]).map((s) => ({ id: palGradNextId++, pos: s.pos, color: s.color }));
      palGradActiveStopId = palGradStops[0].id;
      if (toggleBtn) toggleBtn.textContent = '切换纯色';
      gradSec?.classList.remove('hidden');
      gradSwatchGroup?.classList.remove('hidden');
      renderPalGradientUI();
      syncPaletteVisual(palGradStops[0].color);
    } else {
      palGradMode = false;
      if (toggleBtn) toggleBtn.textContent = '切换渐变';
      gradSec?.classList.add('hidden');
      gradSwatchGroup?.classList.add('hidden');
      syncPaletteVisual(getRepresentativeHex(val, '#FFFFFF'));
    }

    document.querySelectorAll('#grad-swatch-row .swatch-dot').forEach((dot) => {
      dot.classList.toggle('active', supportsGrad && dot.dataset.grad === val);
    });
  }

  function applyActivePickerHex(hex, syncDots = false) {
    if (!activeColorTarget) return;
    if (palGradMode && GRADIENT_TARGETS.has(activeColorTarget)) {
      const stop = getActivePalGradStop();
      if (!stop) return;
      stop.color = hex;
      updatePalGradBarVisual();
      syncPalGradHandleStates();
      if (syncDots) syncPaletteVisual(hex);
      commitPalGradientToTarget();
    } else {
      applyColorByTarget(activeColorTarget, hex, syncDots);
    }
  }

  $('btn-palette-grad-toggle')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!activeColorTarget || !GRADIENT_TARGETS.has(activeColorTarget)) return;
    if (palGradMode) {
      const hex = getActivePalGradStop()?.color || getRepresentativeHex(getColorByTarget(activeColorTarget));
      applyColorByTarget(activeColorTarget, hex, true);
    } else {
      const baseHex = getRepresentativeHex(getColorByTarget(activeColorTarget), '#F5B971');
      const endHex = shiftHexLightness(baseHex);
      const gradStr = serializeGradientColor(135, [
        { pos: 0, color: baseHex },
        { pos: 1, color: endHex }
      ]);
      applyColorByTarget(activeColorTarget, gradStr, true);
    }
  });

  $('pal-grad-bar')?.addEventListener('click', (e) => {
    if (!palGradMode) return;
    if (palGradStops.length >= 8) {
      showToast('最多支持 8 个渐变色标');
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const pos = Math.round(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * 100) / 100;
    const color = sampleStopsHexAt(palGradStops, pos);
    const newStop = { id: palGradNextId++, pos, color };
    palGradStops.push(newStop);
    palGradActiveStopId = newStop.id;
    renderPalGradientUI();
    syncPaletteVisual(color);
    commitPalGradientToTarget();
  });

  $('btn-pal-grad-angle')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!palGradMode) return;
    const curIdx = GRADIENT_ANGLES.findIndex((a) => a.angle === palGradAngle);
    const next = GRADIENT_ANGLES[(curIdx + 1) % GRADIENT_ANGLES.length];
    palGradAngle = next.angle;
    updatePalGradAngleLabel();
    commitPalGradientToTarget();
  });

  $('btn-pal-grad-del')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!palGradMode || palGradStops.length <= 2) return;
    const idx = palGradStops.findIndex((s) => s.id === palGradActiveStopId);
    if (idx !== -1) palGradStops.splice(idx, 1);
    const nextStop = palGradStops[Math.max(0, idx - 1)];
    palGradActiveStopId = nextStop.id;
    renderPalGradientUI();
    syncPaletteVisual(nextStop.color);
    commitPalGradientToTarget();
  });

  // ==================== SWATCHES & POPOVER ====================
  function renderUsedSwatches(currentHex) {
    const group = $('used-swatch-group');
    const row = $('used-swatch-row');
    if (!group || !row) return;
    group.classList.toggle('hidden', usedColors.length === 0);
    row.innerHTML = usedColors
      .map(
        (hex) =>
          `<button type="button" class="swatch-dot${hex.toUpperCase() === currentHex.toUpperCase() ? ' active' : ''}" data-hex="${hex}" style="background:${hex}" title="已用 ${hex}"></button>`
      )
      .join('');
    row.querySelectorAll('.swatch-dot').forEach((dot) => {
      dot.addEventListener('click', () => {
        applyActivePickerHex(dot.dataset.hex, true);
        recordUsedColor(dot.dataset.hex);
      });
    });
  }

  function recordUsedColor(hex) {
    const n = normalizeHex(hex);
    if (!n) return;
    usedColors = [n, ...usedColors.filter((c) => c !== n)].slice(0, MAX_USED_COLORS);
    saveUsedColors();
    if (activeColorTarget && !palettePopover.classList.contains('hidden')) {
      const curHex = palGradMode ? (getActivePalGradStop()?.color || n) : getRepresentativeHex(getColorByTarget(activeColorTarget));
      renderUsedSwatches(curHex);
    }
  }

  function renderGradientSwatches(currentVal) {
    const row = $('grad-swatch-row');
    if (!row) return;
    row.innerHTML = GRADIENT_SWATCHES
      .map(
        ([grad, title]) =>
          `<button type="button" class="swatch-dot${grad === currentVal ? ' active' : ''}" data-grad="${grad}" style="background:${grad}" title="${title}"></button>`
      )
      .join('');
    row.querySelectorAll('.swatch-dot').forEach((dot) => {
      dot.addEventListener('click', () => {
        if (!activeColorTarget || !GRADIENT_TARGETS.has(activeColorTarget)) return;
        applyColorByTarget(activeColorTarget, dot.dataset.grad, true);
      });
    });
  }

  function renderSwatchesForTarget(target, currentVal) {
    const curHex = palGradMode ? (getActivePalGradStop()?.color || '#FFFFFF') : getRepresentativeHex(currentVal, '#FFFFFF');
    renderUsedSwatches(curHex);
    const row = $('swatch-row');
    const isText = ['titleColor', 'subtitleColor', 'rarityColor', 'editionColor', 'backHeaderColor', 'backNoteColor'].includes(target);
    const list = isText ? COLOR_SWATCHES.text : COLOR_SWATCHES[target] || COLOR_SWATCHES.accent;
    row.innerHTML = list
      .map(
        ([hex, title]) =>
          `<button type="button" class="swatch-dot${hex.toUpperCase() === curHex.toUpperCase() ? ' active' : ''}" data-hex="${hex}" style="background:${hex}" title="${title}"></button>`
      )
      .join('');
    row.querySelectorAll('.swatch-dot').forEach((dot) => {
      dot.addEventListener('click', () => {
        applyActivePickerHex(dot.dataset.hex, true);
        recordUsedColor(dot.dataset.hex);
      });
    });
    if (GRADIENT_TARGETS.has(target)) {
      renderGradientSwatches(currentVal);
    }
  }

  function clearTriggerOpenStates() {
    Object.values(COLOR_TRIGGERS).forEach((id) => $(id)?.classList.remove('open'));
  }

  function openColorPalette(target) {
    if (activeColorTarget === target && !palettePopover.classList.contains('hidden')) {
      closeColorPalette();
      return;
    }
    const trigger = $(COLOR_TRIGGERS[target]);
    if (!trigger) return;
    activeColorTarget = target;
    clearTriggerOpenStates();
    trigger.classList.add('open');
    const val = getColorByTarget(target);
    $('palette-pop-title').textContent = COLOR_TITLES[target] || '选择颜色';
    syncPaletteFromTargetValue(target, val);
    renderSwatchesForTarget(target, val);
    const anchor = trigger.closest('.form-row-2, .form-row-color-right') || trigger.closest('.form-group') || trigger;
    anchor.insertAdjacentElement('afterend', palettePopover);
    palettePopover.classList.remove('hidden');
    palettePopover.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function closeColorPalette() {
    cancelStageEyedropper();
    activeColorTarget = null;
    palGradMode = false;
    clearTriggerOpenStates();
    palettePopover.classList.add('hidden');
  }

  // SV pad & Hue slider
  const svWrap = $('sv-canvas').parentElement;
  let svDragging = false;
  function pickSV(e) {
    if (!activeColorTarget) return;
    const rect = svWrap.getBoundingClientRect();
    const s = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    paletteHSV.s = s;
    paletteHSV.v = v;
    $('sv-cursor').style.left = `${s * 100}%`;
    $('sv-cursor').style.top = `${(1 - v) * 100}%`;
    applyActivePickerHex(hsvToHex(paletteHSV.h, paletteHSV.s, paletteHSV.v), false);
  }
  svWrap.addEventListener('pointerdown', (e) => {
    svDragging = true;
    svWrap.setPointerCapture(e.pointerId);
    pickSV(e);
  });
  svWrap.addEventListener('pointermove', (e) => { if (svDragging) pickSV(e); });
  svWrap.addEventListener('pointerup', () => {
    if (svDragging) {
      svDragging = false;
      if (activeColorTarget) {
        const curHex = palGradMode ? getActivePalGradStop()?.color : getRepresentativeHex(getColorByTarget(activeColorTarget));
        if (curHex) recordUsedColor(curHex);
      }
    }
  });
  svWrap.addEventListener('pointercancel', () => { svDragging = false; });

  $('hue-slider').addEventListener('input', (e) => {
    if (!activeColorTarget) return;
    paletteHSV.h = Number(e.target.value);
    drawSVCanvas(paletteHSV.h);
    applyActivePickerHex(hsvToHex(paletteHSV.h, paletteHSV.s, paletteHSV.v), false);
  });
  $('hue-slider').addEventListener('change', () => {
    if (activeColorTarget) {
      const curHex = palGradMode ? getActivePalGradStop()?.color : getRepresentativeHex(getColorByTarget(activeColorTarget));
      if (curHex) recordUsedColor(curHex);
    }
  });

  // Bind all unified rectangular-swatch + trailing-hex bars identically
  const barBindings = [
    ['accent', 'accent-preview', 'inp-accent-hex'],
    ['backAccent', 'back-accent-preview', 'inp-back-accent-hex'],
    ['back', 'back-color-preview', 'inp-back-color-hex'],
    ['edge1', 'edge-color1-preview', 'inp-edge-color1-hex'],
    ['edge2', 'edge-color2-preview', 'inp-edge-color2-hex'],
    ['titleColor', 'title-color-preview', 'inp-title-color-hex'],
    ['subtitleColor', 'subtitle-color-preview', 'inp-subtitle-color-hex'],
    ['rarityColor', 'rarity-color-preview', 'inp-rarity-color-hex'],
    ['editionColor', 'edition-color-preview', 'inp-edition-color-hex'],
    ['backHeaderColor', 'back-header-color-preview', 'inp-back-header-color-hex'],
    ['backNoteColor', 'back-note-color-preview', 'inp-back-note-color-hex'],
    ['tcgBg', 'tcg-bg-color-preview', 'inp-tcg-bg-color-hex'],
    ['tcgAttr', 'tcg-attr-color-preview', 'inp-tcg-attr-color-hex']
  ];
  const swatchEls = [...barBindings.map(([, id]) => $(id)), $('grad-stop-preview')].filter(Boolean);

  for (const [target, previewId, hexId] of barBindings) {
    $(previewId)?.addEventListener('click', (e) => { e.stopPropagation(); openColorPalette(target); });
    $(hexId)?.addEventListener('change', (e) => {
      const n = normalizeHex(e.target.value);
      applyColorByTarget(target, e.target.value, true);
      if (n) recordUsedColor(n);
    });
  }

  let stageEyedropperCleanup = null;

  function cancelStageEyedropper() {
    if (stageEyedropperCleanup) {
      stageEyedropperCleanup();
      stageEyedropperCleanup = null;
    }
    document.body.classList.remove('eyedropper-picking');
    $('btn-palette-eyedropper')?.setAttribute('aria-pressed', 'false');
  }

  function startStageCanvasEyedropper() {
    const stageEl = $('stage');
    const glCanvas = stageEl?.querySelector('canvas');
    if (!stageEl || !glCanvas) {
      showToast('当前浏览器不支持屏幕拾色器');
      return;
    }
    document.body.classList.add('eyedropper-picking');
    $('btn-palette-eyedropper')?.setAttribute('aria-pressed', 'true');
    showToast('点击左侧卡面拾取颜色（Esc 取消）');

    const onPointerDown = (e) => {
      if (!stageEl.contains(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      const rect = glCanvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const gl = glCanvas.getContext('webgl2') || glCanvas.getContext('webgl');
        if (gl) {
          engine.composer?.render?.();
          const px = Math.max(0, Math.min(gl.drawingBufferWidth - 1, Math.round(((e.clientX - rect.left) / rect.width) * gl.drawingBufferWidth)));
          const py = Math.max(0, Math.min(gl.drawingBufferHeight - 1, Math.round((1 - (e.clientY - rect.top) / rect.height) * gl.drawingBufferHeight)));
          const buf = new Uint8Array(4);
          gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
          const hex = `#${[buf[0], buf[1], buf[2]].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
          applyActivePickerHex(hex, true);
          recordUsedColor(hex);
        }
      }
      cancelStageEyedropper();
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        cancelStageEyedropper();
      }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    stageEyedropperCleanup = () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }

  $('btn-palette-eyedropper')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!activeColorTarget) return;
    if (stageEyedropperCleanup) {
      cancelStageEyedropper();
      return;
    }
    if (typeof window.EyeDropper === 'function') {
      try {
        $('btn-palette-eyedropper')?.setAttribute('aria-pressed', 'true');
        const picker = new window.EyeDropper();
        const res = await picker.open();
        const hex = normalizeHex(res?.sRGBHex);
        if (hex && activeColorTarget) {
          applyActivePickerHex(hex, true);
          recordUsedColor(hex);
        }
      } catch (err) {
        if (err?.name !== 'AbortError') {
          startStageCanvasEyedropper();
        }
      } finally {
        $('btn-palette-eyedropper')?.setAttribute('aria-pressed', 'false');
      }
      return;
    }
    startStageCanvasEyedropper();
  });

  document.addEventListener('pointerdown', (e) => {
    if (stageEyedropperCleanup) return;
    if (activeColorTarget && !palettePopover.contains(e.target) && !swatchEls.some((el) => el === e.target || el.contains(e.target))) {
      closeColorPalette();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeColorTarget && !stageEyedropperCleanup) closeColorPalette();
  });

  // ==================== HOLOGRAPHIC FOIL CUSTOM PALETTE GRADIENT BAR ====================
  function syncActiveGradStopReadout() {
    const stop = getActiveGradStop();
    if (!stop) return;
    $('grad-stop-preview').style.background = stop.color;
    $('inp-grad-stop-hex').value = stop.color.toUpperCase();
    $('grad-stop-pos').textContent = `${Math.round(stop.pos * 100)}%`;
    $('btn-grad-del-stop').disabled = customPaletteStops.length <= 2;
  }

  function updateGradientBarVisual() {
    const bar = $('grad-bar');
    if (!bar) return;
    const sorted = [...customPaletteStops].sort((a, b) => a.pos - b.pos);
    bar.style.background = `linear-gradient(to right, ${sorted.map((s) => `${s.color} ${(s.pos * 100).toFixed(1)}%`).join(', ')})`;
  }

  function syncGradHandleStates() {
    const track = $('grad-stops-track');
    if (!track) return;
    track.querySelectorAll('.grad-stop-handle').forEach((el) => {
      const id = Number(el.dataset.stopId);
      const stop = customPaletteStops.find((s) => s.id === id);
      if (!stop) return;
      el.classList.toggle('active', id === activeGradStopId);
      el.style.left = `${(stop.pos * 100).toFixed(2)}%`;
      el.title = `拖动调整位置 (${Math.round(stop.pos * 100)}%)，双击选色`;
      const chip = el.querySelector('.grad-stop-chip');
      if (chip) chip.style.background = stop.color;
    });
  }

  function renderCustomGradientUI() {
    const bar = $('grad-bar'), track = $('grad-stops-track');
    if (!bar || !track) return;
    updateGradientBarVisual();

    track.innerHTML = '';
    const sorted = [...customPaletteStops].sort((a, b) => a.pos - b.pos);
    for (const s of sorted) {
      const handle = document.createElement('div');
      handle.className = `grad-stop-handle${s.id === activeGradStopId ? ' active' : ''}`;
      handle.dataset.stopId = String(s.id);
      handle.style.left = `${(s.pos * 100).toFixed(2)}%`;
      handle.title = `拖动调整位置 (${Math.round(s.pos * 100)}%)，双击选色`;
      handle.innerHTML = `<span class="grad-stop-chip" style="background:${s.color}"></span>`;

      handle.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        activeGradStopId = s.id;
        syncActiveGradStopReadout();
        syncGradHandleStates();
        if (activeColorTarget === 'gradStop') syncPaletteVisual(s.color);
        const barRect = bar.getBoundingClientRect();
        let moved = false;
        const onMove = (ev) => {
          const nextPos = Math.round(Math.max(0, Math.min(1, (ev.clientX - barRect.left) / barRect.width)) * 100) / 100;
          if (nextPos === s.pos) return;
          moved = true;
          s.pos = nextPos;
          engine.setCustomPaletteStops(customPaletteStops);
          updateGradientBarVisual();
          syncGradHandleStates();
          syncActiveGradStopReadout();
        };
        const onUp = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
          if (moved) markHoloPresetCustom();
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      });

      handle.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        activeGradStopId = s.id;
        syncActiveGradStopReadout();
        syncGradHandleStates();
        if (activeColorTarget !== 'gradStop' || palettePopover.classList.contains('hidden')) {
          openColorPalette('gradStop');
        } else {
          syncPaletteVisual(s.color);
        }
      });

      track.appendChild(handle);
    }
    syncActiveGradStopReadout();
  }

  $('grad-bar')?.addEventListener('click', (e) => {
    if (customPaletteStops.length >= 8) { showToast('最多支持 8 个渐变色标'); return; }
    const rect = e.currentTarget.getBoundingClientRect();
    const pos = Math.round(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * 100) / 100;
    const newStop = { id: nextStopId++, pos, color: sampleStopsHexAt(customPaletteStops, pos) };
    customPaletteStops.push(newStop);
    activeGradStopId = newStop.id;
    engine.setCustomPaletteStops(customPaletteStops);
    renderCustomGradientUI();
    markHoloPresetCustom();
  });

  $('grad-stop-preview')?.addEventListener('click', (e) => { e.stopPropagation(); openColorPalette('gradStop'); });
  $('inp-grad-stop-hex')?.addEventListener('change', (e) => {
    const n = normalizeHex(e.target.value);
    applyGradStopColor(e.target.value, true);
    if (n) recordUsedColor(n);
  });
  $('btn-grad-del-stop')?.addEventListener('click', () => {
    if (customPaletteStops.length <= 2) return;
    const idx = customPaletteStops.findIndex((s) => s.id === activeGradStopId);
    if (idx !== -1) customPaletteStops.splice(idx, 1);
    activeGradStopId = customPaletteStops[Math.max(0, idx - 1)].id;
    engine.setCustomPaletteStops(customPaletteStops);
    renderCustomGradientUI();
    markHoloPresetCustom();
  });

  function setCustomPaletteStops(stops) {
    if (!Array.isArray(stops) || stops.length < 2) return;
    const cleaned = stops
      .map((s) => ({
        id: nextStopId++,
        pos: Math.max(0, Math.min(1, Number(s?.pos) || 0)),
        color: normalizeHex(s?.color) || '#FF6B8B'
      }))
      .sort((a, b) => a.pos - b.pos)
      .slice(0, 8);
    if (cleaned.length < 2) return;
    customPaletteStops.length = 0;
    customPaletteStops.push(...cleaned);
    activeGradStopId = customPaletteStops[0].id;
    engine.setCustomPaletteStops(customPaletteStops);
    renderCustomGradientUI();
  }

  function applyBatchColors(colorDict, record = true) {
    if (!colorDict || typeof colorDict !== 'object') return;
    const pickGradOrHex = (a, b) => normalizeColorOrGradient(colorDict[a] ?? colorDict[b]);
    const pickSolid = (a, b) => normalizeHex(colorDict[a] ?? colorDict[b]);
    const fieldSpecs = [
      ['accentColor', pickGradOrHex('accentColor', 'accent'), 'accent-preview', 'inp-accent-hex', (n) => engine.setAccentColor(getRepresentativeHex(n, '#F5B971'))],
      ['backAccentColor', pickGradOrHex('backAccentColor', 'backAccent'), 'back-accent-preview', 'inp-back-accent-hex', (n) => engine.setBackAccentColor(getRepresentativeHex(n, '#F5B971'))],
      ['backColor', pickGradOrHex('backColor', 'back'), 'back-color-preview', 'inp-back-color-hex', (n) => engine.setBackColor(n)],
      ['edgeColor1', pickSolid('edgeColor1', 'edge1'), 'edge-color1-preview', 'inp-edge-color1-hex', (n) => engine.setEdgeColor1(n)],
      ['edgeColor2', pickSolid('edgeColor2', 'edge2'), 'edge-color2-preview', 'inp-edge-color2-hex', (n) => engine.setEdgeColor2(n)],
      ['titleColor', pickGradOrHex('titleColor'), 'title-color-preview', 'inp-title-color-hex', null],
      ['subtitleColor', pickGradOrHex('subtitleColor'), 'subtitle-color-preview', 'inp-subtitle-color-hex', null],
      ['rarityColor', pickGradOrHex('rarityColor'), 'rarity-color-preview', 'inp-rarity-color-hex', null],
      ['editionColor', pickGradOrHex('editionColor'), 'edition-color-preview', 'inp-edition-color-hex', null],
      ['backHeaderColor', pickGradOrHex('backHeaderColor'), 'back-header-color-preview', 'inp-back-header-color-hex', null],
      ['backNoteColor', pickGradOrHex('backNoteColor'), 'back-note-color-preview', 'inp-back-note-color-hex', null],
      ['tcgBgColor', pickGradOrHex('tcgBgColor', 'tcgBg'), 'tcg-bg-color-preview', 'inp-tcg-bg-color-hex', null],
      ['tcgAttrColor', pickSolid('tcgAttrColor', 'tcgAttr'), 'tcg-attr-color-preview', 'inp-tcg-attr-color-hex', null]
    ];

    for (const [metaKey, val, previewId, hexId, sideEffect] of fieldSpecs) {
      if (!val) continue;
      state.meta[metaKey] = val;
      if ($(previewId)) $(previewId).style.background = val;
      if ($(hexId)) $(hexId).value = formatColorInputDisplay(val);
      sideEffect?.(val);
    }

    if (pickGradOrHex('backNoteColor')) {
      state.backNoteColorCustom = false;
    } else if (pickGradOrHex('backColor', 'back') && !state.backNoteColorCustom) {
      const autoNote = isFillColorLight(state.meta.backColor) ? '#161B26' : '#EBF0FA';
      state.meta.backNoteColor = autoNote;
      if ($('back-note-color-preview')) $('back-note-color-preview').style.background = autoNote;
      if ($('inp-back-note-color-hex')) $('inp-back-note-color-hex').value = autoNote;
    }

    refreshAllCardOverlays();

    if (record) {
      const toRecord = [
        pickSolid('backColor', 'back'),
        pickSolid('edgeColor2', 'edge2'),
        pickSolid('edgeColor1', 'edge1'),
        pickSolid('subtitleColor'),
        pickSolid('accentColor', 'accent')
      ].filter(Boolean);
      for (const hex of toRecord) recordUsedColor(hex);
    }

    if (activeColorTarget && !palettePopover.classList.contains('hidden')) {
      const cur = getColorByTarget(activeColorTarget);
      syncPaletteFromTargetValue(activeColorTarget, cur);
      renderSwatchesForTarget(activeColorTarget, cur);
    }
  }

  renderCustomGradientUI();

  return {
    applyEdgeColor1,
    applyEdgeColor2,
    applyBatchColors,
    setCustomPaletteStops,
    recordUsedColor,
    closeColorPalette,
    syncCustomPaletteEditorVisibility(paletteVal) {
      const isCustom = Number(paletteVal) === 10;
      $('palette-gradient-editor')?.classList.toggle('hidden', !isCustom);
      if (!isCustom && activeColorTarget === 'gradStop') closeColorPalette();
    },
    getCustomPaletteStops: () => customPaletteStops.map(({ pos, color }) => ({ pos, color }))
  };
}
