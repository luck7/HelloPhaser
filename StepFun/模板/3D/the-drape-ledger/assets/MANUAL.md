# The Drape Ledger · 素材接入手册

此包用于新建网页。source 下的 Blender 文件用于编辑原场景，scene 下的压缩网格用于浏览器显示。资产均以包根目录为基准。WebGL 采用 Z 向上，以米为单位。深度测试 LEQUAL。色彩贴图使用 RGB8、LINEAR 和 CLAMP_TO_EDGE。所有数值二进制均为小端序。

## 输入文件

| 文件 | 读取方法 |
| --- | --- |
| scene/atelier.mesh.gz | 解压一次 gzip。前 8 字节为两个 uint32，依次为顶点数、索引数。后随每顶点 12 字节，再接 uint32 三角索引。启用 OES_element_index_uint。 |
| 网格顶点记录 | 偏移 0 为三个 int16 毫米坐标，6 为 RGB 三个归一化 uint8，9 为一个原始 uint8 材质类别，10 为两个归一化 int8 八面体编码法线。材质 0 通常表面、1 织物、2 高光表面、3 透光表面。材质 3 从静态阴影绘制中剔除。 |
| scene/clusters.json | 每行依次为包围盒 minXYZ、maxXYZ、索引数。对同一索引缓冲累加偏移，按当前视锥裁剪。 |
| light/probes/view00.jpg 至 view31.jpg | 以数字编号对应 light/probes.json。每个 m 为四行四列，上传前转换为列主序。每像素深度权重和投影合成已写在 roomProgram 里。 |
| light/depth.la8.gz | 解压得到 3072 × 3840 × 2 字节，LUMINANCE_ALPHA，无 Y 翻转。每格 768 × 480，四列八行。用 NEAREST 采样，保留双字节深度。其他 JPEG 与 PNG 上传时翻转 Y。 |
| light/wide.jpg、overhead.jpg | 前者给布屑取色，后者是高位镜头颜色投影。两种视图都保留实际几何深度。 |
| book/cover-map.png、atlas.png | 书封 1024 × 2048，内页图集 4096 × 4096。上传后生成 mipmap，使用 LINEAR_MIPMAP_LINEAR。阅读界面用 cover-reader 和 plate-01 至 plate-08，每幅 1280 × 1792。 |
| fx/*.f32.gz | 已定型的可复用 GPU 顶点缓冲。解压后按 Float32Array 上传。shards 为布屑和羽毛，dust 为施法尘埃，solarDust 为浮尘，tears 为从印刷书面撕离的拼片，leaves 为纸页和书封，shadowLeaves 为低面数投影代理。具体布局见逐阶段 attrs。 |
| fx/room-hits.bin、lift-surfaces.bin | 用于重新编辑发射位置。前者每条 22 字节，为五个 float32（UV、世界 XYZ）和一个 uint16 表面编号。后者为连续 float32 世界 XYZ。直接使用现成顶点缓冲即可复现已定型分布。 |
| navigation/grid.u8、grid.json | 索引为 layer × nx × ny + j × nx + i。1 可行，0 阻挡。JSON 五个数为 x0、y0、格距、nx、ny。坐标映射到最近格。 |
| cameras/*.json | book-to-entry、orbit、overhead 的 m 为列主序的世界到裁剪空间矩阵。autoplay-960x600 为同一逻辑时钟以每秒 30 个样本记录的轨迹，含实际视点、视图矩阵、特效参考系和俯视标记。 |
| spec/content.json | 八张图版的标题、正文与标注，七个目的地和视线目标，原始顶点计数。 |

## 如何读取渲染记录

七个 spec 样本与 reference 中同名画面配对。time 为逻辑时间。passes 按调用次序排列，program 对应同名 .vert / .frag。着色器文本已包含公共函数，直接编译。attrs 中的 offset 与 stride 均以字节为单位。非数组属性使用 constant。uniforms 记录 WebGL 枚举和实际值，矩阵上传使用 transpose=false。samplers 下每项为纹理单元和素材 ID。probe00 等映射为 view00.jpg，screen 表示默认帧缓冲。

draws 每项为 [mode, firstOrByteOffset, count, indexed]。indexed 为真时绑定 sceneI，类型 UNSIGNED_INT，以字节为索引偏移；否则调用 drawArrays。sceneV 和 sceneI 来自同一个解压后的场景文件，其他 buffer 名均能对应 fx/ 下的文件。同一个 program 在单帧出现多次时，逐次应用状态。阴影 FBO 使用 RGBA8 与 DEPTH_COMPONENT16 渲染缓冲，尺寸 2048 × 2560；y 在 0 至 2047 的区域为静态场景，顶部左侧 512 × 512 区域为动态书页。分别启用 scissor 清成白色及深度 1。阴影通道关闭抖动和混合，主画面恢复抖动、清除深度。screen 的俯视清屏 RGB 为 (.075,.066,.055)，自由视角为 (.45,.49,.51)。

同时绑定六张最相关的投影，按“与相机距离 × .63 + 2.2 × (1 − 方向点积)”从小到大选择。缓存近期图片，已加载的优先。着色器负责剔除被遮挡的投影。着色器 roomProgram 的 cameras 数组传六个 mat4，eyes 数组传六个 vec4，第四个分量为探针编号。参考记录里的纹理状态对应截图瞬间。相机走动后重新排序并更新矩阵。静态阴影可约每 2.8 秒更新一次，飞页阴影在施法时每帧更新。普通阳光时钟与施法时钟分开，暂停页面时不累计隐藏时间。太阳入射方向为 normalize([1, .15+.015 sin(clock×.022), −.662+.008 sin(clock×.019)])。

## 摄像机与输入

入口脚底 (.82,−5.79,0)，眼高 1.62，yaw −.24，pitch −.052，纵向视场角 62°，近平面 .075，远平面 82。前向为 [sin(yaw)cos(pitch), cos(yaw)cos(pitch), sin(pitch)]。鼠标每像素约 .0044 弧度，步行 1.58 m/s，按 Shift 为 2.48 m/s。移动沿可通行格连续推进。楼梯从 y=−.80 开始，每 .276 m 进深升高 .17 m，跨层高度差低于 .24 m 才允许切换，y≥3.34 的上层平台标高 2.72 m。路径用两层网格搜索，后续简化只连接通行直线。目的地数据每行为 [英文名, x, y, layer, 视线目标 XYZ]。

书架交互中心为 (−.72,−2.18,1.15)。用 roomPick、bookPick 和 pickBox 缓冲实现点选，保留深度遮挡。拖动累计少于 5 CSS 像素才算点击。阅读入口在距离小于 2.28 m、视线方向与书方向点积大于 .42 时出现。手机摇杆与拖动环视可以同时使用。

自动镜头在 960 × 600 可直接插值轨迹样本，同一机位区间内插值，切镜边界按时间表精确切换并叠化 340 ms。其他尺寸应按原始机位重算投影。常规自动镜头横向缩放 sx=min(1.6/aspect,1.25)，纵向 sy=sx×aspect/1.6；这两个缩放作用于原始镜头矩阵的第一、第二行。俯视机位使用 overhead.json，画面高度取 min(屏高,屏宽/1.22)，垂直居中。在该视口中按 2048/1360 覆盖，缓慢放大约 1% 至 5.5%。轨迹中的 effectEye/effectF/effectR/effectU 是飞页使用的参考系，切俯视时保留它们。手动触发使用当前眼位、朝向书架的水平参考系；不把玩家平移到自动镜头的位置。

## 连续时间与绘制窗口

| 逻辑 t | 需要出现的画面 |
| --- | --- |
| 0 至 10.45 | 入口转向书封、书口光晕增强。手动施法从 6.1 开始。 |
| 10.45 至 19.05 | 第一段俯视，纸面逐块解体，螺旋向外扩展，满室碎布与羽毛。 |
| 19.05 至 25.72 | 回到书前，空中书页叠合并翻转。 |
| 25.72 至 29.8 | 第二段俯视，重组的书再次旋散。 |
| 29.8 至 40 | 近景图稿、炭化边缘、局部暖色亮边，房间和书架恢复，再返回玩家视点。 |

具体绘制窗口按 program 设置。书架上实体书在 t<13.8 或 t>35.4 绘制，空中纸页在 17<t<36.45 绘制。bookTear 两段为 (10.7,17.9)、(25.4,32.7)。shard 为 (9.5,37.3)，spark 为 (4.8,38.1)，正常日照浮尘为 t<12.5 或 t>35.8。书本 glow、透明度、归位及焦边曲线见对应 shader 和关键帧。世界空间维持相同曝光。声效可用 Web Audio 合成，施法阶段 t=12.5、18、25.9、33、36.3 对应 164.8、246.9、196、329.6、246.9 Hz 的短音与气流声，默认静音。

## 本地启动

新网页通过 HTTP 在本机读取素材。若采用 .gz 原始下载，服务端不要再标记 Content-Encoding gzip；也可以先检查响应的前两个字节，只有 1F 8B 才调用 DecompressionStream('gzip')。除浏览器与本地静态服务器外没有线上运行依赖。参考图记录的是相同视口下的视觉结果，设备字体、抗锯齿和纹理过滤会带来细微差异。
