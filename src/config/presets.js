/**
 * Curated Holographic & Lenticular Presets and Unified Color Swatch Palettes.
 */

export const COLOR_SWATCHES = {
  accent: [
    ['#F5D487', '鎏金'],
    ['#F4A7B9', '玫瑰金'],
    ['#6CE5FF', '青蓝'],
    ['#E2E8F0', '冷银'],
    ['#FF5E5B', '朱红'],
    ['#C084FC', '紫晶'],
    ['#5EEAD4', '翡翠青'],
    ['#FBBF24', '琥珀']
  ],
  backAccent: [
    ['#F5D487', '鎏金'],
    ['#F4A7B9', '玫瑰金'],
    ['#6CE5FF', '青蓝'],
    ['#E2E8F0', '冷银'],
    ['#FF5E5B', '朱红'],
    ['#C084FC', '紫晶'],
    ['#5EEAD4', '翡翠青'],
    ['#FBBF24', '琥珀']
  ],
  back: [
    ['#0C1220', '深空蓝'],
    ['#121215', '曜石黑'],
    ['#2A0C16', '暗酒红'],
    ['#0B241A', '祖母绿'],
    ['#1E1633', '星夜紫'],
    ['#1A2639', '藏青'],
    ['#3B2A1E', '古铜棕'],
    ['#F2EBE1', '宣纸白']
  ],
  edge1: [
    ['#C9A65D', '鎏金'],
    ['#D0D8E4', '冷铂银'],
    ['#1B202C', '黑曜石'],
    ['#D49A9B', '玫瑰金'],
    ['#00F0FF', '电光青'],
    ['#F5D487', '浅金'],
    ['#E11D48', '赤红'],
    ['#5EEAD4', '翡翠青']
  ],
  edge2: [
    ['#8C5B18', '暗金'],
    ['#64748B', '深银灰'],
    ['#D4AF37', '纯金'],
    ['#FF2A85', '品红'],
    ['#C084FC', '紫罗兰'],
    ['#0EA5E9', '冰蓝'],
    ['#111827', '墨黑'],
    ['#FDE68A', '浅金']
  ],
  gradStop: [
    ['#FF6B8B', '玫红'],
    ['#FFD966', '鎏金'],
    ['#5EEAD4', '冰青'],
    ['#60A5FA', '星蓝'],
    ['#A78BFA', '暮紫'],
    ['#F97316', '熔橙'],
    ['#F8FAFC', '珠光白'],
    ['#E11D48', '绯红']
  ],
  text: [
    ['#FFFFFF', '纯白'],
    ['#F5D487', '鎏金'],
    ['#F5B971', '暖琥珀'],
    ['#EBF0FA', '银白'],
    ['#6CE5FF', '冰青'],
    ['#F4A7B9', '樱粉'],
    ['#FF5E5B', '朱红'],
    ['#161B26', '墨黑']
  ],
  tcgBg: [
    ['#0D121F', '深空曜石'],
    ['#151519', '哑光墨黑'],
    ['#28101A', '暗绯酒红'],
    ['#0C221C', '深翡翠'],
    ['#1C1532', '暮影深紫'],
    ['#2D2118', '古铜深褐'],
    ['#F3EBDC', '羊皮宣纸'],
    ['#EFF4FA', '冰霜浅银']
  ],
  tcgAttr: [
    ['#D83F31', '炎 · 绯红'],
    ['#1D7BE0', '水 · 海蓝'],
    ['#29A86A', '风 · 翠绿'],
    ['#C58332', '地 · 琥珀'],
    ['#E8B838', '光 · 圣金'],
    ['#7D3EE2', '暗 · 深紫'],
    ['#D99B1E', '神 · 鎏金'],
    ['#52627A', '钢 · 钛灰']
  ]
};

