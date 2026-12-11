/**
 * Card Back Canvas Renderer (custom header, 6 vector/image emblems, inscription & footer).
 */
import {
  CARD_W,
  CARD_H,
  drawCoverOrContain,
  drawDiamond,
  roundRect
} from './image-ops.js';
import { isFillColorLight, resolveCanvasColor } from './color-fill.js';
import { drawMarkdownBlock, drawMarkdownLine, fitMarkdownLineSize } from './markdown-canvas.js';

function strokeChamferRect(ctx, m, W, H, ch) {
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
}

function drawStar4(ctx, cx, cy, rOut, rIn) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? rOut : rIn;
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawBackFrame(ctx, backFrame, backAccent, subtleLine, W, H, s, m1, m2) {
  if (backFrame === 'none') return;
  const accentFill = resolveCanvasColor(ctx, backAccent, m1, m1, W - m1, H - m1);
  ctx.save();
  if (backFrame === 'classic') {
    ctx.strokeStyle = accentFill;
    ctx.lineWidth = 3 * s;
    roundRect(ctx, m1, m1, W - m1 * 2, H - m1 * 2, 30 * s);
    ctx.stroke();
    ctx.strokeStyle = subtleLine;
    ctx.lineWidth = 1.5 * s;
    roundRect(ctx, m2, m2, W - m2 * 2, H - m2 * 2, 22 * s);
    ctx.stroke();
    ctx.fillStyle = accentFill;
    for (const [qx, qy] of [[m2, m2], [W - m2, m2], [m2, H - m2], [W - m2, H - m2]]) {
      drawDiamond(ctx, qx, qy, 7.5 * s);
    }
  } else if (backFrame === 'minimal') {
    const m = 54 * s;
    ctx.strokeStyle = accentFill;
    ctx.globalAlpha = 0.78;
    ctx.lineWidth = 2.5 * s;
    roundRect(ctx, m, m, W - m * 2, H - m * 2, 28 * s);
    ctx.stroke();
  } else if (backFrame === 'cyber') {
    const m = 54 * s, len = 76 * s;
    ctx.strokeStyle = accentFill;
    ctx.lineWidth = 4.5 * s;
    for (const [x1, y1, x2, y2, x3, y3] of [
      [m, m + len, m, m, m + len, m],
      [W - m - len, m, W - m, m, W - m, m + len],
      [m, H - m - len, m, H - m, m + len, H - m],
      [W - m - len, H - m, W - m, H - m, W - m, H - m - len]
    ]) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
    }
    ctx.strokeStyle = subtleLine;
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(m + 96 * s, m); ctx.lineTo(W - m - 96 * s, m);
    ctx.moveTo(m + 96 * s, H - m); ctx.lineTo(W - m - 96 * s, H - m);
    ctx.stroke();
  } else if (backFrame === 'ornate') {
    ctx.strokeStyle = accentFill;
    ctx.lineWidth = 3.5 * s;
    roundRect(ctx, m1, m1, W - m1 * 2, H - m1 * 2, 32 * s);
    ctx.stroke();
    ctx.lineWidth = 1.8 * s;
    roundRect(ctx, m2, m2, W - m2 * 2, H - m2 * 2, 20 * s);
    ctx.stroke();
    ctx.lineWidth = 2.2 * s;
    for (const [ax, ay, a0, a1] of [
      [m2, m2, 0, Math.PI * 0.5], [W - m2, m2, Math.PI * 0.5, Math.PI],
      [W - m2, H - m2, Math.PI, Math.PI * 1.5], [m2, H - m2, Math.PI * 1.5, Math.PI * 2]
    ]) {
      ctx.beginPath(); ctx.arc(ax, ay, 40 * s, a0, a1); ctx.stroke();
    }
    ctx.fillStyle = accentFill;
    for (const [dx, dy, dr] of [[W / 2, m1, 10 * s], [W / 2, H - m1, 10 * s], [m1, H / 2, 8.5 * s], [W - m1, H / 2, 8.5 * s]]) {
      drawDiamond(ctx, dx, dy, dr);
    }
  } else if (backFrame === 'japanese') {
    ctx.strokeStyle = accentFill;
    ctx.lineWidth = 3.5 * s;
    strokeChamferRect(ctx, m1, W, H, 38 * s);
    ctx.strokeStyle = subtleLine;
    ctx.lineWidth = 1.5 * s;
    roundRect(ctx, m2, m2, W - m2 * 2, H - m2 * 2, 12 * s);
    ctx.stroke();
  } else if (backFrame === 'artdeco') {
    ctx.strokeStyle = accentFill;
    ctx.lineWidth = 3.2 * s;
    strokeChamferRect(ctx, m1, W, H, 42 * s);
    ctx.globalAlpha = 0.68;
    ctx.lineWidth = 1.8 * s;
    strokeChamferRect(ctx, m2, W, H, 30 * s);
    ctx.globalAlpha = 1.0;
    ctx.fillStyle = accentFill;
    const inset = m2 + 6 * s;
    for (const [sx, sy] of [[inset, inset], [W - inset, inset], [inset, H - inset], [W - inset, H - inset]]) {
      drawStar4(ctx, sx, sy, 14 * s, 3.8 * s);
    }
    drawStar4(ctx, W / 2, m1, 11 * s, 3.2 * s);
    drawStar4(ctx, W / 2, H - m1, 11 * s, 3.2 * s);
  }
  ctx.restore();
}

