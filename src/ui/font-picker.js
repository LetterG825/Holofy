/**
 * Royalty-Free Global Multi-Script Fonts (SIL OFL: CN / EN / JP / KR) + On-Demand Local Font Loader + Font Weight Control.
 */

export const DEFAULT_FONT_STACK =
  '"Noto Sans SC", "Noto Sans JP", "Noto Sans KR", "Inter", "PingFang SC", "Microsoft YaHei", sans-serif';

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

const ROYALTY_FREE_FONTS = [
  {
    label: '思源黑体（默认现代）',
    stack: DEFAULT_FONT_STACK,
    weights: [300, 400, 500, 600, 700, 900]
  },
  {
    label: '思源宋体（典雅衬线）',
    stack: '"Noto Serif SC", "Noto Serif JP", "Noto Serif KR", "Songti SC", Georgia, serif',
    weights: [400, 500, 600, 700, 900]
  },
  {
    label: '圆润展示体（潮流圆体）',
    stack: '"ZCOOL QingKe HuangYou", "M PLUS Rounded 1c", "Jua", "Noto Sans SC", sans-serif',
    weights: [400]
  },
  {
    label: '雅致人文体（文艺雕版）',
    stack: '"ZCOOL XiaoWei", "Shippori Mincho", "Gowun Batang", "Noto Serif SC", serif',
    weights: [400]
  },
  {
    label: '东方书法体（行楷笔意）',
    stack: '"Ma Shan Zheng", "Yuji Syuku", "Gowun Dodum", "Noto Serif SC", cursive, serif',
    weights: [400]
  },
  {
    label: '几何科技体（赛博无衬）',
    stack: '"Space Grotesk", "Noto Sans SC", "Noto Sans JP", "Noto Sans KR", sans-serif',
    weights: [400, 500, 600, 700]
  }
];

function inferWeightFromStyle(styleName = '') {
  const s = String(styleName).toLowerCase();
  if (/thin|hairline|极细|纤细/.test(s)) return 100;
  if (/extra\s*-?\s*light|ultra\s*-?\s*light|超细/.test(s)) return 200;
  if (/light|细/.test(s)) return 300;
  if (/extra\s*-?\s*bold|ultra\s*-?\s*bold|特粗/.test(s)) return 800;
  if (/black|heavy|ultra|黑体|特黑|重/.test(s)) return 900;
  if (/semi\s*-?\s*bold|demi\s*-?\s*bold|demi|半粗|中粗/.test(s)) return 600;
  if (/bold|粗/.test(s)) return 700;
  if (/medium|中等|中黑/.test(s)) return 500;
  return 400;
}

function pickNearestWeight(available, desired) {
  if (!Array.isArray(available) || available.length === 0) return 400;
  const target = Number(desired) || 400;
  if (available.includes(target)) return target;
  return available.reduce((best, w) => (Math.abs(w - target) < Math.abs(best - target) ? w : best), available[0]);
}

function populateWeightSelect(weightSel, weights, desiredWeight) {
  if (!weightSel) return pickNearestWeight(weights, desiredWeight);
  const list = Array.isArray(weights) && weights.length > 0 ? weights : [400];
  const resolved = pickNearestWeight(list, desiredWeight);
  weightSel.innerHTML = '';
  for (const w of list) {
    const opt = document.createElement('option');
    opt.value = String(w);
    opt.textContent = WEIGHT_LABELS[w] || `${w}`;
    weightSel.appendChild(opt);
  }
  weightSel.value = String(resolved);
  return resolved;
}

function populateFontSelect(sel, fonts, currentVal) {
  if (!sel) return;
  sel.innerHTML = '';
  for (const f of fonts) {
    const opt = document.createElement('option');
    opt.value = f.stack;
    opt.textContent = f.label;
    opt.dataset.font = f.stack;
    opt.dataset.preview = '闪卡 Aa';
    sel.appendChild(opt);
  }
  if (currentVal && [...sel.options].some((o) => o.value === currentVal)) {
    sel.value = currentVal;
  } else {
    sel.selectedIndex = 0;
  }
}

