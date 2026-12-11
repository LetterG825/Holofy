/**
 * 100% Offline Cross-Platform System Default Font + True Local Font Face Loader (Chrome/Edge 103+).
 * - Preserves EVERY real installed weight/style of each local font family (e.g. Dream Han Sans W1–W27,
 *   Source Han Sans, HarmonyOS Sans, MiSans, PingFang SC, Microsoft YaHei, variable named instances).
 * - Automatically groups Windows GDI-split family names (e.g. "梦源黑体 CN W1".."W27") back into one
 *   clean family with all real weights sorted in true numeric/thickness order.
 * - Lazily loads the exact OpenType/TrueType face binary via FontData.blob() -> FontFace so every
 *   individual weight (including W1–W27) renders its true glyph outlines on Canvas2D without drift.
 */

export const DEFAULT_FONT_STACK =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';

const WEIGHT_LABELS = {
  100: '极细 Thin',
  200: '超细 ExtraLight',
  300: '细体 Light',
  400: '常规 Regular',
  500: '中等 Medium',
  600: '半粗 SemiBold',
  700: '粗体 Bold',
  800: '特粗 ExtraBold',
  900: '黑体 Black'
};

const STANDARD_STYLE_HINTS = {
  thin: 'Thin · 极细',
  hairline: 'Hairline · 极细',
  extralight: 'ExtraLight · 超细',
  ultralight: 'UltraLight · 超细',
  light: 'Light · 细体',
  semilight: 'SemiLight · 次细',
  demilight: 'DemiLight · 次细',
  book: 'Book · 书体',
  normal: 'Normal · 常规',
  regular: 'Regular · 常规',
  roman: 'Roman · 常规',
  medium: 'Medium · 中等',
  semibold: 'SemiBold · 半粗',
  demibold: 'DemiBold · 半粗',
  bold: 'Bold · 粗体',
  extrabold: 'ExtraBold · 特粗',
  ultrabold: 'UltraBold · 特粗',
  heavy: 'Heavy · 重黑',
  black: 'Black · 黑体',
  extrablack: 'ExtraBlack · 特黑',
  ultrablack: 'UltraBlack · 特黑',
  italic: 'Italic · 斜体',
  oblique: 'Oblique · 斜体',
  bolditalic: 'Bold Italic · 粗斜体'
};

const DEFAULT_BUILTIN_FACES = [100, 200, 300, 400, 500, 600, 700, 800, 900].map((w) => ({
  id: String(w),
  styleKey: '',
  rawStyle: WEIGHT_LABELS[w],
  label: WEIGHT_LABELS[w],
  cssWeight: w,
  isItalic: false,
  sortWeight: w,
  widthRank: 0,
  fontData: null
}));

const BUILTIN_DEFAULT_FONTS = [
  {
    label: '默认字体',
    stack: DEFAULT_FONT_STACK,
    isBuiltin: true,
    faces: DEFAULT_BUILTIN_FACES
  }
];

// Runtime map: `${fontStack}::${styleKey}` -> `"HolofyLF_N", ${fontStack}`
const loadedRenderStackMap = new Map();
// Cache per FontData postscript/id -> Promise<string | null> (alias name)
const loadedAliasPromiseMap = new Map();
let nextLocalFaceAliasId = 1;

/**
 * Resolve the Canvas2D font-family string for a given logical font stack & selected face styleKey.
 * If an exact local FontFace binary has been loaded via FontData.blob(), prepends its alias so
 * Canvas2D renders that exact face (e.g. Dream Han Sans W1..W27) cleanly without CSS weight collision.
 */
export function resolveRenderFontFamily(fontStack, styleKey = '') {
  const base = fontStack || DEFAULT_FONT_STACK;
  if (!styleKey) return base;
  return loadedRenderStackMap.get(`${base}::${styleKey}`) || base;
}

