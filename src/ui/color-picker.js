/**
 * Unified Inline HSV Color Picker & Photoshop-Style Custom Foil Gradient Editor.
 * - Every color control uses the same wide rectangular clickable swatch + trailing HEX input bar.
 * - Clicking any swatch expands `#palette-box` inline right beneath that color bar.
 */
import { isColorLight } from '../canvas/image-ops.js';
import { COLOR_SWATCHES, COLOR_TITLES, COLOR_TRIGGERS } from '../config/presets.js';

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
  const clean = hex.replace('#', '');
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

export function createColorAndGradientUI({ $, state, engine, refreshAllCardOverlays, markHoloPresetCustom, showToast }) {
  const customPaletteStops = [
    { id: 1, pos: 0.0, color: '#FF6B8B' },
    { id: 2, pos: 0.34, color: '#FFD966' },
    { id: 3, pos: 0.68, color: '#5EEAD4' },
    { id: 4, pos: 1.0, color: '#A78BFA' }
  ];
  let nextStopId = 5;
  let activeGradStopId = 1;
  let activeColorTarget = null;
  let paletteHSV = hexToHsv(state.meta.accentColor);
  const palettePopover = $('palette-box');
  const USED_COLORS_KEY = 'holofy_used_colors_v2';
  const MAX_USED_COLORS = 8;

  function normalizeHex(hex) {
    const raw = String(hex || '').trim().toUpperCase();
    const n = raw.startsWith('#') ? raw : `#${raw}`;
    if (/^#[0-9A-F]{3}$/.test(n)) {
      return `#${n[1]}${n[1]}${n[2]}${n[2]}${n[3]}${n[3]}`;
    }
    return /^#[0-9A-F]{6}$/.test(n) ? n : null;
  }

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
    ].map(normalizeHex).filter(Boolean);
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
    paletteHSV = hexToHsv(hex);
    $('hue-slider').value = String(Math.round(paletteHSV.h));
    drawSVCanvas(paletteHSV.h);
    $('sv-cursor').style.left = `${paletteHSV.s * 100}%`;
    $('sv-cursor').style.top = `${(1 - paletteHSV.v) * 100}%`;
    document.querySelectorAll('#palette-box .swatch-dot').forEach((dot) => {
      dot.classList.toggle('active', dot.dataset.hex.toUpperCase() === hex.toUpperCase());
    });
  }

  function applyStandardColor(target, metaKey, previewId, hexId, hex, syncPalette, onApply) {
    const n = normalizeHex(hex);
    if (!n) {
      if ($(hexId)) $(hexId).value = state.meta[metaKey];
      return;
    }
    state.meta[metaKey] = n;
    if ($(previewId)) $(previewId).style.background = n;
    if ($(hexId)) $(hexId).value = n;
    if (syncPalette && activeColorTarget === target) syncPaletteVisual(n);
    onApply(n);
  }

  const applyAccentColor = (hex, sync = true) =>
    applyStandardColor('accent', 'accentColor', 'accent-preview', 'inp-accent-hex', hex, sync, (n) => {
      engine.setAccentColor(n);
      refreshAllCardOverlays();
    });
  const applyBackAccentColor = (hex, sync = true) =>
    applyStandardColor('backAccent', 'backAccentColor', 'back-accent-preview', 'inp-back-accent-hex', hex, sync, (n) => {
      engine.setBackAccentColor(n);
      refreshAllCardOverlays();
    });
  const applyBackColor = (hex, sync = true) =>
    applyStandardColor('back', 'backColor', 'back-color-preview', 'inp-back-color-hex', hex, sync, (n) => {
      if (!state.backNoteColorCustom) {
        const autoNote = isColorLight(n) ? '#161B26' : '#EBF0FA';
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
  const applyTitleColor = (hex, sync = true) =>
    applyStandardColor('titleColor', 'titleColor', 'title-color-preview', 'inp-title-color-hex', hex, sync, () =>
      refreshAllCardOverlays()
    );
  const applySubtitleColor = (hex, sync = true) =>
    applyStandardColor('subtitleColor', 'subtitleColor', 'subtitle-color-preview', 'inp-subtitle-color-hex', hex, sync, () =>
      refreshAllCardOverlays()
    );
  const applyRarityColor = (hex, sync = true) =>
    applyStandardColor('rarityColor', 'rarityColor', 'rarity-color-preview', 'inp-rarity-color-hex', hex, sync, () =>
      refreshAllCardOverlays()
    );
  const applyEditionColor = (hex, sync = true) =>
    applyStandardColor('editionColor', 'editionColor', 'edition-color-preview', 'inp-edition-color-hex', hex, sync, () =>
      refreshAllCardOverlays()
    );
  const applyBackHeaderColor = (hex, sync = true) =>
    applyStandardColor('backHeaderColor', 'backHeaderColor', 'back-header-color-preview', 'inp-back-header-color-hex', hex, sync, () =>
      refreshAllCardOverlays()
    );
  const applyBackNoteColor = (hex, sync = true) =>
    applyStandardColor('backNoteColor', 'backNoteColor', 'back-note-color-preview', 'inp-back-note-color-hex', hex, sync, () => {
      state.backNoteColorCustom = true;
      refreshAllCardOverlays();
    });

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
    backNoteColor: applyBackNoteColor
  };

  function applyColorByTarget(target, hex, syncPalette = true) {
    (targetAppliers[target] || applyAccentColor)(hex, syncPalette);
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
      backNoteColor: 'backNoteColor'
    };
    return state.meta[keyMap[target] || 'accentColor'];
  }

  function renderUsedSwatches(target, currentHex) {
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
        applyColorByTarget(target, dot.dataset.hex, true);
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
      renderUsedSwatches(activeColorTarget, getColorByTarget(activeColorTarget));
    }
  }

  function renderSwatchesForTarget(target, currentHex) {
    renderUsedSwatches(target, currentHex);
    const row = $('swatch-row');
    const isText = ['titleColor', 'subtitleColor', 'rarityColor', 'editionColor', 'backHeaderColor', 'backNoteColor'].includes(target);
    const list = isText ? COLOR_SWATCHES.text : COLOR_SWATCHES[target] || COLOR_SWATCHES.accent;
    row.innerHTML = list
      .map(
        ([hex, title]) =>
          `<button type="button" class="swatch-dot${hex.toUpperCase() === currentHex.toUpperCase() ? ' active' : ''}" data-hex="${hex}" style="background:${hex}" title="${title}"></button>`
      )
      .join('');
    row.querySelectorAll('.swatch-dot').forEach((dot) => {
      dot.addEventListener('click', () => {
        applyColorByTarget(target, dot.dataset.hex, true);
        recordUsedColor(dot.dataset.hex);
      });
    });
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
    const hex = getColorByTarget(target);
    $('palette-pop-title').textContent = COLOR_TITLES[target] || '选择颜色';
    renderSwatchesForTarget(target, hex);
    syncPaletteVisual(hex);
    const anchor = trigger.closest('.form-row-2, .form-row-color-right') || trigger.closest('.form-group') || trigger;
    anchor.insertAdjacentElement('afterend', palettePopover);
    palettePopover.classList.remove('hidden');
    palettePopover.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function closeColorPalette() {
    activeColorTarget = null;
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
    applyColorByTarget(activeColorTarget, hsvToHex(paletteHSV.h, paletteHSV.s, paletteHSV.v), false);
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
      if (activeColorTarget) recordUsedColor(getColorByTarget(activeColorTarget));
    }
  });
  svWrap.addEventListener('pointercancel', () => { svDragging = false; });

  $('hue-slider').addEventListener('input', (e) => {
    if (!activeColorTarget) return;
    paletteHSV.h = Number(e.target.value);
    drawSVCanvas(paletteHSV.h);
    applyColorByTarget(activeColorTarget, hsvToHex(paletteHSV.h, paletteHSV.s, paletteHSV.v), false);
  });
  $('hue-slider').addEventListener('change', () => {
    if (activeColorTarget) recordUsedColor(getColorByTarget(activeColorTarget));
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
    ['backNoteColor', 'back-note-color-preview', 'inp-back-note-color-hex']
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

  document.addEventListener('pointerdown', (e) => {
    if (activeColorTarget && !palettePopover.contains(e.target) && !swatchEls.some((el) => el === e.target || el.contains(e.target))) {
      closeColorPalette();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeColorTarget) closeColorPalette();
  });

  // Photoshop-style multi-stop gradient bar
  function sampleGradientHexAt(pos) {
    const sorted = [...customPaletteStops].sort((a, b) => a.pos - b.pos);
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
    const newStop = { id: nextStopId++, pos, color: sampleGradientHexAt(pos) };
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
    const pick = (a, b) => normalizeHex(colorDict[a] ?? colorDict[b]);
    const fieldSpecs = [
      ['accentColor', pick('accentColor', 'accent'), 'accent-preview', 'inp-accent-hex', (n) => engine.setAccentColor(n)],
      ['backAccentColor', pick('backAccentColor', 'backAccent'), 'back-accent-preview', 'inp-back-accent-hex', (n) => engine.setBackAccentColor(n)],
      ['backColor', pick('backColor', 'back'), 'back-color-preview', 'inp-back-color-hex', (n) => engine.setBackColor(n)],
      ['edgeColor1', pick('edgeColor1', 'edge1'), 'edge-color1-preview', 'inp-edge-color1-hex', (n) => engine.setEdgeColor1(n)],
      ['edgeColor2', pick('edgeColor2', 'edge2'), 'edge-color2-preview', 'inp-edge-color2-hex', (n) => engine.setEdgeColor2(n)],
      ['titleColor', pick('titleColor'), 'title-color-preview', 'inp-title-color-hex', null],
      ['subtitleColor', pick('subtitleColor'), 'subtitle-color-preview', 'inp-subtitle-color-hex', null],
      ['rarityColor', pick('rarityColor'), 'rarity-color-preview', 'inp-rarity-color-hex', null],
      ['editionColor', pick('editionColor'), 'edition-color-preview', 'inp-edition-color-hex', null],
      ['backHeaderColor', pick('backHeaderColor'), 'back-header-color-preview', 'inp-back-header-color-hex', null],
      ['backNoteColor', pick('backNoteColor'), 'back-note-color-preview', 'inp-back-note-color-hex', null]
    ];

    for (const [metaKey, hex, previewId, hexId, sideEffect] of fieldSpecs) {
      if (!hex) continue;
      state.meta[metaKey] = hex;
      if ($(previewId)) $(previewId).style.background = hex;
      if ($(hexId)) $(hexId).value = hex;
      sideEffect?.(hex);
    }

    if (pick('backNoteColor')) {
      state.backNoteColorCustom = false;
    } else if (pick('backColor', 'back') && !state.backNoteColorCustom) {
      const autoNote = isColorLight(state.meta.backColor) ? '#161B26' : '#EBF0FA';
      state.meta.backNoteColor = autoNote;
      if ($('back-note-color-preview')) $('back-note-color-preview').style.background = autoNote;
      if ($('inp-back-note-color-hex')) $('inp-back-note-color-hex').value = autoNote;
    }

    refreshAllCardOverlays();

    if (record) {
      const toRecord = [
        pick('backColor', 'back'),
        pick('edgeColor2', 'edge2'),
        pick('edgeColor1', 'edge1'),
        pick('subtitleColor'),
        pick('accentColor', 'accent')
      ].filter(Boolean);
      for (const hex of toRecord) recordUsedColor(hex);
    }

    if (activeColorTarget && !palettePopover.classList.contains('hidden')) {
      const cur = getColorByTarget(activeColorTarget);
      renderUsedSwatches(activeColorTarget, cur);
      syncPaletteVisual(cur);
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
