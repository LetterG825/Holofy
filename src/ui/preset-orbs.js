/**
 * Visual Circular Material-Orb Preset Selector.
 * - Renders tactile 88x88 procedural material medallions directly from each preset's
 *   true optical palette, holographic pattern, surface relief & edge colors.
 * - Syncs two-way with the underlying <select> element (including programmatic .value mutations).
 * - Supports horizontal wheel scrolling, keyboard navigation, and expand-all grid toggle.
 */
import { HOLO_PRESETS, LENT_PRESETS } from '../config/presets.js';

const nativeValueDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');

// Exact cosine-palette coefficients matching src/shaders/common.js getFoilColor()
const PALETTE_PARAMS = [
  [[0.68, 0.64, 0.72], [0.32, 0.34, 0.28], [0.0, 0.33, 0.67]],   // 0: 经典彩虹
  [[0.92, 0.77, 0.44], [0.08, 0.17, 0.24], [0.0, 0.05, 0.12]],   // 1: 24K 鎏金
  [[0.55, 0.50, 0.86], [0.45, 0.40, 0.14], [0.5, 0.05, 0.25]],   // 2: 赛博霓虹
  [[0.58, 0.76, 0.88], [0.32, 0.22, 0.12], [0.62, 0.14, 0.32]],  // 3: 冰蓝极光
  [[0.84, 0.88, 0.94], [0.12, 0.10, 0.06], [0.0, 0.08, 0.18]],   // 4: 冷铂银
  [[0.86, 0.46, 0.26], [0.14, 0.38, 0.22], [0.0, 0.12, 0.28]],   // 5: 烈焰熔岩
  [[0.44, 0.80, 0.66], [0.32, 0.18, 0.26], [0.32, 0.05, 0.58]],  // 6: 翡翠幻彩
  [[0.68, 0.46, 0.82], [0.28, 0.26, 0.18], [0.12, 0.42, 0.04]],  // 7: 暮紫幻境
  [[0.92, 0.78, 0.72], [0.08, 0.14, 0.16], [0.02, 0.14, 0.28]],  // 8: 香槟玫瑰
  [[0.76, 0.46, 0.54], [0.22, 0.34, 0.30], [0.0, 0.46, 0.52]]    // 9: 暗银绯红
];

function samplePaletteRGB(palIdx, t, palAlpha = 0.88) {
  const [a, b, d] = PALETTE_PARAMS[palIdx] || PALETTE_PARAMS[0];
  const twoPi = Math.PI * 2;
  const r0 = Math.max(0, Math.min(1, a[0] + b[0] * Math.cos(twoPi * (t + d[0]))));
  const g0 = Math.max(0, Math.min(1, a[1] + b[1] * Math.cos(twoPi * (t + d[1]))));
  const b0 = Math.max(0, Math.min(1, a[2] + b[2] * Math.cos(twoPi * (t + d[2]))));
  const mix = Math.max(0, Math.min(1, palAlpha));
  const r = Math.round((0.92 * (1 - mix) + r0 * mix) * 255);
  const g = Math.round((0.94 * (1 - mix) + g0 * mix) * 255);
  const bl = Math.round((0.98 * (1 - mix) + b0 * mix) * 255);
  return `rgb(${r},${g},${bl})`;
}

