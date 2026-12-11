/**
 * Asset Upload Slots, Unified Source-to-Canvas Normalization (1:1 Subject/Lineart Registration),
 * Auto-Lineart Extraction & Demo Reset.
 */
import {
  computeSmartSubjectPlacement,
  computeSubjectSafeMargins,
  extractLineartCanvas,
  inspectImageAlpha,
  normalizeImageToCardCanvas,
  renderImageWithPlacement
} from '../canvas/frame-text.js';
import { compositeStandaloneHtmlFront, parseAndDecodeStandaloneHTML } from '../export/importer.js';

const MAX_SAFE_SOURCE_EDGE = 4096;

export function capSourceImageResolution(img, maxEdge = MAX_SAFE_SOURCE_EDGE) {
  const iw = img.naturalWidth || img.width || 0;
  const ih = img.naturalHeight || img.height || 0;
  if (!iw || !ih || Math.max(iw, ih) <= maxEdge) return img;
  const scale = maxEdge / Math.max(iw, ih);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(iw * scale));
  c.height = Math.max(1, Math.round(ih * scale));
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

export function loadFileAsImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('无法读取该图片文件'));
    };
    img.src = url;
  });
}

export function renderSlotCanvas(slot, sourceImg, layout, subjectPlacement = null) {
  const width = layout.canvasW;
  const height = layout.canvasH;
  if (slot === 'subject') {
    const placement = subjectPlacement || computeSmartSubjectPlacement(sourceImg, width, height);
    return renderImageWithPlacement(sourceImg, width, height, placement, null);
  }
  if (slot === 'lineart') {
    if (subjectPlacement) {
      return renderImageWithPlacement(sourceImg, width, height, subjectPlacement, '#ffffff');
    }
    return normalizeImageToCardCanvas(sourceImg, { width, height, fit: 'contain', align: 'bottom', bgFill: '#ffffff' });
  }
  return normalizeImageToCardCanvas(sourceImg, { width, height, fit: 'cover', align: 'center' });
}

const EXTRA_LAYER_META = {
  atmosphere: {
    label: '氛围层',
    emptyMeta: '未启用 · 中远景过渡媒介',
    hasUniform: 'uHasAtmosphere',
    depthRowId: 'row-atmo-depth'
  },
  floating: {
    label: '漂浮层',
    emptyMeta: '未启用 · 中景框景 / 叙事元素',
    hasUniform: 'uHasFloating',
    depthRowId: 'row-float-depth'
  },
  foreground: {
    label: '前景点缀',
    emptyMeta: '未启用 · 近景镜头 / 虚焦前景',
    hasUniform: 'uHasForeground',
    depthRowId: 'row-fore-depth'
  }
};
const EXTRA_SLOTS = Object.keys(EXTRA_LAYER_META);
const ALPHA_THUMB_SLOTS = new Set(['subject', 'atmosphere', 'floating', 'foreground']);

function createEmptyTransparentCanvas() {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  return c;
}

