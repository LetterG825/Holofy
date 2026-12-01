/**
 * Local System Font Detector & Live Preview Font Selector.
 * - Immediately provides curated installed system fonts via canvas width detection.
 * - Supports Chromium Local Font Access API (`window.queryLocalFonts`) on user click
 *   to load the complete list of installed local fonts with live preview in dropdowns.
 */

const CURATED_FONTS = [
  { label: '默认衬线体', stack: '"Noto Serif SC", "Songti SC", "SimSun", "Microsoft YaHei", serif', always: true },
  { label: '默认无衬线', stack: '"Inter", "PingFang SC", "Microsoft YaHei", sans-serif', always: true },
  { label: '微软雅黑', family: 'Microsoft YaHei', stack: '"Microsoft YaHei", sans-serif' },
  { label: '宋体', family: 'SimSun', stack: '"SimSun", serif' },
  { label: '黑体', family: 'SimHei', stack: '"SimHei", sans-serif' },
  { label: '楷体', family: 'KaiTi', stack: '"KaiTi", serif' },
  { label: '仿宋', family: 'FangSong', stack: '"FangSong", serif' },
  { label: '等线', family: 'DengXian', stack: '"DengXian", sans-serif' },
  { label: '华文中宋', family: 'STZhongsong', stack: '"STZhongsong", serif' },
  { label: '华文行楷', family: 'STXingkai', stack: '"STXingkai", cursive, serif' },
  { label: '隶书', family: 'LiSu', stack: '"LiSu", serif' },
  { label: '幼圆', family: 'YouYuan', stack: '"YouYuan", sans-serif' },
  { label: '苹方', family: 'PingFang SC', stack: '"PingFang SC", sans-serif' },
  { label: '思源宋体', family: 'Noto Serif SC', stack: '"Noto Serif SC", serif' },
  { label: '思源黑体', family: 'Noto Sans SC', stack: '"Noto Sans SC", sans-serif' },
  { label: 'Georgia', family: 'Georgia', stack: '"Georgia", serif' },
  { label: 'Times New Roman', family: 'Times New Roman', stack: '"Times New Roman", serif' },
  { label: 'Impact', family: 'Impact', stack: '"Impact", sans-serif' },
  { label: 'Trebuchet MS', family: 'Trebuchet MS', stack: '"Trebuchet MS", sans-serif' },
  { label: 'Segoe UI', family: 'Segoe UI', stack: '"Segoe UI", sans-serif' },
  { label: 'Consolas', family: 'Consolas', stack: '"Consolas", monospace' }
];

function isFontInstalled(family) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const sample = '闪卡工坊Holofy 0123456789 WMmw';
  const baseFonts = ['monospace', 'sans-serif', 'serif'];
  for (const base of baseFonts) {
    ctx.font = `40px ${base}`;
    const baseW = ctx.measureText(sample).width;
    ctx.font = `40px "${family.replace(/"/g, '')}", ${base}`;
    if (Math.abs(ctx.measureText(sample).width - baseW) > 0.5) return true;
  }
  return false;
}

function getInitialFontList() {
  return CURATED_FONTS.filter((f) => f.always || (f.family && isFontInstalled(f.family)));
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
  let fontList = getInitialFontList();

  populateFontSelect(frontSel, fontList, state.meta.frontFont);
  populateFontSelect(backSel, fontList, state.meta.backFont);
  state.meta.frontFont = frontSel.value;
  state.meta.backFont = backSel.value;
  customSelects.refreshSelect(frontSel);
  customSelects.refreshSelect(backSel);

  frontSel.addEventListener('change', (e) => {
    state.meta.frontFont = e.target.value;
    refreshAllCardOverlays();
  });

  backSel.addEventListener('change', (e) => {
    state.meta.backFont = e.target.value;
    refreshAllCardOverlays();
  });

  async function scanLocalFonts() {
    if (typeof window.queryLocalFonts !== 'function') {
      showToast('当前浏览器不支持读取全部本机字体，已加载已安装常用系统字体');
      return;
    }
    try {
      const localFonts = await window.queryLocalFonts();
      const seen = new Set(fontList.map((f) => (f.family || f.label).toLowerCase()));
      const discovered = [];
      for (const item of localFonts) {
        const fam = (item.family || '').trim();
        if (!fam || seen.has(fam.toLowerCase())) continue;
        seen.add(fam.toLowerCase());
        discovered.push({
          label: fam,
          family: fam,
          stack: `"${fam.replace(/"/g, '')}", "Microsoft YaHei", sans-serif`
        });
      }
      // Sort CJK-named fonts first, then alphabetically
      discovered.sort((a, b) => {
        const aCjk = /[\u4e00-\u9fff]/.test(a.label) ? 0 : 1;
        const bCjk = /[\u4e00-\u9fff]/.test(b.label) ? 0 : 1;
        if (aCjk !== bCjk) return aCjk - bCjk;
        return a.label.localeCompare(b.label, 'zh-CN');
      });
      fontList = [...getInitialFontList(), ...discovered];
      populateFontSelect(frontSel, fontList, state.meta.frontFont);
      populateFontSelect(backSel, fontList, state.meta.backFont);
      customSelects.refreshSelect(frontSel);
      customSelects.refreshSelect(backSel);
      showToast(`已读取 ${fontList.length} 款本机字体，展开下拉列表可实时预览`);
    } catch (err) {
      if (err?.name === 'NotAllowedError') {
        showToast('未授予本机字体访问权限，继续使用常用系统字体');
      } else {
        showToast('本机字体扫描失败，已保留常用系统字体');
      }
    }
  }

  $('btn-scan-front-fonts')?.addEventListener('click', scanLocalFonts);
  $('btn-scan-back-fonts')?.addEventListener('click', scanLocalFonts);
}
