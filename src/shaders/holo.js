/**
 * Holographic Front, Physical Edge, and Card-Back Fragment Shaders.
 * Powered by unified orthogonal HOLO_SHARED optical & surface pipeline.
 */
import { HOLO_SHARED } from './common.js';

export const HOLO_FRONT_FRAGMENT = HOLO_SHARED + /* glsl */ `
uniform sampler2D tSubject;
uniform sampler2D tBackground;
uniform sampler2D tLine;
uniform sampler2D tAtmosphere;
uniform sampler2D tFloating;
uniform sampler2D tForeground;
uniform float uHasAtmosphere;
uniform float uHasFloating;
uniform float uHasForeground;
uniform float uAtmoDepth;
uniform float uFloatDepth;
uniform float uForeDepth;

vec2 extraLayerParallax(vec2 p, float depthVal, float zoomScale, float maxOffset) {
  vec2 vRaw = vec2(uView.x, -uView.y);
  vec2 vBounded = (exp(vRaw * 2.1) - exp(-vRaw * 2.1)) / (exp(vRaw * 2.1) + exp(-vRaw * 2.1));
  vec2 shift = clamp(vBounded * depthVal * 0.092, vec2(-maxOffset), vec2(maxOffset));
  return (p - 0.5) * zoomScale + 0.5 + shift;
}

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

  float isSpotFoil = step(11.5, uHoloPattern);
  float subHoloAmt = clamp(max(uPatternAlpha, uPaletteAlpha * 0.85), 0.0, 1.25) * (1.0 - isSpotFoil);

  // L2: Optional Atmosphere Layer (clouds / mist / distant glow — between background & floating)
  if (uHasAtmosphere > 0.5) {
    vec2 au = extraLayerParallax(uv, uAtmoDepth, 0.90, 0.075);
    vec4 atmo = texture2D(tAtmosphere, clamp(au, 0.0, 1.0));
    float atmoA = atmo.a * smoothstep(0.01, 0.04, atmo.a) * softInside(au);
    vec3 atmoRgb = atmo.rgb * mix(uBgBrightness, uBrightness, 0.35);
    vec3 atmoCol = mix(atmoRgb, overlay(atmoRgb, foilTint), clamp(holoLayer.a * 0.24, 0.0, 0.20));
    atmoCol += holoLayer.rgb * (atmoRgb * 0.55 + vec3(0.06)) * 0.55 + foilTint * beamSharp * 0.05 * subHoloAmt;
    bgCol = mix(bgCol, atmoCol, atmoA);
  }

  // L3: Optional Floating Layer (palms / birds / rings — behind subject, ahead of atmosphere)
  if (uHasFloating > 0.5) {
    vec2 fu = extraLayerParallax(uv, uFloatDepth, 0.94, 0.085);
    vec4 flt = texture2D(tFloating, clamp(fu, 0.0, 1.0));
    float fltA = flt.a * smoothstep(0.01, 0.04, flt.a) * softInside(fu);
    vec3 fltRgb = flt.rgb * mix(uBgBrightness, uBrightness, 0.72);
    vec3 fltCol = mix(fltRgb, overlay(fltRgb, foilTint), clamp(holoLayer.a * 0.18, 0.0, 0.14));
    fltCol += foilTint * (beamSharp * 0.09 + cardSheen * 0.06) * subHoloAmt;
    bgCol = mix(bgCol, fltCol, fltA);
  }

  vec3 subCol = mix(subRgb, overlay(subRgb, foilTint), clamp(holoLayer.a * 0.16, 0.0, 0.12));
  subCol += foilTint * (beamSharp * 0.07 + cardSheen * 0.05) * subHoloAmt;

  float textScrim = uTextScrim * smoothstep(0.24, 0.0, uv.y) * 0.62;
  bgCol *= (1.0 - textScrim);
  subCol *= (1.0 - textScrim * 0.55);

  vec4 frameTex = sampleOverlayAA(tFrame, uv);
  vec3 stampedFrame = evalStampedFrame(frameTex, uv, foilTint, cardSheen, beamSharp, viewYaw, viewPitch);
  vec3 col = uBreakout > 0.5
    ? mix(mix(bgCol, stampedFrame, frameTex.a), subCol, sub.a)
    : mix(mix(bgCol, subCol, sub.a), stampedFrame, frameTex.a);

  float lineVal = 1.0 - smoothstep(0.08, 0.34, texture2D(tLine, clamp(su, 0.0, 1.0)).r);
  vec3 lineTint = mix(vec3(0.96, 0.97, 1.0), foilTint * 1.15, mix(0.65, 0.90, isSpotFoil));
  float spotLineBoost = mix(0.65, 1.15, isSpotFoil);
  col += lineTint * lineVal * sub.a * (0.28 + beamSharp * 1.10 + cardSheen * 0.55) * uLineGlow * spotLineBoost;

  // L5: Optional Foreground Accent Layer (bokeh / stardust / embers — floats ahead of subject & frame)
  if (uHasForeground > 0.5) {
    vec2 foreU = extraLayerParallax(uv, uForeDepth, 0.94, 0.10);
    vec4 fore = texture2D(tForeground, clamp(foreU, 0.0, 1.0));
    float foreA = fore.a * smoothstep(0.01, 0.04, fore.a) * softInside(foreU);
    vec3 foreRgb = fore.rgb * uBrightness;
    vec3 foreCol = mix(foreRgb, overlay(foreRgb, foilTint), clamp(holoLayer.a * 0.16, 0.0, 0.14));
    foreCol += foilTint * (beamSharp * 0.14 + cardSheen * 0.10) * max(subHoloAmt, isSpotFoil * 0.75);
    col = mix(col, foreCol, foreA);
    if (uBreakout <= 0.5) {
      col = mix(col, stampedFrame, frameTex.a * foreA);
    }
  }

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

float sdRoundedBoxBack(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

void main() {
  vec4 art = sampleOverlayAA(tBack, vUv);
  vec3 artRgb = art.a > 0.002 ? clamp(art.rgb / art.a, 0.0, 1.0) : vec3(0.0);
  vec2 p = vUv - 0.5;
  vec2 pa = vec2(vUv.x, vUv.y * uAspect);
  vec3 V = normalize(vec3(-uView.x, uView.y, max(abs(uView.z), 0.15)));
  float bYaw = atan(V.x, max(V.z, 0.001));
  float bPitch = atan(V.y, max(V.z, 0.001));
  vec3 Vopt = vec3(bYaw * 1.45, bPitch * 1.45, V.z);
  vec3 L1 = normalize(vec3(-0.35, 0.45, 0.88));
  vec3 L2 = normalize(vec3(0.44, 0.34, 0.84));

  // Concentric rounded-rectangle mask aligned to card-back frame (m1=68/1024, minimal=54/1024; 0=full-bleed)
  vec2 dim = uAspect >= 1.0 ? vec2(1.0, uAspect) : vec2(1.0 / max(uAspect, 0.001), 1.0);
  vec2 pMetric = p * dim;
  float patternMask = 1.0;
  float innerBevel = 0.0;
  if (uBackOuterBorder > 0.25) {
    bool isMinFrame = uBackOuterBorder < 0.75;
    float inset = isMinFrame ? 0.0527 : 0.0664;
    float cornerR = isMinFrame ? 0.0273 : 0.0293;
    float dBox = sdRoundedBoxBack(pMetric, dim * 0.5 - vec2(inset), cornerR);
    float fw = max(fwidth(dBox), 0.0012);
    patternMask = 1.0 - smoothstep(-fw, fw, dBox);
    // Subtle recessed groove right along the rounded inner frame edge
    innerBevel = exp(-abs(dBox) * 260.0) * 0.14;
  }

  // Gentle radial calm zone behind emblem/story text so patterns frame rather than fight typography
  float radialDist = length(p * vec2(1.0, 0.82));
  float textCalm = mix(0.68, 1.0, smoothstep(0.14, 0.46, radialDist));

  float bBeamPhase = (vUv.x - 0.5) * 0.72 + (vUv.y - 0.5) * 0.48 + bYaw * 2.25 - bPitch * 2.25;
  float bBeamDist = abs(fract(bBeamPhase / 1.55 + 0.5) - 0.5) * 1.55;
  float bBeamSharp = exp(-bBeamDist * bBeamDist * 20.0);
  float bLightWin = 0.34 + 0.66 * smoothstep(0.76, 0.0, bBeamDist);

  float diffPhase = vUv.x * 0.65 - vUv.y * 0.42 + bYaw * 2.6 - bPitch * 2.1 + noise(vUv * 2.4) * 0.07;
  vec3 holo = getTintedFoilColor(diffPhase);
  float foilStrength = clamp(max(uPatternAlpha, uPaletteAlpha * 0.82), 0.28, 1.25);

  vec3 N = vec3(0.0, 0.0, 1.0);
  float bgSpan = max(abs(uBackBgDir.x) + abs(uBackBgDir.y), 0.001);
  float bgT = clamp(dot(p, uBackBgDir / bgSpan) + 0.5, 0.0, 1.0);
  vec3 baseDark = texture2D(tBackBg, vec2(bgT, 0.5)).rgb;
  float backLuma = dot(baseDark, vec3(0.299, 0.587, 0.114));
  vec3 toneLift = mix(baseDark + vec3(0.12), max(baseDark - vec3(0.10), vec3(0.0)), smoothstep(0.58, 0.85, backLuma));
  vec3 patCol = baseDark;
  float isPureMatte = 0.0;
  float isSpotFoilBack = 0.0;

  if (uBackPattern < 0.5) {
    // 0: 星轨暗纹
    float pat = 0.5 + 0.5 * aaSin(length(p * vec2(1.0, uAspect)) * 78.0 + noise(p * 12.0) * 3.4);
    patCol = mix(baseDark, toneLift, pat * 0.34 * textCalm);
    patCol += mix(uBackAccent, holo, 0.45) * pat * bBeamSharp * 0.07 * foilStrength * textCalm;
  } else if (uBackPattern < 1.5) {
    // 1: 几何菱格
    vec2 gCoord = vec2(vUv.x * 14.0, vUv.y * 14.0 * uAspect);
    vec2 g = abs(fract(gCoord) - 0.5);
    float pat = smoothstep(0.40, 0.50, g.x + g.y) * aaFreqFade(gCoord * 0.65);
    patCol = mix(baseDark, toneLift, pat * 0.36 * textCalm);
    patCol += mix(uBackAccent, holo, 0.45) * pat * bBeamSharp * 0.09 * foilStrength * textCalm;
  } else if (uBackPattern < 2.5) {
    // 2: 纯色哑光 (True uniform matte card stock — faithful to uBackColor & user art colors, zero gradient wash)
    vec2 microC = pa * 150.0;
    float paperGrain = (noise(microC) - 0.5) * 0.016 * aaFreqFade(microC);
    patCol = max(baseDark + vec3(paperGrain), vec3(0.0));
    isPureMatte = 1.0;
  } else if (uBackPattern < 3.5) {
    // 3: 液态绸缎 (Tonal refined silk satin — harmonized with uBackColor, graceful specular ripples)
    vec2 sp = pa * 3.6;
    float w1 = noise(sp + vec2(bYaw * 0.24, -bPitch * 0.20));
    float w2 = noise(sp * 1.55 + vec2(w1 * 1.55, -w1 * 1.25));
    float eps = 0.022;
    float w2x = noise((pa + vec2(eps, 0.0)) * 5.58 + vec2(w1 * 1.55, -w1 * 1.25));
    float w2y = noise((pa + vec2(0.0, eps)) * 5.58 + vec2(w1 * 1.55, -w1 * 1.25));
    float ph0 = (pa.x * 2.5 + pa.y * 1.85 + w2 * 2.15) * 3.14159;
    float phX = ((pa.x + eps) * 2.5 + pa.y * 1.85 + w2x * 2.15) * 3.14159;
    float phY = (pa.x * 2.5 + (pa.y + eps) * 1.85 + w2y * 2.15) * 3.14159;
    float fade = aaFreqFade(sp * 1.35);
    float f0 = sin(ph0);
    vec2 grad = clamp(vec2((sin(phX) - f0) / eps, (sin(phY) - f0) / eps) * 0.011 * fade, vec2(-0.14), vec2(0.14));
    N = normalize(vec3(grad * 1.25 * patternMask, 1.0));
    float silkSpec = max(
      pow(max(dot(N, normalize(L1 + V)), 0.0), 22.0),
      pow(max(dot(N, normalize(L2 + V)), 0.0), 22.0) * 0.85
    );
    float foldCrest = (0.5 + 0.5 * f0) * fade;
    vec3 satinTint = mix(toneLift, mix(uBackAccent, vec3(0.92, 0.95, 1.0), 0.55), 0.28);
    patCol = mix(baseDark, satinTint, foldCrest * 0.28 * textCalm);
    patCol += mix(vec3(0.94, 0.96, 1.0), uBackAccent, 0.32) * (silkSpec * 0.22 + foldCrest * bBeamSharp * 0.11) * textCalm;
  } else if (uBackPattern < 4.5) {
    // 4: 碎钻棱镜 (Refined tonal crystal facets inside frame)
    vec2 prism = crackedIcePrism(vUv, Vopt);
    vec3 shardCol = mix(uBackAccent, getTintedFoilColor(prism.y + 0.18), 0.62);
    float glint = pow(max(prism.x, 0.0), 1.45) * (0.14 + 0.86 * bLightWin);
    patCol = mix(baseDark, toneLift, 0.24 * glint * textCalm);
    patCol += mix(vec3(0.95, 0.97, 1.0), shardCol, 0.68) * (glint * 0.30 + bBeamSharp * 0.05) * (0.55 + foilStrength * 0.35) * textCalm;
  } else if (uBackPattern < 5.5) {
    // 5: 细闪星尘 (Fine metallic & iridescent micro-glitter dust)
    vec2 gc1 = pa * 84.0;
    vec2 gc2 = pa * 136.0 + vec2(17.3, 9.1);
    float fade1 = aaFreqFade(gc1 * 0.5);
    float fade2 = aaFreqFade(gc2 * 0.5);
    vec2 rnd1 = hash2(floor(gc1) + 4.7);
    vec2 rnd2 = hash2(floor(gc2) + 11.9);
    float sp1 = pow(max(0.5 + 0.5 * sin(rnd1.x * 38.0 + rnd1.y * 27.0 + bYaw * 18.0 - bPitch * 15.0), 0.0), 8.0) * fade1;
    float sp2 = pow(max(0.5 + 0.5 * sin(rnd2.x * 44.0 + rnd2.y * 31.0 - bYaw * 22.0 + bPitch * 19.0), 0.0), 9.5) * fade2;
    float fineDust = pinpointStars(vUv, Vopt) * 0.55;
    vec3 glitCol = mix(uBackAccent, getTintedFoilColor(rnd1.x * 0.9 + bYaw * 1.6 - bPitch * 1.2), 0.55);
    patCol = baseDark + vec3(0.02) * bLightWin * textCalm;
    patCol += mix(vec3(0.96, 0.98, 1.0), glitCol, 0.48) * ((sp1 * 0.38 + sp2 * 0.30) * (0.35 + 0.65 * bLightWin) + fineDust * 0.40) * (0.60 + foilStrength * 0.35) * textCalm;
  } else {
    // 6: 哑光冷烫 (Velvet matte solid base + high-contrast rainbow holo spot-foil on emblem & frame)
    vec2 microC = pa * 140.0;
    float velvet = (noise(microC) - 0.5) * 0.018 * aaFreqFade(microC);
    patCol = max(baseDark + vec3(velvet), vec3(0.0));
    isSpotFoilBack = 1.0;
  }

  // Outer bleed margin stays clean solid card stock (matching real collector cards); pattern sits cleanly inside rounded frame
  vec3 outerMarginCol = max(baseDark * mix(0.94, 1.0, isPureMatte), vec3(0.0));
  vec3 col = mix(outerMarginCol, patCol, patternMask);
  col = max(col - vec3(innerBevel * (1.0 - isPureMatte) * 0.5), vec3(0.0));

  vec2 gNoiseCoord = vUv * 160.0;
  col += (noise(gNoiseCoord) - 0.5) * 0.010 * aaFreqFade(gNoiseCoord);

  float spec = max(
    pow(max(dot(N, normalize(L1 + V)), 0.0), 26.0),
    pow(max(dot(N, normalize(L2 + V)), 0.0), 26.0) * 0.85
  ) * 0.22;

  // Stamped back artwork (emblem, frame, header, flavor text):
  // - Pure matte: 100% faithful solid user colors (no rainbow gradient override)
  // - Spot-foil back: strong holographic metallic shimmer on stamped foil elements
  // - Patterned backs: crisp metallic sheen with subtle harmonic foil glint
  vec3 stampedMatte = artRgb * (0.98 + spec * 0.14);
  vec3 stampedClassic = artRgb * (0.96 + spec * 0.50) + mix(uBackAccent, holo, 0.42) * (spec * 0.34 + bBeamSharp * 0.14) * foilStrength;
  vec3 stampedSpot = mix(artRgb * 0.78, holo * 1.15, clamp(0.24 + bBeamSharp * 0.48 + spec * 0.95, 0.0, 0.78)) +
                     holo * (bBeamSharp * 0.52 + spec * 0.72) * foilStrength;
  vec3 stampedArt = isPureMatte > 0.5 ? stampedMatte : (isSpotFoilBack > 0.5 ? stampedSpot : stampedClassic);
  col = mix(col, stampedArt, art.a);

  // Subtle surface clearcoat (suppressed on pure matte) + refined die-cut edge lip matching card front
  float coatGate = mix(0.14, 0.025, isPureMatte);
  col += vec3(0.95, 0.96, 1.0) * spec * coatGate * (0.4 + uGlare * 0.6);
  col = applyCutEdgeLip(col, vUv, V, bYaw, bPitch, spec * 1.2);

  gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(2.2)), 1.0);
}
`;
