/**
 * 100% Offline, Instant-Open Standalone Interactive HTML Card Exporter.
 * - Bundles tree-shaken Three.js + Postprocessing runtime inline (zero CDN / zero network latency).
 * - Preserves full holographic/lenticular GLSL shaders, light/dark toggle, right-click pan,
 *   left-click 360° orbit, wheel zoom, and mobile gyroscope tilt.
 */
import {
  HOLO_VERTEX,
  HOLO_FRONT_FRAGMENT,
  HOLO_BACK_FRAGMENT,
  HOLO_EDGE_FRAGMENT,
  LENT_VERTEX,
  LENT_FRONT_FRAGMENT,
  createLentEffectFragment
} from '../shaders/index.js';

export function sanitizeFilename(name, fallback = 'holofy-card') {
  const cleaned = String(name || '')
    .trim()
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || fallback;
}

function safeInlineJSON(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function safeInlineScript(code) {
  return String(code).replace(/<\/script/gi, '<\\/script');
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function exportStandaloneHTML({
  mode,
  meta,
  canvases,
  layout,
  holoParams,
  lentParams,
  metallicColor,
  thicknessScale = 2.5,
  theme = 'dark'
}) {
  const { default: runtimeCode } = await import('virtual:holofy-standalone-runtime');

  const toJpg = (c, q = 0.88) => c.toDataURL('image/jpeg', q);
  const toPng = (c) => c.toDataURL('image/png');

  const payload = {
    mode,
    meta,
    layout: layout || { cardW: 5.679, cardH: 7.572, radius: 0.295, aspectRatio: 4 / 3 },
    metallicColor,
    thicknessScale,
    theme: theme === 'light' ? 'light' : 'dark',
    holoParams,
    lentParams,
    assets:
      mode === 'holographic'
        ? {
            background: toJpg(canvases.background, 0.88),
            subject: toPng(canvases.subject),
            frame: toPng(canvases.frame),
            lineart: toJpg(canvases.lineart, 0.82),
            text: toPng(canvases.text),
            back: toPng(canvases.back)
          }
        : {
            imageA: toJpg(canvases.imageA, 0.9),
            imageB: toJpg(canvases.imageB, 0.9),
            frame: toPng(canvases.frame),
            lineA: toJpg(canvases.lineA, 0.8),
            lineB: toJpg(canvases.lineB, 0.8),
            text: toPng(canvases.text),
            back: toPng(canvases.back)
          }
  };

  const shadersBundle = {
    HOLO_VERTEX,
    HOLO_FRONT_FRAGMENT,
    HOLO_BACK_FRAGMENT,
    HOLO_EDGE_FRAGMENT,
    LENT_VERTEX,
    LENT_FRONT_FRAGMENT,
    LENT_FOIL_FRAGMENT: createLentEffectFragment('foil'),
    LENT_LINES_FRAGMENT: createLentEffectFragment('lines'),
    LENT_PARTICLES_FRAGMENT: createLentEffectFragment('particles')
  };

  const safeTitle = (meta.title || '闪卡工坊 Holofy').replace(/[<>&"]/g, '');
  const safeSub = (meta.subtitle || '').replace(/[<>&"]/g, '');
  const safeEdition = `${meta.rarity || ''} ${meta.edition || ''}`.trim().replace(/[<>&"]/g, '');
  const initialTheme = payload.theme;

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no,viewport-fit=cover" />
<title>${safeTitle}</title>
<style>
  :root{--bg:#ffffff;--fg:#141414;--surface:rgba(244,244,244,0.92);--border:rgba(0,0,0,0.10);--hover:rgba(0,0,0,0.06);--act-bg:#181818;--act-fg:#ffffff}
  body[data-theme='dark']{--bg:#000000;--fg:#f5f5f5;--surface:rgba(26,26,26,0.90);--border:rgba(255,255,255,0.14);--hover:rgba(255,255,255,0.10);--act-bg:#f5d487;--act-fg:#121212}
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{width:100%;height:100%;height:100dvh;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;background:var(--bg);color:var(--fg);transition:background-color 0.2s ease,color 0.2s ease}
  #stage{width:100%;height:100%;height:100dvh;cursor:grab;touch-action:none}
  #stage.rotating{cursor:grabbing}
  #stage.panning{cursor:move}
  .hud-top{position:fixed;top:calc(14px + env(safe-area-inset-top, 0px));left:16px;right:16px;display:flex;justify-content:space-between;align-items:center;pointer-events:none;z-index:10;gap:8px}
  .hud-right{display:flex;align-items:center;gap:8px;pointer-events:auto}
  .pill{pointer-events:auto;display:inline-flex;align-items:center;gap:8px;height:34px;padding:0 13px;border-radius:999px;background:var(--surface);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid var(--border);box-shadow:0 8px 24px rgba(0,0,0,0.12);font-size:12px;font-weight:700;max-width:60vw;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  .sub{font-weight:500;opacity:0.65;font-size:11px}
  .theme-btn{height:34px;padding:0 13px;border-radius:999px;background:var(--surface);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid var(--border);color:var(--fg);font-size:12px;font-weight:600;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,0.12);white-space:nowrap}
  .theme-btn:hover{background:var(--hover)}
  .dock{position:fixed;bottom:calc(18px + env(safe-area-inset-bottom, 0px));left:50%;transform:translateX(-50%);display:flex;gap:4px;padding:5px;border-radius:999px;background:var(--surface);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid var(--border);box-shadow:0 10px 28px rgba(0,0,0,0.16);z-index:20;max-width:calc(100vw - 20px)}
  .dock button{border:none;background:transparent;color:inherit;height:32px;padding:0 13px;border-radius:999px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;-webkit-tap-highlight-color:transparent}
  .dock button:hover{background:var(--hover)}
  .dock button.active{background:var(--act-bg);color:var(--act-fg)}
  .msg{position:fixed;bottom:calc(74px + env(safe-area-inset-bottom, 0px));left:50%;transform:translateX(-50%);padding:8px 14px;border-radius:999px;background:rgba(20,20,20,0.92);color:#fff;font-size:12px;font-weight:600;z-index:30;max-width:88vw;text-align:center;opacity:0;pointer-events:none;transition:opacity 0.2s}
  .msg.show{opacity:1}
</style>
</head>
<body data-theme="${initialTheme}">
<div class="hud-top">
  <div class="pill"><span>${safeTitle}</span><span class="sub">${safeSub}</span></div>
  <div class="hud-right">
    ${safeEdition ? `<div class="pill"><span class="sub">${safeEdition}</span></div>` : ''}
    <button type="button" class="theme-btn" id="b-theme">${initialTheme === 'dark' ? '浅色背景' : '深色背景'}</button>
  </div>
</div>
<div id="stage"></div>
<div class="msg" id="msg" role="status" aria-live="polite"></div>
<div class="dock">
  <button id="b-auto" class="active">暂停旋转</button>
  <button id="b-gyro">陀螺仪</button>
  <button id="b-reset">重置视角</button>
</div>
<script>${safeInlineScript(runtimeCode)}</script>
<script>
(async function () {
  const THREE = window.__Holofy3D;
  const { EffectComposer, RenderPass, UnrealBloomPass, ShaderPass, SMAAPass } = THREE;
  const DATA = ${safeInlineJSON(payload)};
  const SHADERS = ${safeInlineJSON(shadersBundle)};

  const msgEl = document.getElementById('msg');
  let msgT = null;
  function toast(t) {
    msgEl.textContent = t;
    msgEl.classList.add('show');
    clearTimeout(msgT);
    msgT = setTimeout(() => msgEl.classList.remove('show'), 2800);
  }

  let curTheme = DATA.theme === 'light' ? 'light' : 'dark';
  const stage = document.getElementById('stage');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(curTheme === 'dark' ? 0x000000 : 0xffffff, 1);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', '3D 闪卡交互预览画布');
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  camera.position.set(0, 0, 21.5);

  const msaaSamples = Math.min(8, renderer.capabilities.maxSamples || 0);
  const rt = new THREE.WebGLRenderTarget(800, 1000, { samples: msaaSamples, type: THREE.HalfFloatType });
  const composer = new EffectComposer(renderer, rt);
  const rPass = new RenderPass(scene, camera);
  rPass.clearColor = new THREE.Color(0x000000);
  rPass.clearAlpha = 0;
  composer.addPass(rPass);
  const bPass = new UnrealBloomPass(new THREE.Vector2(800, 1000), 0.16, 0.30, 1.28);
  bPass.blendMaterial.blending = THREE.CustomBlending;
  bPass.blendMaterial.blendEquation = THREE.AddEquation;
  bPass.blendMaterial.blendSrc = THREE.SrcAlphaFactor;
  bPass.blendMaterial.blendDst = THREE.OneFactor;
  bPass.blendMaterial.blendEquationAlpha = THREE.AddEquation;
  bPass.blendMaterial.blendSrcAlpha = THREE.ZeroFactor;
  bPass.blendMaterial.blendDstAlpha = THREE.OneFactor;
  composer.addPass(bPass);
  const outPass = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uBgColor: { value: new THREE.Color(curTheme === 'dark' ? 0x000000 : 0xffffff) } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'uniform sampler2D tDiffuse;uniform vec3 uBgColor;varying vec2 vUv;vec3 ntm(vec3 c){float x=min(c.r,min(c.g,c.b));c-=x<0.08?x-6.25*x*x:0.04;float pk=max(c.r,max(c.g,c.b));if(pk<0.76)return c;float np=1.0-0.0576/(pk-0.52);c*=np/pk;float g=1.0-1.0/(0.15*(pk-np)+1.0);return mix(c,vec3(np),g);}vec3 l2s(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(0.0)),vec3(1.0/2.4))-0.055,step(vec3(0.0031308),c));}void main(){vec4 tx=texture2D(tDiffuse,vUv);float cov=clamp(tx.a,0.0,1.0);bool isC=cov>0.001;vec3 sl=isC?min(tx.rgb/cov,vec3(6.0)):tx.rgb;vec3 sr=l2s(clamp(ntm(max(sl,vec3(0.0))),0.0,1.0));vec3 oc=isC?mix(uBgColor,sr,cov):clamp(uBgColor+sr,0.0,1.0);gl_FragColor=vec4(oc,1.0);}'
  });
  composer.addPass(outPass);
  composer.addPass(new SMAAPass());

  function roundedShape(w, h, r) {
    const hw = w / 2, hh = h / 2, s = new THREE.Shape();
    s.moveTo(-hw + r, -hh); s.lineTo(hw - r, -hh); s.quadraticCurveTo(hw, -hh, hw, -hh + r);
    s.lineTo(hw, hh - r); s.quadraticCurveTo(hw, hh, hw - r, hh);
    s.lineTo(-hw + r, hh); s.quadraticCurveTo(-hw, hh, -hw, hh - r);
    s.lineTo(-hw, -hh + r); s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    return s;
  }
  function faceGeom(w, h, r) {
    const g = new THREE.ShapeGeometry(roundedShape(w, h, r), 48);
    const p = g.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) + w / 2) / w; uv[i * 2 + 1] = (p.getY(i) + h / 2) / h; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return g;
  }
  function loadTex(url) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const t = new THREE.Texture(img);
        t.colorSpace = THREE.NoColorSpace;
        t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 4);
        t.needsUpdate = true;
        res(t);
      };
      img.onerror = rej;
      img.src = url;
    });
  }

  const root = new THREE.Group();
  scene.add(root);
  const inv = new THREE.Matrix4();

  const cW = DATA.layout?.cardW || 5.679;
  const cH = DATA.layout?.cardH || 7.572;
  const cR = DATA.layout?.radius || 0.295;
  const cAsp = DATA.layout?.aspectRatio || (cH / cW);
  const bodyDepth = 0.016 * (DATA.thicknessScale || 1.0);
  const bodyG = new THREE.ExtrudeGeometry(roundedShape(cW, cH, cR), { depth: bodyDepth, bevelEnabled: false, curveSegments: 48 });
  bodyG.translate(0, 0, -bodyDepth / 2);
  const cp = bodyG.attributes.position, cuv = bodyG.attributes.uv;
  for (let i = 0; i < cp.count; i++) { cuv.setXY(i, (cp.getX(i) + cW / 2) / cW, (cp.getY(i) + cH / 2) / cH); }
  cuv.needsUpdate = true;
  bodyG.computeVertexNormals();

  const fg = faceGeom(cW, cH, cR);
  const fz = bodyDepth / 2 + 0.002;
  const accentCol = new THREE.Color(DATA.meta.accentColor || '#f5d487');
  const backCol = new THREE.Color(DATA.meta.backColor || '#0c1220');
  const edgeCol1 = new THREE.Color(DATA.holoParams?.uEdgeColor1 || DATA.metallicColor || '#c9a65d');
  const edgeCol2 = new THREE.Color(DATA.holoParams?.uEdgeColor2 || '#8c5b18');

  function buildPaletteTex(stops) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 1;
    const ctx = c.getContext('2d');
    const sorted = (Array.isArray(stops) && stops.length >= 2 ? stops : [{ pos: 0, color: '#FF6B8B' }, { pos: 0.5, color: '#FFD966' }, { pos: 1, color: '#5EEAD4' }]).slice().sort((a, b) => a.pos - b.pos);
    const g = ctx.createLinearGradient(0, 0, 256, 0);
    for (const s of sorted) g.addColorStop(Math.max(0, Math.min(1, s.pos)) * 0.5, s.color);
    for (let i = sorted.length - 1; i >= 0; i--) g.addColorStop(0.5 + (1 - Math.max(0, Math.min(1, sorted[i].pos))) * 0.5, sorted[i].color);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 1);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
    return t;
  }
  const tPalette = buildPaletteTex(DATA.holoParams?.customPaletteStops);

  const [tFrame, tText, tBack] = await Promise.all([loadTex(DATA.assets.frame), loadTex(DATA.assets.text), loadTex(DATA.assets.back)]);
  let holoU = null, lentU = null;

  if (DATA.mode === 'holographic') {
    const [tBg, tSub, tLine] = await Promise.all([loadTex(DATA.assets.background), loadTex(DATA.assets.subject), loadTex(DATA.assets.lineart)]);
    holoU = {
      uTime: { value: 0 }, uFoil: { value: DATA.holoParams.uFoil }, uScale: { value: DATA.holoParams.uScale },
      uDepth: { value: DATA.holoParams.uDepth }, uBgDepth: { value: DATA.holoParams.uBgDepth },
      uSparkle: { value: DATA.holoParams.uSparkle }, uLineGlow: { value: DATA.holoParams.uLineGlow },
      uGloss: { value: DATA.holoParams.uGloss }, uGlare: { value: DATA.holoParams.uGlare ?? 0.45 },
      uGlareStyle: { value: DATA.holoParams.uGlareStyle ?? 1 },
      uEdgeSweep: { value: DATA.holoParams.uEdgeSweep ?? 0.50 }, uBreakout: { value: DATA.holoParams.uBreakout ?? 1.0 },
      uTextureMode: { value: DATA.holoParams.uTextureMode ?? 0 },
      uHoloPattern: { value: DATA.holoParams.uHoloPattern ?? 0 }, uDualLayer: { value: DATA.holoParams.uDualLayer ?? 0 },
      uPaletteMode: { value: DATA.holoParams.uPaletteMode ?? 0 },
      uMoodDark: { value: DATA.holoParams.uMoodDark ?? 0 }, uTextScrim: { value: DATA.holoParams.uTextScrim ?? 1.0 },
      uBrightness: { value: DATA.holoParams.uBrightness ?? 1.0 }, uBgBrightness: { value: DATA.holoParams.uBgBrightness ?? 1.0 },
      uContrast: { value: DATA.holoParams.uContrast ?? 1.0 }, uSaturation: { value: DATA.holoParams.uSaturation ?? 1.0 },
      uMaxShift: { value: new THREE.Vector2(...(DATA.holoParams.uMaxShift || [0.055, 0.055])) },
      uAccent: { value: accentCol }, uBackColor: { value: backCol }, uBackPattern: { value: DATA.holoParams.uBackPattern ?? 0 },
      uEdgeMode: { value: DATA.holoParams.uEdgeMode ?? 0 }, uEdgeColor1: { value: edgeCol1 }, uEdgeColor2: { value: edgeCol2 },
      uAspect: { value: cAsp }, uView: { value: new THREE.Vector3(0, 0, 1) }, tPalette: { value: tPalette },
      tSubject: { value: tSub }, tBackground: { value: tBg }, tFrame: { value: tFrame }, tLine: { value: tLine }, tText: { value: tText }, tBack: { value: tBack }
    };
    root.add(new THREE.Mesh(bodyG, new THREE.ShaderMaterial({ uniforms: holoU, vertexShader: SHADERS.HOLO_VERTEX, fragmentShader: SHADERS.HOLO_EDGE_FRAGMENT })));
    const fMesh = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: holoU, vertexShader: SHADERS.HOLO_VERTEX, fragmentShader: SHADERS.HOLO_FRONT_FRAGMENT }));
    fMesh.position.z = fz; root.add(fMesh);
  } else {
    const [tA, tB, tLA, tLB] = await Promise.all([loadTex(DATA.assets.imageA), loadTex(DATA.assets.imageB), loadTex(DATA.assets.lineA), loadTex(DATA.assets.lineB)]);
    holoU = { uTime: { value: 0 }, uFoil: { value: DATA.lentParams.uFoil }, uScale: { value: 1 }, uDepth: { value: 0 }, uBgDepth: { value: 0 }, uSparkle: { value: 0 }, uLineGlow: { value: 0 }, uGloss: { value: DATA.lentParams.uGloss }, uGlare: { value: 0 }, uGlareStyle: { value: 5 }, uEdgeSweep: { value: 0 }, uBreakout: { value: 0 }, uTextureMode: { value: 0 }, uHoloPattern: { value: 0 }, uDualLayer: { value: 0 }, uPaletteMode: { value: DATA.holoParams?.uPaletteMode ?? 0 }, uMoodDark: { value: 0 }, uTextScrim: { value: 0 }, uBrightness: { value: DATA.lentParams.uBrightness ?? 1.0 }, uBgBrightness: { value: 1.0 }, uContrast: { value: DATA.lentParams.uContrast ?? 1.0 }, uSaturation: { value: DATA.lentParams.uSaturation ?? 1.0 }, uMaxShift: { value: new THREE.Vector2(0.05, 0.05) }, uAccent: { value: accentCol }, uBackColor: { value: backCol }, uBackPattern: { value: DATA.holoParams?.uBackPattern ?? 0 }, uEdgeMode: { value: DATA.holoParams?.uEdgeMode ?? 0 }, uEdgeColor1: { value: edgeCol1 }, uEdgeColor2: { value: edgeCol2 }, uAspect: { value: cAsp }, uView: { value: new THREE.Vector3(0, 0, 1) }, tPalette: { value: tPalette }, tBack: { value: tBack } };
    root.add(new THREE.Mesh(bodyG, new THREE.ShaderMaterial({ uniforms: holoU, vertexShader: SHADERS.HOLO_VERTEX, fragmentShader: SHADERS.HOLO_EDGE_FRAGMENT })));
    lentU = {
      uRootInverse: { value: inv }, tA: { value: tA }, tB: { value: tB }, tFrame: { value: tFrame }, tText: { value: tText }, tLineA: { value: tLA }, tLineB: { value: tLB },
      uFlip: { value: DATA.lentParams.uFlip }, uSoft: { value: DATA.lentParams.uSoft }, uSweep: { value: 12 }, uPitch: { value: DATA.lentParams.uPitch },
      uStripe: { value: 0.08 }, uRefract: { value: 0.16 }, uDepth: { value: 0.12 }, uFoil: { value: DATA.lentParams.uFoil },
      uParticles: { value: DATA.lentParams.uParticles }, uGlow: { value: DATA.lentParams.uGlow }, uGloss: { value: DATA.lentParams.uGloss },
      uTextScrim: { value: DATA.lentParams.uTextScrim ?? 1.0 },
      uBrightness: { value: DATA.lentParams.uBrightness ?? 1.0 }, uContrast: { value: DATA.lentParams.uContrast ?? 1.0 }, uSaturation: { value: DATA.lentParams.uSaturation ?? 1.0 },
      uTime: { value: 0 }
    };
    const mk = (fs, tr = false) => new THREE.ShaderMaterial({
      uniforms: lentU, vertexShader: SHADERS.LENT_VERTEX, fragmentShader: fs, transparent: tr, depthWrite: !tr,
      ...(tr ? { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquationAlpha: THREE.AddEquation, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } : {})
    });
    const m0 = new THREE.Mesh(fg, mk(SHADERS.LENT_FRONT_FRAGMENT)); m0.position.z = fz; root.add(m0);
    const m1 = new THREE.Mesh(fg, mk(SHADERS.LENT_FOIL_FRAGMENT, true)); m1.position.z = fz + 0.002; m1.renderOrder = 1; root.add(m1);
    const m2 = new THREE.Mesh(fg, mk(SHADERS.LENT_LINES_FRAGMENT, true)); m2.position.z = fz + 0.004; m2.renderOrder = 2; root.add(m2);
    const m3 = new THREE.Mesh(fg, mk(SHADERS.LENT_PARTICLES_FRAGMENT, true)); m3.position.z = fz + 0.006; m3.renderOrder = 3; root.add(m3);
  }

  const bMesh = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: holoU, vertexShader: SHADERS.HOLO_VERTEX, fragmentShader: SHADERS.HOLO_BACK_FRAGMENT }));
  bMesh.position.z = -fz; bMesh.rotation.y = Math.PI; root.add(bMesh);

  let auto = true, gyro = false, dragMode = null;
  let tx = DATA.mode === 'lenticular' ? 0 : 0.04, ty = DATA.mode === 'lenticular' ? 0 : -0.16, rx = tx, ry = ty;
  let tpx = 0, tpy = 0, px = 0, py = 0;
  let zoom = 1, lx = 0, ly = 0, lt = 0, el = 0;

  const bAuto = document.getElementById('b-auto');
  const bGyro = document.getElementById('b-gyro');
  const bTheme = document.getElementById('b-theme');
  function syncAutoBtn() { bAuto.classList.toggle('active', auto); bAuto.textContent = auto ? '暂停旋转' : '自动旋转'; }

  function updateFov() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    const hh = Math.max((cH * 0.72) / zoom, (cW * 0.72) / (zoom * camera.aspect));
    camera.fov = 2 * Math.atan(hh / 21.5) * 180 / Math.PI;
    camera.updateProjectionMatrix();
  }
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    composer.setSize(w, h);
    updateFov();
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  stage.addEventListener('contextmenu', (e) => e.preventDefault());
  stage.onpointerdown = (e) => {
    if (e.button === 0) {
      dragMode = 'rotate';
      auto = false;
      syncAutoBtn();
      stage.classList.add('rotating');
    } else if (e.button === 2) {
      dragMode = 'pan';
      stage.classList.add('panning');
    } else {
      return;
    }
    lx = e.clientX; ly = e.clientY;
    stage.setPointerCapture(e.pointerId);
  };
  stage.onpointermove = (e) => {
    if (!dragMode) return;
    const dx = e.clientX - lx, dy = e.clientY - ly;
    if (dragMode === 'rotate') {
      ty += dx * 0.008;
      tx = THREE.MathUtils.clamp(tx + dy * 0.0055, -0.52, 0.52);
    } else if (dragMode === 'pan') {
      const panScale = (14.0 / Math.max(stage.clientHeight, 300)) / zoom;
      tpx = THREE.MathUtils.clamp(tpx + dx * panScale, -6, 6);
      tpy = THREE.MathUtils.clamp(tpy - dy * panScale, -5, 5);
    }
    lx = e.clientX; ly = e.clientY;
  };
  const endDrag = () => {
    dragMode = null;
    stage.classList.remove('rotating', 'panning');
  };
  stage.onpointerup = endDrag;
  stage.onpointercancel = endDrag;
  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoom = THREE.MathUtils.clamp(zoom - e.deltaY * 0.0012, 0.5, 2.0);
    updateFov();
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229 || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'r') {
      e.preventDefault();
      auto = false; gyro = false; bGyro.classList.remove('active'); syncAutoBtn();
      zoom = 1; tx = DATA.mode === 'lenticular' ? 0 : 0.04; ty = DATA.mode === 'lenticular' ? 0 : -0.16; tpx = 0; tpy = 0; updateFov();
    } else if (k === ' ') {
      e.preventDefault();
      auto = !auto; if (auto) { gyro = false; bGyro.classList.remove('active'); } syncAutoBtn();
    }
  });

  window.addEventListener('deviceorientation', (e) => {
    if (!gyro || e.gamma == null || e.beta == null) return;
    ty = THREE.MathUtils.clamp(THREE.MathUtils.degToRad(e.gamma * 0.9), -0.68, 0.68);
    tx = THREE.MathUtils.clamp(THREE.MathUtils.degToRad((e.beta - 45) * 0.55), -0.38, 0.38);
  });

  bTheme.onclick = () => {
    curTheme = curTheme === 'dark' ? 'light' : 'dark';
    document.body.dataset.theme = curTheme;
    const bgHex = curTheme === 'dark' ? 0x000000 : 0xffffff;
    renderer.setClearColor(bgHex, 1);
    outPass.uniforms.uBgColor.value.setHex(bgHex);
    bTheme.textContent = curTheme === 'dark' ? '浅色背景' : '深色背景';
  };

  bAuto.onclick = () => { auto = !auto; if (auto) { gyro = false; bGyro.classList.remove('active'); } syncAutoBtn(); };
  document.getElementById('b-reset').onclick = () => {
    auto = false; gyro = false; bGyro.classList.remove('active'); syncAutoBtn();
    zoom = 1; tx = DATA.mode === 'lenticular' ? 0 : 0.04; ty = DATA.mode === 'lenticular' ? 0 : -0.16; tpx = 0; tpy = 0; updateFov();
  };
  bGyro.onclick = async () => {
    if (location.protocol === 'file:' || !window.isSecureContext) {
      toast('陀螺仪仅支持 HTTPS 网页链接，本地文件请直接拖拽旋转');
      return;
    }
    if (typeof DeviceOrientationEvent === 'undefined') {
      toast('当前设备或浏览器不支持陀螺仪');
      return;
    }
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        const r = await DeviceOrientationEvent.requestPermission();
        if (r !== 'granted') { toast('未获得陀螺仪权限'); return; }
      } catch {
        toast('当前内置浏览器不支持陀螺仪权限请求，请使用 Safari 打开');
        return;
      }
    }
    gyro = !gyro;
    if (gyro) { auto = false; syncAutoBtn(); toast('已开启陀螺仪控制'); }
    bGyro.classList.toggle('active', gyro);
  };

  const loop = (now) => {
    const dt = Math.min((now - lt) / 1000, 0.1) || 0; lt = now; el += dt;
    if (auto) {
      if (DATA.mode === 'lenticular') { ty = Math.sin(el * 0.75) * 1.08; tx = Math.sin(el * 0.55) * 0.08; }
      else { ty += dt * 0.65; tx = Math.sin(el * 0.85) * 0.14; }
    }
    const k = 1 - Math.exp(-dt * (dragMode ? 24.0 : 10.5));
    rx += (tx - rx) * k; ry += (ty - ry) * k;
    px += (tpx - px) * k; py += (tpy - py) * k;
    root.rotation.set(rx, ry, 0);
    root.position.set(px, 0.25 + py + Math.sin(el * 1.4) * 0.04, 0);
    root.updateMatrixWorld(true);
    inv.copy(root.matrixWorld).invert();
    holoU.uView.value.copy(camera.position).applyMatrix4(inv).normalize();
    holoU.uTime.value = el;
    if (lentU) lentU.uTime.value = el;
    composer.render();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) renderer.setAnimationLoop(null);
    else { lt = performance.now(); renderer.setAnimationLoop(loop); }
  });
  renderer.setAnimationLoop(loop);
})();
</script>
</body>
</html>`;

  const slug = sanitizeFilename(meta.title);
  downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), `${slug}.html`);
}
