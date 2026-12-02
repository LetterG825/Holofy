/**
 * Holographic Front, Physical Edge, and Card-Back Fragment Shaders.
 * Powered by unified orthogonal HOLO_SHARED optical & surface pipeline.
 */
import { HOLO_SHARED } from './common.js';

export const HOLO_FRONT_FRAGMENT = HOLO_SHARED + /* glsl */ `
uniform sampler2D tSubject;
uniform sampler2D tBackground;
uniform sampler2D tLine;

void main() {
  vec2 uv = vUv;
  vec2 su = subjectParallax(uv, uScale, uDepth);
  vec2 bu = bgParallax(uv, uBgDepth);

  float maskIn = softInside(su);
  vec4 sub = texture2D(tSubject, clamp(su, 0.0, 1.0));
  sub.a = smoothstep(0.03, 0.14, sub.a) * maskIn * step(0.005, uScale);

  vec2 shadowOffset = clamp(vec2(uView.x, -uView.y), vec2(-0.5), vec2(0.5)) * uDepth * 0.042 + vec2(0.008, -0.012);
  vec2 shadowUv = su - shadowOffset;
  float subShadow = smoothstep(0.05, 0.25, texture2D(tSubject, clamp(shadowUv, 0.0, 1.0)).a) * softInside(shadowUv) * step(0.005, uScale);

  // Background brightness decoupled strictly to background layer; uBrightness decoupled strictly to subject layer
  vec3 bg = texture2D(tBackground, clamp(bu, 0.0, 1.0)).rgb * uBgBrightness;
  bg *= (1.0 - subShadow * 0.34 * clamp(uDepth * 1.35, 0.0, 1.0));
  vec3 subRgb = sub.rgb * uBrightness;

  vec3 texData = surfaceTextureData(uv);
  vec3 N = computeSurfaceNormal(texData);
  vec3 V = normalize(vec3(uView.x, -uView.y, max(abs(uView.z), 0.08)));
  float viewYaw = atan(V.x, max(V.z, 0.001));
  float viewPitch = atan(V.y, max(V.z, 0.001));
  vec3 Vopt = vec3(viewYaw * 1.45, viewPitch * 1.45, V.z);
  vec3 L1 = normalize(vec3(-0.38, 0.48, 0.86));
  vec3 L2 = normalize(vec3(0.46, 0.36, 0.82));
  float cardSheen = max(
    pow(max(dot(N, normalize(L1 + V)), 0.0), 26.0),
    pow(max(dot(N, normalize(L2 + V)), 0.0), 26.0) * 0.88
  );

  float tiltDiag = (uv.x - 0.5) * 0.74 + (uv.y - 0.5) * 0.48;
  float beamPhase = tiltDiag + viewYaw * 2.38 - viewPitch * 2.38;
  float distFromBeam = abs(fract(beamPhase / 1.55 + 0.5) - 0.5) * 1.55;
  float beamSharp = exp(-distFromBeam * distFromBeam * 22.0);
  float basePhase = uv.x * 0.55 - uv.y * 0.38 + viewYaw * 3.15 - viewPitch * 3.15 + noise(uv * 2.5) * 0.08;
  vec3 foilTint = getTintedFoilColor(basePhase);
  vec3 inkFilter = mix(vec3(0.32), bg * 1.55 + vec3(0.10), 0.62);

  vec4 holoLayer = evalHoloFoil(uv, bu, Vopt, viewYaw, viewPitch, cardSheen, inkFilter);
  vec3 bgCol = mix(bg, overlay(bg, foilTint), clamp(holoLayer.a, 0.0, 0.42));
  bgCol += holoLayer.rgb * inkFilter;

  float subHoloAmt = clamp(max(uPatternAlpha, uPaletteAlpha * 0.85), 0.0, 1.25);
  vec3 subCol = mix(subRgb, overlay(subRgb, foilTint), clamp(holoLayer.a * 0.16, 0.0, 0.12));
  subCol += foilTint * (beamSharp * 0.07 + cardSheen * 0.05) * subHoloAmt;

  float textScrim = uTextScrim * smoothstep(0.24, 0.0, uv.y) * 0.62;
  bgCol *= (1.0 - textScrim);
  subCol *= (1.0 - textScrim * 0.55);

  vec4 frameTex = texture2D(tFrame, uv);
  vec3 stampedFrame = evalStampedFrame(frameTex, uv, foilTint, cardSheen, beamSharp, viewYaw, viewPitch);
  vec3 col = uBreakout > 0.5
    ? mix(mix(bgCol, stampedFrame, frameTex.a), subCol, sub.a)
    : mix(mix(bgCol, subCol, sub.a), stampedFrame, frameTex.a);

  float lineVal = 1.0 - smoothstep(0.08, 0.34, texture2D(tLine, clamp(su, 0.0, 1.0)).r);
  vec3 lineTint = mix(vec3(0.96, 0.97, 1.0), foilTint * 1.12, 0.65);
  col += lineTint * lineVal * sub.a * (0.28 + beamSharp * 1.05 + cardSheen * 0.55) * uLineGlow * 0.65;

  col = applySurfaceRelief(col, texData, foilTint, cardSheen, beamSharp);
  col = evalStampedText(col, uv, foilTint, cardSheen, beamSharp);
  col = applyTopCoatAndGlare(col, uv, V, viewYaw, viewPitch, foilTint, cardSheen);
  col = applyCutEdgeLip(col, uv, V, viewYaw, viewPitch, cardSheen);
  col = applyContrastSat(col);

  gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(2.2)), 1.0);
}
`;

