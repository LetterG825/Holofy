/**
 * Shared GLSL Vertex Shader, Nyquist Anti-Moiré Helpers, Orthogonal Foil/Palette Optics,
 * Parallax, Surface Relief, Top-Coat Studio Glare & Die-Cut Edge Lip.
 */

export const HOLO_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const HOLO_SHARED = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uPatternAlpha;
uniform float uPaletteAlpha;
uniform float uScale;
uniform float uDepth;
uniform float uBgDepth;
uniform float uLineGlow;
uniform float uTexAlpha;
uniform float uGlare;
uniform float uGlareStyle;
uniform float uEdgeSweep;
uniform float uBreakout;
uniform float uTextureMode;
uniform float uHoloPattern;
uniform float uDualLayer;
uniform float uPaletteMode;
uniform float uTextScrim;
uniform float uBrightness;
uniform float uBgBrightness;
uniform float uContrast;
uniform float uSaturation;
uniform vec2 uMaxShift;
uniform vec3 uAccent;
uniform vec3 uBackAccent;
uniform float uBackOuterBorder;
uniform vec3 uBackColor;
uniform vec2 uBackBgDir;
uniform sampler2D tBackBg;
uniform float uBackPattern;
uniform float uEdgeMode;
uniform vec3 uEdgeColor1;
uniform vec3 uEdgeColor2;
uniform float uAspect;
uniform vec3 uView;
uniform sampler2D tPalette;
uniform sampler2D tFrame;
uniform sampler2D tText;

vec3 applyContrastSat(vec3 c) {
  c = (c - 0.5) * uContrast + 0.5;
  float luma = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(luma), c, uSaturation);
  return max(c, vec3(0.0));
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

