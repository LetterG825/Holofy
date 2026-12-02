/**
 * Multi-Variant Smart Card Color Palette Extractor (64x64 18-bin saturation-weighted HSV clustering
 * + 5 curated collector-card harmonic recipes with harmonic micro-perturbation).
 */

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function wrapHue(h) {
  return ((h % 360) + 360) % 360;
}

export function hsvToHexSmart(h, s, v) {
  const hh = wrapHue(h);
  const ss = clamp01(s);
  const vv = clamp01(v);
  const c = vv * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = vv - c;
  let r = 0, g = 0, b = 0;
  if (hh < 60) [r, g, b] = [c, x, 0];
  else if (hh < 120) [r, g, b] = [x, c, 0];
  else if (hh < 180) [r, g, b] = [0, c, x];
  else if (hh < 240) [r, g, b] = [0, x, c];
  else if (hh < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (n) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function rgbToHsv01(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d > 1e-5) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  if (h < 0) h += 360;
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

function analyzeImageHueClusters(imgOrCanvas) {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, size, size);
  if (imgOrCanvas) {
    try {
      ctx.drawImage(imgOrCanvas, 0, 0, size, size);
    } catch {
      return { monochrome: true, h1: 42, s1: 0.48, h2: 214, s2: 0.28 };
    }
  }
  const data = ctx.getImageData(0, 0, size, size).data;
  const bins = Array.from({ length: 18 }, () => ({ w: 0, cos: 0, sin: 0, sSum: 0, vSum: 0 }));
  let validCount = 0;
  let chromaWeightTotal = 0;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 96) continue;
    const { h, s, v } = rgbToHsv01(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255);
    if (v < 0.10 || (v > 0.96 && s < 0.12)) continue;
    validCount += 1;
    if (s < 0.09) continue;
    const midBell = 0.42 + 0.58 * Math.sin(Math.PI * clamp01((v - 0.08) / 0.88));
    const w = (0.12 + s * 1.55) * midBell;
    const idx = Math.floor(h / 20) % 18;
    const rad = (h * Math.PI) / 180;
    bins[idx].w += w;
    bins[idx].cos += Math.cos(rad) * w;
    bins[idx].sin += Math.sin(rad) * w;
    bins[idx].sSum += s * w;
    bins[idx].vSum += v * w;
    chromaWeightTotal += w;
  }

  if (validCount < 16 || chromaWeightTotal < validCount * 0.045) {
    return { monochrome: true, h1: 42, s1: 0.46, h2: 215, s2: 0.22 };
  }

  let bestIdx = 0;
  for (let i = 1; i < 18; i++) {
    if (bins[i].w > bins[bestIdx].w) bestIdx = i;
  }
  let secIdx = -1;
  for (let i = 0; i < 18; i++) {
    const dist = Math.min(Math.abs(i - bestIdx), 18 - Math.abs(i - bestIdx));
    if (dist < 2) continue;
    if (secIdx === -1 || bins[i].w > bins[secIdx].w) secIdx = i;
  }

  const b1 = bins[bestIdx];
  const h1 = wrapHue((Math.atan2(b1.sin, b1.cos) * 180) / Math.PI);
  const s1 = clamp01(b1.sSum / Math.max(1e-5, b1.w));

  let h2 = wrapHue(h1 + 145);
  let s2 = clamp01(s1 * 0.88);
  if (secIdx !== -1 && bins[secIdx].w > b1.w * 0.14) {
    const b2 = bins[secIdx];
    h2 = wrapHue((Math.atan2(b2.sin, b2.cos) * 180) / Math.PI);
    s2 = clamp01(b2.sSum / Math.max(1e-5, b2.w));
  }

  return { monochrome: false, h1, s1, h2, s2 };
}

const RECIPE_LABELS = [
  '经典流金同系',
  '撞色霓虹互补',
  '次生宝石呼应',
  '暗夜冷银高反差',
  '温润浅底典藏'
];

function lerpAngle(a, b, t) {
  const diff = ((((b - a) % 360) + 540) % 360) - 180;
  return wrapHue(a + diff * t);
}

