# 闪卡工坊 Holofy `v1.4.0`

<p>
  <a href="https://github.com/LetterG825"><img src="https://img.shields.io/badge/by-Letter__G-c99738?style=flat&logo=github&logoColor=f5d487&labelColor=181c28" alt="by Letter_G" /></a>
  <a href="https://github.com/LetterG825/Holofy/releases"><img src="https://img.shields.io/github/v/release/LetterG825/Holofy?style=flat&color=2b7de9&label=Release" alt="GitHub Release" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/LetterG825/Holofy?style=flat&color=16a34a&label=License" alt="MIT License" /></a>
  <a href="https://threejs.org/"><img src="https://img.shields.io/badge/Three.js-0.175-181c28?style=flat&logo=threedotjs&logoColor=ffffff" alt="Three.js" /></a>
  <a href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite-6-646CFF?style=flat&logo=vite&logoColor=ffffff" alt="Vite" /></a>
  <img src="https://img.shields.io/badge/WebGL2-GLSL%20Shaders-990000?style=flat&logo=webgl&logoColor=ffffff" alt="WebGL2" />
  <a href="https://github.com/LetterG825/Holofy/stargazers"><img src="https://img.shields.io/github/stars/LetterG825/Holofy?style=flat&color=d97706&label=Stars" alt="GitHub Stars" /></a>
</p>

> 纯前端实时 3D 全息分层卡与双图光栅收藏卡制作工坊 · **by @Letter_G**

基于 Three.js 与自定义 WebGL 着色器构建，无需后端服务器，打开浏览器即可完成图层合成、高灵敏真实光学工艺微调、多语种免版税/本机字体排版、多画幅抠图智能适配，以及 USDZ / GLB / HTML / PNG / 视频 / JSON 全格式本地导出。

---

## 实机预览

| 全息分层卡（浅色工坊 · 彩虹放射双层交错） | 双图光栅卡（深色工坊 · 字体字重与色卡编辑） |
| :---: | :---: |
| ![全息分层卡预览](docs/preview-holo.png) | ![双图光栅卡预览](docs/preview-lenticular.png) |

---

## 核心特性

### 1. 双模式实时 3D 收藏卡引擎
- **全息分层卡（3D Holographic Layered Card）**
  - 由「背景层 + 透明主体层 + 可选线稿层」三层立体视差合成，支持「破框立体」与「窗内景深」两种空间层级。
  - **高灵敏全角度光学流转**：任意方向旋转 90° 可触发 2 次以上完整箔面光束与光谱流转，并结合奈奎斯特频域抗摩尔纹滤波，任意缩放与倾角下均保持锐利清晰。
  - **12 种真实世界全息底纹**：平滑斜闪、放射光束、油膜虹彩、碎镜棱镜、宇宙星尘、激光微栅、不规则金箔、水波涟漪、棋盘格栅、旋涡星云、蜂巢晶格、烫金云纹。
  - **通用「双层交错」光栅层次**：所有 12 种全息底纹均可一键切换「单层衍射 / 双层交错」，倾斜时呈现两组互补错位光栅结构交替显隐（放射光束下为双组交错射线律动）。
  - **10 种无缝循环光谱 + 多色标自定义渐变**：内置 10 套周期色谱，并支持类 Photoshop 交互式多色标渐变条（点击新增色标、拖拽位置、独立选色、首尾无缝循环）。
  - **表层质感与反光彻底解耦**：6 种物理表面纹理（经典光面 / 精细拉丝 / 磨砂粒子 / 纸质哑光 / 指纹浮雕 / 斜纹碳纤）与 6 种独立表层反光（柔和面光 / 斜向灯带 / 双侧轮廓光 / 十字星芒 / 镀膜偏振 / 无反光）自由搭配。
  - **23 套一站式工艺预设**：联动底纹、光栅层次、色谱、纹理、反光、切边与景深层级，随时支持任意单项参数自由覆写。
- **双图光栅卡（Dual-Image Lenticular Card）**
  - 模拟真实柱面光栅片的多周期视角折射，持续拖动或自动旋转时在「形态 A」与「形态 B」之间连续往复切换。
  - 内置 6 套光栅工艺预设，可精细调节切换角度、过渡柔和度、光栅密度、表面光泽、全息强度、星点密度与轮廓辉光。

### 2. 多画幅比例与抠图透明边缘智能适配
- 支持 **垂直 / 水平** 两个方向与 **`1:1` / `2:3` / `3:4` / `9:16`** 四种画幅比例，切换后自动重建 3D 卡体几何、镜头构图、全息底纹比例、正反面边框及所有导出尺寸。
- 单卡模式下自动扫描透明主体 PNG 的紧致边界与四边贴边特征（如半身底边裁切、全身悬空构图），智能计算最佳位置与缩放，并将同一变换矩阵同步锁定到线稿层，保证任意画幅下 1:1 精确对齐。