// Trailing weight/style suffix pattern for Windows GDI-split font family names (only merged when >= 2 siblings share base)
const SPLIT_FAMILY_SUFFIX_RE =
  /^(.*?)(?:[\s\-_]+|(?<=[\u4e00-\u9fff]))(W\d{1,2}|(?:100|150|200|250|300|350|400|450|500|550|600|650|700|750|800|850|900|950)|\d{2,3}\s+(?:Hairline|Thin|Ultra\s*Light|Extra\s*Light|Semi\s*Light|Demi\s*Light|Light|Book|Normal|Regular|Roman|Medium|Demi\s*Bold|Semi\s*Bold|Bold|Extra\s*Bold|Ultra\s*Bold|Heavy|Extra\s*Black|Ultra\s*Black|Black)|Ultra\s*Light|Extra\s*Light|Semi\s*Light|Demi\s*Light|Extra\s*Bold|Ultra\s*Bold|Semi\s*Bold|Demi\s*Bold|Extra\s*Black|Ultra\s*Black|Hairline|Thin|Light|Book|Normal|Regular|Medium|Demi|Bold|Heavy|Black|Ultra|极细|纤细|超细|特细|细体|次细|准细|常规|标准|中等|中黑|半粗|中粗|粗体|特粗|超粗|特黑|重黑)(?:\s+(Italic|Oblique|斜体))?$/i;

function extractWNumber(text = '') {
  const m = String(text).match(/(?:^|[\s\-_]|(?<=[\u4e00-\u9fff]))W(\d{1,2})(?:$|[\s\-_]|(?=Italic|Oblique))/i);
  return m ? parseInt(m[1], 10) : null;
}

function getWidthRank(styleName = '') {
  const s = String(styleName).toLowerCase();
  if (/ultra\s*-?\s*condensed|extra\s*-?\s*condensed|compressed/.test(s)) return -3;
  if (/condensed|narrow|窄体|压缩/.test(s)) return -2;
  if (/semi\s*-?\s*condensed/.test(s)) return -1;
  if (/semi\s*-?\s*expanded|semi\s*-?\s*extended/.test(s)) return 1;
  if (/expanded|extended|wide/.test(s)) return 2;
  if (/ultra\s*-?\s*expanded|extra\s*-?\s*expanded/.test(s)) return 3;
  return 0;
}

function inferWeightMetrics(styleName = '') {
  const raw = String(styleName || '').trim();
  const s = raw.toLowerCase();
  const isItalic = /italic|oblique|slanted|斜体/.test(s);

  // 1) W-scale weights (e.g. W0, W1..W27, W3, W6, W9)
  const wNum = extractWNumber(raw);
  if (wNum !== null) {
    return { kind: 'w', wNum, sortWeight: wNum, cssWeight: Math.min(900, Math.max(100, wNum * 100)), isItalic };
  }

  // 2) Explicit numeric weight (e.g. 100..950 CSS scale, or 35..125 PuHuiTi / HanYi / Univers scale)
  const numMatch = raw.match(/(?:^|\s)(\d{2,3})(?:\s|$)/);
  if (numMatch) {
    const n = parseInt(numMatch[1], 10);
    const isSmallScale = n >= 10 && n <= 150 && (n !== 100 || /heavy|black|bold/i.test(s));
    if (isSmallScale) {
      // Alibaba PuHuiTi / HanYi / Univers scale (e.g. 35 Thin .. 95 ExtraBold, 105 Heavy, 115 Black)
      const mapped = Math.min(900, Math.max(100, Math.round(((n - 25) / 90) * 800 + 100)));
      return { kind: 'scale', wNum: null, sortWeight: n * 10, cssWeight: mapped, isItalic };
    }
    if (n >= 100 && n <= 1000) {
      return { kind: 'num', wNum: null, sortWeight: n, cssWeight: Math.min(900, Math.max(100, n)), isItalic };
    }
  }

  // 3) Named English & CJK weights
  let w = 400;
  if (/extra\s*-?\s*black|ultra\s*-?\s*black|poster|nord|特黑|超黑/.test(s)) w = 950;
  else if (/black|heavy|重黑|特重|黑体|\b重\b/.test(s)) w = 900;
  else if (/extra\s*-?\s*bold|ultra\s*-?\s*bold|特粗|超粗/.test(s)) w = 800;
  else if (/semi\s*-?\s*bold|demi\s*-?\s*bold|\bdemi\b|半粗|中粗/.test(s)) w = 600;
  else if (/bold|粗/.test(s)) w = 700;
  else if (/medium|中等|中黑/.test(s)) w = 500;
  else if (/semi\s*-?\s*light|demi\s*-?\s*light|次细|准细/.test(s)) w = 350;
  else if (/extra\s*-?\s*light|ultra\s*-?\s*light|超细|特细/.test(s)) w = 200;
  else if (/thin|hairline|极细|纤细/.test(s)) w = 100;
  else if (/light|细/.test(s)) w = 300;
  else if (/book|normal|regular|roman|standard|常规|标准/.test(s)) w = 400;

  return { kind: 'named', wNum: null, sortWeight: w, cssWeight: Math.min(900, Math.max(100, w)), isItalic };
}

