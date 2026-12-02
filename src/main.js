/**
 * 闪卡工坊Holofy — Application Entry Point.
 */
import { loadHoloPresetSources, loadLenticularPresetSources } from './canvas/demo-art.js';
import {
  computeSmartSubjectPlacement,
  computeSubjectSafeMargins,
  renderBackCanvas,
  renderFrameCanvas,
  renderTypographyCanvas
} from './canvas/frame-text.js';
import { getCardLayout } from './config/card-layout.js';
import { HoloCardStudioEngine } from './engine/studio.js';
import { HOLO_PRESETS, LENT_PRESETS } from './config/presets.js';
import { createColorAndGradientUI } from './ui/color-picker.js';
import { initCustomSelects } from './ui/custom-select.js';
import { DEFAULT_FONT_STACK, initFontPickers } from './ui/font-picker.js';
import { bindUploadControls, capSourceImageResolution, loadFileAsImage, renderSlotCanvas } from './ui/uploads.js';
import { bindExportsAndPromptsUI } from './ui/exports-ui.js';

const $ = (id) => document.getElementById(id);

function createBlankPlaceholderCanvas(w = 16, h = 16) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function renderFatalStageError(err) {
  const stage = $('stage');
  if (!stage) return;
  stage.textContent = '';
  const wrap = document.createElement('div');
  wrap.className = 'stage-fatal-error';
  const strong = document.createElement('strong');
  strong.textContent = '3D 渲染引擎初始化失败';
  const p = document.createElement('p');
  const msg = err?.message ? `（${err.message}）` : '';
  p.textContent = `请确认当前浏览器已启用 WebGL2 与硬件加速，或刷新页面后重试${msg}`;
  wrap.append(strong, p);
  stage.appendChild(wrap);
}

// Upgrade native <select> controls synchronously on first paint so there is zero layout shift during async image loading
const customSelects = initCustomSelects(document);

async function bootstrap() {
const holoBuiltins = await loadHoloPresetSources();
const builtinSources = { ...holoBuiltins, imageA: null, imageB: null };
const initialLayout = getCardLayout('vertical', '3:4');
const initialSubjectPlacement = computeSmartSubjectPlacement(
  builtinSources.subject,
  initialLayout.canvasW,
  initialLayout.canvasH
);

const initialBg = renderSlotCanvas('background', builtinSources.background, initialLayout);
const initialSub = renderSlotCanvas('subject', builtinSources.subject, initialLayout, initialSubjectPlacement);
const initialLine = renderSlotCanvas('lineart', builtinSources.lineart, initialLayout, initialSubjectPlacement);
const blankTex = createBlankPlaceholderCanvas(16, 16);

const state = {
  mode: 'holographic',
  orientation: 'vertical',
  aspect: '3:4',
  layout: initialLayout,
  subjectPlacement: initialSubjectPlacement,
  lineartAutoFromSubject: false,
  hasCustomLineart: false,
  metaBgIsDefault: true,
  backNoteColorCustom: false,
  customEmblemImg: null,
  sources: { ...builtinSources },
  meta: {
    title: '落日孤影',
    subtitle: 'VICE SUNSET · DRIFTER',
    titleColor: '#FFFFFF',
    subtitleColor: '#F5B971',
    frontFont: DEFAULT_FONT_STACK,
    frontWeight: 700,
    rarity: 'SSR',
    badgeStyle: 'plain',
    rarityColor: '#F5B971',
    edition: 'No.001 / 099',
    editionColor: '#FFFFFF',
    frameStyle: 'classic',
    accentColor: '#F5B971',
    backHeader: 'VICE ARCHIVE',
    backHeaderColor: '#F5B971',
    backFont: DEFAULT_FONT_STACK,
    backWeight: 500,
    backEmblem: 'star8',
    backFrameStyle: 'classic',
    backAccentColor: '#F5B971',
    backColor: '#0C1220',
    backPattern: 0,
    edgeMode: 0,
    edgeColor1: '#C9A65D',
    edgeColor2: '#8C5B18',
    backNote: '棕榈剪影沉入海湾余晖，唯有未熄的霓虹，替远行者记下今夜的风声。',
    backNoteColor: '#EBF0FA'
  },
  canvases: {
    background: initialBg,
    subject: initialSub,
    lineart: initialLine,
    frame: null,
    text: null,
    back: null,
    imageA: blankTex,
    imageB: blankTex,
    lineA: blankTex,
    lineB: blankTex
  }
};

state.canvases.frame = renderFrameCanvas(state.meta, state.layout);
state.canvases.text = renderTypographyCanvas(state.meta, state.layout);
state.canvases.back = renderBackCanvas(state.meta, state.customEmblemImg, state.layout);

const engine = new HoloCardStudioEngine($('stage'), state.canvases, (info) => {
  const autoBtn = $('btn-auto');
  autoBtn.setAttribute('aria-pressed', String(info.auto));
  const autoLabel = autoBtn.querySelector('.btn-label');
  if (autoLabel) autoLabel.textContent = info.auto ? '暂停旋转' : '自动旋转';
  $('zoom-readout').textContent = `${info.zoomPercent}%`;
}, state.layout);

engine.setAccentColor(state.meta.accentColor);
engine.setBackAccentColor(state.meta.backAccentColor);
engine.setBackOuterBorder(!['none', 'minimal', 'cyber'].includes(state.meta.backFrameStyle));

const initialMargins = computeSubjectSafeMargins(state.canvases.subject);
engine.setSubjectSafeMargins(initialMargins.maxShiftX, initialMargins.maxShiftY);

let toastTimer = null;
function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
}

