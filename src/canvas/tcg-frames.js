/**
 * TCG & Collector Dossier Front Frame Templates (Print-Grade + Markdown Rich Text):
 * - tcg-poke    : Full-Art Battle (Pokémon EX / SAR inspired)
 * - tcg-yugioh  : Classic Duel (Yu-Gi-Oh! Over-Frame Collector inspired)
 * - tcg-mtg     : Fantasy Spell (MTG Borderless / Showcase inspired)
 * - tcg-dossier : Character Dossier (Universal collector profile card)
 */
import { drawDiamond, roundRect } from './image-ops.js';
import { getRepresentativeHex, isFillColorLight, resolveCanvasColor } from './color-fill.js';
import {
  drawMarkdownBlock,
  drawMarkdownLine,
  fitMarkdownLineSize,
  measureMarkdownBlockHeight,
  measureMarkdownLineWidth
} from './markdown-canvas.js';

export const TCG_FRAME_STYLES = new Set(['tcg-poke', 'tcg-yugioh', 'tcg-mtg', 'tcg-dossier']);

export function isTcgFrameStyle(style) {
  return TCG_FRAME_STYLES.has(style);
}

export function createDefaultTcgData() {
  return {
    poke: {
      stage: 'EX · 全图',
      hp: 'HP 320',
      skill1Name: '霓虹疾驰',
      skill1Cost: '2',
      skill1Val: '140',
      skill1Desc: '丢弃 1 张手牌能量，下回合自身所受伤害减少 **40 点**。',
      skill2Name: '落日终章',
      skill2Cost: '3',
      skill2Val: '260+',
      skill2Desc: '下回合自身无法再次使用此招式。',
      footer: '弱点 ×2 | 抵抗 -30 | 撤退 ★★'
    },
    yugioh: {
      attr: '炎',
      stars: '8',
      typeLine: '【 疾驰者 / 效果 】',
      effectText:
        '此卡名在规则上也视为「罪城」卡。\n**①**：场上有黄昏场地存在时，此卡可从手牌特殊召唤。\n**②**：`1回合1次`，舍弃 1 张手牌发动，此卡攻击力直到回合结束时上升 ==800==。',
      atk: '2800',
      def: '2200'
    },
    mtg: {
      cost: '3 · ★ ★',
      typeLine: '传奇生物 — 浪人 / 漂移者',
      rulesText:
        '**敏捷，先攻**\n每当落日孤影攻击时，检视你的牌库顶两张牌，将其中一张置于手牌。\n“海湾霓虹熄灭前，引擎绝不停歇。”',
      pt: '5 / 4'
    },
    dossier: {
      tag: 'VICE ARCHIVE · PROFILE',
      bio: '活跃于落日大道的传奇车手，在海湾余晖与未熄霓虹间穿行无踪。',
      stat1Label: '代号',
      stat1Val: 'DRIFTER-01',
      stat2Label: '评级',
      stat2Val: 'S+ 传说',
      stat3Label: '所属',
      stat3Val: 'VICE BAY'
    }
  };
}

function normalizeStarsValue(raw) {
  const str = String(raw ?? '').trim();
  if (!str) return '';
  if (/^[★☆*]+$/.test(str)) return String(Math.min(12, str.length));
  const m = str.match(/\d+/);
  if (!m) return '';
  return String(Math.max(0, Math.min(12, parseInt(m[0], 10) || 0)));
}

function parsePipCount(raw, max = 5) {
  const str = String(raw ?? '').trim();
  if (!str) return 0;
  const n = parseInt(str, 10);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(max, n));
}

export function mergeTcgData(raw) {
  const defaults = createDefaultTcgData();
  if (!raw || typeof raw !== 'object') return defaults;
  for (const key of Object.keys(defaults)) {
    if (raw[key] && typeof raw[key] === 'object') {
      for (const field of Object.keys(defaults[key])) {
        if (raw[key][field] != null) {
          defaults[key][field] = String(raw[key][field]);
        }
      }
    }
  }
  defaults.yugioh.stars = normalizeStarsValue(defaults.yugioh.stars);
  return defaults;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function shadeHex(hex, factor) {
  const clean = getRepresentativeHex(hex, '#D83F31').replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  const adj = (c) =>
    factor >= 0 ? Math.round(c + (255 - c) * factor) : Math.round(c * (1 + factor));
  return `rgb(${clamp(adj(r), 0, 255)}, ${clamp(adj(g), 0, 255)}, ${clamp(adj(b), 0, 255)})`;
}

function roundRectCorners(ctx, x, y, w, h, rTL, rTR, rBR, rBL) {
  ctx.beginPath();
  ctx.moveTo(x + rTL, y);
  ctx.lineTo(x + w - rTR, y);
  if (rTR > 0) ctx.quadraticCurveTo(x + w, y, x + w, y + rTR);
  ctx.lineTo(x + w, y + h - rBR);
  if (rBR > 0) ctx.quadraticCurveTo(x + w, y + h, x + w - rBR, y + h);
  ctx.lineTo(x + rBL, y + h);
  if (rBL > 0) ctx.quadraticCurveTo(x, y + h, x, y + h - rBL);
  ctx.lineTo(x, y + rTL);
  if (rTL > 0) ctx.quadraticCurveTo(x, y, x + rTL, y);
  ctx.closePath();
}

function getPlateTheme(bgColor, bgAlpha) {
  const light = isFillColorLight(bgColor) && bgAlpha >= 0.34;
  return {
    light,
    bodyInk: light ? 'rgba(20, 24, 34, 0.94)' : 'rgba(244, 247, 255, 0.94)',
    mutedInk: light ? 'rgba(54, 62, 78, 0.78)' : 'rgba(218, 226, 244, 0.76)',
    divider: light ? 'rgba(18, 24, 38, 0.16)' : 'rgba(255, 255, 255, 0.18)',
    innerRim: light ? 'rgba(255, 255, 255, 0.55)' : 'rgba(255, 255, 255, 0.16)',
    subtleBorder: light ? 'rgba(20, 26, 38, 0.24)' : 'rgba(255, 255, 255, 0.24)',
    pillFill: light ? 'rgba(20, 26, 38, 0.09)' : 'rgba(255, 255, 255, 0.12)',
    highlightBg: light ? 'rgba(217, 152, 46, 0.24)' : 'rgba(245, 185, 113, 0.22)',
    textShadow: light ? 'rgba(255, 255, 255, 0.35)' : 'rgba(0, 0, 0, 0.72)'
  };
}

function fillCardPlate(ctx, x, y, w, h, radii, bgColor, alpha) {
  const a = clamp(alpha, 0, 1);
  if (a <= 0.005) return;
  const [rTL, rTR, rBR, rBL] = Array.isArray(radii) ? radii : [radii, radii, radii, radii];
  const light = isFillColorLight(bgColor);

  ctx.save();
  roundRectCorners(ctx, x, y, w, h, rTL, rTR, rBR, rBL);
  ctx.globalAlpha = a;
  ctx.fillStyle = resolveCanvasColor(ctx, bgColor, x, y, x + w, y + h);
  ctx.fill();

  const sheen = ctx.createLinearGradient(x, y, x, y + h);
  if (light) {
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
    sheen.addColorStop(0.35, 'rgba(255, 255, 255, 0.04)');
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0.08)');
  } else {
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.11)');
    sheen.addColorStop(0.28, 'rgba(255, 255, 255, 0.02)');
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0.20)');
  }
  ctx.globalAlpha = Math.min(1, a * 1.15);
  ctx.fillStyle = sheen;
  ctx.fill();
  ctx.restore();
}