### 3. 全球免版税字体、字重控制与统一色卡系统
- **6 款全球免版税（SIL OFL）多语种默认字体**：覆盖中（简/繁）、英、日、韩文字，默认采用现代清爽的思源黑体，并提供思源宋体、圆润展示体、雅致人文体、东方书法体与几何科技体。
- **本机字体一键扫描与按需动态字重**：支持在 Chromium 浏览器中通过 Local Font Access API 读取全部本机已安装字体，下拉列表直接以对应字体预览文字效果；正背面字重下拉框按所选字体**实际可用字重**动态匹配显示，避免无效字重与伪粗体失真。
- **独立文本配色与统一两栏对齐色卡**：边框与徽章强调色、切边主辅色、背面底色，以及正面标题、正面副标题、背面顶部文字、背面文字全部采用居中两栏对齐的紧凑色卡（色块 + HEX 色号）与内联取色交互。
- **8 种版式边框、5 种稀有度样式与 6 种实体切边**：支持纯色金属、双色渐变、全息虹彩、拉丝镀铬、流动霓虹、锻打锤纹及 0.2mm–2.4mm 物理卡片厚度，正背面长文案自适应缩字防溢出。

### 4. AI 生图通用元提示词工作流
- 内置完全通用、无题材限定的中文元提示词生成器，覆盖「全息分层卡 / 双图光栅卡」×「已有主体图 / 仅文字构思」四种组合，可直接复制粘贴至任意多模态或文生图 AI 生成配套图层。

### 5. 全格式本地导出
- **HTML（100% 所见即所得）**：单文件独立交互网页，内嵌完整全息/光栅 GLSL 着色器与移动端陀螺仪倾斜交互。
- **MP4 / WebM（100% 所见即所得）**：2 圈 360° 自动旋转展示视频录屏，适合微信、小红书、抖音等社交平台直接分享。
- **USDZ**：Apple 3D / AR Quick Look 实体分层 PBR 模型（支持 iPhone / iPad / Mac 立体景深预览与 AR 摆放；受标准 PBR 格式所限不包含自定义全息彩虹衍射与光栅切图着色器）。
- **GLB**：标准 3D 立体分层 PBR 模型（支持清漆光泽与虹彩反射，适配 Windows 3D 查看器、Blender 与 Web 引擎）。
- **PNG**：按当前朝向导出的透明圆角高清卡面（正面或背面）。
- **JSON**：完整卡片参数配置文件。

---

## 快速开始

### 环境要求
- Node.js >= 18
- 现代桌面或移动浏览器（支持 WebGL2；一键读取全部本机字体建议使用 Chrome / Edge 103+）

### 安装与运行

```bash
# 安装依赖
npm install

# 启动本地开发服务器
npm run dev

# 生产环境构建
npm run build

# 预览生产构建结果
npm run preview
```

### 常用交互快捷键
- **鼠标左键拖拽**：360° 自由旋转查看正反面、切边与全息流光
- **鼠标滚轮（画布）**：50%–200% 平滑缩放
- **鼠标滚轮（聚焦下拉框）**：快速循环切换选项
- **`R` 键**：重置默认视角与缩放
- **`空格` 键**：切换自动旋转展示

---

## 项目结构

```text
Holofy/
├── index.html                  # 主页面结构与工坊面板
├── package.json                # 依赖与构建脚本
├── LICENSE                     # MIT 开源协议
├── docs/                       # README 实机预览截图
├── public/
│   └── presets/                # 默认内置全息三层与双图光栅示例素材
└── src/
    ├── main.js                 # 应用入口与状态编排
    ├── style.css               # 样式入口
    ├── canvas/                 # 2D 画布合成（边框、正背面排版、抠图边缘分析、线稿提取）
    ├── config/                 # 预设配置、动态画幅计算、通用元提示词模板
    ├── engine/                 # Three.js 场景引擎、几何体、交互与截图录屏
    ├── export/                 # GLB / USDZ / 单文件 HTML 导出器
    ├── shaders/                # 全息、光栅、切边与背面 GLSL 着色器
    ├── styles/                 # 主题变量、舞台、侧边栏与控件样式
    └── ui/                     # 内联色盘、渐变编辑器、免版税/本机字体、自定义下拉与上传管理
```

---

## 灵感来源与致谢

- 本项目的核心创意灵感源于 [@EverettFish](https://github.com/EverettFish) 的开源项目 **[EverettFish/holo-card-studio](https://github.com/EverettFish/holo-card-studio)**。在此基础上，`闪卡工坊 Holofy` 围绕真实世界收藏卡光学特性进行了重新架构与大幅扩展，包括高灵敏多周期全息与通用双层交错衍射着色器、多周期双图光栅模型、多画幅抠图边缘智能适配、全球免版税多语种与本机字体预览、多色标自定义渐变与桌面级工坊交互。
- 感谢 **[Three.js](https://threejs.org/)**、**[Vite](https://vite.dev/)** 以及 **Google Fonts（SIL OFL）** 开源生态提供的渲染、构建与字体支持。

---

## License

MIT © [@Letter_G](https://github.com/LetterG825)
