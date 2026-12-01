import * as THREE from 'three';
import { createRoundedRectShape, createCardFaceGeometry } from '../engine/geometry.js';
import { renderTypographyCanvas } from '../canvas/frame-text.js';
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

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function canvasToSrgbTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = true;
  tex.needsUpdate = true;
  return tex;
}

function bakeBgWithSoftBottomFade(bgCanvas, includeFade, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.drawImage(bgCanvas, 0, 0, w, h);
  if (includeFade) {
    const fadeH = Math.round(h * 0.24);
    const grad = ctx.createLinearGradient(0, h - fadeH, 0, h);
    grad.addColorStop(0, 'rgba(6, 8, 14, 0)');
    grad.addColorStop(0.55, 'rgba(6, 8, 14, 0.48)');
    grad.addColorStop(1, 'rgba(6, 8, 14, 0.78)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, h - fadeH, w, fadeH);
  }
  return c;
}

function buildPhysicalCardScene({
  mode,
  meta,
  canvases,
  layout,
  metallicColor,
  finishStyle,
  thicknessScale = 1.0,
  backColorHex = '#0C1220',
  breakout = true,
  depth = 0.42,
  scale = 1.0,
  forUSDZ = false
}) {
  const exportScene = new THREE.Scene();
  const group = new THREE.Group();
  group.name = 'HoloCollectibleCard';
  group.scale.setScalar(scale);

  const width = layout?.cardW || 5.679;
  const height = layout?.cardH || 7.572;
  const radius = layout?.radius || 0.295;
  const cw = layout?.canvasW || 1152;
  const ch = layout?.canvasH || 1536;
  const bodyDepth = Math.max(forUSDZ ? 0.08 : 0.045, 0.022 * thicknessScale);
  const frontZ = bodyDepth / 2 + 0.008;
  // Pronounced physical 3D layered parallax separation so Apple Quick Look & 3D Viewers show real depth
  const depthLift = THREE.MathUtils.clamp((Number(depth) || 0.42) * 0.44, 0.12, 0.38);

  const coreShape = createRoundedRectShape(width, height, radius);
  const coreGeom = new THREE.ExtrudeGeometry(coreShape, {
    depth: bodyDepth,
    bevelEnabled: false,
    curveSegments: 36
  });
  coreGeom.translate(0, 0, -bodyDepth / 2);
  coreGeom.computeVertexNormals();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(metallicColor || '#c9a65d'),
    metalness: finishStyle === 'obsidian' ? 0.62 : 0.92,
    roughness: finishStyle === 'obsidian' ? 0.34 : 0.18,
    clearcoat: 0.75,
    clearcoatRoughness: 0.14
  });
  const coreMesh = new THREE.Mesh(coreGeom, bodyMat);
  coreMesh.name = 'CardBody';
  group.add(coreMesh);

  const bgGeom = createCardFaceGeometry(width, height, radius, 36);
  const subGeom = createCardFaceGeometry(width, height, radius, 36);
  const frameGeom = createCardFaceGeometry(width, height, radius, 36);
  const topGeom = createCardFaceGeometry(width, height, radius, 36);
  const backGeom = createCardFaceGeometry(width, height, radius, 36);
  const disposables = [coreGeom, bodyMat, bgGeom, subGeom, frameGeom, topGeom, backGeom];

  const pureTextCanvas = renderTypographyCanvas(meta, { canvasW: cw, canvasH: ch });
  const needsFade = meta.frameStyle !== 'none' && meta.frameStyle !== 'nameplate' && Boolean(meta.title || meta.subtitle);

  const makeOverlayMat = (tex, { metal = 0.28, rough = 0.20, clearcoat = 0.85, iridescence = 0.0 } = {}) => {
    const mat = forUSDZ
      ? new THREE.MeshPhysicalMaterial({
          map: tex,
          transparent: false,
          alphaTest: 0.28,
          metalness: metal,
          roughness: rough,
          clearcoat,
          clearcoatRoughness: 0.12
        })
      : new THREE.MeshPhysicalMaterial({
          map: tex,
          transparent: true,
          depthWrite: false,
          metalness: metal,
          roughness: rough,
          clearcoat,
          clearcoatRoughness: 0.12,
          iridescence,
          iridescenceIOR: 1.35
        });
    disposables.push(mat);
    return mat;
  };

  if (mode === 'holographic') {
    const bakedBg = bakeBgWithSoftBottomFade(canvases.background, needsFade, cw, ch);
    const bgTex = canvasToSrgbTexture(bakedBg);
    const subTex = canvasToSrgbTexture(canvases.subject);
    disposables.push(bgTex, subTex);

    const bgMat = new THREE.MeshPhysicalMaterial({
      map: bgTex,
      metalness: 0.32,
      roughness: 0.24,
      clearcoat: 0.9,
      clearcoatRoughness: 0.10,
      iridescence: forUSDZ ? 0 : 0.72,
      iridescenceIOR: 1.38
    });
    disposables.push(bgMat);
    const bgMesh = new THREE.Mesh(bgGeom, bgMat);
    bgMesh.position.z = frontZ;
    bgMesh.name = 'Layer_Background';
    group.add(bgMesh);

    if (breakout && canvases.frame) {
      // Breakout 3D depth: Background < Frame < Floating Subject < Floating Typography
      const frameTex = canvasToSrgbTexture(canvases.frame);
      const textTex = canvasToSrgbTexture(pureTextCanvas);
      disposables.push(frameTex, textTex);

      const frameMesh = new THREE.Mesh(
        frameGeom,
        makeOverlayMat(frameTex, { metal: 0.72, rough: 0.18, clearcoat: 0.9, iridescence: 0.55 })
      );
      frameMesh.position.z = frontZ + depthLift * 0.38;
      frameMesh.name = 'Layer_Frame';
      group.add(frameMesh);

      const subMesh = new THREE.Mesh(
        subGeom,
        makeOverlayMat(subTex, { metal: 0.16, rough: 0.24, clearcoat: 0.65, iridescence: 0.18 })
      );
      subMesh.position.z = frontZ + depthLift;
      subMesh.name = 'Layer_Subject';
      group.add(subMesh);

      const topMesh = new THREE.Mesh(
        topGeom,
        makeOverlayMat(textTex, { metal: 0.65, rough: 0.18, clearcoat: 0.9, iridescence: 0.45 })
      );
      topMesh.position.z = frontZ + depthLift * 1.32;
      topMesh.name = 'Layer_Typography';
      group.add(topMesh);
    } else {
      const overlayCanvas = document.createElement('canvas');
      overlayCanvas.width = cw;
      overlayCanvas.height = ch;
      const octx = overlayCanvas.getContext('2d');
      octx.clearRect(0, 0, cw, ch);
      if (canvases.frame) octx.drawImage(canvases.frame, 0, 0, cw, ch);
      octx.drawImage(pureTextCanvas, 0, 0, cw, ch);

      const topTex = canvasToSrgbTexture(overlayCanvas);
      disposables.push(topTex);

      const subMesh = new THREE.Mesh(
        subGeom,
        makeOverlayMat(subTex, { metal: 0.16, rough: 0.24, clearcoat: 0.65, iridescence: 0.18 })
      );
      subMesh.position.z = frontZ + depthLift * 0.72;
      subMesh.name = 'Layer_Subject';
      group.add(subMesh);

      const topMesh = new THREE.Mesh(
        topGeom,
        makeOverlayMat(topTex, { metal: 0.68, rough: 0.18, clearcoat: 0.9, iridescence: 0.50 })
      );
      topMesh.position.z = frontZ + depthLift * 1.18;
      topMesh.name = 'Layer_Typography';
      group.add(topMesh);
    }
  } else {
    const overlayCanvas = document.createElement('canvas');
    overlayCanvas.width = cw;
    overlayCanvas.height = ch;
    const octx = overlayCanvas.getContext('2d');
    octx.clearRect(0, 0, cw, ch);
    if (canvases.frame) octx.drawImage(canvases.frame, 0, 0, cw, ch);
    octx.drawImage(pureTextCanvas, 0, 0, cw, ch);

    const bakedA = bakeBgWithSoftBottomFade(canvases.imageA, needsFade, cw, ch);
    const aTex = canvasToSrgbTexture(bakedA);
    const topTex = canvasToSrgbTexture(overlayCanvas);
    disposables.push(aTex, topTex);

    const frontMat = new THREE.MeshPhysicalMaterial({
      map: aTex,
      metalness: 0.26,
      roughness: 0.20,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
      iridescence: forUSDZ ? 0 : 0.60,
      iridescenceIOR: 1.35
    });
    disposables.push(frontMat);
    const frontMesh = new THREE.Mesh(bgGeom, frontMat);
    frontMesh.position.z = frontZ;
    frontMesh.name = 'Layer_Front';
    group.add(frontMesh);

    const topMesh = new THREE.Mesh(
      topGeom,
      makeOverlayMat(topTex, { metal: 0.62, rough: 0.20, clearcoat: 0.9, iridescence: 0.40 })
    );
    topMesh.position.z = frontZ + 0.12;
    topMesh.name = 'Layer_Typography';
    group.add(topMesh);
  }

  const backComposite = document.createElement('canvas');
  backComposite.width = cw;
  backComposite.height = ch;
  const bctx = backComposite.getContext('2d');
  bctx.fillStyle = backColorHex || '#0C1220';
  bctx.fillRect(0, 0, cw, ch);
  bctx.drawImage(canvases.back, 0, 0, cw, ch);

  const backTex = canvasToSrgbTexture(backComposite);
  const backMat = new THREE.MeshPhysicalMaterial({
    map: backTex,
    metalness: 0.34,
    roughness: 0.28,
    clearcoat: 0.72,
    clearcoatRoughness: 0.16
  });
  disposables.push(backTex, backMat);

  const backMesh = new THREE.Mesh(backGeom, backMat);
  backMesh.position.z = -frontZ;
  backMesh.rotation.y = Math.PI;
  backMesh.name = 'CardBack';
  group.add(backMesh);

  exportScene.add(group);
  // CRITICAL: update all world matrices before USDZExporter / GLTFExporter reads matrixWorld!
  exportScene.updateMatrixWorld(true);

  return { exportScene, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/**
 * Export standard binary `.glb` 3D model (Windows Paint 3D / 3D Viewer, Blender, Web, Android).
 */
export async function exportCardGLB({ mode, meta, canvases, layout, metallicColor, finishStyle, thicknessScale, backColorHex, breakout = true, depth = 0.42 }) {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const { exportScene, dispose } = buildPhysicalCardScene({
    mode,
    meta,
    canvases,
    layout,
    metallicColor,
    finishStyle,
    thicknessScale,
    backColorHex,
    breakout,
    depth,
    scale: 1.0,
    forUSDZ: false
  });

  try {
    const exporter = new GLTFExporter();
    const glbBuffer = await new Promise((resolve, reject) => {
      exporter.parse(
        exportScene,
        (result) => resolve(result),
        (err) => reject(err),
        { binary: true }
      );
    });
    const slug = sanitizeFilename(meta.title);
    downloadBlob(new Blob([glbBuffer], { type: 'model/gltf-binary' }), `${slug}.glb`);
  } finally {
    dispose();
  }
}

export async function exportCardUSDZ({ mode, meta, canvases, layout, metallicColor, finishStyle, thicknessScale, backColorHex, breakout = true, depth = 0.42 }) {
  const { USDZExporter } = await import('three/addons/exporters/USDZExporter.js');
  const { exportScene, dispose } = buildPhysicalCardScene({
    mode,
    meta,
    canvases,
    layout,
    metallicColor,
    finishStyle,
    thicknessScale,
    backColorHex,
    breakout,
    depth,
    scale: 0.015,
    forUSDZ: true
  });

  try {
    const exporter = new USDZExporter();
    const usdzArray = await exporter.parseAsync(exportScene, {
      quickLookCompatible: true,
      maxTextureSize: 1024
    });
    const slug = sanitizeFilename(meta.title);
    downloadBlob(new Blob([usdzArray], { type: 'model/vnd.usdz+zip' }), `${slug}.usdz`);
  } finally {
    dispose();
  }
}

export function exportStandaloneHTML({ mode, meta, canvases, layout, holoParams, lentParams, metallicColor, finishStyle, thicknessScale = 1.0, theme }) {
  const toJpg = (c, q = 0.88) => c.toDataURL('image/jpeg', q);
  const toPng = (c) => c.toDataURL('image/png');

  const payload = {
    mode,
    meta,
    layout: layout || { cardW: 5.679, cardH: 7.572, radius: 0.295, aspectRatio: 4 / 3 },
    metallicColor,
    finishStyle,
    thicknessScale,
    theme,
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

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no,viewport-fit=cover" />
<title>${safeTitle}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{width:100%;height:100%;height:100dvh;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;background:${theme === 'dark' ? '#0b0e16' : '#f4f5f8'};color:${theme === 'dark' ? '#f2f5fb' : '#111622'}}
  #stage{width:100%;height:100%;height:100dvh;cursor:grab;touch-action:none}
  #stage:active{cursor:grabbing}
  .hud-top{position:fixed;top:calc(14px + env(safe-area-inset-top, 0px));left:16px;right:16px;display:flex;justify-content:space-between;align-items:center;pointer-events:none;z-index:10;gap:8px}
  .pill{pointer-events:auto;display:inline-flex;align-items:center;gap:8px;padding:7px 13px;border-radius:999px;background:rgba(${theme === 'dark' ? '18,22,34,0.82' : '255,255,255,0.88'});backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(${theme === 'dark' ? '255,255,255,0.12' : '15,23,42,0.10'});box-shadow:0 8px 24px rgba(0,0,0,0.12);font-size:12px;font-weight:700;max-width:65%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  .sub{font-weight:500;opacity:0.65;font-size:11px}
  .dock{position:fixed;bottom:calc(18px + env(safe-area-inset-bottom, 0px));left:50%;transform:translateX(-50%);display:flex;gap:5px;padding:5px;border-radius:999px;background:rgba(${theme === 'dark' ? '18,22,34,0.86' : '255,255,255,0.92'});backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid rgba(${theme === 'dark' ? '255,255,255,0.12' : '15,23,42,0.10'});box-shadow:0 10px 28px rgba(0,0,0,0.16);z-index:20;max-width:calc(100vw - 20px)}
  button{border:none;background:transparent;color:inherit;padding:7px 13px;border-radius:999px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;-webkit-tap-highlight-color:transparent}
  button:hover{background:rgba(128,128,128,0.14)}
  button.active{background:${theme === 'dark' ? '#f5d487' : '#181c28'};color:${theme === 'dark' ? '#111520' : '#ffffff'}}
  .msg{position:fixed;bottom:calc(74px + env(safe-area-inset-bottom, 0px));left:50%;transform:translateX(-50%);padding:8px 14px;border-radius:999px;background:rgba(17,22,34,0.92);color:#fff;font-size:12px;font-weight:600;z-index:30;max-width:88vw;text-align:center;opacity:0;pointer-events:none;transition:opacity 0.2s}
  .msg.show{opacity:1}
</style>
<script type="importmap">
{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.175.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.175.0/examples/jsm/"}}
</script>
</head>
<body>
<div class="hud-top">
  <div class="pill"><span>${safeTitle}</span><span class="sub">${safeSub}</span></div>
  <div class="pill"><span class="sub">${safeEdition}</span></div>
</div>
<div id="stage"></div>
<div class="msg" id="msg"></div>
<div class="dock">
  <button id="b-auto" class="active">暂停旋转</button>
  <button id="b-gyro">陀螺仪</button>
  <button id="b-reset">重置视角</button>
</div>
<script>
window.__holofyBooted = false;
setTimeout(function() {
  if (!window.__holofyBooted) {
    var m = document.getElementById('msg');
    if (m) {
      m.textContent = '3D 渲染引擎加载超时，请确认网络连接正常后刷新重试';
      m.classList.add('show');
    }
  }
}, 8000);
</script>
<script type="module">
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

window.__holofyBooted = true;
const DATA = ${safeInlineJSON(payload)};
const SHADERS = ${safeInlineJSON(shadersBundle)};

const msgEl = document.getElementById('msg');
let msgT = null;
function toast(t){ msgEl.textContent=t; msgEl.classList.add('show'); clearTimeout(msgT); msgT=setTimeout(()=>msgEl.classList.remove('show'),3000); }

const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setClearColor(DATA.theme === 'dark' ? 0x0b0e16 : 0xf4f5f8, 1);
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
const roomEnv = new RoomEnvironment();
scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
roomEnv.dispose();
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
camera.position.set(0, 0, 21.5);

const msaaSamples = Math.min(4, renderer.capabilities.maxSamples || 0);
const rt = new THREE.WebGLRenderTarget(800, 1000, { samples: msaaSamples, type: THREE.HalfFloatType });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(800, 1000), 0.16, 0.30, 1.28));
composer.addPass(new OutputPass());

function roundedShape(w, h, r) {
  const hw = w/2, hh = h/2, s = new THREE.Shape();
  s.moveTo(-hw+r, -hh); s.lineTo(hw-r, -hh); s.quadraticCurveTo(hw, -hh, hw, -hh+r);
  s.lineTo(hw, hh-r); s.quadraticCurveTo(hw, hh, hw-r, hh);
  s.lineTo(-hw+r, hh); s.quadraticCurveTo(-hw, hh, -hw, hh-r);
  s.lineTo(-hw, -hh+r); s.quadraticCurveTo(-hw, -hh, -hw+r, -hh);
  return s;
}
function faceGeom(w, h, r) {
  const g = new THREE.ShapeGeometry(roundedShape(w, h, r), 48);
  const p = g.attributes.position, uv = new Float32Array(p.count*2);
  for (let i=0;i<p.count;i++){uv[i*2]=(p.getX(i)+w/2)/w; uv[i*2+1]=(p.getY(i)+h/2)/h;}
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
function loadTex(url) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => { const t = new THREE.Texture(img); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.needsUpdate = true; res(t); };
    img.onerror = rej; img.src = url;
  });
}

const root = new THREE.Group();
scene.add(root);
const inv = new THREE.Matrix4();

const cW = DATA.layout?.cardW || 5.679, cH = DATA.layout?.cardH || 7.572, cR = DATA.layout?.radius || 0.295, cAsp = DATA.layout?.aspectRatio || (cH / cW);
const bodyDepth = 0.016 * (DATA.thicknessScale || 1.0);
const bodyG = new THREE.ExtrudeGeometry(roundedShape(cW, cH, cR), { depth: bodyDepth, bevelEnabled: false, curveSegments: 48 });
bodyG.translate(0, 0, -bodyDepth / 2);
const cp = bodyG.attributes.position, cuv = bodyG.attributes.uv;
for (let i=0;i<cp.count;i++){cuv.setXY(i,(cp.getX(i)+cW/2)/cW,(cp.getY(i)+cH/2)/cH);}
cuv.needsUpdate = true; bodyG.computeVertexNormals();

const fg = faceGeom(cW, cH, cR);
const fz = bodyDepth / 2 + 0.002;
const accentCol = new THREE.Color(DATA.meta.accentColor || '#f5d487');
const backCol = new THREE.Color(DATA.meta.backColor || '#0c1220');
const edgeCol1 = new THREE.Color(DATA.holoParams?.uEdgeColor1 || DATA.metallicColor || '#c9a65d');
const edgeCol2 = new THREE.Color(DATA.holoParams?.uEdgeColor2 || '#8c5b18');

function buildPaletteTex(stops) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 1;
  const ctx = c.getContext('2d');
  const sorted = (Array.isArray(stops) && stops.length >= 2 ? stops : [{pos:0,color:'#FF6B8B'},{pos:0.5,color:'#FFD966'},{pos:1,color:'#5EEAD4'}]).slice().sort((a,b)=>a.pos-b.pos);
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
    uTime:{value:0}, uFoil:{value:DATA.holoParams.uFoil}, uScale:{value:DATA.holoParams.uScale},
    uDepth:{value:DATA.holoParams.uDepth}, uBgDepth:{value:DATA.holoParams.uBgDepth},
    uSparkle:{value:DATA.holoParams.uSparkle}, uLineGlow:{value:DATA.holoParams.uLineGlow},
    uGloss:{value:DATA.holoParams.uGloss}, uGlare:{value:DATA.holoParams.uGlare ?? 0.45},
    uGlareStyle:{value:DATA.holoParams.uGlareStyle ?? 1},
    uEdgeSweep:{value:DATA.holoParams.uEdgeSweep ?? 0.50}, uBreakout:{value:DATA.holoParams.uBreakout ?? 1.0},
    uTextureMode:{value:DATA.holoParams.uTextureMode ?? 0},
    uHoloPattern:{value:DATA.holoParams.uHoloPattern ?? 0}, uDualLayer:{value:DATA.holoParams.uDualLayer ?? 0}, uPaletteMode:{value:DATA.holoParams.uPaletteMode ?? 0},
    uMoodDark:{value:DATA.holoParams.uMoodDark ?? 0}, uTextScrim:{value:DATA.holoParams.uTextScrim ?? 1.0},
    uBrightness:{value:DATA.holoParams.uBrightness ?? 1.0}, uBgBrightness:{value:DATA.holoParams.uBgBrightness ?? 1.0},
    uContrast:{value:DATA.holoParams.uContrast ?? 1.0}, uSaturation:{value:DATA.holoParams.uSaturation ?? 1.0},
    uMaxShift:{value:new THREE.Vector2(...(DATA.holoParams.uMaxShift || [0.055, 0.055]))},
    uAccent:{value:accentCol}, uBackColor:{value:backCol}, uBackPattern:{value:DATA.holoParams.uBackPattern ?? 0},
    uEdgeMode:{value:DATA.holoParams.uEdgeMode ?? 0}, uEdgeColor1:{value:edgeCol1}, uEdgeColor2:{value:edgeCol2}, uAspect:{value:cAsp},
    uView:{value:new THREE.Vector3(0,0,1)}, tPalette:{value:tPalette},
    tSubject:{value:tSub}, tBackground:{value:tBg}, tFrame:{value:tFrame}, tLine:{value:tLine}, tText:{value:tText}, tBack:{value:tBack}
  };
  root.add(new THREE.Mesh(bodyG, new THREE.ShaderMaterial({ uniforms: holoU, vertexShader: SHADERS.HOLO_VERTEX, fragmentShader: SHADERS.HOLO_EDGE_FRAGMENT })));
  const fMesh = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: holoU, vertexShader: SHADERS.HOLO_VERTEX, fragmentShader: SHADERS.HOLO_FRONT_FRAGMENT }));
  fMesh.position.z = fz; root.add(fMesh);
} else {
  const [tA, tB, tLA, tLB] = await Promise.all([loadTex(DATA.assets.imageA), loadTex(DATA.assets.imageB), loadTex(DATA.assets.lineA), loadTex(DATA.assets.lineB)]);
  holoU = { uTime:{value:0}, uFoil:{value:DATA.lentParams.uFoil}, uScale:{value:1}, uDepth:{value:0}, uBgDepth:{value:0}, uSparkle:{value:0}, uLineGlow:{value:0}, uGloss:{value:DATA.lentParams.uGloss}, uGlare:{value:0}, uGlareStyle:{value:5}, uEdgeSweep:{value:0}, uBreakout:{value:0}, uTextureMode:{value:0}, uHoloPattern:{value:0}, uDualLayer:{value:0}, uPaletteMode:{value:DATA.holoParams?.uPaletteMode ?? 0}, uMoodDark:{value:0}, uTextScrim:{value:0}, uBrightness:{value:DATA.lentParams.uBrightness ?? 1.0}, uBgBrightness:{value:1.0}, uContrast:{value:DATA.lentParams.uContrast ?? 1.0}, uSaturation:{value:DATA.lentParams.uSaturation ?? 1.0}, uMaxShift:{value:new THREE.Vector2(0.05,0.05)}, uAccent:{value:accentCol}, uBackColor:{value:backCol}, uBackPattern:{value:DATA.holoParams?.uBackPattern ?? 0}, uEdgeMode:{value:DATA.holoParams?.uEdgeMode ?? 0}, uEdgeColor1:{value:edgeCol1}, uEdgeColor2:{value:edgeCol2}, uAspect:{value:cAsp}, uView:{value:new THREE.Vector3(0,0,1)}, tPalette:{value:tPalette}, tBack:{value:tBack} };
  root.add(new THREE.Mesh(bodyG, new THREE.ShaderMaterial({ uniforms: holoU, vertexShader: SHADERS.HOLO_VERTEX, fragmentShader: SHADERS.HOLO_EDGE_FRAGMENT })));
  lentU = {
    uRootInverse:{value:inv}, tA:{value:tA}, tB:{value:tB}, tFrame:{value:tFrame}, tText:{value:tText}, tLineA:{value:tLA}, tLineB:{value:tLB},
    uFlip:{value:DATA.lentParams.uFlip}, uSoft:{value:DATA.lentParams.uSoft}, uSweep:{value:12}, uPitch:{value:DATA.lentParams.uPitch},
    uStripe:{value:0.08}, uRefract:{value:0.16}, uDepth:{value:0.12}, uFoil:{value:DATA.lentParams.uFoil},
    uParticles:{value:DATA.lentParams.uParticles}, uGlow:{value:DATA.lentParams.uGlow}, uGloss:{value:DATA.lentParams.uGloss},
    uTextScrim:{value:DATA.lentParams.uTextScrim ?? 1.0},
    uBrightness:{value:DATA.lentParams.uBrightness ?? 1.0}, uContrast:{value:DATA.lentParams.uContrast ?? 1.0}, uSaturation:{value:DATA.lentParams.uSaturation ?? 1.0},
    uTime:{value:0}
  };
  const mk = (fs, tr=false) => new THREE.ShaderMaterial({ uniforms: lentU, vertexShader: SHADERS.LENT_VERTEX, fragmentShader: fs, transparent: tr, depthWrite: !tr });
  const m0 = new THREE.Mesh(fg, mk(SHADERS.LENT_FRONT_FRAGMENT)); m0.position.z = fz; root.add(m0);
  const m1 = new THREE.Mesh(fg, mk(SHADERS.LENT_FOIL_FRAGMENT, true)); m1.position.z = fz+0.002; m1.renderOrder=1; root.add(m1);
  const m2 = new THREE.Mesh(fg, mk(SHADERS.LENT_LINES_FRAGMENT, true)); m2.position.z = fz+0.004; m2.renderOrder=2; root.add(m2);
  const m3 = new THREE.Mesh(fg, mk(SHADERS.LENT_PARTICLES_FRAGMENT, true)); m3.position.z = fz+0.006; m3.renderOrder=3; root.add(m3);
}

