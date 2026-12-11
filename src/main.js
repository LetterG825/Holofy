/**
 * 闪卡工坊 Holofy v2.2.2 — Application Entry Point.
 */
import { loadHoloPresetSources, loadLenticularPresetSources } from './canvas/demo-art.js';
import { extractSmartCardPalette } from './canvas/smart-palette.js';
import {
  computeSmartSubjectPlacement,
  computeSubjectSafeMargins,
  createDefaultTcgData,
  isTcgFrameStyle,
  mergeTcgData,
  renderBackCanvas,
  renderFrameCanvas,
  renderTypographyCanvas
} from './canvas/frame-text.js';
import { getCardLayout } from './config/card-layout.js';
import { HoloCardStudioEngine } from './engine/studio.js';
import { HOLO_PRESETS, LENT_PRESETS } from './config/presets.js';
import { createColorAndGradientUI } from './ui/color-picker.js';
import { initCustomSelects } from './ui/custom-select.js';
import { initPresetOrbPickers } from './ui/preset-orbs.js';
import { DEFAULT_FONT_STACK, initFontPickers } from './ui/font-picker.js';
import { bindUploadControls, capSourceImageResolution, loadFileAsImage, renderSlotCanvas } from './ui/uploads.js';
import { bindExportsAndPromptsUI } from './ui/exports-ui.js';
import { bindRandomizerUI } from './ui/randomizer.js';

const $ = (id) => document.getElementById(id);

const nextPaint = () =>
  Promise.race([
    new Promise((resolve) => requestAnimationFrame(() => resolve())),
    new Promise((resolve) => setTimeout(resolve, 40))
  ]);

function updateStageLoader(pct, text) {
  const fill = $('stage-loader-fill');
  const txt = $('stage-loader-text');
  const num = $('stage-loader-pct');
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  if (fill) fill.style.width = `${clamped}%`;
  if (txt && text) txt.textContent = text;
  if (num) num.textContent = `${clamped}%`;
}

function dismissStageLoader() {
  const loader = $('stage-loader');
  if (!loader) return;
  loader.classList.add('done');
  setTimeout(() => loader.remove(), 380);
}

function createBlankPlaceholderCanvas(w = 16, h = 16) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function encodeImageAsPngDataUrl(imgOrCanvas) {
  if (!imgOrCanvas) return null;
  if (imgOrCanvas instanceof HTMLCanvasElement) return imgOrCanvas.toDataURL('image/png');
  const w = imgOrCanvas.naturalWidth || imgOrCanvas.width || 128;
  const h = imgOrCanvas.naturalHeight || imgOrCanvas.height || 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d').drawImage(imgOrCanvas, 0, 0, w, h);
  return c.toDataURL('image/png');
}

