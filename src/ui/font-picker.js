/**
 * Royalty-Free Global Multi-Script Fonts (SIL OFL: CN / EN / JP / KR) + On-Demand Local Font Loader + Font Weight Control.
 */

export const DEFAULT_FONT_STACK =
  '"Noto Sans SC", "Noto Sans JP", "Noto Sans KR", "Inter", "PingFang SC", "Microsoft YaHei", sans-serif';

const ROYALTY_FREE_FONTS = [
  {
    label: '思源黑体（默认现代）',
    stack: DEFAULT_FONT_STACK
  },
  {
    label: '思源宋体（典雅衬线）',
    stack: '"Noto Serif SC", "Noto Serif JP", "Noto Serif KR", "Songti SC", Georgia, serif'
  },
  {
    label: '圆润展示体（潮流圆体）',
    stack: '"ZCOOL QingKe HuangYou", "M PLUS Rounded 1c", "Jua", "Noto Sans SC", sans-serif'
  },
  {
    label: '雅致人文体（文艺雕版）',
    stack: '"ZCOOL XiaoWei", "Shippori Mincho", "Gowun Batang", "Noto Serif SC", serif'
  },
  {
    label: '东方书法体（行楷笔意）',
    stack: '"Ma Shan Zheng", "Yuji Syuku", "Gowun Dodum", "Noto Serif SC", cursive, serif'
  },
  {
    label: '几何科技体（赛博无衬）',
    stack: '"Space Grotesk", "Noto Sans SC", "Noto Sans JP", "Noto Sans KR", sans-serif'
  }
];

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

  populateFontSelect(frontSel, fontList, state.meta.frontFont);
  populateFontSelect(backSel, fontList, state.meta.backFont);
  state.meta.frontFont = frontSel.value;
  state.meta.backFont = backSel.value;
  customSelects.refreshSelect(frontSel);
  customSelects.refreshSelect(backSel);

  function refreshWithFontLoad(fontStack, weight) {
    refreshAllCardOverlays();
    if (!document.fonts?.load || !fontStack) return;
    const primary = fontStack.split(',')[0]?.trim();
    if (!primary) return;
    const sampleText = `${state.meta.title || ''}${state.meta.subtitle || ''}${state.meta.backHeader || ''}${state.meta.backNote || ''}闪卡Aa`;
    document.fonts
      .load(`${weight || 700} 48px ${primary}`, sampleText)
      .then(() => refreshAllCardOverlays())
      .catch(() => {});
  }

  frontSel.addEventListener('change', (e) => {
    state.meta.frontFont = e.target.value;
    refreshWithFontLoad(state.meta.frontFont, state.meta.frontWeight);
  });

  backSel.addEventListener('change', (e) => {
    state.meta.backFont = e.target.value;
    refreshWithFontLoad(state.meta.backFont, state.meta.backWeight);
  });

  frontWeightSel?.addEventListener('change', (e) => {
    state.meta.frontWeight = Number(e.target.value) || 700;
    refreshWithFontLoad(state.meta.frontFont, state.meta.frontWeight);
  });

  backWeightSel?.addEventListener('change', (e) => {
    state.meta.backWeight = Number(e.target.value) || 500;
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
      const seen = new Set(ROYALTY_FREE_FONTS.map((f) => f.label.toLowerCase()));
      const discovered = [];
      for (const item of localFonts) {
        const fam = (item.family || '').trim();
        if (!fam || seen.has(fam.toLowerCase())) continue;
        seen.add(fam.toLowerCase());
        discovered.push({
          label: fam,
          stack: `"${fam.replace(/"/g, '')}", "Noto Sans SC", "Noto Sans JP", "Noto Sans KR", sans-serif`
        });
      }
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
      showToast(`已加载 ${discovered.length} 款本机字体（含 6 款内置免版税字体）`);
    } catch (err) {
      if (err?.name === 'NotAllowedError') {
        showToast('未授予本机字体访问权限，继续使用内置免版税字体');
      } else {
        showToast('本机字体读取失败，已保留内置免版税字体');
      }
    }
  }

  $('btn-scan-front-fonts')?.addEventListener('click', scanLocalFonts);
  $('btn-scan-back-fonts')?.addEventListener('click', scanLocalFonts);
}
