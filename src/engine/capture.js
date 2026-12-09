/**
 * Offscreen Frontal PNG Capture (1024x1536 transparent rounded cutout)
 * & 2-Revolution (720-degree) Showcase Video Recorder.
 */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { Gif89aEncoder } from '../export/gif-encoder.js';

let exportQuad = null;
let exportUnpremulMat = null;
let gifQuad = null;
let gifCompositeMat = null;

function getGifQuad() {
  if (!gifQuad) {
    gifCompositeMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        uBgColor: { value: new THREE.Color(0x000000) }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform vec3 uBgColor;
        varying vec2 vUv;
        vec3 neutralToneMap(vec3 color) {
          const float StartCompression = 0.76;
          const float Desaturation = 0.15;
          float x = min(color.r, min(color.g, color.b));
          color -= x < 0.08 ? x - 6.25 * x * x : 0.04;
          float peak = max(color.r, max(color.g, color.b));
          if (peak < StartCompression) return color;
          float d = 1.0 - StartCompression;
          float newPeak = 1.0 - d * d / (peak + d - StartCompression);
          color *= newPeak / peak;
          float g = 1.0 - 1.0 / (Desaturation * (peak - newPeak) + 1.0);
          return mix(color, vec3(newPeak), g);
        }
        vec3 linearToSrgb(vec3 c) {
          vec3 lo = c * 12.92;
          vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
          return mix(lo, hi, step(vec3(0.0031308), c));
        }
        void main() {
          vec4 texel = texture2D(tDiffuse, vUv);
          float cov = clamp(texel.a, 0.0, 1.0);
          vec3 sampleLinear = cov > 0.001 ? min(texel.rgb / cov, vec3(6.0)) : vec3(0.0);
          vec3 srgb = linearToSrgb(clamp(neutralToneMap(max(sampleLinear, vec3(0.0))), 0.0, 1.0));
          gl_FragColor = vec4(mix(uBgColor, srgb, cov), 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false
    });
    gifQuad = new FullScreenQuad(gifCompositeMat);
  }
  return { quad: gifQuad, mat: gifCompositeMat };
}