vec2 hash2(vec2 p) {
  return vec2(hash(p), hash(p + vec2(43.3, 19.7)));
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

// Analytical Nyquist-bandlimited helpers — eliminates periodic aliasing & moiré at any zoom/tilt
float aaSin(float phase) {
  float w = fwidth(phase);
  return sin(phase) * smoothstep(1.35, 0.26, w);
}

// Branch-cut safe angular sine: eliminates the 1px atan(y,x) +-PI seam
float aaSinAngle(float ang, float freq, float offset) {
  float angMod = mod(ang + 6.2831853, 6.2831853);
  float wAng = min(fwidth(ang), fwidth(angMod));
  float w = wAng * abs(freq) + fwidth(offset);
  return sin(ang * freq + offset) * smoothstep(1.35, 0.26, w);
}

float aaCos(float phase) {
  float w = fwidth(phase);
  return cos(phase) * smoothstep(1.35, 0.26, w);
}

float aaFreqFade(vec2 coord) {
  vec2 fw = fwidth(coord);
  return smoothstep(0.42, 0.10, max(fw.x, fw.y));
}

vec3 cyclicCos(float t, vec3 a, vec3 b, vec3 c, vec3 d) {
  return clamp(a + b * cos(6.2831853 * (c * t + d)), 0.0, 1.0);
}

// 10 Built-in Seamless Cyclic Optical Palettes + Mode 10 Custom Multi-Stop LUT
vec3 getFoilColor(float t) {
  if (uPaletteMode < 0.5) {
    return cyclicCos(t, vec3(0.68, 0.64, 0.72), vec3(0.32, 0.34, 0.28), vec3(1.0), vec3(0.00, 0.33, 0.67));
  } else if (uPaletteMode < 1.5) {
    return cyclicCos(t, vec3(0.92, 0.77, 0.44), vec3(0.08, 0.17, 0.24), vec3(1.0), vec3(0.00, 0.05, 0.12));
  } else if (uPaletteMode < 2.5) {
    return cyclicCos(t, vec3(0.55, 0.50, 0.86), vec3(0.45, 0.40, 0.14), vec3(1.0), vec3(0.50, 0.05, 0.25));
  } else if (uPaletteMode < 3.5) {
    return cyclicCos(t, vec3(0.58, 0.76, 0.88), vec3(0.32, 0.22, 0.12), vec3(1.0), vec3(0.62, 0.14, 0.32));
  } else if (uPaletteMode < 4.5) {
    return cyclicCos(t, vec3(0.84, 0.88, 0.94), vec3(0.12, 0.10, 0.06), vec3(1.0), vec3(0.00, 0.08, 0.18));
  } else if (uPaletteMode < 5.5) {
    return cyclicCos(t, vec3(0.86, 0.46, 0.26), vec3(0.14, 0.38, 0.22), vec3(1.0), vec3(0.00, 0.12, 0.28));
  } else if (uPaletteMode < 6.5) {
    return cyclicCos(t, vec3(0.44, 0.80, 0.66), vec3(0.32, 0.18, 0.26), vec3(1.0), vec3(0.32, 0.05, 0.58));
  } else if (uPaletteMode < 7.5) {
    return cyclicCos(t, vec3(0.68, 0.46, 0.82), vec3(0.28, 0.26, 0.18), vec3(1.0), vec3(0.12, 0.42, 0.04));
  } else if (uPaletteMode < 8.5) {
    return cyclicCos(t, vec3(0.92, 0.78, 0.72), vec3(0.08, 0.14, 0.16), vec3(1.0), vec3(0.02, 0.14, 0.28));
  } else if (uPaletteMode < 9.5) {
    return cyclicCos(t, vec3(0.76, 0.46, 0.54), vec3(0.22, 0.34, 0.30), vec3(1.0), vec3(0.00, 0.46, 0.52));
  } else {
    return texture2D(tPalette, vec2(fract(t), 0.5)).rgb;
  }
}

vec3 getTintedFoilColor(float t) {
  return mix(vec3(0.96, 0.97, 1.0), getFoilColor(t), clamp(uPaletteAlpha, 0.0, 1.0));
}

vec3 overlay(vec3 b, vec3 f) {
  return mix(2.0 * b * f, 1.0 - 2.0 * (1.0 - b) * (1.0 - f), step(vec3(0.5), b));
}

float softInside(vec2 p) {
  vec2 d = min(p, 1.0 - p);
  return smoothstep(0.0, 0.015, d.x) * smoothstep(0.0, 0.015, d.y);
}

vec2 subjectParallax(vec2 p, float scaleVal, float depthVal) {
  vec2 vRaw = vec2(uView.x, -uView.y);
  vec2 vBounded = (exp(vRaw * 2.2) - exp(-vRaw * 2.2)) / (exp(vRaw * 2.2) + exp(-vRaw * 2.2));
  vec2 safeShift = clamp(vBounded * depthVal * 0.095, -uMaxShift, uMaxShift);
  float safeScale = max(scaleVal, 0.005);
  return (p - 0.5) / safeScale + 0.5 + safeShift;
}

vec2 bgParallax(vec2 p, float depthVal) {
  vec2 vRaw = vec2(uView.x, -uView.y);
  vec2 vBounded = (exp(vRaw * 2.0) - exp(-vRaw * 2.0)) / (exp(vRaw * 2.0) + exp(-vRaw * 2.0));
  vec2 shift = clamp(vBounded * depthVal * 0.085, vec2(-0.07), vec2(0.07));
  return (p - 0.5) * 0.88 + 0.5 + shift;
}

// 6 Anti-Moiré Physical Surface Textures
vec3 surfaceTextureData(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y * uAspect);
  if (uTextureMode < 0.5) {
    return vec3(0.0);
  } else if (uTextureMode < 1.5) {
    float along = p.x * 0.78 + p.y * 0.62;
    float across = -p.x * 0.62 + p.y * 0.78;
    vec2 c1 = vec2(along * 4.5, across * 68.0);
    vec2 c2 = vec2(along * 9.0, across * 135.0);
    float b1 = (noise(c1) - 0.5) * aaFreqFade(c1);
    float b2 = (noise(c2 + vec2(7.3, 3.1)) - 0.5) * aaFreqFade(c2);
    float streak = b1 * 0.68 + b2 * 0.32;
    return vec3(-0.62 * streak * 0.055, 0.78 * streak * 0.055, streak * 1.15);
  } else if (uTextureMode < 2.5) {
    vec2 sc = p * 120.0;
    float fade = aaFreqFade(sc);
    float n1 = (noise(sc) - 0.5) * fade;
    float n2 = (noise(sc + vec2(19.3, 11.7)) - 0.5) * fade;
    return vec3(n1 * 0.070, n2 * 0.070, n1 * 1.35);
  } else if (uTextureMode < 3.5) {
    vec2 sc1 = p * 95.0;
    vec2 sc2 = vec2(p.x * 145.0, p.y * 38.0);
    vec2 sc3 = vec2(p.x * 38.0, p.y * 145.0);
    float f1 = (noise(sc1) - 0.5) * aaFreqFade(sc1);
    float f2 = (noise(sc2) - 0.5) * aaFreqFade(sc2);
    float f3 = (noise(sc3) - 0.5) * aaFreqFade(sc3);
    return vec3(f2 * 0.045, f3 * 0.045, (f1 * 0.55 + (f2 + f3) * 0.35) * 1.10);
  } else if (uTextureMode < 4.5) {
    float warp = noise(p * 4.2) * 0.16 + noise(p * 9.5) * 0.045;
    vec2 center = vec2(0.5, 0.5 * uAspect);
    vec2 delta = p - center;
    float rad = length(delta);
    float d = rad + warp;
    float ridge = aaCos(d * 118.0);
    vec2 dir = rad > 1e-4 ? (delta / rad) : vec2(1.0, 0.0);
    return vec3(dir * ridge * 0.065, ridge * 0.80);
  } else if (uTextureMode < 5.5) {
    vec2 rot = vec2(p.x + p.y, p.x - p.y) * 34.0;
    float fade = aaFreqFade(rot);
    float sX = aaSin(rot.x * 6.2831853);
    float sY = aaSin(rot.y * 6.2831853);
    float checker = mod(floor(rot.x) + floor(rot.y), 2.0);
    float weave = mix(sX, sY, checker) * fade;
    return vec3(weave * 0.048, -weave * 0.048, weave * 0.75);
  } else {
    // 6: 液态绸缎 (Silk — domain-warped flowing liquid satin normal folds)
    vec2 sp = p * 3.1;
    float w1 = noise(sp + vec2(1.7, 3.2));
    float w2 = noise(sp * 1.65 + vec2(w1 * 1.85, -w1 * 1.45));
    float eps = 0.025;
    float w2x = noise((p + vec2(eps, 0.0)) * 5.115 + vec2(w1 * 1.85, -w1 * 1.45));
    float w2y = noise((p + vec2(0.0, eps)) * 5.115 + vec2(w1 * 1.85, -w1 * 1.45));
    float ph0 = (p.x * 2.35 + p.y * 1.75 + w2 * 2.45) * 3.14159;
    float phX = ((p.x + eps) * 2.35 + p.y * 1.75 + w2x * 2.45) * 3.14159;
    float phY = (p.x * 2.35 + (p.y + eps) * 1.75 + w2y * 2.45) * 3.14159;
    float fade = aaFreqFade(sp * 1.35);
    float f0 = sin(ph0);
    float gx = clamp(((sin(phX) - f0) / eps) * 0.011 * fade, -0.14, 0.14);
    float gy = clamp(((sin(phY) - f0) / eps) * 0.011 * fade, -0.14, 0.14);
    float crest = (0.5 + 0.5 * f0) * fade;
    return vec3(gx, gy, crest);
  }
}

