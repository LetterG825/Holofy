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

export function wrapText(ctx, text, cx, startY, maxWidth, lineHeight, maxBottomY = Infinity) {
  const paragraphs = text.split('\n');
  const lines = [];
  for (const para of paragraphs) {
    let line = '';
    for (const ch of para) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxWidth && line.length > 0) {
        lines.push(line);
        line = ch;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
  }
  if (lines.length === 0) return;
  const maxLines = Number.isFinite(maxBottomY)
    ? Math.max(1, Math.floor((maxBottomY - startY) / lineHeight) + 1)
    : lines.length;
  const count = Math.min(lines.length, maxLines);
  for (let i = 0; i < count; i++) {
    let out = lines[i];
    if (i === count - 1 && lines.length > maxLines) {
      while (out.length > 0 && ctx.measureText(`${out}…`).width > maxWidth) {
        out = out.slice(0, -1);
      }
      out = `${out}…`;
    }
    ctx.fillText(out, cx, startY + i * lineHeight, maxWidth);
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

/**
 * Analyze tight alpha bounding box & edge contacts of a transparent cutout image.
 */
export function analyzeSubjectBounds(img) {
  const iw = img.naturalWidth || img.width || 1152;
  const ih = img.naturalHeight || img.height || 1536;
  const sampleScale = Math.min(1, 384 / Math.max(iw, ih));
  const sw = Math.max(16, Math.round(iw * sampleScale));
  const sh = Math.max(16, Math.round(ih * sampleScale));

  const c = document.createElement('canvas');
  c.width = sw;
  c.height = sh;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, sw, sh);
  ctx.drawImage(img, 0, 0, sw, sh);
  const data = ctx.getImageData(0, 0, sw, sh).data;

  let minX = sw, maxX = 0, minY = sh, maxY = 0;
  let found = false;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      if (data[(y * sw + x) * 4 + 3] > 18) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        found = true;
      }
    }
  }

  if (!found) {
    return {
      iw, ih, minX: 0, maxX: iw, minY: 0, maxY: ih, bw: iw, bh: ih,
      bcx: iw / 2, bcy: ih / 2,
      touchesTop: false, touchesBottom: true, touchesLeft: false, touchesRight: false
    };
  }

  const rx0 = (minX / sw) * iw;
  const rx1 = ((maxX + 1) / sw) * iw;
  const ry0 = (minY / sh) * ih;
  const ry1 = ((maxY + 1) / sh) * ih;
  const bw = Math.max(1, rx1 - rx0);
  const bh = Math.max(1, ry1 - ry0);

  return {
    iw, ih, minX: rx0, maxX: rx1, minY: ry0, maxY: ry1, bw, bh,
    bcx: (rx0 + rx1) / 2,
    bcy: (ry0 + ry1) / 2,
    touchesTop: ry0 / ih < 0.025,
    touchesBottom: (ih - ry1) / ih < 0.025,
    touchesLeft: rx0 / iw < 0.025,
    touchesRight: (iw - rx1) / iw < 0.025
  };
}

/**
 * Compute optimal destination rectangle (dx, dy, dw, dh) for a cutout subject across any card ratio.
 * Reusing the exact same rect for lineart guarantees 1:1 pixel registration across all aspect ratios.
 */
export function computeSmartSubjectPlacement(subjectImg, targetW, targetH) {
  const b = analyzeSubjectBounds(subjectImg);
  const cardRatio = targetW / targetH;
  let scale;
  let dx;
  let dy;

  const resolveHorizontalX = (sc) => {
    if (b.touchesLeft && !b.touchesRight) return -b.minX * sc;
    if (b.touchesRight && !b.touchesLeft) return targetW - b.maxX * sc;
    return targetW * 0.5 - b.bcx * sc;
  };

  if (b.touchesBottom && !b.touchesTop) {
    // Bottom-cropped bust/half-body: stay flush to bottom edge, scale heroically without clipping head
    const maxW = targetW * (cardRatio < 0.65 ? 0.96 : cardRatio > 1.25 ? 0.76 : 0.92);
    const maxH = targetH * (cardRatio > 1.45 ? 1.06 : cardRatio > 1.15 ? 0.96 : 0.90);
    scale = b.touchesLeft && b.touchesRight ? Math.max(targetW / b.bw, maxH / b.bh) : Math.min(maxW / b.bw, maxH / b.bh);
    dx = resolveHorizontalX(scale);
    dy = targetH - b.maxY * scale;
    // Guarantee head/top never gets cropped on ultra-wide landscape ratios
    const topPos = b.minY * scale + dy;
    const minTop = targetH * 0.055;
    if (topPos < minTop) dy += minTop - topPos;
  } else if (b.touchesTop && !b.touchesBottom) {
    const maxW = targetW * 0.90;
    const maxH = targetH * 0.84;
    scale = b.touchesLeft && b.touchesRight ? Math.max(targetW / b.bw, maxH / b.bh) : Math.min(maxW / b.bw, maxH / b.bh);
    dx = resolveHorizontalX(scale);
    dy = -b.minY * scale;
  } else if (!b.touchesTop && !b.touchesBottom) {
    // Floating, side-flush, or full-body subject: respect left/right flush edges and optically center Y
    const availW = targetW * (cardRatio > 1.25 ? 0.78 : 0.86);
    const availH = targetH * (cardRatio > 1.25 ? 0.78 : 0.74);
    if (b.touchesLeft && b.touchesRight) {
      scale = targetW / b.bw;
    } else if (b.touchesLeft || b.touchesRight) {
      scale = Math.min((targetW * 0.90) / b.bw, (targetH * 0.84) / b.bh);
    } else {
      scale = Math.min(availW / b.bw, availH / b.bh);
    }
    dx = resolveHorizontalX(scale);
    const opticalY = targetH * (cardRatio > 1.25 ? 0.45 : 0.46);
    dy = opticalY - b.bcy * scale;
    if (b.minY * scale + dy < targetH * 0.07) dy = targetH * 0.07 - b.minY * scale;
    if (b.maxY * scale + dy > targetH * 0.88) dy = targetH * 0.88 - b.maxY * scale;
  } else {
    // Top + Bottom dual-flush subject: span full targetH so neither top nor bottom cut edge detaches
    scale = b.touchesLeft && b.touchesRight ? Math.max(targetW / b.bw, targetH / b.bh) : targetH / b.bh;
    dx = resolveHorizontalX(scale);
    dy = -b.minY * scale;
  }

  return { dx, dy, dw: b.iw * scale, dh: b.ih * scale, scale };
}

export function renderImageWithPlacement(img, width, height, placement, bgFill = null) {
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
  ctx.drawImage(img, placement.dx, placement.dy, placement.dw, placement.dh);
  return c;
}
