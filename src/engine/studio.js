import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

import { createCardMeshGroup } from './geometry.js';
import { captureFrontalPNG, recordCardShowcaseGIF, recordCardShowcaseVideo } from './capture.js';
import { bindStageInteractions } from './input.js';
import { getCardLayout } from '../config/card-layout.js';
import { getRepresentativeHex, paintColorLUTCanvas } from '../canvas/color-fill.js';
import {
  HOLO_VERTEX,
  HOLO_FRONT_FRAGMENT,
  HOLO_BACK_FRAGMENT,
  HOLO_EDGE_FRAGMENT,
  LENT_VERTEX,
  LENT_FRONT_FRAGMENT
} from '../shaders/index.js';

const TWO_PI = Math.PI * 2;

function normalizeAngleNear(angle, ref) {
  const diff = ((((angle - ref) % TWO_PI) + Math.PI * 3) % TWO_PI) - Math.PI;
  return ref + diff;
}

function makeRawColor(hex) {
  return new THREE.Color().setStyle(hex, THREE.NoColorSpace);
}

function createStudioOutputPass(initialHex = 0x000000) {
  return new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uBgColor: { value: new THREE.Color().setHex(initialHex, THREE.NoColorSpace) }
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
        float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
        color -= offset;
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
        bool isCard = cov > 0.001;
        vec3 sampleLinear = isCard ? min(texel.rgb / cov, vec3(6.0)) : texel.rgb;
        vec3 mapped = neutralToneMap(max(sampleLinear, vec3(0.0)));
        vec3 srgb = linearToSrgb(clamp(mapped, 0.0, 1.0));
        vec3 outColor = isCard
          ? mix(uBgColor, srgb, cov)
          : clamp(uBgColor + srgb, 0.0, 1.0);
        gl_FragColor = vec4(outColor, 1.0);
      }
    `
  });
}

const PREMULT_OVERLAY_SLOTS = new Set(['frame', 'text', 'back']);

function makeCanvasTexture(canvas, maxAniso = 16, premultiply = false) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.premultiplyAlpha = premultiply;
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
    this.layout = initialLayout || getCardLayout('vertical', '5:7');
    this.mode = 'holographic';
    this.theme = 'dark';
    this.edgeMode = 0; // 0=solid, 1=gradient, 2=rainbow, 3=chrome
    this.edgeColor1Hex = '#C9A65D';
    this.edgeColor2Hex = '#8C5B18';
    this.accentHex = '#F5B971';
    this.backAccentHex = '#F5B971';
    this.backColorHex = '#0C1220';
    this.thicknessScale = 2.5;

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
    this.renderer.setClearColor(0x000000, 1);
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

    this.maxAniso = Math.min(16, this.renderer.capabilities.getMaxAnisotropy() || 8);
    const msaaSamples = Math.min(8, this.renderer.capabilities.maxSamples || 0);
    const msaaTarget = new THREE.WebGLRenderTarget(800, 1000, {
      samples: msaaSamples,
      type: THREE.HalfFloatType
    });
    this.composer = new EffectComposer(this.renderer, msaaTarget);
    const renderPass = new RenderPass(this.scene, this.camera);
    renderPass.clearColor = new THREE.Color().setHex(0x000000, THREE.NoColorSpace);
    renderPass.clearAlpha = 0;
    this.composer.addPass(renderPass);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(800, 1000), 0.16, 0.30, 1.28);
    // Preserve destination alpha untouched so background pixels stay cov=0 (exact #FFFFFF / #000000)
    this.bloomPass.blendMaterial.blending = THREE.CustomBlending;
    this.bloomPass.blendMaterial.blendEquation = THREE.AddEquation;
    this.bloomPass.blendMaterial.blendSrc = THREE.SrcAlphaFactor;
    this.bloomPass.blendMaterial.blendDst = THREE.OneFactor;
    this.bloomPass.blendMaterial.blendEquationAlpha = THREE.AddEquation;
    this.bloomPass.blendMaterial.blendSrcAlpha = THREE.ZeroFactor;
    this.bloomPass.blendMaterial.blendDstAlpha = THREE.OneFactor;
    this.composer.addPass(this.bloomPass);
    this.outputPass = createStudioOutputPass(0x000000);
    // Hardware 4x/8x MSAA already anti-aliases 3D silhouette edges cleanly;
    // running 2D morphological SMAA on top misdetects thin tilted frame lines & small subtitles as stairs ("螺旋麻花").
    if (msaaSamples < 2) {
      this.composer.addPass(this.outputPass);
      this.smaaPass = new SMAAPass();
      this.composer.addPass(this.smaaPass);
    } else {
      // Final screen pass must not swap buffers so RenderPass always renders into the MSAA+depth buffer!
      this.outputPass.needsSwap = false;
      this.composer.addPass(this.outputPass);
      this.smaaPass = null;
    }

    this.rootInverse = new THREE.Matrix4();

    this.textures = {
      background: makeCanvasTexture(initialTextures.background, this.maxAniso),
      subject: makeCanvasTexture(initialTextures.subject, this.maxAniso),
      lineart: makeCanvasTexture(initialTextures.lineart, this.maxAniso),
      atmosphere: makeCanvasTexture(initialTextures.atmosphere, this.maxAniso),
      floating: makeCanvasTexture(initialTextures.floating, this.maxAniso),
      foreground: makeCanvasTexture(initialTextures.foreground, this.maxAniso),
      frame: makeCanvasTexture(initialTextures.frame, this.maxAniso, true),
      text: makeCanvasTexture(initialTextures.text, this.maxAniso, true),
      back: makeCanvasTexture(initialTextures.back, this.maxAniso, true),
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

    this.backBgCanvas = document.createElement('canvas');
    this.backBgCanvas.width = 256;
    this.backBgCanvas.height = 1;
    this.backBgTexture = new THREE.CanvasTexture(this.backBgCanvas);
    this.backBgTexture.colorSpace = THREE.NoColorSpace;
    this.backBgTexture.wrapS = THREE.ClampToEdgeWrapping;
    this.backBgTexture.wrapT = THREE.ClampToEdgeWrapping;
    this.backBgTexture.minFilter = THREE.LinearFilter;
    this.backBgTexture.magFilter = THREE.LinearFilter;
    this.backBgTexture.generateMipmaps = false;

    this.holoUniforms = {
      uPatternAlpha: { value: 0.68 },
      uPaletteAlpha: { value: 0.85 },
      uScale: { value: 1.0 },
      uDepth: { value: 0.42 },
      uBgDepth: { value: -0.26 },
      uLineGlow: { value: 0.0 },
      uTexAlpha: { value: 0.60 },
      uGlare: { value: 0.42 },
      uGlareStyle: { value: 1.0 },
      uEdgeSweep: { value: 0.50 },
      uBreakout: { value: 1.0 },
      uTextureMode: { value: 0.0 },
      uHoloPattern: { value: 0.0 },
      uDualLayer: { value: 0.0 },
      uPaletteMode: { value: 0.0 },
      uTextScrim: { value: 1.0 },
      uBrightness: { value: 1.0 },
      uBgBrightness: { value: 1.0 },
      uContrast: { value: 1.0 },
      uSaturation: { value: 1.0 },
      uMaxShift: { value: new THREE.Vector2(0.055, 0.055) },
      uAccent: { value: makeRawColor(this.accentHex) },
      uBackAccent: { value: makeRawColor(this.backAccentHex) },
      uBackOuterBorder: { value: 1.0 },
      uBackColor: { value: makeRawColor(this.backColorHex) },
      uBackBgDir: { value: new THREE.Vector2(0, -1) },
      tBackBg: { value: this.backBgTexture },
      uBackPattern: { value: 0.0 },
      uEdgeMode: { value: 0.0 },
      uEdgeColor1: { value: makeRawColor(this.edgeColor1Hex) },
      uEdgeColor2: { value: makeRawColor(this.edgeColor2Hex) },
      uAspect: { value: this.layout.aspectRatio },
      uView: { value: new THREE.Vector3(0, 0, 1) },
      tPalette: { value: this.paletteTexture },
      tSubject: { value: this.textures.subject },
      tBackground: { value: this.textures.background },
      tAtmosphere: { value: this.textures.atmosphere },
      tFloating: { value: this.textures.floating },
      tForeground: { value: this.textures.foreground },
      uHasAtmosphere: { value: 0.0 },
      uHasFloating: { value: 0.0 },
      uHasForeground: { value: 0.0 },
      uAtmoDepth: { value: -0.14 },
      uFloatDepth: { value: 0.10 },
      uForeDepth: { value: 0.68 },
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
    this.setBackColor(this.backColorHex);

    const h = this.holoUniforms;
    this.lentUniforms = {
      uRootInverse: { value: this.rootInverse },
      tA: { value: this.textures.imageA },
      tB: { value: this.textures.imageB },
      tLineA: { value: this.textures.lineA },
      tLineB: { value: this.textures.lineB },
      uFlip: { value: 24.0 },
      uSoft: { value: 0.24 },
      uSweep: { value: 12.0 },
      uPitch: { value: 72.0 },
      uStripe: { value: 0.08 },
      uRefract: { value: 0.16 },
      uDepth: { value: 0.12 },
      uGlow: { value: 0.0 },
      // Shared references from holoUniforms for zero-latency cross-mode sync
      uPatternAlpha: h.uPatternAlpha,
      uPaletteAlpha: h.uPaletteAlpha,
      uTexAlpha: h.uTexAlpha,
      uGlare: h.uGlare,
      uGlareStyle: h.uGlareStyle,
      uEdgeSweep: h.uEdgeSweep,
      uTextureMode: h.uTextureMode,
      uHoloPattern: h.uHoloPattern,
      uDualLayer: h.uDualLayer,
      uPaletteMode: h.uPaletteMode,
      uTextScrim: h.uTextScrim,
      uBrightness: h.uBrightness,
      uContrast: h.uContrast,
      uSaturation: h.uSaturation,
      uAccent: h.uAccent,
      uEdgeMode: h.uEdgeMode,
      uEdgeColor1: h.uEdgeColor1,
      uEdgeColor2: h.uEdgeColor2,
      uAspect: h.uAspect,
      uView: h.uView,
      tPalette: h.tPalette,
      tFrame: h.tFrame,
      tText: h.tText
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
      back: this.materials.back
    }, this.layout);

    this.root = built.group;
    this.baseThickness = built.dimensions.cardThickness;
    this.meshes = built.meshes;
    this.scene.add(this.root);
    this.setCardThickness(this.thicknessScale);

    this._bindInteractions();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.stageEl);
    this.resize();

    // Reactive prefers-reduced-motion support (ui-ux-pro-max Three.js rule #49)
    this._reducedMotion = false;
    this._mq = null;
    this._onMotionChange = null;
    if (typeof window.matchMedia === 'function') {
      this._mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      this._reducedMotion = this._mq.matches;
      this._onMotionChange = (e) => {
        this._reducedMotion = e.matches;
        if (this._reducedMotion && this.auto) this.setAuto(false);
      };
      this._mq.addEventListener?.('change', this._onMotionChange);
    }

    // Pause WebGL render loop when browser tab is hidden (keep running during active video recording)
    this._loopFn = (now) => this._animate(now);
    this._onVisibilityChange = () => {
      if (document.hidden) {
        if (!this._recordAnim) this.renderer.setAnimationLoop(null);
      } else if (!this._disposed) {
        this.lastTime = performance.now();
        this.renderer.setAnimationLoop(this._loopFn);
      }
    };
    document.addEventListener('visibilitychange', this._onVisibilityChange);

    this._onContextLost = (e) => {
      e.preventDefault();
      this.renderer.setAnimationLoop(null);
    };
    this._onContextRestored = () => {
      if (this._disposed) return;
      this.lastTime = performance.now();
      this.resize();
      if (!document.hidden || this._recordAnim) this.renderer.setAnimationLoop(this._loopFn);
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this._onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this._onContextRestored);

    this.renderer.setAnimationLoop(this._loopFn);
  }

  _normalizeAngleNear(angle, ref) {
    return normalizeAngleNear(angle, ref);
  }

  setCardDimensions(layout) {
    if (!layout || this._recordAnim) return;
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
      back: this.materials.back
    }, layout);
    this.root = built.group;
    this.baseThickness = built.dimensions.cardThickness;
    this.meshes = built.meshes;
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
    this.holoUniforms.uEdgeColor1.value.setStyle(hex, THREE.NoColorSpace);
  }

  setEdgeColor2(hex) {
    this.edgeColor2Hex = hex;
    this.holoUniforms.uEdgeColor2.value.setStyle(hex, THREE.NoColorSpace);
  }

  setTextureMode(modeIndex) {
    this.holoUniforms.uTextureMode.value = Number(modeIndex) || 0;
  }

  setAccentColor(colorOrGrad) {
    this.accentHex = colorOrGrad;
    this.holoUniforms.uAccent.value.setStyle(getRepresentativeHex(colorOrGrad, '#F5B971'), THREE.NoColorSpace);
  }

  setBackAccentColor(colorOrGrad) {
    this.backAccentHex = colorOrGrad;
    this.holoUniforms.uBackAccent.value.setStyle(getRepresentativeHex(colorOrGrad, '#F5B971'), THREE.NoColorSpace);
  }

  setBackOuterBorder(modeOrEnabled) {
    if (typeof modeOrEnabled === 'number') {
      this.holoUniforms.uBackOuterBorder.value = modeOrEnabled;
    } else {
      this.holoUniforms.uBackOuterBorder.value = modeOrEnabled ? 1.0 : 0.0;
    }
  }

  setBackColor(colorOrGrad) {
    this.backColorHex = colorOrGrad;
    const repHex = getRepresentativeHex(colorOrGrad, '#0C1220');
    this.holoUniforms.uBackColor.value.setStyle(repHex, THREE.NoColorSpace);
    const { dirX, dirY } = paintColorLUTCanvas(this.backBgCanvas, colorOrGrad, '#0C1220');
    this.holoUniforms.uBackBgDir.value.set(dirX, dirY);
    this.backBgTexture.needsUpdate = true;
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

  async warmUpShaders() {
    if (this._disposed) return;
    const compileScene = async () => {
      if (typeof this.renderer.compileAsync === 'function') {
        await this.renderer.compileAsync(this.scene, this.camera);
      } else {
        this.renderer.compile(this.scene, this.camera);
      }
    };
    const origMat = this.meshes.front.material;
    const altMat = origMat === this.materials.holoFront ? this.materials.lentFront : this.materials.holoFront;
    await compileScene();
    this.meshes.front.material = altMat;
    await compileScene();
    this.meshes.front.material = origMat;
    this.composer.render();
  }

  setMode(mode) {
    this.mode = mode === 'lenticular' ? 'lenticular' : 'holographic';
    const isLent = this.mode === 'lenticular';
    this.meshes.front.material = isLent ? this.materials.lentFront : this.materials.holoFront;

    if (!this._recordAnim) {
      if (isLent) {
        this.targetX = 0;
        this.targetY = 0;
      } else {
        this.targetX = 0.04;
        this.targetY = -0.18;
      }
      this.rotationY = normalizeAngleNear(this.rotationY, this.targetY);
    }
    this._emitState();
  }

  setTheme(theme) {
    this.theme = theme === 'dark' ? 'dark' : 'light';
    const bgHex = this.theme === 'dark' ? 0x000000 : 0xffffff;
    this.renderer.setClearColor(bgHex, 1);
    if (this.outputPass) this.outputPass.uniforms.uBgColor.value.setHex(bgHex, THREE.NoColorSpace);
  }

  updateTexture(slot, canvasOrImage) {
    const oldTex = this.textures[slot];
    const nextTex = makeCanvasTexture(canvasOrImage, this.maxAniso, PREMULT_OVERLAY_SLOTS.has(slot));
    this.textures[slot] = nextTex;

    const mapHolo = {
      background: 'tBackground',
      subject: 'tSubject',
      atmosphere: 'tAtmosphere',
      floating: 'tFloating',
      foreground: 'tForeground',
      frame: 'tFrame',
      lineart: 'tLine',
      text: 'tText',
      back: 'tBack'
    };
    const mapLent = {
      imageA: 'tA',
      imageB: 'tB',
      lineA: 'tLineA',
      lineB: 'tLineB'
    };

    if (mapHolo[slot]) this.holoUniforms[mapHolo[slot]].value = nextTex;
    if (mapLent[slot]) this.lentUniforms[mapLent[slot]].value = nextTex;
    if (oldTex) oldTex.dispose();
  }

  setTextScrim(enabled) {
    this.holoUniforms.uTextScrim.value = enabled ? 1.0 : 0.0;
  }

  setHoloParam(key, value) {
    if (this.holoUniforms[key]) {
      this.holoUniforms[key].value = value;
    } else if (this.lentUniforms[key]) {
      this.lentUniforms[key].value = value;
    }
  }

  setLentParam(key, value) {
    if (this.lentUniforms[key]) {
      this.lentUniforms[key].value = value;
    } else if (this.holoUniforms[key]) {
      this.holoUniforms[key].value = value;
    }
  }

  setAngleDegrees(deg) {
    if (this._recordAnim) return;
    this.auto = false;
    this.targetY = THREE.MathUtils.degToRad(deg);
    this.rotationY = normalizeAngleNear(this.rotationY, this.targetY);
    this._emitState();
  }

  setZoom(zoomFactor) {
    if (this._recordAnim) return;
    this.targetZoom = THREE.MathUtils.clamp(Number(zoomFactor) || 1.0, 0.5, 2.0);
    this._updateCameraFov();
    this._emitState();
  }

  setAuto(value) {
    if (this._recordAnim) return;
    this.auto = Boolean(value);
    this._emitState();
  }

  resetView() {
    if (this._recordAnim) return;
    this.auto = false;
    this.targetZoom = 1.0;
    this.targetPanX = 0;
    this.targetPanY = 0;
    this.targetX = this.mode === 'lenticular' ? 0 : 0.04;
    this.targetY = this.mode === 'lenticular' ? 0 : -0.18;
    this.rotationY = normalizeAngleNear(this.rotationY, this.targetY);
    this._updateCameraFov();
    this._emitState();
  }

  capturePNG(filename = 'holofy-card.png') {
    return captureFrontalPNG(this, filename);
  }

  recordShowcaseVideo(baseName = 'holofy-card') {
    return recordCardShowcaseVideo(this, baseName);
  }

  recordShowcaseGIF(baseName = 'holofy-card', onProgress = null) {
    return recordCardShowcaseGIF(this, baseName, onProgress);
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
    if (this._recordAnim) return;
    const w = this.stageEl.clientWidth;
    const h = this.stageEl.clientHeight;
    if (!w || !h) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (this.renderer.getPixelRatio() !== dpr) {
      this.renderer.setPixelRatio(dpr);
      this.composer.setPixelRatio(dpr);
    }
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this._updateCameraFov();
  }

  _bindInteractions() {
    this._unbindInput = bindStageInteractions(this);
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    this.renderer.setAnimationLoop(null);
    this.resizeObserver?.disconnect();
    this._unbindInput?.();
    if (this._onVisibilityChange) {
      document.removeEventListener('visibilitychange', this._onVisibilityChange);
    }
    if (this._mq && this._onMotionChange) {
      this._mq.removeEventListener?.('change', this._onMotionChange);
    }
    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this._onContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this._onContextRestored);
    }

    if (this.root) this.scene.remove(this.root);
    const seenGeom = new Set();
    Object.values(this.meshes || {}).forEach((m) => {
      if (m?.geometry && !seenGeom.has(m.geometry)) {
        seenGeom.add(m.geometry);
        m.geometry.dispose();
      }
    });
    Object.values(this.materials || {}).forEach((mat) => mat?.dispose?.());
    Object.values(this.textures || {}).forEach((tex) => tex?.dispose?.());
    this.paletteTexture?.dispose?.();
    this.backBgTexture?.dispose?.();
    this.bloomPass?.dispose?.();
    this.outputPass?.dispose?.();
    this.smaaPass?.dispose?.();
    this.composer?.dispose?.();
    this.renderer?.dispose?.();
    this.renderer?.domElement?.remove?.();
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
    if (!document.hidden || this._recordAnim) this.elapsed += dt;

    if (this._recordAnim?.type === 'gif') return;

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
    const bobOffset = (this._reducedMotion || this._recordAnim) ? 0 : Math.sin(this.elapsed * 1.4) * 0.04;
    this.root.position.set(this.panX, 0.28 + this.panY + bobOffset, 0);
    this.root.updateMatrixWorld(true);

    this.rootInverse.copy(this.root.matrixWorld).invert();

    this.holoUniforms.uView.value
      .copy(this.camera.position)
      .applyMatrix4(this.rootInverse)
      .normalize();

    this.composer.render();
  }
}
