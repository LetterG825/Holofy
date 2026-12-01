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
  vView = (uRootInverse * vec4(cameraPosition, 1.0)).xyz - (uRootInverse * w).xyz;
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
uniform float uTime;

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
  float a = degrees(atan(V.x, max(V.z, 0.001))) + (vUv.x - 0.5) * uSweep;
  // Real-world periodic cylindrical lenticular viewing lobes: continuously flips A <-> B <-> A <-> B
  float halfPeriod = max(uFlip, 1.0);
  float t = abs(fract(a / (2.0 * halfPeriod) + 0.5) * 2.0 - 1.0);
  lens = (fract(vUv.x * uPitch) - 0.5) * aa;
  t += lens * uStripe * 0.5;
  return smoothstep(0.5 - uSoft, 0.5 + uSoft, t);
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

  float ridgeSpec = pow(max(0.0, 1.0 - abs(lens + V.x * 0.35) * 3.6), 5.0) * 0.024 * uGloss * aa;
  c += vec3(ridgeSpec);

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
      float yaw = atan(V.x, max(V.z, 0.001));
      float dPhase = (vUv.x - 0.5) * 0.80 - (vUv.y - 0.5) * 0.48 + yaw * 1.15;
      float dDiag = abs(fract(dPhase / 1.55 + 0.5) - 0.5) * 1.55;
      float sweep = exp(-dDiag * dDiag * 14.0);
      c = spectrum(dPhase * 0.65 + yaw * 0.4 + 0.5) * 1.45;
      a = sweep * uFoil * 0.18;
    `;
  } else if (kind === 'lines') {
    body = /* glsl */ `
      float lineA = texture2D(tLineA, uv).r;
      float lineB = texture2D(tLineB, uv).r;
      float line = mix(lineA, lineB, m);
      float yaw = atan(V.x, max(V.z, 0.001));
      float dPhase = (vUv.x - 0.5) * 0.85 + (vUv.y - 0.5) * 0.35 + yaw * 1.15;
      float dLine = abs(fract(dPhase / 1.55 + 0.5) - 0.5) * 1.55;
      float sweep = 0.24 + 0.76 * exp(-dLine * dLine * 12.0);
      a = line * uGlow * 0.12 * sweep;
      c = mix(vec3(1.15, 1.45, 1.95), vec3(1.95, 1.05, 0.55), m);
    `;
  } else {
    body = /* glsl */ `
      vec2 q = vUv * 92.0;
      float pFade = smoothstep(0.60, 0.16, max(fwidth(q.x), fwidth(q.y)));
      vec2 id = floor(q);
      vec2 f = fract(q) - 0.5;
      float seed = hash(id);
      float dotMask = 1.0 - smoothstep(0.04, 0.17, length(f));
      float crossMask = (1.0 - smoothstep(0.015, 0.05, min(abs(f.x), abs(f.y)))) *
                        (1.0 - smoothstep(0.13, 0.28, max(abs(f.x), abs(f.y))));
      float blink = pow(0.5 + 0.5 * sin(uTime * 1.7 + seed * 28.0 + V.x * 26.0), 8.0);
      a = max(dotMask, crossMask * 0.6) * step(0.955, seed) * blink * uParticles * pFade;
      c = vec3(3.2, 2.8, 1.9);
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
  if (a < 0.0005) discard;
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}
`;
}