vec3 computeSurfaceNormal(vec3 texData) {
  return normalize(vec3(texData.xy * (1.15 * uTexAlpha), 1.0));
}

vec2 crackedIcePrism(vec2 uv, vec3 V) {
  vec2 q = vec2(uv.x, uv.y * uAspect) * 20.0;
  vec2 id = floor(q);
  vec2 f = fract(q);
  float minD = 9.0;
  vec2 bestId = id;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = hash2(id + g);
      float d = length(g + o - f);
      if (d < minD) {
        minD = d;
        bestId = id + g;
      }
    }
  }
  vec2 rnd = hash2(bestId + 13.7);
  vec2 shardTilt = (rnd - 0.5) * 1.9;
  vec2 shardDiff = (fract((shardTilt - V.xy * 1.45) / 1.9 + 0.5) - 0.5) * 1.9;
  float align = 1.0 - smoothstep(0.0, 0.56, length(shardDiff));
  return vec2(pow(max(align, 0.0), 2.8) * aaFreqFade(q * 0.45), rnd.x + V.x * 0.9 - V.y * 0.6);
}

vec3 hexGrid(vec2 p) {
  const vec2 s = vec2(1.0, 1.7320508);
  vec4 hC = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
  vec4 h = vec4(p - hC.xy * s, p - (hC.zw + 0.5) * s);
  vec2 best = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? h.xy : h.zw;
  vec2 cellId = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? hC.xy : hC.zw + 0.5;
  vec2 a = abs(best);
  float edgeDist = 0.5 - max(dot(a, s * 0.5), a.x);
  return vec3(edgeDist, cellId);
}

float cosmosStars(vec2 uv, vec3 V, float scale) {
  vec2 q = vec2(uv.x, uv.y * uAspect) * scale;
  float fade = aaFreqFade(q * 0.35);
  vec2 id = floor(q);
  vec2 f = fract(q) - 0.5;
  vec2 rnd = hash2(id + 5.1);
  vec2 p = f - (rnd - 0.5) * 0.45;
  float activeCell = step(0.80, hash(id + 29.4));
  float twinkle = pow(max(0.5 + 0.5 * sin(rnd.x * 32.0 + rnd.y * 19.0 + V.x * 16.0 + V.y * 14.0), 0.0), 4.5);
  float dist = length(p);
  float core = 1.0 - smoothstep(0.0, 0.11, dist);
  float spikeH = (1.0 - smoothstep(0.0, 0.028, abs(p.y))) * (1.0 - smoothstep(0.0, 0.34, abs(p.x)));
  float spikeV = (1.0 - smoothstep(0.0, 0.028, abs(p.x))) * (1.0 - smoothstep(0.0, 0.34, abs(p.y)));
  float orb = (1.0 - smoothstep(0.08, 0.24, dist)) * 0.35 * step(0.65, rnd.y);
  return activeCell * twinkle * fade * (core + max(spikeH, spikeV) * 0.9 + orb);
}

float pinpointStars(vec2 p, vec3 V) {
  vec2 q = vec2(p.x, p.y * uAspect) * 56.0;
  float fade = aaFreqFade(q * 0.45);
  vec2 id = floor(q);
  vec2 f = fract(q) - 0.5;
  vec2 rnd = hash2(id + 3.3);
  vec2 d = f - (rnd - 0.5) * 0.5;
  float dotM = 1.0 - smoothstep(0.03, 0.14, length(d));
  float sparse = step(0.88, hash(id + 8.8));
  float twinkle = pow(max(0.5 + 0.5 * sin(rnd.x * 40.0 + rnd.y * 23.0 + V.x * 24.0 + V.y * 20.0), 0.0), 6.0);
  return dotM * sparse * twinkle * fade;
}