let lentPresetsPromise = null;
function ensureLenticularPresets() {
  if (builtinSources.imageA && builtinSources.imageB) return Promise.resolve();
  if (!lentPresetsPromise) {
    lentPresetsPromise = loadLenticularPresetSources().then(({ imageA, imageB }) => {
      builtinSources.imageA = imageA;
      builtinSources.imageB = imageB;
      if (!state.sources.imageA) {
        state.sources.imageA = imageA;
        uploadCtrl.applyNormalizedSlot('imageA');
      }
      if (!state.sources.imageB) {
        state.sources.imageB = imageB;
        uploadCtrl.applyNormalizedSlot('imageB');
      }
    });
  }
  return lentPresetsPromise;
}

function refreshAllCardOverlays() {
  const frameCanvas = renderFrameCanvas(state.meta, state.layout);
  state.canvases.frame = frameCanvas;
  engine.updateTexture('frame', frameCanvas);

  const textCanvas = renderTypographyCanvas(state.meta, state.layout);
  state.canvases.text = textCanvas;
  engine.updateTexture('text', textCanvas);

  const backCanvas = renderBackCanvas(state.meta, state.customEmblemImg, state.layout);
  state.canvases.back = backCanvas;
  engine.updateTexture('back', backCanvas);

  const hasText = Boolean((state.meta.title || '').trim() || (state.meta.subtitle || '').trim());
  const needsScrim = state.meta.frameStyle !== 'none' && state.meta.frameStyle !== 'nameplate' && hasText;
  engine.setTextScrim(needsScrim);
}

let isApplyingPreset = false;
const markHoloPresetCustom = () => { if (!isApplyingPreset) $('sel-holo-preset').value = 'custom'; };
const markLentPresetCustom = () => { if (!isApplyingPreset) $('sel-lent-preset').value = 'custom'; };

const colorUI = createColorAndGradientUI({
  $, state, engine, refreshAllCardOverlays, markHoloPresetCustom, showToast
});

const uploadCtrl = bindUploadControls({ $, state, engine, builtinSources, ensureLenticularPresets, showToast });

function applyCanvasLayout() {
  state.layout = getCardLayout(state.orientation, state.aspect);
  engine.setCardDimensions(state.layout);
  uploadCtrl.rebuildAllLayerCanvases();
  // Smart subject placement already computes optimal scale at native resolution; sync slider cleanly
  $('sl-scale').value = '1.00';
  $('val-scale').textContent = '100%';
  engine.setHoloParam('uScale', 1.0);
  refreshAllCardOverlays();
  const dirLabel = state.orientation === 'horizontal' ? '水平' : '垂直';
  showToast(`已切换画幅并智能适配主体：${dirLabel} ${state.aspect}`);
}