export const HOLO_EDGE_FRAGMENT = HOLO_SHARED + /* glsl */ `
void main() {
  vec2 uv = vUv;
  vec3 V = normalize(vec3(uView.x, -uView.y, max(abs(uView.z), 0.15)));
  float sheen = pow(max(0.5 + 0.5 * sin((uv.y * 1.8 + uv.x * 1.2 + V.x * 2.5 - V.y * 1.8) * 3.14159), 0.0), 4.0);
  vec3 baseCol;

  if (uEdgeMode < 0.5) {
    baseCol = uEdgeColor1 * (0.72 + sheen * 0.55);
  } else if (uEdgeMode < 1.5) {
    float g = clamp(uv.y * 0.72 + uv.x * 0.28, 0.0, 1.0);
    baseCol = mix(uEdgeColor2, uEdgeColor1, g) * (0.74 + sheen * 0.52);
  } else if (uEdgeMode < 2.5) {
    float phase = uv.y * 0.85 + uv.x * 0.45 + V.x * 1.6 - V.y * 0.9;
    baseCol = cyclicCos(phase, vec3(0.65, 0.62, 0.70), vec3(0.35, 0.35, 0.30), vec3(1.0), vec3(0.0, 0.33, 0.67)) * (0.82 + sheen * 0.45);
  } else if (uEdgeMode < 3.5) {
    float brush = 0.88 + 0.12 * aaSin(uv.y * 180.0 + uv.x * 60.0);
    baseCol = mix(uEdgeColor1 * 0.55, vec3(1.0), pow(max(sheen, 0.0), 2.2) * 0.78) * brush;
  } else if (uEdgeMode < 4.5) {
    float flow = 0.5 + 0.5 * sin((uv.y * 2.2 + uv.x * 1.4 + V.x * 2.4 - V.y * 1.8) * 6.283);
    baseCol = mix(uEdgeColor2, uEdgeColor1, flow) * (0.88 + pow(max(flow, 0.0), 2.0) * 0.52 + sheen * 0.25);
  } else {
    float facet = smoothstep(0.28, 0.76, noise(vec2(uv.x * 24.0, uv.y * 76.0)));
    baseCol = uEdgeColor1 * (0.54 + facet * 0.48 + pow(max(facet * sheen, 0.0), 1.5) * 0.55);
  }

  gl_FragColor = vec4(pow(max(baseCol, vec3(0.0)), vec3(2.2)), 1.0);
}
`;

export const HOLO_BACK_FRAGMENT = HOLO_SHARED + /* glsl */ `
uniform sampler2D tBack;

void main() {
  vec4 art = texture2D(tBack, vUv);
  vec2 p = vUv - 0.5;
  vec3 V = normalize(vec3(-uView.x, uView.y, max(abs(uView.z), 0.15)));
  vec3 L1 = normalize(vec3(-0.35, 0.45, 0.88));
  float spec = pow(max(dot(vec3(0.0, 0.0, 1.0), normalize(L1 + V)), 0.0), 26.0) * 0.22;

  float pat = 0.0;
  if (uBackPattern < 0.5) {
    pat = 0.5 + 0.5 * aaSin(length(p * vec2(1.0, uAspect)) * 78.0 + noise(p * 12.0) * 3.4);
  } else if (uBackPattern < 1.5) {
    vec2 gCoord = vec2(vUv.x * 14.0, vUv.y * 14.0 * uAspect);
    vec2 g = abs(fract(gCoord) - 0.5);
    pat = smoothstep(0.40, 0.50, g.x + g.y) * aaFreqFade(gCoord * 0.65);
  }

  vec3 baseDark = uBackColor;
  vec3 baseHighlight = mix(uBackColor, uBackColor + vec3(0.14), 0.65);
  vec3 col = mix(baseDark, baseHighlight, pat * 0.36);

  float diffPhase = vUv.x * 0.65 - vUv.y * 0.42 + V.x * 1.8 - V.y * 1.0;
  vec3 holo = getTintedFoilColor(diffPhase);

  vec2 edgeScale = vec2(max(1.0 / max(uAspect, 0.001), 1.0), max(uAspect, 1.0));
  vec2 edgeMargin = (vec2(0.5) - abs(p)) * edgeScale;
  float borderDist = 0.5 - min(edgeMargin.x, edgeMargin.y);
  float borderFW = max(fwidth(borderDist), 0.0008);
  float border = smoothstep(0.468 - borderFW, 0.468 + borderFW, borderDist);
  col = mix(col, mix(uBackAccent * 0.85, holo * 0.72, 0.35), border * uBackOuterBorder);
  vec2 gNoiseCoord = vUv * 160.0;
  col += (noise(gNoiseCoord) - 0.5) * 0.015 * aaFreqFade(gNoiseCoord);

  vec3 stampedArt = art.rgb * (0.95 + spec * 0.6) + holo * spec * uPatternAlpha * 0.42;
  col = mix(col, stampedArt, art.a);
  col += vec3(0.95, 0.96, 1.0) * spec * 0.18 * (0.4 + uGlare * 0.6);

  gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(2.2)), 1.0);
}
`;
