/**
 * Asset Upload Slots, Drag-and-Drop Handlers, Auto-Lineart Extraction & Demo Reset.
 */
import {
  computeSubjectSafeMargins,
  extractLineartCanvas,
  inspectImageAlpha,
  normalizeImageToCardCanvas
} from '../canvas/frame-text.js';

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

export function bindUploadControls({ $, state, engine, holoDemo, lentDemo, lentDemoLineA, lentDemoLineB, showToast }) {
  function setThumb(slot, canvas) {
    const box = $(`thumb-${slot}`);
    if (!box) return;
    box.innerHTML = `<img src="${canvas.toDataURL('image/png')}" alt="${slot}" />`;
  }

  setThumb('background', state.canvases.background);
  setThumb('subject', state.canvases.subject);
  setThumb('lineart', state.canvases.lineart);
  setThumb('imageA', state.canvases.imageA);
  setThumb('imageB', state.canvases.imageB);

  async function handleSlotFile(slot, file) {
    if (!file || !file.type.startsWith('image/')) {
      showToast('仅支持 PNG、JPG、WebP 格式图片');
      return;
    }

    try {
      const img = await loadFileAsImage(file);
      const info = inspectImageAlpha(img);

      if (slot === 'background') {
        const canvas = normalizeImageToCardCanvas(img, 'cover');
        state.canvases.background = canvas;
        engine.updateTexture('background', canvas);
        setThumb('background', canvas);
        $('meta-background').textContent = `${file.name} · ${info.width}×${info.height}`;
        showToast('已更新背景层');
      } else if (slot === 'subject') {
        const canvas = normalizeImageToCardCanvas(img, 'contain');
        state.canvases.subject = canvas;
        engine.updateTexture('subject', canvas);
        setThumb('subject', canvas);
        const margins = computeSubjectSafeMargins(canvas);
        engine.setSubjectSafeMargins(margins.maxShiftX, margins.maxShiftY);
        $('meta-subject').textContent = info.hasAlpha
          ? `${file.name} · 透明通道正常`
          : `${file.name} · 未检测到透明通道`;

        if ($('chk-auto-extract-line').checked) {
          const lineCanvas = extractLineartCanvas(canvas, { invertForLenticular: false, strength: 1.75 });
          state.canvases.lineart = lineCanvas;
          engine.updateTexture('lineart', lineCanvas);
          setThumb('lineart', lineCanvas);
          $('meta-lineart').textContent = '已从主体层自动提取';
        }
        showToast(info.hasAlpha ? '已更新主体层' : '主体层已上传，建议使用透明背景 PNG');
      } else if (slot === 'lineart') {
        const canvas = normalizeImageToCardCanvas(img, 'contain');
        state.canvases.lineart = canvas;
        engine.updateTexture('lineart', canvas);
        setThumb('lineart', canvas);
        $('meta-lineart').textContent = `${file.name} · ${info.width}×${info.height}`;
        showToast('已更新线稿层');
      } else if (slot === 'imageA') {
        const canvas = normalizeImageToCardCanvas(img, 'cover');
        const lineA = extractLineartCanvas(canvas, { invertForLenticular: true, strength: 1.5 });
        state.canvases.imageA = canvas;
        state.canvases.lineA = lineA;
        engine.updateTexture('imageA', canvas);
        engine.updateTexture('lineA', lineA);
        setThumb('imageA', canvas);
        $('meta-imageA').textContent = `${file.name} · ${info.width}×${info.height}`;
        showToast('已更新形态 A');
      } else if (slot === 'imageB') {
        const canvas = normalizeImageToCardCanvas(img, 'cover');
        const lineB = extractLineartCanvas(canvas, { invertForLenticular: true, strength: 1.5 });
        state.canvases.imageB = canvas;
        state.canvases.lineB = lineB;
        engine.updateTexture('imageB', canvas);
        engine.updateTexture('lineB', lineB);
        setThumb('imageB', canvas);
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
    const lineCanvas = extractLineartCanvas(state.canvases.subject, { invertForLenticular: false, strength: 1.75 });
    state.canvases.lineart = lineCanvas;
    engine.updateTexture('lineart', lineCanvas);
    setThumb('lineart', lineCanvas);
    $('meta-lineart').textContent = '已从主体层自动提取';
    showToast('已从主体层提取线稿');
  });

  $('btn-reset-holo-demo').addEventListener('click', () => {
    state.canvases.background = holoDemo.background;
    state.canvases.subject = holoDemo.subject;
    state.canvases.lineart = holoDemo.lineart;
    engine.updateTexture('background', holoDemo.background);
    engine.updateTexture('subject', holoDemo.subject);
    engine.updateTexture('lineart', holoDemo.lineart);
    const m = computeSubjectSafeMargins(holoDemo.subject);
    engine.setSubjectSafeMargins(m.maxShiftX, m.maxShiftY);
    setThumb('background', holoDemo.background);
    setThumb('subject', holoDemo.subject);
    setThumb('lineart', holoDemo.lineart);
    $('meta-background').textContent = '默认示例 · 1024×1536';
    $('meta-subject').textContent = '默认示例 · 含透明通道';
    $('meta-lineart').textContent = '默认示例 · 白底黑线';
    showToast('已恢复默认示例');
  });

  $('btn-reset-lent-demo').addEventListener('click', () => {
    state.canvases.imageA = lentDemo.imageA;
    state.canvases.imageB = lentDemo.imageB;
    state.canvases.lineA = lentDemoLineA;
    state.canvases.lineB = lentDemoLineB;
    engine.updateTexture('imageA', lentDemo.imageA);
    engine.updateTexture('imageB', lentDemo.imageB);
    engine.updateTexture('lineA', lentDemoLineA);
    engine.updateTexture('lineB', lentDemoLineB);
    setThumb('imageA', lentDemo.imageA);
    setThumb('imageB', lentDemo.imageB);
    $('meta-imageA').textContent = '默认示例';
    $('meta-imageB').textContent = '默认示例';
    showToast('已恢复默认示例');
  });
}