function decodeDataUrlImage(dataUrl) {
  return new Promise((resolve) => {
    if (!dataUrl || typeof dataUrl !== 'string') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function renderFatalStageError(err) {
  $('stage-loader')?.remove();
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

// Upgrade native <select> controls & material-orb preset pickers synchronously on first paint
const customSelects = initCustomSelects(document);
initPresetOrbPickers({ $ });

async function bootstrap() {
  updateStageLoader(16, '正在读取高清示例图层 (0/6)...');
  await nextPaint();

  const holoBuiltins = await loadHoloPresetSources((done, total) => {
    const pct = 16 + Math.round((done / total) * 36);
    updateStageLoader(pct, `正在读取高清示例图层 (${done}/${total})...`);
  });
  const builtinSources = { ...holoBuiltins, imageA: null, imageB: null };

  updateStageLoader(65, '正在智能构图与合成卡面图层...');
  await nextPaint();

  const initialLayout = getCardLayout('vertical', '5:7');
  const initialSubjectPlacement = computeSmartSubjectPlacement(
    builtinSources.subject,
    initialLayout.canvasW,
    initialLayout.canvasH
  );

  const initialBg = renderSlotCanvas('background', builtinSources.background, initialLayout);
  const initialSub = renderSlotCanvas('subject', builtinSources.subject, initialLayout, initialSubjectPlacement);
  const initialLine = renderSlotCanvas('lineart', builtinSources.lineart, initialLayout, initialSubjectPlacement);
  const initialAtmo = builtinSources.atmosphere ? renderSlotCanvas('atmosphere', builtinSources.atmosphere, initialLayout) : null;
  const initialFloat = builtinSources.floating ? renderSlotCanvas('floating', builtinSources.floating, initialLayout) : null;
  const initialFore = builtinSources.foreground ? renderSlotCanvas('foreground', builtinSources.foreground, initialLayout) : null;
  const blankTex = createBlankPlaceholderCanvas(16, 16);

  const state = {
    mode: 'holographic',
    orientation: 'vertical',
    aspect: '5:7',
    layout: initialLayout,
    subjectPlacement: initialSubjectPlacement,
    subjectPrecomposed: false,
    lineartAutoFromSubject: false,
    hasCustomLineart: false,
    metaBgIsDefault: true,
    backNoteColorCustom: false,
    customEmblemImg: null,
    customEmblemDataUrl: null,
    smartPaletteVariant: 0,
    sources: { ...builtinSources },
    meta: {
      title: '落日孤影',
      subtitle: 'VICE SUNSET · DRIFTER',
      titleColor: '#FFFFFF',
      subtitleColor: '#F5B971',
      frontFont: DEFAULT_FONT_STACK,
      frontWeight: 500,
      frontFontStyle: '',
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
      backFontStyle: '',
      backEmblem: 'star8',
      backFrameStyle: 'classic',
      backAccentColor: '#F5B971',
      backColor: '#0C1220',
      backPattern: 0,
      backPatternScope: 'frame',
      edgeMode: 0,
      edgeColor1: '#C9A65D',
      edgeColor2: '#8C5B18',
      backNote: '棕榈剪影沉入海湾余晖，唯有未熄的霓虹，替远行者记下今夜的风声。',
      backNoteColor: '#EBF0FA',
      tcgBgColor: '#0D121F',
      tcgBgAlpha: 0.72,
      tcgFontScale: 1.0,
      tcgAttrColor: '#D83F31',
      tcgData: createDefaultTcgData()
    },
    canvases: {
      background: initialBg,
      subject: initialSub,
      lineart: initialLine,
      atmosphere: initialAtmo || blankTex,
      floating: initialFloat || blankTex,
      foreground: initialFore || blankTex,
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

  updateStageLoader(80, '正在初始化 WebGL2 3D 渲染引擎...');
  await nextPaint();

  const engine = new HoloCardStudioEngine($('stage'), state.canvases, (info) => {
    const autoBtn = $('btn-auto');
    autoBtn.setAttribute('aria-pressed', String(info.auto));
    const autoLabel = autoBtn.querySelector('.btn-label');
    if (autoLabel) autoLabel.textContent = info.auto ? '暂停旋转' : '自动旋转';
    $('zoom-readout').textContent = `${info.zoomPercent}%`;
  }, state.layout);

  const getBackFrameMaskMode = (style, scope = state.meta.backPatternScope) => {
    if (scope === 'full') return 0.0;
    return ['minimal', 'cyber', 'none'].includes(style) ? 0.5 : 1.0;
  };

  engine.setAccentColor(state.meta.accentColor);
  engine.setBackAccentColor(state.meta.backAccentColor);
  engine.setBackOuterBorder(getBackFrameMaskMode(state.meta.backFrameStyle, state.meta.backPatternScope));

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
    const needsScrim =
      state.meta.frameStyle !== 'none' &&
      state.meta.frameStyle !== 'nameplate' &&
      !isTcgFrameStyle(state.meta.frameStyle) &&
      hasText;
    engine.setTextScrim(needsScrim);
  }

  let isApplyingPreset = false;
  const markHoloPresetCustom = () => { if (!isApplyingPreset) $('sel-holo-preset').value = 'custom'; };
  const markLentPresetCustom = () => { if (!isApplyingPreset) $('sel-lent-preset').value = 'custom'; };
  const markActivePresetCustom = () => {
    if (isApplyingPreset) return;
    if (state.mode === 'lenticular') markLentPresetCustom();
    else markHoloPresetCustom();
  };

  const colorUI = createColorAndGradientUI({
    $,
    state,
    engine,
    refreshAllCardOverlays,
    markHoloPresetCustom: markActivePresetCustom,
    showToast
  });

  function applySmartPaletteVariant(sourceImg, variantIdx) {
    const res = extractSmartCardPalette(sourceImg, variantIdx);
    colorUI.applyBatchColors(res.colors, true);
    return res;
  }

  const uploadCtrl = bindUploadControls({
    $,
    state,
    engine,
    builtinSources,
    ensureLenticularPresets,
    onSmartSourceReady(img) {
      applySmartPaletteVariant(img, 0);
      state.smartPaletteVariant = 1;
    },
    onLentHtmlOverlayImported() {
      if (state.meta.frameStyle !== 'none') {
        state.meta.frameStyle = 'none';
        const frameSel = $('sel-frame');
        if (frameSel) {
          frameSel.value = 'none';
          customSelects.refreshSelect(frameSel);
        }
        syncTcgFieldsVisibility();
        refreshAllCardOverlays();
        return true;
      }
      return false;
    },
    showToast
  });

  $('btn-smart-palette')?.addEventListener('click', async () => {
    if (state.mode === 'lenticular' && !state.sources.imageA) {
      await ensureLenticularPresets();
    }
    const sourceImg =
      state.mode === 'lenticular'
        ? state.sources.imageA || builtinSources.imageA
        : state.sources.background || builtinSources.background;
    const res = applySmartPaletteVariant(sourceImg, state.smartPaletteVariant);
    state.smartPaletteVariant += 1;
    showToast(`智能配色 · 方案 ${res.recipeIndex + 1}/5「${res.recipeName}」`);
  });

  function applyCanvasLayout() {
    state.subjectPrecomposed = false;
    state.layout = getCardLayout(state.orientation, state.aspect);
    engine.setCardDimensions(state.layout);
    uploadCtrl.rebuildAllLayerCanvases();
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

  const TCG_FIELD_BINDINGS = [
    ['inp-tcg-poke-stage', 'poke', 'stage'],
    ['inp-tcg-poke-hp', 'poke', 'hp'],
    ['inp-tcg-poke-s1n', 'poke', 'skill1Name'],
    ['inp-tcg-poke-s1c', 'poke', 'skill1Cost'],
    ['inp-tcg-poke-s1v', 'poke', 'skill1Val'],
    ['inp-tcg-poke-s1d', 'poke', 'skill1Desc'],
    ['inp-tcg-poke-s2n', 'poke', 'skill2Name'],
    ['inp-tcg-poke-s2c', 'poke', 'skill2Cost'],
    ['inp-tcg-poke-s2v', 'poke', 'skill2Val'],
    ['inp-tcg-poke-s2d', 'poke', 'skill2Desc'],
    ['inp-tcg-poke-footer', 'poke', 'footer'],
    ['inp-tcg-ygo-attr', 'yugioh', 'attr'],
    ['inp-tcg-ygo-stars', 'yugioh', 'stars'],
    ['inp-tcg-ygo-type', 'yugioh', 'typeLine'],
    ['inp-tcg-ygo-effect', 'yugioh', 'effectText'],
    ['inp-tcg-ygo-atk', 'yugioh', 'atk'],
    ['inp-tcg-ygo-def', 'yugioh', 'def'],
    ['inp-tcg-mtg-cost', 'mtg', 'cost'],
    ['inp-tcg-mtg-pt', 'mtg', 'pt'],
    ['inp-tcg-mtg-type', 'mtg', 'typeLine'],
    ['inp-tcg-mtg-rules', 'mtg', 'rulesText'],
    ['inp-tcg-dos-tag', 'dossier', 'tag'],
    ['inp-tcg-dos-bio', 'dossier', 'bio'],
    ['inp-tcg-dos-l1', 'dossier', 'stat1Label'],
    ['inp-tcg-dos-v1', 'dossier', 'stat1Val'],
    ['inp-tcg-dos-l2', 'dossier', 'stat2Label'],
    ['inp-tcg-dos-v2', 'dossier', 'stat2Val'],
    ['inp-tcg-dos-l3', 'dossier', 'stat3Label'],
    ['inp-tcg-dos-v3', 'dossier', 'stat3Val']
  ];

  function syncTcgFieldsVisibility() {
    const fs = state.meta.frameStyle || 'classic';
    const isTcg = isTcgFrameStyle(fs);
    $('tcg-style-controls')?.classList.toggle('hidden', !isTcg);
    $('tcg-fields-poke')?.classList.toggle('hidden', fs !== 'tcg-poke');
    $('tcg-fields-yugioh')?.classList.toggle('hidden', fs !== 'tcg-yugioh');
    $('tcg-fields-mtg')?.classList.toggle('hidden', fs !== 'tcg-mtg');
    $('tcg-fields-dossier')?.classList.toggle('hidden', fs !== 'tcg-dossier');
    $('btn-reset-tcg-fields')?.classList.toggle('hidden', !isTcg);
  }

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
    if ($('sel-back-pattern-scope')) $('sel-back-pattern-scope').value = state.meta.backPatternScope || 'frame';
    $('inp-back-note').value = state.meta.backNote;
    state.meta.tcgData = mergeTcgData(state.meta.tcgData);
    for (const [id, group, field] of TCG_FIELD_BINDINGS) {
      const el = $(id);
      if (el) el.value = state.meta.tcgData[group][field] ?? '';
    }
    const bgAlpha = state.meta.tcgBgAlpha != null ? Number(state.meta.tcgBgAlpha) : 0.72;
    if ($('sl-tcg-bg-alpha')) $('sl-tcg-bg-alpha').value = String(bgAlpha);
    if ($('val-tcg-bg-alpha')) $('val-tcg-bg-alpha').textContent = `${Math.round(bgAlpha * 100)}%`;
    const fontScale = state.meta.tcgFontScale != null ? Number(state.meta.tcgFontScale) : 1.0;
    if ($('sl-tcg-font-scale')) $('sl-tcg-font-scale').value = String(fontScale);
    if ($('val-tcg-font-scale')) $('val-tcg-font-scale').textContent = `${Math.round(fontScale * 100)}%`;
    syncTcgFieldsVisibility();
  }

  const fontPicker = initFontPickers({ $, state, customSelects, refreshAllCardOverlays, showToast });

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

  for (const [id, group, field] of TCG_FIELD_BINDINGS) {
    $(id)?.addEventListener('input', (e) => {
      state.meta.tcgData = mergeTcgData(state.meta.tcgData);
      state.meta.tcgData[group][field] = e.target.value;
      refreshAllCardOverlays();
    });
  }

  $('sl-tcg-bg-alpha')?.addEventListener('input', (e) => {
    const v = Number(e.target.value);
    state.meta.tcgBgAlpha = v;
    if ($('val-tcg-bg-alpha')) $('val-tcg-bg-alpha').textContent = `${Math.round(v * 100)}%`;
    refreshAllCardOverlays();
  });

  $('sl-tcg-font-scale')?.addEventListener('input', (e) => {
    const v = Number(e.target.value);
    state.meta.tcgFontScale = v;
    if ($('val-tcg-font-scale')) $('val-tcg-font-scale').textContent = `${Math.round(v * 100)}%`;
    refreshAllCardOverlays();
  });

  $('btn-reset-tcg-fields')?.addEventListener('click', () => {
    const map = { 'tcg-poke': 'poke', 'tcg-yugioh': 'yugioh', 'tcg-mtg': 'mtg', 'tcg-dossier': 'dossier' };
    const group = map[state.meta.frameStyle];
    if (!group) return;
    state.meta.tcgData = mergeTcgData(state.meta.tcgData);
    state.meta.tcgData[group] = createDefaultTcgData()[group];
    syncMetaInputs();
    refreshAllCardOverlays();
    showToast('已恢复当前模板默认文案');
  });

  for (const [id, key] of [['sel-badge-style', 'badgeStyle'], ['sel-frame', 'frameStyle']]) {
    $(id).addEventListener('change', (e) => {
      state.meta[key] = e.target.value;
      if (key === 'frameStyle') syncTcgFieldsVisibility();
      refreshAllCardOverlays();
    });
  }
  syncMetaInputs();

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
      state.customEmblemDataUrl = encodeImageAsPngDataUrl(state.customEmblemImg);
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

  $('sel-back-pattern-scope')?.addEventListener('change', (e) => {
    state.meta.backPatternScope = e.target.value === 'full' ? 'full' : 'frame';
    engine.setBackOuterBorder(getBackFrameMaskMode(state.meta.backFrameStyle, state.meta.backPatternScope));
  });

  $('sel-back-frame').addEventListener('change', (e) => {
    state.meta.backFrameStyle = e.target.value;
    engine.setBackOuterBorder(getBackFrameMaskMode(state.meta.backFrameStyle, state.meta.backPatternScope));
    refreshAllCardOverlays();
  });

  // ==================== OPTICS, EDGE & GRADING CONTROLS ====================
  function setEdgeModeUI(modeIdx) {
    state.meta.edgeMode = modeIdx;
    engine.setEdgeMode(modeIdx);
    $('sel-edge-mode').value = String(modeIdx);
    const hideAllColors = modeIdx === 2;
    const showColor2 = modeIdx === 1 || modeIdx === 4;
    $('edge-colors-row')?.classList.toggle('hidden', hideAllColors);
    $('edge-colors-row')?.classList.toggle('single-col', !showColor2);
    $('edge-color1-row')?.classList.toggle('hidden', hideAllColors);
    $('edge-color1-trigger-bar')?.classList.toggle('wide', !showColor2);
    $('edge-color2-row')?.classList.toggle('hidden', !showColor2);
  }

  $('sel-edge-mode').addEventListener('change', (e) => {
    colorUI.closeColorPalette();
    setEdgeModeUI(Number(e.target.value));
    markActivePresetCustom();
  });
  $('sel-breakout').addEventListener('change', (e) => {
    engine.setHoloParam('uBreakout', Number(e.target.value));
    markHoloPresetCustom();
  });
  $('sel-texture-mode').addEventListener('change', (e) => {
    engine.setTextureMode(Number(e.target.value));
    markActivePresetCustom();
  });
  $('sel-holo-pattern').addEventListener('change', (e) => {
    engine.setHoloParam('uHoloPattern', Number(e.target.value));
    markActivePresetCustom();
  });
  $('sel-dual-layer').addEventListener('change', (e) => {
    engine.setHoloParam('uDualLayer', Number(e.target.value));
    markActivePresetCustom();
  });
  $('sel-holo-palette').addEventListener('change', (e) => {
    const v = Number(e.target.value);
    engine.setHoloParam('uPaletteMode', v);
    colorUI.syncCustomPaletteEditorVisibility(v);
    markActivePresetCustom();
  });
  $('sel-glare-style').addEventListener('change', (e) => {
    engine.setHoloParam('uGlareStyle', Number(e.target.value));
    markActivePresetCustom();
  });
  $('sl-thickness').addEventListener('input', (e) => {
    const scale = Number(e.target.value);
    $('val-thickness').textContent = `${(scale * 0.4).toFixed(1)} mm`;
    engine.setCardThickness(scale);
  });

  const holoSliders = [
    ['sl-pattern-alpha', 'val-pattern-alpha', 'uPatternAlpha', (v) => `${Math.round(v * 100)}%`],
    ['sl-palette-alpha', 'val-palette-alpha', 'uPaletteAlpha', (v) => `${Math.round(v * 100)}%`],
    ['sl-line-glow', 'val-line-glow', 'uLineGlow', (v) => `${Math.round(v * 100)}%`],
    ['sl-tex-alpha', 'val-tex-alpha', 'uTexAlpha', (v) => `${Math.round(v * 100)}%`],
    ['sl-glare', 'val-glare', 'uGlare', (v) => `${Math.round(v * 100)}%`],
    ['sl-edge-sweep', 'val-edge-sweep', 'uEdgeSweep', (v) => `${Math.round(v * 100)}%`],
    ['sl-depth', 'val-depth', 'uDepth', (v) => Number(v).toFixed(2)],
    ['sl-bg-depth', 'val-bg-depth', 'uBgDepth', (v) => Number(v).toFixed(2)],
    ['sl-atmo-depth', 'val-atmo-depth', 'uAtmoDepth', (v) => Number(v).toFixed(2)],
    ['sl-float-depth', 'val-float-depth', 'uFloatDepth', (v) => Number(v).toFixed(2)],
    ['sl-fore-depth', 'val-fore-depth', 'uForeDepth', (v) => Number(v).toFixed(2)]
  ];

  function setSharedSliderUI(key, val) {
    const entry = holoSliders.find(([, , k]) => k === key);
    if (!entry || val == null) return;
    const [slId, valId, , fmt] = entry;
    const num = Number(val);
    if ($(slId)) $(slId).value = String(num);
    if ($(valId)) $(valId).textContent = fmt(num);
    engine.setHoloParam(key, num);
  }

  for (const [slId, valId, key, fmt] of holoSliders) {
    $(slId).addEventListener('input', (e) => {
      const v = Number(e.target.value);
      $(valId).textContent = fmt(v);
      engine.setHoloParam(key, v);
      markActivePresetCustom();
    });
  }

  const lentSliders = [
    ['sl-lent-flip', 'val-lent-flip', 'uFlip', (v) => `${Math.round(v)}°`],
    ['sl-lent-soft', 'val-lent-soft', 'uSoft', (v) => Number(v).toFixed(2)],
    ['sl-lent-pitch', 'val-lent-pitch', 'uPitch', (v) => `${Math.round(v)}`],
    ['sl-lent-glow', 'val-lent-glow', 'uGlow', (v) => `${Math.round(v * 100)}%`]
  ];

  function setLentSliderUI(key, val) {
    const entry = lentSliders.find(([, , k]) => k === key);
    if (!entry || val == null) return;
    const [slId, valId, , fmt] = entry;
    const num = Number(val);
    if ($(slId)) $(slId).value = String(num);
    if ($(valId)) $(valId).textContent = fmt(num);
    engine.setLentParam(key, num);
  }

  for (const [slId, valId, key, fmt] of lentSliders) {
    $(slId).addEventListener('input', (e) => {
      const v = Number(e.target.value);
      $(valId).textContent = fmt(v);
      engine.setLentParam(key, v);
      markLentPresetCustom();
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
      setSharedSliderUI('uPatternAlpha', p.uPatternAlpha ?? p.uFoil ?? 0.68);
      setSharedSliderUI('uPaletteAlpha', p.uPaletteAlpha ?? ((p.uFoil ?? 0.68) > 0.005 ? 0.85 : 0.0));
      setSharedSliderUI('uLineGlow', p.uLineGlow ?? 0.0);
      setSharedSliderUI('uTexAlpha', p.uTexAlpha ?? p.uGloss ?? 0.60);
      setSharedSliderUI('uGlare', p.uGlare ?? 0.42);
      setSharedSliderUI('uEdgeSweep', p.uEdgeSweep ?? 0.50);
      setSharedSliderUI('uDepth', p.uDepth ?? 0.42);
      setSharedSliderUI('uBgDepth', p.uBgDepth ?? -0.26);
      $('sel-holo-pattern').value = String(p.pattern ?? 0);
      engine.setHoloParam('uHoloPattern', p.pattern ?? 0);
      const dualVal = p.dualLayer ?? 0;
      $('sel-dual-layer').value = String(dualVal);
      engine.setHoloParam('uDualLayer', dualVal);
      $('sel-holo-palette').value = String(p.palette ?? 0);
      engine.setHoloParam('uPaletteMode', p.palette ?? 0);
      colorUI.syncCustomPaletteEditorVisibility(p.palette ?? 0);
      $('sel-glare-style').value = String(p.glareStyle ?? 1);
      engine.setHoloParam('uGlareStyle', p.glareStyle ?? 1);
      $('sel-texture-mode').value = String(p.tex ?? 0);
      engine.setTextureMode(p.tex ?? 0);
      setEdgeModeUI(p.edgeMode ?? 0);
      colorUI.applyEdgeColor1(p.edge1 || '#C9A65D', true);
      colorUI.applyEdgeColor2(p.edge2 || '#8C5B18', true);
      if (p.backPattern != null) {
        state.meta.backPattern = Number(p.backPattern);
        $('sel-back-pattern').value = String(state.meta.backPattern);
        engine.setBackPattern(state.meta.backPattern);
      }
      if (showFeedback) {
        showToast(`已应用预设：${$('sel-holo-preset').selectedOptions[0]?.textContent || presetKey}`);
      }
    } finally {
      isApplyingPreset = false;
    }
  }
  $('sel-holo-preset').addEventListener('change', (e) => applyHoloPreset(e.target.value, true));

  function applyLentPreset(presetKey, showFeedback = true) {
    const p = LENT_PRESETS[presetKey];
    if (!p) return;
    colorUI.closeColorPalette();
    isApplyingPreset = true;
    try {
      $('sel-lent-preset').value = presetKey;
      setLentSliderUI('uFlip', p.uFlip ?? 24);
      setLentSliderUI('uSoft', p.uSoft ?? 0.24);
      setLentSliderUI('uPitch', p.uPitch ?? 72);
      setLentSliderUI('uGlow', p.uGlow ?? 0.0);

      const pat = p.pattern ?? 0;
      $('sel-holo-pattern').value = String(pat);
      engine.setHoloParam('uHoloPattern', pat);

      const pal = p.palette ?? 0;
      $('sel-holo-palette').value = String(pal);
      engine.setHoloParam('uPaletteMode', pal);
      colorUI.syncCustomPaletteEditorVisibility(pal);

      const dual = p.dualLayer ?? 0;
      $('sel-dual-layer').value = String(dual);
      engine.setHoloParam('uDualLayer', dual);

      setSharedSliderUI('uPatternAlpha', p.uPatternAlpha ?? p.uFoil ?? 0.45);
      setSharedSliderUI('uPaletteAlpha', p.uPaletteAlpha ?? ((p.uFoil ?? 0.45) > 0.005 ? 0.85 : 0.0));

      const tex = p.tex ?? 0;
      $('sel-texture-mode').value = String(tex);
      engine.setTextureMode(tex);

      const gs = p.glareStyle ?? 1;
      $('sel-glare-style').value = String(gs);
      engine.setHoloParam('uGlareStyle', gs);

      setSharedSliderUI('uTexAlpha', p.uTexAlpha ?? p.uGloss ?? 0.55);
      setSharedSliderUI('uGlare', p.uGlare ?? 0.40);
      setSharedSliderUI('uEdgeSweep', p.uEdgeSweep ?? 0.45);
      if (p.backPattern != null) {
        state.meta.backPattern = Number(p.backPattern);
        $('sel-back-pattern').value = String(state.meta.backPattern);
        engine.setBackPattern(state.meta.backPattern);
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

  // ==================== MODE & TAB SWITCHING ====================
  let renderMetaPromptRef = () => {};

  function switchMode(mode, { skipDefaultTitleSwap = false } = {}) {
    if (engine._recordAnim) {
      showToast('正在录制展示视频，请稍候...');
      return;
    }
    colorUI.closeColorPalette();
    customSelects.closeMenu();
    state.mode = mode === 'lenticular' ? 'lenticular' : 'holographic';
    engine.setMode(state.mode);
    const isLent = state.mode === 'lenticular';
    if (isLent) ensureLenticularPresets();

    $('holo-assets-group')?.classList.toggle('hidden', isLent);
    $('lent-assets-group')?.classList.toggle('hidden', !isLent);
    $('holo-subject-tune-group')?.classList.toggle('hidden', isLent);
    $('holo-preset-section')?.classList.toggle('hidden', isLent);
    $('lent-optics-section')?.classList.toggle('hidden', !isLent);
    $('holo-depth-section')?.classList.toggle('hidden', isLent);
    $('line-glow-row')?.classList.toggle('hidden', isLent);
    $('bg-brightness-row')?.classList.toggle('hidden', isLent);
    const lblBri = $('lbl-brightness');
    if (lblBri) lblBri.textContent = isLent ? '画面亮度' : '主体亮度';

    renderMetaPromptRef();

    document.querySelectorAll('.mode-tab').forEach((btn) => {
      const active = btn.dataset.mode === state.mode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    if (!skipDefaultTitleSwap) {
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
  }

  document.querySelectorAll('.mode-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchMode(btn.dataset.mode));
  });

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

  $('sel-layout-side')?.addEventListener('change', (e) => {
    colorUI.closeColorPalette();
    customSelects.closeMenu();
    const side = e.target.value === 'back' ? 'back' : 'front';
    $('layout-front-pane')?.classList.toggle('active', side === 'front');
    $('layout-back-pane')?.classList.toggle('active', side === 'back');

    // Gently face the chosen side only if currently viewing the opposite face
    if (!engine._recordAnim) {
      const normYaw = ((((engine.rotationY % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const facingBack = Math.abs(normYaw) > Math.PI / 2;
      if (side === 'back' && !facingBack) {
        engine.setAngleDegrees(180);
      } else if (side === 'front' && facingBack) {
        engine.setAngleDegrees(state.mode === 'lenticular' ? 0 : -10);
      }
    }
  });

  // ==================== STANDALONE HTML ROUND-TRIP IMPORT ====================
  async function applyImportedCard(imported, filename = '') {
    if (!imported || engine._recordAnim) return;
    colorUI.closeColorPalette();
    customSelects.closeMenu();

    state.orientation = imported.orientation === 'horizontal' ? 'horizontal' : 'vertical';
    state.aspect = ['1:1', '2:3', '5:7', '3:4', '9:16'].includes(imported.aspect) ? imported.aspect : '5:7';
    $('sel-orientation').value = state.orientation;
    $('sel-aspect').value = state.aspect;
    state.layout = getCardLayout(state.orientation, state.aspect);
    engine.setCardDimensions(state.layout);

    if (imported.theme === 'light' || imported.theme === 'dark') {
      document.body.dataset.theme = imported.theme;
      engine.setTheme(imported.theme);
      const tLabel = $('theme-toggle')?.querySelector('.btn-label');
      if (tLabel) tLabel.textContent = imported.theme === 'dark' ? '浅色背景' : '深色背景';
    }

    if (imported.thicknessScale != null) {
      const scale = Math.max(0.5, Math.min(6.0, Number(imported.thicknessScale) || 2.5));
      $('sl-thickness').value = String(scale);
      $('val-thickness').textContent = `${(scale * 0.4).toFixed(1)} mm`;
      engine.setCardThickness(scale);
    }

    const m = imported.meta || {};
    const h = imported.holoParams || {};
    const l = imported.lentParams || {};
    const imgs = imported.images || {};

    let emblemImg = imgs.customEmblem || null;
    if (!emblemImg && imported.customEmblemDataUrl) {
      emblemImg = await decodeDataUrlImage(imported.customEmblemDataUrl);
    }
    state.customEmblemImg = emblemImg ? capSourceImageResolution(emblemImg) : null;
    state.customEmblemDataUrl =
      imported.customEmblemDataUrl || (state.customEmblemImg ? encodeImageAsPngDataUrl(state.customEmblemImg) : null);
    if ($('btn-upload-back-emblem')) {
      $('btn-upload-back-emblem').textContent = state.customEmblemImg ? '更换徽章图片' : '上传徽章图片';
    }

    for (const k of [
      'title', 'subtitle', 'rarity', 'badgeStyle', 'edition', 'frameStyle',
      'backHeader', 'backEmblem', 'backFrameStyle', 'backPatternScope', 'backNote',
      'frontFont', 'frontFontStyle', 'backFont', 'backFontStyle'
    ]) {
      if (m[k] != null) state.meta[k] = String(m[k]);
    }
    state.meta.tcgData = mergeTcgData(m.tcgData);
    state.meta.tcgBgAlpha = m.tcgBgAlpha != null ? Number(m.tcgBgAlpha) : 0.72;
    state.meta.tcgFontScale = m.tcgFontScale != null ? Number(m.tcgFontScale) : 1.0;
    if (state.meta.backPatternScope !== 'full') state.meta.backPatternScope = 'frame';
    if (m.frontWeight != null) state.meta.frontWeight = Number(m.frontWeight) || 500;
    if (m.backWeight != null) state.meta.backWeight = Number(m.backWeight) || 500;
    if (m.backPattern != null || h.uBackPattern != null) {
      state.meta.backPattern = Number(h.uBackPattern ?? m.backPattern) || 0;
    }

    fontPicker.ensureFontOption(state.meta.frontFont);
    fontPicker.ensureFontOption(state.meta.backFont);
    fontPicker.syncSelections();
    syncMetaInputs();

    $('back-emblem-upload-row')?.classList.toggle('hidden', state.meta.backEmblem !== 'custom');
    engine.setBackPattern(state.meta.backPattern);
    engine.setBackOuterBorder(getBackFrameMaskMode(state.meta.backFrameStyle, state.meta.backPatternScope));

    isApplyingPreset = true;
    try {
      if (Array.isArray(h.customPaletteStops) && h.customPaletteStops.length >= 2) {
        colorUI.setCustomPaletteStops(h.customPaletteStops);
      }

      const edgeMode = Number(h.uEdgeMode ?? m.edgeMode ?? 0);
      setEdgeModeUI(edgeMode);

      colorUI.applyBatchColors(
        {
          accentColor: m.accentColor,
          backAccentColor: m.backAccentColor,
          backColor: m.backColor,
          edgeColor1: h.uEdgeColor1 || m.edgeColor1,
          edgeColor2: h.uEdgeColor2 || m.edgeColor2,
          titleColor: m.titleColor,
          subtitleColor: m.subtitleColor,
          rarityColor: m.rarityColor,
          editionColor: m.editionColor,
          backHeaderColor: m.backHeaderColor,
          backNoteColor: m.backNoteColor,
          tcgBgColor: m.tcgBgColor || '#0D121F',
          tcgAttrColor: m.tcgAttrColor || '#D83F31'
        },
        true
      );

      const breakout = Number(h.uBreakout ?? 1);
      $('sel-breakout').value = String(breakout);
      engine.setHoloParam('uBreakout', breakout);

      const pat = Number(h.uHoloPattern ?? 0);
      $('sel-holo-pattern').value = String(pat);
      engine.setHoloParam('uHoloPattern', pat);

      const pal = Number(h.uPaletteMode ?? 0);
      $('sel-holo-palette').value = String(pal);
      engine.setHoloParam('uPaletteMode', pal);
      colorUI.syncCustomPaletteEditorVisibility(pal);

      const dual = Number(h.uDualLayer ?? 0);
      $('sel-dual-layer').value = String(dual);
      engine.setHoloParam('uDualLayer', dual);

      const tex = Number(h.uTextureMode ?? 0);
      $('sel-texture-mode').value = String(tex);
      engine.setTextureMode(tex);

      const gs = Number(h.uGlareStyle ?? 1);
      $('sel-glare-style').value = String(gs);
      engine.setHoloParam('uGlareStyle', gs);

      setSharedSliderUI('uPatternAlpha', h.uPatternAlpha ?? 0.68);
      setSharedSliderUI('uPaletteAlpha', h.uPaletteAlpha ?? 0.85);
      setSharedSliderUI('uLineGlow', h.uLineGlow ?? 0.0);
      setSharedSliderUI('uTexAlpha', h.uTexAlpha ?? 0.60);
      setSharedSliderUI('uGlare', h.uGlare ?? 0.42);
      setSharedSliderUI('uEdgeSweep', h.uEdgeSweep ?? 0.50);
      setSharedSliderUI('uDepth', h.uDepth ?? 0.42);
      setSharedSliderUI('uBgDepth', h.uBgDepth ?? -0.26);
      setSharedSliderUI('uAtmoDepth', h.uAtmoDepth ?? -0.14);
      setSharedSliderUI('uFloatDepth', h.uFloatDepth ?? 0.10);
      setSharedSliderUI('uForeDepth', h.uForeDepth ?? 0.68);

      const uScale = Number(h.uScale ?? 1.0);
      $('sl-scale').value = String(uScale);
      $('val-scale').textContent = `${Math.round(uScale * 100)}%`;
      engine.setHoloParam('uScale', uScale);

      for (const [slId, valId, key] of gradingSliders) {
        const gv = Number(h[key] ?? 1.0);
        $(slId).value = String(gv);
        $(valId).textContent = `${Math.round(gv * 100)}%`;
        engine.setHoloParam(key, gv);
      }

      setLentSliderUI('uFlip', l.uFlip ?? 24);
      setLentSliderUI('uSoft', l.uSoft ?? 0.24);
      setLentSliderUI('uPitch', l.uPitch ?? 72);
      setLentSliderUI('uGlow', l.uGlow ?? 0.0);

      const holoKey = imported.presetKeys?.holo;
      $('sel-holo-preset').value = holoKey && HOLO_PRESETS[holoKey] ? holoKey : 'custom';
      const lentKey = imported.presetKeys?.lent;
      $('sel-lent-preset').value = lentKey && LENT_PRESETS[lentKey] ? lentKey : 'custom';
    } finally {
      isApplyingPreset = false;
    }

    if (imgs.background) {
      state.sources.background = imgs.background;
      state.metaBgIsDefault = false;
      uploadCtrl.applyNormalizedSlot('background');
      $('meta-background').textContent = `HTML 导入 · ${state.layout.canvasW}×${state.layout.canvasH}`;
    } else {
      uploadCtrl.applyNormalizedSlot('background');
    }
    if (imgs.subject) {
      state.sources.subject = imgs.subject;
      state.subjectPrecomposed = true;
      uploadCtrl.applyNormalizedSlot('subject');
      $('meta-subject').textContent = 'HTML 导入 · 原位图层';
    } else {
      state.subjectPrecomposed = false;
      uploadCtrl.applyNormalizedSlot('subject');
    }
    if (imgs.lineart) {
      state.sources.lineart = imgs.lineart;
      state.hasCustomLineart = true;
      state.lineartAutoFromSubject = false;
      uploadCtrl.applyNormalizedSlot('lineart');
      $('meta-lineart').textContent = 'HTML 导入 · 线稿层';
    } else {
      uploadCtrl.applyNormalizedSlot('lineart');
    }
    let hasAnyImportedExtra = false;
    for (const [slot, label] of [
      ['atmosphere', '氛围层'],
      ['floating', '漂浮层'],
      ['foreground', '前景点缀']
    ]) {
      if (imgs[slot]) {
        hasAnyImportedExtra = true;
        state.sources[slot] = imgs[slot];
        uploadCtrl.applyNormalizedSlot(slot);
        const mEl = $(`meta-${slot}`);
        if (mEl) mEl.textContent = `HTML 导入 · ${label}`;
      } else {
        state.sources[slot] = null;
        uploadCtrl.applyNormalizedSlot(slot);
      }
    }
    if (hasAnyImportedExtra) {
      $('holo-extra-layers-grid')?.classList.remove('hidden');
      $('btn-toggle-extra-layers')?.setAttribute('aria-expanded', 'true');
    }
    if (Array.isArray(h.uMaxShift) && h.uMaxShift.length === 2) {
      engine.setSubjectSafeMargins(Number(h.uMaxShift[0]) || 0.055, Number(h.uMaxShift[1]) || 0.055);
    }
    if (imgs.imageA) {
      state.sources.imageA = imgs.imageA;
      uploadCtrl.applyNormalizedSlot('imageA');
      $('meta-imageA').textContent = 'HTML 导入 · 形态 A';
    } else if (state.sources.imageA) {
      uploadCtrl.applyNormalizedSlot('imageA');
    }
    if (imgs.imageB) {
      state.sources.imageB = imgs.imageB;
      uploadCtrl.applyNormalizedSlot('imageB');
      $('meta-imageB').textContent = 'HTML 导入 · 形态 B';
    } else if (state.sources.imageB) {
      uploadCtrl.applyNormalizedSlot('imageB');
    }

    switchMode(imported.mode === 'lenticular' ? 'lenticular' : 'holographic', { skipDefaultTitleSwap: true });
    refreshAllCardOverlays();
    engine.resetView();
    showToast(`已导入卡片作品：${state.meta.title || filename || 'HTML'}`);
  }

  const { renderMetaPrompt } = bindExportsAndPromptsUI({
    $,
    state,
    engine,
    getCustomPaletteStops: colorUI.getCustomPaletteStops,
    applyImportedCard,
    showToast
  });
  renderMetaPromptRef = renderMetaPrompt;
  renderMetaPrompt();

  bindRandomizerUI({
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
  });

  // ==================== STAGE TOOLBAR & THEME ====================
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

  // Apply lenticular-exclusive defaults first, then holographic standard preset for initial mode
  applyLentPreset('standard', false);
  applyHoloPreset('standard', false);
  engine.setTextScrim(true);

  updateStageLoader(92, '正在预编译全息与光栅着色器...');
  await nextPaint();
  if (typeof engine.warmUpShaders === 'function') {
    await engine.warmUpShaders();
  }

  updateStageLoader(100, '准备就绪');
  await nextPaint();
  dismissStageLoader();

  setTimeout(() => ensureLenticularPresets(), 600);
  if (import.meta.env.DEV) {
    window.__holoStudio = { engine, state, switchMode, applyImportedCard };
  }
}

bootstrap().catch((err) => {
  console.error('[Holofy] Bootstrap failed:', err);
  renderFatalStageError(err);
});