const bMesh = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: holoU, vertexShader: SHADERS.HOLO_VERTEX, fragmentShader: SHADERS.HOLO_BACK_FRAGMENT }));
bMesh.position.z = -fz; bMesh.rotation.y = Math.PI; root.add(bMesh);

let auto=true, gyro=false, drag=false, tx=0.04, ty=-0.16, rx=tx, ry=ty, zoom=1, lx=0, ly=0, lt=0, el=0;
const bAuto = document.getElementById('b-auto');
const bGyro = document.getElementById('b-gyro');
function syncAutoBtn(){ bAuto.classList.toggle('active', auto); bAuto.textContent = auto ? '暂停旋转' : '自动旋转'; }

function resize(){ const w=stage.clientWidth,h=stage.clientHeight; if(!w||!h)return; renderer.setSize(w,h); composer.setSize(w,h); camera.aspect=w/h; const hh=Math.max((cH*0.72)/zoom, (cW*0.72)/(zoom*camera.aspect)); camera.fov=2*Math.atan(hh/21.5)*180/Math.PI; camera.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(stage); resize();

stage.onpointerdown=e=>{if(e.button!==0)return;drag=true;auto=false;syncAutoBtn();lx=e.clientX;ly=e.clientY;stage.setPointerCapture(e.pointerId);};
stage.onpointermove=e=>{if(!drag)return;ty+=(e.clientX-lx)*0.008;tx=THREE.MathUtils.clamp(tx+(e.clientY-ly)*0.0055,-0.52,0.52);lx=e.clientX;ly=e.clientY;};
stage.onpointerup=stage.onpointercancel=()=>{drag=false;};
stage.addEventListener('wheel',e=>{e.preventDefault();zoom=THREE.MathUtils.clamp(zoom-e.deltaY*0.0012,0.5,2.0);resize();},{passive:false});

window.addEventListener('deviceorientation', e => {
  if (!gyro || e.gamma == null || e.beta == null) return;
  ty = THREE.MathUtils.clamp(THREE.MathUtils.degToRad(e.gamma * 0.9), -0.68, 0.68);
  tx = THREE.MathUtils.clamp(THREE.MathUtils.degToRad((e.beta - 45) * 0.55), -0.38, 0.38);
});

bAuto.onclick=()=>{auto=!auto;if(auto){gyro=false;bGyro.classList.remove('active');}syncAutoBtn();};
document.getElementById('b-reset').onclick=()=>{auto=false;gyro=false;bGyro.classList.remove('active');syncAutoBtn();zoom=1;tx=0.04;ty=-0.16;resize();};
bGyro.onclick=async ()=>{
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

renderer.setAnimationLoop(now=>{
  const dt=Math.min((now-lt)/1000,0.1)||0; lt=now; el+=dt;
  if(auto){
    if(DATA.mode === 'lenticular'){ ty=Math.sin(el*0.75)*1.08; tx=Math.sin(el*0.55)*0.08; }
    else { ty+=dt*0.65; tx=Math.sin(el*0.85)*0.14; }
  }
  const k=1-Math.exp(-dt*8.5); rx+=(tx-rx)*k; ry+=(ty-ry)*k;
  root.rotation.set(rx,ry,0); root.position.y=0.25+Math.sin(el*1.4)*0.04; root.updateMatrixWorld(true);
  inv.copy(root.matrixWorld).invert();
  holoU.uView.value.copy(camera.position).applyMatrix4(inv).normalize(); holoU.uTime.value=el;
  if(lentU) lentU.uTime.value=el;
  composer.render();
});
</script>
</body>
</html>`;

  const slug = sanitizeFilename(meta.title);
  downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), `${slug}.html`);
}
