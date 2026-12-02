/**
 * Holographic Front, Physical Edge, and Card-Back Fragment Shaders.
 *  - Single continuous Gaussian primary specular beam (eliminates ghost sub-beams & periodic double stripes!)
 *  - 12 physically-calibrated under-ink foil patterns
 *  - 6 decoupled top-coat studio reflection modes
 *  - 6 card edge crafts + 3 card-back patterns
 */
import { HOLO_SHARED } from './common.js';

export const HOLO_FRONT_FRAGMENT = HOLO_SHARED + /* glsl */ `
uniform sampler2D tSubject;
uniform sampler2D tBackground;
uniform sampler2D tFrame;
uniform sampler2D tText;
uniform sampler2D tLine;

vec4 evalHoloLayer(vec2 uv, vec2 bu, vec3 Vopt, float viewYaw, float viewPitch, float cardSheen, vec3 inkFilter, float layerIdx) {
  float isB = step(0.5, layerIdx);
  vec2 pUv = uv + isB * vec2(0.37, 0.23);
  vec2 pBu = bu + isB * vec2(0.29, 0.19);
  float tiltDiag = isB < 0.5
    ? ((uv.x - 0.5) * 0.74 + (uv.y - 0.5) * 0.48)
    : ((uv.x - 0.5) * 0.74 - (uv.y - 0.5) * 0.48);
  // High-sensitivity real-world tilt response: ~2.4 full sweeping cycles per 90 degrees in ANY direction
  float beamPhase = tiltDiag + viewYaw * 2.38 - viewPitch * 2.38 + isB * 0.78;
  float distFromBeam = abs(fract(beamPhase / 1.55 + 0.5) - 0.5) * 1.55;
  float lightWindow = 0.36 + 0.64 * smoothstep(0.76, 0.0, distFromBeam);
  float beamSharp = exp(-distFromBeam * distFromBeam * 22.0);

  float basePhase = uv.x * 0.55 - uv.y * 0.38 + viewYaw * 3.15 - viewPitch * 3.15 + noise(pUv * 2.5) * 0.08 + isB * 0.28;
  vec3 foilColor = getFoilColor(basePhase);
  vec3 patternGlow = vec3(0.0);
  float foilOverlayAmt = 0.0;

  if (uHoloPattern < 0.5) {
    // 0: 平滑斜闪
    float beamCore = exp(-distFromBeam * distFromBeam * 54.0);
    float beamHalo = exp(-distFromBeam * distFromBeam * 15.0);
    foilOverlayAmt = uFoil * (0.04 + beamHalo * 0.12 + beamCore * 0.16);
    patternGlow = foilColor * (beamCore * 0.48 + beamHalo * 0.12 + cardSheen * 0.08) * uFoil;
  } else if (uHoloPattern < 1.5) {
    // 1: 碎镜棱镜
    vec2 prism = crackedIcePrism(pUv, Vopt);
    vec3 shardColor = getFoilColor(prism.y + isB * 0.26);
    float prismVis = pow(max(prism.x, 0.0), 1.32) * (0.10 + 0.90 * lightWindow);
    foilOverlayAmt = uFoil * (0.05 + prismVis * 0.16);
    patternGlow = shardColor * (prismVis * 0.30 + beamSharp * 0.10) * uFoil;
  } else if (uHoloPattern < 2.5) {
    // 2: 宇宙星尘
    float sBig = cosmosStars(pBu, Vopt, 14.0);
    float sMid = cosmosStars(pBu + vec2(0.37, 0.19), Vopt, 24.0) * 0.60;
    vec3 cosCol = getFoilColor(basePhase + 0.22);
    float cosVis = (sBig + sMid) * (0.16 + 0.84 * lightWindow);
    foilOverlayAmt = uFoil * (0.06 + lightWindow * 0.10);
    patternGlow = (cosCol * cosVis * 0.40 + foilColor * beamSharp * 0.12) * uFoil;
  } else if (uHoloPattern < 3.5) {
    // 3: 激光微栅
    float along = isB < 0.5 ? (uv.x * 0.72 + uv.y * 0.69) : (uv.x * 0.69 - uv.y * 0.72);
    float across = isB < 0.5 ? (uv.x * 0.69 - uv.y * 0.72) : (uv.x * 0.72 + uv.y * 0.69);
    vec2 lc1 = vec2(along * 2.8, across * 38.0 + Vopt.x * 2.8);
    vec2 lc2 = vec2(along * 5.2, across * 76.0 - Vopt.y * 2.4);
    float ribbon = noise(lc1) * 0.65 + noise(lc2) * 0.35 * aaFreqFade(lc2);
    float scan = smoothstep(0.32, 0.84, ribbon);
    vec3 laserCol = getFoilColor(across * 0.85 + Vopt.x * 1.8 - Vopt.y * 1.4 + isB * 0.30);
    foilOverlayAmt = uFoil * (0.06 + beamSharp * 0.14);
    patternGlow = laserCol * (beamSharp * (0.18 + scan * 0.28) + lightWindow * 0.07) * uFoil;
  } else if (uHoloPattern < 4.5) {
    // 4: 不规则金箔
    float n1 = noise(vec2(pUv.x, pUv.y * uAspect) * 26.0);
    float n2 = noise(vec2(pUv.x, pUv.y * uAspect) * 54.0 + 7.3);
    float flake = smoothstep(0.70, 0.79, n1 * 0.64 + n2 * 0.44);
    vec3 leafCol = getFoilColor(0.55 + Vopt.x * 0.7 - Vopt.y * 0.6 + n2 * 0.3 + isB * 0.24);
    foilOverlayAmt = uFoil * 0.04;
    patternGlow = leafCol * flake * (0.08 + lightWindow * 0.30 + cardSheen * 0.24) * uFoil;
  } else if (uHoloPattern < 5.5) {
    // 5: 水波涟漪
    vec2 pc = vec2(uv.x - 0.5, (uv.y - 0.5) * uAspect);
    float dist = length(pc);
    float wave = 0.5 + 0.5 * aaSin(dist * 54.0 - (Vopt.x * 6.2 - Vopt.y * 5.8) + noise(pc * 5.5) * 2.0 + isB * 3.14159);
    float crest = pow(max(wave, 0.0), 3.0) * (0.12 + 0.88 * lightWindow);
    vec3 waveCol = getFoilColor(dist * 1.5 + Vopt.x * 1.2 - Vopt.y * 1.1 + isB * 0.28);
    foilOverlayAmt = uFoil * (0.05 + crest * 0.13);
    patternGlow = waveCol * (crest * 0.26 + beamSharp * 0.10) * uFoil;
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
    vec3 mosCol = getFoilColor(basePhase + parity * 0.25 + hash(cid) * 0.22);
    foilOverlayAmt = uFoil * (0.05 + facet * 0.14);
    patternGlow = mosCol * (facet * 0.30 + beamSharp * 0.06) * uFoil;
  } else if (uHoloPattern < 7.5) {
    // 7: 旋涡星云
    vec2 pc = vec2(uv.x - 0.5, (uv.y - 0.5) * uAspect);
    float r = length(pc);
    float ang = r > 1e-5 ? atan(pc.y, pc.x) : 0.0;
    float dirSign = mix(1.0, -1.0, isB);
    float swirl = 0.5 + 0.5 * aaSinAngle(ang, 5.0 * dirSign, r * 24.0 - Vopt.x * 6.8 + Vopt.y * 6.2 + isB * 3.14159);
    float arms = pow(max(swirl, 0.0), 3.8) * smoothstep(0.04, 0.28, r);
    vec3 swCol = getFoilColor(ang * 0.31831 + r * 1.2 + Vopt.x * 1.1 - Vopt.y * 0.9 + isB * 0.30);
    foilOverlayAmt = uFoil * (0.05 + arms * 0.13);
    patternGlow = swCol * (arms * (0.14 + 0.86 * lightWindow) * 0.34 + beamSharp * 0.10) * uFoil;
  } else if (uHoloPattern < 8.5) {
    // 8: 蜂巢晶格
    vec2 hq = vec2(pUv.x, pUv.y * uAspect) * 16.0;
    float fade = aaFreqFade(hq * 0.55);
    vec3 hx = hexGrid(hq);
    float edgeLine = (1.0 - smoothstep(0.02, 0.10, hx.x)) * fade;
    float cellRnd = hash(hx.yz);
    float cellFlash = pow(max(0.5 + 0.5 * sin(cellRnd * 14.0 + Vopt.x * 7.2 - Vopt.y * 6.8), 0.0), 4.2);
    vec3 hexCol = getFoilColor(cellRnd * 0.75 + Vopt.x * 1.3 - Vopt.y * 1.1 + isB * 0.26);
    float vis = (edgeLine * 0.52 + cellFlash * 0.46) * (0.12 + 0.88 * lightWindow);
    foilOverlayAmt = uFoil * (0.04 + cellFlash * 0.12);
    patternGlow = hexCol * (vis * 0.28 + beamSharp * 0.09) * uFoil;
  } else if (uHoloPattern < 9.5) {
    // 9: 烫金云纹
    vec2 p = vec2(pUv.x, pUv.y * uAspect) * 4.8;
    float w1 = noise(p + vec2(Vopt.x * 0.45, -Vopt.y * 0.45));
    float w2 = noise(p * 1.7 + vec2(w1 * 2.2, -w1 * 1.6));
    float ribbon = smoothstep(0.40, 0.51, w2) * (1.0 - smoothstep(0.54, 0.66, w2));
    float ribbon2 = smoothstep(0.68, 0.75, w2) * (1.0 - smoothstep(0.77, 0.84, w2));
    float cloudMask = clamp(ribbon * 0.90 + ribbon2 * 0.65, 0.0, 1.0);
    vec3 cloudCol = getFoilColor(w1 * 0.8 + Vopt.x * 1.2 - Vopt.y * 1.0 + 0.15 + isB * 0.28);
    foilOverlayAmt = uFoil * (0.04 + cloudMask * 0.11);
    patternGlow = cloudCol * (cloudMask * (0.10 + 0.90 * lightWindow) * 0.29 + beamSharp * 0.09) * uFoil;
  } else if (uHoloPattern < 10.5) {
    // 10: 放射光束 (Sunburst Radial Diffraction with Interleaved Dual-Group Spoke Switching!)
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
    vec3 sunCol = getFoilColor(ang * 0.31831 + Vopt.x * 1.25 - Vopt.y * 1.15 + r * 0.14 + isB * 0.34);
    float tiltGate = 0.44 + 0.56 * lightWindow;
    float sunVis = ((spokes * 0.90 + fineStreaks * 0.56) * radialEnv + coreHalo) * tiltGate;
    foilOverlayAmt = uFoil * (0.09 + sunVis * 0.22);
    vec3 sunReflect = sunCol * (sunVis * 0.74 + beamSharp * 0.14) * uFoil;
    patternGlow = sunReflect * mix(vec3(1.0), 1.0 / max(inkFilter, vec3(0.42)), 0.48);
  } else {
    // 11: 油膜虹彩
    vec2 op = vec2(pUv.x, pUv.y * uAspect) * 2.4;
    float warp1 = noise(op + vec2(Vopt.x * 0.72, -Vopt.y * 0.68));
    float warp2 = noise(op * 1.65 + vec2(warp1 * 1.8, -warp1 * 1.4));
    float filmPhase = warp2 * 1.35 + uv.x * 0.35 - uv.y * 0.25 + Vopt.x * 1.75 - Vopt.y * 1.55 + isB * 0.30;
    vec3 oilCol = getFoilColor(filmPhase);
    float oilPool = smoothstep(0.18, 0.88, warp2) * (0.18 + 0.82 * lightWindow);
    foilOverlayAmt = uFoil * (0.08 + oilPool * 0.20);
    patternGlow = oilCol * (oilPool * 0.38 + beamSharp * 0.14) * uFoil;
  }

  return vec4(patternGlow, foilOverlayAmt);
}

void main() {
  vec2 uv = vUv;
  vec2 su = subjectParallax(uv, uScale, uDepth);
  vec2 bu = bgParallax(uv, uBgDepth);

  float maskIn = softInside(su);
  vec4 sub = texture2D(tSubject, clamp(su, 0.0, 1.0));
  sub.a = smoothstep(0.03, 0.14, sub.a) * maskIn * step(0.005, uScale);

  // Soft depth shadow cast by floating subject onto recessed background
  vec2 shadowOffset = clamp(vec2(uView.x, -uView.y), vec2(-0.5), vec2(0.5)) * uDepth * 0.042 + vec2(0.008, -0.012);
  vec2 shadowUv = su - shadowOffset;
  float subShadow = smoothstep(0.05, 0.25, texture2D(tSubject, clamp(shadowUv, 0.0, 1.0)).a) * softInside(shadowUv) * step(0.005, uScale);

  vec3 bg = texture2D(tBackground, clamp(bu, 0.0, 1.0)).rgb * uBgBrightness;
  bg = mix(bg, bg * vec3(0.46, 0.48, 0.54), uMoodDark);
  bg *= (1.0 - subShadow * 0.34 * clamp(uDepth * 1.35, 0.0, 1.0));

  vec3 texData = surfaceTextureData(uv);
  vec3 N = normalize(vec3(texData.xy * (0.6 + uGloss * 0.8), 1.0));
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
  vec3 foilColor = getFoilColor(basePhase);
  vec3 inkFilter = mix(vec3(0.32), bg * 1.55 + vec3(0.10), 0.62);

  // LAYER 1: Under-Ink Holographic Foil Patterns (with optional Dual-Layer Embossed Alternation)
  vec4 layerA = evalHoloLayer(uv, bu, Vopt, viewYaw, viewPitch, cardSheen, inkFilter, 0.0);
  vec3 patternGlow = layerA.rgb;
  float foilOverlayAmt = layerA.a;
  if (uDualLayer > 0.5) {
    vec4 layerB = evalHoloLayer(uv, bu, Vopt, viewYaw, viewPitch, cardSheen, inkFilter, 1.0);
    float altWave = 0.5 + 0.5 * sin((viewYaw * 4.2 + viewPitch * 4.2) + (uv.x - 0.5) * 0.85);
    float altMix = smoothstep(0.18, 0.82, altWave);
    patternGlow = mix(layerA.rgb, layerB.rgb, altMix);
    foilOverlayAmt = mix(layerA.a, layerB.a, altMix);
  }

  vec3 bgCol = mix(bg, overlay(bg, foilColor), clamp(foilOverlayAmt, 0.0, 0.42));
  bgCol += patternGlow * inkFilter;

  float spark = pinpointStars(bu, Vopt) + cosmosStars(bu + 0.13, Vopt, 28.0) * 0.38;
  bgCol += mix(vec3(0.95, 0.97, 1.0), foilColor, 0.40) * spark * uSparkle * 0.48;

  vec3 subCol = mix(sub.rgb, overlay(sub.rgb, foilColor), clamp(foilOverlayAmt * 0.16, 0.0, 0.12));
  subCol += foilColor * (beamSharp * 0.07 + cardSheen * 0.05) * uFoil;

  // Bottom readability scrim strictly BEFORE border frame
  float textScrim = uTextScrim * smoothstep(0.24, 0.0, uv.y) * 0.62;
  bgCol *= (1.0 - textScrim);
  subCol *= (1.0 - textScrim * 0.55);

  vec4 frameTex = texture2D(tFrame, uv);
  float frameBright = smoothstep(0.18, 0.48, dot(frameTex.rgb, vec3(0.299, 0.587, 0.114)));
  float edgePulse = pow(max(0.5 + 0.5 * sin((uv.x * 2.1 + uv.y * 1.6 + viewYaw * 2.8 - viewPitch * 2.2) * 3.14159), 0.0), 10.0);
  vec3 stampedFrame = frameTex.rgb * (0.96 + (cardSheen * 0.42 + edgePulse * uEdgeSweep * 0.72) * frameBright) +
                      foilColor * (beamSharp * 0.24 + edgePulse * uEdgeSweep * 0.42) * max(uFoil, 0.28) * frameBright;

  vec3 col;
  if (uBreakout > 0.5) {
    col = mix(mix(bgCol, stampedFrame, frameTex.a), subCol, sub.a);
  } else {
    col = mix(mix(bgCol, subCol, sub.a), stampedFrame, frameTex.a);
  }

  float lineVal = 1.0 - smoothstep(0.08, 0.34, texture2D(tLine, clamp(su, 0.0, 1.0)).r);
  vec3 lineTint = mix(vec3(0.96, 0.97, 1.0), foilColor * 1.12, 0.65);
  col += lineTint * lineVal * sub.a * (0.28 + beamSharp * 1.05 + cardSheen * 0.55) * uLineGlow * 0.65;

  // Physically-grounded tactile surface texture modulation (gated by incident specular light)
  float surfLight = 0.18 + cardSheen * 1.25 + beamSharp * 0.55;
  if (uTextureMode > 0.5 && uTextureMode < 1.5) {
    col += vec3(texData.z) * 0.022 * surfLight * (0.45 + uGloss * 0.55);
  } else if (uTextureMode >= 1.5 && uTextureMode < 2.5) {
    float gritSpark = pow(max(0.0, texData.z), 2.2) * (0.02 + cardSheen * 0.11 + beamSharp * 0.05);
    col += mix(vec3(1.0), foilColor, 0.25) * gritSpark * (0.45 + uGloss * 0.55);
  } else if (uTextureMode >= 2.5 && uTextureMode < 3.5) {
    col += vec3(texData.z * 0.020);
  } else if (uTextureMode >= 3.5 && uTextureMode < 4.5) {
    float ridgeLight = max(0.0, texData.z) * (0.012 + beamSharp * 0.095 + cardSheen * 0.09);
    col += mix(vec3(1.0), foilColor, 0.50) * ridgeLight * (0.35 + uFoil * 0.60);
  } else if (uTextureMode >= 4.5) {
    col += vec3(texData.z) * 0.022 * surfLight * (0.45 + uGloss * 0.55);
  }

  vec4 text = texture2D(tText, uv);
  float textBright = smoothstep(0.18, 0.50, dot(text.rgb, vec3(0.299, 0.587, 0.114)));
  vec3 stampedText = text.rgb * (0.97 + cardSheen * 0.28 * textBright) +
                     foilColor * (beamSharp * 0.18 + cardSheen * 0.10) * uFoil * textBright;
  col = mix(col, stampedText, text.a);

  // LAYER 2: Single-Source Top-Coat External Studio Reflection (uGlareStyle 0..5)
  vec3 glareAdd = vec3(0.0);
  if (uGlareStyle < 0.5) {
    // 0: 柔和面光
    vec2 glareCenter = vec2(0.5 - V.x * 0.62, 0.52 + V.y * 0.58);
    float d = length((uv - glareCenter) * vec2(1.0, 1.38));
    float softbox = smoothstep(0.76, 0.0, d);
    glareAdd = vec3(1.0, 0.99, 0.97) * (softbox * softbox * 0.24);
  } else if (uGlareStyle < 1.5) {
    // 1: 斜向灯带 (Continuous high-sensitivity wrapping overhead studio lamp bar)
    float lampAxis = (uv.x - 0.5) * 0.48 - (uv.y - 0.5) * 0.88;
    float lampPhase = lampAxis + viewYaw * 2.15 + viewPitch * 2.15;
    float distLamp = abs(fract(lampPhase / 1.65 + 0.5) - 0.5) * 1.65;
    float softWrap = exp(-distLamp * distLamp * 12.0) * 0.12;
    float tubeCore = exp(-distLamp * distLamp * 95.0) * 0.22;
    glareAdd = vec3(0.98, 0.99, 1.0) * (softWrap + tubeCore);
  } else if (uGlareStyle < 2.5) {
    // 2: 双侧轮廓光
    float rimL = smoothstep(0.28, 0.0, uv.x) * clamp(0.35 - V.x * 1.4, 0.0, 1.0);
    float rimR = smoothstep(0.28, 0.0, 1.0 - uv.x) * clamp(0.35 + V.x * 1.4, 0.0, 1.0);
    float rimT = smoothstep(0.20, 0.0, 1.0 - uv.y) * clamp(0.30 + V.y * 1.2, 0.0, 1.0);
    glareAdd = vec3(0.92, 0.96, 1.0) * (rimL * rimL + rimR * rimR) * 0.34 +
               vec3(1.0, 0.97, 0.92) * (rimT * rimT) * 0.22;
  } else if (uGlareStyle < 3.5) {
    // 3: 十字星芒
    vec2 fc = vec2(0.5 - V.x * 0.52, 0.54 + V.y * 0.46);
    vec2 dp = uv - fc;
    float spikeH = exp(-abs(dp.y) * 34.0) * smoothstep(0.62, 0.0, abs(dp.x)) * 0.34;
    float spikeV = exp(-abs(dp.x) * 40.0) * smoothstep(0.46, 0.0, abs(dp.y)) * 0.22;
    float core = exp(-length(dp * vec2(1.0, 1.45)) * 11.0) * 0.36;
    glareAdd = vec3(1.0, 0.98, 0.94) * (spikeH + spikeV + core);
  } else if (uGlareStyle < 4.5) {
    // 4: 镀膜偏振
    float fresnel = pow(max(1.0 - clamp(V.z, 0.0, 1.0), 0.0), 1.8);
    float arPhase = (uv.x - 0.5) * 0.55 + (uv.y - 0.5) * 0.65 + V.x * 1.1 - V.y * 0.8;
    vec3 arCoat = mix(vec3(0.24, 0.88, 0.72), vec3(0.72, 0.36, 0.96), 0.5 + 0.5 * sin(arPhase * 3.14159));
    float sheenBand = exp(-arPhase * arPhase * 5.5) * 0.14;
    glareAdd = arCoat * (fresnel * 0.24 + sheenBand);
  }
  col += glareAdd * uGlare;

  float isMatte = step(2.5, uTextureMode) * (1.0 - step(3.5, uTextureMode));
  col += mix(vec3(1.0), foilColor, 0.18) * cardSheen * mix(0.14, 0.03, isMatte) * uGloss;

  vec2 ed = min(uv, 1.0 - uv);
  float cutLip = 1.0 - smoothstep(0.0, 0.0055, min(ed.x, ed.y * uAspect));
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
  col = mix(col, col * 0.85 + lipColor * (0.28 + cardSheen * 0.40), cutLip * 0.52);

  col = gradeColor(col);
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
  vec3 holo = getFoilColor(diffPhase);

  vec2 edgeScale = vec2(max(1.0 / max(uAspect, 0.001), 1.0), max(uAspect, 1.0));
  vec2 edgeMargin = (vec2(0.5) - abs(p)) * edgeScale;
  float borderDist = 0.5 - min(edgeMargin.x, edgeMargin.y);
  float borderFW = max(fwidth(borderDist), 0.0008);
  float border = smoothstep(0.468 - borderFW, 0.468 + borderFW, borderDist);
  col = mix(col, mix(uBackAccent * 0.85, holo * 0.72, 0.35), border * uBackOuterBorder);
  vec2 gNoiseCoord = vUv * 160.0;
  col += (noise(gNoiseCoord) - 0.5) * 0.015 * aaFreqFade(gNoiseCoord);

  vec3 stampedArt = art.rgb * (0.95 + spec * 0.6) + holo * spec * uFoil * 0.42;
  col = mix(col, stampedArt, art.a);
  col += vec3(0.95, 0.96, 1.0) * spec * 0.18 * uGloss;

  gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(2.2)), 1.0);
}
`;