function computeYugiohBoxLayout(H, s, fontScale) {
  const boxH = Math.min(H * 0.30, Math.max(210 * s, Math.round((286 + (fontScale - 1) * 76) * s)));
  const boxY = H - boxH - 86 * s;
  return { boxH, boxY };
}

/**
 * Outer metallic structural border for TCG/Dossier frames.
 * Rendered on `tFrame` so `破框立体` subjects can break cleanly over the outer frame!
 */
export function renderTcgFrameLayer(ctx, meta, W, H, s) {
  const style = meta.frameStyle;
  const accent = meta.accentColor || '#F5D487';
  const accentFill = resolveCanvasColor(ctx, accent, 0, 0, W, H);
  const fontScale = clamp(Number(meta.tcgFontScale) || 1.0, 0.5, 1.5);

  if (style === 'tcg-poke') {
    const m = 30 * s;
    ctx.strokeStyle = accentFill;
    ctx.lineWidth = 9 * s;
    roundRect(ctx, m, m, W - m * 2, H - m * 2, 32 * s);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 1.6 * s;
    roundRect(ctx, m + 9 * s, m + 9 * s, W - (m + 9 * s) * 2, H - (m + 9 * s) * 2, 24 * s);
    ctx.stroke();

    ctx.fillStyle = accentFill;
    const cornerOff = m + 18 * s;
    drawDiamond(ctx, cornerOff, cornerOff, 5 * s);
    drawDiamond(ctx, W - cornerOff, cornerOff, 5 * s);
    drawDiamond(ctx, cornerOff, H - cornerOff, 5 * s);
    drawDiamond(ctx, W - cornerOff, H - cornerOff, 5 * s);
    return;
  }

  if (style === 'tcg-yugioh') {
    const m1 = 28 * s;
    const m2 = 42 * s;
    ctx.strokeStyle = accentFill;
    ctx.lineWidth = 7 * s;
    roundRect(ctx, m1, m1, W - m1 * 2, H - m1 * 2, 20 * s);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
    ctx.lineWidth = 1.5 * s;
    roundRect(ctx, m2, m2, W - m2 * 2, H - m2 * 2, 12 * s);
    ctx.stroke();

    // Inner art window aligned pixel-for-pixel with Header Box & Effect Box (padX = 56*s)
    const { boxY } = computeYugiohBoxLayout(H, s, fontScale);
    const hasStars = parsePipCount(mergeTcgData(meta.tcgData).yugioh.stars, 12) > 0;
    const winX = 56 * s;
    const winY = (hasStars ? 186 : 144) * s;
    const winW = W - 112 * s;
    const winH = Math.max(120 * s, boxY - winY - 18 * s);

    // Subtle inset dark bevel strictly inside [winX..winX+winW] so outer edges stay laser-aligned
    ctx.strokeStyle = 'rgba(8, 10, 18, 0.68)';
    ctx.lineWidth = 6 * s;
    roundRect(ctx, winX + 4 * s, winY + 4 * s, winW - 8 * s, winH - 8 * s, 6 * s);
    ctx.stroke();

    ctx.strokeStyle = accentFill;
    ctx.lineWidth = 3.0 * s;
    roundRect(ctx, winX, winY, winW, winH, 8 * s);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = 1.2 * s;
    roundRect(ctx, winX + 7 * s, winY + 7 * s, winW - 14 * s, winH - 14 * s, 4 * s);
    ctx.stroke();
    return;
  }

  if (style === 'tcg-mtg') {
    const m = 32 * s;
    ctx.strokeStyle = accentFill;
    ctx.lineWidth = 4.2 * s;
    roundRect(ctx, m, m, W - m * 2, H - m * 2, 28 * s);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1.4 * s;
    roundRect(ctx, m + 9 * s, m + 9 * s, W - (m + 9 * s) * 2, H - (m + 9 * s) * 2, 21 * s);
    ctx.stroke();
    return;
  }

  if (style === 'tcg-dossier') {
    const m = 32 * s;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
    ctx.lineWidth = 1.5 * s;
    roundRect(ctx, m, m, W - m * 2, H - m * 2, 24 * s);
    ctx.stroke();

    ctx.strokeStyle = accentFill;
    ctx.lineWidth = 4 * s;
    const len = 52 * s;
    const corners = [
      [m, m + len, m, m, m + len, m],
      [W - m - len, m, W - m, m, W - m, m + len],
      [m, H - m - len, m, H - m, m + len, H - m],
      [W - m - len, H - m, W - m, H - m, W - m, H - m - len]
    ];
    for (const [x1, y1, x2, y2, x3, y3] of corners) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.stroke();
    }
  }
}

function drawStarPip(ctx, cx, cy, r, accent, s) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8, 11, 18, 0.72)';
  ctx.fill();

  const innerR = r * 0.82;
  const g = ctx.createRadialGradient(cx - innerR * 0.3, cy - innerR * 0.3, innerR * 0.1, cx, cy, innerR);
  g.addColorStop(0, '#FFF8E2');
  g.addColorStop(0.55, getRepresentativeHex(accent, '#F5B971'));
  g.addColorStop(1, shadeHex(accent, -0.45));
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 1.1 * s;
  ctx.stroke();

  const sr = innerR * 0.56;
  ctx.fillStyle = 'rgba(14, 16, 24, 0.75)';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? sr : sr * 0.34;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Crisp front-top overlay plates, badges, skills, stats & Markdown rich text for TCG/Dossier frames.
 */
