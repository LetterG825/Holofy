/**
 * 100% Offline, Instant-Open Standalone Interactive HTML Card Exporter.
 * - Bundles tree-shaken Three.js + Postprocessing runtime inline (zero CDN / zero network latency).
 * - Preserves full holographic/lenticular GLSL shaders, light/dark toggle, right-click pan,
 *   left-click 360° orbit, and wheel zoom.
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
    .replace(/^[.\s-]+|[.\s-]+$/g, '');
  if (!cleaned || /^\.+$/.test(cleaned) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(cleaned)) {
    return fallback;
  }
  return cleaned;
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
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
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

  const toPng = (c) => c.toDataURL('image/png');

  const payload = {
    mode,
    meta,
    layout: layout || { canvasW: 1152, canvasH: 1536, cardW: 5.679, cardH: 7.572, radius: 0.295, aspectRatio: 4 / 3 },
    metallicColor,
    thicknessScale,
    theme: theme === 'light' ? 'light' : 'dark',
    holoParams,
    lentParams,
    assets:
      mode === 'holographic'
        ? {
            background: toPng(canvases.background),
            subject: toPng(canvases.subject),
            frame: toPng(canvases.frame),
            lineart: toPng(canvases.lineart),
            text: toPng(canvases.text),
            back: toPng(canvases.back)
          }
        : {
            imageA: toPng(canvases.imageA),
            imageB: toPng(canvases.imageB),
            frame: toPng(canvases.frame),
            lineA: toPng(canvases.lineA),
            lineB: toPng(canvases.lineB),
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

  const rawTitle = String(meta.title || '').trim() || '闪卡工坊 Holofy';
  const safeTitle = escapeHTML(rawTitle);
  const safeSub = escapeHTML(String(meta.subtitle || '').trim());
  const safeEdition = escapeHTML(`${meta.rarity || ''} ${meta.edition || ''}`.trim());
  const initialTheme = payload.theme;
  const slug = sanitizeFilename(meta.title);

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no,viewport-fit=cover" />
<title>${safeTitle}</title>
<style>
  :root{--bg:#ffffff;--fg:#141414;--muted:#737373;--surface:rgba(246,246,246,0.92);--border:rgba(0,0,0,0.10);--hover:rgba(0,0,0,0.06);--act-bg:#171717;--act-fg:#ffffff;--track:rgba(0,0,0,0.10);--bar:#b8862d}
  body[data-theme='dark']{--bg:#000000;--fg:#f5f5f5;--muted:#9a9a9a;--surface:rgba(24,24,24,0.90);--border:rgba(255,255,255,0.14);--hover:rgba(255,255,255,0.10);--act-bg:#f2cd78;--act-fg:#121212;--track:rgba(255,255,255,0.12);--bar:#f2cd78}
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{width:100%;height:100%;height:100dvh;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;background:var(--bg);color:var(--fg);transition:background-color 0.2s ease,color 0.2s ease}
  #stage{width:100%;height:100%;height:100dvh;cursor:grab;touch-action:none}
  #stage.rotating{cursor:grabbing}
  #stage.panning{cursor:move}
  .loader{position:fixed;inset:0;z-index:40;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:var(--bg);transition:opacity 0.28s ease}
  .loader.done{opacity:0;pointer-events:none}
  .loader-title{font-size:15px;font-weight:700;letter-spacing:0.03em;color:var(--fg)}
  .loader-bar{width:min(240px,70vw);height:4px;border-radius:999px;background:var(--track);overflow:hidden}
  .loader-fill{height:100%;width:12%;border-radius:999px;background:var(--bar);transition:width 0.18s ease}
  .loader-meta{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums}
  .hud-top{position:fixed;top:calc(14px + env(safe-area-inset-top, 0px));left:16px;right:16px;display:flex;justify-content:space-between;align-items:center;pointer-events:none;z-index:10;gap:8px}
  .hud-right{display:flex;align-items:center;gap:8px;pointer-events:auto}
  .pill{pointer-events:auto;display:inline-flex;align-items:center;gap:8px;height:34px;padding:0 13px;border-radius:999px;background:var(--surface);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid var(--border);box-shadow:0 8px 24px rgba(0,0,0,0.12);font-size:12px;font-weight:700;max-width:60vw;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  .sub{font-weight:500;opacity:0.65;font-size:11px}
  .theme-btn{height:34px;padding:0 13px;border-radius:999px;background:var(--surface);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid var(--border);color:var(--fg);font-size:12px;font-weight:600;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,0.12);white-space:nowrap}
  .theme-btn:hover{background:var(--hover)}
  .dock{position:fixed;bottom:calc(18px + env(safe-area-inset-bottom, 0px));left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:3px;padding:5px;border-radius:999px;background:var(--surface);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid var(--border);box-shadow:0 10px 28px rgba(0,0,0,0.16);z-index:20;max-width:calc(100vw - 16px);overflow-x:auto;scrollbar-width:none}
  .dock::-webkit-scrollbar{display:none}
  .dock button{border:none;background:transparent;color:inherit;height:32px;padding:0 12px;border-radius:999px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;flex-shrink:0;-webkit-tap-highlight-color:transparent;transition:background-color 0.14s ease,color 0.14s ease}
  .dock button:hover:not(:disabled){background:var(--hover)}
  .dock button.active{background:var(--act-bg);color:var(--act-fg)}
  .dock button.recording{background:#dc2626;color:#ffffff}
  .dock button:disabled{opacity:0.5;cursor:not-allowed}
  .dock-sep{width:1px;height:16px;background:var(--border);margin:0 3px;flex-shrink:0}
  .msg{position:fixed;bottom:calc(74px + env(safe-area-inset-bottom, 0px));left:50%;transform:translateX(-50%);padding:8px 14px;border-radius:999px;background:rgba(20,20,20,0.92);color:#fff;font-size:12px;font-weight:600;z-index:30;max-width:88vw;text-align:center;opacity:0;pointer-events:none;transition:opacity 0.2s}
  .msg.show{opacity:1}
</style>
</head>
<body data-theme="${initialTheme}">
<div class="loader" id="loader" role="status" aria-live="polite">
  <div class="loader-title">${safeTitle}</div>
  <div class="loader-bar"><div class="loader-fill" id="loader-fill"></div></div>
  <div class="loader-meta"><span id="loader-text">正在加载 3D 渲染引擎...</span><span id="loader-pct">12%</span></div>
</div>
<div class="hud-top">
  <div class="pill"><span>${safeTitle}</span>${safeSub ? `<span class="sub">${safeSub}</span>` : ''}</div>
  <div class="hud-right">
    ${safeEdition ? `<div class="pill"><span class="sub">${safeEdition}</span></div>` : ''}
    <button type="button" class="theme-btn" id="b-theme">${initialTheme === 'dark' ? '浅色背景' : '深色背景'}</button>
  </div>
</div>
<div id="stage"></div>
<div class="msg" id="msg" role="status" aria-live="polite"></div>
<div class="dock">
  <button id="b-auto" class="active">暂停旋转</button>
  <button id="b-reset">重置视角</button>
  <span class="dock-sep" aria-hidden="true"></span>
  <button id="b-record">录屏</button>
  <button id="b-png">导出图片</button>
</div>
<script>${safeInlineScript(runtimeCode)}</script>
<script>
(async function () {
  const loaderEl = document.getElementById('loader');
  const fillEl = document.getElementById('loader-fill');
  const txtEl = document.getElementById('loader-text');
  const pctEl = document.getElementById('loader-pct');
  const setProgress = (pct, text) => {
    const p = Math.max(0, Math.min(100, Math.round(pct)));
    if (fillEl) fillEl.style.width = p + '%';
    if (pctEl) pctEl.textContent = p + '%';
    if (txtEl && text) txtEl.textContent = text;
  };
  const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

  try {
  setProgress(22, '正在初始化 WebGL2 画布...');
  await nextFrame();

  const THREE = window.__Holofy3D;
  const { EffectComposer, RenderPass, UnrealBloomPass, ShaderPass, SMAAPass } = THREE;
  const DATA = ${safeInlineJSON(payload)};
  const SHADERS = ${safeInlineJSON(shadersBundle)};
  const FILE_SLUG = ${safeInlineJSON(slug)};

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
  let renderDpr = Math.min(devicePixelRatio || 1, 1.5);
  renderer.setClearColor(curTheme === 'dark' ? 0x000000 : 0xffffff, 1);
  renderer.setPixelRatio(renderDpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', '3D 闪卡交互预览画布');
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    renderer.setAnimationLoop(null);
    toast('WebGL 上下文已丢失，正在尝试恢复...');
  });
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  camera.position.set(0, 0, 21.5);

  const msaaSamples = Math.min(4, renderer.capabilities.maxSamples || 0);
  const rt = new THREE.WebGLRenderTarget(800, 1000, { samples: msaaSamples, type: THREE.HalfFloatType });
  const composer = new EffectComposer(renderer, rt);
  composer.renderTarget1.samples = 0;
  composer.renderTarget1.depthBuffer = false;
  const rPass = new RenderPass(scene, camera);
  rPass.clearColor = new THREE.Color(0x000000);
  rPass.clearAlpha = 0;
  composer.addPass(rPass);
  const bPass = new UnrealBloomPass(new THREE.Vector2(400, 500), 0.16, 0.30, 1.28);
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
  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy() || 4);
  const totalTex = DATA.mode === 'holographic' ? 6 : 7;
  let loadedTex = 0;
  function loadTex(url) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        const t = new THREE.Texture(img);
        t.colorSpace = THREE.NoColorSpace;
        t.anisotropy = maxAniso;
        t.needsUpdate = true;
        loadedTex++;
        setProgress(30 + (loadedTex / totalTex) * 52, '正在解码卡面图层 (' + loadedTex + '/' + totalTex + ')...');
        res(t);
      };
      img.onerror = rej;
      img.src = url;
    });
  }

  setProgress(30, '正在解码卡面图层 (0/' + totalTex + ')...');
  await nextFrame();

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
  const rawCol = (hex) => new THREE.Color().setStyle(hex, THREE.NoColorSpace);
  const accentCol = rawCol(DATA.meta.accentColor || '#f5b971');
  const backAccentCol = new THREE.Color().setStyle(DATA.meta.backAccentColor || '#F5B971', THREE.NoColorSpace);
  const backOuterBorder = ['none', 'minimal', 'cyber'].includes(DATA.meta.backFrameStyle || 'classic') ? 0.0 : 1.0;
  const backCol = rawCol(DATA.meta.backColor || '#0c1220');
  const edgeCol1 = rawCol(DATA.holoParams?.uEdgeColor1 || DATA.metallicColor || '#c9a65d');
  const edgeCol2 = rawCol(DATA.holoParams?.uEdgeColor2 || '#8c5b18');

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
  let holoU = null, lentU = null, bodyMesh = null;

  if (DATA.mode === 'holographic') {
    const [tBg, tSub, tLine] = await Promise.all([loadTex(DATA.assets.background), loadTex(DATA.assets.subject), loadTex(DATA.assets.lineart)]);
    holoU = {
      uFoil: { value: DATA.holoParams.uFoil }, uScale: { value: DATA.holoParams.uScale },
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
      uAccent: { value: accentCol }, uBackAccent: { value: backAccentCol }, uBackOuterBorder: { value: backOuterBorder }, uBackColor: { value: backCol }, uBackPattern: { value: DATA.holoParams.uBackPattern ?? 0 },
      uEdgeMode: { value: DATA.holoParams.uEdgeMode ?? 0 }, uEdgeColor1: { value: edgeCol1 }, uEdgeColor2: { value: edgeCol2 },
      uAspect: { value: cAsp }, uView: { value: new THREE.Vector3(0, 0, 1) }, tPalette: { value: tPalette },
      tSubject: { value: tSub }, tBackground: { value: tBg }, tFrame: { value: tFrame }, tLine: { value: tLine }, tText: { value: tText }, tBack: { value: tBack }
    };
    bodyMesh = new THREE.Mesh(bodyG, new THREE.ShaderMaterial({ uniforms: holoU, vertexShader: SHADERS.HOLO_VERTEX, fragmentShader: SHADERS.HOLO_EDGE_FRAGMENT }));
    root.add(bodyMesh);
    const fMesh = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: holoU, vertexShader: SHADERS.HOLO_VERTEX, fragmentShader: SHADERS.HOLO_FRONT_FRAGMENT }));
    fMesh.position.z = fz; root.add(fMesh);
  } else {
    const [tA, tB, tLA, tLB] = await Promise.all([loadTex(DATA.assets.imageA), loadTex(DATA.assets.imageB), loadTex(DATA.assets.lineA), loadTex(DATA.assets.lineB)]);
    holoU = { uFoil: { value: DATA.holoParams?.uFoil ?? DATA.lentParams.uFoil ?? 0.68 }, uScale: { value: 1 }, uDepth: { value: 0 }, uBgDepth: { value: 0 }, uSparkle: { value: 0 }, uLineGlow: { value: 0 }, uGloss: { value: DATA.holoParams?.uGloss ?? DATA.lentParams.uGloss ?? 0.62 }, uGlare: { value: 0 }, uGlareStyle: { value: 5 }, uEdgeSweep: { value: 0 }, uBreakout: { value: 0 }, uTextureMode: { value: 0 }, uHoloPattern: { value: 0 }, uDualLayer: { value: 0 }, uPaletteMode: { value: DATA.holoParams?.uPaletteMode ?? 0 }, uMoodDark: { value: 0 }, uTextScrim: { value: 0 }, uBrightness: { value: DATA.lentParams.uBrightness ?? 1.0 }, uBgBrightness: { value: 1.0 }, uContrast: { value: DATA.lentParams.uContrast ?? 1.0 }, uSaturation: { value: DATA.lentParams.uSaturation ?? 1.0 }, uMaxShift: { value: new THREE.Vector2(0.05, 0.05) }, uAccent: { value: accentCol }, uBackAccent: { value: backAccentCol }, uBackOuterBorder: { value: backOuterBorder }, uBackColor: { value: backCol }, uBackPattern: { value: DATA.holoParams?.uBackPattern ?? 0 }, uEdgeMode: { value: DATA.holoParams?.uEdgeMode ?? 0 }, uEdgeColor1: { value: edgeCol1 }, uEdgeColor2: { value: edgeCol2 }, uAspect: { value: cAsp }, uView: { value: new THREE.Vector3(0, 0, 1) }, tPalette: { value: tPalette }, tBack: { value: tBack } };
    bodyMesh = new THREE.Mesh(bodyG, new THREE.ShaderMaterial({ uniforms: holoU, vertexShader: SHADERS.HOLO_VERTEX, fragmentShader: SHADERS.HOLO_EDGE_FRAGMENT }));
    root.add(bodyMesh);
    lentU = {
      uRootInverse: { value: inv }, tA: { value: tA }, tB: { value: tB }, tFrame: { value: tFrame }, tText: { value: tText }, tLineA: { value: tLA }, tLineB: { value: tLB },
      uFlip: { value: DATA.lentParams.uFlip }, uSoft: { value: DATA.lentParams.uSoft }, uSweep: { value: 12 }, uPitch: { value: DATA.lentParams.uPitch },
      uStripe: { value: 0.08 }, uRefract: { value: 0.16 }, uDepth: { value: 0.12 }, uFoil: { value: DATA.lentParams.uFoil },
      uParticles: { value: DATA.lentParams.uParticles }, uGlow: { value: DATA.lentParams.uGlow }, uGloss: { value: DATA.lentParams.uGloss },
      uTextScrim: { value: DATA.lentParams.uTextScrim ?? 1.0 },
      uBrightness: { value: DATA.lentParams.uBrightness ?? 1.0 }, uContrast: { value: DATA.lentParams.uContrast ?? 1.0 }, uSaturation: { value: DATA.lentParams.uSaturation ?? 1.0 }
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

  let auto = true, dragMode = null, activePid = null, recordAnim = null, reducedMotion = false;
  let tx = DATA.mode === 'lenticular' ? 0 : 0.04, ty = DATA.mode === 'lenticular' ? 0 : -0.16, rx = tx, ry = ty;
  let tpx = 0, tpy = 0, px = 0, py = 0;
  let zoom = 1, lx = 0, ly = 0, lt = 0, el = 0;
  const wrapNear = (cur, target) => {
    const twoPi = Math.PI * 2;
    return target + ((((cur - target) % twoPi) + twoPi + Math.PI) % twoPi) - Math.PI;
  };

  const bAuto = document.getElementById('b-auto');
  const bTheme = document.getElementById('b-theme');
  const bRecord = document.getElementById('b-record');
  const bPng = document.getElementById('b-png');
  function syncAutoBtn() { bAuto.classList.toggle('active', auto); bAuto.textContent = auto ? '暂停旋转' : '自动旋转'; }
  if (typeof matchMedia === 'function') {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion = mq.matches;
    if (reducedMotion) auto = false;
    mq.addEventListener?.('change', (e) => {
      reducedMotion = e.matches;
      if (reducedMotion && auto) { auto = false; syncAutoBtn(); }
    });
  }
  syncAutoBtn();

  function updateFov() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    const hh = Math.max((cH * 0.72) / zoom, (cW * 0.72) / (zoom * camera.aspect));
    camera.fov = 2 * Math.atan(hh / 21.5) * 180 / Math.PI;
    camera.updateProjectionMatrix();
  }
  function resize() {
    if (recordAnim) return;
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderDpr = Math.min(devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(renderDpr);
    renderer.setSize(w, h);
    composer.setPixelRatio(renderDpr);
    composer.setSize(w, h);
    bPass.setSize(Math.max(256, Math.round(w * renderDpr * 0.5)), Math.max(256, Math.round(h * renderDpr * 0.5)));
    updateFov();
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  function capturePNG() {
    if (recordAnim) { toast('正在录制视频，请等待录制完成'); return; }
    const outW = DATA.layout?.canvasW || 1152;
    const outH = DATA.layout?.canvasH || 1536;
    const prevRot = root.rotation.clone();
    const prevPos = root.position.clone();
    const prevView = holoU.uView.value.clone();
    const prevCoreVis = bodyMesh ? bodyMesh.visible : true;

    const normYaw = ((((ry % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    const facingBack = Math.abs(normYaw) > Math.PI / 2;
    const orthoCam = new THREE.OrthographicCamera(-cW / 2, cW / 2, cH / 2, -cH / 2, 0.1, 50);
    orthoCam.position.set(0, 0, 21.5);
    orthoCam.lookAt(0, 0, 0);

    const clipCanvas = document.createElement('canvas');
    clipCanvas.width = outW; clipCanvas.height = outH;
    let exportRT = null, readRT = null, erPass = null, eoPass = null, ok = false;
    try {
      if (bodyMesh) bodyMesh.visible = false;
      root.rotation.set(0, facingBack ? Math.PI : 0, 0);
      root.position.set(0, 0, 0);
      root.updateMatrixWorld(true);
      if (DATA.mode === 'lenticular' && !facingBack) inv.makeRotationY(-normYaw);
      else inv.copy(root.matrixWorld).invert();
      holoU.uView.value.set(0.16, -0.09, facingBack ? -0.98 : 0.98).normalize();

      exportRT = new THREE.WebGLRenderTarget(outW, outH, { samples: msaaSamples, type: THREE.HalfFloatType });
      readRT = new THREE.WebGLRenderTarget(outW, outH);
      erPass = new RenderPass(scene, orthoCam);
      erPass.clearColor = new THREE.Color(0x000000);
      erPass.clearAlpha = 0;
      erPass.renderToScreen = false;
      erPass.render(renderer, readRT, exportRT);
      eoPass = new ShaderPass({
        uniforms: { tDiffuse: { value: null } },
        vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
        fragmentShader: 'uniform sampler2D tDiffuse;varying vec2 vUv;vec3 ntm(vec3 c){float x=min(c.r,min(c.g,c.b));c-=x<0.08?x-6.25*x*x:0.04;float pk=max(c.r,max(c.g,c.b));if(pk<0.76)return c;float np=1.0-0.0576/(pk-0.52);c*=np/pk;float g=1.0-1.0/(0.15*(pk-np)+1.0);return mix(c,vec3(np),g);}vec3 l2s(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(0.0)),vec3(1.0/2.4))-0.055,step(vec3(0.0031308),c));}void main(){vec4 tx=texture2D(tDiffuse,vUv);float cov=clamp(tx.a,0.0,1.0);vec3 sl=cov>0.001?min(tx.rgb/cov,vec3(6.0)):vec3(0.0);vec3 sr=l2s(clamp(ntm(max(sl,vec3(0.0))),0.0,1.0));gl_FragColor=vec4(sr,cov);}'
      });
      eoPass.renderToScreen = false;
      eoPass.render(renderer, readRT, exportRT);

      const rawBuf = new Uint8Array(outW * outH * 4);
      renderer.readRenderTargetPixels(readRT, 0, 0, outW, outH, rawBuf);
      const rawCanvas = document.createElement('canvas');
      rawCanvas.width = outW; rawCanvas.height = outH;
      const rCtx = rawCanvas.getContext('2d');
      const imgData = rCtx.createImageData(outW, outH);
      const rowBytes = outW * 4;
      for (let y = 0; y < outH; y++) {
        const srcOff = (outH - 1 - y) * rowBytes;
        imgData.data.set(rawBuf.subarray(srcOff, srcOff + rowBytes), y * rowBytes);
      }
      rCtx.putImageData(imgData, 0, 0);

      const ctx = clipCanvas.getContext('2d');
      const cr = Math.round((cR / cW) * outW) + 1;
      ctx.beginPath();
      ctx.moveTo(cr, 0); ctx.lineTo(outW - cr, 0); ctx.quadraticCurveTo(outW, 0, outW, cr);
      ctx.lineTo(outW, outH - cr); ctx.quadraticCurveTo(outW, outH, outW - cr, outH);
      ctx.lineTo(cr, outH); ctx.quadraticCurveTo(0, outH, 0, outH - cr);
      ctx.lineTo(0, cr); ctx.quadraticCurveTo(0, 0, cr, 0);
      ctx.closePath(); ctx.clip();
      ctx.drawImage(rawCanvas, 0, 0);
      ok = true;
    } catch (err) {
      console.error('[Holofy PNG]', err);
      toast('导出图片失败：' + (err?.message || '请重试'));
    } finally {
      erPass?.dispose?.();
      eoPass?.dispose?.();
      exportRT?.dispose?.();
      readRT?.dispose?.();
      renderer.setRenderTarget(null);
      if (bodyMesh) bodyMesh.visible = prevCoreVis;
      root.rotation.copy(prevRot);
      root.position.copy(prevPos);
      root.updateMatrixWorld(true);
      inv.copy(root.matrixWorld).invert();
      holoU.uView.value.copy(prevView);
      composer.readBuffer = composer.renderTarget2;
      composer.writeBuffer = composer.renderTarget1;
      composer.render();
    }
    if (!ok) return;
    clipCanvas.toBlob((blob) => {
      if (!blob) { toast('图片生成失败，请重试'); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = FILE_SLUG + '.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast('已导出' + (facingBack ? '背面' : '正面') + '透明 PNG（' + outW + '×' + outH + '）');
    }, 'image/png');
  }

  function recordVideo() {
    if (recordAnim) { toast('正在录制展示视频，请稍候...'); return; }
    if (!renderer.domElement.captureStream || typeof MediaRecorder === 'undefined') {
      toast('当前浏览器不支持画布录屏导出');
      return;
    }
    const durationMs = 8000;
    const prevAuto = auto, prevTx = tx, prevTy = ty, prevTpx = tpx, prevTpy = tpy;
    const evenW = Math.max(2, Math.floor(stage.clientWidth * renderDpr) & ~1);
    const evenH = Math.max(2, Math.floor(stage.clientHeight * renderDpr) & ~1);
    renderer.setPixelRatio(1);
    renderer.setSize(evenW, evenH, false);
    composer.setPixelRatio(1);
    composer.setSize(evenW, evenH);
    const stream = renderer.domElement.captureStream(60);
    const stopStream = () => stream.getTracks().forEach((t) => t.stop());
    let stopTimer = null;
    const restore = () => {
      clearTimeout(stopTimer);
      recordAnim = null;
      auto = prevAuto; tx = prevTx; ty = prevTy; ry = wrapNear(ry, ty); tpx = prevTpx; tpy = prevTpy;
      syncAutoBtn();
      bRecord.classList.remove('recording');
      bRecord.disabled = false;
      bRecord.textContent = '录屏';
      stopStream();
      resize();
    };
    const mp4Cands = [
      { mime: 'video/mp4;codecs=avc1.64002A', ext: 'mp4' },
      { mime: 'video/mp4;codecs=avc1.4D402A', ext: 'mp4' },
      { mime: 'video/mp4', ext: 'mp4' }
    ];
    const webmCands = [
      { mime: 'video/webm;codecs=vp9', ext: 'webm' },
      { mime: 'video/webm;codecs=vp8', ext: 'webm' },
      { mime: 'video/webm', ext: 'webm' }
    ];
    const startAttempt = (allowMp4) => {
      const list = allowMp4 ? mp4Cands.concat(webmCands) : webmCands;
      const picked = list.find((c) => MediaRecorder.isTypeSupported(c.mime)) || { mime: '', ext: 'webm' };
      let recorder;
      try {
        const opts = { videoBitsPerSecond: 6500000 };
        if (picked.mime) opts.mimeType = picked.mime;
        recorder = new MediaRecorder(stream, opts);
      } catch {
        if (allowMp4 && picked.ext === 'mp4') { startAttempt(false); return; }
        restore();
        toast('当前浏览器不支持视频编码导出');
        return;
      }
      auto = false; syncAutoBtn();
      ry = 0; ty = 0; rx = 0.04; tx = 0.04; px = 0; py = 0; tpx = 0; tpy = 0;
      recordAnim = { startTime: performance.now(), durationMs, turns: 2 };
      bRecord.classList.add('recording');
      bRecord.disabled = true;
      bRecord.textContent = '录制中...';
      const chunks = [];
      recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
      recorder.onerror = () => {
        clearTimeout(stopTimer);
        if (allowMp4 && picked.ext === 'mp4') { startAttempt(false); return; }
        restore();
        toast('视频录制失败');
      };
      recorder.onstop = () => {
        const outMime = picked.mime || recorder.mimeType || 'video/webm';
        const blob = new Blob(chunks, { type: outMime });
        const ext = outMime.includes('mp4') ? 'mp4' : picked.ext;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = FILE_SLUG + '.' + ext;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        restore();
        toast('已导出展示视频（' + ext.toUpperCase() + '）');
      };
      try {
        recorder.start();
      } catch {
        if (allowMp4 && picked.ext === 'mp4') { startAttempt(false); return; }
        restore();
        toast('视频录制启动失败');
        return;
      }
      clearTimeout(stopTimer);
      stopTimer = setTimeout(() => { if (recorder.state !== 'inactive') recorder.stop(); }, durationMs + 120);
    };
    toast('开始录制 2 圈 360° 展示视频（约 8 秒）');
    startAttempt(true);
  }

  stage.addEventListener('contextmenu', (e) => e.preventDefault());
  stage.onpointerdown = (e) => {
    if (recordAnim || activePid !== null) return;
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
    activePid = e.pointerId;
    lx = e.clientX; ly = e.clientY;
    stage.setPointerCapture(e.pointerId);
  };
  stage.onpointermove = (e) => {
    if (!dragMode || e.pointerId !== activePid) return;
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
  const endDrag = (e) => {
    if (e && activePid !== null && e.pointerId !== undefined && e.pointerId !== activePid) return;
    dragMode = null;
    activePid = null;
    stage.classList.remove('rotating', 'panning');
  };
  stage.onpointerup = endDrag;
  stage.onpointercancel = endDrag;
  stage.onlostpointercapture = endDrag;
  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (recordAnim) return;
    zoom = THREE.MathUtils.clamp(zoom - e.deltaY * 0.0012, 0.5, 2.0);
    updateFov();
  }, { passive: false });

  const resetPose = () => {
    auto = false; syncAutoBtn();
    zoom = 1;
    tx = DATA.mode === 'lenticular' ? 0 : 0.04;
    ty = DATA.mode === 'lenticular' ? 0 : -0.16;
    ry = wrapNear(ry, ty);
    tpx = 0; tpy = 0;
    updateFov();
  };

  window.addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229 || e.ctrlKey || e.metaKey || e.altKey || recordAnim) return;
    const act = document.activeElement;
    const tag = act?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || act?.isContentEditable) return;
    const k = e.key.toLowerCase();
    if (k === ' ' && tag === 'BUTTON') return;
    if (k === 'r') {
      e.preventDefault();
      resetPose();
    } else if (k === ' ') {
      e.preventDefault();
      auto = !auto; syncAutoBtn();
    }
  });

  bTheme.onclick = () => {
    if (recordAnim) return;
    curTheme = curTheme === 'dark' ? 'light' : 'dark';
    document.body.dataset.theme = curTheme;
    const bgHex = curTheme === 'dark' ? 0x000000 : 0xffffff;
    renderer.setClearColor(bgHex, 1);
    outPass.uniforms.uBgColor.value.setHex(bgHex);
    bTheme.textContent = curTheme === 'dark' ? '浅色背景' : '深色背景';
  };

  bAuto.onclick = () => { if (recordAnim) return; auto = !auto; syncAutoBtn(); };
  document.getElementById('b-reset').onclick = () => { if (!recordAnim) resetPose(); };
  bRecord.onclick = () => recordVideo();
  bPng.onclick = () => capturePNG();

  const loop = (now) => {
    const dt = Math.min((now - lt) / 1000, 0.1) || 0; lt = now; el += dt;
    if (recordAnim) {
      const p = Math.max(0, Math.min(1, (now - recordAnim.startTime) / recordAnim.durationMs));
      ry = p * Math.PI * 2 * recordAnim.turns; ty = ry;
      rx = Math.sin(p * Math.PI * 4) * 0.14; tx = rx;
      px = 0; py = 0;
    } else {
      if (auto) {
        if (DATA.mode === 'lenticular') { ty = Math.sin(el * 0.75) * 1.08; tx = Math.sin(el * 0.55) * 0.08; }
        else { ty += dt * 0.65; tx = Math.sin(el * 0.85) * 0.14; }
      }
      const k = 1 - Math.exp(-dt * (dragMode ? 24.0 : 10.5));
      rx += (tx - rx) * k; ry += (ty - ry) * k;
      px += (tpx - px) * k; py += (tpy - py) * k;
    }
    const bob = (reducedMotion || recordAnim) ? 0 : Math.sin(el * 1.4) * 0.04;
    root.rotation.set(rx, ry, 0);
    root.position.set(px, 0.25 + py + bob, 0);
    root.updateMatrixWorld(true);
    inv.copy(root.matrixWorld).invert();
    holoU.uView.value.copy(camera.position).applyMatrix4(inv).normalize();
    composer.readBuffer = composer.renderTarget2;
    composer.writeBuffer = composer.renderTarget1;
    composer.render();
  };

  setProgress(90, '正在编译光影着色器...');
  await nextFrame();
  renderer.compile(scene, camera);
  lt = performance.now();
  loop(lt);
  setProgress(100, '加载完成');
  if (loaderEl) {
    loaderEl.classList.add('done');
    setTimeout(() => loaderEl.remove(), 340);
  }

  renderer.domElement.addEventListener('webglcontextrestored', () => {
    lt = performance.now();
    renderer.setAnimationLoop(loop);
    toast('WebGL 上下文已恢复');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !recordAnim) renderer.setAnimationLoop(null);
    else if (!document.hidden) { lt = performance.now(); renderer.setAnimationLoop(loop); }
  });
  renderer.setAnimationLoop(loop);
  } catch (err) {
    console.error('[Holofy]', err);
    setProgress(100, '3D 引擎初始化失败，请确认浏览器已开启 WebGL2 与硬件加速');
  }
})();
</script>
</body>
</html>`;

  downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), `${slug}.html`);
}
