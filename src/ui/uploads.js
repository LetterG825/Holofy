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

export function bindUploadControls({
  $,
  state,
  engine,
  builtinSources,
  ensureLenticularPresets,
  onSmartSourceReady,
  showToast
}) {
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
    const dataUrl = slot === 'subject' ? thumb.toDataURL('image/png') : thumb.toDataURL('image/jpeg', 0.82);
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
    applyNormalizedSlot('imageA');
    applyNormalizedSlot('imageB');
    if (state.metaBgIsDefault) {
      $('meta-background').textContent = `默认示例 · ${state.layout.canvasW}×${state.layout.canvasH}`;
    }
  }

  setThumb('background', state.canvases.background);
  setThumb('subject', state.canvases.subject);
  setThumb('lineart', state.canvases.lineart);
  setThumb('imageA', state.canvases.imageA);
  setThumb('imageB', state.canvases.imageB);

  const slotSeq = { background: 0, subject: 0, lineart: 0, imageA: 0, imageB: 0 };

  async function handleSlotFile(slot, file) {
    if (!file || !file.type.startsWith('image/')) {
      showToast('仅支持 PNG、JPG、WebP 格式图片');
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
      } else if (slot === 'imageA') {
        state.sources.imageA = img;
        applyNormalizedSlot('imageA');
        $('meta-imageA').textContent = `${file.name} · ${info.width}×${info.height}`;
        onSmartSourceReady?.(img);
        showToast('已更新形态 A 并智能适配卡面配色');
      } else if (slot === 'imageB') {
        state.sources.imageB = img;
        applyNormalizedSlot('imageB');
        $('meta-imageB').textContent = `${file.name} · ${info.width}×${info.height}`;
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

  $('btn-reset-holo-demo').addEventListener('click', () => {
    ++slotSeq.background;
    ++slotSeq.subject;
    ++slotSeq.lineart;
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
    if ($('sl-scale')) $('sl-scale').value = '1.00';
    if ($('val-scale')) $('val-scale').textContent = '100%';
    engine.setHoloParam('uScale', 1.0);
    $('meta-background').textContent = `默认示例 · ${state.layout.canvasW}×${state.layout.canvasH}`;
    $('meta-subject').textContent = '默认示例 · 含透明通道';
    $('meta-lineart').textContent = '默认示例 · 白底黑线';
    showToast('已恢复默认示例');
  });

  $('btn-reset-lent-demo').addEventListener('click', async () => {
    const seqA = ++slotSeq.imageA;
    const seqB = ++slotSeq.imageB;
    if (ensureLenticularPresets) await ensureLenticularPresets();
    if (seqA !== slotSeq.imageA || seqB !== slotSeq.imageB) return;
    state.sources.imageA = builtinSources.imageA;
    state.sources.imageB = builtinSources.imageB;
    applyNormalizedSlot('imageA');
    applyNormalizedSlot('imageB');
    $('meta-imageA').textContent = '默认示例';
    $('meta-imageB').textContent = '默认示例';
    showToast('已恢复默认示例');
  });

  return { rebuildAllLayerCanvases, applyNormalizedSlot };
}
