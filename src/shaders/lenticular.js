/**
 * Lenticular (Dual-Image A/B Flip) Shaders with Nyquist Ridge Anti-Moiré Filtering.
 */

export const LENT_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vView;
uniform mat4 uRootInverse;

void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vView = (uRootInverse * vec4(cameraPosition, 1.0)).xyz - position;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const LENT_COMMON = /* glsl */ `
precision highp float;
varying vec2 vUv;
varying vec3 vView;

uniform sampler2D tA;
uniform sampler2D tB;
uniform sampler2D tFrame;
uniform sampler2D tText;
uniform sampler2D tLineA;
uniform sampler2D tLineB;

uniform float uFlip;
uniform float uSoft;
uniform float uSweep;
uniform float uPitch;
uniform float uStripe;
uniform float uRefract;
uniform float uDepth;
uniform float uFoil;
uniform float uParticles;
uniform float uGlow;
uniform float uGloss;
uniform float uTextScrim;
uniform float uBrightness;
uniform float uContrast;
uniform float uSaturation;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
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

vec3 spectrum(float t) {
  return 0.55 + 0.45 * cos(6.283 * (t + vec3(0.0, 0.32, 0.66)));
}

float phase(vec3 V, out float lens, out float aa) {
  float pitchFw = fwidth(vUv.x * uPitch);
  aa = smoothstep(0.58, 0.14, pitchFw);
  // Real-world periodic cylindrical lenticular viewing lobes: smoothly & continuously flips A <-> B <-> A <-> B
  float a = degrees(atan(V.x, max(V.z, 0.001))) + (vUv.x - 0.5) * uSweep;
  float halfPeriod = max(uFlip, 1.0);
  float t = abs(fract(a / (2.0 * halfPeriod) + 0.5) * 2.0 - 1.0);
  lens = (fract(vUv.x * uPitch) - 0.5) * aa;
  float ridgeMod = lens * uStripe * 0.25;
  float halfSoft = clamp(uSoft, 0.06, 0.48);
  return smoothstep(0.5 - halfSoft, 0.5 + halfSoft, clamp(t + ridgeMod, 0.0, 1.0));
}

vec2 artUV(vec3 V, float lens) {
  vec2 shift = clamp(vec2(V.x, -V.y) / max(abs(V.z), 0.45) * uDepth * 0.04, vec2(-0.006), vec2(0.006));
  return clamp((vUv - 0.5) * 0.988 + 0.5 + shift + vec2(lens * uRefract / max(uPitch, 1.0), 0.0), 0.0, 1.0);
}
`;

export const LENT_FRONT_FRAGMENT = LENT_COMMON + /* glsl */ `
void main() {
  vec3 V = normalize(vView);
  float lens;
  float aa;
  float m = phase(V, lens, aa);
  vec2 uv = artUV(V, lens);

  vec3 colA = texture2D(tA, uv).rgb;
  vec3 colB = texture2D(tB, uv).rgb;
  vec3 c = mix(colA, colB, m);

  // Realistic PET lenticular cylindrical lens sheen + subtle overhead catchlight
  float ridgeSpec = pow(max(0.0, 1.0 - abs(lens + V.x * 0.42) * 3.8), 6.0) * 0.032 * uGloss * aa;
  float broadSheen = pow(max(0.0, dot(normalize(vec3(lens * 0.22, 0.0, 1.0)), normalize(vec3(-0.32, 0.42, 0.85) + V))), 32.0) * 0.14 * uGloss;
  c += vec3(ridgeSpec + broadSheen);

  float textScrim = uTextScrim * smoothstep(0.24, 0.0, vUv.y) * 0.62;
  c *= (1.0 - textScrim);

  vec4 fr = texture2D(tFrame, vUv);
  c = mix(c, fr.rgb, fr.a);

  vec4 txt = texture2D(tText, vUv);
  c = mix(c, txt.rgb, txt.a);

  c *= uBrightness;
  c = (c - 0.5) * uContrast + 0.5;
  float luma = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(luma), c, uSaturation);

  gl_FragColor = vec4(pow(max(c, vec3(0.0)), vec3(2.2)), 1.0);
}
`;