function formatFaceLabel(rawStyle = '') {
  const clean = String(rawStyle || 'Regular').trim() || 'Regular';
  const compact = clean.toLowerCase().replace(/[\s\-_]+/g, '');
  if (STANDARD_STYLE_HINTS[compact]) {
    return STANDARD_STYLE_HINTS[compact];
  }
  return clean;
}

/**
 * Group raw FontData[] from window.queryLocalFonts() into clean families with all real faces preserved.
 * Exported for deterministic unit testing.
 */
export function groupLocalFonts(localFonts = []) {
  const validItems = [];
  const exactFamilySet = new Set();

  for (const item of localFonts) {
    const rawFamily = String(item?.family || '').trim();
    if (!rawFamily) continue;
    exactFamilySet.add(rawFamily.toLowerCase());
    validItems.push({
      item,
      rawFamily,
      rawStyle: String(item?.style || 'Regular').trim() || 'Regular',
      fullName: String(item?.fullName || '').trim(),
      postscriptName: String(item?.postscriptName || '').trim()
    });
  }

  // Pass 1: Detect GDI-split families (e.g. "梦源黑体 CN W1".."W27", "Source Han Sans CN Light/Medium/Heavy")
  const splitCandidateCounts = new Map();
  const parsedItems = validItems.map((entry) => {
    const m = entry.rawFamily.match(SPLIT_FAMILY_SUFFIX_RE);
    let candidateBase = null;
    let extractedSuffix = null;
    if (m) {
      const base = m[1].trim();
      const suf = [m[2], m[3]].filter(Boolean).join(' ').trim();
      if (base.length >= 2 && suf) {
        candidateBase = base;
        extractedSuffix = suf;
        const bk = base.toLowerCase();
        splitCandidateCounts.set(bk, (splitCandidateCounts.get(bk) || 0) + 1);
      }
    }
    return { ...entry, candidateBase, extractedSuffix };
  });

  // Also count exact unsplit items matching a candidateBase (handles hybrid families like Microsoft YaHei + Light)
  for (const entry of parsedItems) {
    const fk = entry.rawFamily.toLowerCase();
    if (splitCandidateCounts.has(fk)) {
      splitCandidateCounts.set(fk, splitCandidateCounts.get(fk) + 1);
    }
  }

  // Pass 2: Build family map with merged GDI siblings when >= 2 faces share a base family
  const familyMap = new Map();

  for (const entry of parsedItems) {
    let finalFamily = entry.rawFamily;
    let effectiveStyle = entry.rawStyle;

    if (entry.candidateBase) {
      const bk = entry.candidateBase.toLowerCase();
      const siblingCount = splitCandidateCounts.get(bk) || 0;
      if (siblingCount >= 2 || exactFamilySet.has(bk)) {
        finalFamily = entry.candidateBase;
        const styleLow = entry.rawStyle.toLowerCase();
        if (styleLow === 'regular' || styleLow === 'normal' || styleLow === '') {
          effectiveStyle = entry.extractedSuffix;
        } else if (styleLow === 'italic' || styleLow === 'oblique') {
          effectiveStyle = `${entry.extractedSuffix} ${entry.rawStyle}`;
        } else if (!entry.rawStyle.toLowerCase().includes(entry.extractedSuffix.toLowerCase())) {
          effectiveStyle = `${entry.extractedSuffix} ${entry.rawStyle}`;
        }
      }
    }

    const famKey = finalFamily.toLowerCase();
    if (!familyMap.has(famKey)) {
      familyMap.set(famKey, {
        label: finalFamily,
        stack: `"${finalFamily.replace(/["\\]/g, '')}", ${DEFAULT_FONT_STACK}`,
        isBuiltin: false,
        rawFaces: []
      });
    }

    familyMap.get(famKey).rawFaces.push({
      effectiveStyle,
      rawStyle: entry.rawStyle,
      fullName: entry.fullName,
      postscriptName: entry.postscriptName,
      fontData: entry.item
    });
  }

  // Pass 3: Normalize, recover W-numbers for W-series families, deduplicate & sort faces naturally
  const discovered = [];

  for (const fam of familyMap.values()) {
    const wNumsInFamily = [];
    for (const rf of fam.rawFaces) {
      const wFromStyle = extractWNumber(rf.effectiveStyle);
      const wFromMeta = wFromStyle ?? extractWNumber(rf.postscriptName) ?? extractWNumber(rf.fullName);
      if (wFromMeta !== null) wNumsInFamily.push(wFromMeta);
    }
    const isWSeriesFamily = wNumsInFamily.length >= 2;
    const minW = isWSeriesFamily ? Math.min(...wNumsInFamily) : 1;
    const maxW = isWSeriesFamily ? Math.max(...wNumsInFamily) : 9;

    const seenKeys = new Set();
    const faces = [];

    for (const rf of fam.rawFaces) {
      let displayStyle = rf.effectiveStyle;

      // Recover W-number if a W-series family marks one face as generic Regular/Bold (e.g. Dream Han Sans W12)
      if (isWSeriesFamily && extractWNumber(displayStyle) === null) {
        const recoveredW = extractWNumber(rf.postscriptName) ?? extractWNumber(rf.fullName);
        if (recoveredW !== null) {
          const isIt = /italic|oblique/i.test(displayStyle);
          displayStyle = isIt ? `W${recoveredW} Italic` : `W${recoveredW}`;
        }
      }

      const metrics = inferWeightMetrics(displayStyle);
      let cssWeight = metrics.cssWeight;
      if (isWSeriesFamily && metrics.kind === 'w' && maxW > minW) {
        cssWeight = Math.round(100 + ((metrics.wNum - minW) / (maxW - minW)) * 800);
      }

      const dedupKey = (rf.postscriptName || `${displayStyle}`).toLowerCase();
      if (seenKeys.has(dedupKey)) continue;
      seenKeys.add(dedupKey);

      const styleKey = rf.postscriptName || displayStyle;
      faces.push({
        id: styleKey,
        styleKey,
        rawStyle: displayStyle,
        label: formatFaceLabel(displayStyle),
        cssWeight: Math.min(900, Math.max(100, cssWeight)),
        isItalic: metrics.isItalic,
        sortWeight: metrics.sortWeight,
        widthRank: getWidthRank(displayStyle),
        fontData: rf.fontData
      });
    }

    // Disambiguate rare duplicate display labels within the same family
    const labelCounts = new Map();
    for (const f of faces) {
      labelCounts.set(f.label, (labelCounts.get(f.label) || 0) + 1);
    }
    for (const f of faces) {
      if ((labelCounts.get(f.label) || 0) > 1 && f.fontData?.fullName) {
        f.label = `${f.label} (${f.fontData.postscriptName || f.fontData.fullName})`;
      }
    }

    faces.sort((a, b) => {
      if (a.widthRank !== b.widthRank) return a.widthRank - b.widthRank;
      if (a.sortWeight !== b.sortWeight) return a.sortWeight - b.sortWeight;
      if (a.isItalic !== b.isItalic) return a.isItalic ? 1 : -1;
      return a.rawStyle.localeCompare(b.rawStyle, undefined, { numeric: true, sensitivity: 'base' });
    });

    if (faces.length > 0) {
      discovered.push({
        label: fam.label,
        stack: fam.stack,
        isBuiltin: false,
        faces
      });
    }
  }

  discovered.sort((a, b) => {
    const aCjk = /[\u4e00-\u9fff]/.test(a.label) ? 0 : 1;
    const bCjk = /[\u4e00-\u9fff]/.test(b.label) ? 0 : 1;
    if (aCjk !== bCjk) return aCjk - bCjk;
    return a.label.localeCompare(b.label, 'zh-CN');
  });

  return discovered;
}

