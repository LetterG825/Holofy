/**
 * Front Frame & Typography Canvas Renderers (with re-exports for card-back & image-ops).
 */
import { CARD_W, CARD_H, drawDiamond, roundRect } from './image-ops.js';
import { resolveCanvasColor } from './color-fill.js';
import {
  drawMarkdownLine,
  fitMarkdownLineSize,
  measureMarkdownLineWidth
} from './markdown-canvas.js';
import {
  createDefaultTcgData,
  isTcgFrameStyle,
  mergeTcgData,
  renderTcgFrameLayer,
  renderTcgTypographyLayer
} from './tcg-frames.js';

export { createDefaultTcgData, isTcgFrameStyle, mergeTcgData };

export { renderBackCanvas } from './card-back.js';
export {
  computeSmartSubjectPlacement,
  computeSubjectSafeMargins,
  extractLineartCanvas,
  inspectImageAlpha,
  normalizeImageToCardCanvas,
  renderImageWithPlacement
} from './image-ops.js';

export function renderFrameCanvas(meta, layout = null) {
  const W = layout?.canvasW || CARD_W;
  const H = layout?.canvasH || CARD_H;
  const s = Math.min(W, H) / 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  const style = meta.frameStyle || 'classic';
  if (style === 'none' || style === 'nameplate') return canvas;

  if (isTcgFrameStyle(style)) {
    ctx.save();
    renderTcgFrameLayer(ctx, meta, W, H, s);
    ctx.restore();
    return canvas;
  }

  const accent = meta.accentColor || '#F5D487';
  const accentFill = resolveCanvasColor(ctx, accent, 0, 0, W, H);
  ctx.save();

  if (style === 'classic') {
    const m1 = 42 * s;
    const m2 = 56 * s;
    ctx.strokeStyle = accentFill;
    ctx.lineWidth = 4 * s;
    roundRect(ctx, m1, m1, W - m1 * 2, H - m1 * 2, 34 * s);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 2.0 * s;
    roundRect(ctx, m2, m2, W - m2 * 2, H - m2 * 2, 26 * s);
    ctx.stroke();

    const corners = [
      [m2, m2],
      [W - m2, m2],
      [m2, H - m2],
      [W - m2, H - m2]
    ];
    ctx.fillStyle = accentFill;
    for (const [cx, cy] of corners) drawDiamond(ctx, cx, cy, 8 * s);
  } else if (style === 'minimal') {
    const m = 44 * s;
    ctx.strokeStyle = accentFill;
    ctx.globalAlpha = 0.78;
    ctx.lineWidth = 2.5 * s;
    roundRect(ctx, m, m, W - m * 2, H - m * 2, 30 * s);
    ctx.stroke();
    ctx.globalAlpha = 1.0;
  } else if (style === 'cyber') {
    ctx.strokeStyle = accentFill;
    ctx.lineWidth = 5 * s;
    const m = 48 * s;
    const len = 76 * s;
    const brackets = [
      [m, m + len, m, m, m + len, m],
      [W - m - len, m, W - m, m, W - m, m + len],
      [m, H - m - len, m, H - m, m + len, H - m],
      [W - m - len, H - m, W - m, H - m, W - m, H - m - len]
    ];
    for (const [x1, y1, x2, y2, x3, y3] of brackets) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(m + 96 * s, m);
    ctx.lineTo(W - m - 96 * s, m);
    ctx.moveTo(m + 96 * s, H - m);
    ctx.lineTo(W - m - 96 * s, H - m);
    ctx.stroke();
  } else if (style === 'ornate') {
    const m1 = 40 * s;
    const m2 = 60 * s;
    ctx.strokeStyle = accentFill;
    ctx.lineWidth = 4 * s;
    roundRect(ctx, m1, m1, W - m1 * 2, H - m1 * 2, 36 * s);
    ctx.stroke();

    ctx.lineWidth = 2 * s;
    roundRect(ctx, m2, m2, W - m2 * 2, H - m2 * 2, 22 * s);
    ctx.stroke();

    const r = 46 * s;
    ctx.lineWidth = 2.5 * s;
    const arcs = [
      [m2, m2, 0, Math.PI * 0.5],
      [W - m2, m2, Math.PI * 0.5, Math.PI],
      [W - m2, H - m2, Math.PI, Math.PI * 1.5],
      [m2, H - m2, Math.PI * 1.5, Math.PI * 2]
    ];
    for (const [ax, ay, a0, a1] of arcs) {
      ctx.beginPath();
      ctx.arc(ax, ay, r, a0, a1);
      ctx.stroke();
    }
    ctx.fillStyle = accentFill;
    drawDiamond(ctx, W / 2, m1, 11 * s);
    drawDiamond(ctx, W / 2, H - m1, 11 * s);
    drawDiamond(ctx, m1, H / 2, 9 * s);
    drawDiamond(ctx, W - m1, H / 2, 9 * s);
  } else if (style === 'japanese') {
    const m = 44 * s;
    const ch = 42 * s;
    ctx.strokeStyle = accentFill;
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(m + ch, m);
    ctx.lineTo(W - m - ch, m);
    ctx.lineTo(W - m, m + ch);
    ctx.lineTo(W - m, H - m - ch);
    ctx.lineTo(W - m - ch, H - m);
    ctx.lineTo(m + ch, H - m);
    ctx.lineTo(m, H - m - ch);
    ctx.lineTo(m, m + ch);
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 1.5 * s;
    const m2 = 60 * s;
    roundRect(ctx, m2, m2, W - m2 * 2, H - m2 * 2, 12 * s);
    ctx.stroke();
  } else if (style === 'slab') {
    const m1 = 36 * s;
    const m2 = 56 * s;
    const headH = 110 * s;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3 * s;
    roundRect(ctx, m1, m1, W - m1 * 2, H - m1 * 2, 32 * s);
    ctx.stroke();

    ctx.fillStyle = 'rgba(10, 12, 18, 0.78)';
    roundRect(ctx, m2, m2, W - m2 * 2, headH, 18 * s);
    ctx.fill();
    ctx.strokeStyle = accentFill;
    ctx.lineWidth = 2.5 * s;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2 * s;
    roundRect(ctx, m2, m2 + headH + 18 * s, W - m2 * 2, H - (m2 * 2 + headH + 18 * s), 20 * s);
    ctx.stroke();
  }

  ctx.restore();
  return canvas;
}