vec4 evalHoloLayer(vec2 uv, vec2 pCoord, vec3 Vopt, float viewYaw, float viewPitch, float cardSheen, vec3 inkFilter, float layerIdx) {
  float isB = step(0.5, layerIdx);
  vec2 pUv = uv + isB * vec2(0.37, 0.23);
  vec2 pBu = pCoord + isB * vec2(0.29, 0.19);
  float tiltDiag = isB < 0.5
    ? ((uv.x - 0.5) * 0.74 + (uv.y - 0.5) * 0.48)
    : ((uv.x - 0.5) * 0.74 - (uv.y - 0.5) * 0.48);
  float beamPhase = tiltDiag + viewYaw * 2.38 - viewPitch * 2.38 + isB * 0.78;
  float distFromBeam = abs(fract(beamPhase / 1.55 + 0.5) - 0.5) * 1.55;
  float lightWindow = 0.36 + 0.64 * smoothstep(0.76, 0.0, distFromBeam);
  float beamSharp = exp(-distFromBeam * distFromBeam * 22.0);
  float beamWash = exp(-distFromBeam * distFromBeam * 14.0);

  float basePhase = uv.x * 0.55 - uv.y * 0.38 + viewYaw * 3.15 - viewPitch * 3.15 + noise(pUv * 2.5) * 0.08 + isB * 0.28;
  vec3 foilColor = getTintedFoilColor(basePhase);
  vec3 pureChroma = getFoilColor(basePhase);
  vec3 patternGlow = vec3(0.0);
  float patOverlay = 0.0;

  if (uHoloPattern < 0.5) {
    // 0: 平滑斜闪
    float beamCore = exp(-distFromBeam * distFromBeam * 54.0);
    float beamHalo = exp(-distFromBeam * distFromBeam * 15.0);
    patOverlay = uPatternAlpha * (0.04 + beamHalo * 0.12 + beamCore * 0.16);
    patternGlow = foilColor * (beamCore * 0.48 + beamHalo * 0.12 + cardSheen * 0.08) * uPatternAlpha;
  } else if (uHoloPattern < 1.5) {
    // 1: 碎镜棱镜
    vec2 prism = crackedIcePrism(pUv, Vopt);
    vec3 shardColor = getTintedFoilColor(prism.y + isB * 0.26);
    float prismVis = pow(max(prism.x, 0.0), 1.32) * (0.10 + 0.90 * lightWindow);
    patOverlay = uPatternAlpha * (0.05 + prismVis * 0.16);
    patternGlow = shardColor * (prismVis * 0.30 + beamSharp * 0.10) * uPatternAlpha;
  } else if (uHoloPattern < 2.5) {
    // 2: 宇宙星尘 (merged multi-scale cosmos stars + pinpoint diamond dust)
    float sBig = cosmosStars(pBu, Vopt, 14.0);
    float sMid = cosmosStars(pBu + vec2(0.37, 0.19), Vopt, 24.0) * 0.62;
    float sPin = pinpointStars(pBu, Vopt) * 0.85;
    float sFine = cosmosStars(pBu + 0.13, Vopt, 30.0) * 0.40;
    vec3 cosCol = getTintedFoilColor(basePhase + 0.22);
    vec3 sparkCol = mix(vec3(0.96, 0.97, 1.0), foilColor, 0.45 * clamp(uPaletteAlpha, 0.0, 1.0));
    float cosVis = (sBig + sMid) * (0.16 + 0.84 * lightWindow);
    float fineVis = (sPin + sFine) * (0.28 + 0.72 * lightWindow);
    patOverlay = uPatternAlpha * (0.05 + lightWindow * 0.10);
    patternGlow = (cosCol * cosVis * 0.40 + sparkCol * fineVis * 0.50 + foilColor * beamSharp * 0.12) * uPatternAlpha;
  } else if (uHoloPattern < 3.5) {
    // 3: 激光微栅
    float along = isB < 0.5 ? (uv.x * 0.72 + uv.y * 0.69) : (uv.x * 0.69 - uv.y * 0.72);
    float across = isB < 0.5 ? (uv.x * 0.69 - uv.y * 0.72) : (uv.x * 0.72 + uv.y * 0.69);
    vec2 lc1 = vec2(along * 2.8, across * 38.0 + Vopt.x * 2.8);
    vec2 lc2 = vec2(along * 5.2, across * 76.0 - Vopt.y * 2.4);
    float ribbon = noise(lc1) * 0.65 + noise(lc2) * 0.35 * aaFreqFade(lc2);
    float scan = smoothstep(0.32, 0.84, ribbon);
    vec3 laserCol = getTintedFoilColor(across * 0.85 + Vopt.x * 1.8 - Vopt.y * 1.4 + isB * 0.30);
    patOverlay = uPatternAlpha * (0.06 + beamSharp * 0.14);
    patternGlow = laserCol * (beamSharp * (0.18 + scan * 0.28) + lightWindow * 0.07) * uPatternAlpha;
  } else if (uHoloPattern < 4.5) {
    // 4: 不规则金箔
    float n1 = noise(vec2(pUv.x, pUv.y * uAspect) * 26.0);
    float n2 = noise(vec2(pUv.x, pUv.y * uAspect) * 54.0 + 7.3);
    float flake = smoothstep(0.70, 0.79, n1 * 0.64 + n2 * 0.44);
    vec3 leafCol = getTintedFoilColor(0.55 + Vopt.x * 0.7 - Vopt.y * 0.6 + n2 * 0.3 + isB * 0.24);
    patOverlay = uPatternAlpha * 0.04;
    patternGlow = leafCol * flake * (0.08 + lightWindow * 0.30 + cardSheen * 0.24) * uPatternAlpha;
  } else if (uHoloPattern < 5.5) {
    // 5: 水波涟漪
    vec2 pc = vec2(uv.x - 0.5, (uv.y - 0.5) * uAspect);
    float dist = length(pc);
    float wave = 0.5 + 0.5 * aaSin(dist * 54.0 - (Vopt.x * 6.2 - Vopt.y * 5.8) + noise(pc * 5.5) * 2.0 + isB * 3.14159);
    float crest = pow(max(wave, 0.0), 3.0) * (0.12 + 0.88 * lightWindow);
    vec3 waveCol = getTintedFoilColor(dist * 1.5 + Vopt.x * 1.2 - Vopt.y * 1.1 + isB * 0.28);
    patOverlay = uPatternAlpha * (0.05 + crest * 0.13);
    patternGlow = waveCol * (crest * 0.26 + beamSharp * 0.10) * uPatternAlpha;
  } else if (uHoloPattern < 6.5) {
    // 6: 棋盘格栅
    vec2 grid = vec2(uv.x * 18.0, uv.y * 18.0 * uAspect);
    float fade = aaFreqFade(grid * 0.55);
    vec2 cid = floor(grid);
    vec2 cf = fract(grid);
    float parity = mod(cid.x + cid.y + isB, 2.0);
    float facetPhase = beamPhase + (parity - 0.5) * 0.24 + (hash(cid) - 0.5) * 0.14;
    float facetDist = abs(fract(facetPhase / 1.55 + 0.5) - 0.5) * 1.55;
    float bevel = smoothstep(0.0, 0.14, min(min(cf.x, 1.0 - cf.x), min(cf.y, 1.0 - cf.y)));
    float facet = (0.14 + 0.86 * exp(-facetDist * facetDist * 14.0)) * mix(1.0, bevel, fade);
    vec3 mosCol = getTintedFoilColor(basePhase + parity * 0.25 + hash(cid) * 0.22);
    patOverlay = uPatternAlpha * (0.05 + facet * 0.14);
    patternGlow = mosCol * (facet * 0.30 + beamSharp * 0.06) * uPatternAlpha;
  } else if (uHoloPattern < 7.5) {
    // 7: 旋涡星云
    vec2 pc = vec2(uv.x - 0.5, (uv.y - 0.5) * uAspect);
    float r = length(pc);
    float ang = r > 1e-5 ? atan(pc.y, pc.x) : 0.0;
    float dirSign = mix(1.0, -1.0, isB);
    float swirl = 0.5 + 0.5 * aaSinAngle(ang, 5.0 * dirSign, r * 24.0 - Vopt.x * 6.8 + Vopt.y * 6.2 + isB * 3.14159);
    float arms = pow(max(swirl, 0.0), 3.8) * smoothstep(0.04, 0.28, r);
    vec3 swCol = getTintedFoilColor(ang * 0.31831 + r * 1.2 + Vopt.x * 1.1 - Vopt.y * 0.9 + isB * 0.30);
    patOverlay = uPatternAlpha * (0.05 + arms * 0.13);
    patternGlow = swCol * (arms * (0.14 + 0.86 * lightWindow) * 0.34 + beamSharp * 0.10) * uPatternAlpha;
  } else if (uHoloPattern < 8.5) {
    // 8: 蜂巢晶格
    vec2 hq = vec2(pUv.x, pUv.y * uAspect) * 16.0;
    float fade = aaFreqFade(hq * 0.55);
    vec3 hx = hexGrid(hq);
    float edgeLine = (1.0 - smoothstep(0.02, 0.10, hx.x)) * fade;
    float cellRnd = hash(hx.yz);
    float cellFlash = pow(max(0.5 + 0.5 * sin(cellRnd * 14.0 + Vopt.x * 7.2 - Vopt.y * 6.8), 0.0), 4.2);
    vec3 hexCol = getTintedFoilColor(cellRnd * 0.75 + Vopt.x * 1.3 - Vopt.y * 1.1 + isB * 0.26);
    float vis = (edgeLine * 0.52 + cellFlash * 0.46) * (0.12 + 0.88 * lightWindow);
    patOverlay = uPatternAlpha * (0.04 + cellFlash * 0.12);
    patternGlow = hexCol * (vis * 0.28 + beamSharp * 0.09) * uPatternAlpha;
  } else if (uHoloPattern < 9.5) {
    // 9: 烫金云纹
    vec2 p = vec2(pUv.x, pUv.y * uAspect) * 4.8;
    float w1 = noise(p + vec2(Vopt.x * 0.45, -Vopt.y * 0.45));
    float w2 = noise(p * 1.7 + vec2(w1 * 2.2, -w1 * 1.6));
    float ribbon = smoothstep(0.40, 0.51, w2) * (1.0 - smoothstep(0.54, 0.66, w2));
    float ribbon2 = smoothstep(0.68, 0.75, w2) * (1.0 - smoothstep(0.77, 0.84, w2));
    float cloudMask = clamp(ribbon * 0.90 + ribbon2 * 0.65, 0.0, 1.0);
    vec3 cloudCol = getTintedFoilColor(w1 * 0.8 + Vopt.x * 1.2 - Vopt.y * 1.0 + 0.15 + isB * 0.28);
    patOverlay = uPatternAlpha * (0.04 + cloudMask * 0.11);
    patternGlow = cloudCol * (cloudMask * (0.10 + 0.90 * lightWindow) * 0.29 + beamSharp * 0.09) * uPatternAlpha;
  } else if (uHoloPattern < 10.5) {
    // 10: 放射光束
    vec2 dc = vec2((uv.x - 0.5) * 0.92, (uv.y - 0.58) * 0.92 * uAspect);
    float r = length(dc);
    float ang = (r > 1e-5 ? atan(dc.y, dc.x) : 0.0) + isB * 0.112;
    vec2 dirU = vec2(cos(ang), sin(ang));
    float rayCoarse = noise(dirU * 5.2 + vec2(Vopt.x * 1.35, -Vopt.y * 1.25) + isB * vec2(6.4, 2.7));
    float rayMed = noise(dirU * 14.0 - vec2(Vopt.x * 1.85, Vopt.y * 1.65) + vec2(3.7, 1.9) + isB * vec2(4.1, 8.3));
    float rayFine = 0.5 + 0.5 * aaSinAngle(ang, 28.0, Vopt.x * 5.4 - Vopt.y * 4.8 + isB * 3.14159);
    float spokes = pow(clamp(rayCoarse * 0.40 + rayMed * 0.36 + rayFine * 0.32, 0.0, 1.0), 1.60);
    float fineStreaks = pow(max(rayFine, 0.0), 2.3) * (0.48 + 0.52 * rayMed);
    float radialEnv = smoothstep(0.02, 0.16, r) * (1.0 - smoothstep(0.68, 1.32, r));
    float coreHalo = exp(-r * 2.8) * 0.32;
    vec3 sunCol = getTintedFoilColor(ang * 0.31831 + Vopt.x * 1.25 - Vopt.y * 1.15 + r * 0.14 + isB * 0.34);
    float tiltGate = 0.44 + 0.56 * lightWindow;
    float sunVis = ((spokes * 0.90 + fineStreaks * 0.56) * radialEnv + coreHalo) * tiltGate;
    patOverlay = uPatternAlpha * (0.09 + sunVis * 0.22);
    vec3 sunReflect = sunCol * (sunVis * 0.74 + beamSharp * 0.14) * uPatternAlpha;
    patternGlow = sunReflect * mix(vec3(1.0), 1.0 / max(inkFilter, vec3(0.42)), 0.48);
  } else if (uHoloPattern < 11.5) {
    // 11: 油膜虹彩
    vec2 op = vec2(pUv.x, pUv.y * uAspect) * 2.4;
    float warp1 = noise(op + vec2(Vopt.x * 0.72, -Vopt.y * 0.68));
    float warp2 = noise(op * 1.65 + vec2(warp1 * 1.8, -warp1 * 1.4));
    float filmPhase = warp2 * 1.35 + uv.x * 0.35 - uv.y * 0.25 + Vopt.x * 1.75 - Vopt.y * 1.55 + isB * 0.30;
    vec3 oilCol = getTintedFoilColor(filmPhase);
    float oilPool = smoothstep(0.18, 0.88, warp2) * (0.18 + 0.82 * lightWindow);
    patOverlay = uPatternAlpha * (0.08 + oilPool * 0.20);
    patternGlow = oilCol * (oilPool * 0.38 + beamSharp * 0.14) * uPatternAlpha;
  } else {
    // 12: 局部冷烫 (Spot Foil — keeps card base matte/velvet and focuses holo brilliance on frame, text & lineart)
    return vec4(vec3(0.0), 0.0);
  }

  // Orthogonal soft chromatic iridescent wash driven strictly by uPaletteAlpha (gives smooth color halo even when uPatternAlpha == 0)
  float palAmt = clamp(uPaletteAlpha, 0.0, 1.0);
  float chromaSolo = 1.0 - clamp(uPatternAlpha * 0.65, 0.0, 0.72);
  float chromaWash = palAmt * (0.04 + beamWash * 0.14) * chromaSolo;
  vec3 chromaGlow = pureChroma * palAmt * (beamWash * 0.24 + cardSheen * 0.06) * chromaSolo;

  return vec4(patternGlow + chromaGlow, patOverlay + chromaWash);
}

