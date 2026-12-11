/**
 * Zero-Execution Standalone HTML Reverse Importer (v1.8 / v1.9 / v2.0+ Compatible).
 * - Extracts inline `const DATA = {...}` via linear balanced-brace scanning (no regex on multi-MB strings, no eval/Function).
 * - Maps legacy optical fields seamlessly to v2 orthogonal shader uniforms.
 * - Decodes embedded lossless PNG DataURLs concurrently into HTMLImageElement instances.
 */

import { mergeTcgData } from '../canvas/tcg-frames.js';

const INVALID_HTML_ERR = '未检测到有效的闪卡工坊 HTML 数据';
const DEFAULT_FONT_STACK =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
const VALID_ORIENTATIONS = new Set(['vertical', 'horizontal']);
const VALID_ASPECTS = new Set(['1:1', '2:3', '5:7', '3:4', '9:16']);

function extractBalancedDataJson(html) {
  if (typeof html !== 'string' || !html) return null;
  const marker = 'const DATA =';
  const len = html.length;
  let searchFrom = 0;

  while (searchFrom < len) {
    const idx = html.indexOf(marker, searchFrom);
    if (idx === -1) return null;

    const prevCh = idx > 0 ? html[idx - 1] : ' ';
    if (/[A-Za-z0-9_$]/.test(prevCh)) {
      searchFrom = idx + marker.length;
      continue;
    }

    let i = idx + marker.length;
    while (i < len && /\s/.test(html[i])) i++;
    if (html[i] !== '{') {
      searchFrom = i + 1;
      continue;
    }

    const start = i;
    let depth = 0;
    let inString = false;
    let escaped = false;

    for (; i < len; i++) {
      const ch = html[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
      } else if (ch === '"') {
        inString = true;
      } else if (ch === '{') {
        depth++;
      } else if (ch === '}') {
        depth--;
        if (depth === 0) {
          return html.slice(start, i + 1);
        }
      }
    }
    return null;
  }
  return null;
}

function inferOrientationAndAspect(data) {
  const w = Number(data?.layout?.canvasW || data?.layout?.cardW) || 1152;
  const h = Number(data?.layout?.canvasH || data?.layout?.cardH) || 1536;

  let orientation = data?.orientation || data?.layout?.orientation;
  if (!VALID_ORIENTATIONS.has(orientation)) {
    orientation = w > h ? 'horizontal' : 'vertical';
  }

  let aspect = data?.aspect || data?.layout?.aspect;
  if (!VALID_ASPECTS.has(aspect)) {
    const ratio = Math.min(w, h) / Math.max(w, h);
    const candidates = [
      ['1:1', 1],
      ['5:7', 5 / 7],
      ['3:4', 3 / 4],
      ['2:3', 2 / 3],
      ['9:16', 9 / 16]
    ];
    let best = '5:7';
    let bestDiff = Infinity;
    for (const [key, val] of candidates) {
      const diff = Math.abs(ratio - val);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = key;
      }
    }
    aspect = best;
  }

  return { orientation, aspect };
}

function decodeDataUrlImage(dataUrl, required = true) {
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    if (required) throw new Error(INVALID_HTML_ERR);
    return Promise.resolve(null);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => (required ? reject(new Error('HTML 内嵌图像图层解码失败')) : resolve(null));
    img.src = dataUrl;
  });
}

