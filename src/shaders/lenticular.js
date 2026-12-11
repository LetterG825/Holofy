/**
 * Single-Pass Lenticular (Dual-Image A/B Flip) Shaders with Full Shared Holographic Optics.
 *  - Nyquist-bandlimited cylindrical ridge flip & micro-refraction
 *  - Unified 12 holographic patterns, dual-layer alternation & 10+custom cyclic palettes
 *  - 6 physical surface relief textures, 6 studio glares, metallic edge sweep & cut-edge lip
 */
import { HOLO_SHARED } from './common.js';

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

export const LENT_FRONT_FRAGMENT = HOLO_SHARED + /* glsl */ `
varying vec3 vView;

uniform sampler2D tA;
uniform sampler2D tB;
uniform sampler2D tLineA;
uniform sampler2D tLineB;

uniform float uFlip;
uniform float uSoft;
uniform float uSweep;
uniform float uPitch;
uniform float uStripe;
uniform float uRefract;
uniform float uGlow;

float phase(vec3 Vraw, out float lens, out float aa) {
  float pitchFw = fwidth(vUv.x * uPitch);
  aa = smoothstep(0.58, 0.14, pitchFw);
  float a = degrees(atan(Vraw.x, max(Vraw.z, 0.001))) + (vUv.x - 0.5) * uSweep;
  float halfPeriod = max(uFlip, 1.0);
  float t = abs(fract(a / (2.0 * halfPeriod) + 0.5) * 2.0 - 1.0);
  lens = (fract(vUv.x * uPitch) - 0.5) * aa;
  float ridgeMod = lens * uStripe * 0.25;
  float halfSoft = clamp(uSoft, 0.06, 0.48);
  return smoothstep(0.5 - halfSoft, 0.5 + halfSoft, clamp(t + ridgeMod, 0.0, 1.0));
}

vec2 artUV(vec3 Vraw, float lens) {
  vec2 shift = clamp(vec2(Vraw.x, -Vraw.y) / max(abs(Vraw.z), 0.45) * uDepth * 0.04, vec2(-0.006), vec2(0.006));
  return clamp((vUv - 0.5) * 0.988 + 0.5 + shift + vec2(lens * uRefract / max(uPitch, 1.0), 0.0), 0.0, 1.0);
}

void main() {
  vec2 uv = vUv;
  vec3 Vraw = normalize(vView);
  float lens;
  float aa;
  float m = phase(Vraw, lens, aa);
  vec2 sampleUv = artUV(Vraw, lens);

  vec3 colA = texture2D(tA, sampleUv).rgb;
  vec3 colB = texture2D(tB, sampleUv).rgb;
  vec3 artCol = mix(colA, colB, m) * uBrightness;

  vec3 texData = surfaceTextureData(uv);
  vec3 N = computeSurfaceNormal(texData);
  vec3 V = normalize(vec3(Vraw.x, -Vraw.y, max(abs(Vraw.z), 0.08)));
  float viewYaw = atan(V.x, max(V.z, 0.001));
  float viewPitch = atan(V.y, max(V.z, 0.001));
  vec3 Vopt = vec3(viewYaw * 1.45, viewPitch * 1.45, V.z);
  vec3 L1 = normalize(vec3(-0.38, 0.48, 0.86));
  vec3 L2 = normalize(vec3(0.46, 0.36, 0.82));
  float cardSheen = max(
    pow(max(dot(N, normalize(L1 + V)), 0.0), 26.0),
    pow(max(dot(N, normalize(L2 + V)), 0.0), 26.0) * 0.88
  );

  float hasCoat = 1.0 - step(4.5, uGlareStyle);
  float ridgeSpec = pow(max(0.0, 1.0 - abs(lens + Vraw.x * 0.42) * 3.8), 6.0) * 0.042 * aa * clamp(uGlare, 0.0, 1.4) * hasCoat;
  artCol += vec3(ridgeSpec);

  float tiltDiag = (uv.x - 0.5) * 0.74 + (uv.y - 0.5) * 0.48;
  float beamPhase = tiltDiag + viewYaw * 2.38 - viewPitch * 2.38;
  float distFromBeam = abs(fract(beamPhase / 1.55 + 0.5) - 0.5) * 1.55;
  float beamSharp = exp(-distFromBeam * distFromBeam * 22.0);
  float basePhase = uv.x * 0.55 - uv.y * 0.38 + viewYaw * 3.15 - viewPitch * 3.15 + noise(uv * 2.5) * 0.08;
  vec3 foilTint = getTintedFoilColor(basePhase);
  vec3 inkFilter = mix(vec3(0.36), artCol * 1.45 + vec3(0.12), 0.58);

  vec4 holoLayer = evalHoloFoil(uv, sampleUv, Vopt, viewYaw, viewPitch, cardSheen, inkFilter);
  float ridgeCatch = 0.84 + 0.28 * pow(max(0.0, 1.0 - abs(lens + Vraw.x * 0.38) * 3.0), 3.0) * aa;
  vec3 col = mix(artCol, overlay(artCol, foilTint), clamp(holoLayer.a, 0.0, 0.40));
  col += holoLayer.rgb * inkFilter * ridgeCatch;

  if (uGlow > 0.001) {
    float lineVal = mix(texture2D(tLineA, sampleUv).r, texture2D(tLineB, sampleUv).r, m);
    float glowSweep = 0.24 + 0.76 * beamSharp + cardSheen * 0.35;
    vec3 glowTint = mix(mix(vec3(0.58, 0.86, 1.0), vec3(1.0, 0.78, 0.40), m), foilTint, 0.45);
    col += glowTint * lineVal * uGlow * 0.75 * glowSweep;
  }

  float textScrim = uTextScrim * smoothstep(0.24, 0.0, uv.y) * 0.62;
  col *= (1.0 - textScrim);

  vec4 frameTex = sampleOverlayAA(tFrame, uv);
  vec3 stampedFrame = evalStampedFrame(frameTex, uv, foilTint, cardSheen, beamSharp, viewYaw, viewPitch);
  col = mix(col, stampedFrame, frameTex.a);

  col = applySurfaceRelief(col, texData, foilTint, cardSheen, beamSharp);
  col = evalStampedText(col, uv, foilTint, cardSheen, beamSharp);
  col = applyTopCoatAndGlare(col, uv, V, viewYaw, viewPitch, foilTint, cardSheen);
  col = applyCutEdgeLip(col, uv, V, viewYaw, viewPitch, cardSheen);
  col = applyContrastSat(col);

  gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(2.2)), 1.0);
}
`;
