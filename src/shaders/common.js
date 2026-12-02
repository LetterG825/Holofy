/**
 * Shared GLSL Vertex Shader, Nyquist Anti-Moiré Helpers, Palettes, Parallax & Surface Relief.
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
uniform float uFoil;
uniform float uScale;
uniform float uDepth;
uniform float uBgDepth;
uniform float uSparkle;
uniform float uLineGlow;
uniform float uGloss;
uniform float uGlare;
uniform float uGlareStyle;
uniform float uEdgeSweep;
uniform float uBreakout;
uniform float uTextureMode;
uniform float uHoloPattern;
uniform float uDualLayer;
uniform float uPaletteMode;
uniform float uMoodDark;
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
uniform float uBackPattern;
uniform float uEdgeMode;
uniform vec3 uEdgeColor1;
uniform vec3 uEdgeColor2;
uniform float uAspect;
uniform vec3 uView;
uniform sampler2D tPalette;

vec3 gradeColor(vec3 c) {
  c *= uBrightness;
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
  float safeScale = max(uScale, 0.005);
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
  } else {
    vec2 rot = vec2(p.x + p.y, p.x - p.y) * 34.0;
    float fade = aaFreqFade(rot);
    float sX = aaSin(rot.x * 6.2831853);
    float sY = aaSin(rot.y * 6.2831853);
    float checker = mod(floor(rot.x) + floor(rot.y), 2.0);
    float weave = mix(sX, sY, checker) * fade;
    return vec3(weave * 0.048, -weave * 0.048, weave * 0.75);
  }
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
  // Physically driven strictly by card viewing angle (zero self-blinking when still)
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
`;