export function extractStandaloneCardPayload(htmlString) {
  const jsonStr = extractBalancedDataJson(htmlString);
  if (!jsonStr) throw new Error(INVALID_HTML_ERR);

  let data;
  try {
    data = JSON.parse(jsonStr);
  } catch {
    throw new Error(INVALID_HTML_ERR);
  }

  if (!data || typeof data !== 'object' || !data.assets || typeof data.assets !== 'object') {
    throw new Error(INVALID_HTML_ERR);
  }
  const mode = data.mode === 'lenticular' ? 'lenticular' : data.mode === 'holographic' ? 'holographic' : null;
  if (!mode) throw new Error(INVALID_HTML_ERR);

  if (mode === 'holographic' && (!data.assets.background || !data.assets.subject)) {
    throw new Error(INVALID_HTML_ERR);
  }
  if (mode === 'lenticular' && (!data.assets.imageA || !data.assets.imageB)) {
    throw new Error(INVALID_HTML_ERR);
  }

  const { orientation, aspect } = inferOrientationAndAspect(data);
  const presetKeys = {
    holo: typeof data.presetKeys?.holo === 'string' ? data.presetKeys.holo : 'custom',
    lent: typeof data.presetKeys?.lent === 'string' ? data.presetKeys.lent : 'custom'
  };

  const h = data.holoParams && typeof data.holoParams === 'object' ? data.holoParams : {};
  const l = data.lentParams && typeof data.lentParams === 'object' ? data.lentParams : {};
  const m = data.meta && typeof data.meta === 'object' ? data.meta : {};
  const isLegacyLent = mode === 'lenticular' && !data.schemaVersion;

  const uPatternAlpha = h.uPatternAlpha ?? l.uPatternAlpha ?? h.uFoil ?? l.uFoil ?? 0.68;
  const uPaletteAlpha = h.uPaletteAlpha ?? l.uPaletteAlpha ?? ((h.uFoil ?? l.uFoil ?? 0.68) > 0.005 ? 0.85 : 0.0);
  const uTexAlpha = h.uTexAlpha ?? l.uTexAlpha ?? h.uGloss ?? l.uGloss ?? 0.60;
  const uBgBrightness = (h.uBgBrightness ?? 1.0) * (1.0 - 0.52 * (h.uMoodDark ?? 0.0));
  const uGlow = l.uGlow ?? 0.0;

  const customEmblemDataUrl =
    typeof data.customEmblem === 'string' && data.customEmblem.startsWith('data:image/')
      ? data.customEmblem
      : null;

  const edgeMode = Number(m.edgeMode ?? h.uEdgeMode ?? 0);
  const edgeColor1 = String(m.edgeColor1 || h.uEdgeColor1 || data.metallicColor || '#C9A65D');
  const edgeColor2 = String(m.edgeColor2 || h.uEdgeColor2 || '#8C5B18');
  const backPattern = Number(m.backPattern ?? h.uBackPattern ?? 0);

  const meta = {
    ...m,
    title: String(m.title ?? ''),
    subtitle: String(m.subtitle ?? ''),
    titleColor: m.titleColor || '#FFFFFF',
    subtitleColor: m.subtitleColor || '#F5B971',
    frontFont: m.frontFont || DEFAULT_FONT_STACK,
    frontWeight: Number(m.frontWeight) || 500,
    frontFontStyle: String(m.frontFontStyle ?? ''),
    rarity: String(m.rarity ?? ''),
    badgeStyle: m.badgeStyle || 'plain',
    rarityColor: m.rarityColor || m.accentColor || '#F5B971',
    edition: String(m.edition ?? ''),
    editionColor: m.editionColor || '#FFFFFF',
    frameStyle: m.frameStyle || 'classic',
    accentColor: m.accentColor || '#F5B971',
    backHeader: String(m.backHeader ?? ''),
    backHeaderColor: m.backHeaderColor || m.accentColor || '#F5B971',
    backFont: m.backFont || DEFAULT_FONT_STACK,
    backWeight: Number(m.backWeight) || 500,
    backFontStyle: String(m.backFontStyle ?? ''),
    backEmblem: m.backEmblem === 'custom' && !customEmblemDataUrl ? 'star8' : m.backEmblem || 'star8',
    backFrameStyle: m.backFrameStyle || 'classic',
    backAccentColor: m.backAccentColor || m.accentColor || '#F5B971',
    backColor: m.backColor || '#0C1220',
    backPattern,
    backPatternScope:
      m.backPatternScope === 'full' || m.backPatternScope === 'frame'
        ? m.backPatternScope
        : ['none', 'cyber'].includes(m.backFrameStyle || 'classic')
          ? 'full'
          : 'frame',
    edgeMode,
    edgeColor1,
    edgeColor2,
    backNote: String(m.backNote ?? ''),
    backNoteColor: m.backNoteColor || '#EBF0FA',
    tcgBgColor: m.tcgBgColor || '#0D121F',
    tcgBgAlpha: m.tcgBgAlpha != null ? Number(m.tcgBgAlpha) : 0.72,
    tcgFontScale: m.tcgFontScale != null ? Number(m.tcgFontScale) : 1.0,
    tcgAttrColor: m.tcgAttrColor || '#D83F31',
    tcgData: mergeTcgData(m.tcgData)
  };

  const rawShift =
    Array.isArray(h.uMaxShift) && h.uMaxShift.length >= 2
      ? [Number(h.uMaxShift[0]) || 0.055, Number(h.uMaxShift[1]) || 0.055]
      : [0.055, 0.055];
  const customPaletteStops =
    Array.isArray(h.customPaletteStops) && h.customPaletteStops.length >= 2
      ? h.customPaletteStops.map((s) => ({
          pos: Math.max(0, Math.min(1, Number(s?.pos) || 0)),
          color: String(s?.color || '#FFFFFF')
        }))
      : null;

  const holoParams = {
    uPatternAlpha: Number(uPatternAlpha),
    uPaletteAlpha: Number(uPaletteAlpha),
    uScale: Number(h.uScale ?? 1.0),
    uDepth: Number(h.uDepth ?? 0.42),
    uBgDepth: Number(h.uBgDepth ?? -0.26),
    uHasAtmosphere: Number(h.uHasAtmosphere ?? (data.assets?.atmosphere ? 1.0 : 0.0)),
    uHasFloating: Number(h.uHasFloating ?? (data.assets?.floating ? 1.0 : 0.0)),
    uHasForeground: Number(h.uHasForeground ?? (data.assets?.foreground ? 1.0 : 0.0)),
    uAtmoDepth: Number(h.uAtmoDepth ?? -0.14),
    uFloatDepth: Number(h.uFloatDepth ?? 0.10),
    uForeDepth: Number(h.uForeDepth ?? 0.68),
    uLineGlow: Number(h.uLineGlow ?? 0.0),
    uTexAlpha: Number(uTexAlpha),
    uGlare: Number(h.uGlare ?? 0.42),
    uGlareStyle: Number(h.uGlareStyle ?? 1),
    uEdgeSweep: Number(h.uEdgeSweep ?? 0.50),
    uBreakout: Number(h.uBreakout ?? 1),
    uTextureMode: Number(h.uTextureMode ?? 0),
    uHoloPattern: Number(h.uHoloPattern ?? 0),
    uDualLayer: Number(h.uDualLayer ?? 0),
    uPaletteMode: Number(h.uPaletteMode ?? 0),
    uTextScrim: Number(isLegacyLent ? (l.uTextScrim ?? h.uTextScrim ?? 1.0) : (h.uTextScrim ?? 1.0)),
    uBrightness: Number(isLegacyLent ? (l.uBrightness ?? h.uBrightness ?? 1.0) : (h.uBrightness ?? 1.0)),
    uBgBrightness: Math.max(0, Math.min(2, Number(uBgBrightness))),
    uContrast: Number(isLegacyLent ? (l.uContrast ?? h.uContrast ?? 1.0) : (h.uContrast ?? 1.0)),
    uSaturation: Number(isLegacyLent ? (l.uSaturation ?? h.uSaturation ?? 1.0) : (h.uSaturation ?? 1.0)),
    uMaxShift: rawShift,
    uBackPattern: backPattern,
    uEdgeMode: edgeMode,
    uEdgeColor1: edgeColor1,
    uEdgeColor2: edgeColor2,
    customPaletteStops
  };

  const lentParams = {
    uFlip: Number(l.uFlip ?? 24),
    uSoft: Number(l.uSoft ?? 0.24),
    uPitch: Number(l.uPitch ?? 72),
    uGlow: Number(uGlow)
  };

  return {
    mode,
    orientation,
    aspect,
    presetKeys,
    meta,
    thicknessScale: Number(data.thicknessScale) || 2.5,
    theme: data.theme === 'light' ? 'light' : 'dark',
    holoParams,
    lentParams,
    assets: data.assets,
    customEmblemDataUrl
  };
}