export function renderTcgTypographyLayer(ctx, meta, W, H, s) {
  const style = meta.frameStyle;
  const tcg = mergeTcgData(meta.tcgData);
  const title = (meta.title || '').trim();
  const subtitle = (meta.subtitle || '').trim();
  const rarity = (meta.rarity || '').trim();
  const edition = (meta.edition || '').trim();
  const accent = meta.accentColor || '#F5D487';
  const titleColor = meta.titleColor || '#FFFFFF';
  const subtitleColor = meta.subtitleColor || '#F5B971';
  const rarityColor = meta.rarityColor || '#F5B971';
  const editionColor = meta.editionColor || '#FFFFFF';
  const bgColor = meta.tcgBgColor || '#0D121F';
  const bgAlpha = meta.tcgBgAlpha != null ? clamp(Number(meta.tcgBgAlpha), 0, 1) : 0.72;
  const fontScale = clamp(Number(meta.tcgFontScale) || 1.0, 0.5, 1.5);
  const attrColor = meta.tcgAttrColor || '#D83F31';
  const plate = getPlateTheme(bgColor, bgAlpha);
  const safeTitleColor = plate.light && isFillColorLight(titleColor) ? '#151924' : titleColor;
  const safeEditionColor = plate.light && isFillColorLight(editionColor) ? '#262E40' : editionColor;

  const font =
    meta.frontFont ||
    '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
  const monoFont = 'ui-monospace, "Cascadia Mono", "Consolas", monospace';
  const weight = Number(meta.frontWeight) || 500;
  const subWeight = Math.max(400, Math.min(700, weight - 100));

  const mdCommon = {
    fontFamily: font,
    monoFont,
    accentColor: accent,
    dividerColor: plate.divider,
    codeBg: plate.pillFill,
    highlightBg: plate.highlightBg,
    isLightSurface: plate.light
  };

  // Shared horizontal grid across all 4 templates
  const padX = 56 * s;
  const barW = W - padX * 2;

  if (style === 'tcg-poke') {
    const d = tcg.poke;

    // 1. Top Header Bar
    const headY = 52 * s;
    const headH = 78 * s;
    fillCardPlate(ctx, padX, headY, barW, headH, 16 * s, bgColor, Math.min(1, bgAlpha + 0.08));
    ctx.strokeStyle = resolveCanvasColor(ctx, accent, padX, headY, padX + barW, headY + headH);
    ctx.lineWidth = 2.4 * s;
    roundRect(ctx, padX, headY, barW, headH, 16 * s);
    ctx.stroke();

    ctx.strokeStyle = plate.innerRim;
    ctx.lineWidth = 1.2 * s;
    ctx.beginPath();
    ctx.moveTo(padX + 18 * s, headY + 4 * s);
    ctx.lineTo(padX + barW - 18 * s, headY + 4 * s);
    ctx.stroke();

    let leftCursor = padX + 16 * s;
    const headCy = headY + headH / 2;

    const stageText = d.stage.trim();
    if (stageText) {
      const stagePx = Math.round(21 * s);
      const sw = Math.min(
        measureMarkdownLineWidth(ctx, stageText, { fontSize: stagePx, fontWeight: 800, fontFamily: font }) + 28 * s,
        barW * 0.30
      );
      const sh = 38 * s;
      const sy = headCy - sh / 2;
      const cut = 8 * s;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(leftCursor + cut, sy);
      ctx.lineTo(leftCursor + sw, sy);
      ctx.lineTo(leftCursor + sw - cut, sy + sh);
      ctx.lineTo(leftCursor, sy + sh);
      ctx.closePath();
      ctx.fillStyle = resolveCanvasColor(ctx, accent, leftCursor, sy, leftCursor + sw, sy + sh);
      ctx.fill();
      drawMarkdownLine(ctx, stageText, leftCursor + sw / 2, headCy + 0.5 * s, {
        ...mdCommon,
        fontSize: stagePx,
        fontWeight: 800,
        align: 'center',
        maxWidth: sw - 16 * s,
        color: isFillColorLight(accent) ? '#0D1018' : '#FFFFFF'
      });
      ctx.restore();
      leftCursor += sw + 14 * s;
    }

    let rightLimit = padX + barW - 18 * s;
    const hpText = d.hp.trim();
    if (hpText) {
      const medR = 16 * s;
      drawStarPip(ctx, rightLimit - medR, headCy, medR, accent, s);
      rightLimit -= medR * 2 + 12 * s;

      ctx.save();
      ctx.shadowColor = plate.textShadow;
      ctx.shadowBlur = 6 * s;
      const hpMatch = hpText.match(/^(HP)\s*(.+)$/i);
      if (hpMatch) {
        const numPart = hpMatch[2].trim();
        const numPx = Math.round(38 * s);
        const numW = drawMarkdownLine(ctx, numPart, rightLimit, headCy + 1 * s, {
          ...mdCommon,
          fontSize: numPx,
          fontWeight: 800,
          align: 'right',
          maxWidth: barW * 0.24,
          color: safeTitleColor
        });
        rightLimit -= numW + 6 * s;
        const lblW = drawMarkdownLine(ctx, 'HP', rightLimit, headCy + 6 * s, {
          ...mdCommon,
          fontSize: Math.round(19 * s),
          fontWeight: 800,
          align: 'right',
          color: accent
        });
        rightLimit -= lblW + 14 * s;
      } else {
        const hw = drawMarkdownLine(ctx, hpText, rightLimit, headCy, {
          ...mdCommon,
          fontSize: Math.round(32 * s),
          fontWeight: 800,
          align: 'right',
          maxWidth: barW * 0.28,
          color: accent
        });
        rightLimit -= hw + 14 * s;
      }
      ctx.restore();
    }

    if (title) {
      const availW = Math.max(120 * s, rightLimit - leftCursor);
      const tWeight = Math.min(900, Math.max(700, weight));
      const tSz = fitMarkdownLineSize(ctx, title, 40 * s, 24 * s, availW, { fontWeight: tWeight, fontFamily: font });
      ctx.save();
      ctx.shadowColor = plate.textShadow;
      ctx.shadowBlur = 8 * s;
      drawMarkdownLine(ctx, title, leftCursor, headCy, {
        ...mdCommon,
        fontSize: tSz,
        fontWeight: tWeight,
        align: 'left',
        maxWidth: availW,
        color: safeTitleColor
      });
      ctx.restore();
    }

    // 2. Bottom Frosted Skills Panel (both Skill 1 & Skill 2 support custom energy count 0-5 + Markdown descriptions!)
    const hasSkill1 = Boolean(d.skill1Name.trim() || d.skill1Val.trim() || d.skill1Desc.trim());
    const hasSkill2 = Boolean(d.skill2Name.trim() || d.skill2Val.trim() || d.skill2Desc.trim());
    const footerText = d.footer.trim();

    const collectorH = 34 * s;
    const collectorY = H - 56 * s - collectorH;
    const footerStripH = footerText ? 44 * s : 0;
    const footerStripY = collectorY - 10 * s - footerStripH;

    if (hasSkill1 || hasSkill2) {
      const panelPadX = 26 * s;
      const panelPadY = 20 * s;
      const innerW = barW - panelPadX * 2;
      const namePx = Math.round(35 * s * clamp(fontScale, 0.65, 1.35));
      const valPx = Math.round(37 * s * clamp(fontScale, 0.65, 1.35));
      const descPx = Math.round(25 * s * fontScale);
      const descLineH = Math.round(descPx * 1.36);

      const descOpts = {
        ...mdCommon,
        maxWidth: innerW - 4 * s,
        fontSize: descPx,
        lineHeight: descLineH,
        fontWeight: subWeight,
        maxLines: 3
      };

      const d1H = d.skill1Desc.trim() ? measureMarkdownBlockHeight(ctx, d.skill1Desc.trim(), descOpts) : 0;
      const d2H = d.skill2Desc.trim() ? measureMarkdownBlockHeight(ctx, d.skill2Desc.trim(), descOpts) : 0;

      const rowHeadH = Math.round(46 * s * clamp(fontScale, 0.72, 1.25));
      const s1H = hasSkill1 ? rowHeadH + (d1H ? d1H + 8 * s : 0) : 0;
      const s2H = hasSkill2 ? rowHeadH + (d2H ? d2H + 8 * s : 0) : 0;
      const dividerH = hasSkill1 && hasSkill2 ? 20 * s : 0;
      const panelH = Math.min(H * 0.44, panelPadY * 2 + s1H + dividerH + s2H);
      const panelY = (footerText ? footerStripY - 12 * s : collectorY - 14 * s) - panelH;

      fillCardPlate(ctx, padX, panelY, barW, panelH, 18 * s, bgColor, bgAlpha);
      ctx.strokeStyle = resolveCanvasColor(ctx, accent, padX, panelY, padX + barW, panelY + panelH);
      ctx.lineWidth = 2.1 * s;
      roundRect(ctx, padX, panelY, barW, panelH, 18 * s);
      ctx.stroke();

      let curY = panelY + panelPadY;
      const innerL = padX + panelPadX;
      const innerR = padX + barW - panelPadX;
      const panelBottom = panelY + panelH - panelPadY;

      const drawPipRow = (x, cy, count) => {
        if (count <= 0) return x;
        const r = 10.5 * s;
        for (let i = 0; i < count; i++) {
          drawStarPip(ctx, x + r + i * (r * 2.38), cy, r, accent, s);
        }
        return x + count * (r * 2.38) + 12 * s;
      };

      const renderSkillBlock = (name, costRaw, val, desc, valColor, maxDescH) => {
        const rowCy = curY + rowHeadH * 0.48;
        const pips = parsePipCount(costRaw, 5);
        const nameX = drawPipRow(innerL, rowCy, pips);
        let maxNameW = innerR - nameX - 12 * s;

        if (val.trim()) {
          const vw = drawMarkdownLine(ctx, val.trim(), innerR, rowCy, {
            ...mdCommon,
            fontSize: valPx,
            fontWeight: 800,
            align: 'right',
            maxWidth: barW * 0.28,
            color: valColor
          });
          maxNameW -= vw + 14 * s;
        }

        if (name.trim()) {
          const fitSz = fitMarkdownLineSize(ctx, name.trim(), namePx, 18 * s, Math.max(90 * s, maxNameW), {
            fontWeight: weight,
            fontFamily: font
          });
          drawMarkdownLine(ctx, name.trim(), nameX, rowCy, {
            ...mdCommon,
            fontSize: fitSz,
            fontWeight: weight,
            align: 'left',
            maxWidth: Math.max(90 * s, maxNameW),
            color: safeTitleColor
          });
        }

        curY += rowHeadH;
        if (desc.trim() && maxDescH > 16 * s) {
          const drawnH = drawMarkdownBlock(ctx, desc.trim(), innerL + 2 * s, curY + 2 * s, {
            ...descOpts,
            maxHeight: maxDescH,
            color: plate.bodyInk,
            mutedColor: plate.mutedInk
          });
          curY += drawnH + 8 * s;
        }
      };

      if (hasSkill1) {
        const reserve2 = hasSkill2 ? dividerH + rowHeadH + (d2H ? Math.min(d2H, descLineH * 2) + 8 * s : 0) : 0;
        const maxD1 = Math.max(descLineH, panelBottom - curY - rowHeadH - reserve2);
        renderSkillBlock(d.skill1Name, d.skill1Cost, d.skill1Val, d.skill1Desc, accent, maxD1);
      }

      if (hasSkill1 && hasSkill2) {
        const divY = curY + 9 * s;
        ctx.strokeStyle = plate.divider;
        ctx.lineWidth = 1.4 * s;
        ctx.beginPath();
        ctx.moveTo(innerL, divY);
        ctx.lineTo(innerR, divY);
        ctx.stroke();
        curY += dividerH;
      }

      if (hasSkill2) {
        const maxD2 = Math.max(descLineH, panelBottom - curY - rowHeadH);
        renderSkillBlock(d.skill2Name, d.skill2Cost, d.skill2Val, d.skill2Desc, subtitleColor, maxD2);
      }
    }

    // 3. Segmented Battle Status Strip
    if (footerText) {
      fillCardPlate(ctx, padX, footerStripY, barW, footerStripH, 12 * s, bgColor, Math.min(1, bgAlpha + 0.06));
      ctx.strokeStyle = plate.subtleBorder;
      ctx.lineWidth = 1.4 * s;
      roundRect(ctx, padX, footerStripY, barW, footerStripH, 12 * s);
      ctx.stroke();

      const segs = footerText
        .split(/[|｜]/)
        .map((t) => t.trim())
        .filter(Boolean);
      const count = Math.max(1, segs.length);
      const colW = (barW - 24 * s) / count;
      const stripCy = footerStripY + footerStripH / 2;
      const stripPx = Math.round(22 * s * clamp(fontScale, 0.72, 1.18));
      for (let i = 0; i < count; i++) {
        const cx = padX + 12 * s + colW * (i + 0.5);
        if (i > 0) {
          const dx = padX + 12 * s + colW * i;
          ctx.strokeStyle = plate.divider;
          ctx.lineWidth = 1.3 * s;
          ctx.beginPath();
          ctx.moveTo(dx, footerStripY + 10 * s);
          ctx.lineTo(dx, footerStripY + footerStripH - 10 * s);
          ctx.stroke();
        }
        drawMarkdownLine(ctx, segs[i], cx, stripCy, {
          ...mdCommon,
          fontSize: stripPx,
          fontWeight: 600,
          align: 'center',
          maxWidth: colW - 14 * s,
          color: plate.bodyInk
        });
      }
    }

    // 4. Collector Micro-Footer
    if (rarity || subtitle || edition) {
      const cy = collectorY + collectorH / 2;
      fillCardPlate(ctx, padX, collectorY, barW, collectorH, 10 * s, bgColor, bgAlpha * 0.72);
      if (rarity) {
        drawMarkdownLine(ctx, rarity, padX + 16 * s, cy, {
          ...mdCommon,
          fontSize: Math.round(20 * s),
          fontWeight: 800,
          align: 'left',
          maxWidth: barW * 0.24,
          color: rarityColor
        });
      }
      if (subtitle) {
        drawMarkdownLine(ctx, subtitle.toUpperCase(), W / 2, cy, {
          ...mdCommon,
          fontSize: Math.round(18 * s),
          fontWeight: 600,
          align: 'center',
          maxWidth: barW * 0.44,
          color: plate.mutedInk
        });
      }
      if (edition) {
        drawMarkdownLine(ctx, edition, W - padX - 16 * s, cy, {
          ...mdCommon,
          fontSize: Math.round(19 * s),
          fontWeight: 700,
          fontFamily: monoFont,
          align: 'right',
          maxWidth: barW * 0.30,
          color: safeEditionColor
        });
      }
    }
    return;
  }

  if (style === 'tcg-yugioh') {
    const d = tcg.yugioh;

    // 1. Top Beveled Nameplate Box + Customizable Jewel Attribute Orb
    const headY = 52 * s;
    const headH = 74 * s;
    fillCardPlate(ctx, padX, headY, barW, headH, 10 * s, bgColor, Math.min(1, bgAlpha + 0.12));
    ctx.strokeStyle = resolveCanvasColor(ctx, accent, padX, headY, padX + barW, headY + headH);
    ctx.lineWidth = 2.8 * s;
    roundRect(ctx, padX, headY, barW, headH, 10 * s);
    ctx.stroke();

    ctx.strokeStyle = plate.innerRim;
    ctx.lineWidth = 1.2 * s;
    roundRect(ctx, padX + 6 * s, headY + 6 * s, barW - 12 * s, headH - 12 * s, 6 * s);
    ctx.stroke();

    const headCy = headY + headH / 2;
    let titleMaxW = barW - 44 * s;
    const attrText = d.attr.trim();
    if (attrText) {
      const orbR = 25 * s;
      const orbCx = padX + barW - 15 * s - orbR;
      const orbGrad = ctx.createRadialGradient(orbCx - orbR * 0.32, headCy - orbR * 0.34, orbR * 0.08, orbCx, headCy, orbR);
      orbGrad.addColorStop(0, shadeHex(attrColor, 0.72));
      orbGrad.addColorStop(0.45, getRepresentativeHex(attrColor, '#D83F31'));
      orbGrad.addColorStop(1, shadeHex(attrColor, -0.58));

      ctx.save();
      ctx.beginPath();
      ctx.arc(orbCx, headCy, orbR, 0, Math.PI * 2);
      ctx.fillStyle = orbGrad;
      ctx.fill();
      ctx.strokeStyle = resolveCanvasColor(ctx, accent, orbCx - orbR, headCy - orbR, orbCx + orbR, headCy + orbR);
      ctx.lineWidth = 2.4 * s;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(orbCx, headCy, orbR - 3.2 * s, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 1.0 * s;
      ctx.stroke();

      const attrIsLight = isFillColorLight(attrColor);
      ctx.shadowColor = attrIsLight ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 4 * s;
      drawMarkdownLine(ctx, attrText.slice(0, 2), orbCx, headCy + 1 * s, {
        ...mdCommon,
        fontSize: Math.round(25 * s),
        fontWeight: 900,
        align: 'center',
        maxWidth: orbR * 1.62,
        color: attrIsLight ? '#12151E' : '#FFFFFF'
      });
      ctx.restore();

      titleMaxW -= orbR * 2 + 24 * s;
    }

    if (title) {
      const tWeight = Math.min(900, Math.max(700, weight));
      const tSz = fitMarkdownLineSize(ctx, title, 40 * s, 24 * s, Math.max(120 * s, titleMaxW), {
        fontWeight: tWeight,
        fontFamily: font
      });
      ctx.save();
      ctx.shadowColor = plate.textShadow;
      ctx.shadowBlur = 8 * s;
      drawMarkdownLine(ctx, title, padX + 20 * s, headCy, {
        ...mdCommon,
        fontSize: tSz,
        fontWeight: tWeight,
        align: 'left',
        maxWidth: Math.max(120 * s, titleMaxW),
        color: safeTitleColor
      });
      ctx.restore();
    }

    // 2. Numeric Level Star Medallions (0–12, synced to `attrColor` & flush-aligned to padX+barW!)
    const starCount = parsePipCount(d.stars, 12);
    if (starCount > 0) {
      const starCy = 156 * s;
      const r = 15 * s;
      const step = r * 2.26;
      const startX = padX + barW - r;
      const attrIsLight = isFillColorLight(attrColor);
      for (let i = 0; i < starCount; i++) {
        const sx = startX - i * step;
        const sg = ctx.createRadialGradient(sx - r * 0.28, starCy - r * 0.28, r * 0.08, sx, starCy, r);
        sg.addColorStop(0, shadeHex(attrColor, 0.70));
        sg.addColorStop(0.50, getRepresentativeHex(attrColor, '#D83F31'));
        sg.addColorStop(1, shadeHex(attrColor, -0.58));
        ctx.beginPath();
        ctx.arc(sx, starCy, r, 0, Math.PI * 2);
        ctx.fillStyle = sg;
        ctx.fill();
        ctx.strokeStyle = resolveCanvasColor(ctx, accent, sx - r, starCy - r, sx + r, starCy + r);
        ctx.lineWidth = 1.6 * s;
        ctx.stroke();

        ctx.save();
        ctx.font = `700 ${Math.round(18 * s)}px ${font}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = attrIsLight ? '#151924' : '#FFF7D6';
        ctx.fillText('★', sx, starCy + 1 * s);
        ctx.restore();
      }
    }

    // 3. Bottom Effect / Lore Box (Markdown-powered!)
    const { boxH, boxY } = computeYugiohBoxLayout(H, s, fontScale);
    fillCardPlate(ctx, padX, boxY, barW, boxH, 10 * s, bgColor, Math.min(1, bgAlpha + 0.12));

    ctx.strokeStyle = resolveCanvasColor(ctx, accent, padX, boxY, padX + barW, boxY + boxH);
    ctx.lineWidth = 3.0 * s;
    roundRect(ctx, padX, boxY, barW, boxH, 10 * s);
    ctx.stroke();

    ctx.strokeStyle = plate.innerRim;
    ctx.lineWidth = 1.2 * s;
    roundRect(ctx, padX + 7 * s, boxY + 7 * s, barW - 14 * s, boxH - 14 * s, 6 * s);
    ctx.stroke();

    const innerL = padX + 24 * s;
    const innerR = padX + barW - 24 * s;
    const innerW = innerR - innerL;
    let textTop = boxY + 20 * s;

    const typeLine = d.typeLine.trim();
    if (typeLine) {
      const typePx = Math.round(28 * s * clamp(fontScale, 0.65, 1.35));
      drawMarkdownLine(ctx, typeLine, innerL, textTop, {
        ...mdCommon,
        fontSize: typePx,
        fontWeight: 800,
        align: 'left',
        baseline: 'top',
        maxWidth: innerW,
        color: subtitleColor
      });
      textTop += Math.round(typePx * 1.38);
    }

    const atk = d.atk.trim();
    const def = d.def.trim();
    const hasStats = Boolean(atk || def);
    const statBarH = hasStats ? 52 * s : 14 * s;
    const textAvailH = Math.max(44 * s, boxY + boxH - statBarH - textTop - 6 * s);

    if (d.effectText.trim()) {
      const descPx = Math.round(26 * s * fontScale);
      const lineH = Math.round(descPx * 1.36);
      drawMarkdownBlock(ctx, d.effectText.trim(), innerL, textTop, {
        ...mdCommon,
        maxWidth: innerW,
        maxHeight: textAvailH,
        fontSize: descPx,
        lineHeight: lineH,
        fontWeight: subWeight,
        color: plate.bodyInk,
        mutedColor: plate.mutedInk
      });
    }

    if (hasStats) {
      const divY = boxY + boxH - 52 * s;
      ctx.save();
      ctx.strokeStyle = resolveCanvasColor(ctx, accent, innerL, divY, innerR, divY + 2);
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      ctx.moveTo(innerL, divY);
      ctx.lineTo(innerR, divY);
      ctx.stroke();
      ctx.restore();

      const statParts = [];
      if (atk) statParts.push(`ATK / ${atk}`);
      if (def) statParts.push(`DEF / ${def}`);
      drawMarkdownLine(ctx, statParts.join('     '), innerR, divY + 25 * s, {
        ...mdCommon,
        fontSize: Math.round(26 * s * clamp(fontScale, 0.72, 1.18)),
        fontWeight: 800,
        fontFamily: monoFont,
        align: 'right',
        maxWidth: innerW,
        color: safeTitleColor
      });
    }

    // 4. Collector Footer + Holographic Corner Square
    const footH = 30 * s;
    const footY = H - 56 * s - footH;
    const footCy = footY + footH / 2;
    fillCardPlate(ctx, padX, footY, barW, footH, 8 * s, bgColor, bgAlpha * 0.65);

    if (edition) {
      drawMarkdownLine(ctx, edition, padX + 12 * s, footCy, {
        ...mdCommon,
        fontSize: Math.round(19 * s),
        fontWeight: 700,
        fontFamily: monoFont,
        align: 'left',
        maxWidth: barW * 0.45,
        color: safeEditionColor
      });
    }

    const sealSz = 22 * s;
    const sealX = padX + barW - 10 * s - sealSz;
    const sealY = footCy - sealSz / 2;
    const sealGrad = ctx.createLinearGradient(sealX, sealY, sealX + sealSz, sealY + sealSz);
    sealGrad.addColorStop(0, '#FFF6CC');
    sealGrad.addColorStop(0.5, getRepresentativeHex(accent, '#F5B971'));
    sealGrad.addColorStop(1, shadeHex(accent, -0.35));
    ctx.fillStyle = sealGrad;
    ctx.fillRect(sealX, sealY, sealSz, sealSz);
    ctx.strokeStyle = 'rgba(255,255,255,0.70)';
    ctx.lineWidth = 1.2 * s;
    ctx.strokeRect(sealX + 3 * s, sealY + 3 * s, sealSz - 6 * s, sealSz - 6 * s);

    if (rarity) {
      drawMarkdownLine(ctx, rarity, sealX - 12 * s, footCy, {
        ...mdCommon,
        fontSize: Math.round(20 * s),
        fontWeight: 800,
        align: 'right',
        maxWidth: barW * 0.30,
        color: rarityColor
      });
    }
    return;
  }

  if (style === 'tcg-mtg') {
    const d = tcg.mtg;

    // 1. Top Rounded Title Bar + Mana/Cost Capsule
    const headY = 52 * s;
    const headH = 68 * s;
    fillCardPlate(ctx, padX, headY, barW, headH, 14 * s, bgColor, Math.min(1, bgAlpha + 0.08));
    ctx.strokeStyle = resolveCanvasColor(ctx, accent, padX, headY, padX + barW, headY + headH);
    ctx.lineWidth = 2.4 * s;
    roundRect(ctx, padX, headY, barW, headH, 14 * s);
    ctx.stroke();

    const headCy = headY + headH / 2;
    let rightLimit = padX + barW - 18 * s;
    const costStr = d.cost.trim();
    if (costStr) {
      const costPx = Math.round(23 * s);
      const cw = Math.min(
        measureMarkdownLineWidth(ctx, costStr, { fontSize: costPx, fontWeight: 800, fontFamily: font }) + 26 * s,
        barW * 0.34
      );
      const ch = 40 * s;
      const cx = rightLimit - cw;
      const cy = headCy - ch / 2;
      ctx.fillStyle = plate.pillFill;
      roundRect(ctx, cx, cy, cw, ch, 20 * s);
      ctx.fill();
      ctx.strokeStyle = resolveCanvasColor(ctx, accent, cx, cy, cx + cw, cy + ch);
      ctx.lineWidth = 1.6 * s;
      ctx.stroke();
      drawMarkdownLine(ctx, costStr, cx + cw / 2, headCy + 0.5 * s, {
        ...mdCommon,
        fontSize: costPx,
        fontWeight: 800,
        align: 'center',
        maxWidth: cw - 14 * s,
        color: accent
      });
      rightLimit = cx - 16 * s;
    }

    if (title) {
      const availW = Math.max(120 * s, rightLimit - (padX + 22 * s));
      const tWeight = Math.min(900, Math.max(700, weight));
      const tSz = fitMarkdownLineSize(ctx, title, 38 * s, 24 * s, availW, { fontWeight: tWeight, fontFamily: font });
      ctx.save();
      ctx.shadowColor = plate.textShadow;
      ctx.shadowBlur = 8 * s;
      drawMarkdownLine(ctx, title, padX + 22 * s, headCy, {
        ...mdCommon,
        fontSize: tSz,
        fontWeight: tWeight,
        align: 'left',
        maxWidth: availW,
        color: safeTitleColor
      });
      ctx.restore();
    }

    // 2. Unified Type Ribbon + Rules Box Chamber (identical width padX..padX+barW)
    const footH = 30 * s;
    const footY = H - 56 * s - footH;
    const ptStr = d.pt.trim();
    const rulesH = Math.min(H * 0.28, Math.max(175 * s, Math.round((244 + (fontScale - 1) * 68) * s)));
    const typeH = 54 * s;
    const totalBoxH = typeH + rulesH;
    const typeY = footY - (ptStr ? 26 * s : 14 * s) - totalBoxH;
    const rulesY = typeY + typeH;

    fillCardPlate(ctx, padX, typeY, barW, typeH, [14 * s, 14 * s, 0, 0], bgColor, Math.min(1, bgAlpha + 0.14));
    fillCardPlate(ctx, padX, rulesY, barW, rulesH, [0, 0, 14 * s, 14 * s], bgColor, bgAlpha);

    const boxAccent = resolveCanvasColor(ctx, accent, padX, typeY, padX + barW, typeY + totalBoxH);
    ctx.strokeStyle = boxAccent;
    ctx.lineWidth = 2.4 * s;
    roundRect(ctx, padX, typeY, barW, totalBoxH, 14 * s);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(padX, rulesY);
    ctx.lineTo(padX + barW, rulesY);
    ctx.strokeStyle = boxAccent;
    ctx.lineWidth = 2.0 * s;
    ctx.stroke();

    ctx.strokeStyle = plate.innerRim;
    ctx.lineWidth = 1.1 * s;
    ctx.beginPath();
    ctx.moveTo(padX + 14 * s, typeY + 3.5 * s);
    ctx.lineTo(padX + barW - 14 * s, typeY + 3.5 * s);
    ctx.stroke();

    const typeCy = typeY + typeH / 2;
    let typeRight = padX + barW - 18 * s;
    if (rarity) {
      const rPx = Math.round(21 * s);
      const rw = Math.min(
        measureMarkdownLineWidth(ctx, rarity, { fontSize: rPx, fontWeight: 800, fontFamily: font }) + 22 * s,
        barW * 0.24
      );
      const rh = 34 * s;
      const rx = typeRight - rw;
      const ry = typeCy - rh / 2;
      ctx.fillStyle = plate.pillFill;
      roundRect(ctx, rx, ry, rw, rh, 8 * s);
      ctx.fill();
      ctx.strokeStyle = resolveCanvasColor(ctx, rarityColor, rx, ry, rx + rw, ry + rh);
      ctx.lineWidth = 1.6 * s;
      ctx.stroke();
      drawMarkdownLine(ctx, rarity, rx + rw / 2, typeCy, {
        ...mdCommon,
        fontSize: rPx,
        fontWeight: 800,
        align: 'center',
        maxWidth: rw - 10 * s,
        color: rarityColor
      });
      typeRight = rx - 14 * s;
    }

    if (d.typeLine.trim()) {
      const availW = Math.max(120 * s, typeRight - (padX + 20 * s));
      const tWeight = Math.min(800, weight);
      const fitSz = fitMarkdownLineSize(ctx, d.typeLine.trim(), 27 * s * clamp(fontScale, 0.72, 1.18), 16 * s, availW, {
        fontWeight: tWeight,
        fontFamily: font
      });
      drawMarkdownLine(ctx, d.typeLine.trim(), padX + 20 * s, typeCy, {
        ...mdCommon,
        fontSize: fitSz,
        fontWeight: tWeight,
        align: 'left',
        maxWidth: availW,
        color: subtitleColor
      });
    }

    // Rules + Flavor Quote Markdown block
    if (d.rulesText.trim()) {
      const innerL = padX + 24 * s;
      const innerW = barW - 48 * s;
      const basePx = Math.round(26 * s * fontScale);
      const lineH = Math.round(basePx * 1.36);
      const bottomPad = ptStr ? 42 * s : 20 * s;
      drawMarkdownBlock(ctx, d.rulesText.trim(), innerL, rulesY + 20 * s, {
        ...mdCommon,
        maxWidth: innerW,
        maxHeight: Math.max(40 * s, rulesH - 22 * s - bottomPad),
        fontSize: basePx,
        lineHeight: lineH,
        fontWeight: subWeight,
        color: plate.bodyInk,
        mutedColor: plate.mutedInk,
        autoQuoteQuotes: true
      });
    }

    // 3. Flush-Aligned Overlapping P/T Plaque
    if (ptStr) {
      const ptPx = Math.round(32 * s * clamp(fontScale, 0.75, 1.18));
      const ptW = Math.max(
        152 * s,
        Math.min(230 * s, measureMarkdownLineWidth(ctx, ptStr, { fontSize: ptPx, fontWeight: 800, fontFamily: monoFont }) + 52 * s)
      );
      const ptH = 56 * s;
      const ptX = padX + barW - ptW;
      const ptY = rulesY + rulesH - ptH * 0.56;

      fillCardPlate(ctx, ptX, ptY, ptW, ptH, 12 * s, bgColor, Math.min(1, Math.max(0.86, bgAlpha + 0.2)));
      ctx.strokeStyle = resolveCanvasColor(ctx, accent, ptX, ptY, ptX + ptW, ptY + ptH);
      ctx.lineWidth = 2.6 * s;
      roundRect(ctx, ptX, ptY, ptW, ptH, 12 * s);
      ctx.stroke();

      ctx.strokeStyle = plate.innerRim;
      ctx.lineWidth = 1.1 * s;
      roundRect(ctx, ptX + 4.5 * s, ptY + 4.5 * s, ptW - 9 * s, ptH - 9 * s, 8 * s);
      ctx.stroke();

      drawMarkdownLine(ctx, ptStr, ptX + ptW / 2, ptY + ptH / 2 + 1 * s, {
        ...mdCommon,
        fontSize: ptPx,
        fontWeight: 800,
        fontFamily: monoFont,
        align: 'center',
        maxWidth: ptW - 22 * s,
        color: safeTitleColor
      });
    }

    // 4. Bottom Collector Strip
    const leftMeta = [edition, subtitle].filter(Boolean).join('  ·  ');
    if (leftMeta) {
      const footW = ptStr ? barW - 170 * s : barW;
      const footCy = footY + footH / 2;
      fillCardPlate(ctx, padX, footY, footW, footH, 8 * s, bgColor, bgAlpha * 0.65);
      drawMarkdownLine(ctx, leftMeta, padX + 12 * s, footCy, {
        ...mdCommon,
        fontSize: Math.round(18 * s),
        fontWeight: 600,
        fontFamily: monoFont,
        align: 'left',
        maxWidth: footW - 24 * s,
        color: safeEditionColor
      });
    }
    return;
  }

  if (style === 'tcg-dossier') {
    const d = tcg.dossier;

    // 1. Sleek Translucent Top Archive Strip
    const topY = 52 * s;
    const topH = 54 * s;
    const topCy = topY + topH / 2;
    if (rarity || d.tag.trim() || edition) {
      fillCardPlate(ctx, padX, topY, barW, topH, 12 * s, bgColor, bgAlpha * 0.80);
      ctx.strokeStyle = plate.subtleBorder;
      ctx.lineWidth = 1.4 * s;
      roundRect(ctx, padX, topY, barW, topH, 12 * s);
      ctx.stroke();
    }

    let leftX = padX + 14 * s;
    if (rarity) {
      const rPx = Math.round(21 * s);
      const rw = Math.min(
        measureMarkdownLineWidth(ctx, rarity, { fontSize: rPx, fontWeight: 800, fontFamily: font }) + 22 * s,
        barW * 0.24
      );
      const rh = 34 * s;
      const ry = topCy - rh / 2;
      ctx.fillStyle = plate.pillFill;
      roundRect(ctx, leftX, ry, rw, rh, 7 * s);
      ctx.fill();
      ctx.strokeStyle = resolveCanvasColor(ctx, rarityColor, leftX, ry, leftX + rw, ry + rh);
      ctx.lineWidth = 1.8 * s;
      ctx.stroke();
      drawMarkdownLine(ctx, rarity, leftX + rw / 2, topCy, {
        ...mdCommon,
        fontSize: rPx,
        fontWeight: 800,
        align: 'center',
        maxWidth: rw - 10 * s,
        color: rarityColor
      });
      leftX += rw + 14 * s;
    }

    if (d.tag.trim()) {
      const maxTagW = Math.max(100 * s, padX + barW - 200 * s - leftX);
      drawMarkdownLine(ctx, d.tag.trim().toUpperCase(), leftX, topCy, {
        ...mdCommon,
        fontSize: Math.round(19 * s),
        fontWeight: 700,
        fontFamily: monoFont,
        align: 'left',
        maxWidth: maxTagW,
        color: subtitleColor
      });
    }

    if (edition) {
      drawMarkdownLine(ctx, edition, padX + barW - 14 * s, topCy, {
        ...mdCommon,
        fontSize: Math.round(20 * s),
        fontWeight: 700,
        fontFamily: monoFont,
        align: 'right',
        maxWidth: barW * 0.34,
        color: safeEditionColor
      });
    }

    // 2. Bottom Architectural Dossier Glass Panel
    const stats = [
      [d.stat1Label.trim(), d.stat1Val.trim()],
      [d.stat2Label.trim(), d.stat2Val.trim()],
      [d.stat3Label.trim(), d.stat3Val.trim()]
    ].filter(([l, v]) => l || v);

    const innerL = padX + 26 * s;
    const innerW = barW - 52 * s;
    const hasHeader = Boolean(title || subtitle);
    const bioPx = Math.round(25 * s * fontScale);
    const bioLineH = Math.round(bioPx * 1.36);
    const bioOpts = {
      ...mdCommon,
      maxWidth: innerW,
      fontSize: bioPx,
      lineHeight: bioLineH,
      fontWeight: subWeight,
      maxLines: 3
    };
    const bioH = d.bio.trim() ? measureMarkdownBlockHeight(ctx, d.bio.trim(), bioOpts) : 0;

    const headBlockH = hasHeader ? (title && subtitle ? 92 * s : 60 * s) : 0;
    const bioBlockH = bioH ? bioH + 16 * s : 0;
    const statsBlockH = stats.length ? Math.round(88 * s * clamp(fontScale, 0.78, 1.2)) : 0;
    const panelH = Math.min(H * 0.42, 44 * s + headBlockH + bioBlockH + statsBlockH);
    const panelY = H - panelH - 54 * s;

    fillCardPlate(ctx, padX, panelY, barW, panelH, 18 * s, bgColor, bgAlpha);
    ctx.strokeStyle = plate.subtleBorder;
    ctx.lineWidth = 1.6 * s;
    roundRect(ctx, padX, panelY, barW, panelH, 18 * s);
    ctx.stroke();

    ctx.fillStyle = resolveCanvasColor(ctx, accent, padX + 24 * s, panelY, padX + barW - 24 * s, panelY + 5 * s);
    roundRect(ctx, padX + 24 * s, panelY + 1 * s, barW - 48 * s, 4 * s, 2 * s);
    ctx.fill();

    let curY = panelY + 24 * s;

    if (title) {
      const tSz = fitMarkdownLineSize(ctx, title, 46 * s, 26 * s, innerW, { fontWeight: weight, fontFamily: font });
      drawMarkdownLine(ctx, title, innerL, curY, {
        ...mdCommon,
        fontSize: tSz,
        fontWeight: weight,
        align: 'left',
        baseline: 'top',
        maxWidth: innerW,
        color: safeTitleColor
      });
      curY += 54 * s;
    }

    if (subtitle) {
      drawMarkdownLine(ctx, subtitle.toUpperCase(), innerL, curY, {
        ...mdCommon,
        fontSize: Math.round(21 * s),
        fontWeight: 600,
        fontFamily: monoFont,
        align: 'left',
        baseline: 'top',
        maxWidth: innerW,
        color: subtitleColor
      });
      curY += 34 * s;
    }

    if (d.bio.trim()) {
      const maxBioH = Math.max(bioLineH, panelY + panelH - statsBlockH - curY - 12 * s);
      const drawnH = drawMarkdownBlock(ctx, d.bio.trim(), innerL, curY + 2 * s, {
        ...bioOpts,
        maxHeight: maxBioH,
        color: plate.bodyInk,
        mutedColor: plate.mutedInk
      });
      curY += drawnH + 14 * s;
    }

    if (stats.length) {
      const gridY = panelY + panelH - statsBlockH;
      ctx.strokeStyle = plate.divider;
      ctx.lineWidth = 1.4 * s;
      ctx.beginPath();
      ctx.moveTo(innerL, gridY);
      ctx.lineTo(innerL + innerW, gridY);
      ctx.stroke();

      const colW = innerW / stats.length;
      const lblPx = Math.round(19 * s * clamp(fontScale, 0.74, 1.18));
      const valPx = Math.round(27 * s * clamp(fontScale, 0.72, 1.22));
      for (let i = 0; i < stats.length; i++) {
        const [lbl, val] = stats[i];
        const cx = innerL + i * colW;
        if (i > 0) {
          ctx.strokeStyle = plate.divider;
          ctx.lineWidth = 1.2 * s;
          ctx.beginPath();
          ctx.moveTo(cx, gridY + 14 * s);
          ctx.lineTo(cx, gridY + statsBlockH - 14 * s);
          ctx.stroke();
        }
        const pad = i > 0 ? 18 * s : 0;
        const cellW = colW - pad - 12 * s;
        if (lbl) {
          ctx.fillStyle = resolveCanvasColor(ctx, accent, cx + pad, gridY + 18 * s, cx + pad + 8 * s, gridY + 26 * s);
          ctx.fillRect(cx + pad, gridY + 19 * s, 6 * s, 6 * s);

          drawMarkdownLine(ctx, lbl, cx + pad + 12 * s, gridY + 13 * s, {
            ...mdCommon,
            fontSize: lblPx,
            fontWeight: 600,
            align: 'left',
            baseline: 'top',
            maxWidth: cellW - 12 * s,
            color: plate.mutedInk
          });
        }
        if (val) {
          const vSz = fitMarkdownLineSize(ctx, val, valPx, 16 * s, Math.max(60 * s, cellW), {
            fontWeight: 800,
            fontFamily: font
          });
          drawMarkdownLine(ctx, val, cx + pad, gridY + 41 * s, {
            ...mdCommon,
            fontSize: vSz,
            fontWeight: 800,
            align: 'left',
            baseline: 'top',
            maxWidth: Math.max(60 * s, cellW),
            color: i === 0 ? accent : safeTitleColor
          });
        }
      }
    }
  }
}
