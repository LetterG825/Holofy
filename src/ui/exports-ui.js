/**
 * Export Dropdown (Offline HTML, MP4/WebM Showcase Video, PNG), HTML Reverse Import & Meta-Prompt UI Bindings.
 */
import { exportStandaloneHTML, sanitizeFilename } from '../export/exporters.js';
import { parseAndDecodeStandaloneHTML } from '../export/importer.js';
import { buildMetaPrompt } from '../config/prompts.js';

export function bindExportsAndPromptsUI({ $, state, engine, getCustomPaletteStops, applyImportedCard, showToast }) {
  const exportMenu = $('export-menu');
  const exportBtn = $('btn-export-toggle');
  let isExportingHtml = false;
  let isImportingHtml = false;
  let isRecording = false;

  const setBtnLabel = (btn, text) => {
    const label = btn?.querySelector?.('.btn-label');
    if (label) label.textContent = text;
    else if (btn) btn.textContent = text;
  };

  function closeExportMenu() {
    exportMenu.classList.add('hidden');
    exportBtn.setAttribute('aria-expanded', 'false');
  }

  exportBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isRecording) {
      showToast('正在录制展示视频，请稍候...');
      return;
    }
    const willOpen = exportMenu.classList.contains('hidden');
    exportMenu.classList.toggle('hidden', !willOpen);
    exportBtn.setAttribute('aria-expanded', String(willOpen));
  });

  document.addEventListener('pointerdown', (e) => {
    if (!exportMenu.classList.contains('hidden') && !exportMenu.contains(e.target) && !exportBtn.contains(e.target)) {
      closeExportMenu();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !exportMenu.classList.contains('hidden')) {
      closeExportMenu();
    }
  });

  $('btn-export-html').addEventListener('click', async () => {
    closeExportMenu();
    if (isExportingHtml) return;
    isExportingHtml = true;
    showToast('正在打包离线 HTML 文件...');
    try {
      await exportStandaloneHTML({
        mode: state.mode,
        orientation: state.orientation,
        aspect: state.aspect,
        presetKeys: {
          holo: $('sel-holo-preset')?.value || 'custom',
          lent: $('sel-lent-preset')?.value || 'custom'
        },
        meta: state.meta,
        canvases: state.canvases,
        layout: state.layout,
        metallicColor: engine.getMetallicHex(),
        thicknessScale: engine.thicknessScale,
        theme: engine.theme,
        customEmblem: state.customEmblemDataUrl || null,
        holoParams: {
          uPatternAlpha: engine.holoUniforms.uPatternAlpha.value,
          uPaletteAlpha: engine.holoUniforms.uPaletteAlpha.value,
          uScale: engine.holoUniforms.uScale.value,
          uDepth: engine.holoUniforms.uDepth.value,
          uBgDepth: engine.holoUniforms.uBgDepth.value,
          uHasAtmosphere: engine.holoUniforms.uHasAtmosphere.value,
          uHasFloating: engine.holoUniforms.uHasFloating.value,
          uHasForeground: engine.holoUniforms.uHasForeground.value,
          uAtmoDepth: engine.holoUniforms.uAtmoDepth.value,
          uFloatDepth: engine.holoUniforms.uFloatDepth.value,
          uForeDepth: engine.holoUniforms.uForeDepth.value,
          uLineGlow: engine.holoUniforms.uLineGlow.value,
          uTexAlpha: engine.holoUniforms.uTexAlpha.value,
          uGlare: engine.holoUniforms.uGlare.value,
          uGlareStyle: engine.holoUniforms.uGlareStyle.value,
          uEdgeSweep: engine.holoUniforms.uEdgeSweep.value,
          uBreakout: engine.holoUniforms.uBreakout.value,
          uTextureMode: engine.holoUniforms.uTextureMode.value,
          uHoloPattern: engine.holoUniforms.uHoloPattern.value,
          uDualLayer: engine.holoUniforms.uDualLayer.value,
          uPaletteMode: engine.holoUniforms.uPaletteMode.value,
          uTextScrim: engine.holoUniforms.uTextScrim.value,
          uBrightness: engine.holoUniforms.uBrightness.value,
          uBgBrightness: engine.holoUniforms.uBgBrightness.value,
          uContrast: engine.holoUniforms.uContrast.value,
          uSaturation: engine.holoUniforms.uSaturation.value,
          uMaxShift: [engine.holoUniforms.uMaxShift.value.x, engine.holoUniforms.uMaxShift.value.y],
          uBackPattern: state.meta.backPattern,
          uEdgeMode: state.meta.edgeMode,
          uEdgeColor1: state.meta.edgeColor1,
          uEdgeColor2: state.meta.edgeColor2,
          customPaletteStops: getCustomPaletteStops()
        },
        lentParams: {
          uFlip: engine.lentUniforms.uFlip.value,
          uSoft: engine.lentUniforms.uSoft.value,
          uPitch: engine.lentUniforms.uPitch.value,
          uGlow: engine.lentUniforms.uGlow.value
        }
      });
      showToast('已导出离线交互 HTML');
    } catch (err) {
      console.error(err);
      showToast('HTML 导出失败');
    } finally {
      isExportingHtml = false;
    }
  });

  $('btn-save-png').addEventListener('click', () => {
    closeExportMenu();
    const slug = sanitizeFilename(state.meta.title);
    const res = engine.capturePNG(`${slug}.png`);
    const sideLabel = res.facingBack ? '背面' : '正面';
    showToast(`已导出${sideLabel}透明 PNG（${res.width}×${res.height}）`);
  });

  $('btn-record').addEventListener('click', async () => {
    closeExportMenu();
    if (isRecording) {
      showToast('正在导出动态画面，请稍候...');
      return;
    }
    isRecording = true;
    setBtnLabel(exportBtn, '录制中 (2圈)...');
    exportBtn.classList.add('recording');
    try {
      const slug = sanitizeFilename(state.meta.title);
      const res = await engine.recordShowcaseVideo(slug);
      showToast(`已导出 2 圈展示视频（${res.ext.toUpperCase()}）`);
    } catch (err) {
      showToast(err.message || '视频录制失败');
    } finally {
      isRecording = false;
      exportBtn.classList.remove('recording');
      setBtnLabel(exportBtn, '导出');
    }
  });

  $('btn-export-gif')?.addEventListener('click', async () => {
    closeExportMenu();
    if (isRecording) {
      showToast('正在导出动态画面，请稍候...');
      return;
    }
    isRecording = true;
    setBtnLabel(exportBtn, '生成 GIF 0%');
    exportBtn.classList.add('recording');
    try {
      const slug = sanitizeFilename(state.meta.title);
      const res = await engine.recordShowcaseGIF(slug, (pct) => {
        setBtnLabel(exportBtn, `生成 GIF ${pct}%`);
      });
      const sideLabel = res.facingBack ? '背面' : '正面';
      showToast(`已导出${sideLabel}循环 GIF（${res.width}×${res.height} · ${res.sizeKB} KB）`);
    } catch (err) {
      console.error('[Holofy GIF]', err);
      showToast(err.message || 'GIF 导出失败');
    } finally {
      isRecording = false;
      exportBtn.classList.remove('recording');
      setBtnLabel(exportBtn, '导出');
    }
  });

  // Standalone HTML reverse import (toolbar button + stage drag-and-drop)
  const importBtn = $('btn-import-html');
  const importInput = $('inp-import-html');
  const stageEl = $('stage');
  const isHtmlFile = (f) => Boolean(f && (/\.html?$/i.test(f.name || '') || f.type === 'text/html'));

  async function runHtmlImport(file) {
    if (!file || isImportingHtml) return;
    if (isRecording || engine._recordAnim) {
      showToast('正在录制展示视频，请稍候...');
      return;
    }
    if (!isHtmlFile(file)) {
      showToast('请选择闪卡工坊导出的 .html 文件');
      return;
    }
    isImportingHtml = true;
    closeExportMenu();
    showToast('正在解析并还原闪卡作品...');
    try {
      const imported = await parseAndDecodeStandaloneHTML(file);
      if (typeof applyImportedCard === 'function') {
        await applyImportedCard(imported, file.name);
      }
      renderMetaPrompt();
    } catch (err) {
      console.error('[Holofy Import]', err);
      showToast(err?.message || 'HTML 作品解析失败');
    } finally {
      isImportingHtml = false;
    }
  }

  importBtn?.addEventListener('click', () => {
    closeExportMenu();
    if (isRecording || engine._recordAnim) {
      showToast('正在录制展示视频，请稍候...');
      return;
    }
    if (isImportingHtml || !importInput) return;
    importInput.value = '';
    importInput.click();
  });

  importInput?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) runHtmlImport(file);
  });

  stageEl?.addEventListener('dragover', (e) => {
    const types = e.dataTransfer?.types;
    if (!types || ![...types].includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  });

  stageEl?.addEventListener('drop', (e) => {
    const files = e.dataTransfer?.files;
    if (!files || files.length === 0) return;
    e.preventDefault();
    if (isRecording || engine._recordAnim) {
      showToast('正在录制展示视频，请稍候...');
      return;
    }
    const htmlFile = [...files].find((f) => isHtmlFile(f));
    if (!htmlFile) {
      showToast('画布拖拽仅支持导入闪卡 .html 文件（替换图层请拖至右侧素材栏）');
      return;
    }
    runHtmlImport(htmlFile);
  });

  // Meta-prompt panel (sync steps dynamically with input mode & card mode)
  let hasSubjectImage = true;
  function renderMetaPrompt() {
    const box = $('meta-prompt-box');
    const badge = $('meta-prompt-badge');
    if (!box) return;
    box.textContent = buildMetaPrompt({ mode: state.mode, hasSubjectImage });
    if (badge) badge.textContent = state.mode === 'lenticular' ? '双图光栅卡' : '全息分层卡';
    const step2 = $('meta-step-2');
    const step3 = $('meta-step-3');
    if (step2) {
      step2.textContent = hasSubjectImage
        ? '在任意多模态 AI 对话中附带主体图发送'
        : '在任意 AI 对话中粘贴提示词，补充卡片主题后发送';
    }
    if (step3) {
      step3.textContent =
        state.mode === 'lenticular'
          ? '按 AI 输出的提示词生成形态 A/B 图片，返回「素材」上传'
          : '按 AI 输出的提示词生成配套图层，返回「素材」上传';
    }
  }

  $('sel-meta-source').addEventListener('change', (e) => {
    hasSubjectImage = e.target.value === 'true';
    renderMetaPrompt();
  });

  $('btn-copy-meta-prompt')?.addEventListener('click', async () => {
    const btn = $('btn-copy-meta-prompt');
    const text = $('meta-prompt-box')?.textContent || '';
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    btn.classList.add('copied');
    setBtnLabel(btn, '已复制');
    showToast('已复制元提示词');
    setTimeout(() => {
      btn.classList.remove('copied');
      setBtnLabel(btn, '复制元提示词');
    }, 1800);
  });

  renderMetaPrompt();
  return { renderMetaPrompt };
}