vec4 evalHoloFoil(vec2 uv, vec2 pCoord, vec3 Vopt, float viewYaw, float viewPitch, float cardSheen, vec3 inkFilter) {
  vec4 layerA = evalHoloLayer(uv, pCoord, Vopt, viewYaw, viewPitch, cardSheen, inkFilter, 0.0);
  if (uDualLayer > 0.5) {
    vec4 layerB = evalHoloLayer(uv, pCoord, Vopt, viewYaw, viewPitch, cardSheen, inkFilter, 1.0);
    float altWave = 0.5 + 0.5 * sin((viewYaw * 4.2 + viewPitch * 4.2) + (uv.x - 0.5) * 0.85);
    float altMix = smoothstep(0.18, 0.82, altWave);
    return mix(layerA, layerB, altMix);
  }
  return layerA;
}

vec3 applySurfaceRelief(vec3 col, vec3 texData, vec3 foilTint, float cardSheen, float beamSharp) {
  if (uTexAlpha <= 0.0001 || uTextureMode < 0.5) return col;
  float surfLight = 0.18 + cardSheen * 1.25 + beamSharp * 0.55;
  vec3 delta = vec3(0.0);
  if (uTextureMode < 1.5) {
    delta = vec3(texData.z) * 0.028 * surfLight;
  } else if (uTextureMode < 2.5) {
    float gritSpark = pow(max(0.0, texData.z), 2.2) * (0.026 + cardSheen * 0.14 + beamSharp * 0.065);
    delta = mix(vec3(1.0), foilTint, 0.25) * gritSpark;
  } else if (uTextureMode < 3.5) {
    delta = vec3(texData.z * 0.028);
  } else if (uTextureMode < 4.5) {
    float ridgeLight = max(0.0, texData.z) * (0.016 + beamSharp * 0.12 + cardSheen * 0.11);
    delta = mix(vec3(1.0), foilTint, 0.50) * ridgeLight;
  } else if (uTextureMode < 5.5) {
    delta = vec3(texData.z) * 0.028 * surfLight;
  } else {
    float silkFold = pow(max(0.0, texData.z), 1.85) * (0.024 + cardSheen * 0.24 + beamSharp * 0.12);
    delta = mix(vec3(0.95, 0.97, 1.0), foilTint, 0.48) * silkFold;
  }
  return col + delta * uTexAlpha;
}