function pickBestFace(faces, desiredCssWeight, desiredStyleKey = '') {
  if (!Array.isArray(faces) || faces.length === 0) return DEFAULT_BUILTIN_FACES[4];

  if (desiredStyleKey) {
    const keyLow = String(desiredStyleKey).toLowerCase();
    const exact = faces.find(
      (f) =>
        f.id.toLowerCase() === keyLow ||
        f.styleKey.toLowerCase() === keyLow ||
        f.rawStyle.toLowerCase() === keyLow
    );
    if (exact) return exact;
  }

  const target = Number(desiredCssWeight) || 500;
  const uprights = faces.filter((f) => !f.isItalic && f.widthRank === 0);
  const pool = uprights.length > 0 ? uprights : faces;
  return pool.reduce(
    (best, f) => (Math.abs(f.cssWeight - target) < Math.abs(best.cssWeight - target) ? f : best),
    pool[0]
  );
}

function populateWeightSelect(weightSel, faces, desiredCssWeight, desiredStyleKey = '') {
  const list = Array.isArray(faces) && faces.length > 0 ? faces : DEFAULT_BUILTIN_FACES;
  const picked = pickBestFace(list, desiredCssWeight, desiredStyleKey);
  if (weightSel) {
    weightSel.innerHTML = '';
    for (const f of list) {
      const opt = document.createElement('option');
      opt.value = f.id;
      opt.textContent = f.label;
      opt.dataset.cssWeight = String(f.cssWeight);
      opt.dataset.styleKey = f.styleKey;
      weightSel.appendChild(opt);
    }
    weightSel.value = picked.id;
  }
  return picked;
}

