# Always Blossom 提交信息整理

## 2. 作品名称
Always Blossom · Floral Atelier

## 3. 提交性质
首次提交

## 4. 项目范围
艺术与美学

## 5. 作品简介
从 24 种花材中挑选八枝，看热敏小票逐行显墨、花束生长成型。透明薄膜与麻绳蝴蝶结完成包装后，可旋转欣赏并保存花束。

## 6. Prompt 文本
提交最终版：`Always Blossom - Final Prompt.md`

原始完整 Prompt 留存于：`Always Blossom - Prompt.txt`

多轮迭代记录：`prompt-meta.json`

## 7. 是否使用 Skills
是

备注：使用了 `frontend-design` 进行视觉与交互设计，使用 `webapp-testing` 进行桌面与窄屏流程测试。

## 8. 是否使用外部素材
是

备注：使用了随包提供的 `materials/` 品牌背景、字标、纸纹、24 种花材 GLB/WebP、花章与麻绳参考图；未使用额外外部图片、字体或音频。React、Three.js、GSAP、Paperlab 与 esbuild 为开源依赖，许可文件包含在源文件包的 `notices/` 目录中。

## 9. 作品预览
推荐上传视频：`Always Blossom - Preview.mp4`

- 时长：15 秒
- 尺寸：1920 × 1080（16:9）
- 帧率：30 fps
- 内容：封面 → 选花工作台 → 花枝聚束 → 完成页

备用截图：`Always Blossom - Preview.png`（1920 × 1080 四格故事板）

## 10. 源文件
`Always Blossom - Source.zip`

包含自包含离线 HTML、React/Three.js/GSAP 可编辑源码、依赖锁文件、全部随包素材、QA 对照图与验收报告。

## 11. 备注
- 离线网页可直接双击打开，验收时浏览器全程断网。
- 桌面 1366 × 840 与手机 393 × 800 均完成从选花到保存的完整流程。
- 20/20 张验收样本 `differentPixels = 0`。
- `qa/check_assets.py` 已通过 226 个素材与参照文件的 SHA-256 校验。
- 可编辑工程可通过 `npm ci && npm run build` 重新生成单文件网页。
- Chrome 与 WebKit 自检通过；桌面、手机竖屏、手机横屏均无控制台错误、无外部资源请求、无横向溢出。
- 首屏就绪 605–875 ms；包裹阶段实测帧率高于 30 fps。
- 详细自检见 `Always Blossom - Self Check.md` 与 `self-check-result.json`。
- 原生 Safari 与真机建议提交前人工复验。

## 12. 原创性保证
需用户最终确认。

建议在确认对随包素材及引用依赖拥有合法授权后选择：**“是，我保证原创”**。


## 模板仓库接入

- 仓库入口：`sites/always-blossom/index.html`，从仓库根目录执行 `python3 -m http.server 8080` 后访问 `/sites/always-blossom/`。
- 原始入口字节保持一致；来源路径、SHA-256 和目录映射见 `submission-provenance.json`。
- `preview/cover.png`、`preview/video.mp4` 来自作者提交的实际截图和录屏；封面等比缩小，视频静音并启用 faststart。
- 原作者源码、资源与许可声明保留。MR 合并后由目标环境维护者配置同一已合并 SHA 的 `STUDIO_TEMPLATE_REF`。
- 可编辑工程位于 `project/`：执行 `cd project && npm ci && npm run build`。根目录入口为自包含版本；模型原始文件位于 `materials/`。