// 4x Rotated-Grid Supersampling (26.6 deg N-Rooks) for premultiplied vector/text overlays:
// eliminates shallow-angle thin-line roping ("螺旋麻花") & small-subtitle shimmer while preserving razor sharpness.
vec4 sampleOverlayAA(sampler2D tex, vec2 uv) {
  vec2 dx = dFdx(uv);
  vec2 dy = dFdy(uv);
  vec4 s0 = texture2D(tex, clamp(uv + dx * 0.375 + dy * 0.125, 0.0, 1.0));
  vec4 s1 = texture2D(tex, clamp(uv - dx * 0.125 + dy * 0.375, 0.0, 1.0));
  vec4 s2 = texture2D(tex, clamp(uv - dx * 0.375 - dy * 0.125, 0.0, 1.0));
  vec4 s3 = texture2D(tex, clamp(uv + dx * 0.125 - dy * 0.375, 0.0, 1.0));
  return (s0 + s1 + s2 + s3) * 0.25;
}

vec3 evalStampedFrame(vec4 frameTex, vec2 uv, vec3 foilTint, float cardSheen, float beamSharp, float viewYaw, float viewPitch) {
  vec3 fRgb = frameTex.a > 0.002 ? clamp(frameTex.rgb / frameTex.a, 0.0, 1.0) : vec3(0.0);
  float isSpot = step(11.5, uHoloPattern);
  float rawBright = smoothstep(0.18, 0.48, dot(fRgb, vec3(0.299, 0.587, 0.114)));
  float frameBright = mix(rawBright, max(rawBright, 0.72), isSpot);
  float edgePulse = pow(max(0.5 + 0.5 * sin((uv.x * 2.1 + uv.y * 1.6 + viewYaw * 2.8 - viewPitch * 2.2) * 3.14159), 0.0), 10.0);
  float holoAmt = clamp(max(uPatternAlpha, uPaletteAlpha * 0.75), 0.0, 1.25);
  float sheenGate = clamp(uGlare + 0.25, 0.0, 1.2);
  vec3 baseStamped = fRgb * (0.96 + (cardSheen * 0.42 * sheenGate + edgePulse * uEdgeSweep * 0.72) * frameBright) +
                     foilTint * (beamSharp * 0.24 * holoAmt + edgePulse * uEdgeSweep * 0.42) * frameBright;
  vec3 spotShimmer = foilTint * (0.14 + beamSharp * 0.62 + cardSheen * 0.38 + edgePulse * 0.52) * holoAmt * frameBright;
  return baseStamped + spotShimmer * isSpot;
}