export async function parseAndDecodeStandaloneHTML(fileOrHtmlString) {
  let html = '';
  if (fileOrHtmlString && typeof fileOrHtmlString.text === 'function') {
    html = await fileOrHtmlString.text();
  } else if (typeof fileOrHtmlString === 'string') {
    html = fileOrHtmlString;
  }
  if (!html) throw new Error(INVALID_HTML_ERR);

  const parsed = extractStandaloneCardPayload(html);
  const { assets, customEmblemDataUrl } = parsed;

  let images;
  if (parsed.mode === 'holographic') {
    const [background, subject, lineart, atmosphere, floating, foreground, frame, text, back, customEmblem] =
      await Promise.all([
        decodeDataUrlImage(assets.background, true),
        decodeDataUrlImage(assets.subject, true),
        decodeDataUrlImage(assets.lineart, false),
        decodeDataUrlImage(assets.atmosphere, false),
        decodeDataUrlImage(assets.floating, false),
        decodeDataUrlImage(assets.foreground, false),
        decodeDataUrlImage(assets.frame, false),
        decodeDataUrlImage(assets.text, false),
        decodeDataUrlImage(assets.back, false),
        decodeDataUrlImage(customEmblemDataUrl, false)
      ]);
    images = { background, subject, lineart, atmosphere, floating, foreground, frame, text, back, customEmblem };
  } else {
    const [imageA, imageB, frame, text, back, customEmblem] = await Promise.all([
      decodeDataUrlImage(assets.imageA, true),
      decodeDataUrlImage(assets.imageB, true),
      decodeDataUrlImage(assets.frame, false),
      decodeDataUrlImage(assets.text, false),
      decodeDataUrlImage(assets.back, false),
      decodeDataUrlImage(customEmblemDataUrl, false)
    ]);
    images = { imageA, imageB, frame, text, back, customEmblem };
  }

  return {
    mode: parsed.mode,
    orientation: parsed.orientation,
    aspect: parsed.aspect,
    presetKeys: parsed.presetKeys,
    meta: parsed.meta,
    thicknessScale: parsed.thicknessScale,
    theme: parsed.theme,
    holoParams: parsed.holoParams,
    lentParams: parsed.lentParams,
    images,
    customEmblemDataUrl
  };
}

