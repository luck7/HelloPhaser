# Manhattan — Borough Atlas

## 构建

解压到本地目录，在该目录执行以下命令。需要 Node.js 18 或更高版本。生成后双击 site/index.html 即可浏览，网页运行不需要 Node.js 或联网。

```sh
node tools/build.mjs ./site
```

工具先检查素材的 SHA-256，再根据页面结构生成入口，并将 CSS、图标和脚本复制到 site/。重复构建时选用新的输出目录。只校验素材可运行 `node tools/build.mjs . --verify-only`。WorkBuddy 的完整指令见 PROMPT-zh.txt。

## 素材索引

| 路径 | 用途 |
| --- | --- |
| ui/layout.json、ui/style.css、ui/favicon.svg | 双语页面骨架、响应式排版、图标 |
| runtime/scene.js | 天际线、桥、江面与昼夜绘制 |
| runtime/blocks.js、runtime/evening.js | 五处街区、店铺、建筑、车辆与碰撞的原场景生成器 |
| runtime/materials.js、runtime/render3d.js | 材质图集、距离场招牌、玻璃和夜间照明、WebGL 与 Canvas 绘制 |
| runtime/walk.js、runtime/app.js | 漫游、双语文案、交互、时间及字幕动效 |
| models/*.glb | 五个可导入建模工具的街区静态几何，米制、Y 轴朝上。请保持与 textures/ 的相对位置 |
| models/cameras-and-lights.json | 各区入口相机、静态灯位、天空、边界与碰撞范围 |
| textures/atlas.png、textures/tiles/ | 全图集与独立材质 PNG。8×8 布局，每格 512×512，编号按从左到右、从上到下排列 |
| reference/sky-*.png | 1600×840 原画布的三档天光，不含网页文字、颗粒叠加或窗口裁切 |
| reference/street-*.png | 900×520、DPR 1 的五个街区 WebGL 入口视图 |

GLB保留静态建筑、街具、UV、法线与顶点色。完整效果由 runtime 控制，包括车辆、灯光、玻璃反射、招牌和碰撞。材质 PNG 可交给建模或美术软件使用；网页从同一套绘制规则生成材质，这样双击打开也可工作。

## 对照条件

- 天际线使用 `AtlasArt.panorama(ctx,t)`，t 依次设为 0、0.5、1。网页的滑杆对应 18:00、20:00、22:00。全屏网页还会根据窗口比例裁切原画。
- 街区使用 `AtlasWorld.build(i)`，i 从 0 至 4；相机采用该区 start，y 取 `AtlasWorld.eye(block,start.z)`，sceneTime 为 3，arrival 为 1。reference 中的 PNG 按这组参数渲染。
- 在同一浏览器、系统、可用字体、缩放、DPR 与视口下进行网页对比。动态帧需使用相同的时间和相机。字体栅格化、WebGL 驱动与系统字体差异会影响跨设备逐像素结果。
- 检查首页滑杆两端、手动暂停、滚动反转；逐个点击五个小图，测试前后移动、转向、触屏摇杆、重置、Esc 返回和焦点恢复；在“减少动态效果”下测试直接进出。
- 中文界面按苹方、微软雅黑、Noto Sans CJK SC 等系统无衬线字体回退；英文主标题沿用 Georgia。包内不附商业字体文件。