export function createLentEffectFragment(kind) {
  let body = '';
  if (kind === 'foil') {
    body = /* glsl */ `
      // Crisp, narrow optical holographic catchlight ribbon (pure additive light, never fogs the whole card)
      float yaw = atan(V.x, max(V.z, 0.001));
      float pitch = atan(V.y, max(V.z, 0.001));
      float dPhase = (vUv.x - 0.5) * 0.75 - (vUv.y - 0.5) * 0.46 + yaw * 1.55 - pitch * 1.15;
      float dDiag = abs(fract(dPhase / 1.75 + 0.5) - 0.5) * 1.75;
      float coreRibbon = exp(-dDiag * dDiag * 48.0);
      float prismEdge = exp(-dDiag * dDiag * 16.0) * 0.22;
      float ridgeCatch = 0.68 + 0.32 * pow(max(0.0, 1.0 - abs(lens + V.x * 0.38) * 3.0), 3.0) * aa;
      vec3 prismRgb = mix(vec3(1.0), spectrum(dPhase * 0.85 + yaw * 0.60 + 0.35), 0.78);
      vec3 prismLinear = pow(max(prismRgb, vec3(0.0)), vec3(2.2));
      float intensity = (coreRibbon * 0.36 + prismEdge * 0.12) * ridgeCatch * uFoil;
      c = prismLinear * intensity;
      a = 1.0;
      if (intensity < 0.0015) discard;
    `;
  } else if (kind === 'lines') {
    body = /* glsl */ `
      float lineA = texture2D(tLineA, uv).r;
      float lineB = texture2D(tLineB, uv).r;
      float line = mix(lineA, lineB, m);
      float yaw = atan(V.x, max(V.z, 0.001));
      float pitch = atan(V.y, max(V.z, 0.001));
      float dPhase = (vUv.x - 0.5) * 0.82 + (vUv.y - 0.5) * 0.36 + yaw * 1.55 - pitch * 1.10;
      float dLine = abs(fract(dPhase / 1.75 + 0.5) - 0.5) * 1.75;
      float sweep = 0.18 + 0.82 * exp(-dLine * dLine * 28.0);
      vec3 tintRgb = mix(vec3(0.55, 0.85, 1.0), vec3(1.0, 0.76, 0.38), m);
      vec3 tintLinear = pow(max(tintRgb, vec3(0.0)), vec3(2.2));
      float intensity = line * uGlow * 0.72 * sweep;
      c = tintLinear * intensity;
      a = 1.0;
      if (intensity < 0.0015) discard;
    `;
  } else {
    body = /* glsl */ `
      // Dual-scale angle-driven holographic star glints & diamond dust (ZERO fake uTime blinking when still!)
      float yaw = atan(V.x, max(V.z, 0.001));
      float pitch = atan(V.y, max(V.z, 0.001));
      vec2 q1 = vUv * 46.0;
      float pFade1 = smoothstep(0.65, 0.16, max(fwidth(q1.x), fwidth(q1.y)));
      vec2 id1 = floor(q1);
      vec2 f1 = fract(q1) - 0.5;
      float s1a = hash(id1);
      float s1b = hash(id1 + vec2(17.3, 41.9));
      vec2 d1 = f1 - (vec2(s1a, s1b) - 0.5) * 0.42;
      float core1 = 1.0 - smoothstep(0.02, 0.11, length(d1));
      float cross1 = (1.0 - smoothstep(0.008, 0.032, abs(d1.y))) * (1.0 - smoothstep(0.06, 0.28, abs(d1.x)))
                   + (1.0 - smoothstep(0.008, 0.032, abs(d1.x))) * (1.0 - smoothstep(0.06, 0.28, abs(d1.y)));
      float align1 = pow(max(0.5 + 0.5 * sin(s1a * 31.4 + s1b * 19.7 + yaw * 14.0 - pitch * 12.0), 0.0), 7.5);
      float star1 = max(core1, cross1 * 0.72) * step(0.925, s1a) * align1 * pFade1;

      vec2 q2 = vUv * 96.0;
      float pFade2 = smoothstep(0.60, 0.16, max(fwidth(q2.x), fwidth(q2.y)));
      vec2 id2 = floor(q2);
      vec2 f2 = fract(q2) - 0.5;
      float s2a = hash(id2 + vec2(7.1, 3.7));
      float s2b = hash(id2 + vec2(29.3, 11.1));
      vec2 d2 = f2 - (vec2(s2a, s2b) - 0.5) * 0.44;
      float dot2 = 1.0 - smoothstep(0.02, 0.13, length(d2));
      float align2 = pow(max(0.5 + 0.5 * sin(s2a * 41.2 + s2b * 23.1 + yaw * 20.0 + pitch * 16.0), 0.0), 8.0);
      float dust2 = dot2 * step(0.91, s2a) * align2 * pFade2;

      float intensity = (star1 * 1.15 + dust2 * 0.75) * uParticles;
      vec3 glintRgb = mix(vec3(1.0, 0.96, 0.86), spectrum(s1a + yaw * 0.95 - pitch * 0.65), 0.42);
      c = pow(max(glintRgb, vec3(0.0)), vec3(2.2)) * intensity;
      a = 1.0;
      if (intensity < 0.002) discard;
    `;
  }

  return LENT_COMMON + /* glsl */ `
void main() {
  vec3 V = normalize(vView);
  float lens;
  float aa;
  float m = phase(V, lens, aa);
  vec2 uv = artUV(V, lens);
  vec3 c = vec3(0.0);
  float a = 0.0;
  ${body}
  gl_FragColor = vec4(c, a);
}
`;
}
