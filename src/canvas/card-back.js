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

export function renderBackCanvas(meta, customEmblemImg = null) {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, CARD_W, CARD_H);

  const accent = meta.accentColor || '#F5D487';
  const backHeader = (meta.backHeader ?? 'ARCHIVE EDITION').trim();
  const title = (meta.title || '').trim();
  const edition = (meta.edition || '').trim();
  const rarity = (meta.rarity || '').trim();
  const desc = (meta.backNote || '').trim();
  const emblem = meta.backEmblem || 'star8';
  const isLightBack = isColorLight(meta.backColor || '#0c1220');
  const primaryText = isLightBack ? '#161b26' : '#ffffff';
  const secondaryText = isLightBack ? 'rgba(22, 27, 38, 0.78)' : 'rgba(235, 240, 250, 0.86)';
  const subtleLine = isLightBack ? 'rgba(22, 27, 38, 0.22)' : 'rgba(255, 255, 255, 0.24)';

  // Outer & inner card-back border
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  roundRect(ctx, 72, 72, CARD_W - 144, CARD_H - 144, 30);
  ctx.stroke();

  ctx.strokeStyle = subtleLine;
  ctx.lineWidth = 1.5;
  roundRect(ctx, 92, 92, CARD_W - 184, CARD_H - 184, 22);
  ctx.stroke();

  const cx = CARD_W / 2;

  if (backHeader) {
    ctx.fillStyle = accent;
    ctx.font = '700 26px "JetBrains Mono", "Microsoft YaHei", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(backHeader, cx, 174);
  }

  const cy = 530;
  if (emblem === 'custom' && customEmblemImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 148, 0, Math.PI * 2);
    ctx.clip();
    drawCoverOrContain(ctx, customEmblemImg, 296, 296, 'cover', cx - 148, cy - 148);
    ctx.restore();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 152, 0, Math.PI * 2);
    ctx.stroke();
  } else if (emblem !== 'none') {
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.fillStyle = accent;

    if (emblem === 'star8') {
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 136, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = subtleLine;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 112, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const r = i % 2 === 0 ? 78 : 26;
        const ang = (i * Math.PI) / 8 - Math.PI / 2;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    } else if (emblem === 'astrolabe') {
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 142, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 142, 54, Math.PI / 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, cy, 142, 54, -Math.PI / 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 32, 0, Math.PI * 2);
      ctx.fill();
    } else if (emblem === 'diamond') {
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 135);
      ctx.lineTo(cx + 105, cy);
      ctx.lineTo(cx, cy + 135);
      ctx.lineTo(cx - 105, cy);
      ctx.closePath();
      ctx.stroke();
      drawDiamond(ctx, cx, cy, 52);
    } else if (emblem === 'hexagram') {
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 138, 0, Math.PI * 2);
      ctx.stroke();
      for (const offset of [-Math.PI / 2, Math.PI / 2]) {
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = offset + (i * Math.PI * 2) / 3;
          const px = cx + Math.cos(a) * 110;
          const py = cy + Math.sin(a) * 110;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, 16, 0, Math.PI * 2);
      ctx.fill();
    } else if (emblem === 'ring') {
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 120, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([10, 12]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 94, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  if (title) {
    ctx.fillStyle = primaryText;
    ctx.font = '800 58px "Noto Serif SC", "Microsoft YaHei", serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, cx, 780);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 170, 824);
    ctx.lineTo(cx + 170, 824);
    ctx.stroke();
  }

  if (desc) {
    ctx.fillStyle = secondaryText;
    ctx.font = '400 32px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    wrapText(ctx, desc, cx, 898, CARD_W - 260, 52);
  }

  const footer = [rarity, edition].filter(Boolean).join('  ·  ');
  if (footer) {
    ctx.fillStyle = secondaryText;
    ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(footer, cx, CARD_H - 160);
  }

  return canvas;
}