export function initFontPickers({ $, state, customSelects, refreshAllCardOverlays, showToast }) {
  const frontSel = $('sel-front-font');
  const backSel = $('sel-back-font');
  const frontWeightSel = $('sel-front-weight');
  const backWeightSel = $('sel-back-weight');
  let fontList = [...ROYALTY_FREE_FONTS];

  const findFontByStack = (stack) => fontList.find((f) => f.stack === stack) || fontList[0];

  function syncFrontWeights(desiredWeight) {
    const fontObj = findFontByStack(state.meta.frontFont);
    state.meta.frontWeight = populateWeightSelect(frontWeightSel, fontObj.weights, desiredWeight);
    customSelects.refreshSelect(frontWeightSel);
  }

  function syncBackWeights(desiredWeight) {
    const fontObj = findFontByStack(state.meta.backFont);
    state.meta.backWeight = populateWeightSelect(backWeightSel, fontObj.weights, desiredWeight);
    customSelects.refreshSelect(backWeightSel);
  }

  populateFontSelect(frontSel, fontList, state.meta.frontFont);
  populateFontSelect(backSel, fontList, state.meta.backFont);
  state.meta.frontFont = frontSel.value;
  state.meta.backFont = backSel.value;
  customSelects.refreshSelect(frontSel);
  customSelects.refreshSelect(backSel);
  syncFrontWeights(state.meta.frontWeight);
  syncBackWeights(state.meta.backWeight);

  function refreshWithFontLoad(fontStack, weight) {
    refreshAllCardOverlays();
    if (!document.fonts?.load || !fontStack) return;
    const primary = fontStack.split(',')[0]?.trim();
    if (!primary) return;
    const sampleText = `${state.meta.title || ''}${state.meta.subtitle || ''}${state.meta.backHeader || ''}${state.meta.backNote || ''}闪卡Aa`;
    document.fonts
      .load(`${weight || 400} 48px ${primary}`, sampleText)
      .then(() => refreshAllCardOverlays())
      .catch(() => {});
  }

  frontSel.addEventListener('change', (e) => {
    state.meta.frontFont = e.target.value;
    syncFrontWeights(state.meta.frontWeight);
    refreshWithFontLoad(state.meta.frontFont, state.meta.frontWeight);
  });

  backSel.addEventListener('change', (e) => {
    state.meta.backFont = e.target.value;
    syncBackWeights(state.meta.backWeight);
    refreshWithFontLoad(state.meta.backFont, state.meta.backWeight);
  });

  frontWeightSel?.addEventListener('change', (e) => {
    state.meta.frontWeight = Number(e.target.value) || 400;
    refreshWithFontLoad(state.meta.frontFont, state.meta.frontWeight);
  });

  backWeightSel?.addEventListener('change', (e) => {
    state.meta.backWeight = Number(e.target.value) || 400;
    refreshWithFontLoad(state.meta.backFont, state.meta.backWeight);
  });

  // Re-render card typography once remote SIL OFL web fonts finish downloading
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => refreshAllCardOverlays());
  }
  document.fonts?.addEventListener?.('loadingdone', () => refreshAllCardOverlays());

  async function scanLocalFonts() {
    if (typeof window.queryLocalFonts !== 'function') {
      showToast('当前浏览器不支持读取本机全部字体，已内置 6 款免费商用多语种字体');
      return;
    }
    try {
      const localFonts = await window.queryLocalFonts();
      const builtinKeys = new Set(ROYALTY_FREE_FONTS.map((f) => f.label.toLowerCase()));
      const familyMap = new Map();
      for (const item of localFonts) {
        const fam = (item.family || '').trim();
        const key = fam.toLowerCase();
        if (!fam || builtinKeys.has(key)) continue;
        if (!familyMap.has(key)) {
          familyMap.set(key, {
            label: fam,
            stack: `"${fam.replace(/"/g, '')}", "Noto Sans SC", "Noto Sans JP", "Noto Sans KR", sans-serif`,
            weightSet: new Set()
          });
        }
        familyMap.get(key).weightSet.add(inferWeightFromStyle(item.style || ''));
      }
      const discovered = [...familyMap.values()].map((entry) => ({
        label: entry.label,
        stack: entry.stack,
        weights: [...entry.weightSet].sort((a, b) => a - b)
      }));
      discovered.sort((a, b) => {
        const aCjk = /[\u4e00-\u9fff]/.test(a.label) ? 0 : 1;
        const bCjk = /[\u4e00-\u9fff]/.test(b.label) ? 0 : 1;
        if (aCjk !== bCjk) return aCjk - bCjk;
        return a.label.localeCompare(b.label, 'zh-CN');
      });
      fontList = [...ROYALTY_FREE_FONTS, ...discovered];
      populateFontSelect(frontSel, fontList, state.meta.frontFont);
      populateFontSelect(backSel, fontList, state.meta.backFont);
      customSelects.refreshSelect(frontSel);
      customSelects.refreshSelect(backSel);
      syncFrontWeights(state.meta.frontWeight);
      syncBackWeights(state.meta.backWeight);
      const scanBtn = $('btn-scan-front-fonts');
      if (scanBtn) {
        scanBtn.textContent = `已加载 ${discovered.length} 款`;
        scanBtn.title = `已加载 ${discovered.length} 款本机字体，点击重新扫描`;
      }
      showToast(`已加载 ${discovered.length} 款本机字体（正背面通用，已匹配可用字重）`);
    } catch (err) {
      if (err?.name === 'NotAllowedError') {
        showToast('未授予本机字体访问权限，继续使用内置免版税字体');
      } else {
        showToast('本机字体读取失败，已保留内置免版税字体');
      }
    }
  }

  $('btn-scan-front-fonts')?.addEventListener('click', scanLocalFonts);
}