export const GRADIENT_SWATCHES = [
  ['linear-gradient(135deg, #FFF3B0 0%, #F5B971 52%, #B6762A 100%)', '鎏金流光'],
  ['linear-gradient(135deg, #FBCFE8 0%, #F472B6 52%, #A855F7 100%)', '樱粉暮紫'],
  ['linear-gradient(135deg, #E0F2FE 0%, #6CE5FF 50%, #3B82F6 100%)', '冰蓝极光'],
  ['linear-gradient(135deg, #00F0FF 0%, #C084FC 50%, #FF2A85 100%)', '赛博霓虹'],
  ['linear-gradient(135deg, #F8FAFC 0%, #CBD5E1 52%, #64748B 100%)', '冷铂拉丝'],
  ['linear-gradient(135deg, #FDE68A 0%, #F97316 52%, #DC2626 100%)', '烈焰熔金'],
  ['linear-gradient(135deg, #A7F3D0 0%, #5EEAD4 50%, #0EA5E9 100%)', '翡翠星海'],
  ['linear-gradient(180deg, #1E293B 0%, #0F172A 55%, #020617 100%)', '深空黑曜']
];

export const COLOR_TITLES = {
  accent: '选择边框强调色',
  backAccent: '选择背面边框颜色',
  back: '选择背面底色',
  edge1: '选择切边主色',
  edge2: '选择切边辅色',
  gradStop: '选择渐变色标',
  titleColor: '选择正面标题颜色',
  subtitleColor: '选择正面副标题颜色',
  rarityColor: '选择稀有度颜色',
  editionColor: '选择编号颜色',
  backHeaderColor: '选择背面顶部文字颜色',
  backNoteColor: '选择背面文字颜色',
  tcgBg: '选择文字底板颜色',
  tcgAttr: '选择属性球颜色'
};

export const COLOR_TRIGGERS = {
  accent: 'color-trigger-bar',
  backAccent: 'back-accent-trigger-bar',
  back: 'back-color-trigger-bar',
  edge1: 'edge-color1-trigger-bar',
  edge2: 'edge-color2-trigger-bar',
  gradStop: 'grad-stop-trigger-bar',
  titleColor: 'title-color-trigger-bar',
  subtitleColor: 'subtitle-color-trigger-bar',
  rarityColor: 'rarity-color-trigger-bar',
  editionColor: 'edition-color-trigger-bar',
  backHeaderColor: 'back-header-color-trigger-bar',
  backNoteColor: 'back-note-color-trigger-bar',
  tcgBg: 'tcg-bg-color-trigger-bar',
  tcgAttr: 'tcg-attr-color-trigger-bar'
};