$('sel-orientation').addEventListener('change', (e) => {
  if (engine._recordAnim) {
    e.target.value = state.orientation;
    showToast('正在录制展示视频，请稍候...');
    return;
  }
  state.orientation = e.target.value;
  applyCanvasLayout();
});
$('sel-aspect').addEventListener('change', (e) => {
  if (engine._recordAnim) {
    e.target.value = state.aspect;
    showToast('正在录制展示视频，请稍候...');
    return;
  }
  state.aspect = e.target.value;
  applyCanvasLayout();
});

const { renderMetaPrompt } = bindExportsAndPromptsUI({
  $, state, engine, getCustomPaletteStops: colorUI.getCustomPaletteStops, showToast
});

// ==================== MODE & TAB SWITCHING ====================
function syncMetaInputs() {
  $('inp-title').value = state.meta.title;
  $('inp-subtitle').value = state.meta.subtitle;
  $('inp-rarity').value = state.meta.rarity;
  $('sel-badge-style').value = state.meta.badgeStyle;
  $('inp-edition').value = state.meta.edition;
  $('sel-frame').value = state.meta.frameStyle;
  $('inp-back-header').value = state.meta.backHeader;
  $('sel-back-emblem').value = state.meta.backEmblem;
  $('sel-back-frame').value = state.meta.backFrameStyle;
  $('sel-back-pattern').value = String(state.meta.backPattern);
  $('inp-back-note').value = state.meta.backNote;
}

function switchMode(mode) {
  if (engine._recordAnim) {
    showToast('正在录制展示视频，请稍候...');
    return;
  }
  colorUI.closeColorPalette();
  customSelects.closeMenu();
  state.mode = mode;
  engine.setMode(mode);
  const isLent = mode === 'lenticular';
  if (isLent) ensureLenticularPresets();
  $('holo-assets-group').classList.toggle('hidden', isLent);
  $('lent-assets-group').classList.toggle('hidden', !isLent);
  $('holo-subject-tune-group')?.classList.toggle('hidden', isLent);
  $('holo-optics-group').classList.toggle('hidden', isLent);
  $('lent-optics-group').classList.toggle('hidden', !isLent);
  $('bg-brightness-row')?.classList.toggle('hidden', isLent);
  renderMetaPrompt();

  document.querySelectorAll('.mode-tab').forEach((btn) => {
    const active = btn.dataset.mode === mode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  if (isLent && state.meta.title === '落日孤影' && state.meta.subtitle === 'VICE SUNSET · DRIFTER') {
    state.meta.title = '落日霓夜';
    state.meta.subtitle = 'SUNSET TO SIREN';
    syncMetaInputs();
    refreshAllCardOverlays();
  } else if (!isLent && state.meta.title === '落日霓夜' && state.meta.subtitle === 'SUNSET TO SIREN') {
    state.meta.title = '落日孤影';
    state.meta.subtitle = 'VICE SUNSET · DRIFTER';
    syncMetaInputs();
    refreshAllCardOverlays();
  }
}

document.querySelectorAll('.mode-tab').forEach((btn) => {
  btn.addEventListener('click', () => switchMode(btn.dataset.mode));
});

initFontPickers({ $, state, customSelects, refreshAllCardOverlays, showToast });

document.querySelectorAll('.sec-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    colorUI.closeColorPalette();
    customSelects.closeMenu();
    const target = btn.dataset.tab;
    document.querySelectorAll('.sec-tab').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.tab-pane').forEach((pane) => {
      pane.classList.toggle('active', pane.dataset.pane === target);
    });
  });
});

// ==================== TYPOGRAPHY & BACK BINDINGS ====================
for (const [id, key] of [
  ['inp-title', 'title'],
  ['inp-subtitle', 'subtitle'],
  ['inp-rarity', 'rarity'],
  ['inp-edition', 'edition'],
  ['inp-back-header', 'backHeader'],
  ['inp-back-note', 'backNote']
]) {
  $(id).addEventListener('input', (e) => {
    state.meta[key] = e.target.value;
    refreshAllCardOverlays();
  });
}

