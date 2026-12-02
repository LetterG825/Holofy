# 闪卡工坊 Holofy `v1.8.0`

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

基于 Three.js 与自定义 WebGL2 GLSL 着色器构建，无需后端服务器。在浏览器中即可完成图层合成、物理角度驱动光学微调、多画幅智能抠图适配、全解耦正背面版式设计、AI 配套图层元提示词生成，以及 100% 离线无损 HTML / 旋转视频 / 透明 PNG 本地导出。

---

## 实机预览

| 全息分层卡（纯黑舞台 · 物理全息与材质工作区） | 双图光栅卡（纯白舞台 · 双图折射与解耦版式） |
| :---: | :---: |
| ![全息分层卡预览](docs/preview-holo.png) | ![双图光栅卡预览](docs/preview-lenticular.png) |

---

## 核心特性

### 1. 纯净舞台、三重抗锯齿与物理光学驱动
- **黑白灰极简工坊与纯色舞台**：默认纯黑（`#000000`）深色舞台，支持一键切换纯白（`#FFFFFF`）浅色舞台；极简无干扰的黑白灰桌面工坊界面，优化首帧渲染路径，实现零抖动加载与沉浸式校色预览。
- **三重抗锯齿渲染管线**：实时结合 `8x MSAA`、`SMAA` 后处理与背面边线 `fwidth` 解析抗锯齿，边缘线条与细密光栅在任意缩放比例与倾角下均保持锐利平滑。
- **纯角度驱动物理光学**：全息衍射、星点折射、表层反光与双图光栅完全由真实观察角度物理驱动，静止时绝无虚假的定时闪烁；默认采用 `1.0 mm` 真实收藏卡物理厚度（支持 `0.2–2.4 mm` 精细调节）。

### 2. 双模式实时 3D 收藏卡引擎
- **全息分层卡（3D Holographic Layered Card）**
  - 由「背景层 + 透明主体层 + 可选线稿层」三层立体视差合成，支持「破框立体」与「窗内景深」两种空间层级，并支持从主体层一键自动提取线稿。
  - **12 种真实全息底纹 + 双层交错衍射**：涵盖平滑斜闪、放射光束、油膜虹彩、碎镜棱镜、宇宙星尘、激光微栅、不规则金箔、水波涟漪、棋盘格栅、旋涡星云、蜂巢晶格、烫金云纹；所有底纹均支持切换「单层衍射 / 双层交错」。
  - **10 种无缝循环色谱 + 交互式多色标渐变**：内置 10 套周期色谱，支持类 Photoshop 交互式多色标渐变条（点击新增色标、拖拽调位、独立选色、首尾无缝循环）。
  - **表层质感与反光彻底解耦**：6 种物理表面纹理（经典光面 / 精细拉丝 / 磨砂粒子 / 纸质哑光 / 指纹浮雕 / 斜纹碳纤）与 6 种独立表层反光（柔和面光 / 斜向灯带 / 双侧轮廓光 / 十字星芒 / 镀膜偏振 / 无反光）自由组合。
  - **23 套一站式工艺预设**：联动底纹、光栅层次、色谱、纹理、反光、切边与景深参数，并允许随时覆写任意单项数值。
- **双图光栅卡（Dual-Image Lenticular Card）**
  - 模拟真实柱面光栅片的多周期视角折射，在「形态 A」与「形态 B」两张完整卡面之间随角度连续往复切换。
  - 内置 6 套光栅工艺预设，可微调切换角度、过渡柔和度、光栅密度、表面光泽、全息强度、星点密度与轮廓辉光。

### 3. 四标签工作区与全解耦版式设计
工坊侧边栏清晰划分为 **`素材`** / **`材质`** / **`版式`** / **`提示词`** 四个工作区：
- **素材与多画幅智能适配**：支持 **垂直 / 水平** 方向与 **`1:1` / `2:3` / `3:4` / `9:16`** 四种画幅比例，切换后自动重建 3D 卡体几何、构图镜头与导出尺寸；自动扫描透明主体 PNG 的紧致边界与四边贴边特征，同步锁定主体与线稿 1:1 对齐；内置实时亮度、背景亮度、对比度与饱和度校正。
- **材质与实体切边**：集中调节全息/光栅光学参数、表层质感、立体景深，以及 6 种实体切边工艺（纯色金属、双色渐变、全息虹彩、拉丝镀铬、流动霓虹、锻打锤纹）与卡片物理厚度。
- **版式（正背面全解耦设计）**：
  - **字体与动态字重**：默认内置跨平台系统字体（100% 离线零外链），桌面端 Chrome / Edge 103+ 支持一键读取本机全部安装字体与动态字重匹配，移动端固定使用默认系统字体。
  - **正面设计彻底解耦**：`正面边框`（8 种边框样式）+ `边框强调色`、`稀有度样式`（5 种徽章样式）+ `稀有度颜色`、`编号` + `编号颜色`、以及正面标题与副标题颜色全部独立配置，统一使用紧凑色卡与内联 HSV 色盘交互。
  - **背面设计完整可定制**：独立配置背面字体/字重、背面顶部文字与说明文字及各自颜色、7 种背面徽章（含自定义图片上传）、3 种背面底纹（星轨暗纹 / 几何菱格 / 纯色哑光）与自定义背面底色。

