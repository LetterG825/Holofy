/**
 * Unified Floating HSV Color Palette Popover & Photoshop-Style Custom Foil Gradient Editor.
 */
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
    if ($('palette-hex-inp')) $('palette-hex-inp').value = hex.toUpperCase();
    if ($('palette-native-inp')) $('palette-native-inp').value = hex.toLowerCase();
    document.querySelectorAll('#swatch-row .swatch-dot').forEach((dot) => {
      dot.classList.toggle('active', dot.dataset.hex.toUpperCase() === hex.toUpperCase());
    });
  }

  function applyTextColor(metaKey, previewId, hex, syncPalette = true) {
    const n = hex.startsWith('#') ? hex.toUpperCase() : `#${hex.toUpperCase()}`;
    if (!/^#[0-9A-F]{6}$/.test(n)) return;
    state.meta[metaKey] = n;
    const prev = $(previewId);
    if (prev) prev.style.background = n;
    if (syncPalette && activeColorTarget === metaKey) syncPaletteVisual(n);
    refreshAllCardOverlays();
  }

  function applyAccentColor(hex, syncPalette = true) {
    const n = hex.startsWith('#') ? hex.toUpperCase() : `#${hex.toUpperCase()}`;
    if (!/^#[0-9A-F]{6}$/.test(n)) return;
    state.meta.accentColor = n;
    $('accent-preview').style.background = n;
    $('inp-accent-hex').value = n;
    $('inp-accent-native').value = n.toLowerCase();
    if (syncPalette && activeColorTarget === 'accent') syncPaletteVisual(n);
    engine.setAccentColor(n);
    refreshAllCardOverlays();
  }

  function applyBackColor(hex, syncPalette = true) {
    const n = hex.startsWith('#') ? hex.toUpperCase() : `#${hex.toUpperCase()}`;
    if (!/^#[0-9A-F]{6}$/.test(n)) return;
    state.meta.backColor = n;
    $('back-color-preview').style.background = n;
    $('inp-back-color-hex').value = n;
    $('inp-back-color-native').value = n.toLowerCase();
    if (syncPalette && activeColorTarget === 'back') syncPaletteVisual(n);
    engine.setBackColor(n);
    refreshAllCardOverlays();
  }

  function applyEdgeColor1(hex, syncPalette = true) {
    const n = hex.startsWith('#') ? hex.toUpperCase() : `#${hex.toUpperCase()}`;
    if (!/^#[0-9A-F]{6}$/.test(n)) return;
    state.meta.edgeColor1 = n;
    $('edge-color1-preview').style.background = n;
    $('inp-edge-color1-hex').value = n;
    $('inp-edge-color1-native').value = n.toLowerCase();
    if (syncPalette && activeColorTarget === 'edge1') syncPaletteVisual(n);
    engine.setEdgeColor1(n);
    markHoloPresetCustom();
  }

  function applyEdgeColor2(hex, syncPalette = true) {
    const n = hex.startsWith('#') ? hex.toUpperCase() : `#${hex.toUpperCase()}`;
    if (!/^#[0-9A-F]{6}$/.test(n)) return;
    state.meta.edgeColor2 = n;
    $('edge-color2-preview').style.background = n;
    $('inp-edge-color2-hex').value = n;
    $('inp-edge-color2-native').value = n.toLowerCase();
    if (syncPalette && activeColorTarget === 'edge2') syncPaletteVisual(n);
    engine.setEdgeColor2(n);
    markHoloPresetCustom();
  }

  function applyGradStopColor(hex, syncPalette = true) {
    const n = hex.startsWith('#') ? hex.toUpperCase() : `#${hex.toUpperCase()}`;
    if (!/^#[0-9A-F]{6}$/.test(n)) return;
    const stop = getActiveGradStop();
    if (!stop) return;
    stop.color = n;
    if (syncPalette && activeColorTarget === 'gradStop') syncPaletteVisual(n);
    engine.setCustomPaletteStops(customPaletteStops);
    renderCustomGradientUI();
    markHoloPresetCustom();
  }

  function applyColorByTarget(target, hex, syncPalette = true) {
    if (target === 'back') applyBackColor(hex, syncPalette);
    else if (target === 'edge1') applyEdgeColor1(hex, syncPalette);
    else if (target === 'edge2') applyEdgeColor2(hex, syncPalette);
    else if (target === 'gradStop') applyGradStopColor(hex, syncPalette);
    else if (target === 'titleColor') applyTextColor('titleColor', 'title-color-preview', hex, syncPalette);
    else if (target === 'subtitleColor') applyTextColor('subtitleColor', 'subtitle-color-preview', hex, syncPalette);
    else if (target === 'backHeaderColor') applyTextColor('backHeaderColor', 'back-header-color-preview', hex, syncPalette);
    else if (target === 'backNoteColor') applyTextColor('backNoteColor', 'back-note-color-preview', hex, syncPalette);
    else applyAccentColor(hex, syncPalette);
  }

  function getColorByTarget(target) {
    if (target === 'back') return state.meta.backColor;
    if (target === 'edge1') return state.meta.edgeColor1;
    if (target === 'edge2') return state.meta.edgeColor2;
    if (target === 'gradStop') return getActiveGradStop()?.color || '#FF6B8B';
    if (target === 'titleColor') return state.meta.titleColor;
    if (target === 'subtitleColor') return state.meta.subtitleColor;
    if (target === 'backHeaderColor') return state.meta.backHeaderColor;
    if (target === 'backNoteColor') return state.meta.backNoteColor;
    return state.meta.accentColor;
  }

  function renderSwatchesForTarget(target, currentHex) {
    const row = $('swatch-row');
    const isText = ['titleColor', 'subtitleColor', 'backHeaderColor', 'backNoteColor'].includes(target);
    const list = isText ? COLOR_SWATCHES.text : COLOR_SWATCHES[target] || COLOR_SWATCHES.accent;
    row.innerHTML = list
      .map(
        ([hex, title]) =>
          `<button type="button" class="swatch-dot${hex.toUpperCase() === currentHex.toUpperCase() ? ' active' : ''}" data-hex="${hex}" style="background:${hex}" title="${title}"></button>`
      )
      .join('');
    row.querySelectorAll('.swatch-dot').forEach((dot) => {
      dot.addEventListener('click', () => applyColorByTarget(target, dot.dataset.hex, true));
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
    trigger.insertAdjacentElement('afterend', palettePopover);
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
  svWrap.addEventListener('pointerup', () => (svDragging = false));
  svWrap.addEventListener('pointercancel', () => (svDragging = false));

  $('hue-slider').addEventListener('input', (e) => {
    paletteHSV.h = Number(e.target.value);
    drawSVCanvas(paletteHSV.h);
    applyColorByTarget(activeColorTarget, hsvToHex(paletteHSV.h, paletteHSV.s, paletteHSV.v), false);
  });

  // Bind all swatch triggers identically
  const swatchBindings = [
    ['accent', 'accent-preview', 'inp-accent-native', 'inp-accent-hex'],
    ['back', 'back-color-preview', 'inp-back-color-native', 'inp-back-color-hex'],
    ['edge1', 'edge-color1-preview', 'inp-edge-color1-native', 'inp-edge-color1-hex'],
    ['edge2', 'edge-color2-preview', 'inp-edge-color2-native', 'inp-edge-color2-hex']
  ];
  const textColorButtons = [
    ['titleColor', 'title-color-btn'],
    ['subtitleColor', 'subtitle-color-btn'],
    ['backHeaderColor', 'back-header-color-btn'],
    ['backNoteColor', 'back-note-color-btn']
  ];
  const swatchEls = [
    ...swatchBindings.map(([, id]) => $(id)),
    ...textColorButtons.map(([, id]) => $(id)),
    $('grad-stop-preview')
  ].filter(Boolean);

  for (const [target, previewId, nativeId, hexId] of swatchBindings) {
    $(previewId).addEventListener('click', (e) => { e.stopPropagation(); openColorPalette(target); });
    $(nativeId).addEventListener('input', (e) => applyColorByTarget(target, e.target.value, true));
    $(hexId).addEventListener('change', (e) => applyColorByTarget(target, e.target.value, true));
  }
  for (const [target, btnId] of textColorButtons) {
    $(btnId)?.addEventListener('click', (e) => { e.stopPropagation(); openColorPalette(target); });
  }
  $('palette-hex-inp')?.addEventListener('change', (e) => {
    if (activeColorTarget) applyColorByTarget(activeColorTarget, e.target.value, true);
  });
  $('palette-native-inp')?.addEventListener('input', (e) => {
    if (activeColorTarget) applyColorByTarget(activeColorTarget, e.target.value, true);
  });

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

  function renderCustomGradientUI() {
    const bar = $('grad-bar'), track = $('grad-stops-track');
    if (!bar || !track) return;
    const sorted = [...customPaletteStops].sort((a, b) => a.pos - b.pos);
    bar.style.background = `linear-gradient(to right, ${sorted.map((s) => `${s.color} ${(s.pos * 100).toFixed(1)}%`).join(', ')})`;

    track.innerHTML = '';
    for (const s of sorted) {
      const handle = document.createElement('div');
      handle.className = `grad-stop-handle${s.id === activeGradStopId ? ' active' : ''}`;
      handle.style.left = `${(s.pos * 100).toFixed(2)}%`;
      handle.title = `拖动调整位置 (${Math.round(s.pos * 100)}%)，双击选色`;
      handle.innerHTML = `<span class="grad-stop-chip" style="background:${s.color}"></span>`;

      handle.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        activeGradStopId = s.id;
        syncActiveGradStopReadout();
        renderCustomGradientUI();
        if (activeColorTarget === 'gradStop') syncPaletteVisual(s.color);
        const barRect = bar.getBoundingClientRect();
        const onMove = (ev) => {
          s.pos = Math.round(Math.max(0, Math.min(1, (ev.clientX - barRect.left) / barRect.width)) * 100) / 100;
          engine.setCustomPaletteStops(customPaletteStops);
          renderCustomGradientUI();
          syncActiveGradStopReadout();
        };
        const onUp = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      });

      handle.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        activeGradStopId = s.id;
        syncActiveGradStopReadout();
        renderCustomGradientUI();
        openColorPalette('gradStop');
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
  $('inp-grad-stop-hex')?.addEventListener('change', (e) => applyGradStopColor(e.target.value, true));
  $('btn-grad-del-stop')?.addEventListener('click', () => {
    if (customPaletteStops.length <= 2) return;
    const idx = customPaletteStops.findIndex((s) => s.id === activeGradStopId);
    if (idx !== -1) customPaletteStops.splice(idx, 1);
    activeGradStopId = customPaletteStops[Math.max(0, idx - 1)].id;
    engine.setCustomPaletteStops(customPaletteStops);
    renderCustomGradientUI();
    markHoloPresetCustom();
  });

  renderCustomGradientUI();

  return {
    applyEdgeColor1,
    applyEdgeColor2,
    closeColorPalette,
    syncCustomPaletteEditorVisibility(paletteVal) {
      const isCustom = Number(paletteVal) === 10;
      $('palette-gradient-editor')?.classList.toggle('hidden', !isCustom);
      if (!isCustom && activeColorTarget === 'gradStop') closeColorPalette();
    },
    getCustomPaletteStops: () => customPaletteStops.map(({ pos, color }) => ({ pos, color }))
  };
}
