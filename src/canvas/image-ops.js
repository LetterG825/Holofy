/**
 * Image Processing & Safe Margin Utilities (supports dynamic aspect ratios & 1:1 subject/lineart alignment).
 */

export const CARD_W = 1152;
export const CARD_H = 1536;

export function drawCoverOrContain(ctx, img, targetW, targetH, fit = 'cover', ox = 0, oy = 0, align = 'center') {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  const scale =
    fit === 'contain'
      ? Math.min(targetW / iw, targetH / ih)
      : Math.max(targetW / iw, targetH / ih);

  const dw = iw * scale;
  const dh = ih * scale;
  const dx = ox + (targetW - dw) / 2;
  const dy = align === 'bottom' ? oy + (targetH - dh) : oy + (targetH - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
}

export function isColorLight(hex) {
  const clean = (hex || '#0c1220').replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 155;
}

export function drawDiamond(ctx, cx, cy, r) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r, cy);
  ctx.closePath();
  ctx.fill();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function wrapText(ctx, text, cx, startY, maxWidth, lineHeight) {
  const paragraphs = text.split('\n');
  let y = startY;
  for (const para of paragraphs) {
    let line = '';
    for (const ch of para) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxWidth && line.length > 0) {
        ctx.fillText(line, cx, y);
        line = ch;
        y += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, cx, y);
      y += lineHeight;
    }
  }
}

export function computeSubjectSafeMargins(subjectCanvas) {
  const w = 128;
  const h = Math.max(64, Math.round((subjectCanvas.height / subjectCanvas.width) * 128));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(subjectCanvas, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  let minX = w, maxX = 0, minY = h, maxY = 0, found = false;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 28) {
        found = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (!found) return { maxShiftX: 0.06, maxShiftY: 0.06 };

  const leftMargin = minX / w;
  const rightMargin = (w - 1 - maxX) / w;
  const topMargin = minY / h;
  const bottomMargin = (h - 1 - maxY) / h;

  return {
    maxShiftX: Math.max(0.032, Math.min(leftMargin, rightMargin, 0.085) * 0.9),
    maxShiftY: bottomMargin < 0.015 ? 0.014 : Math.max(0.024, Math.min(topMargin, bottomMargin, 0.085) * 0.9)
  };
}

export function extractLineartCanvas(sourceImage, { invertForLenticular = false, strength = 1.6, width = 512, height = 682 } = {}) {
  const sw = sourceImage.naturalWidth || sourceImage.width || width;
  const sh = sourceImage.naturalHeight || sourceImage.height || height;
  const w = 512;
  const h = Math.max(256, Math.round((sh / sw) * 512));

  const tmp = document.createElement('canvas');
  tmp.width = w;
  tmp.height = h;
  const tctx = tmp.getContext('2d', { willReadFrequently: true });
  tctx.clearRect(0, 0, w, h);
  tctx.drawImage(sourceImage, 0, 0, w, h);

  const src = tctx.getImageData(0, 0, w, h);
  const d = src.data;
  const lum = new Float32Array(w * h);

  for (let i = 0; i < w * h; i++) {
    const a = d[i * 4 + 3] / 255;
    const y = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255;
    lum[i] = y * a + (1 - a) * 1.0;
  }

  const out = tctx.createImageData(w, h);
  const od = out.data;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const gx =
        -lum[(y - 1) * w + (x - 1)] + lum[(y - 1) * w + (x + 1)] -
        2 * lum[y * w + (x - 1)] + 2 * lum[y * w + (x + 1)] -
        lum[(y + 1) * w + (x - 1)] + lum[(y + 1) * w + (x + 1)];
      const gy =
        -lum[(y - 1) * w + (x - 1)] - 2 * lum[(y - 1) * w + x] - lum[(y - 1) * w + (x + 1)] +
        lum[(y + 1) * w + (x - 1)] + 2 * lum[(y + 1) * w + x] + lum[(y + 1) * w + (x + 1)];

      const mag = Math.min(1, Math.sqrt(gx * gx + gy * gy) * strength);
      const edge = mag > 0.16 ? Math.min(1, (mag - 0.16) * 1.8) : 0;
      const v = invertForLenticular ? Math.round(edge * 255) : Math.round((1 - edge) * 255);
      od[idx * 4] = od[idx * 4 + 1] = od[idx * 4 + 2] = v;
      od[idx * 4 + 3] = 255;
    }
  }

  const bgVal = invertForLenticular ? 0 : 255;
  for (let x = 0; x < w; x++) {
    for (const y of [0, h - 1]) {
      const idx = (y * w + x) * 4;
      od[idx] = od[idx + 1] = od[idx + 2] = bgVal;
      od[idx + 3] = 255;
    }
  }
  for (let y = 0; y < h; y++) {
    for (const x of [0, w - 1]) {
      const idx = (y * w + x) * 4;
      od[idx] = od[idx + 1] = od[idx + 2] = bgVal;
      od[idx + 3] = 255;
    }
  }

  tctx.putImageData(out, 0, 0);
  return tmp;
}

export function inspectImageAlpha(img) {
  const w = Math.min(128, img.naturalWidth || img.width || 128);
  const h = Math.min(192, img.naturalHeight || img.height || 192);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  let transparentCount = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 245) transparentCount++;
  const ratio = transparentCount / (w * h);
  return {
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
    hasAlpha: ratio > 0.02,
    alphaRatio: ratio
  };
}

/**
 * Unified single-source image normalizer used by BOTH presets and manual uploads,
 * guaranteeing 100% identical pixel registration between subject and lineart at any card ratio!
 */
export function normalizeImageToCardCanvas(img, opts = {}) {
  const fit = typeof opts === 'string' ? opts : opts.fit || 'cover';
  const width = typeof opts === 'object' && opts.width ? opts.width : 1152;
  const height = typeof opts === 'object' && opts.height ? opts.height : 1536;
  const align = typeof opts === 'object' && opts.align ? opts.align : 'center';
  const bgFill = typeof opts === 'object' ? opts.bgFill || null : null;

  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (bgFill) {
    ctx.fillStyle = bgFill;
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.clearRect(0, 0, width, height);
  }
  drawCoverOrContain(ctx, img, width, height, fit, 0, 0, align);
  return c;
}