export function renderTypographyCanvas(meta, layout = null) {
  const W = layout?.canvasW || CARD_W;
  const H = layout?.canvasH || CARD_H;
  const s = Math.min(W, H) / 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  const style = meta.frameStyle || 'classic';
  if (style === 'none') return canvas;

  if (isTcgFrameStyle(style)) {
    ctx.save();
    renderTcgTypographyLayer(ctx, meta, W, H, s);
    ctx.restore();
    return canvas;
  }

  const title = (meta.title || '').trim();
  const subtitle = (meta.subtitle || '').trim();
  const edition = (meta.edition || '').trim();
  const rarity = (meta.rarity || '').trim();
  const badgeStyle = meta.badgeStyle || 'plain';
  const accent = meta.accentColor || '#F5D487';
  const titleColor = meta.titleColor || '#FFFFFF';
  const subtitleColor = meta.subtitleColor || '#F5B971';
  const rarityColor = meta.rarityColor || '#F5B971';
  const editionColor = meta.editionColor || '#FFFFFF';
  const frontFont =
    meta.frontFont ||
    '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
  const frontWeight = Number(meta.frontWeight) || 500;
  const subWeight = Math.max(300, Math.min(700, frontWeight - 100));

  ctx.save();
  const topY = (style === 'slab' ? 111 : 108) * s;

  if (rarity) {
    ctx.save();
    const rarityWeight = Math.min(900, Math.max(700, frontWeight));
    const rarityPx = Math.round(28 * s);
    const boxPadX = 16 * s;
    const bx = 78 * s;
    const textLeft = bx + boxPadX;
    const maxRarityTextW = Math.max(80 * s, edition ? W * 0.42 - textLeft - boxPadX : W - textLeft * 2);
    const measuredRarityW = Math.min(
      measureMarkdownLineWidth(ctx, rarity, { fontSize: rarityPx, fontWeight: rarityWeight, fontFamily: frontFont }),
      maxRarityTextW
    );
    const textCenterX = textLeft + measuredRarityW / 2;
    const boxW = measuredRarityW + boxPadX * 2;
    const boxH = 46 * s;
    const by = topY - boxH / 2;
    const rarityFill = resolveCanvasColor(ctx, rarityColor, bx, by, bx + boxW, by + boxH);
    const drawRarityMd = (fillCol) =>
      drawMarkdownLine(ctx, rarity, textCenterX, topY, {
        fontSize: rarityPx,
        fontWeight: rarityWeight,
        fontFamily: frontFont,
        align: 'center',
        maxWidth: maxRarityTextW,
        color: fillCol,
        accentColor: accent
      });

    if (badgeStyle === 'plain') {
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 12 * s;
      drawRarityMd(rarityColor);
    } else if (badgeStyle === 'outline') {
      ctx.strokeStyle = rarityFill;
      ctx.lineWidth = 2.2 * s;
      roundRect(ctx, bx, by, boxW, boxH, 9 * s);
      ctx.stroke();
      ctx.shadowColor = 'rgba(0,0,0,0.75)';
      ctx.shadowBlur = 8 * s;
      drawRarityMd(rarityColor);
    } else if (badgeStyle === 'glass') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
      roundRect(ctx, bx, by, boxW, boxH, 10 * s);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.44)';
      ctx.lineWidth = 1.6 * s;
      ctx.stroke();
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 8 * s;
      drawRarityMd(rarityColor);
    } else if (badgeStyle === 'seal') {
      const sealH = 50 * s;
      const sealW = Math.max(boxW + 6 * s, sealH);
      const sx = textCenterX - sealW / 2;
      const sy = topY - sealH / 2;
      const sealFill = resolveCanvasColor(ctx, rarityColor, sx, sy, sx + sealW, sy + sealH);
      ctx.fillStyle = 'rgba(10, 12, 18, 0.36)';
      roundRect(ctx, sx, sy, sealW, sealH, 4 * s);
      ctx.fill();

      ctx.strokeStyle = sealFill;
      ctx.lineWidth = 2.6 * s;
      roundRect(ctx, sx, sy, sealW, sealH, 4 * s);
      ctx.stroke();

      ctx.save();
      ctx.globalAlpha = 0.56;
      ctx.lineWidth = 1.1 * s;
      const ins = 5.2 * s;
      roundRect(ctx, sx + ins, sy + ins, sealW - ins * 2, sealH - ins * 2, 2 * s);
      ctx.stroke();
      ctx.restore();

      const stud = 3.2 * s;
      ctx.fillStyle = sealFill;
      for (const [cx, cy] of [
        [sx + ins, sy + ins],
        [sx + sealW - ins, sy + ins],
        [sx + ins, sy + sealH - ins],
        [sx + sealW - ins, sy + sealH - ins]
      ]) {
        ctx.fillRect(cx - stud / 2, cy - stud / 2, stud, stud);
      }

      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 6 * s;
      drawRarityMd(rarityColor);
    } else {
      ctx.fillStyle = 'rgba(10, 12, 18, 0.74)';
      roundRect(ctx, bx, by, boxW, boxH, 9 * s);
      ctx.fill();
      ctx.strokeStyle = rarityFill;
      ctx.lineWidth = 2.0 * s;
      ctx.stroke();
      drawRarityMd(rarityColor);
    }
    ctx.restore();
  }

  if (edition) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.82)';
    ctx.shadowBlur = 12 * s;
    const edMaxW = W * 0.42;
    const edRight = W - 86 * s;
    drawMarkdownLine(ctx, edition, edRight, topY, {
      fontSize: Math.round(27 * s),
      fontWeight: 700,
      fontFamily: 'ui-monospace, "Cascadia Mono", "Consolas", monospace',
      align: 'right',
      maxWidth: edMaxW,
      color: editionColor,
      accentColor: accent
    });
    ctx.restore();
  }

  if (title || subtitle) {
    const isNameplate = style === 'nameplate';
    const barH = 180 * s;
    const barBottomMargin = 60 * s;
    const barY = H - barBottomMargin - barH;
    const maxTitleW = Math.max(120, W - (isNameplate ? 184 : 156) * s);
    const maxSubW = Math.max(120, W - (isNameplate ? 196 : 168) * s);
    if (isNameplate) {
      const barX = 64 * s;
      const barW = W - 128 * s;
      ctx.save();
      ctx.fillStyle = 'rgba(10, 14, 24, 0.78)';
      roundRect(ctx, barX, barY, barW, barH, 20 * s);
      ctx.fill();
      ctx.strokeStyle = resolveCanvasColor(ctx, accent, barX, barY, barX + barW, barY + barH);
      ctx.lineWidth = 2.6 * s;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 1.2 * s;
      roundRect(ctx, barX + 10 * s, barY + 10 * s, barW - 20 * s, barH - 20 * s, 13 * s);
      ctx.stroke();
      ctx.restore();
    }

    const fitFontSize = (text, basePx, minPx, weight) =>
      fitMarkdownLineSize(ctx, text, basePx * s, minPx * s, maxTitleW, { fontWeight: weight, fontFamily: frontFont });

    const drawCenteredText = (text, colorVal, cy, fontSize, maxW, weight = frontWeight) => {
      drawMarkdownLine(ctx, text, W / 2, cy, {
        fontSize,
        fontWeight: weight,
        fontFamily: frontFont,
        align: 'center',
        maxWidth: maxW,
        color: colorVal,
        accentColor: accent
      });
    };

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.86)';
    ctx.shadowBlur = 16 * s;
    ctx.shadowOffsetY = 3 * s;

    if (isNameplate) {
      const boxCenterY = barY + barH / 2;
      if (title && subtitle) {
        const tSz = fitFontSize(title, title.length > 10 ? 56 : 68, 30, frontWeight);
        drawCenteredText(title, titleColor, boxCenterY - 25 * s, tSz, maxTitleW, frontWeight);

        const sSz = Math.round(25 * s);
        drawCenteredText(subtitle.toUpperCase(), subtitleColor, boxCenterY + 40 * s, sSz, maxSubW, subWeight);
      } else if (title) {
        const tSz = fitFontSize(title, title.length > 10 ? 58 : 70, 30, frontWeight);
        drawCenteredText(title, titleColor, boxCenterY, tSz, maxTitleW, frontWeight);
      } else if (subtitle) {
        const sSz = Math.round(28 * s);
        drawCenteredText(subtitle.toUpperCase(), subtitleColor, boxCenterY, sSz, maxSubW, subWeight);
      }
    } else if (title && subtitle) {
      const tSz = fitFontSize(title, title.length > 10 ? 58 : 72, 32, frontWeight);
      drawCenteredText(title, titleColor, H - 176 * s, tSz, maxTitleW, frontWeight);

      const sSz = Math.round(26 * s);
      drawCenteredText(subtitle.toUpperCase(), subtitleColor, H - 110 * s, sSz, maxSubW, subWeight);
    } else if (title) {
      const tSz = fitFontSize(title, title.length > 10 ? 58 : 72, 32, frontWeight);
      drawCenteredText(title, titleColor, H - 144 * s, tSz, maxTitleW, frontWeight);
    } else if (subtitle) {
      const sSz = Math.round(26 * s);
      drawCenteredText(subtitle.toUpperCase(), subtitleColor, H - 118 * s, sSz, maxSubW, subWeight);
    }
    ctx.restore();
  }

  ctx.restore();
  return canvas;
}