function populateFontSelect(sel, fonts, currentVal) {
  if (!sel) return;
  sel.innerHTML = '';
  for (const f of fonts) {
    const opt = document.createElement('option');
    opt.value = f.stack;
    opt.textContent = f.label;
    opt.dataset.font = f.stack;
    sel.appendChild(opt);
  }
  if (currentVal && [...sel.options].some((o) => o.value === currentVal)) {
    sel.value = currentVal;
  } else {
    sel.selectedIndex = 0;
  }
}

async function ensureLocalFaceLoaded(fontStack, face) {
  if (!face || !face.fontData || typeof face.fontData.blob !== 'function') return false;
  const mapKey = `${fontStack}::${face.styleKey}`;
  if (loadedRenderStackMap.has(mapKey)) return true;

  const cacheKey = face.id;
  let aliasPromise = loadedAliasPromiseMap.get(cacheKey);
  if (!aliasPromise) {
    aliasPromise = (async () => {
      try {
        const blob = await face.fontData.blob();
        const buf = await blob.arrayBuffer();
        const alias = `HolofyLF_${nextLocalFaceAliasId++}`;
        // Register across full 100–900 range so Canvas2D uses the exact chosen face binary without faux-bolding
        const ff = new FontFace(alias, buf, { weight: '100 900', style: 'normal' });
        await ff.load();
        document.fonts.add(ff);
        return alias;
      } catch {
        return null;
      }
    })();
    loadedAliasPromiseMap.set(cacheKey, aliasPromise);
  }

  const alias = await aliasPromise;
  if (!alias) {
    loadedAliasPromiseMap.delete(cacheKey);
    return false;
  }
  loadedRenderStackMap.set(mapKey, `"${alias}", ${fontStack}`);
  return true;
}