// 25 Physically-Calibrated Holographic Craft Presets (all parameters incl. breakout, dualLayer & backPattern synced)
export const HOLO_PRESETS = {
  standard:    { breakout: 1, dualLayer: 0, pattern: 0,  palette: 0, glareStyle: 1, uPatternAlpha: 0.68, uPaletteAlpha: 0.85, uLineGlow: 0.00, uTexAlpha: 0.60, uGlare: 0.42, uEdgeSweep: 0.50, uDepth: 0.42, uBgDepth: -0.26, tex: 0, edgeMode: 0, edge1: '#C9A65D', edge2: '#8C5B18', backPattern: 0 },
  spotfoil:    { breakout: 1, dualLayer: 0, pattern: 12, palette: 0, glareStyle: 2, uPatternAlpha: 0.96, uPaletteAlpha: 0.95, uLineGlow: 0.36, uTexAlpha: 0.56, uGlare: 0.24, uEdgeSweep: 1.32, uDepth: 0.48, uBgDepth: -0.30, tex: 3, edgeMode: 2, edge1: '#1B202C', edge2: '#D4AF37', backPattern: 6 },
  silk:        { breakout: 1, dualLayer: 0, pattern: 0,  palette: 4, glareStyle: 0, uPatternAlpha: 0.42, uPaletteAlpha: 0.76, uLineGlow: 0.00, uTexAlpha: 1.10, uGlare: 0.62, uEdgeSweep: 0.84, uDepth: 0.46, uBgDepth: -0.28, tex: 6, edgeMode: 3, edge1: '#E2E8F0', edge2: '#94A3B8', backPattern: 3 },
  sunburst:    { breakout: 1, dualLayer: 1, pattern: 10, palette: 0, glareStyle: 0, uPatternAlpha: 0.84, uPaletteAlpha: 0.90, uLineGlow: 0.00, uTexAlpha: 0.72, uGlare: 0.44, uEdgeSweep: 0.78, uDepth: 0.52, uBgDepth: -0.34, tex: 0, edgeMode: 1, edge1: '#F5D487', edge2: '#C9A65D', backPattern: 0 },
  crimson:     { breakout: 1, dualLayer: 1, pattern: 10, palette: 9, glareStyle: 2, uPatternAlpha: 0.82, uPaletteAlpha: 0.92, uLineGlow: 0.00, uTexAlpha: 0.70, uGlare: 0.48, uEdgeSweep: 0.92, uDepth: 0.54, uBgDepth: -0.34, tex: 1, edgeMode: 1, edge1: '#E5B874', edge2: '#7F1D1D', backPattern: 6 },
  champagne:   { breakout: 0, dualLayer: 0, pattern: 0,  palette: 8, glareStyle: 0, uPatternAlpha: 0.64, uPaletteAlpha: 0.78, uLineGlow: 0.00, uTexAlpha: 0.76, uGlare: 0.52, uEdgeSweep: 0.68, uDepth: 0.44, uBgDepth: -0.28, tex: 2, edgeMode: 1, edge1: '#F5D5CB', edge2: '#B98474', backPattern: 3 },
  gunmetal:    { breakout: 1, dualLayer: 1, pattern: 3,  palette: 9, glareStyle: 2, uPatternAlpha: 0.76, uPaletteAlpha: 0.72, uLineGlow: 0.00, uTexAlpha: 0.78, uGlare: 0.60, uEdgeSweep: 0.95, uDepth: 0.50, uBgDepth: -0.32, tex: 1, edgeMode: 3, edge1: '#94A3B8', edge2: '#1E293B', backPattern: 1 },
  liquidgold:  { breakout: 1, dualLayer: 1, pattern: 11, palette: 1, glareStyle: 0, uPatternAlpha: 0.80, uPaletteAlpha: 0.94, uLineGlow: 0.00, uTexAlpha: 0.78, uGlare: 0.48, uEdgeSweep: 1.05, uDepth: 0.48, uBgDepth: -0.30, tex: 1, edgeMode: 1, edge1: '#FDE68A', edge2: '#A16207', backPattern: 3 },
  oilslick:    { breakout: 1, dualLayer: 1, pattern: 11, palette: 2, glareStyle: 4, uPatternAlpha: 0.86, uPaletteAlpha: 0.95, uLineGlow: 0.00, uTexAlpha: 0.80, uGlare: 0.62, uEdgeSweep: 0.90, uDepth: 0.52, uBgDepth: -0.34, tex: 0, edgeMode: 2, edge1: '#6CE5FF', edge2: '#C084FC', backPattern: 3 },
  glacier:     { breakout: 0, dualLayer: 0, pattern: 2,  palette: 3, glareStyle: 1, uPatternAlpha: 0.78, uPaletteAlpha: 0.28, uLineGlow: 0.00, uTexAlpha: 0.82, uGlare: 0.58, uEdgeSweep: 0.76, uDepth: 0.46, uBgDepth: -0.30, tex: 2, edgeMode: 3, edge1: '#E0F2FE', edge2: '#7DD3FC', backPattern: 4 },
  deep3d:      { breakout: 1, dualLayer: 0, pattern: 0, palette: 4, glareStyle: 0, uPatternAlpha: 0.56, uPaletteAlpha: 0.52, uLineGlow: 0.00, uTexAlpha: 0.68, uGlare: 0.48, uEdgeSweep: 0.55, uDepth: 0.86, uBgDepth: -0.58, tex: 0, edgeMode: 3, edge1: '#D0D8E4', edge2: '#64748B', backPattern: 0 },
  prism:       { breakout: 1, dualLayer: 1, pattern: 1, palette: 0, glareStyle: 1, uPatternAlpha: 0.86, uPaletteAlpha: 0.88, uLineGlow: 0.00, uTexAlpha: 0.76, uGlare: 0.48, uEdgeSweep: 0.82, uDepth: 0.46, uBgDepth: -0.28, tex: 1, edgeMode: 2, edge1: '#C9A65D', edge2: '#6CE5FF', backPattern: 4 },
  starfield:   { breakout: 1, dualLayer: 1, pattern: 2, palette: 3, glareStyle: 3, uPatternAlpha: 0.96, uPaletteAlpha: 0.84, uLineGlow: 0.00, uTexAlpha: 0.64, uGlare: 0.46, uEdgeSweep: 0.72, uDepth: 0.44, uBgDepth: -0.32, tex: 2, edgeMode: 1, edge1: '#6CE5FF', edge2: '#C084FC', backPattern: 5 },
  gilded:      { breakout: 1, dualLayer: 0, pattern: 0, palette: 1, glareStyle: 0, uPatternAlpha: 0.76, uPaletteAlpha: 0.92, uLineGlow: 0.00, uTexAlpha: 0.74, uGlare: 0.44, uEdgeSweep: 1.08, uDepth: 0.50, uBgDepth: -0.28, tex: 0, edgeMode: 1, edge1: '#F5D487', edge2: '#9E6B24', backPattern: 1 },
  cyber:       { breakout: 1, dualLayer: 1, pattern: 3, palette: 2, glareStyle: 4, uPatternAlpha: 0.88, uPaletteAlpha: 0.95, uLineGlow: 0.00, uTexAlpha: 0.80, uGlare: 0.64, uEdgeSweep: 1.02, uDepth: 0.56, uBgDepth: -0.36, tex: 1, edgeMode: 4, edge1: '#00F0FF', edge2: '#FF2A85', backPattern: 1 },
  fingerprint: { breakout: 1, dualLayer: 1, pattern: 5, palette: 0, glareStyle: 1, uPatternAlpha: 0.82, uPaletteAlpha: 0.86, uLineGlow: 0.00, uTexAlpha: 0.88, uGlare: 0.44, uEdgeSweep: 0.82, uDepth: 0.48, uBgDepth: -0.30, tex: 4, edgeMode: 2, edge1: '#F5D487', edge2: '#6CE5FF', backPattern: 0 },
  tide:        { breakout: 0, dualLayer: 0, pattern: 5, palette: 3, glareStyle: 0, uPatternAlpha: 0.78, uPaletteAlpha: 0.85, uLineGlow: 0.00, uTexAlpha: 0.74, uGlare: 0.48, uEdgeSweep: 0.74, uDepth: 0.52, uBgDepth: -0.34, tex: 0, edgeMode: 1, edge1: '#5EEAD4', edge2: '#2563EB', backPattern: 3 },
  mosaic:      { breakout: 0, dualLayer: 1, pattern: 6, palette: 0, glareStyle: 2, uPatternAlpha: 0.84, uPaletteAlpha: 0.88, uLineGlow: 0.00, uTexAlpha: 0.78, uGlare: 0.48, uEdgeSweep: 0.80, uDepth: 0.44, uBgDepth: -0.26, tex: 2, edgeMode: 2, edge1: '#C9A65D', edge2: '#F472B6', backPattern: 1 },
  vortex:      { breakout: 1, dualLayer: 1, pattern: 7, palette: 7, glareStyle: 2, uPatternAlpha: 0.86, uPaletteAlpha: 0.90, uLineGlow: 0.00, uTexAlpha: 0.74, uGlare: 0.58, uEdgeSweep: 0.96, uDepth: 0.54, uBgDepth: -0.36, tex: 0, edgeMode: 4, edge1: '#C084FC', edge2: '#FF4F9A', backPattern: 0 },
  honeycomb:   { breakout: 1, dualLayer: 1, pattern: 8, palette: 2, glareStyle: 2, uPatternAlpha: 0.82, uPaletteAlpha: 0.88, uLineGlow: 0.00, uTexAlpha: 0.86, uGlare: 0.54, uEdgeSweep: 0.96, uDepth: 0.54, uBgDepth: -0.36, tex: 5, edgeMode: 3, edge1: '#6CE5FF', edge2: '#1E293B', backPattern: 1 },
  magma:       { breakout: 1, dualLayer: 1, pattern: 4, palette: 5, glareStyle: 3, uPatternAlpha: 0.86, uPaletteAlpha: 0.94, uLineGlow: 0.00, uTexAlpha: 0.76, uGlare: 0.52, uEdgeSweep: 1.08, uDepth: 0.52, uBgDepth: -0.32, tex: 4, edgeMode: 5, edge1: '#F97316', edge2: '#7C2D12', backPattern: 5 },
  jade:        { breakout: 0, dualLayer: 0, pattern: 9, palette: 6, glareStyle: 0, uPatternAlpha: 0.74, uPaletteAlpha: 0.84, uLineGlow: 0.00, uTexAlpha: 0.56, uGlare: 0.38, uEdgeSweep: 0.76, uDepth: 0.46, uBgDepth: -0.28, tex: 3, edgeMode: 1, edge1: '#5EEAD4', edge2: '#C9A65D', backPattern: 3 },
  ink:         { breakout: 0, dualLayer: 0, pattern: 4, palette: 1, glareStyle: 5, uPatternAlpha: 0.58, uPaletteAlpha: 0.90, uLineGlow: 0.00, uTexAlpha: 0.52, uGlare: 0.00, uEdgeSweep: 0.24, uDepth: 0.34, uBgDepth: -0.20, tex: 3, edgeMode: 5, edge1: '#B8934A', edge2: '#6B4F1D', backPattern: 2 },
  obsidian:    { breakout: 1, dualLayer: 1, pattern: 4, palette: 1, glareStyle: 3, uPatternAlpha: 0.78, uPaletteAlpha: 0.92, uLineGlow: 0.00, uTexAlpha: 0.72, uGlare: 0.42, uEdgeSweep: 1.15, uDepth: 0.54, uBgDepth: -0.34, tex: 2, edgeMode: 5, edge1: '#D4AF37', edge2: '#1B202C', backPattern: 6 },
  raw:         { breakout: 0, dualLayer: 0, pattern: 0, palette: 0, glareStyle: 5, uPatternAlpha: 0.00, uPaletteAlpha: 0.00, uLineGlow: 0.00, uTexAlpha: 0.22, uGlare: 0.00, uEdgeSweep: 0.00, uDepth: 0.45, uBgDepth: -0.26, tex: 3, edgeMode: 0, edge1: '#2B3140', edge2: '#111827', backPattern: 2 }
};