/**
 * Flatten a decoded standalone Holofy HTML card into a single crisp high-resolution front canvas
 * suitable for direct use as Lenticular Form A / Form B.
 * Mirrors holo.js exact layer order (background -> atmosphere -> floating -> [frame if breakout] ->
 * subject with uScale -> [frame if window] -> foreground -> bottom scrim -> text) and color grading.
 */
export function compositeStandaloneHtmlFront(decoded, { includeOverlay = true } = {}) {
  const imgs = decoded?.images || {};
  const baseImg = decoded?.mode === 'holographic' ? imgs.background : imgs.imageA;
  if (!baseImg) throw new Error('HTML 成品中未找到可用的正面画面图层');

  const W = baseImg.naturalWidth || baseImg.width || 1096;
  const H = baseImg.naturalHeight || baseImg.height || 1536;
  const h = decoded.holoParams || {};
  const meta = decoded.meta || {};

  const bgBright = Math.max(0, Math.min(2, Number(h.uBgBrightness ?? 1.0)));
  const subBright = Math.max(0, Math.min(2, Number(h.uBrightness ?? 1.0)));
  const contrast = Math.max(0.2, Math.min(2.5, Number(h.uContrast ?? 1.0)));
  const saturation = Math.max(0, Math.min(2.5, Number(h.uSaturation ?? 1.0)));
  const uScale = Math.max(0, Math.min(2.0, Number(h.uScale ?? 1.0)));
  const breakout = Number(h.uBreakout ?? 1.0) > 0.5;
  const textScrim = Number(h.uTextScrim ?? 1.0);
  const frameStyle = meta.frameStyle || 'classic';

  // Step 1: Composite artwork layers onto an intermediate canvas so global contrast/saturation matches shader
  const artCanvas = document.createElement('canvas');
  artCanvas.width = W;
  artCanvas.height = H;
  const actx = artCanvas.getContext('2d');
  actx.imageSmoothingEnabled = true;
  actx.imageSmoothingQuality = 'high';

  const drawWithBrightness = (img, bright, dx = 0, dy = 0, dw = W, dh = H) => {
    if (!img) return;
    actx.save();
    if (Math.abs(bright - 1.0) > 0.005) {
      actx.filter = `brightness(${bright.toFixed(3)})`;
    }
    actx.drawImage(img, dx, dy, dw, dh);
    actx.restore();
  };

  if (decoded.mode === 'holographic') {
    drawWithBrightness(imgs.background, bgBright);
    if (imgs.atmosphere) {
      drawWithBrightness(imgs.atmosphere, bgBright + (subBright - bgBright) * 0.35);
    }
    if (imgs.floating) {
      drawWithBrightness(imgs.floating, bgBright + (subBright - bgBright) * 0.72);
    }
    if (includeOverlay && imgs.frame && breakout) {
      actx.drawImage(imgs.frame, 0, 0, W, H);
    }
    if (imgs.subject && uScale > 0.005) {
      const dw = W * uScale;
      const dh = H * uScale;
      drawWithBrightness(imgs.subject, subBright, (W - dw) / 2, (H - dh) / 2, dw, dh);
    }
    if (includeOverlay && imgs.frame && !breakout) {
      actx.drawImage(imgs.frame, 0, 0, W, H);
    }
    if (imgs.foreground) {
      drawWithBrightness(imgs.foreground, subBright);
    }
  } else {
    drawWithBrightness(imgs.imageA, subBright);
    if (includeOverlay && imgs.frame) {
      actx.drawImage(imgs.frame, 0, 0, W, H);
    }
  }

  // Step 2: Apply global contrast + saturation to art layers, then overlay optional bottom scrim & text crisp on top
  const outCanvas = document.createElement('canvas');
  outCanvas.width = W;
  outCanvas.height = H;
  const ctx = outCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.save();
  if (Math.abs(contrast - 1.0) > 0.005 || Math.abs(saturation - 1.0) > 0.005) {
    ctx.filter = `contrast(${contrast.toFixed(3)}) saturate(${saturation.toFixed(3)})`;
  }
  ctx.drawImage(artCanvas, 0, 0, W, H);
  ctx.restore();

  if (includeOverlay && imgs.text) {
    if (textScrim > 0.05 && !String(frameStyle).startsWith('tcg-') && frameStyle !== 'none') {
      const scrimGrad = ctx.createLinearGradient(0, H * 0.62, 0, H);
      scrimGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      scrimGrad.addColorStop(1, `rgba(0, 0, 0, ${(0.56 * Math.min(1, textScrim)).toFixed(3)})`);
      ctx.fillStyle = scrimGrad;
      ctx.fillRect(0, H * 0.62, W, H * 0.38);
    }
    ctx.drawImage(imgs.text, 0, 0, W, H);
  }

  return outCanvas;
}