function drawFourPointStar(ctx, cx, cy, outerR, innerR) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? outerR : innerR;
    const ang = (i * Math.PI) / 4 - Math.PI / 2;
    const x = cx + Math.cos(ang) * rad;
    const y = cy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function renderPresetOrbCanvas(key, preset, isLent = false) {
  const size = 88;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 2;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  const pal = preset?.palette ?? 0;
  const pat = preset?.pattern ?? 0;
  const tex = preset?.tex ?? 0;
  const palAlpha = preset?.uPaletteAlpha ?? 0.85;
  const patAlpha = preset?.uPatternAlpha ?? 0.68;

  // Base gradient tailored to custom / dark / matte / silk / vivid / foil style
  if (key === 'custom') {
    const bg = ctx.createRadialGradient(cx - 10, cy - 12, 4, cx, cy, r);
    bg.addColorStop(0, '#2a2f3d');
    bg.addColorStop(0.65, '#171a24');
    bg.addColorStop(1, '#0d0f16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Three minimalist golden tuning sliders representing Custom mode
    const rows = [
      { y: 30, knobX: 33 },
      { y: 44, knobX: 55 },
      { y: 58, knobX: 40 }
    ];
    ctx.lineCap = 'round';
    rows.forEach(({ y, knobX }) => {
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(23, y);
      ctx.lineTo(65, y);
      ctx.stroke();

      ctx.strokeStyle = '#f2cd78';
      ctx.beginPath();
      ctx.moveTo(23, y);
      ctx.lineTo(knobX, y);
      ctx.stroke();

      ctx.fillStyle = '#f5d98f';
      ctx.beginPath();
      ctx.arc(knobX, y, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#12151e';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    });
  } else if (key === 'raw' || key === 'clean') {
    const bg = ctx.createLinearGradient(0, 0, size, size);
    bg.addColorStop(0, '#363b47');
    bg.addColorStop(0.5, '#232732');
    bg.addColorStop(1, '#14171f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);
  } else if (pat === 12 || key === 'spotfoil') {
    // Black-card Spot Foil: velvet obsidian matte sphere + crisp rainbow holo star
    const bg = ctx.createRadialGradient(cx - 10, cy - 12, 4, cx, cy, r);
    bg.addColorStop(0, '#272b35');
    bg.addColorStop(0.55, '#12151c');
    bg.addColorStop(1, '#07090d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    const starGrad = ctx.createLinearGradient(cx - 22, cy - 22, cx + 22, cy + 22);
    starGrad.addColorStop(0, samplePaletteRGB(pal, 0.05, 1));
    starGrad.addColorStop(0.35, samplePaletteRGB(pal, 0.35, 1));
    starGrad.addColorStop(0.7, samplePaletteRGB(pal, 0.68, 1));
    starGrad.addColorStop(1, '#ffffff');
    ctx.fillStyle = starGrad;
    drawFourPointStar(ctx, cx, cy, 24, 7);
    ctx.fill();

    // Subtle holo hairline ring
    ctx.strokeStyle = starGrad;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (tex === 6 || key === 'silk') {
    // Liquid Silk: flowing silver-pearlescent satin S-folds
    const bg = ctx.createLinearGradient(0, 0, size, size);
    bg.addColorStop(0, '#eef3fa');
    bg.addColorStop(0.32, '#a7bad0');
    bg.addColorStop(0.55, '#f8f2f5');
    bg.addColorStop(0.78, '#7e93ad');
    bg.addColorStop(1, '#dbe6f4');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    for (let i = -2; i <= 5; i++) {
      const y0 = i * 16;
      const g = ctx.createLinearGradient(0, y0 - 8, 0, y0 + 12);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.45, i % 2 === 0 ? 'rgba(255,255,255,0.68)' : 'rgba(190,220,255,0.45)');
      g.addColorStop(0.7, 'rgba(70,86,112,0.28)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.bezierCurveTo(size * 0.32, y0 - 14, size * 0.66, y0 + 16, size, y0 - 2);
      ctx.lineTo(size, y0 + 16);
      ctx.bezierCurveTo(size * 0.66, y0 + 30, size * 0.32, y0 + 2, 0, y0 + 14);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Rich dark metallic base + palette wash
    const darkBase = ctx.createRadialGradient(cx - 12, cy - 14, 4, cx, cy, r * 1.1);
    const isInk = key === 'ink';
    const isObsidian = key === 'obsidian' || key === 'gunmetal' || key === 'crimson';
    darkBase.addColorStop(0, isInk ? '#f1e7d4' : isObsidian ? '#252936' : samplePaletteRGB(pal, 0.12, palAlpha * 0.85));
    darkBase.addColorStop(0.58, isInk ? '#d9caa8' : isObsidian ? '#141720' : samplePaletteRGB(pal, 0.46, palAlpha * 0.9));
    darkBase.addColorStop(1, isInk ? '#b59d72' : '#0d1018');
    ctx.fillStyle = darkBase;
    ctx.fillRect(0, 0, size, size);

    // Pattern-specific graphic signature
    if (pat === 0) {
      // Diagonal smooth beam
      const g = ctx.createLinearGradient(0, 0, size, size);
      g.addColorStop(0.12, 'rgba(255,255,255,0)');
      g.addColorStop(0.42, samplePaletteRGB(pal, 0.22, palAlpha));
      g.addColorStop(0.52, '#ffffff');
      g.addColorStop(0.64, samplePaletteRGB(pal, 0.66, palAlpha));
      g.addColorStop(0.88, 'rgba(255,255,255,0)');
      ctx.globalAlpha = Math.min(0.95, 0.45 + patAlpha * 0.5);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      ctx.globalAlpha = 1;
    } else if (pat === 1) {
      // Cracked ice prism shards
      const pts = [
        [10, 14], [44, 8], [76, 20], [22, 46], [52, 40], [80, 56], [14, 78], [48, 76], [76, 82]
      ];
      const tris = [
        [0, 1, 3], [1, 4, 3], [1, 2, 4], [2, 5, 4], [3, 4, 6], [4, 7, 6], [4, 5, 7], [5, 8, 7]
      ];
      tris.forEach((t, idx) => {
        ctx.beginPath();
        ctx.moveTo(pts[t[0]][0], pts[t[0]][1]);
        ctx.lineTo(pts[t[1]][0], pts[t[1]][1]);
        ctx.lineTo(pts[t[2]][0], pts[t[2]][1]);
        ctx.closePath();
        ctx.fillStyle = samplePaletteRGB(pal, (idx * 0.17) % 1, palAlpha);
        ctx.globalAlpha = 0.42 + (idx % 3) * 0.22;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
    } else if (pat === 2) {
      // Cosmos starfield & fine glitter
      const bg = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
      bg.addColorStop(0, samplePaletteRGB(pal, 0.25, palAlpha * 0.65));
      bg.addColorStop(1, '#0b1020');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);
      const stars = [
        [28, 30, 10], [58, 26, 7], [46, 54, 12], [24, 62, 6], [66, 60, 8]
      ];
      stars.forEach(([sx, sy, sr], idx) => {
        ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : samplePaletteRGB(pal, idx * 0.22, palAlpha);
        drawFourPointStar(ctx, sx, sy, sr, sr * 0.24);
        ctx.fill();
      });
      for (let i = 0; i < 24; i++) {
        const px = ((i * 37 + 13) % 72) + 8;
        const py = ((i * 53 + 7) % 72) + 8;
        ctx.fillStyle = i % 3 === 0 ? '#ffffff' : samplePaletteRGB(pal, (i * 0.13) % 1, palAlpha);
        ctx.fillRect(px, py, 1.8, 1.8);
      }
    } else if (pat === 3) {
      // Cyber laser micro-stripes
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-Math.PI / 4);
      for (let y = -52; y <= 52; y += 6) {
        ctx.fillStyle = samplePaletteRGB(pal, ((y + 52) / 104), palAlpha);
        ctx.globalAlpha = Math.abs(y) < 16 ? 0.88 : 0.36;
        ctx.fillRect(-52, y, 104, 2.8);
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    } else if (pat === 4) {
      // Irregular gold/magma flakes
      const flakes = [
        [24, 24, 14, 9, 0.4], [56, 22, 16, 10, -0.5], [38, 48, 18, 11, 0.2],
        [62, 54, 13, 8, 0.7], [22, 64, 15, 9, -0.3], [48, 70, 12, 7, 0.5]
      ];
      flakes.forEach(([fx, fy, fw, fh, rot], i) => {
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(rot);
        ctx.fillStyle = samplePaletteRGB(pal, (i * 0.15) % 1, palAlpha);
        ctx.beginPath();
        ctx.moveTo(-fw / 2, -fh / 3);
        ctx.lineTo(fw / 3, -fh / 2);
        ctx.lineTo(fw / 2, fh / 4);
        ctx.lineTo(-fw / 4, fh / 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });
    } else if (pat === 5) {
      // Water ripples / concentric fingerprint arcs
      for (let rr = 6; rr < r; rr += 7) {
        ctx.strokeStyle = samplePaletteRGB(pal, rr / r, palAlpha);
        ctx.lineWidth = tex === 4 ? 2.1 : 2.6;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (pat === 6) {
      // Mosaic checkerboard
      const step = 14;
      for (let y = 0; y < size; y += step) {
        for (let x = 0; x < size; x += step) {
          const odd = ((x / step + y / step) | 0) % 2;
          ctx.fillStyle = samplePaletteRGB(pal, ((x + y) / (size * 1.6)) + odd * 0.28, palAlpha);
          ctx.globalAlpha = odd ? 0.85 : 0.35;
          ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
        }
      }
      ctx.globalAlpha = 1;
    } else if (pat === 7) {
      // Vortex spiral nebula
      for (let arm = 0; arm < 5; arm++) {
        ctx.beginPath();
        for (let t = 0; t < 1; t += 0.05) {
          const ang = arm * ((Math.PI * 2) / 5) + t * 3.1;
          const dist = t * r;
          const x = cx + Math.cos(ang) * dist;
          const y = cy + Math.sin(ang) * dist;
          if (t === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = samplePaletteRGB(pal, arm / 5, palAlpha);
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.82;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (pat === 8) {
      // Honeycomb hex lattice
      const hs = 11;
      ctx.lineWidth = 1.6;
      for (let row = -1; row < 6; row++) {
        for (let col = -1; col < 6; col++) {
          const hx = col * hs * 1.6 + (row % 2 ? hs * 0.8 : 0);
          const hy = row * hs * 1.45;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3;
            const px = hx + Math.cos(a) * (hs * 0.82);
            const py = hy + Math.sin(a) * (hs * 0.82);
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = samplePaletteRGB(pal, ((row + col) * 0.14) % 1, palAlpha);
          ctx.globalAlpha = 0.32;
          ctx.fill();
          ctx.strokeStyle = samplePaletteRGB(pal, ((row * 2 + col) * 0.18) % 1, palAlpha);
          ctx.globalAlpha = 0.85;
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    } else if (pat === 9) {
      // Auspicious jade/gold cloud ribbons
      for (let i = 0; i < 4; i++) {
        const y = 18 + i * 17;
        ctx.strokeStyle = samplePaletteRGB(pal, i * 0.24, palAlpha);
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.82;
        ctx.beginPath();
        ctx.moveTo(4, y);
        ctx.bezierCurveTo(28, y - 14, 56, y + 14, 84, y - 4);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (pat === 10) {
      // Sunburst radial rays
      for (let i = 0; i < 16; i++) {
        const a0 = (i * Math.PI * 2) / 16;
        const a1 = a0 + Math.PI / 18;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, a0, a1);
        ctx.closePath();
        ctx.fillStyle = samplePaletteRGB(pal, i / 16, palAlpha);
        ctx.globalAlpha = i % 2 === 0 ? 0.88 : 0.45;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (pat === 11) {
      // Oil slick organic iridescent waves
      const g = ctx.createLinearGradient(0, 0, size, size);
      for (let i = 0; i <= 5; i++) {
        g.addColorStop(i / 5, samplePaletteRGB(pal, (i * 0.21) % 1, palAlpha));
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 3; i++) {
        const og = ctx.createRadialGradient(24 + i * 22, 26 + (i % 2) * 32, 2, 24 + i * 22, 26 + (i % 2) * 32, 32);
        og.addColorStop(0, samplePaletteRGB(pal, 0.5 + i * 0.24, 1));
        og.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = og;
        ctx.globalAlpha = 0.72;
        ctx.fillRect(0, 0, size, size);
      }
      ctx.globalAlpha = 1;
    }
  }

  // Lenticular vertical cylindrical micro-ridges overlay
  if (isLent && key !== 'custom') {
    ctx.globalAlpha = 0.34;
    for (let x = 2; x < size; x += 5) {
      ctx.fillStyle = x % 10 === 2 ? '#ffffff' : '#000000';
      ctx.fillRect(x, 0, 1.5, size);
    }
    ctx.globalAlpha = 1;
  }

  // Tactile dome glass specular highlight + rim depth
  const sheen = ctx.createRadialGradient(cx - 16, cy - 18, 2, cx - 10, cy - 12, r * 0.92);
  sheen.addColorStop(0, 'rgba(255,255,255,0.48)');
  sheen.addColorStop(0.32, 'rgba(255,255,255,0.12)');
  sheen.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, size, size);

  const rim = ctx.createRadialGradient(cx, cy, r * 0.72, cx, cy, r);
  rim.addColorStop(0, 'rgba(0,0,0,0)');
  rim.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, size, size);

  ctx.restore();
  return c;
}

function mountOrbPicker({ sel, container, presetsMap, isLent, expandBtn }) {
  if (!sel || !container) return null;

  const items = new Map();
  container.innerHTML = '';

  // Render "自定义" as the very first orb, followed by all built-in presets
  const orderedEntries = [{ key: 'custom', label: '自定义', preset: null }];
  for (let i = 0; i < sel.options.length; i++) {
    const opt = sel.options[i];
    if (opt.value === 'custom' || opt.disabled) continue;
    orderedEntries.push({
      key: opt.value,
      label: opt.textContent.trim(),
      preset: presetsMap[opt.value]
    });
  }

  for (const { key, label, preset } of orderedEntries) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-orb-btn';
    if (key === 'custom') btn.classList.add('is-custom-orb');
    btn.dataset.preset = key;
    btn.title = label;
    btn.setAttribute('role', 'option');
    btn.setAttribute('aria-selected', 'false');

    const ring = document.createElement('span');
    ring.className = 'preset-orb-ring';
    const canvas = renderPresetOrbCanvas(key, preset, isLent);
    canvas.className = 'preset-orb-canvas';
    ring.appendChild(canvas);

    const nameEl = document.createElement('span');
    nameEl.className = 'preset-orb-name';
    nameEl.textContent = label;

    btn.append(ring, nameEl);
    btn.addEventListener('click', () => {
      if (nativeValueDesc.get.call(sel) !== key) {
        nativeValueDesc.set.call(sel, key);
      }
      syncActive(true);
      if (key !== 'custom') {
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });

    container.appendChild(btn);
    items.set(key, btn);
  }

  // Smooth horizontal wheel scroll when collapsed into rail mode
  container.addEventListener(
    'wheel',
    (e) => {
      if (container.classList.contains('expanded')) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        container.scrollLeft += e.deltaY * 0.9;
      }
    },
    { passive: false }
  );

  if (expandBtn) {
    expandBtn.addEventListener('click', () => {
      const expanded = container.classList.toggle('expanded');
      expandBtn.textContent = expanded ? '收起' : '展开全部';
      expandBtn.setAttribute('aria-expanded', String(expanded));
    });
  }

  function syncActive(scrollIntoView = false) {
    const rawCur = nativeValueDesc.get.call(sel);
    const cur = items.has(rawCur) ? rawCur : 'custom';
    let activeBtn = null;
    for (const [key, btn] of items.entries()) {
      const active = key === cur;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
      if (active) activeBtn = btn;
    }
    if (scrollIntoView && activeBtn && !container.classList.contains('expanded')) {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }

  // Intercept programmatic sel.value mutations so imports / randomizer / manual sliders sync immediately
  Object.defineProperty(sel, 'value', {
    configurable: true,
    get() {
      return nativeValueDesc.get.call(this);
    },
    set(val) {
      nativeValueDesc.set.call(this, val);
      syncActive(true);
    }
  });

  sel.addEventListener('change', () => syncActive(true));
  syncActive(false);

  return { syncActive };
}

export function initPresetOrbPickers({ $ }) {
  const holo = mountOrbPicker({
    sel: $('sel-holo-preset'),
    container: $('holo-preset-orbs'),
    presetsMap: HOLO_PRESETS,
    isLent: false,
    expandBtn: $('btn-toggle-holo-orbs')
  });

  const lent = mountOrbPicker({
    sel: $('sel-lent-preset'),
    container: $('lent-preset-orbs'),
    presetsMap: LENT_PRESETS,
    isLent: true,
    expandBtn: null
  });

  return { holo, lent };
}