export function initFontPickers({ $, state, customSelects, refreshAllCardOverlays, showToast }) {
  const frontSel = $('sel-front-font');
  const backSel = $('sel-back-font');
  const frontWeightSel = $('sel-front-weight');
  const backWeightSel = $('sel-back-weight');
  const scanBtn = $('btn-load-local-fonts') || $('btn-scan-front-fonts');
  const supportsLocalFonts = typeof window.queryLocalFonts === 'function';
  let fontList = [...BUILTIN_DEFAULT_FONTS];
  let frontLoadSeq = 0;
  let backLoadSeq = 0;

  if (!supportsLocalFonts) {
    scanBtn?.classList.add('hidden');
  }

  const findFontByStack = (stack) => fontList.find((f) => f.stack === stack) || fontList[0];

  function activateFace(side, fontObj, face) {
    const isFront = side === 'front';
    const seq = isFront ? ++frontLoadSeq : ++backLoadSeq;

    if (isFront) {
      state.meta.frontWeight = face.cssWeight;
      state.meta.frontFontStyle = face.styleKey || '';
    } else {
      state.meta.backWeight = face.cssWeight;
      state.meta.backFontStyle = face.styleKey || '';
    }

    refreshAllCardOverlays();

    if (face.fontData) {
      ensureLocalFaceLoaded(fontObj.stack, face).then((loaded) => {
        const curSeq = isFront ? frontLoadSeq : backLoadSeq;
        if (loaded && seq === curSeq) {
          refreshAllCardOverlays();
        }
      });
      return;
    }

    // Built-in or imported CSS font stack fallback
    if (document.fonts?.load && fontObj.stack) {
      const sampleText = `${state.meta.title || ''}${state.meta.subtitle || ''}${state.meta.backHeader || ''}${state.meta.backNote || ''}闪卡Aa`;
      document.fonts
        .load(`${face.cssWeight || 500} 48px ${fontObj.stack}`, sampleText)
        .then(() => {
          const curSeq = isFront ? frontLoadSeq : backLoadSeq;
          if (seq === curSeq) refreshAllCardOverlays();
        })
        .catch(() => {});
    }
  }

  function syncFrontWeights(desiredWeight, desiredStyleKey = '') {
    const fontObj = findFontByStack(state.meta.frontFont);
    const picked = populateWeightSelect(frontWeightSel, fontObj.faces, desiredWeight, desiredStyleKey);
    customSelects.refreshSelect(frontWeightSel);
    activateFace('front', fontObj, picked);
  }

  function syncBackWeights(desiredWeight, desiredStyleKey = '') {
    const fontObj = findFontByStack(state.meta.backFont);
    const picked = populateWeightSelect(backWeightSel, fontObj.faces, desiredWeight, desiredStyleKey);
    customSelects.refreshSelect(backWeightSel);
    activateFace('back', fontObj, picked);
  }

  populateFontSelect(frontSel, fontList, state.meta.frontFont);
  populateFontSelect(backSel, fontList, state.meta.backFont);
  state.meta.frontFont = frontSel.value;
  state.meta.backFont = backSel.value;
  customSelects.refreshSelect(frontSel);
  customSelects.refreshSelect(backSel);
  syncFrontWeights(state.meta.frontWeight, state.meta.frontFontStyle);
  syncBackWeights(state.meta.backWeight, state.meta.backFontStyle);

  frontSel.addEventListener('change', (e) => {
    state.meta.frontFont = e.target.value;
    syncFrontWeights(state.meta.frontWeight, '');
  });

  backSel.addEventListener('change', (e) => {
    state.meta.backFont = e.target.value;
    syncBackWeights(state.meta.backWeight, '');
  });

  frontWeightSel?.addEventListener('change', (e) => {
    const fontObj = findFontByStack(state.meta.frontFont);
    const face = fontObj.faces.find((f) => f.id === e.target.value) || fontObj.faces[0];
    if (face) activateFace('front', fontObj, face);
  });

  backWeightSel?.addEventListener('change', (e) => {
    const fontObj = findFontByStack(state.meta.backFont);
    const face = fontObj.faces.find((f) => f.id === e.target.value) || fontObj.faces[0];
    if (face) activateFace('back', fontObj, face);
  });

  if (document.fonts?.ready) {
    document.fonts.ready.then(() => refreshAllCardOverlays());
  }

  async function scanLocalFonts() {
    if (!supportsLocalFonts) {
      scanBtn?.classList.add('hidden');
      return;
    }
    try {
      const localFonts = await window.queryLocalFonts();
      const discovered = groupLocalFonts(localFonts);
      const totalFaces = discovered.reduce((sum, f) => sum + f.faces.length, 0);
      fontList = [...BUILTIN_DEFAULT_FONTS, ...discovered];

      populateFontSelect(frontSel, fontList, state.meta.frontFont);
      populateFontSelect(backSel, fontList, state.meta.backFont);
      customSelects.refreshSelect(frontSel);
      customSelects.refreshSelect(backSel);
      syncFrontWeights(state.meta.frontWeight, state.meta.frontFontStyle);
      syncBackWeights(state.meta.backWeight, state.meta.backFontStyle);

      if (scanBtn) {
        scanBtn.textContent = `已加载 ${discovered.length} 款`;
        scanBtn.title = `已加载 ${discovered.length} 款本机字体（共 ${totalFaces} 个真实字重/样式），点击重新扫描`;
      }
      showToast(`已加载 ${discovered.length} 款本机字体（共 ${totalFaces} 个真实字重，字重列表随所选字体同步）`);
    } catch (err) {
      if (err?.name === 'NotAllowedError') {
        showToast('未授予本机字体访问权限，继续使用默认字体');
      } else {
        showToast('本机字体读取失败，已保留默认字体');
      }
    }
  }

  function ensureFontOption(stack) {
    if (!stack || typeof stack !== 'string') return;
    if (fontList.some((f) => f.stack === stack)) return;
    const firstPart = stack.split(',')[0].trim().replace(/^["']|["']$/g, '');
    const label = firstPart && !firstPart.startsWith('-') ? firstPart : '导入字体';
    fontList.push({
      label,
      stack,
      isBuiltin: true,
      faces: DEFAULT_BUILTIN_FACES
    });
    populateFontSelect(frontSel, fontList, state.meta.frontFont);
    populateFontSelect(backSel, fontList, state.meta.backFont);
    customSelects.refreshSelect(frontSel);
    customSelects.refreshSelect(backSel);
  }

  function syncSelections() {
    ensureFontOption(state.meta.frontFont);
    ensureFontOption(state.meta.backFont);
    populateFontSelect(frontSel, fontList, state.meta.frontFont);
    populateFontSelect(backSel, fontList, state.meta.backFont);
    state.meta.frontFont = frontSel.value;
    state.meta.backFont = backSel.value;
    customSelects.refreshSelect(frontSel);
    customSelects.refreshSelect(backSel);
    syncFrontWeights(state.meta.frontWeight, state.meta.frontFontStyle);
    syncBackWeights(state.meta.backWeight, state.meta.backFontStyle);
  }

  scanBtn?.addEventListener('click', scanLocalFonts);

  return { ensureFontOption, syncSelections };
}