for (const [id, key] of [['sel-badge-style', 'badgeStyle'], ['sel-frame', 'frameStyle']]) {
  $(id).addEventListener('change', (e) => {
    state.meta[key] = e.target.value;
    refreshAllCardOverlays();
  });
}

$('sel-back-emblem').addEventListener('change', (e) => {
  state.meta.backEmblem = e.target.value;
  $('back-emblem-upload-row').classList.toggle('hidden', e.target.value !== 'custom');
  refreshAllCardOverlays();
});

let emblemLoadSeq = 0;
$('btn-upload-back-emblem').addEventListener('click', () => $('inp-back-emblem-file').click());
$('inp-back-emblem-file').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    showToast('仅支持 PNG、JPG、WebP 格式图片');
    return;
  }
  const seq = ++emblemLoadSeq;
  try {
    const rawImg = await loadFileAsImage(file);
    if (seq !== emblemLoadSeq) return;
    state.customEmblemImg = capSourceImageResolution(rawImg);
    $('btn-upload-back-emblem').textContent = '更换徽章图片';
    refreshAllCardOverlays();
    showToast('已更新背面徽章图片');
  } catch (err) {
    showToast(err.message || '图片加载失败');
  }
});

$('sel-back-pattern').addEventListener('change', (e) => {
  state.meta.backPattern = Number(e.target.value);
  engine.setBackPattern(state.meta.backPattern);
});

$('sel-back-frame').addEventListener('change', (e) => {
  state.meta.backFrameStyle = e.target.value;
  engine.setBackOuterBorder(!['none', 'minimal', 'cyber'].includes(state.meta.backFrameStyle));
  refreshAllCardOverlays();
});

// ==================== OPTICS, EDGE & GRADING CONTROLS ====================
function setEdgeModeUI(modeIdx) {
  state.meta.edgeMode = modeIdx;
  engine.setEdgeMode(modeIdx);
  $('sel-edge-mode').value = String(modeIdx);
  const hideColor1 = modeIdx === 2;
  $('edge-color1-row').classList.toggle('hidden', hideColor1);
  $('edge-top-row')?.classList.toggle('single-col', hideColor1);
  $('edge-color2-row').classList.toggle('hidden', modeIdx !== 1 && modeIdx !== 4);
}

$('sel-edge-mode').addEventListener('change', (e) => {
  colorUI.closeColorPalette();
  setEdgeModeUI(Number(e.target.value));
  markHoloPresetCustom();
});
$('sel-breakout').addEventListener('change', (e) => {
  engine.setHoloParam('uBreakout', Number(e.target.value));
  markHoloPresetCustom();
});
$('sel-texture-mode').addEventListener('change', (e) => { engine.setTextureMode(Number(e.target.value)); markHoloPresetCustom(); });
$('sel-holo-pattern').addEventListener('change', (e) => { engine.setHoloParam('uHoloPattern', Number(e.target.value)); markHoloPresetCustom(); });
$('sel-dual-layer').addEventListener('change', (e) => { engine.setHoloParam('uDualLayer', Number(e.target.value)); markHoloPresetCustom(); });
$('sel-holo-palette').addEventListener('change', (e) => {
  const v = Number(e.target.value);
  engine.setHoloParam('uPaletteMode', v);
  colorUI.syncCustomPaletteEditorVisibility(v);
  markHoloPresetCustom();
});
$('sel-glare-style').addEventListener('change', (e) => { engine.setHoloParam('uGlareStyle', Number(e.target.value)); markHoloPresetCustom(); });
$('sl-thickness').addEventListener('input', (e) => {
  const scale = Number(e.target.value);
  $('val-thickness').textContent = `${(scale * 0.4).toFixed(1)} mm`;
  engine.setCardThickness(scale);
});

