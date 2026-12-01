/**
 * Front Frame & Typography Canvas Renderers (with re-exports for card-back & image-ops).
 */
import { CARD_W, CARD_H, drawDiamond, roundRect } from './image-ops.js';

export { renderBackCanvas } from './card-back.js';
export {
  computeSubjectSafeMargins,
  extractLineartCanvas,
  inspectImageAlpha,
  normalizeImageToCardCanvas
} from './image-ops.js';

export function renderFrameCanvas(meta) {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, CARD_W, CARD_H);

  const style = meta.frameStyle || 'classic';
  if (style === 'none' || style === 'nameplate') return canvas;

  const accent = meta.accentColor || '#F5D487';
  ctx.save();

  if (style === 'classic') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    roundRect(ctx, 42, 42, CARD_W - 84, CARD_H - 84, 34);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, 56, 56, CARD_W - 112, CARD_H - 112, 26);
    ctx.stroke();

    const corners = [
      [56, 56],
      [CARD_W - 56, 56],
      [56, CARD_H - 56],
      [CARD_W - 56, CARD_H - 56]
    ];
    ctx.fillStyle = accent;
    for (const [cx, cy] of corners) drawDiamond(ctx, cx, cy, 8);
  } else if (style === 'minimal') {
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 2.5;
    roundRect(ctx, 44, 44, CARD_W - 88, CARD_H - 88, 30);
    ctx.stroke();
  } else if (style === 'cyber') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    const m = 48;
    const len = 76;
    const brackets = [
      [m, m + len, m, m, m + len, m],
      [CARD_W - m - len, m, CARD_W - m, m, CARD_W - m, m + len],
      [m, CARD_H - m - len, m, CARD_H - m, m + len, CARD_H - m],
      [CARD_W - m - len, CARD_H - m, CARD_W - m, CARD_H - m, CARD_W - m, CARD_H - m - len]
    ];
    for (const [x1, y1, x2, y2, x3, y3] of brackets) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(m + 96, m);
    ctx.lineTo(CARD_W - m - 96, m);
    ctx.moveTo(m + 96, CARD_H - m);
    ctx.lineTo(CARD_W - m - 96, CARD_H - m);
    ctx.stroke();
  } else if (style === 'ornate') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    roundRect(ctx, 40, 40, CARD_W - 80, CARD_H - 80, 36);
    ctx.stroke();

    ctx.lineWidth = 2;
    roundRect(ctx, 60, 60, CARD_W - 120, CARD_H - 120, 22);
    ctx.stroke();

    const r = 46;
    ctx.lineWidth = 2.5;
    const arcs = [
      [60, 60, 0, Math.PI * 0.5],
      [CARD_W - 60, 60, Math.PI * 0.5, Math.PI],
      [CARD_W - 60, CARD_H - 60, Math.PI, Math.PI * 1.5],
      [60, CARD_H - 60, Math.PI * 1.5, Math.PI * 2]
    ];
    for (const [ax, ay, a0, a1] of arcs) {
      ctx.beginPath();
      ctx.arc(ax, ay, r, a0, a1);
      ctx.stroke();
    }
    ctx.fillStyle = accent;
    drawDiamond(ctx, CARD_W / 2, 40, 11);
    drawDiamond(ctx, CARD_W / 2, CARD_H - 40, 11);
    drawDiamond(ctx, 40, CARD_H / 2, 9);
    drawDiamond(ctx, CARD_W - 40, CARD_H / 2, 9);
  } else if (style === 'japanese') {
    const m = 44;
    const ch = 42;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(m + ch, m);
    ctx.lineTo(CARD_W - m - ch, m);
    ctx.lineTo(CARD_W - m, m + ch);
    ctx.lineTo(CARD_W - m, CARD_H - m - ch);
    ctx.lineTo(CARD_W - m - ch, CARD_H - m);
    ctx.lineTo(m + ch, CARD_H - m);
    ctx.lineTo(m, CARD_H - m - ch);
    ctx.lineTo(m, m + ch);
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, 60, 60, CARD_W - 120, CARD_H - 120, 12);
    ctx.stroke();
  } else if (style === 'slab') {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    roundRect(ctx, 36, 36, CARD_W - 72, CARD_H - 72, 32);
    ctx.stroke();

    ctx.fillStyle = 'rgba(10, 12, 18, 0.78)';
    roundRect(ctx, 56, 56, CARD_W - 112, 110, 18);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    roundRect(ctx, 56, 184, CARD_W - 112, CARD_H - 240, 20);
    ctx.stroke();
  }

  ctx.restore();
  return canvas;
}

