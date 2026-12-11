/**
 * One-Click Full-Card Effect Randomizer (`#btn-random-all`).
 * Preserves uploaded artwork, aspect ratio, and all text/font strings while randomizing
 * optics, surface relief, depth, cut-edge, visible frames/badges, and harmonious color schemes.
 */
import { extractSmartCardPalette, hsvToHexSmart } from '../canvas/smart-palette.js';
import { isTcgFrameStyle } from '../canvas/tcg-frames.js';

const FRONT_FRAMES = ['classic', 'minimal', 'cyber', 'ornate', 'japanese', 'nameplate', 'slab'];
const BACK_FRAMES = ['classic', 'minimal', 'cyber', 'ornate', 'japanese', 'artdeco'];
const BADGE_STYLES = ['plain', 'outline', 'glass', 'solid', 'seal'];
const BUILTIN_EMBLEMS = ['star8', 'astrolabe', 'diamond', 'hexagram', 'ring'];

function randBetween(min, max, step = 0.01) {
  const raw = min + Math.random() * (max - min);
  return Math.round(raw / step) * step;
}

function pickOne(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function buildRandomGradientStops(baseHue) {
  const count = Math.random() < 0.5 ? 3 : 4;
  const spread = pickOne([48, 72, 108, 135]);
  const dir = Math.random() < 0.5 ? 1 : -1;
  const stops = [];
  for (let i = 0; i < count; i++) {
    const pos = Math.round((i / (count - 1)) * 100) / 100;
    const h = baseHue + dir * spread * (i / (count - 1));
    const s = randBetween(0.58, 0.90, 0.01);
    const v = randBetween(0.88, 1.0, 0.01);
    stops.push({ pos, color: hsvToHexSmart(h, s, v) });
  }
  return stops;
}

function buildFreeHarmonicColors(baseHue) {
  const lightBack = Math.random() < 0.18;
  const compHue = (baseHue + pickOne([0, 32, 150, 180, 215])) % 360;
  if (lightBack) {
    const frontAccent = hsvToHexSmart(compHue, randBetween(0.42, 0.62), 0.95);
    const backInkAccent = hsvToHexSmart(compHue, 0.65, 0.52);
    return {
      accentColor: frontAccent,
      backAccentColor: backInkAccent,
      titleColor: '#FFFDF8',
      subtitleColor: frontAccent,
      rarityColor: frontAccent,
      editionColor: '#F8F4EC',
      backColor: hsvToHexSmart(baseHue, 0.10, 0.95),
      backHeaderColor: backInkAccent,
      backNoteColor: hsvToHexSmart(baseHue, 0.28, 0.15),
      edgeColor1: hsvToHexSmart(compHue, 0.44, 0.86),
      edgeColor2: hsvToHexSmart(baseHue, 0.60, 0.50)
    };
  }
  const accent = hsvToHexSmart(compHue, randBetween(0.38, 0.72), 0.96);
  return {
    accentColor: accent,
    backAccentColor: accent,
    titleColor: hsvToHexSmart(compHue, 0.06, 0.99),
    subtitleColor: hsvToHexSmart(compHue, randBetween(0.36, 0.66), 0.97),
    rarityColor: accent,
    editionColor: hsvToHexSmart(baseHue, 0.09, 0.97),
    backColor: hsvToHexSmart(baseHue, randBetween(0.38, 0.66), randBetween(0.09, 0.17)),
    backHeaderColor: accent,
    backNoteColor: hsvToHexSmart(baseHue, 0.08, 0.95),
    edgeColor1: hsvToHexSmart(compHue, randBetween(0.30, 0.68), 0.88),
    edgeColor2: hsvToHexSmart((baseHue + 30) % 360, randBetween(0.50, 0.78), randBetween(0.36, 0.62))
  };
}

export function bindRandomizerUI({
  $,
  state,
  engine,
  colorUI,
  customSelects,
  setEdgeModeUI,
  setSharedSliderUI,
  setLentSliderUI,
  markActivePresetCustom,
  refreshAllCardOverlays,
  renderMetaPrompt,
  showToast
}) {
  let rollCounter = 1;

  function randomizeAllEffects() {
    if (engine._recordAnim) {
      showToast('正在录制展示视频，请稍候...');
      return;
    }
    colorUI.closeColorPalette();
    customSelects.closeMenu();

    const isLent = state.mode === 'lenticular';
    const baseHue = Math.floor(Math.random() * 360);

    // 1. Shared Holographic Optics
    const pattern = pickOne([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    const palette = Math.random() < 0.20 ? 10 : pickOne([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const dualLayer = Math.random() < 0.52 ? 1 : 0;
    const uPatternAlpha = randBetween(0.36, 1.12, 0.01);
    const uPaletteAlpha = randBetween(0.42, 1.0, 0.01);

    $('sel-holo-pattern').value = String(pattern);
    engine.setHoloParam('uHoloPattern', pattern);
    $('sel-holo-palette').value = String(palette);
    engine.setHoloParam('uPaletteMode', palette);
    if (palette === 10) {
      colorUI.setCustomPaletteStops(buildRandomGradientStops(baseHue));
    }
    colorUI.syncCustomPaletteEditorVisibility(palette);
    $('sel-dual-layer').value = String(dualLayer);
    engine.setHoloParam('uDualLayer', dualLayer);

    setSharedSliderUI('uPatternAlpha', uPatternAlpha);
    setSharedSliderUI('uPaletteAlpha', uPaletteAlpha);

    if (!isLent) {
      const uLineGlow = Math.random() < 0.68 ? 0 : randBetween(0.12, 0.45, 0.01);
      setSharedSliderUI('uLineGlow', uLineGlow);
      const breakout = Math.random() < 0.72 ? 1 : 0;
      $('sel-breakout').value = String(breakout);
      engine.setHoloParam('uBreakout', breakout);
      setSharedSliderUI('uDepth', randBetween(0.28, 0.78, 0.01));
      setSharedSliderUI('uBgDepth', -randBetween(0.16, 0.52, 0.02));
    } else {
      setLentSliderUI('uFlip', randBetween(14, 34, 1));
      setLentSliderUI('uSoft', randBetween(0.12, 0.40, 0.01));
      setLentSliderUI('uPitch', randBetween(36, 128, 2));
      setLentSliderUI('uGlow', Math.random() < 0.42 ? 0 : randBetween(0.15, 0.75, 0.01));
    }

    // 2. Shared Surface Relief & Glare
    const tex = pickOne([0, 1, 2, 3, 4, 5, 6]);
    const glareStyle = Math.random() < 0.08 ? 5 : pickOne([0, 1, 2, 3, 4]);
    const uTexAlpha = tex === 0 ? randBetween(0.25, 0.70, 0.01) : randBetween(0.35, 1.05, 0.01);
    const uGlare = glareStyle === 5 ? 0 : randBetween(0.28, 0.85, 0.01);
    const uEdgeSweep = randBetween(0.25, 1.20, 0.01);

    $('sel-texture-mode').value = String(tex);
    engine.setTextureMode(tex);
    $('sel-glare-style').value = String(glareStyle);
    engine.setHoloParam('uGlareStyle', glareStyle);
    setSharedSliderUI('uTexAlpha', uTexAlpha);
    setSharedSliderUI('uGlare', uGlare);
    setSharedSliderUI('uEdgeSweep', uEdgeSweep);

    // 3. Cut-Edge & Visible Frames / Badges / Back Pattern
    const edgeMode = pickOne([0, 1, 2, 3, 4, 5]);
    setEdgeModeUI(edgeMode);

    if (!isTcgFrameStyle(state.meta.frameStyle)) {
      state.meta.frameStyle = pickOne(FRONT_FRAMES);
      $('sel-frame').value = state.meta.frameStyle;
    }
    state.meta.badgeStyle = pickOne(BADGE_STYLES);
    $('sel-badge-style').value = state.meta.badgeStyle;

    state.meta.backFrameStyle = pickOne(BACK_FRAMES);
    $('sel-back-frame').value = state.meta.backFrameStyle;
    state.meta.backPatternScope = pickOne(['frame', 'full']);
    if ($('sel-back-pattern-scope')) $('sel-back-pattern-scope').value = state.meta.backPatternScope;
    engine.setBackOuterBorder(
      state.meta.backPatternScope === 'full'
        ? 0.0
        : ['minimal', 'cyber', 'none'].includes(state.meta.backFrameStyle)
          ? 0.5
          : 1.0
    );

    if (!(state.meta.backEmblem === 'custom' && state.customEmblemImg)) {
      state.meta.backEmblem = pickOne(BUILTIN_EMBLEMS);
      $('sel-back-emblem').value = state.meta.backEmblem;
      $('back-emblem-upload-row')?.classList.toggle('hidden', state.meta.backEmblem !== 'custom');
    }

    state.meta.backPattern = pickOne([2, 6, 0, 1, 3, 4, 5]);
    $('sel-back-pattern').value = String(state.meta.backPattern);
    engine.setBackPattern(state.meta.backPattern);

    // 4. Coordinated Color Scheme (image-aware smart variant + free harmonic roll)
    const activeSource = isLent ? state.sources.imageA : state.sources.background;
    const colors =
      activeSource && Math.random() < 0.58
        ? extractSmartCardPalette(activeSource, rollCounter++).colors
        : buildFreeHarmonicColors(baseHue);
    colorUI.applyBatchColors(colors, true);

    markActivePresetCustom();
    refreshAllCardOverlays();
    renderMetaPrompt?.();
  }

  $('btn-random-all')?.addEventListener('click', randomizeAllEffects);
  return { randomizeAllEffects };
}