const holoSliders = [
  ['sl-gloss', 'val-gloss', 'uGloss', (v) => `${Math.round(v * 100)}%`],
  ['sl-foil', 'val-foil', 'uFoil', (v) => `${Math.round(v * 100)}%`],
  ['sl-glare', 'val-glare', 'uGlare', (v) => `${Math.round(v * 100)}%`],
  ['sl-edge-sweep', 'val-edge-sweep', 'uEdgeSweep', (v) => `${Math.round(v * 100)}%`],
  ['sl-depth', 'val-depth', 'uDepth', (v) => Number(v).toFixed(2)],
  ['sl-bg-depth', 'val-bg-depth', 'uBgDepth', (v) => Number(v).toFixed(2)],
  ['sl-sparkle', 'val-sparkle', 'uSparkle', (v) => `${Math.round(v * 100)}%`],
  ['sl-line-glow', 'val-line-glow', 'uLineGlow', (v) => `${Math.round(v * 100)}%`],
  ['sl-mood-dark', 'val-mood-dark', 'uMoodDark', (v) => `${Math.round(v * 100)}%`]
];
for (const [slId, valId, key, fmt] of holoSliders) {
  $(slId).addEventListener('input', (e) => {
    const v = Number(e.target.value);
    $(valId).textContent = fmt(v);
    engine.setHoloParam(key, v);
    markHoloPresetCustom();
  });
}

function applyHoloPreset(presetKey, showFeedback = true) {
  const p = HOLO_PRESETS[presetKey];
  if (!p) return;
  colorUI.closeColorPalette();
  isApplyingPreset = true;
  try {
    $('sel-holo-preset').value = presetKey;
    const breakoutVal = p.breakout ?? 1;
    $('sel-breakout').value = String(breakoutVal);
    engine.setHoloParam('uBreakout', breakoutVal);
    for (const [slId, valId, key, fmt] of holoSliders) {
      $(slId).value = String(p[key]);
      $(valId).textContent = fmt(p[key]);
      engine.setHoloParam(key, p[key]);
    }
    $('sel-holo-pattern').value = String(p.pattern);
    engine.setHoloParam('uHoloPattern', p.pattern);
    const dualVal = p.dualLayer ?? 0;
    $('sel-dual-layer').value = String(dualVal);
    engine.setHoloParam('uDualLayer', dualVal);
    $('sel-holo-palette').value = String(p.palette);
    engine.setHoloParam('uPaletteMode', p.palette);
    colorUI.syncCustomPaletteEditorVisibility(p.palette);
    $('sel-glare-style').value = String(p.glareStyle);
    engine.setHoloParam('uGlareStyle', p.glareStyle);
    $('sel-texture-mode').value = String(p.tex);
    engine.setTextureMode(p.tex);
    setEdgeModeUI(p.edgeMode);
    colorUI.applyEdgeColor1(p.edge1, true);
    colorUI.applyEdgeColor2(p.edge2, true);
    if (showFeedback) {
      showToast(`已应用预设：${$('sel-holo-preset').selectedOptions[0]?.textContent || presetKey}`);
    }
  } finally {
    isApplyingPreset = false;
  }
}
$('sel-holo-preset').addEventListener('change', (e) => applyHoloPreset(e.target.value, true));

const lentSliders = [
  ['sl-lent-gloss', 'val-lent-gloss', 'uGloss', (v) => `${Math.round(v * 100)}%`],
  ['sl-lent-flip', 'val-lent-flip', 'uFlip', (v) => `${Math.round(v)}°`],
  ['sl-lent-soft', 'val-lent-soft', 'uSoft', (v) => Number(v).toFixed(2)],
  ['sl-lent-pitch', 'val-lent-pitch', 'uPitch', (v) => `${Math.round(v)}`],
  ['sl-lent-foil', 'val-lent-foil', 'uFoil', (v) => `${Math.round(v * 100)}%`],
  ['sl-lent-particles', 'val-lent-particles', 'uParticles', (v) => `${Math.round(v * 100)}%`],
  ['sl-lent-glow', 'val-lent-glow', 'uGlow', (v) => `${Math.round(v * 100)}%`]
];
for (const [slId, valId, key, fmt] of lentSliders) {
  $(slId).addEventListener('input', (e) => {
    const v = Number(e.target.value);
    $(valId).textContent = fmt(v);
    engine.setLentParam(key, v);
    markLentPresetCustom();
  });
}