vec3 evalStampedText(vec3 col, vec2 uv, vec3 foilTint, float cardSheen, float beamSharp) {
  vec4 text = sampleOverlayAA(tText, uv);
  vec3 tRgb = text.a > 0.002 ? clamp(text.rgb / text.a, 0.0, 1.0) : vec3(0.0);
  float isSpot = step(11.5, uHoloPattern);
  float rawBright = smoothstep(0.18, 0.50, dot(tRgb, vec3(0.299, 0.587, 0.114)));
  float textBright = mix(rawBright, max(rawBright, 0.78), isSpot);
  float holoAmt = clamp(max(uPatternAlpha, uPaletteAlpha * 0.70), 0.0, 1.20);
  vec3 stampedText = tRgb * (0.98 + cardSheen * 0.28 * textBright) +
                     foilTint * (beamSharp * 0.18 + cardSheen * 0.10) * holoAmt * textBright;
  vec3 spotText = mix(tRgb * 0.72, foilTint * 1.15, clamp(0.32 + beamSharp * 0.55 + cardSheen * 0.30, 0.0, 0.88)) +
                  foilTint * (beamSharp * 0.58 + cardSheen * 0.32) * holoAmt * textBright;
  return mix(col, mix(stampedText, spotText, isSpot * clamp(holoAmt, 0.0, 1.0)), text.a);
}

