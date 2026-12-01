import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { createCardMeshGroup } from './geometry.js';
import { captureFrontalPNG, recordCardShowcaseVideo } from './capture.js';
import { bindStageInteractions } from './input.js';
import { getCardLayout } from '../config/card-layout.js';
import {
  HOLO_VERTEX,
  HOLO_FRONT_FRAGMENT,
  HOLO_BACK_FRAGMENT,
  HOLO_EDGE_FRAGMENT,
  LENT_VERTEX,
  LENT_FRONT_FRAGMENT,
  createLentEffectFragment
} from '../shaders/index.js';

function makeCanvasTexture(canvas, maxAniso = 8) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export class HoloCardStudioEngine {
  constructor(stageEl, initialTextures, onStateChange, initialLayout = null) {
    this.stageEl = stageEl;
    this.onStateChange = onStateChange || (() => {});
    this.layout = initialLayout || getCardLayout('vertical', '3:4');
    this.mode = 'holographic';
    this.theme = 'light';
    this.edgeMode = 0; // 0=solid, 1=gradient, 2=rainbow, 3=chrome
    this.edgeColor1Hex = '#C9A65D';
    this.edgeColor2Hex = '#8C5B18';
    this.accentHex = '#F5D487';
    this.backColorHex = '#0C1220';
    this.thicknessScale = 1.0;

    this.auto = false;
    this.dragging = false;
    this.targetX = 0.04;
    this.targetY = -0.18;
    this.targetPanX = 0;
    this.targetPanY = 0;
    this.targetZoom = 1.0;
    this.rotationX = this.targetX;
    this.rotationY = this.targetY;
    this.panX = 0;
    this.panY = 0;
    this.lastPointer = { x: 0, y: 0 };
    this.lastTime = 0;
    this.elapsed = 0;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setClearColor(0xffffff, 1);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.domElement.setAttribute('role', 'img');
    this.renderer.domElement.setAttribute('aria-label', '3D 卡片交互预览画布，左键旋转，右键平移，滚轮缩放');
    this.stageEl.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
    this.camera.position.set(0, 0, 21.5);
    this.camera.lookAt(0, 0, 0);

    this.maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy() || 4);
    const msaaSamples = Math.min(4, this.renderer.capabilities.maxSamples || 0);
    const msaaTarget = new THREE.WebGLRenderTarget(800, 1000, {
      samples: msaaSamples,
      type: THREE.HalfFloatType
    });
    this.composer = new EffectComposer(this.renderer, msaaTarget);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(800, 1000), 0.16, 0.30, 1.28);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.rootInverse = new THREE.Matrix4();

    this.textures = {
      background: makeCanvasTexture(initialTextures.background, this.maxAniso),
      subject: makeCanvasTexture(initialTextures.subject, this.maxAniso),
      lineart: makeCanvasTexture(initialTextures.lineart, this.maxAniso),
      frame: makeCanvasTexture(initialTextures.frame, this.maxAniso),
      text: makeCanvasTexture(initialTextures.text, this.maxAniso),
      back: makeCanvasTexture(initialTextures.back, this.maxAniso),
      imageA: makeCanvasTexture(initialTextures.imageA, this.maxAniso),
      imageB: makeCanvasTexture(initialTextures.imageB, this.maxAniso),
      lineA: makeCanvasTexture(initialTextures.lineA, this.maxAniso),
      lineB: makeCanvasTexture(initialTextures.lineB, this.maxAniso)
    };

    this.paletteCanvas = document.createElement('canvas');
    this.paletteCanvas.width = 256;
    this.paletteCanvas.height = 1;
    this.paletteTexture = new THREE.CanvasTexture(this.paletteCanvas);
    this.paletteTexture.colorSpace = THREE.NoColorSpace;
    this.paletteTexture.wrapS = THREE.RepeatWrapping;
    this.paletteTexture.wrapT = THREE.ClampToEdgeWrapping;
    this.paletteTexture.minFilter = THREE.LinearFilter;
    this.paletteTexture.magFilter = THREE.LinearFilter;
    this.paletteTexture.generateMipmaps = false;

    this.holoUniforms = {
      uTime: { value: 0 },
      uFoil: { value: 0.68 },
      uScale: { value: 1.0 },
      uDepth: { value: 0.42 },
      uBgDepth: { value: -0.26 },
      uSparkle: { value: 0.52 },
      uLineGlow: { value: 0.52 },
      uGloss: { value: 0.62 },
      uGlare: { value: 0.45 },
      uGlareStyle: { value: 1.0 },
      uEdgeSweep: { value: 0.50 },
      uBreakout: { value: 1.0 },
      uTextureMode: { value: 0.0 },
      uHoloPattern: { value: 0.0 },
      uDualLayer: { value: 0.0 },
      uPaletteMode: { value: 0.0 },
      uMoodDark: { value: 0.0 },
      uTextScrim: { value: 1.0 },
      uBrightness: { value: 1.0 },
      uBgBrightness: { value: 1.0 },
      uContrast: { value: 1.0 },
      uSaturation: { value: 1.0 },
      uMaxShift: { value: new THREE.Vector2(0.055, 0.055) },
      uAccent: { value: new THREE.Color(this.accentHex) },
      uBackColor: { value: new THREE.Color(this.backColorHex) },
      uBackPattern: { value: 0.0 },
      uEdgeMode: { value: 0.0 },
      uEdgeColor1: { value: new THREE.Color(this.edgeColor1Hex) },
      uEdgeColor2: { value: new THREE.Color(this.edgeColor2Hex) },
      uAspect: { value: this.layout.aspectRatio },
      uView: { value: new THREE.Vector3(0, 0, 1) },
      tPalette: { value: this.paletteTexture },
      tSubject: { value: this.textures.subject },
      tBackground: { value: this.textures.background },
      tFrame: { value: this.textures.frame },
      tLine: { value: this.textures.lineart },
      tText: { value: this.textures.text },
      tBack: { value: this.textures.back }
    };

    this.setCustomPaletteStops([
      { pos: 0.0, color: '#FF6B8B' },
      { pos: 0.34, color: '#FFD966' },
      { pos: 0.68, color: '#5EEAD4' },
      { pos: 1.0, color: '#A78BFA' }
    ]);

    this.lentUniforms = {
      uRootInverse: { value: this.rootInverse },
      tA: { value: this.textures.imageA },
      tB: { value: this.textures.imageB },
      tFrame: { value: this.textures.frame },
      tText: { value: this.textures.text },
      tLineA: { value: this.textures.lineA },
      tLineB: { value: this.textures.lineB },
      uFlip: { value: 24.0 },
      uSoft: { value: 0.22 },
      uSweep: { value: 12.0 },
      uPitch: { value: 72.0 },
      uStripe: { value: 0.08 },
      uRefract: { value: 0.16 },
      uDepth: { value: 0.12 },
      uFoil: { value: 0.45 },
      uParticles: { value: 0.25 },
      uGlow: { value: 0.0 },
      uGloss: { value: 0.55 },
      uTextScrim: { value: 1.0 },
      uBrightness: { value: 1.0 },
      uContrast: { value: 1.0 },
      uSaturation: { value: 1.0 },
      uTime: { value: 0 }
    };

    this.materials = {
      metallicBody: new THREE.ShaderMaterial({
        uniforms: this.holoUniforms,
        vertexShader: HOLO_VERTEX,
        fragmentShader: HOLO_EDGE_FRAGMENT
      }),
      holoFront: new THREE.ShaderMaterial({
        uniforms: this.holoUniforms,
        vertexShader: HOLO_VERTEX,
        fragmentShader: HOLO_FRONT_FRAGMENT,
        side: THREE.FrontSide
      }),
      lentFront: new THREE.ShaderMaterial({
        uniforms: this.lentUniforms,
        vertexShader: LENT_VERTEX,
        fragmentShader: LENT_FRONT_FRAGMENT,
        side: THREE.FrontSide
      }),
      lentFoil: new THREE.ShaderMaterial({
        uniforms: this.lentUniforms,
        vertexShader: LENT_VERTEX,
        fragmentShader: createLentEffectFragment('foil'),
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide
      }),
      lentLines: new THREE.ShaderMaterial({
        uniforms: this.lentUniforms,
        vertexShader: LENT_VERTEX,
        fragmentShader: createLentEffectFragment('lines'),
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide
      }),
      lentParticles: new THREE.ShaderMaterial({
        uniforms: this.lentUniforms,
        vertexShader: LENT_VERTEX,
        fragmentShader: createLentEffectFragment('particles'),
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide
      }),
      back: new THREE.ShaderMaterial({
        uniforms: this.holoUniforms,
        vertexShader: HOLO_VERTEX,
        fragmentShader: HOLO_BACK_FRAGMENT,
        side: THREE.FrontSide
      })
    };

    const built = createCardMeshGroup({
      metallicBody: this.materials.metallicBody,
      front: this.materials.holoFront,
      back: this.materials.back,
      lentFoil: this.materials.lentFoil,
      lentLines: this.materials.lentLines,
      lentParticles: this.materials.lentParticles
    }, this.layout);

    this.root = built.group;
    this.baseThickness = built.dimensions.cardThickness;
    this.meshes = built.meshes;
    this.scene.add(this.root);

    this._bindInteractions();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.stageEl);
    this.resize();

    // Reactive prefers-reduced-motion support (ui-ux-pro-max Three.js rule #49)
    this._reducedMotion = false;
    if (typeof window.matchMedia === 'function') {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      this._reducedMotion = mq.matches;
      mq.addEventListener?.('change', (e) => {
        this._reducedMotion = e.matches;
        if (this._reducedMotion && this.auto) this.setAuto(false);
      });
    }

    // Pause WebGL render loop when browser tab is hidden (ui-ux-pro-max Three.js rule #34)
    this._loopFn = (now) => this._animate(now);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.renderer.setAnimationLoop(null);
      } else {
        this.lastTime = performance.now();
        this.renderer.setAnimationLoop(this._loopFn);
      }
    });

    this.renderer.setAnimationLoop(this._loopFn);
  }

  setCardDimensions(layout) {
    if (!layout) return;
    this.layout = layout;
    this.holoUniforms.uAspect.value = layout.aspectRatio;
    const isLent = this.mode === 'lenticular';
    if (this.root) {
      this.scene.remove(this.root);
      const seen = new Set();
      Object.values(this.meshes).forEach((m) => {
        if (m.geometry && !seen.has(m.geometry)) {
          seen.add(m.geometry);
          m.geometry.dispose();
        }
      });
    }
    const built = createCardMeshGroup({
      metallicBody: this.materials.metallicBody,
      front: isLent ? this.materials.lentFront : this.materials.holoFront,
      back: this.materials.back,
      lentFoil: this.materials.lentFoil,
      lentLines: this.materials.lentLines,
      lentParticles: this.materials.lentParticles
    }, layout);
    this.root = built.group;
    this.baseThickness = built.dimensions.cardThickness;
    this.meshes = built.meshes;
    this.meshes.lentFoil.visible = isLent;
    this.meshes.lentLines.visible = isLent;
    this.meshes.lentParticles.visible = isLent;
    this.scene.add(this.root);
    this.setCardThickness(this.thicknessScale);
    this.resize();
  }

  setCardThickness(scaleFactor) {
    this.thicknessScale = THREE.MathUtils.clamp(Number(scaleFactor) || 1.0, 0.5, 6.0);
    const halfD = (this.baseThickness * this.thicknessScale) / 2;
    const faceZ = halfD + 0.002;
    this.meshes.core.scale.z = this.thicknessScale;
    this.meshes.front.position.z = faceZ;
    this.meshes.back.position.z = -faceZ;
    this.meshes.lentFoil.position.z = faceZ + 0.002;
    this.meshes.lentLines.position.z = faceZ + 0.004;
    this.meshes.lentParticles.position.z = faceZ + 0.006;
  }

  setSubjectSafeMargins(maxShiftX, maxShiftY) {
    this.holoUniforms.uMaxShift.value.set(maxShiftX, maxShiftY);
  }

  setEdgeMode(modeIndex) {
    this.edgeMode = Number(modeIndex) || 0;
    this.holoUniforms.uEdgeMode.value = this.edgeMode;
  }

  setEdgeColor1(hex) {
    this.edgeColor1Hex = hex;
    this.holoUniforms.uEdgeColor1.value.set(hex);
  }

  setEdgeColor2(hex) {
    this.edgeColor2Hex = hex;
    this.holoUniforms.uEdgeColor2.value.set(hex);
  }

  setTextureMode(modeIndex) {
    this.holoUniforms.uTextureMode.value = Number(modeIndex) || 0;
  }

  setAccentColor(hex) {
    this.accentHex = hex;
    this.holoUniforms.uAccent.value.set(hex);
  }

  setBackColor(hex) {
    this.backColorHex = hex;
    this.holoUniforms.uBackColor.value.set(hex);
  }

  setBackPattern(index) {
    this.holoUniforms.uBackPattern.value = Number(index) || 0;
  }

  /**
   * Render a seamless ping-pong cyclic 256x1 gradient LUT from Photoshop-style color stops
   * so fract(t) wraps with ZERO color seam even when stop[0] != stop[last].
   */
  setCustomPaletteStops(stops) {
    if (!Array.isArray(stops) || stops.length < 2) return;
    const sorted = [...stops].sort((a, b) => a.pos - b.pos);
    const ctx = this.paletteCanvas.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 256, 0);
    for (const s of sorted) {
      const p = Math.max(0, Math.min(1, Number(s.pos) || 0));
      g.addColorStop(p * 0.5, s.color);
    }
    for (let i = sorted.length - 1; i >= 0; i--) {
      const p = Math.max(0, Math.min(1, Number(sorted[i].pos) || 0));
      g.addColorStop(0.5 + (1 - p) * 0.5, sorted[i].color);
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 1);
    this.paletteTexture.needsUpdate = true;
  }

  getMetallicHex() {
    return this.edgeColor1Hex;
  }

  setMode(mode) {
    this.mode = mode === 'lenticular' ? 'lenticular' : 'holographic';
    const isLent = this.mode === 'lenticular';
    this.meshes.front.material = isLent ? this.materials.lentFront : this.materials.holoFront;
    this.meshes.lentFoil.visible = isLent;
    this.meshes.lentLines.visible = isLent;
    this.meshes.lentParticles.visible = isLent;

    if (isLent) {
      this.targetX = 0;
      this.targetY = 0;
    } else {
      this.targetX = 0.04;
      this.targetY = -0.18;
    }
    this._emitState();
  }

  setTheme(theme) {
    this.theme = theme === 'dark' ? 'dark' : 'light';
    this.renderer.setClearColor(this.theme === 'dark' ? 0x000000 : 0xffffff, 1);
  }

  updateTexture(slot, canvasOrImage) {
    const oldTex = this.textures[slot];
    const nextTex = makeCanvasTexture(canvasOrImage, this.maxAniso);
    this.textures[slot] = nextTex;

    const mapHolo = {
      background: 'tBackground',
      subject: 'tSubject',
      frame: 'tFrame',
      lineart: 'tLine',
      text: 'tText',
      back: 'tBack'
    };
    const mapLent = {
      imageA: 'tA',
      imageB: 'tB',
      frame: 'tFrame',
      text: 'tText',
      lineA: 'tLineA',
      lineB: 'tLineB'
    };

    if (mapHolo[slot]) this.holoUniforms[mapHolo[slot]].value = nextTex;
    if (mapLent[slot]) this.lentUniforms[mapLent[slot]].value = nextTex;
    if (oldTex) oldTex.dispose();
  }

  setTextScrim(enabled) {
    const v = enabled ? 1.0 : 0.0;
    this.holoUniforms.uTextScrim.value = v;
    this.lentUniforms.uTextScrim.value = v;
  }

  setHoloParam(key, value) {
    if (this.holoUniforms[key]) this.holoUniforms[key].value = value;
    if (['uBrightness', 'uContrast', 'uSaturation', 'uTextScrim'].includes(key) && this.lentUniforms[key]) {
      this.lentUniforms[key].value = value;
    }
  }

  setLentParam(key, value) {
    if (this.lentUniforms[key]) this.lentUniforms[key].value = value;
    if (['uBrightness', 'uContrast', 'uSaturation', 'uTextScrim'].includes(key) && this.holoUniforms[key]) {
      this.holoUniforms[key].value = value;
    }
  }

  setAngleDegrees(deg) {
    this.auto = false;
    this.targetY = THREE.MathUtils.degToRad(deg);
    this._emitState();
  }

  setZoom(zoomFactor) {
    this.targetZoom = THREE.MathUtils.clamp(Number(zoomFactor) || 1.0, 0.5, 2.0);
    this._updateCameraFov();
    this._emitState();
  }

  setAuto(value) {
    this.auto = Boolean(value);
    this._emitState();
  }

  resetView() {
    this.auto = false;
    this.targetZoom = 1.0;
    this.targetPanX = 0;
    this.targetPanY = 0;
    this.targetX = this.mode === 'lenticular' ? 0 : 0.04;
    this.targetY = this.mode === 'lenticular' ? 0 : -0.18;
    this._updateCameraFov();
    this._emitState();
  }

  capturePNG(filename = 'holofy-card.png') {
    return captureFrontalPNG(this, filename);
  }

  recordShowcaseVideo(baseName = 'holofy-card') {
    return recordCardShowcaseVideo(this, baseName);
  }

  _updateCameraFov() {
    const w = this.stageEl.clientWidth;
    const h = this.stageEl.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    const targetHalfH = (this.layout.cardH * 0.72) / this.targetZoom;
    const targetHalfW = (this.layout.cardW * 0.72) / this.targetZoom;
    const halfH = Math.max(targetHalfH, targetHalfW / this.camera.aspect);
    this.camera.fov = 2 * Math.atan(halfH / this.camera.position.z) * (180 / Math.PI);
    this.camera.updateProjectionMatrix();
  }

  resize() {
    const w = this.stageEl.clientWidth;
    const h = this.stageEl.clientHeight;
    if (!w || !h) return;

    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this._updateCameraFov();
  }

  _bindInteractions() {
    bindStageInteractions(this);
  }

  _emitState() {
    const degRaw = THREE.MathUtils.radToDeg(this.targetY);
    const normDeg = Math.round(((((degRaw % 360) + 540) % 360) - 180));
    this.onStateChange({
      mode: this.mode,
      auto: this.auto,
      angleDeg: normDeg,
      zoomPercent: Math.round(this.targetZoom * 100)
    });
  }

  _animate(now) {
    const dt = Math.min((now - this.lastTime) / 1000, 0.1) || 0;
    this.lastTime = now;
    if (!document.hidden) this.elapsed += dt;

    if (this._recordAnim) {
      const p = Math.max(0, Math.min(1, (now - this._recordAnim.startTime) / this._recordAnim.durationMs));
      this.rotationY = p * Math.PI * 2 * this._recordAnim.turns;
      this.targetY = this.rotationY;
      this.rotationX = Math.sin(p * Math.PI * 4) * 0.14;
      this.targetX = this.rotationX;
    } else {
      if (this.auto) {
        if (this.mode === 'lenticular') {
          this.targetY = Math.sin(this.elapsed * 0.75) * THREE.MathUtils.degToRad(62);
          this.targetX = Math.sin(this.elapsed * 0.55) * 0.08;
        } else {
          this.targetY += dt * 0.65;
          this.targetX = Math.sin(this.elapsed * 0.85) * 0.14;
        }
      }
      const damping = this.dragging ? 24.0 : 10.5;
      const ease = 1 - Math.exp(-dt * damping);
      this.rotationX += (this.targetX - this.rotationX) * ease;
      this.rotationY += (this.targetY - this.rotationY) * ease;
      this.panX += (this.targetPanX - this.panX) * ease;
      this.panY += (this.targetPanY - this.panY) * ease;
    }

    this.root.rotation.set(this.rotationX, this.rotationY, 0);
    const bobOffset = this._reducedMotion ? 0 : Math.sin(this.elapsed * 1.4) * 0.04;
    this.root.position.set(this.panX, 0.28 + this.panY + bobOffset, 0);
    this.root.updateMatrixWorld(true);

    this.rootInverse.copy(this.root.matrixWorld).invert();

    this.holoUniforms.uView.value
      .copy(this.camera.position)
      .applyMatrix4(this.rootInverse)
      .normalize();
    this.holoUniforms.uTime.value = this.elapsed;
    this.lentUniforms.uTime.value = this.elapsed;

    this.composer.render();
  }
}
