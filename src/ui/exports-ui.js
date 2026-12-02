/**
 * Export Dropdown (Offline HTML, MP4/WebM Showcase Video, PNG) & Meta-Prompt UI Bindings.
 */
import { exportStandaloneHTML, sanitizeFilename } from '../export/exporters.js';
import { buildMetaPrompt } from '../config/prompts.js';

export function bindExportsAndPromptsUI({ $, state, engine, getCustomPaletteStops, showToast }) {
  const exportMenu = $('export-menu');
  const exportBtn = $('btn-export-toggle');
  let isExportingHtml = false;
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
        meta: state.meta,
        canvases: state.canvases,
        layout: state.layout,
        metallicColor: engine.getMetallicHex(),
        thicknessScale: engine.thicknessScale,
        theme: engine.theme,
        holoParams: {
          uFoil: engine.holoUniforms.uFoil.value,
          uScale: engine.holoUniforms.uScale.value,
          uDepth: engine.holoUniforms.uDepth.value,
          uBgDepth: engine.holoUniforms.uBgDepth.value,
          uSparkle: engine.holoUniforms.uSparkle.value,
          uLineGlow: engine.holoUniforms.uLineGlow.value,
          uGloss: engine.holoUniforms.uGloss.value,
          uGlare: engine.holoUniforms.uGlare.value,
          uGlareStyle: engine.holoUniforms.uGlareStyle.value,
          uEdgeSweep: engine.holoUniforms.uEdgeSweep.value,
          uBreakout: engine.holoUniforms.uBreakout.value,
          uTextureMode: engine.holoUniforms.uTextureMode.value,
          uHoloPattern: engine.holoUniforms.uHoloPattern.value,
          uDualLayer: engine.holoUniforms.uDualLayer.value,
          uPaletteMode: engine.holoUniforms.uPaletteMode.value,
          uMoodDark: engine.holoUniforms.uMoodDark.value,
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
          uFoil: engine.lentUniforms.uFoil.value,
          uParticles: engine.lentUniforms.uParticles.value,
          uGlow: engine.lentUniforms.uGlow.value,
          uGloss: engine.lentUniforms.uGloss.value,
          uTextScrim: engine.lentUniforms.uTextScrim.value,
          uBrightness: engine.lentUniforms.uBrightness.value,
          uContrast: engine.lentUniforms.uContrast.value,
          uSaturation: engine.lentUniforms.uSaturation.value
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
      showToast('正在录制展示视频，请稍候...');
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