function applyLentPreset(presetKey, showFeedback = true) {
  const p = LENT_PRESETS[presetKey];
  if (!p) return;
  isApplyingPreset = true;
  try {
    $('sel-lent-preset').value = presetKey;
    for (const [slId, valId, key, fmt] of lentSliders) {
      $(slId).value = String(p[key]);
      $(valId).textContent = fmt(p[key]);
      engine.setLentParam(key, p[key]);
    }
    if (showFeedback) {
      showToast(`已应用光栅预设：${$('sel-lent-preset').selectedOptions[0]?.textContent || presetKey}`);
    }
  } finally {
    isApplyingPreset = false;
  }
}
$('sel-lent-preset').addEventListener('change', (e) => applyLentPreset(e.target.value, true));

$('sl-scale').addEventListener('input', (e) => {
  const v = Number(e.target.value);
  $('val-scale').textContent = `${Math.round(v * 100)}%`;
  engine.setHoloParam('uScale', v);
});
$('btn-reset-subject-scale')?.addEventListener('click', () => {
  $('sl-scale').value = '1.00';
  $('val-scale').textContent = '100%';
  engine.setHoloParam('uScale', 1.0);
  showToast('已重置主体大小');
});

const gradingSliders = [
  ['sl-brightness', 'val-brightness', 'uBrightness'],
  ['sl-bg-brightness', 'val-bg-brightness', 'uBgBrightness'],
  ['sl-contrast', 'val-contrast', 'uContrast'],
  ['sl-saturation', 'val-saturation', 'uSaturation']
];
for (const [slId, valId, key] of gradingSliders) {
  $(slId).addEventListener('input', (e) => {
    const v = Number(e.target.value);
    $(valId).textContent = `${Math.round(v * 100)}%`;
    engine.setHoloParam(key, v);
  });
}
$('btn-reset-grading')?.addEventListener('click', () => {
  for (const [slId, valId, key] of gradingSliders) {
    $(slId).value = '1.00';
    $(valId).textContent = '100%';
    engine.setHoloParam(key, 1.0);
  }
  showToast('已重置色彩校正');
});

// ==================== STAGE TOOLBAR & FOCUSED SELECT WHEEL CYCLING ====================
$('btn-auto').addEventListener('click', () => engine.setAuto(!engine.auto));
$('btn-reset').addEventListener('click', () => engine.resetView());
$('btn-zoom-in').addEventListener('click', () => engine.setZoom(engine.targetZoom + 0.15));
$('btn-zoom-out').addEventListener('click', () => engine.setZoom(engine.targetZoom - 0.15));

$('theme-toggle').addEventListener('click', () => {
  const next = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
  document.body.dataset.theme = next;
  engine.setTheme(next);
  const label = $('theme-toggle').querySelector('.btn-label');
  if (label) label.textContent = next === 'dark' ? '浅色背景' : '深色背景';
});
const setMobilePanelOpen = (open) => {
  $('studio-panel').classList.toggle('open', open);
  $('panel-backdrop')?.classList.toggle('open', open);
};
$('panel-toggle').addEventListener('click', () => {
  setMobilePanelOpen(!$('studio-panel').classList.contains('open'));
});
$('btn-close-panel')?.addEventListener('click', () => setMobilePanelOpen(false));
$('panel-backdrop')?.addEventListener('click', () => setMobilePanelOpen(false));

applyHoloPreset('standard', false);
applyLentPreset('standard', false);
engine.setTextScrim(true);
// Background prefetch lenticular demo presets after initial Holo paint settles
setTimeout(() => ensureLenticularPresets(), 600);
if (import.meta.env.DEV) {
  window.__holoStudio = { engine, state, switchMode };
}
}

bootstrap().catch((err) => {
  console.error('[Holofy] Bootstrap failed:', err);
  renderFatalStageError(err);
});