export function bindUploadControls({
  $,
  state,
  engine,
  builtinSources,
  ensureLenticularPresets,
  onSmartSourceReady,
  onLentHtmlOverlayImported,
  showToast
}) {
  const lentHtmlSources = { imageA: null, imageB: null };
  let includeLentHtmlOverlay = true;
  const isHtmlFile = (f) => Boolean(f && (/\.html?$/i.test(f.name || '') || f.type === 'text/html'));

  function syncLentHtmlOverlayUI() {
    const btn = $('btn-lent-html-overlay');
    if (!btn) return;
    const hasHtml = Boolean(lentHtmlSources.imageA || lentHtmlSources.imageB);
    btn.classList.toggle('hidden', !hasHtml);
    btn.textContent = includeLentHtmlOverlay ? '含原卡版式' : '仅提取画面';
    btn.setAttribute('aria-pressed', String(includeLentHtmlOverlay));
  }
  function syncExtraLayersUI() {
    let activeCount = 0;
    for (const slot of EXTRA_SLOTS) {
      const cfg = EXTRA_LAYER_META[slot];
      const active = Boolean(state.sources[slot]);
      if (active) activeCount++;
      engine.setHoloParam(cfg.hasUniform, active ? 1.0 : 0.0);
      $(cfg.depthRowId)?.classList.toggle('hidden', !active);
      $(`btn-clear-${slot}`)?.classList.toggle('hidden', !active);
      const actEl = $(`act-${slot}`);
      if (actEl) actEl.textContent = active ? '替换' : '上传';
      if (!active) {
        const box = $(`thumb-${slot}`);
        if (box) box.innerHTML = '';
        const metaEl = $(`meta-${slot}`);
        if (metaEl) metaEl.textContent = cfg.emptyMeta;
      }
    }
    const toggleBtn = $('btn-toggle-extra-layers');
    if (toggleBtn) toggleBtn.textContent = `扩展层 ${activeCount}/3`;
  }

  function setThumb(slot, canvas) {
    const box = $(`thumb-${slot}`);
    if (!box || !canvas) return;
    // Downscale to tiny thumbnail canvas instead of full-resolution 1152x1536 PNG encoding
    const maxDim = 128;
    const scale = Math.min(1, maxDim / Math.max(canvas.width || 1, canvas.height || 1));
    const tw = Math.max(1, Math.round((canvas.width || 96) * scale));
    const th = Math.max(1, Math.round((canvas.height || 128) * scale));
    const thumb = document.createElement('canvas');
    thumb.width = tw;
    thumb.height = th;
    thumb.getContext('2d').drawImage(canvas, 0, 0, tw, th);
    const dataUrl = ALPHA_THUMB_SLOTS.has(slot) ? thumb.toDataURL('image/png') : thumb.toDataURL('image/jpeg', 0.82);
    box.innerHTML = `<img src="${dataUrl}" alt="${slot}" />`;
  }

  function applyNormalizedSlot(slot) {
    const layout = state.layout;
    if (slot === 'background') {
      const canvas = renderSlotCanvas('background', state.sources.background, layout);
      state.canvases.background = canvas;
      engine.updateTexture('background', canvas);
      setThumb('background', canvas);
    } else if (slot === 'subject') {
      state.subjectPlacement = state.subjectPrecomposed
        ? { dx: 0, dy: 0, dw: layout.canvasW, dh: layout.canvasH, scale: 1 }
        : computeSmartSubjectPlacement(state.sources.subject, layout.canvasW, layout.canvasH);
      const canvas = renderSlotCanvas('subject', state.sources.subject, layout, state.subjectPlacement);
      state.canvases.subject = canvas;
      engine.updateTexture('subject', canvas);
      setThumb('subject', canvas);
      const margins = computeSubjectSafeMargins(canvas);
      engine.setSubjectSafeMargins(margins.maxShiftX, margins.maxShiftY);
    } else if (slot === 'lineart') {
      let canvas;
      if (state.lineartAutoFromSubject) {
        canvas = extractLineartCanvas(state.canvases.subject, { invertForLenticular: false, strength: 1.75 });
        state.sources.lineart = canvas;
      } else {
        canvas = renderSlotCanvas('lineart', state.sources.lineart, layout, state.subjectPlacement);
      }
      state.canvases.lineart = canvas;
      engine.updateTexture('lineart', canvas);
      setThumb('lineart', canvas);
    } else if (EXTRA_LAYER_META[slot]) {
      const src = state.sources[slot];
      if (!src) {
        const blank = createEmptyTransparentCanvas();
        state.canvases[slot] = blank;
        engine.updateTexture(slot, blank);
        syncExtraLayersUI();
        return;
      }
      const canvas = renderSlotCanvas(slot, src, layout);
      state.canvases[slot] = canvas;
      engine.updateTexture(slot, canvas);
      setThumb(slot, canvas);
      syncExtraLayersUI();
    } else if (slot === 'imageA') {
      if (!state.sources.imageA) return;
      const canvas = renderSlotCanvas('imageA', state.sources.imageA, layout);
      const lineA = extractLineartCanvas(canvas, { invertForLenticular: true, strength: 1.5 });
      state.canvases.imageA = canvas;
      state.canvases.lineA = lineA;
      engine.updateTexture('imageA', canvas);
      engine.updateTexture('lineA', lineA);
      setThumb('imageA', canvas);
    } else if (slot === 'imageB') {
      if (!state.sources.imageB) return;
      const canvas = renderSlotCanvas('imageB', state.sources.imageB, layout);
      const lineB = extractLineartCanvas(canvas, { invertForLenticular: true, strength: 1.5 });
      state.canvases.imageB = canvas;
      state.canvases.lineB = lineB;
      engine.updateTexture('imageB', canvas);
      engine.updateTexture('lineB', lineB);
      setThumb('imageB', canvas);
    }
  }

  function rebuildAllLayerCanvases() {
    applyNormalizedSlot('background');
    applyNormalizedSlot('subject');
    applyNormalizedSlot('lineart');
    for (const slot of EXTRA_SLOTS) applyNormalizedSlot(slot);
    applyNormalizedSlot('imageA');
    applyNormalizedSlot('imageB');
    if (state.metaBgIsDefault) {
      $('meta-background').textContent = `默认示例 · ${state.layout.canvasW}×${state.layout.canvasH}`;
    }
  }

  setThumb('background', state.canvases.background);
  setThumb('subject', state.canvases.subject);
  setThumb('lineart', state.canvases.lineart);
  for (const slot of EXTRA_SLOTS) {
    if (state.sources[slot]) {
      setThumb(slot, state.canvases[slot]);
      const mEl = $(`meta-${slot}`);
      if (mEl) mEl.textContent = '默认示例 · 含透明通道';
    }
  }
  setThumb('imageA', state.canvases.imageA);
  setThumb('imageB', state.canvases.imageB);
  syncExtraLayersUI();

  const slotSeq = {
    background: 0,
    subject: 0,
    lineart: 0,
    atmosphere: 0,
    floating: 0,
    foreground: 0,
    imageA: 0,
    imageB: 0
  };

  async function handleSlotFile(slot, file) {
    const isLentSlot = slot === 'imageA' || slot === 'imageB';
    if (!file) return;

    if (isLentSlot && isHtmlFile(file)) {
      const seq = ++slotSeq[slot];
      try {
        showToast(`正在解析 HTML 成品并合层...`);
        const decoded = await parseAndDecodeStandaloneHTML(file);
        if (seq !== slotSeq[slot]) return;
        const flattened = compositeStandaloneHtmlFront(decoded, { includeOverlay: includeLentHtmlOverlay });
        lentHtmlSources[slot] = { decoded, fileName: file.name };
        state.sources[slot] = flattened;
        applyNormalizedSlot(slot);

        const slotLabel = slot === 'imageA' ? '形态 A' : '形态 B';
        const modeTag = decoded.mode === 'holographic' ? 'HTML 合层' : 'HTML 成品';
        $(`meta-${slot}`).textContent = `${file.name} · ${modeTag} ${flattened.width}×${flattened.height}`;
        if (slot === 'imageA') onSmartSourceReady?.(flattened);

        let switchedClean = false;
        if (includeLentHtmlOverlay && decoded.meta?.frameStyle !== 'none') {
          switchedClean = Boolean(onLentHtmlOverlayImported?.(decoded));
        }
        syncLentHtmlOverlayUI();
        showToast(
          switchedClean
            ? `已导入${slotLabel}（${modeTag}），已自动切换纯画面避免边框重叠`
            : `已导入${slotLabel}（${modeTag}）`
        );
      } catch (err) {
        showToast(err?.message || 'HTML 成品解析失败，请确认由闪卡工坊导出');
      }
      return;
    }

    if (!file.type.startsWith('image/')) {
      showToast(isLentSlot ? '仅支持 PNG / JPG / WebP 图片或 Holofy HTML 成品' : '仅支持 PNG、JPG、WebP 格式图片');
      return;
    }

    const seq = ++slotSeq[slot];
    try {
      const rawImg = await loadFileAsImage(file);
      if (seq !== slotSeq[slot]) return;
      const info = inspectImageAlpha(rawImg);
      const img = capSourceImageResolution(rawImg);

      if (slot === 'background') {
        state.sources.background = img;
        state.metaBgIsDefault = false;
        applyNormalizedSlot('background');
        $('meta-background').textContent = `${file.name} · ${info.width}×${info.height}`;
        onSmartSourceReady?.(img);
        showToast('已更新背景层并智能适配卡面配色');
      } else if (slot === 'subject') {
        state.subjectPrecomposed = false;
        state.sources.subject = img;
        applyNormalizedSlot('subject');
        $('meta-subject').textContent = info.hasAlpha
          ? `${file.name} · 透明通道正常`
          : `${file.name} · 未检测到透明通道`;

        if (!state.hasCustomLineart) {
          state.lineartAutoFromSubject = true;
          applyNormalizedSlot('lineart');
          $('meta-lineart').textContent = '已从主体层自动提取';
        } else {
          applyNormalizedSlot('lineart');
        }
        showToast(info.hasAlpha ? '已更新主体层' : '主体层已上传，建议使用透明背景 PNG');
      } else if (slot === 'lineart') {
        state.sources.lineart = img;
        state.hasCustomLineart = true;
        state.lineartAutoFromSubject = false;
        applyNormalizedSlot('lineart');
        $('meta-lineart').textContent = `${file.name} · ${info.width}×${info.height}`;
        showToast('已更新线稿层');
      } else if (EXTRA_LAYER_META[slot]) {
        const cfg = EXTRA_LAYER_META[slot];
        state.sources[slot] = img;
        applyNormalizedSlot(slot);
        const metaEl = $(`meta-${slot}`);
        if (metaEl) {
          metaEl.textContent = info.hasAlpha
            ? `${file.name} · 透明通道正常`
            : `${file.name} · 建议使用透明 PNG`;
        }
        showToast(info.hasAlpha ? `已启用${cfg.label}` : `${cfg.label}已上传，建议使用透明背景 PNG`);
      } else if (slot === 'imageA') {
        lentHtmlSources.imageA = null;
        state.sources.imageA = img;
        applyNormalizedSlot('imageA');
        $('meta-imageA').textContent = `${file.name} · ${info.width}×${info.height}`;
        syncLentHtmlOverlayUI();
        onSmartSourceReady?.(img);
        showToast('已更新形态 A 并智能适配卡面配色');
      } else if (slot === 'imageB') {
        lentHtmlSources.imageB = null;
        state.sources.imageB = img;
        applyNormalizedSlot('imageB');
        $('meta-imageB').textContent = `${file.name} · ${info.width}×${info.height}`;
        syncLentHtmlOverlayUI();
        showToast('已更新形态 B');
      }
    } catch (err) {
      showToast(err.message || '图片加载失败');
    }
  }

  document.querySelectorAll('.upload-card').forEach((card) => {
    const slot = card.dataset.slot;
    const input = card.querySelector('input[type="file"]');

    card.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      input.click();
    });
    input.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (f) handleSlotFile(slot, f);
      e.target.value = '';
    });
    card.addEventListener('dragover', (e) => {
      e.preventDefault();
      card.classList.add('dragover');
    });
    card.addEventListener('dragleave', () => card.classList.remove('dragover'));
    card.addEventListener('drop', (e) => {
      e.preventDefault();
      card.classList.remove('dragover');
      const f = e.dataTransfer?.files?.[0];
      if (f) handleSlotFile(slot, f);
    });
  });

  $('btn-auto-lineart').addEventListener('click', (e) => {
    e.stopPropagation();
    state.hasCustomLineart = false;
    state.lineartAutoFromSubject = true;
    applyNormalizedSlot('lineart');
    $('meta-lineart').textContent = '已从主体层自动提取';
    showToast('已从主体层提取线稿');
  });

  $('btn-toggle-extra-layers')?.addEventListener('click', () => {
    const grid = $('holo-extra-layers-grid');
    if (!grid) return;
    const willOpen = grid.classList.contains('hidden');
    grid.classList.toggle('hidden', !willOpen);
    $('btn-toggle-extra-layers')?.setAttribute('aria-expanded', String(willOpen));
  });

  for (const slot of EXTRA_SLOTS) {
    $(`btn-clear-${slot}`)?.addEventListener('click', (e) => {
      e.stopPropagation();
      ++slotSeq[slot];
      state.sources[slot] = null;
      applyNormalizedSlot(slot);
      showToast(`已移除${EXTRA_LAYER_META[slot].label}`);
    });
  }

  $('btn-reset-holo-demo').addEventListener('click', () => {
    ++slotSeq.background;
    ++slotSeq.subject;
    ++slotSeq.lineart;
    for (const slot of EXTRA_SLOTS) {
      ++slotSeq[slot];
      state.sources[slot] = builtinSources[slot] || null;
    }
    state.subjectPrecomposed = false;
    state.sources.background = builtinSources.background;
    state.sources.subject = builtinSources.subject;
    state.sources.lineart = builtinSources.lineart;
    state.hasCustomLineart = false;
    state.lineartAutoFromSubject = false;
    state.metaBgIsDefault = true;
    applyNormalizedSlot('background');
    applyNormalizedSlot('subject');
    applyNormalizedSlot('lineart');
    for (const slot of EXTRA_SLOTS) {
      applyNormalizedSlot(slot);
      if (state.sources[slot]) {
        const mEl = $(`meta-${slot}`);
        if (mEl) mEl.textContent = '默认示例 · 含透明通道';
      }
    }
    if ($('sl-scale')) $('sl-scale').value = '1.00';
    if ($('val-scale')) $('val-scale').textContent = '100%';
    engine.setHoloParam('uScale', 1.0);
    $('meta-background').textContent = `默认示例 · ${state.layout.canvasW}×${state.layout.canvasH}`;
    $('meta-subject').textContent = '默认示例 · 含透明通道';
    $('meta-lineart').textContent = '默认示例 · 白底黑线';
    showToast('已恢复默认示例');
  });

  $('btn-lent-html-overlay')?.addEventListener('click', () => {
    includeLentHtmlOverlay = !includeLentHtmlOverlay;
    let hasVisibleSourceOverlay = false;
    for (const slot of ['imageA', 'imageB']) {
      const entry = lentHtmlSources[slot];
      if (!entry) continue;
      if (entry.decoded.meta?.frameStyle !== 'none') hasVisibleSourceOverlay = true;
      state.sources[slot] = compositeStandaloneHtmlFront(entry.decoded, { includeOverlay: includeLentHtmlOverlay });
      applyNormalizedSlot(slot);
    }
    if (includeLentHtmlOverlay && hasVisibleSourceOverlay) {
      onLentHtmlOverlayImported?.();
    }
    syncLentHtmlOverlayUI();
    showToast(
      includeLentHtmlOverlay
        ? '已切换为含原卡版式（保留 HTML 成品原边框与文字）'
        : '已切换为仅提取画面（可在「版式」中统一设置边框与文字）'
    );
  });

  $('btn-reset-lent-demo').addEventListener('click', async () => {
    const seqA = ++slotSeq.imageA;
    const seqB = ++slotSeq.imageB;
    if (ensureLenticularPresets) await ensureLenticularPresets();
    if (seqA !== slotSeq.imageA || seqB !== slotSeq.imageB) return;
    lentHtmlSources.imageA = null;
    lentHtmlSources.imageB = null;
    state.sources.imageA = builtinSources.imageA;
    state.sources.imageB = builtinSources.imageB;
    applyNormalizedSlot('imageA');
    applyNormalizedSlot('imageB');
    $('meta-imageA').textContent = '默认示例 · 支持图片 / HTML';
    $('meta-imageB').textContent = '默认示例 · 支持图片 / HTML';
    syncLentHtmlOverlayUI();
    showToast('已恢复默认示例');
  });

  syncLentHtmlOverlayUI();

  return { rebuildAllLayerCanvases, applyNormalizedSlot, syncExtraLayersUI };
}
