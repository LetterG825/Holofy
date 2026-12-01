/**
 * Offscreen Frontal PNG Capture (1024x1536 transparent rounded cutout)
 * & 2-Revolution (720-degree) Showcase Video Recorder.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function captureFrontalPNG(engine, filename = 'holofy-card.png') {
  const layout = engine.layout || { canvasW: 1152, canvasH: 1536, cardW: 5.679, cardH: 7.572, radius: 0.295 };
  const outW = layout.canvasW;
  const outH = layout.canvasH;

  const prevRot = engine.root.rotation.clone();
  const prevPos = engine.root.position.clone();
  const prevShadowVis = engine.shadowMesh.visible;
  const prevCoreVis = engine.meshes.core.visible;
  const prevView = engine.holoUniforms.uView.value.clone();
  const prevPixelRatio = engine.renderer.getPixelRatio();
  const prevSize = new THREE.Vector2();
  engine.renderer.getSize(prevSize);

  const normYaw = ((((engine.rotationY % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  const facingBack = Math.abs(normYaw) > Math.PI / 2;

  const halfW = layout.cardW / 2;
  const halfH = layout.cardH / 2;
  const orthoCam = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, 0.1, 50);
  orthoCam.position.set(0, 0, 20);
  orthoCam.lookAt(0, 0, 0);

  engine.shadowMesh.visible = false;
  engine.meshes.core.visible = false;
  engine.root.rotation.set(0, facingBack ? Math.PI : 0, 0);
  engine.root.position.set(0, 0, 0);
  engine.root.updateMatrixWorld(true);
  engine.rootInverse.copy(engine.root.matrixWorld).invert();
  engine.holoUniforms.uView.value.set(0.16, -0.09, facingBack ? -0.98 : 0.98).normalize();

  engine.renderer.setPixelRatio(1);
  engine.renderer.setSize(outW, outH, false);
  engine.renderer.setClearColor(0x000000, 0);

  const exportRT = new THREE.WebGLRenderTarget(outW, outH, {
    samples: 4,
    type: THREE.HalfFloatType
  });
  const exportComposer = new EffectComposer(engine.renderer, exportRT);
  exportComposer.setPixelRatio(1);
  exportComposer.setSize(outW, outH);
  const rPass = new RenderPass(engine.scene, orthoCam);
  rPass.clearColor = new THREE.Color(0x000000);
  rPass.clearAlpha = 0;
  exportComposer.addPass(rPass);
  exportComposer.addPass(new OutputPass());
  exportComposer.render();

  const clipCanvas = document.createElement('canvas');
  clipCanvas.width = outW;
  clipCanvas.height = outH;
  const ctx = clipCanvas.getContext('2d');
  const r = Math.round((layout.radius / layout.cardW) * outW) - 1;
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(outW - r, 0);
  ctx.quadraticCurveTo(outW, 0, outW, r);
  ctx.lineTo(outW, outH - r);
  ctx.quadraticCurveTo(outW, outH, outW - r, outH);
  ctx.lineTo(r, outH);
  ctx.quadraticCurveTo(0, outH, 0, outH - r);
  ctx.lineTo(0, r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(engine.renderer.domElement, 0, 0, outW, outH);

  const dataUrl = clipCanvas.toDataURL('image/png');
  exportComposer.dispose();
  exportRT.dispose();

  engine.renderer.setPixelRatio(prevPixelRatio);
  engine.renderer.setSize(prevSize.x, prevSize.y, false);
  engine.renderer.setClearColor(engine.theme === 'dark' ? 0x0b0e16 : 0xf4f5f8, 1);
  engine.shadowMesh.visible = prevShadowVis;
  engine.meshes.core.visible = prevCoreVis;
  engine.root.rotation.copy(prevRot);
  engine.root.position.copy(prevPos);
  engine.root.updateMatrixWorld(true);
  engine.rootInverse.copy(engine.root.matrixWorld).invert();
  engine.holoUniforms.uView.value.copy(prevView);
  engine.composer.render();

  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();

  return { width: outW, height: outH, dataUrl };
}

export function recordCardShowcaseVideo(engine, baseName = 'holofy-card') {
  if (!engine.renderer.domElement.captureStream || typeof MediaRecorder === 'undefined') {
    return Promise.reject(new Error('当前浏览器不支持画布录屏导出'));
  }

  const durationMs = 8000;
  const prevAuto = engine.auto;
  const prevX = engine.targetX;
  const prevY = engine.targetY;

  engine.auto = false;
  engine.rotationY = 0;
  engine.targetY = 0;
  engine.rotationX = 0.04;
  engine.targetX = 0.04;
  engine._recordAnim = { startTime: performance.now(), durationMs, turns: 2 };
  engine._emitState();

  const stream = engine.renderer.domElement.captureStream(60);
  const mimeCandidates = [
    { mime: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' }
  ];
  const picked = mimeCandidates.find((c) => MediaRecorder.isTypeSupported(c.mime)) || {
    mime: 'video/webm',
    ext: 'webm'
  };
  const recorder = new MediaRecorder(stream, {
    mimeType: picked.mime,
    videoBitsPerSecond: 6_500_000
  });
  const chunks = [];

  return new Promise((resolve, reject) => {
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    recorder.onerror = (e) => {
      engine._recordAnim = null;
      reject(e.error || new Error('录制失败'));
    };
    recorder.onstop = () => {
      engine._recordAnim = null;
      engine.auto = prevAuto;
      engine.targetX = prevX;
      engine.targetY = prevY;
      engine._emitState();
      const blob = new Blob(chunks, { type: picked.mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${baseName}.${picked.ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      resolve({ ext: picked.ext });
    };
    recorder.start();
    setTimeout(() => {
      if (recorder.state !== 'inactive') recorder.stop();
    }, durationMs + 120);
  });
}