export const LENT_PRESETS = {
  standard: { uFlip: 24, uSoft: 0.24, uPitch: 72,  uGlow: 0.00, pattern: 0, palette: 0, dualLayer: 0, uPatternAlpha: 0.48, uPaletteAlpha: 0.80, tex: 0, glareStyle: 1, uTexAlpha: 0.50, uGlare: 0.38, uEdgeSweep: 0.45, backPattern: 0 },
  smooth:   { uFlip: 30, uSoft: 0.44, uPitch: 48,  uGlow: 0.00, pattern: 0, palette: 8, dualLayer: 0, uPatternAlpha: 0.36, uPaletteAlpha: 0.72, tex: 0, glareStyle: 0, uTexAlpha: 0.42, uGlare: 0.36, uEdgeSweep: 0.35, backPattern: 3 },
  sparkle:  { uFlip: 22, uSoft: 0.24, uPitch: 78,  uGlow: 0.45, pattern: 2, palette: 3, dualLayer: 1, uPatternAlpha: 0.88, uPaletteAlpha: 0.85, tex: 2, glareStyle: 3, uTexAlpha: 0.68, uGlare: 0.48, uEdgeSweep: 0.65, backPattern: 5 },
  sharp:    { uFlip: 15, uSoft: 0.14, uPitch: 88,  uGlow: 0.20, pattern: 3, palette: 2, dualLayer: 0, uPatternAlpha: 0.42, uPaletteAlpha: 0.82, tex: 1, glareStyle: 2, uTexAlpha: 0.58, uGlare: 0.44, uEdgeSweep: 0.60, backPattern: 1 },
  fine:     { uFlip: 24, uSoft: 0.22, uPitch: 128, uGlow: 0.35, pattern: 1, palette: 0, dualLayer: 1, uPatternAlpha: 0.68, uPaletteAlpha: 0.86, tex: 1, glareStyle: 4, uTexAlpha: 0.72, uGlare: 0.52, uEdgeSweep: 0.72, backPattern: 4 },
  clean:    { uFlip: 24, uSoft: 0.24, uPitch: 72,  uGlow: 0.00, pattern: 0, palette: 0, dualLayer: 0, uPatternAlpha: 0.00, uPaletteAlpha: 0.00, tex: 0, glareStyle: 5, uTexAlpha: 0.00, uGlare: 0.00, uEdgeSweep: 0.00, backPattern: 2 }
};
