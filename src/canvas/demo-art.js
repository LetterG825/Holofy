/**
 * Built-in high-craft procedural demo artworks so the studio looks stunning immediately
 * on first load — before the user even uploads their own assets.
 *
 * 1. Holographic Demo: "沧溟锦鲤 · CELESTIAL KOI" (4-layer: background, transparent subject, registered lineart)
 * 2. Lenticular Demo: "一念神魔 · DUALITY" (full-card State A Celestial Sun & State B Crimson Eclipse)
 */

const W = 1024;
const H = 1536;

export function createHolographicDemoAssets() {
  const background = drawKoiBackground();
  const { subject, lineart } = drawKoiSubjectAndLineart();
  return { background, subject, lineart };
}

export function createLenticularDemoAssets() {
  const imageA = drawDualityCard('celestial');
  const imageB = drawDualityCard('abyssal');
  return { imageA, imageB };
}

function drawKoiBackground() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // Deep cosmic ukiyo-e twilight gradient
  const sky = ctx.createLinearGradient(0, 0, W * 0.3, H);
  sky.addColorStop(0, '#07142b');
  sky.addColorStop(0.38, '#132a4f');
  sky.addColorStop(0.72, '#1f2347');
  sky.addColorStop(1, '#09101f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Soft aurora glow behind subject
  const aura = ctx.createRadialGradient(W * 0.5, H * 0.42, 40, W * 0.5, H * 0.42, 620);
  aura.addColorStop(0, 'rgba(255, 196, 112, 0.36)');
  aura.addColorStop(0.45, 'rgba(72, 182, 255, 0.22)');
  aura.addColorStop(1, 'rgba(10, 20, 40, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, W, H);

  // Rising golden-vermilion full moon
  ctx.save();
  const moonGrad = ctx.createRadialGradient(W * 0.5, 470, 30, W * 0.5, 470, 260);
  moonGrad.addColorStop(0, '#fff7dc');
  moonGrad.addColorStop(0.65, '#f6b95c');
  moonGrad.addColorStop(1, '#d96b43');
  ctx.fillStyle = moonGrad;
  ctx.beginPath();
  ctx.arc(W * 0.5, 470, 235, 0, Math.PI * 2);
  ctx.fill();

  // Decorative concentric astrolabe rings around moon
  ctx.strokeStyle = 'rgba(255, 224, 150, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(W * 0.5, 470, 285, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([12, 16]);
  ctx.strokeStyle = 'rgba(130, 220, 255, 0.32)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(W * 0.5, 470, 340, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Layered ukiyo-e seigaiha / rolling waves at bottom & mid
  const waveLayers = [
    { y: 900, amp: 55, freq: 0.008, fill: '#12294a', stroke: 'rgba(130, 215, 255, 0.32)' },
    { y: 1030, amp: 65, freq: 0.01, fill: '#0d203d', stroke: 'rgba(255, 210, 130, 0.32)' },
    { y: 1170, amp: 52, freq: 0.012, fill: '#08152b', stroke: 'rgba(110, 195, 255, 0.38)' },
    { y: 1310, amp: 44, freq: 0.014, fill: '#050d1c', stroke: 'rgba(255, 195, 120, 0.28)' }
  ];

  for (const wl of waveLayers) {
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) {
      const y =
        wl.y +
        Math.sin(x * wl.freq + wl.y) * wl.amp +
        Math.cos(x * wl.freq * 1.9) * (wl.amp * 0.35);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = wl.fill;
    ctx.fill();
    ctx.strokeStyle = wl.stroke;
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  // Drifting golden embers & stardust
  for (let i = 0; i < 95; i++) {
    const x = ((Math.sin(i * 19.7) * 0.5 + 0.5) * W);
    const y = ((Math.cos(i * 31.3) * 0.5 + 0.5) * H * 0.85);
    const r = 1.5 + (i % 5) * 1.1;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 224, 145, 0.78)' : 'rgba(155, 225, 255, 0.65)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

function drawKoiSubjectAndLineart() {
  const subject = document.createElement('canvas');
  subject.width = W;
  subject.height = H;
  const sctx = subject.getContext('2d');

  const lineart = document.createElement('canvas');
  lineart.width = W;
  lineart.height = H;
  const lctx = lineart.getContext('2d');
  lctx.fillStyle = '#ffffff';
  lctx.fillRect(0, 0, W, H);

  // Helper to draw a stylized twin-koi yin-yang leap on both subject (color) and lineart (black ink)
  const drawKoi = (ctx, isLine, { cx, cy, rot, primary, secondary, belly, flipY = 1 }) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(1, flipY);

    // Flowing tail fin
    const tailPath = new Path2D();
    tailPath.moveTo(-210, 12);
    tailPath.bezierCurveTo(-310, -110, -370, -85, -355, -5);
    tailPath.bezierCurveTo(-300, 12, -295, 25, -350, 92);
    tailPath.bezierCurveTo(-315, 130, -255, 95, -205, 34);
    tailPath.closePath();

    // Pectoral wing fins
    const finTop = new Path2D();
    finTop.moveTo(45, -56);
    finTop.bezierCurveTo(15, -185, -95, -195, -110, -115);
    finTop.bezierCurveTo(-65, -95, -25, -75, 15, -52);
    finTop.closePath();

    const finBottom = new Path2D();
    finBottom.moveTo(55, 58);
    finBottom.bezierCurveTo(10, 175, -105, 170, -115, 96);
    finBottom.bezierCurveTo(-60, 88, -22, 68, 22, 52);
    finBottom.closePath();

    // Main curved koi body
    const bodyPath = new Path2D();
    bodyPath.moveTo(225, 0);
    bodyPath.bezierCurveTo(195, -82, 60, -112, -80, -68);
    bodyPath.bezierCurveTo(-155, -45, -200, -18, -220, 18);
    bodyPath.bezierCurveTo(-195, 52, -135, 76, -55, 86);
    bodyPath.bezierCurveTo(85, 102, 200, 68, 225, 0);
    bodyPath.closePath();

    if (!isLine) {
      // Fins gradient
      const finGrad = ctx.createLinearGradient(-340, -150, 80, 150);
      finGrad.addColorStop(0, secondary);
      finGrad.addColorStop(1, primary);

      ctx.fillStyle = finGrad;
      ctx.globalAlpha = 0.92;
      ctx.fill(tailPath);
      ctx.fill(finTop);
      ctx.fill(finBottom);
      ctx.globalAlpha = 1;

      // Body gradient
      const bodyGrad = ctx.createLinearGradient(-210, -90, 220, 90);
      bodyGrad.addColorStop(0, secondary);
      bodyGrad.addColorStop(0.55, primary);
      bodyGrad.addColorStop(1, belly);
      ctx.fillStyle = bodyGrad;
      ctx.fill(bodyPath);

      // Decorative koi ink patches (clipped to body)
      ctx.save();
      ctx.clip(bodyPath);
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(95, -24, 62, 40, -0.25, 0, Math.PI * 2);
      ctx.ellipse(-45, 22, 74, 42, 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fff5e4';
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.ellipse(155, 18, 42, 24, 0.2, 0, Math.PI * 2);
      ctx.ellipse(10, -48, 52, 26, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Subtle scale arcs
      ctx.strokeStyle = 'rgba(255, 245, 220, 0.42)';
      ctx.lineWidth = 3;
      for (let gx = -120; gx <= 120; gx += 34) {
        for (let gy = -45; gy <= 45; gy += 30) {
          ctx.beginPath();
          ctx.arc(gx + (gy % 60 === 0 ? 15 : 0), gy, 18, -Math.PI * 0.42, Math.PI * 0.42);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Golden whiskers & eye
      ctx.strokeStyle = '#ffdf8e';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(212, -16);
      ctx.bezierCurveTo(265, -55, 295, -20, 325, -48);
      ctx.moveTo(212, 16);
      ctx.bezierCurveTo(265, 55, 295, 20, 325, 48);
      ctx.stroke();

      ctx.fillStyle = '#0e1320';
      ctx.beginPath();
      ctx.arc(165, -22, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff4cc';
      ctx.beginPath();
      ctx.arc(169, -26, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bold sumi-e ink contours (drawn on both subject & lineart so registration is 100% exact!)
    ctx.strokeStyle = isLine ? '#000000' : '#12151f';
    ctx.lineWidth = isLine ? 9 : 7;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke(tailPath);
    ctx.stroke(finTop);
    ctx.stroke(finBottom);
    ctx.stroke(bodyPath);

    // Fin rays
    ctx.lineWidth = isLine ? 5.5 : 3.5;
    ctx.beginPath();
    ctx.moveTo(-215, 16);
    ctx.quadraticCurveTo(-285, -35, -342, -32);
    ctx.moveTo(-215, 22);
    ctx.quadraticCurveTo(-280, 48, -332, 74);
    ctx.moveTo(28, -54);
    ctx.quadraticCurveTo(-22, -120, -82, -142);
    ctx.moveTo(35, 54);
    ctx.quadraticCurveTo(-20, 118, -84, 130);
    ctx.stroke();

    // Whiskers & dorsal line on lineart
    ctx.lineWidth = isLine ? 6 : 3;
    ctx.beginPath();
    ctx.moveTo(212, -16);
    ctx.bezierCurveTo(265, -55, 295, -20, 325, -48);
    ctx.moveTo(212, 16);
    ctx.bezierCurveTo(265, 55, 295, 20, 325, 48);
    ctx.stroke();

    ctx.restore();
  };

  // Water energy ribbon swirl around twin koi
  const drawRibbon = (ctx, isLine) => {
    ctx.save();
    ctx.strokeStyle = isLine ? '#000000' : 'rgba(130, 232, 255, 0.85)';
    ctx.lineWidth = isLine ? 8 : 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 0.49, 325, -Math.PI * 0.72, Math.PI * 0.18);
    ctx.stroke();

    ctx.strokeStyle = isLine ? '#000000' : 'rgba(255, 214, 128, 0.85)';
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 0.49, 310, Math.PI * 0.28, Math.PI * 1.18);
    ctx.stroke();
    ctx.restore();
  };

  const koi1 = {
    cx: W * 0.53,
    cy: H * 0.37,
    rot: -0.52,
    primary: '#ff6438',
    secondary: '#c82038',
    belly: '#ffe6b8',
    flipY: 1
  };
  const koi2 = {
    cx: W * 0.47,
    cy: H * 0.61,
    rot: Math.PI - 0.52,
    primary: '#2eb5e8',
    secondary: '#174f9e',
    belly: '#e6fbff',
    flipY: -1
  };

  drawRibbon(sctx, false);
  drawKoi(sctx, false, koi2);
  drawKoi(sctx, false, koi1);

  drawRibbon(lctx, true);
  drawKoi(lctx, true, koi2);
  drawKoi(lctx, true, koi1);

  return { subject, lineart };
}

function drawDualityCard(theme) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const isCelestial = theme === 'celestial';

  // Background sky
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  if (isCelestial) {
    bg.addColorStop(0, '#0f2847');
    bg.addColorStop(0.45, '#1d5687');
    bg.addColorStop(0.8, '#e8c488');
    bg.addColorStop(1, '#263859');
  } else {
    bg.addColorStop(0, '#14050e');
    bg.addColorStop(0.45, '#470a24');
    bg.addColorStop(0.8, '#a61b29');
    bg.addColorStop(1, '#12050c');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Radiant halo / dark eclipse behind central identity silhouette
  const cx = W / 2;
  const cy = H * 0.44;
  const glow = ctx.createRadialGradient(cx, cy, 40, cx, cy, 470);
  if (isCelestial) {
    glow.addColorStop(0, 'rgba(255, 250, 220, 0.96)');
    glow.addColorStop(0.42, 'rgba(255, 210, 120, 0.52)');
    glow.addColorStop(1, 'rgba(100, 195, 255, 0)');
  } else {
    glow.addColorStop(0, 'rgba(255, 70, 55, 0.92)');
    glow.addColorStop(0.42, 'rgba(200, 25, 80, 0.55)');
    glow.addColorStop(1, 'rgba(60, 0, 25, 0)');
  }
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Sacred geometric halo / fractured demonic seal (same center & radius -> seamless morph!)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = isCelestial ? '#fff2c4' : '#ff5266';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 260, 0, Math.PI * 2);
  ctx.stroke();

  // Rays
  const rays = 24;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2;
    const inner = 260;
    const outer = i % 2 === 0 ? (isCelestial ? 375 : 410) : 315;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
    ctx.lineWidth = i % 2 === 0 ? 5 : 2.5;
    ctx.stroke();
  }

  // Wings (aligned silhouette anchor across A & B!)
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.scale(dir, 1);
    ctx.fillStyle = isCelestial ? 'rgba(255, 248, 232, 0.92)' : 'rgba(28, 8, 20, 0.94)';
    ctx.strokeStyle = isCelestial ? '#d4a448' : '#ff3c54';
    ctx.lineWidth = 7;

    for (let f = 0; f < 4; f++) {
      ctx.beginPath();
      ctx.moveTo(82, -20 + f * 36);
      const tipX = 390 - f * 38;
      const tipY = -165 + f * 92;
      ctx.quadraticCurveTo(240, tipY - 55, tipX, tipY);
      ctx.quadraticCurveTo(255, tipY + 62, 82, 26 + f * 36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Central Masked Figure / Spirit Emblem (exact same head & shoulder proportions in A & B)
  ctx.fillStyle = isCelestial ? '#fffdf8' : '#180812';
  ctx.strokeStyle = isCelestial ? '#263859' : '#ff5e4d';
  ctx.lineWidth = 8;

  // Shoulders / Cloak
  ctx.beginPath();
  ctx.moveTo(-210, 390);
  ctx.quadraticCurveTo(-185, 165, -75, 118);
  ctx.lineTo(75, 118);
  ctx.quadraticCurveTo(185, 165, 210, 390);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head / Mask oval
  ctx.beginPath();
  ctx.ellipse(0, 0, 108, 138, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crown (A: golden lotus diadem; B: twin crimson horns)
  ctx.fillStyle = isCelestial ? '#f5ca64' : '#ff2e4c';
  if (isCelestial) {
    ctx.beginPath();
    ctx.moveTo(-64, -118);
    ctx.lineTo(-28, -210);
    ctx.lineTo(0, -142);
    ctx.lineTo(0, -245);
    ctx.lineTo(0, -142);
    ctx.lineTo(28, -210);
    ctx.lineTo(64, -118);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * 52, -108);
      ctx.quadraticCurveTo(dir * 135, -185, dir * 92, -265);
      ctx.quadraticCurveTo(dir * 75, -180, dir * 24, -124);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Eyes (A: serene closed/compassionate golden eyes; B: fierce glowing crimson slits)
  if (isCelestial) {
    ctx.strokeStyle = '#1b3556';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(dir * 42, -6, 22, Math.PI * 0.12, Math.PI * 0.88);
      ctx.stroke();
    }
    // Forehead lotus gem
    ctx.fillStyle = '#4ad4ff';
    ctx.beginPath();
    ctx.moveTo(0, -82);
    ctx.lineTo(14, -56);
    ctx.lineTo(0, -30);
    ctx.lineTo(-14, -56);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#ff3b3b';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * 18, 2);
      ctx.lineTo(dir * 68, -20);
      ctx.lineTo(dir * 56, 12);
      ctx.closePath();
      ctx.fill();
    }
    // Forehead blazing third eye
    ctx.fillStyle = '#ffbb33';
    ctx.beginPath();
    ctx.moveTo(0, -84);
    ctx.lineTo(12, -52);
    ctx.lineTo(0, -24);
    ctx.lineTo(-12, -52);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
  return c;
}
