/**
 * Card Back Canvas Renderer (custom header, 6 vector/image emblems, inscription & footer).
 */
import {
  CARD_W,
  CARD_H,
  drawCoverOrContain,
  drawDiamond,
  isColorLight,
  roundRect,
  wrapText
} from './image-ops.js';

export function renderBackCanvas(meta, customEmblemImg = null, layout = null) {
  const W = layout?.canvasW || CARD_W;
  const H = layout?.canvasH || CARD_H;
  const s = Math.min(W, H) / 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  const accent = meta.accentColor || '#F5D487';
  const backHeader = (meta.backHeader ?? 'ARCHIVE EDITION').trim();
  const title = (meta.title || '').trim();
  const edition = (meta.edition || '').trim();
  const rarity = (meta.rarity || '').trim();
  const desc = (meta.backNote || '').trim();
  const emblem = meta.backEmblem || 'star8';
  const isLightBack = isColorLight(meta.backColor || '#0c1220');
  const primaryText = isLightBack ? '#161b26' : '#ffffff';
  const secondaryText = isLightBack ? '#161B26' : '#EBF0FA';
  const subtleLine = isLightBack ? 'rgba(22, 27, 38, 0.22)' : 'rgba(255, 255, 255, 0.24)';
  const backHeaderColor = meta.backHeaderColor || accent;
  const backNoteColor = meta.backNoteColor || secondaryText;
  const backFont =
    meta.backFont ||
    '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
  const backWeight = Number(meta.backWeight) || 500;
  const backTitleWeight = Math.min(900, backWeight + 200);

  const m1 = 68 * s;
  const m2 = 88 * s;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3 * s;
  roundRect(ctx, m1, m1, W - m1 * 2, H - m1 * 2, 30 * s);
  ctx.stroke();

  ctx.strokeStyle = subtleLine;
  ctx.lineWidth = 1.5 * s;
  roundRect(ctx, m2, m2, W - m2 * 2, H - m2 * 2, 22 * s);
  ctx.stroke();

  const cx = W / 2;
  const isWide = W > H * 1.1;
  const isSquare = !isWide && W >= H * 0.95;
  const es = isWide ? s * 0.76 : isSquare ? s * 0.78 : s;

  const maxTextW = Math.max(120, W - 220 * s);

  if (backHeader) {
    ctx.fillStyle = backHeaderColor;
    ctx.font = `${Math.min(900, backWeight + 100)} ${Math.round(26 * s)}px ${backFont}`;
    ctx.textAlign = 'center';
    ctx.fillText(backHeader, cx, m2 + 72 * s, maxTextW);
  }

  const cy = isWide ? H * 0.35 : isSquare ? H * 0.335 : H * 0.345;
  if (emblem === 'custom' && customEmblemImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 148 * es, 0, Math.PI * 2);
    ctx.clip();
    drawCoverOrContain(ctx, customEmblemImg, 296 * es, 296 * es, 'cover', cx - 148 * es, cy - 148 * es);
    ctx.restore();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3 * es;
    ctx.beginPath();
    ctx.arc(cx, cy, 152 * es, 0, Math.PI * 2);
    ctx.stroke();
  } else if (emblem !== 'none') {
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.fillStyle = accent;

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
    ctx.fillStyle = primaryText;
    let tSize = Math.round(54 * s);
    ctx.font = `${backTitleWeight} ${tSize}px ${backFont}`;
    const tWidth = ctx.measureText(title).width;
    if (tWidth > maxTextW && tWidth > 0) {
      tSize = Math.max(Math.round(28 * s), Math.floor((tSize * maxTextW) / tWidth));
      ctx.font = `${backTitleWeight} ${tSize}px ${backFont}`;
    }
    ctx.textAlign = 'center';
    ctx.fillText(title, cx, titleY, maxTextW);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(cx - 170 * s, titleY + 38 * s);
    ctx.lineTo(cx + 170 * s, titleY + 38 * s);
    ctx.stroke();
  }

  const footer = [rarity, edition].filter(Boolean).join('  ·  ');
  const footerY = H - m2 - 58 * s;

  if (desc) {
    ctx.fillStyle = backNoteColor;
    ctx.font = `${backWeight} ${Math.round(30 * s)}px ${backFont}`;
    ctx.textAlign = 'center';
    const maxDescBottomY = footer ? footerY - 42 * s : H - m2 - 36 * s;
    wrapText(ctx, desc, cx, titleY + 96 * s, W - 260 * s, 48 * s, maxDescBottomY);
  }

  if (footer) {
    ctx.fillStyle = backNoteColor;
    ctx.font = `${Math.min(900, backWeight + 100)} ${Math.round(25 * s)}px ${backFont}`;
    ctx.textAlign = 'center';
    ctx.fillText(footer, cx, footerY, maxTextW);
  }

  return canvas;
}