function getExportQuad() {
  if (!exportQuad) {
    exportUnpremulMat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        varying vec2 vUv;
        vec3 neutralToneMap(vec3 color) {
          const float StartCompression = 0.76;
          const float Desaturation = 0.15;
          float x = min(color.r, min(color.g, color.b));
          color -= x < 0.08 ? x - 6.25 * x * x : 0.04;
          float peak = max(color.r, max(color.g, color.b));
          if (peak < StartCompression) return color;
          float d = 1.0 - StartCompression;
          float newPeak = 1.0 - d * d / (peak + d - StartCompression);
          color *= newPeak / peak;
          float g = 1.0 - 1.0 / (Desaturation * (peak - newPeak) + 1.0);
          return mix(color, vec3(newPeak), g);
        }
        vec3 linearToSrgb(vec3 c) {
          vec3 lo = c * 12.92;
          vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
          return mix(lo, hi, step(vec3(0.0031308), c));
        }
        void main() {
          vec4 texel = texture2D(tDiffuse, vUv);
          float cov = clamp(texel.a, 0.0, 1.0);
          if (cov <= 0.001) { gl_FragColor = vec4(0.0); return; }
          vec3 sampleLinear = min(texel.rgb / cov, vec3(6.0));
          vec3 mapped = neutralToneMap(max(sampleLinear, vec3(0.0)));
          gl_FragColor = vec4(linearToSrgb(clamp(mapped, 0.0, 1.0)), cov);
        }
      `,
      depthTest: false,
      depthWrite: false
    });
    exportQuad = new FullScreenQuad(exportUnpremulMat);
  }
  return { quad: exportQuad, mat: exportUnpremulMat };
}

export function captureFrontalPNG(engine, filename = 'holofy-card.png') {
  const layout = engine.layout || { canvasW: 1152, canvasH: 1536, cardW: 5.679, cardH: 7.572, radius: 0.295 };
  const outW = layout.canvasW;
  const outH = layout.canvasH;
  const normYaw = ((((engine.rotationY % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  const facingBack = Math.abs(normYaw) > Math.PI / 2;
  if (engine._recordAnim) return { width: outW, height: outH, facingBack };

  const prevRot = engine.root.rotation.clone();
  const prevPos = engine.root.position.clone();
  const prevCoreVis = engine.meshes.core.visible;
  const prevSceneBg = engine.scene.background;
  const prevView = engine.holoUniforms.uView.value.clone();
  const prevClearColor = new THREE.Color();
  engine.renderer.getClearColor(prevClearColor);
  const prevClearAlpha = engine.renderer.getClearAlpha();
  const prevRT = engine.renderer.getRenderTarget();

  const halfW = layout.cardW / 2;
  const halfH = layout.cardH / 2;
  const orthoCam = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, 0.1, 50);
  orthoCam.position.set(0, 0, 20);
  orthoCam.lookAt(0, 0, 0);

  let msaaRT = null;
  let rgbaRT = null;
  const rawCanvas = document.createElement('canvas');
  rawCanvas.width = outW;
  rawCanvas.height = outH;
  const clipCanvas = document.createElement('canvas');
  clipCanvas.width = outW;
  clipCanvas.height = outH;

  try {
    engine.scene.background = null;
    engine.meshes.core.visible = false;
    engine.root.rotation.set(0, facingBack ? Math.PI : 0, 0);
    engine.root.position.set(0, 0, 0);
    engine.root.updateMatrixWorld(true);
    if (!facingBack && engine.mode === 'lenticular') {
      const lentYaw = THREE.MathUtils.clamp(normYaw, -1.35, 1.35);
      const lentPitch = THREE.MathUtils.clamp(prevRot.x, -0.52, 0.52);
      engine.rootInverse.makeRotationFromEuler(new THREE.Euler(lentPitch, lentYaw, 0)).invert();
    } else {
      engine.rootInverse.copy(engine.root.matrixWorld).invert();
    }
    engine.holoUniforms.uView.value.set(0.16, -0.09, facingBack ? -0.98 : 0.98).normalize();

    const msaaSamples = Math.min(8, engine.renderer.capabilities.maxSamples || 0);
    msaaRT = new THREE.WebGLRenderTarget(outW, outH, { samples: msaaSamples, type: THREE.HalfFloatType });
    rgbaRT = new THREE.WebGLRenderTarget(outW, outH, {
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: false
    });

    engine.renderer.setRenderTarget(msaaRT);
    engine.renderer.setClearColor(0x000000, 0);
    engine.renderer.clear(true, true, false);
    engine.renderer.render(engine.scene, orthoCam);

    const { quad, mat } = getExportQuad();
    mat.uniforms.tDiffuse.value = msaaRT.texture;
    engine.renderer.setRenderTarget(rgbaRT);
    engine.renderer.clear(true, false, false);
    quad.render(engine.renderer);

    const rawBuf = new Uint8Array(outW * outH * 4);
    engine.renderer.readRenderTargetPixels(rgbaRT, 0, 0, outW, outH, rawBuf);
    const imgData = new ImageData(outW, outH);
    const rowBytes = outW * 4;
    for (let y = 0; y < outH; y++) {
      const srcOff = (outH - 1 - y) * rowBytes;
      imgData.data.set(rawBuf.subarray(srcOff, srcOff + rowBytes), y * rowBytes);
    }
    rawCanvas.getContext('2d').putImageData(imgData, 0, 0);

    const ctx = clipCanvas.getContext('2d');
    const r = Math.round((layout.radius / layout.cardW) * outW) + 1;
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
    ctx.drawImage(rawCanvas, 0, 0, outW, outH);
  } finally {
    msaaRT?.dispose?.();
    rgbaRT?.dispose?.();
    engine.renderer.setRenderTarget(prevRT);
    engine.renderer.setClearColor(prevClearColor, prevClearAlpha);
    engine.scene.background = prevSceneBg;
    engine.meshes.core.visible = prevCoreVis;
    engine.root.rotation.copy(prevRot);
    engine.root.position.copy(prevPos);
    engine.root.updateMatrixWorld(true);
    engine.rootInverse.copy(engine.root.matrixWorld).invert();
    engine.holoUniforms.uView.value.copy(prevView);
  }

  // Use Blob URL instead of data: URL to avoid Chromium's 2MB data-URL silent download drop
  clipCanvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }, 'image/png');

  return { width: outW, height: outH, facingBack };
}

export function recordCardShowcaseVideo(engine, baseName = 'holofy-card') {
  if (!engine.renderer.domElement.captureStream || typeof MediaRecorder === 'undefined') {
    return Promise.reject(new Error('当前浏览器不支持画布录屏导出'));
  }
  if (engine._recordAnim) {
    return Promise.reject(new Error('正在录制中，请等待当前视频导出完成'));
  }

  const durationMs = 8000;
  const prevAuto = engine.auto;
  const prevX = engine.targetX;
  const prevY = engine.targetY;
  const prevPanX = engine.targetPanX || 0;
  const prevPanY = engine.targetPanY || 0;
  const prevZoom = engine.targetZoom || 1.0;

  // Ensure strictly even framebuffer dimensions required by hardware H.264 (YUV420p) encoders
  const curSize = new THREE.Vector2();
  engine.renderer.getSize(curSize);
  const curDpr = engine.renderer.getPixelRatio();
  const evenW = Math.max(2, Math.floor((curSize.x * curDpr) / 2) * 2);
  const evenH = Math.max(2, Math.floor((curSize.y * curDpr) / 2) * 2);
  if (engine.renderer.domElement.width !== evenW || engine.renderer.domElement.height !== evenH) {
    engine.renderer.setPixelRatio(1);
    engine.renderer.setSize(evenW, evenH, false);
    engine.composer.setPixelRatio(1);
    engine.composer.setSize(evenW, evenH);
  }
  engine.composer.render();

  const stream = engine.renderer.domElement.captureStream(60);
  const stopStream = () => stream.getTracks().forEach((t) => t.stop());
  let stopTimer = null;
  let restored = false;
  const restoreState = () => {
    if (restored) return;
    restored = true;
    clearTimeout(stopTimer);
    engine._recordAnim = null;
    engine.auto = prevAuto;
    engine.targetX = prevX;
    engine.targetY = prevY;
    engine.rotationY = engine._normalizeAngleNear ? engine._normalizeAngleNear(engine.rotationY, prevY) : prevY;
    engine.targetPanX = prevPanX;
    engine.targetPanY = prevPanY;
    engine.targetZoom = prevZoom;
    stopStream();
    engine.resize();
    engine._emitState();
  };

  const mp4Candidates = [
    { mime: 'video/mp4;codecs=avc1.64002A', ext: 'mp4' },
    { mime: 'video/mp4;codecs=avc1.4D402A', ext: 'mp4' },
    { mime: 'video/mp4;codecs=avc1.42E02A', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' }
  ];
  const webmCandidates = [
    { mime: 'video/webm;codecs=vp9', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' }
  ];
  const supportedMp4 = mp4Candidates.find((c) => MediaRecorder.isTypeSupported(c.mime));
  const supportedWebm = webmCandidates.find((c) => MediaRecorder.isTypeSupported(c.mime)) || {
    mime: '',
    ext: 'webm'
  };

  engine.auto = false;
  engine.rotationY = 0;
  engine.targetY = 0;
  engine.rotationX = 0;
  engine.targetX = 0;
  engine.panX = 0;
  engine.panY = 0;
  engine.targetPanX = 0;
  engine.targetPanY = 0;
  engine._recordAnim = { startTime: performance.now(), durationMs, turns: 2 };
  engine._emitState();

  return new Promise((resolve, reject) => {
    const startWithCandidate = (picked, allowWebmFallback) => {
      const chunks = [];
      let recorder;
      try {
        const opts = { videoBitsPerSecond: 6_500_000 };
        if (picked.mime) opts.mimeType = picked.mime;
        recorder = new MediaRecorder(stream, opts);
      } catch (err) {
        if (allowWebmFallback) return startWithCandidate(supportedWebm, false);
        restoreState();
        return reject(err instanceof Error ? err : new Error('当前浏览器不支持视频编码'));
      }

      const fallbackOrFail = (err) => {
        clearTimeout(stopTimer);
        if (allowWebmFallback) {
          engine._recordAnim.startTime = performance.now();
          startWithCandidate(supportedWebm, false);
        } else {
          restoreState();
          reject(err || new Error('录制失败'));
        }
      };

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      recorder.onerror = (e) => fallbackOrFail(e.error);
      recorder.onstop = () => {
        restoreState();
        const outMime = picked.mime || recorder.mimeType || 'video/webm';
        const blob = new Blob(chunks, { type: outMime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${baseName}.${picked.ext}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        resolve({ ext: picked.ext });
      };

      try {
        recorder.start();
        stopTimer = setTimeout(() => {
          if (recorder.state !== 'inactive') recorder.stop();
        }, durationMs + 120);
      } catch (err) {
        fallbackOrFail(err);
      }
    };

    if (supportedMp4) {
      startWithCandidate(supportedMp4, true);
    } else {
      startWithCandidate(supportedWebm, false);
    }
  });
}

export async function recordCardShowcaseGIF(engine, baseName = 'holofy-card', onProgress = null) {
  if (engine._recordAnim) {
    throw new Error('正在导出中，请等待当前任务完成');
  }

  const layout = engine.layout || { cardW: 5.679, cardH: 7.572 };
  const normYaw = ((((engine.rotationY % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  const facingBack = Math.abs(normYaw) > Math.PI / 2;
  const baseYaw = facingBack ? Math.PI : 0;

  // Tight card-framed aspect dimensions (max side 440px, even) — crisp & lightweight for sharing
  const padCardW = layout.cardW * 1.24;
  const padCardH = layout.cardH * 1.24;
  const maxSide = 440;
  const scale = maxSide / Math.max(padCardW, padCardH);
  const outW = Math.max(160, Math.round((padCardW * scale) / 2) * 2);
  const outH = Math.max(160, Math.round((padCardH * scale) / 2) * 2);

  const totalFrames = 40;
  const delayCs = 6; // 60ms/frame -> 2.4s seamless loop

  const prevRot = engine.root.rotation.clone();
  const prevPos = engine.root.position.clone();
  const prevView = engine.holoUniforms.uView.value.clone();
  const prevSceneBg = engine.scene.background;
  const prevClearColor = new THREE.Color();
  engine.renderer.getClearColor(prevClearColor);
  const prevClearAlpha = engine.renderer.getClearAlpha();
  const prevRT = engine.renderer.getRenderTarget();

  const cam = new THREE.PerspectiveCamera(26, outW / outH, 0.1, 100);
  cam.position.set(0, 0, 21.5);
  const halfH = Math.max(padCardH * 0.5, (padCardW * 0.5) / cam.aspect);
  cam.fov = 2 * Math.atan(halfH / cam.position.z) * (180 / Math.PI);
  cam.updateProjectionMatrix();
  cam.lookAt(0, 0, 0);

  const msaaSamples = Math.min(4, engine.renderer.capabilities.maxSamples || 0);
  let msaaRT = null;
  let rgbaRT = null;
  const isLentFront = !facingBack && engine.mode === 'lenticular';
  const ampYaw = isLentFront ? 0.62 : 0.44;
  const ampPitch = isLentFront ? 0.10 : 0.16;

  engine._recordAnim = { type: 'gif', startTime: performance.now(), durationMs: 2400, turns: 1 };

  try {
    msaaRT = new THREE.WebGLRenderTarget(outW, outH, { samples: msaaSamples, type: THREE.HalfFloatType });
    rgbaRT = new THREE.WebGLRenderTarget(outW, outH, {
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: false
    });

    const { quad, mat } = getGifQuad();
    const bgHex = engine.theme === 'light' ? 0xffffff : 0x000000;
    mat.uniforms.uBgColor.value.setHex(bgHex, THREE.NoColorSpace);

    const encoder = new Gif89aEncoder(outW, outH);
    const rawBuf = new Uint8Array(outW * outH * 4);
    const flipped = new Uint8Array(outW * outH * 4);
    const rowBytes = outW * 4;

    engine.scene.background = null;

    for (let i = 0; i < totalFrames; i++) {
      const theta = (i / totalFrames) * Math.PI * 2;
      const yaw = baseYaw + Math.sin(theta) * ampYaw;
      const pitch = Math.sin(theta * 2) * ampPitch;

      engine.root.rotation.set(pitch, yaw, 0);
      engine.root.position.set(0, 0, 0);
      engine.root.updateMatrixWorld(true);
      engine.rootInverse.copy(engine.root.matrixWorld).invert();
      engine.holoUniforms.uView.value
        .copy(cam.position)
        .applyMatrix4(engine.rootInverse)
        .normalize();

      engine.renderer.setRenderTarget(msaaRT);
      engine.renderer.setClearColor(0x000000, 0);
      engine.renderer.clear(true, true, false);
      engine.renderer.render(engine.scene, cam);

      mat.uniforms.tDiffuse.value = msaaRT.texture;
      engine.renderer.setRenderTarget(rgbaRT);
      engine.renderer.clear(true, false, false);
      quad.render(engine.renderer);

      engine.renderer.readRenderTargetPixels(rgbaRT, 0, 0, outW, outH, rawBuf);
      for (let y = 0; y < outH; y++) {
        const srcOff = (outH - 1 - y) * rowBytes;
        flipped.set(rawBuf.subarray(srcOff, srcOff + rowBytes), y * rowBytes);
      }

      encoder.addFrameRGBA(flipped, delayCs);

      if (typeof onProgress === 'function') {
        onProgress(Math.round(((i + 1) / totalFrames) * 100));
      }
      if (i % 2 === 1) {
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    const blob = encoder.finishBlob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseName}.gif`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);

    return { width: outW, height: outH, facingBack, sizeKB: Math.round(blob.size / 1024) };
  } finally {
    msaaRT?.dispose?.();
    rgbaRT?.dispose?.();
    engine._recordAnim = null;
    engine.renderer.setRenderTarget(prevRT);
    engine.renderer.setClearColor(prevClearColor, prevClearAlpha);
    engine.scene.background = prevSceneBg;
    engine.root.rotation.copy(prevRot);
    engine.root.position.copy(prevPos);
    engine.root.updateMatrixWorld(true);
    engine.rootInverse.copy(engine.root.matrixWorld).invert();
    engine.holoUniforms.uView.value.copy(prevView);
  }
}