vec3 evalTopGlare(vec2 uv, vec3 V, float viewYaw, float viewPitch) {
  if (uGlareStyle < 0.5) {
    // 0: 柔和面光
    vec2 glareCenter = vec2(0.5 - V.x * 0.62, 0.52 + V.y * 0.58);
    float d = length((uv - glareCenter) * vec2(1.0, 1.38));
    float softbox = smoothstep(0.76, 0.0, d);
    return vec3(1.0, 0.99, 0.97) * (softbox * softbox * 0.24);
  } else if (uGlareStyle < 1.5) {
    // 1: 斜向灯带
    float lampAxis = (uv.x - 0.5) * 0.48 - (uv.y - 0.5) * 0.88;
    float lampPhase = lampAxis + viewYaw * 2.15 + viewPitch * 2.15;
    float distLamp = abs(fract(lampPhase / 1.65 + 0.5) - 0.5) * 1.65;
    float softWrap = exp(-distLamp * distLamp * 12.0) * 0.12;
    float tubeCore = exp(-distLamp * distLamp * 95.0) * 0.22;
    return vec3(0.98, 0.99, 1.0) * (softWrap + tubeCore);
  } else if (uGlareStyle < 2.5) {
    // 2: 双侧轮廓光
    float rimL = smoothstep(0.28, 0.0, uv.x) * clamp(0.35 - V.x * 1.4, 0.0, 1.0);
    float rimR = smoothstep(0.28, 0.0, 1.0 - uv.x) * clamp(0.35 + V.x * 1.4, 0.0, 1.0);
    float rimT = smoothstep(0.20, 0.0, 1.0 - uv.y) * clamp(0.30 + V.y * 1.2, 0.0, 1.0);
    return vec3(0.92, 0.96, 1.0) * (rimL * rimL + rimR * rimR) * 0.34 +
           vec3(1.0, 0.97, 0.92) * (rimT * rimT) * 0.22;
  } else if (uGlareStyle < 3.5) {
    // 3: 十字星芒 (anchored lower-left (0.24, 0.30) at frontal gaze to keep subject & title unobstructed)
    vec2 fc = vec2(0.24 - V.x * 0.52, 0.30 + V.y * 0.46);
    vec2 dp = uv - fc;
    float spikeH = exp(-abs(dp.y) * 34.0) * smoothstep(0.62, 0.0, abs(dp.x)) * 0.34;
    float spikeV = exp(-abs(dp.x) * 40.0) * smoothstep(0.46, 0.0, abs(dp.y)) * 0.22;
    float core = exp(-length(dp * vec2(1.0, 1.45)) * 11.0) * 0.36;
    return vec3(1.0, 0.98, 0.94) * (spikeH + spikeV + core);
  } else if (uGlareStyle < 4.5) {
    // 4: 镀膜偏振
    float fresnel = pow(max(1.0 - clamp(V.z, 0.0, 1.0), 0.0), 1.8);
    float arPhase = (uv.x - 0.5) * 0.55 + (uv.y - 0.5) * 0.65 + V.x * 1.1 - V.y * 0.8;
    vec3 arCoat = mix(vec3(0.24, 0.88, 0.72), vec3(0.72, 0.36, 0.96), 0.5 + 0.5 * sin(arPhase * 3.14159));
    float sheenBand = exp(-arPhase * arPhase * 5.5) * 0.14;
    return arCoat * (fresnel * 0.24 + sheenBand);
  }
  return vec3(0.0);
}

vec3 applyTopCoatAndGlare(vec3 col, vec2 uv, vec3 V, float viewYaw, float viewPitch, vec3 foilTint, float cardSheen) {
  vec3 glareAdd = evalTopGlare(uv, V, viewYaw, viewPitch);
  float isMatte = step(2.5, uTextureMode) * (1.0 - step(3.5, uTextureMode));
  float hasCoat = 1.0 - step(4.5, uGlareStyle);
  vec3 clearCoat = mix(vec3(1.0), foilTint, 0.18) * cardSheen * mix(0.18, 0.035, isMatte) * hasCoat;
  return col + (glareAdd + clearCoat) * uGlare;
}

vec3 applyCutEdgeLip(vec3 col, vec2 uv, vec3 V, float viewYaw, float viewPitch, float cardSheen) {
  vec2 ed = min(uv, 1.0 - uv);
  float edDist = min(ed.x, ed.y * uAspect);
  float lipW = max(0.0055, fwidth(edDist) * 1.5);
  float cutLip = 1.0 - smoothstep(0.0, lipW, edDist);
  vec3 lipColor = uEdgeColor1;
  if (uEdgeMode > 0.5 && uEdgeMode < 1.5) {
    lipColor = mix(uEdgeColor2, uEdgeColor1, uv.y);
  } else if (uEdgeMode >= 1.5 && uEdgeMode < 2.5) {
    float ePhase = uv.y * 0.85 + uv.x * 0.45 + V.x * 1.6 - V.y * 0.9;
    lipColor = cyclicCos(ePhase, vec3(0.65, 0.62, 0.70), vec3(0.35, 0.35, 0.30), vec3(1.0), vec3(0.0, 0.33, 0.67));
  } else if (uEdgeMode >= 2.5 && uEdgeMode < 3.5) {
    float brush = 0.88 + 0.12 * aaSin(uv.y * 180.0 + uv.x * 60.0);
    lipColor = mix(uEdgeColor1 * 0.55, vec3(1.0), clamp(cardSheen * 0.85, 0.0, 0.78)) * brush;
  } else if (uEdgeMode >= 3.5 && uEdgeMode < 4.5) {
    float nf = 0.5 + 0.5 * sin(uv.y * 6.283 + viewYaw * 3.6 - viewPitch * 2.4 + uv.x * 3.14);
    lipColor = mix(uEdgeColor2, uEdgeColor1, nf) * 1.2;
  } else if (uEdgeMode >= 4.5) {
    float facet = smoothstep(0.28, 0.76, noise(vec2(uv.x * 24.0, uv.y * 76.0)));
    lipColor = uEdgeColor1 * (0.65 + facet * 0.55);
  }
  return mix(col, col * 0.85 + lipColor * (0.28 + cardSheen * 0.40), cutLip * 0.52);
}
`;
