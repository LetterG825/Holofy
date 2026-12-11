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
  LENT_FRONT_FRAGMENT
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
  orientation = 'vertical',
  aspect = '5:7',
  presetKeys = { holo: 'custom', lent: 'custom' },
  meta,
  canvases,
  layout,
  holoParams,
  lentParams,
  metallicColor,
  thicknessScale = 2.5,
  theme = 'dark',
  customEmblem = null
}) {
  const { default: runtimeCode } = await import('virtual:holofy-standalone-runtime');

  const toPng = (c) => c.toDataURL('image/png');
  const resolvedLayout = layout || { canvasW: 1152, canvasH: 1536, cardW: 5.679, cardH: 7.572, radius: 0.295, aspectRatio: 4 / 3 };

  const payload = {
    schemaVersion: 2,
    mode,
    orientation: orientation || resolvedLayout.orientation || 'vertical',
    aspect: aspect || resolvedLayout.aspect || '5:7',
    presetKeys: presetKeys || { holo: 'custom', lent: 'custom' },
    meta,
    layout: resolvedLayout,
    metallicColor,
    thicknessScale,
    theme: theme === 'light' ? 'light' : 'dark',
    customEmblem: customEmblem || null,
    holoParams,
    lentParams,
    assets:
      mode === 'holographic'
        ? {
            background: toPng(canvases.background),
            subject: toPng(canvases.subject),
            frame: toPng(canvases.frame),
            lineart: toPng(canvases.lineart),
            ...(holoParams?.uHasAtmosphere > 0.5 && canvases.atmosphere ? { atmosphere: toPng(canvases.atmosphere) } : {}),
            ...(holoParams?.uHasFloating > 0.5 && canvases.floating ? { floating: toPng(canvases.floating) } : {}),
            ...(holoParams?.uHasForeground > 0.5 && canvases.foreground ? { foreground: toPng(canvases.foreground) } : {}),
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
    LENT_FRONT_FRAGMENT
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
  .loader-tip{margin-top:-4px;font-size:11px;color:var(--muted);opacity:0.68}
  .hud-top{position:fixed;top:calc(14px + env(safe-area-inset-top, 0px));left:16px;right:16px;display:flex;justify-content:space-between;align-items:center;pointer-events:none;z-index:10;gap:8px}
  .hud-right{display:flex;align-items:center;gap:8px;pointer-events:auto}
  .pill{pointer-events:auto;display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 14px;border-radius:999px;background:var(--surface);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid var(--border);box-shadow:0 8px 24px rgba(0,0,0,0.12);font-size:12px;font-weight:700;max-width:60vw;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  .sub{font-weight:500;opacity:0.65;font-size:11px}
  .zoom-pill{display:inline-flex;align-items:center;gap:2px;height:36px;padding:0 5px;border-radius:999px;background:var(--surface);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid var(--border);box-shadow:0 8px 24px rgba(0,0,0,0.12)}
  .zoom-step{width:26px;height:26px;border:none;border-radius:50%;background:transparent;color:var(--fg);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:background-color 0.14s ease,opacity 0.12s ease}
  .zoom-step:hover{background:var(--hover)}
  .zoom-readout{min-width:44px;display:inline-flex;align-items:center;justify-content:center;text-align:center;font-family:ui-monospace,Consolas,monospace;font-size:11.5px;font-weight:700;line-height:1;color:var(--fg);user-select:none}
  @media (max-width:900px){.zoom-pill{display:none}}
  .btn-ico{flex-shrink:0;display:inline-block}
  .theme-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:36px;padding:0 14px;border-radius:999px;background:var(--surface);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid var(--border);color:var(--fg);font-size:12px;font-weight:600;line-height:1;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,0.12);white-space:nowrap;transition:background-color 0.15s ease,opacity 0.12s ease}
  .theme-btn:hover{background:var(--hover)}
  #b-theme .ico-sun{display:none}
  body[data-theme='dark'] #b-theme .ico-moon{display:none}
  body[data-theme='dark'] #b-theme .ico-sun{display:inline-block}
  .dock{position:fixed;bottom:calc(18px + env(safe-area-inset-bottom, 0px));left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:4px;padding:5px 6px;border-radius:999px;background:var(--surface);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid var(--border);box-shadow:0 10px 28px rgba(0,0,0,0.16);z-index:20;max-width:calc(100vw - 16px);overflow-x:auto;scrollbar-width:none}
  .dock::-webkit-scrollbar{display:none}
  .dock button{display:inline-flex;align-items:center;justify-content:center;gap:5px;border:none;background:transparent;color:inherit;height:32px;padding:0 12px;border-radius:999px;font-size:12px;font-weight:600;line-height:1;cursor:pointer;white-space:nowrap;flex-shrink:0;-webkit-tap-highlight-color:transparent;transition:background-color 0.14s ease,color 0.14s ease,opacity 0.12s ease}
  .dock button:hover:not(:disabled){background:var(--hover)}
  .dock button.active{background:var(--act-bg);color:var(--act-fg)}
  .dock button.recording{background:#dc2626;color:#ffffff}
  .dock button:disabled{opacity:0.5;cursor:not-allowed}
  #b-auto .ico-pause{display:none}
  #b-auto.active .ico-play{display:none}
  #b-auto.active .ico-pause{display:inline-block}
  .dock-sep{width:1px;height:18px;background:var(--border);margin:0 2px;flex-shrink:0}
  .msg{position:fixed;bottom:calc(74px + env(safe-area-inset-bottom, 0px));left:50%;transform:translateX(-50%);padding:8px 14px;border-radius:999px;background:rgba(20,20,20,0.92);color:#fff;font-size:12px;font-weight:600;z-index:30;max-width:88vw;text-align:center;opacity:0;pointer-events:none;transition:opacity 0.2s}
  .msg.show{opacity:1}
</style>
</head>
<body data-theme="${initialTheme}">
<div class="loader" id="loader" role="status" aria-live="polite">
  <div class="loader-title">${safeTitle}</div>
  <div class="loader-bar"><div class="loader-fill" id="loader-fill"></div></div>
  <div class="loader-meta"><span id="loader-text">正在加载 3D 渲染引擎...</span><span id="loader-pct">12%</span></div>
  <div class="loader-tip">首次加载耗时较长，请耐心等待。</div>
</div>
<div class="hud-top">
  <div class="pill"><span>${safeTitle}</span>${safeSub ? `<span class="sub">${safeSub}</span>` : ''}</div>
  <div class="hud-right">
    ${safeEdition ? `<div class="pill"><span class="sub">${safeEdition}</span></div>` : ''}
    <div class="zoom-pill" aria-label="缩放控制">
      <button type="button" class="zoom-step" id="b-zout" title="缩小" aria-label="缩小画布">
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8H12.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
      </button>
      <span class="zoom-readout" id="z-readout">100%</span>
      <button type="button" class="zoom-step" id="b-zin" title="放大" aria-label="放大画布">
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 3.5V12.5M3.5 8H12.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
      </button>
    </div>
    <button type="button" class="theme-btn" id="b-theme" aria-label="切换深浅色主题">
      <svg class="btn-ico ico-moon" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M13.2 9.8A5.6 5.6 0 0 1 6.2 2.8a5.8 5.8 0 1 0 7 7Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>
      <svg class="btn-ico ico-sun" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="3" stroke="currentColor" stroke-width="1.6"/><path d="M8 1.8V3.2M8 12.8V14.2M1.8 8H3.2M12.8 8H14.2M3.6 3.6L4.6 4.6M11.4 11.4L12.4 12.4M12.4 3.6L11.4 4.6M4.6 11.4L3.6 12.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
      <span class="btn-label">${initialTheme === 'dark' ? '浅色背景' : '深色背景'}</span>
    </button>
  </div>
</div>
<div id="stage"></div>
<div class="msg" id="msg" role="status" aria-live="polite"></div>
<div class="dock">
  <button type="button" id="b-auto" class="active" aria-pressed="true">
    <svg class="btn-ico ico-play" width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M5 3.6L12.6 8L5 12.4V3.6Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>
    <svg class="btn-ico ico-pause" width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M5.5 3.8V12.2M10.5 3.8V12.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
    <span class="btn-label">暂停旋转</span>
  </button>
  <button type="button" id="b-reset">
    <svg class="btn-ico" width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.2 8A4.8 4.8 0 1 1 4.6 11.4M3.2 11.8V8.2H6.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <span class="btn-label">重置视角</span>
  </button>
  <span class="dock-sep" aria-hidden="true"></span>
  <button type="button" id="b-record">
    <svg class="btn-ico" width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="2" y="4.2" width="8.5" height="7.6" rx="1.6" stroke="currentColor" stroke-width="1.6"/><path d="M10.5 6.8L14 4.8V11.2L10.5 9.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <span class="btn-label">录屏</span>
  </button>
  <button type="button" id="b-png">
    <svg class="btn-ico" width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 2.8V10.2M5 7.4L8 10.4L11 7.4M3 12.6H13" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <span class="btn-label">导出图片</span>
  </button>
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
  const rPass = new RenderPass(scene, camera);
  rPass.clearColor = new THREE.Color().setHex(0x000000, THREE.NoColorSpace);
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
    uniforms: {
      tDiffuse: { value: null },
      uBgColor: { value: new THREE.Color().setHex(curTheme === 'dark' ? 0x000000 : 0xffffff, THREE.NoColorSpace) }
    },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'uniform sampler2D tDiffuse;uniform vec3 uBgColor;varying vec2 vUv;vec3 ntm(vec3 c){float x=min(c.r,min(c.g,c.b));c-=x<0.08?x-6.25*x*x:0.04;float pk=max(c.r,max(c.g,c.b));if(pk<0.76)return c;float np=1.0-0.0576/(pk-0.52);c*=np/pk;float g=1.0-1.0/(0.15*(pk-np)+1.0);return mix(c,vec3(np),g);}vec3 l2s(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(0.0)),vec3(1.0/2.4))-0.055,step(vec3(0.0031308),c));}void main(){vec4 tx=texture2D(tDiffuse,vUv);float cov=clamp(tx.a,0.0,1.0);bool isC=cov>0.001;vec3 sl=isC?min(tx.rgb/cov,vec3(6.0)):tx.rgb;vec3 sr=l2s(clamp(ntm(max(sl,vec3(0.0))),0.0,1.0));vec3 oc=isC?mix(uBgColor,sr,cov):clamp(uBgColor+sr,0.0,1.0);gl_FragColor=vec4(oc,1.0);}'
  });
  if (msaaSamples < 2) {
    composer.addPass(outPass);
    composer.addPass(new SMAAPass());
  } else {
    outPass.needsSwap = false;
    composer.addPass(outPass);
  }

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
  const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 8);
  const extraTexCount = DATA.mode === 'holographic'
    ? (DATA.assets.atmosphere ? 1 : 0) + (DATA.assets.floating ? 1 : 0) + (DATA.assets.foreground ? 1 : 0)
    : 0;
  const totalTex = (DATA.mode === 'holographic' ? 6 : 7) + extraTexCount;
  let loadedTex = 0;
  function loadTex(url, premultiply = false) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        const t = new THREE.Texture(img);
        t.colorSpace = THREE.NoColorSpace;
        t.premultiplyAlpha = premultiply;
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
  const extractHex = (val, fb) => {
    const m = String(val || '').match(/#[0-9a-fA-F]{6}/);
    return m ? m[0] : fb;
  };
  const rawCol = (val, fb = '#0c1220') => new THREE.Color().setStyle(extractHex(val, fb), THREE.NoColorSpace);
  const accentCol = rawCol(DATA.meta.accentColor, '#f5b971');
  const backAccentCol = rawCol(DATA.meta.backAccentColor, '#F5B971');
  const backFrameStyle = DATA.meta.backFrameStyle || 'classic';
  const backScope = DATA.meta.backPatternScope || (['none', 'cyber'].includes(backFrameStyle) ? 'full' : 'frame');
  const backOuterBorder = backScope === 'full' ? 0.0 : (['minimal', 'cyber', 'none'].includes(backFrameStyle) ? 0.5 : 1.0);
  const backCol = rawCol(DATA.meta.backColor, '#0c1220');
  const edgeCol1 = rawCol(DATA.holoParams?.uEdgeColor1 || DATA.metallicColor, '#c9a65d');
  const edgeCol2 = rawCol(DATA.holoParams?.uEdgeColor2, '#8c5b18');

  function buildBackBgTex(val) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 1;
    const ctx = c.getContext('2d');
    let dirX = 0, dirY = -1;
    const str = String(val || '#0c1220').trim();
    if (str.toLowerCase().startsWith('linear-gradient(')) {
      const inner = str.slice(str.indexOf('(') + 1, str.lastIndexOf(')'));
      const parts = inner.split(',').map((s) => s.trim()).filter(Boolean);
      let angle = 135, startIdx = 0;
      const dm = parts[0]?.match(/^(-?\d+(?:\.\d+)?)deg$/i);
      if (dm) { angle = Number(dm[1]); startIdx = 1; }
      const stops = [];
      for (let i = startIdx; i < parts.length; i++) {
        const tk = parts[i].split(/\s+/).filter(Boolean);
        if (/^#[0-9a-fA-F]{6}$/.test(tk[0])) {
          const p = tk[1] && tk[1].endsWith('%') ? Math.max(0, Math.min(1, parseFloat(tk[1]) / 100)) : (i - startIdx) / Math.max(1, parts.length - 1 - startIdx);
          stops.push({ pos: p, color: tk[0] });
        }
      }
      if (stops.length >= 2) {
        const g = ctx.createLinearGradient(0, 0, 256, 0);
        stops.forEach((s) => g.addColorStop(s.pos, s.color));
        ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 1);
        const rad = (angle * Math.PI) / 180;
        dirX = Math.sin(rad); dirY = Math.cos(rad);
      } else {
        ctx.fillStyle = extractHex(str, '#0c1220'); ctx.fillRect(0, 0, 256, 1);
      }
    } else {
      ctx.fillStyle = extractHex(str, '#0c1220'); ctx.fillRect(0, 0, 256, 1);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
    return { tex: t, dir: new THREE.Vector2(dirX, dirY) };
  }
  const backBgInfo = buildBackBgTex(DATA.meta.backColor);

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

  const [tFrame, tText, tBack] = await Promise.all([loadTex(DATA.assets.frame, true), loadTex(DATA.assets.text, true), loadTex(DATA.assets.back, true)]);
  const hp = DATA.holoParams || {};
  const lp = DATA.lentParams || {};
  const makeBlankTex = () => {
    const c = document.createElement('canvas'); c.width = 2; c.height = 2;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
    return t;
  };
  const blankTex = makeBlankTex();
  const holoU = {
    uPatternAlpha: { value: hp.uPatternAlpha ?? hp.uFoil ?? 0.68 },
    uPaletteAlpha: { value: hp.uPaletteAlpha ?? 0.85 },
    uScale: { value: hp.uScale ?? 1.0 },
    uDepth: { value: hp.uDepth ?? 0.42 },
    uBgDepth: { value: hp.uBgDepth ?? -0.26 },
    uHasAtmosphere: { value: DATA.assets.atmosphere ? 1.0 : 0.0 },
    uHasFloating: { value: DATA.assets.floating ? 1.0 : 0.0 },
    uHasForeground: { value: DATA.assets.foreground ? 1.0 : 0.0 },
    uAtmoDepth: { value: hp.uAtmoDepth ?? -0.14 },
    uFloatDepth: { value: hp.uFloatDepth ?? 0.10 },
    uForeDepth: { value: hp.uForeDepth ?? 0.68 },
    uLineGlow: { value: hp.uLineGlow ?? 0.0 },
    uTexAlpha: { value: hp.uTexAlpha ?? hp.uGloss ?? 0.60 },
    uGlare: { value: hp.uGlare ?? 0.42 },
    uGlareStyle: { value: hp.uGlareStyle ?? 1.0 },
    uEdgeSweep: { value: hp.uEdgeSweep ?? 0.50 },
    uBreakout: { value: hp.uBreakout ?? 1.0 },
    uTextureMode: { value: hp.uTextureMode ?? 0.0 },
    uHoloPattern: { value: hp.uHoloPattern ?? 0.0 },
    uDualLayer: { value: hp.uDualLayer ?? 0.0 },
    uPaletteMode: { value: hp.uPaletteMode ?? 0.0 },
    uTextScrim: { value: hp.uTextScrim ?? 1.0 },
    uBrightness: { value: hp.uBrightness ?? 1.0 },
    uBgBrightness: { value: hp.uBgBrightness ?? 1.0 },
    uContrast: { value: hp.uContrast ?? 1.0 },
    uSaturation: { value: hp.uSaturation ?? 1.0 },
    uMaxShift: { value: new THREE.Vector2(...(hp.uMaxShift || [0.055, 0.055])) },
    uAccent: { value: accentCol },
    uBackAccent: { value: backAccentCol },
    uBackOuterBorder: { value: backOuterBorder },
    uBackColor: { value: backCol },
    uBackBgDir: { value: backBgInfo.dir },
    tBackBg: { value: backBgInfo.tex },
    uBackPattern: { value: hp.uBackPattern ?? DATA.meta?.backPattern ?? 0 },
    uEdgeMode: { value: hp.uEdgeMode ?? DATA.meta?.edgeMode ?? 0 },
    uEdgeColor1: { value: edgeCol1 },
    uEdgeColor2: { value: edgeCol2 },
    uAspect: { value: cAsp },
    uView: { value: new THREE.Vector3(0, 0, 1) },
    tPalette: { value: tPalette },
    tSubject: { value: null },
    tBackground: { value: null },
    tAtmosphere: { value: blankTex },
    tFloating: { value: blankTex },
    tForeground: { value: blankTex },
    tFrame: { value: tFrame },
    tLine: { value: null },
    tText: { value: tText },
    tBack: { value: tBack }
  };
  const bodyMesh = new THREE.Mesh(bodyG, new THREE.ShaderMaterial({ uniforms: holoU, vertexShader: SHADERS.HOLO_VERTEX, fragmentShader: SHADERS.HOLO_EDGE_FRAGMENT }));
  root.add(bodyMesh);

  if (DATA.mode === 'holographic') {
    const [tBg, tSub, tLine, tAtmo, tFloat, tFore] = await Promise.all([
      loadTex(DATA.assets.background),
      loadTex(DATA.assets.subject),
      loadTex(DATA.assets.lineart),
      DATA.assets.atmosphere ? loadTex(DATA.assets.atmosphere) : Promise.resolve(blankTex),
      DATA.assets.floating ? loadTex(DATA.assets.floating) : Promise.resolve(blankTex),
      DATA.assets.foreground ? loadTex(DATA.assets.foreground) : Promise.resolve(blankTex)
    ]);
    holoU.tBackground.value = tBg;
    holoU.tSubject.value = tSub;
    holoU.tLine.value = tLine;
    holoU.tAtmosphere.value = tAtmo;
    holoU.tFloating.value = tFloat;
    holoU.tForeground.value = tFore;
    const fMesh = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: holoU, vertexShader: SHADERS.HOLO_VERTEX, fragmentShader: SHADERS.HOLO_FRONT_FRAGMENT, side: THREE.FrontSide }));
    fMesh.position.z = fz;
    root.add(fMesh);
  } else {
    const [tA, tB, tLA, tLB] = await Promise.all([loadTex(DATA.assets.imageA), loadTex(DATA.assets.imageB), loadTex(DATA.assets.lineA), loadTex(DATA.assets.lineB)]);
    const lentU = {
      ...holoU,
      uRootInverse: { value: inv },
      tA: { value: tA },
      tB: { value: tB },
      tLineA: { value: tLA },
      tLineB: { value: tLB },
      uFlip: { value: lp.uFlip ?? 24 },
      uSoft: { value: lp.uSoft ?? 0.24 },
      uSweep: { value: 12 },
      uPitch: { value: lp.uPitch ?? 72 },
      uStripe: { value: 0.08 },
      uRefract: { value: 0.16 },
      uDepth: { value: 0.12 },
      uGlow: { value: lp.uGlow ?? 0 }
    };
    const fMesh = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: lentU, vertexShader: SHADERS.LENT_VERTEX, fragmentShader: SHADERS.LENT_FRONT_FRAGMENT, side: THREE.FrontSide }));
    fMesh.position.z = fz;
    root.add(fMesh);
  }

  const bMesh = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: holoU, vertexShader: SHADERS.HOLO_VERTEX, fragmentShader: SHADERS.HOLO_BACK_FRAGMENT, side: THREE.FrontSide }));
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
  const zReadout = document.getElementById('z-readout');
  const setLabel = (el, txt) => {
    const sp = el && el.querySelector('.btn-label');
    if (sp) sp.textContent = txt;
  };
  function syncAutoBtn() {
    bAuto.classList.toggle('active', auto);
    bAuto.setAttribute('aria-pressed', String(auto));
    setLabel(bAuto, auto ? '暂停旋转' : '自动旋转');
  }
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
  function setZoom(z) {
    zoom = THREE.MathUtils.clamp(z, 0.5, 2.0);
    if (zReadout) zReadout.textContent = Math.round(zoom * 100) + '%';
    updateFov();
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
      erPass.clearColor = new THREE.Color().setHex(0x000000, THREE.NoColorSpace);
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
      setLabel(bRecord, '录屏');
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
      setLabel(bRecord, '录制中...');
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
    const isPanTrigger = e.button === 2 || e.button === 1 || (e.button === 0 && (e.shiftKey || e.altKey));
    if (isPanTrigger) {
      dragMode = 'pan';
      stage.classList.add('panning');
    } else if (e.button === 0) {
      dragMode = 'rotate';
      auto = false;
      syncAutoBtn();
      stage.classList.add('rotating');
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
    const rawDelta = e.deltaMode === 1 ? e.deltaY * 24 : e.deltaY;
    const zoomStep = e.ctrlKey ? 0.0085 : 0.0012;
    setZoom(zoom - rawDelta * zoomStep);
  }, { passive: false });
  let gestureBaseZoom = null;
  stage.addEventListener('gesturestart', (e) => {
    e.preventDefault();
    if (recordAnim) return;
    gestureBaseZoom = zoom;
  }, { passive: false });
  stage.addEventListener('gesturechange', (e) => {
    e.preventDefault();
    if (recordAnim || gestureBaseZoom === null) return;
    setZoom(gestureBaseZoom * (e.scale || 1));
  }, { passive: false });
  stage.addEventListener('gestureend', (e) => {
    e.preventDefault();
    gestureBaseZoom = null;
  }, { passive: false });

  const resetPose = () => {
    auto = false; syncAutoBtn();
    tx = DATA.mode === 'lenticular' ? 0 : 0.04;
    ty = DATA.mode === 'lenticular' ? 0 : -0.16;
    ry = wrapNear(ry, ty);
    tpx = 0; tpy = 0;
    setZoom(1);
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
    } else if (k === '=' || k === '+') {
      e.preventDefault();
      setZoom(zoom + 0.15);
    } else if (k === '-') {
      e.preventDefault();
      setZoom(zoom - 0.15);
    }
  });

  bTheme.onclick = () => {
    if (recordAnim) return;
    curTheme = curTheme === 'dark' ? 'light' : 'dark';
    document.body.dataset.theme = curTheme;
    const bgHex = curTheme === 'dark' ? 0x000000 : 0xffffff;
    renderer.setClearColor(bgHex, 1);
    outPass.uniforms.uBgColor.value.setHex(bgHex, THREE.NoColorSpace);
    setLabel(bTheme, curTheme === 'dark' ? '浅色背景' : '深色背景');
  };

  bAuto.onclick = () => { if (recordAnim) return; auto = !auto; syncAutoBtn(); };
  document.getElementById('b-reset').onclick = () => { if (!recordAnim) resetPose(); };
  document.getElementById('b-zin').onclick = () => { if (!recordAnim) setZoom(zoom + 0.15); };
  document.getElementById('b-zout').onclick = () => { if (!recordAnim) setZoom(zoom - 0.15); };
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
  if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
  else renderer.compile(scene, camera);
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