### 4. 四套独立深度 AI 元提示词工作流
- 在 **`提示词`** 标签下，针对 **`全息分层卡 / 双图光栅卡`** × **`已有主体图 / 仅文字构思`** 提供 **4 套完全独立、深度定制的中文生产级元提示词**。
- 不绑定固定画幅比例、不限定特定视觉画风（写实摄影、3D 渲染、CG、手绘、水墨等皆可自由发挥）；严格约束 **全画幅满版出血构图（Full-Bleed Edge-to-Edge）**，杜绝生硬黑边/白边/相框裁切；各分步提示词 100% 独立自包含，彻底消除跨步骤提示词污染与背景误绘前景主体的问题。

### 5. 本地离线导出
- **独立交互网页（HTML）**：100% 离线单文件封装，所有卡面图层均采用 **无损 PNG Base64** 内嵌；内置动态加载进度条与 60FPS 流畅度优化管线，断网可直接打开运行；默认纯黑舞台，支持深浅色背景切换、左键 360° 旋转、右键平移、滚轮缩放，并自带 2 圈 360° 旋转视频录制（MP4 / WebM）与透明圆角 PNG 导出功能。
- **旋转展示视频（MP4 / WebM）**：一键录制 2 圈 360° 自动旋转展示视频，便于社交平台直接分享。
- **透明卡面（PNG）**：按当前正反朝向导出高清透明圆角卡面。

---

## 快速开始

### 环境要求
- Node.js >= 18
- 现代桌面或移动浏览器（支持 WebGL2；一键读取本机全部字体建议使用 Chrome / Edge 103+）

### Windows 一键启动（推荐）
从 GitHub 下载 Release 源码压缩包并解压后，直接双击项目根目录的 **`启动闪卡工坊.bat`** 即可运行：
- 通过 `.gitattributes` 保障 `.bat` 文件在 Git 仓库与 GitHub Release ZIP 中始终维持标准 Windows CRLF 换行，杜绝乱码与解析中断。
- 自动检测系统 Node.js 环境；首次运行若未安装依赖，将自动执行 `npm install` 并在完成后自动打开浏览器访问 `http://127.0.0.1:5173/`。

### 命令行运行（macOS / Linux / Windows）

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
- **鼠标左键拖拽**：360° 自由旋转查看正反面、实体切边与全息流光
- **鼠标右键拖拽**：上下左右自由平移卡片位置
- **鼠标滚轮（画布）**：50%–200% 平滑缩放
- **鼠标滚轮（聚焦下拉框）**：快速循环切换选项
- **`R` 键**：重置默认视角、位置与缩放
- **`空格` 键**：切换自动旋转展示

---

## 项目结构

```text
Holofy/
├── index.html                  # 主页面结构与四标签工坊面板
├── package.json                # 项目元信息、依赖与脚本
├── vite.config.js              # Vite 构建配置
├── 启动闪卡工坊.bat             # Windows 一键检测依赖并启动脚本（CRLF）
├── .gitattributes              # 保障 Windows 脚本 CRLF 换行配置
├── LICENSE                     # MIT 开源协议
├── docs/                       # README 最新实机预览截图
├── public/
│   └── presets/                # 默认内置全息三层与双图光栅示例素材
└── src/
    ├── main.js                 # 应用入口与状态编排
    ├── style.css               # 样式入口
    ├── canvas/                 # 2D 画布合成（边框、正背面排版、抠图边缘分析、线稿提取）
    ├── config/                 # 预设配置、动态画幅计算、四套独立 AI 元提示词模板
    ├── engine/                 # Three.js 渲染管线（8x MSAA + SMAA）、几何体、交互与录屏导出
    ├── export/                 # 100% 离线无损独立 HTML 导出器与精简运行时
    ├── shaders/                # 全息、光栅、切边与背面（fwidth AA）GLSL 着色器
    ├── styles/                 # 黑白灰极简主题变量、舞台、侧边栏与控件样式
    └── ui/                     # 内联色盘、渐变编辑器、系统默认/本机字体、自定义下拉与上传管理
```

---

## 灵感来源与致谢

- 感谢小红书博主 **@乌托邦的香蕉** 分享的 3D 全息闪卡原始实现思路与制作教程，为整个闪卡制作工作流奠定了关键的技术启发。
- 感谢 [@EverettFish](https://github.com/EverettFish) 的开源项目 **[EverettFish/holo-card-studio](https://github.com/EverettFish/holo-card-studio)** 带来的核心创意灵感。在此基础上，`闪卡工坊 Holofy` 面向真实收藏卡物理光学与纯前端桌面级交互进行了彻底重构与扩展，包括三重抗锯齿渲染管线、纯角度驱动多周期全息与双层交错衍射着色器、多周期双图光栅引擎、多画幅智能抠图对齐、全解耦正背面版式与无损离线 HTML 导出。
- 感谢 **[Three.js](https://threejs.org/)** 与 **[Vite](https://vite.dev/)** 开源生态提供的高性能实时渲染与前端构建支持。

---

## License

MIT © [@Letter_G](https://github.com/LetterG825)

> **内置预设素材说明**：`public/presets/` 目录下的默认全息分层与双图光栅示例图片仅作本地功能演示与光学效果预览使用；如需用于商业发行或公开分发作品，请替换为您自有版权或合规授权的素材。
