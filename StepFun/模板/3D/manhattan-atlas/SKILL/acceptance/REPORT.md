# Manhattan — Borough Atlas 验收记录

## 结论

- 自动验收：**55 项通过，0 项失败，0 个控制台错误**。
- 构建校验：`node tools/build.mjs . --verify-only` → **Verified 89 assets.**
- 离线入口：`site/index.html` 通过 `file://` 直接打开，所有资源均为本地文件。
- 视觉对照：三张天际线与五张街区入口均通过阈值内比对，并已人工查看联系表。
- 功能：滚动反转、逐字标题、天光滑杆、播放/暂停、双语、五区实时 3D、展开/收回、Esc 中途退出、焦点恢复、键盘行走、拖动环顾、触屏摇杆、回到入口、减少动态效果均通过。

## 固定条件

- 浏览器：Chromium headless（Chrome 内核）
- 桌面视口：1600 × 900，DPR 1
- 街区参考：900 × 520，DPR 1
- 手机：390 × 844 竖屏、844 × 390 横屏，DPR 2，触摸模式
- 字体：系统可用字体；英文主标题 Georgia，中文按 `ui/style.css` 回退
- 场景时间：`sceneTime = 3`
- 到达状态：`arrival = 1`
- 相机：各区 `start`，`y = AtlasWorld.eye(block, start.z)`

## 视觉误差

平均绝对误差（MAE，0–255）越低越接近参考图。

| 参考图 | MAE |
| --- | ---: |
| sky-1800 | 0.8913 |
| sky-2000 | 0.7474 |
| sky-2200 | 0.8242 |
| street-financial-district | 6.9684 |
| street-soho | 1.8065 |
| street-midtown | 3.1907 |
| street-central-park | 2.9304 |
| street-harlem | 1.8060 |

误差主要来自浏览器 Canvas/WebGL 栅格化与动态车辆相位。构图、相机、建筑轮廓、街道宽度与招牌位置一致。

## Review 标准对照

| 项目 | 结果 |
| --- | --- |
| 可运行 | 通过；`file://` 离线打开，无控制台错误、无失败请求 |
| 交互真实 | 通过；滑杆、播放、滚动、双语、3D 行走与转场均有可见反馈 |
| 美学完成度 | 通过；严格沿用包内布局、字号、字距、留白、断点与材质 |
| 首屏就绪 | 通过；本次测量 3.48 秒，低于 10 秒 |
| 手机端 | 通过；竖屏/横屏无横向溢出，摇杆与拖动环顾可用 |
| 素材与安全 | 通过；无外部资源、无音频、无用户数据采集 |
| 交付完整 | 通过；入口、外部资源、模型、参考图、最终 Prompt 与验收记录齐全 |
| 标志性瞬间 | 通过；可逆黄昏到夜景的天际线推镜，以及 Apollo 招牌逐字点亮 |

## 性能说明与未覆盖项

- 手机软件 GPU 漫游实测约 **60.9 fps**。
- 桌面验收环境使用 **ANGLE SwiftShader CPU 软件渲染**，完整套件并发测试时约 **11.2 fps**；单独测试约 19–26 fps。该环境无法代表硬件 GPU，因此**桌面硬件 GPU 达到 30fps 仍需在真实 Chrome/Safari 设备上复核**。
- 已加入软件 GPU 自动降级：轻量着色、内部降分辨率、减少灯光与细小几何；900 × 520 参考图尺寸保持完整画质。
- 当前系统为 Windows，**Safari 与真机测试未执行**。

## 复现

```sh
node tools/build.mjs ./site
node tools/build.mjs . --verify-only
python tools/acceptance.py
```

详细机器可读结果见 `report.json`，视觉联系表见 `contact-skyline.png`、`contact-streets.png`、`contact-mobile.png`。