export function renderTypographyCanvas(meta) {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, CARD_W, CARD_H);

  const style = meta.frameStyle || 'classic';
  if (style === 'none') return canvas;

  const title = (meta.title || '').trim();
  const subtitle = (meta.subtitle || '').trim();
  const edition = (meta.edition || '').trim();
  const rarity = (meta.rarity || '').trim();
  const badgeStyle = meta.badgeStyle || 'plain';
  const accent = meta.accentColor || '#F5D487';

  ctx.save();
  const topY = style === 'slab' ? 111 : 108;

  if (rarity) {
    ctx.save();
    ctx.font = '800 30px "Inter", "PingFang SC", "Microsoft YaHei", sans-serif';
    const boxW = ctx.measureText(rarity).width + 40;
    const boxH = 50;
    const bx = 86;
    const by = topY - boxH / 2;

    if (badgeStyle === 'plain') {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = accent;
      ctx.fillText(rarity, bx, topY);
    } else if (badgeStyle === 'outline') {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5;
      roundRect(ctx, bx, by, boxW, boxH, 10);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.75)';
      ctx.shadowBlur = 8;
      ctx.fillText(rarity, bx + boxW / 2, topY + 1);
    } else if (badgeStyle === 'glass') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      roundRect(ctx, bx, by, boxW, boxH, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 8;
      ctx.fillText(rarity, bx + boxW / 2, topY + 1);
    } else if (badgeStyle === 'seal') {
      const s = 54;
      ctx.fillStyle = 'rgba(180, 36, 36, 0.88)';
      roundRect(ctx, bx, topY - s / 2, s, s, 8);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#fff8ec';
      ctx.font = '800 24px "Noto Serif SC", "Microsoft YaHei", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(rarity.slice(0, 4), bx + s / 2, topY + 1);
    } else {
      ctx.fillStyle = 'rgba(10, 12, 18, 0.72)';
      roundRect(ctx, bx, by, boxW, boxH, 10);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(rarity, bx + boxW / 2, topY + 1);
    }
    ctx.restore();
  }

  if (edition) {
    ctx.save();
    ctx.font = '700 27px "JetBrains Mono", "Consolas", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.82)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText(edition, CARD_W - 86, topY);
    ctx.restore();
  }

  if (title || subtitle) {
    const isNameplate = style === 'nameplate';
    if (isNameplate) {
      const barX = 64;
      const barW = CARD_W - 128;
      const barY = CARD_H - 252;
      const barH = 188;
      ctx.save();
      ctx.fillStyle = 'rgba(10, 14, 24, 0.78)';
      roundRect(ctx, barX, barY, barW, barH, 20);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 1.2;
      roundRect(ctx, barX + 10, barY + 10, barW - 20, barH - 20, 13);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.86)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 3;

    if (isNameplate) {
      const boxCenterY = CARD_H - 252 + 94;
      if (title && subtitle) {
        const fontSize = title.length > 10 ? 58 : 70;
        ctx.font = `800 ${fontSize}px "Noto Serif SC", "Songti SC", "Microsoft YaHei", serif`;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(title, CARD_W / 2, boxCenterY - 26);

        ctx.font = '600 25px "Inter", "Microsoft YaHei", sans-serif';
        ctx.fillStyle = accent;
        ctx.fillText(subtitle.toUpperCase(), CARD_W / 2, boxCenterY + 42);
      } else if (title) {
        const fontSize = title.length > 10 ? 58 : 72;
        ctx.font = `800 ${fontSize}px "Noto Serif SC", "Songti SC", "Microsoft YaHei", serif`;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(title, CARD_W / 2, boxCenterY);
      } else if (subtitle) {
        ctx.font = '600 28px "Inter", "Microsoft YaHei", sans-serif';
        ctx.fillStyle = accent;
        ctx.fillText(subtitle.toUpperCase(), CARD_W / 2, boxCenterY);
      }
    } else if (title && subtitle) {
      const fontSize = title.length > 10 ? 60 : 74;
      ctx.font = `800 ${fontSize}px "Noto Serif SC", "Songti SC", "Microsoft YaHei", serif`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(title, CARD_W / 2, CARD_H - 182);

      ctx.font = '600 26px "Inter", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = accent;
      ctx.fillText(subtitle.toUpperCase(), CARD_W / 2, CARD_H - 114);
    } else if (title) {
      const fontSize = title.length > 10 ? 60 : 74;
      ctx.font = `800 ${fontSize}px "Noto Serif SC", "Songti SC", "Microsoft YaHei", serif`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(title, CARD_W / 2, CARD_H - 148);
    } else if (subtitle) {
      ctx.font = '600 26px "Inter", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = accent;
      ctx.fillText(subtitle.toUpperCase(), CARD_W / 2, CARD_H - 122);
    }
    ctx.restore();
  }

  ctx.restore();
  return canvas;
}