export function renderBackCanvas(meta, customEmblemImg = null, layout = null) {
  const W = layout?.canvasW || CARD_W;
  const H = layout?.canvasH || CARD_H;
  const s = Math.min(W, H) / 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  const backAccent = meta.backAccentColor || '#F5B971';
  const backFrame = meta.backFrameStyle || 'classic';
  const backHeader = (meta.backHeader ?? 'ARCHIVE EDITION').trim();
  const title = (meta.title || '').trim();
  const edition = (meta.edition || '').trim();
  const rarity = (meta.rarity || '').trim();
  const desc = (meta.backNote || '').trim();
  const emblem = meta.backEmblem || 'star8';
  const isLightBack = isFillColorLight(meta.backColor || '#0c1220');
  const primaryText = isLightBack ? '#161b26' : '#ffffff';
  const secondaryText = isLightBack ? '#161B26' : '#EBF0FA';
  const subtleLine = isLightBack ? 'rgba(22, 27, 38, 0.22)' : 'rgba(255, 255, 255, 0.24)';
  const backHeaderColor = meta.backHeaderColor || backAccent;
  const backNoteColor = meta.backNoteColor || secondaryText;
  const backFont =
    meta.backFont ||
    '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
  const backWeight = Number(meta.backWeight) || 500;
  const backTitleWeight = Math.min(900, backWeight + 200);

  const m1 = 68 * s;
  const m2 = 88 * s;
  drawBackFrame(ctx, backFrame, backAccent, subtleLine, W, H, s, m1, m2);

  const cx = W / 2;
  const isWide = W > H * 1.1;
  const isSquare = !isWide && W >= H * 0.95;
  const es = isWide ? s * 0.76 : isSquare ? s * 0.78 : s;

  const maxTextW = Math.max(120, W - 220 * s);

  if (backHeader) {
    const hY = m2 + 64 * s;
    drawMarkdownLine(ctx, backHeader, cx, hY, {
      fontSize: Math.round(26 * s),
      fontWeight: Math.min(900, backWeight + 100),
      fontFamily: backFont,
      align: 'center',
      maxWidth: maxTextW,
      color: backHeaderColor,
      accentColor: backAccent,
      isLightSurface: isLightBack
    });
  }

  const cy = isWide ? H * 0.35 : isSquare ? H * 0.335 : H * 0.345;
  const emblemFill = resolveCanvasColor(ctx, backAccent, cx - 152 * es, cy - 152 * es, cx + 152 * es, cy + 152 * es);
  if (emblem === 'custom' && customEmblemImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 148 * es, 0, Math.PI * 2);
    ctx.clip();
    drawCoverOrContain(ctx, customEmblemImg, 296 * es, 296 * es, 'cover', cx - 148 * es, cy - 148 * es);
    ctx.restore();
    ctx.strokeStyle = emblemFill;
    ctx.lineWidth = 3 * es;
    ctx.beginPath();
    ctx.arc(cx, cy, 152 * es, 0, Math.PI * 2);
    ctx.stroke();
  } else if (emblem !== 'none') {
    ctx.save();
    ctx.strokeStyle = emblemFill;
    ctx.fillStyle = emblemFill;

    if (emblem === 'star8') {
      ctx.lineWidth = 3 * es;
      ctx.beginPath();
      ctx.arc(cx, cy, 136 * es, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = subtleLine;
      ctx.lineWidth = 1.5 * es;
      ctx.beginPath();
      ctx.arc(cx, cy, 112 * es, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const r = (i % 2 === 0 ? 78 : 26) * es;
        const ang = (i * Math.PI) / 8 - Math.PI / 2;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    } else if (emblem === 'astrolabe') {
      ctx.lineWidth = 3 * es;
      ctx.beginPath();
      ctx.arc(cx, cy, 142 * es, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2 * es;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 142 * es, 54 * es, Math.PI / 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, cy, 142 * es, 54 * es, -Math.PI / 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 32 * es, 0, Math.PI * 2);
      ctx.fill();
    } else if (emblem === 'diamond') {
      ctx.lineWidth = 3.5 * es;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 135 * es);
      ctx.lineTo(cx + 105 * es, cy);
      ctx.lineTo(cx, cy + 135 * es);
      ctx.lineTo(cx - 105 * es, cy);
      ctx.closePath();
      ctx.stroke();
      drawDiamond(ctx, cx, cy, 52 * es);
    } else if (emblem === 'hexagram') {
      ctx.lineWidth = 3 * es;
      ctx.beginPath();
      ctx.arc(cx, cy, 138 * es, 0, Math.PI * 2);
      ctx.stroke();
      for (const offset of [-Math.PI / 2, Math.PI / 2]) {
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = offset + (i * Math.PI * 2) / 3;
          const px = cx + Math.cos(a) * 110 * es;
          const py = cy + Math.sin(a) * 110 * es;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, 16 * es, 0, Math.PI * 2);
      ctx.fill();
    } else if (emblem === 'ring') {
      ctx.lineWidth = 4 * es;
      ctx.beginPath();
      ctx.arc(cx, cy, 120 * es, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([10 * es, 12 * es]);
      ctx.lineWidth = 2 * es;
      ctx.beginPath();
      ctx.arc(cx, cy, 94 * es, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  const titleY = isWide ? H * 0.62 : isSquare ? H * 0.58 : H * 0.54;
  if (title) {
    const tSize = fitMarkdownLineSize(ctx, title, 54 * s, 28 * s, maxTextW, {
      fontWeight: backTitleWeight,
      fontFamily: backFont
    });
    drawMarkdownLine(ctx, title, cx, titleY - 14 * s, {
      fontSize: tSize,
      fontWeight: backTitleWeight,
      fontFamily: backFont,
      align: 'center',
      maxWidth: maxTextW,
      color: primaryText,
      accentColor: backAccent,
      isLightSurface: isLightBack
    });

    ctx.strokeStyle = resolveCanvasColor(ctx, backAccent, cx - 170 * s, titleY + 34 * s, cx + 170 * s, titleY + 42 * s);
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(cx - 170 * s, titleY + 38 * s);
    ctx.lineTo(cx + 170 * s, titleY + 38 * s);
    ctx.stroke();
  }

  const footer = [rarity, edition].filter(Boolean).join('  ·  ');
  const footerY = H - m2 - 58 * s;

  if (desc) {
    const descW = W - 260 * s;
    const descStartY = titleY + 68 * s;
    const maxDescBottomY = footer ? footerY - 38 * s : H - m2 - 36 * s;
    drawMarkdownBlock(ctx, desc, cx, descStartY, {
      maxWidth: descW,
      maxHeight: Math.max(48 * s, maxDescBottomY - descStartY),
      align: 'center',
      fontSize: Math.round(30 * s),
      lineHeight: Math.round(48 * s),
      fontWeight: backWeight,
      fontFamily: backFont,
      color: backNoteColor,
      mutedColor: isLightBack ? 'rgba(42, 48, 64, 0.72)' : 'rgba(218, 226, 244, 0.76)',
      accentColor: backAccent,
      dividerColor: subtleLine,
      codeBg: isLightBack ? 'rgba(22, 27, 38, 0.08)' : 'rgba(255, 255, 255, 0.14)',
      highlightBg: isLightBack ? 'rgba(217, 152, 46, 0.24)' : 'rgba(245, 185, 113, 0.24)',
      isLightSurface: isLightBack
    });
  }

  if (footer) {
    drawMarkdownLine(ctx, footer, cx, footerY - 6 * s, {
      fontSize: Math.round(25 * s),
      fontWeight: Math.min(900, backWeight + 100),
      fontFamily: backFont,
      align: 'center',
      maxWidth: maxTextW,
      color: backNoteColor,
      accentColor: backAccent,
      isLightSurface: isLightBack
    });
  }

  return canvas;
}