export function extractSmartCardPalette(imgOrCanvas, variantIndex = 0) {
  const cluster = analyzeImageHueClusters(imgOrCanvas);
  const idx = Math.max(0, Math.floor(Number(variantIndex) || 0));
  const recipeIdx = idx % 5;
  const cycle = Math.floor(idx / 5);
  // Harmonic golden-angle micro-perturbation on subsequent 5-cycles so every click stays fresh yet harmonious
  const microHue = cycle === 0 ? 0 : (((cycle * 13) % 29) - 14);
  const microSat = cycle === 0 ? 0 : (((cycle * 7) % 11) - 5) * 0.012;

  const h1 = wrapHue(cluster.h1 + microHue);
  const h2 = wrapHue(cluster.h2 + microHue * 0.8);
  const baseSat = cluster.monochrome ? 0.28 : Math.max(0.32, Math.min(0.82, cluster.s1 + microSat));

  let colors;
  if (recipeIdx === 0) {
    // 1. 经典流金同系: warm metallic gold-infused analogous harmony
    const goldBlend = cluster.monochrome ? 43 : lerpAngle(h1, 42, 0.36);
    const accent = hsvToHexSmart(goldBlend, Math.min(0.56, baseSat * 0.78 + 0.16), 0.96);
    colors = {
      accentColor: accent,
      backAccentColor: accent,
      titleColor: hsvToHexSmart(goldBlend, 0.06, 0.99),
      subtitleColor: hsvToHexSmart(goldBlend, Math.min(0.52, baseSat * 0.72 + 0.18), 0.96),
      rarityColor: accent,
      editionColor: hsvToHexSmart(h1, 0.08, 0.97),
      backColor: hsvToHexSmart(h1, cluster.monochrome ? 0.20 : 0.56, 0.14),
      backHeaderColor: accent,
      backNoteColor: hsvToHexSmart(h1, 0.08, 0.95),
      edgeColor1: hsvToHexSmart(goldBlend, 0.48, 0.84),
      edgeColor2: hsvToHexSmart(wrapHue(goldBlend - 12), 0.68, 0.52)
    };
  } else if (recipeIdx === 1) {
    // 2. 撞色霓虹互补: split-complementary / complementary vivid accent against deep dominant back
    const compH = wrapHue(h1 + (cycle % 2 === 0 ? 172 : 192));
    const accent = hsvToHexSmart(compH, cluster.monochrome ? 0.46 : Math.max(0.54, baseSat * 0.88), 0.98);
    colors = {
      accentColor: accent,
      backAccentColor: accent,
      titleColor: '#FFFFFF',
      subtitleColor: hsvToHexSmart(compH, cluster.monochrome ? 0.42 : 0.58, 0.98),
      rarityColor: accent,
      editionColor: hsvToHexSmart(compH, 0.12, 0.98),
      backColor: hsvToHexSmart(h1, cluster.monochrome ? 0.28 : 0.64, 0.13),
      backHeaderColor: accent,
      backNoteColor: hsvToHexSmart(compH, 0.07, 0.96),
      edgeColor1: accent,
      edgeColor2: hsvToHexSmart(h1, 0.72, 0.62)
    };
  } else if (recipeIdx === 2) {
    // 3. 次生宝石呼应: secondary cluster jewel tone resonance
    const jewelH = cluster.monochrome ? 208 : h2;
    const accent = hsvToHexSmart(jewelH, cluster.monochrome ? 0.24 : Math.max(0.44, cluster.s2 * 0.85 + 0.14), 0.95);
    colors = {
      accentColor: accent,
      backAccentColor: accent,
      titleColor: hsvToHexSmart(jewelH, 0.05, 0.99),
      subtitleColor: accent,
      rarityColor: hsvToHexSmart(lerpAngle(jewelH, 45, 0.3), 0.50, 0.97),
      editionColor: hsvToHexSmart(jewelH, 0.09, 0.96),
      backColor: hsvToHexSmart(jewelH, cluster.monochrome ? 0.24 : 0.58, 0.16),
      backHeaderColor: accent,
      backNoteColor: hsvToHexSmart(jewelH, 0.08, 0.95),
      edgeColor1: hsvToHexSmart(jewelH, 0.46, 0.86),
      edgeColor2: hsvToHexSmart(h1, 0.62, 0.48)
    };
  } else if (recipeIdx === 3) {
    // 4. 暗夜冷银高反差: obsidian card back + cool platinum silver metallic accents
    const coolH = cluster.monochrome ? 215 : lerpAngle(h1, 212, 0.45);
    const silver = hsvToHexSmart(coolH, 0.16, 0.93);
    const iceSub = hsvToHexSmart(h1, cluster.monochrome ? 0.14 : 0.34, 0.96);
    colors = {
      accentColor: silver,
      backAccentColor: silver,
      titleColor: '#FFFFFF',
      subtitleColor: iceSub,
      rarityColor: iceSub,
      editionColor: '#F1F5F9',
      backColor: hsvToHexSmart(coolH, 0.32, 0.09),
      backHeaderColor: silver,
      backNoteColor: '#EBF1FA',
      edgeColor1: hsvToHexSmart(coolH, 0.14, 0.88),
      edgeColor2: hsvToHexSmart(coolH, 0.36, 0.32)
    };
  } else {
    // 5. 温润浅底典藏: warm ivory/parchment light card back + deep ink body text
    const warmH = lerpAngle(h1, 38, 0.52);
    const frontAccent = hsvToHexSmart(warmH, 0.44, 0.95);
    const backAntique = hsvToHexSmart(warmH, 0.64, 0.54);
    colors = {
      accentColor: frontAccent,
      backAccentColor: backAntique,
      titleColor: '#FFFDF8',
      subtitleColor: frontAccent,
      rarityColor: frontAccent,
      editionColor: '#FAF5EB',
      backColor: hsvToHexSmart(warmH, 0.11, 0.95),
      backHeaderColor: hsvToHexSmart(h1, cluster.monochrome ? 0.42 : 0.62, 0.46),
      backNoteColor: hsvToHexSmart(h1, 0.28, 0.15),
      edgeColor1: hsvToHexSmart(warmH, 0.40, 0.86),
      edgeColor2: hsvToHexSmart(warmH, 0.58, 0.52)
    };
  }

  return {
    variantIndex: idx,
    recipeIndex: recipeIdx,
    recipeName: RECIPE_LABELS[recipeIdx],
    monochrome: cluster.monochrome,
    colors
  };
}
