# Wiki Studio

![Wiki Studio 界面预览](docs/screenshot.png)

本地运行的 Windows 桌面 Wiki 图片编辑器，用来制作角色介绍图、技能说明图、攻略信息图、数据对比图和版本更新公告等图片。不依赖云端服务，不需要登录账号，工程文件、素材和设置都保存在本地。

[![License: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/license-PolyForm%20Noncommercial%201.0.0-B8904A)](https://polyformproject.org/licenses/noncommercial/1.0.0)
![Version](https://img.shields.io/badge/version-0.2.0-2F3E4E)
![Platform](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-4C8BF5)
![Tauri](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)

技术栈：Tauri 2 + React + TypeScript + Konva.js（react-konva）+ Rust。

## 下载与安装

当前版本 `0.2.0` 的安装包、免安装版和校验值发布在 [GitHub Releases](https://github.com/ke25019/Wiki-Studio/releases/latest)：

| 文件 | 说明 |
| --- | --- |
| `Wiki.Studio_0.2.0_x64-setup.exe` | NSIS 安装包，注册 `.wikistudio` 文件关联并附带卸载程序 |
| `Wiki.Studio_0.2.0_x64-portable.exe` | 免安装版，下载后直接运行 |
| `SHA256SUMS.txt` | 安装包与免安装版的 SHA256 校验值 |

- 支持 Windows 10 / Windows 11（x64），需要 WebView2 运行时；Windows 11 和已更新的 Windows 10 通常已自带。
- 安装包未做代码签名，SmartScreen 可能提示“未知发布者”。可先对照 `SHA256SUMS.txt` 校验文件，再选择“更多信息 → 仍要运行”。
- 首次启动和新建工程默认是空白画布，不会自动加载背景图片。

## 功能

- 单画布 / 多画布工程，底层统一为页面数组结构；支持互转、新建、删除、复制、重命名、拖动排序和页面缩略图。多画布转单画布时必须选择保留的页面。
- 画布支持 16:9、16:10、4:3、1:1 和自定义尺寸；预览缩放不影响作品实际尺寸。滚轮缩放、空格键或鼠标中键拖动画布、适应窗口、1:1 显示。
- 页面背景支持透明、纯色和图片；图片背景支持 Contain / Cover / Custom（缩放、偏移）以及不透明度。更换背景不影响已有排版。
- 文本容器支持多个段落，每个段落可独立设置字体、字号、颜色、粗细、对齐、行距、段间距。支持主标题、副标题、正文、注释、标签、数值、自由文本。右键默认网页菜单已禁用。
- 卡片外观可单独设置背景色与不透明度、边框色 / 粗细 / 不透明度、四角独立圆角、四向内边距、水平与垂直对齐、阴影、背景模糊（页面背景为图片时生效）。文本框不再用整体透明度叠加，文字、背景和边框透明度互不影响。
- 图片素材支持 PNG / WebP / JPEG 批量导入，可移动、缩放、旋转、调整不透明度、锁定、隐藏、复制、删除、调整层级；支持替换图片且保留位置、尺寸、旋转、透明度和层级。PNG 透明通道在预览、画布和 PNG 导出中保留。
- 图片裁剪（非破坏性，可重置）、自由拉伸变换与宽高比锁定、形状蒙版（圆角矩形、椭圆、菱形、三角形、星形）、取色器。
- 图片非破坏性调整：亮度、对比度、饱和度、模糊、圆角、边框、阴影。不修改原始素材文件。
- 样式预设、格式刷、元素对齐、等距分布、相同宽度 / 相同高度、层级调整。
- 智能吸附：画布边缘 / 中心、其他元素边缘与中心、等距吸附、网格吸附、自定义参考线、多列布局网格和安全边距辅助线。可输入精确的 X / Y / 宽 / 高 / 旋转。
- 自定义参考线可在画布上拖动调整位置、双击删除；多列布局网格和安全边距只用于编辑辅助，不会导出到 PNG。
- 本地素材库、组件库、模板库。组件使用 `.wikicomponent`，模板使用 `.wikitpl`，均支持导入与导出并检查素材完整性。内置 7 套常用 Wiki 模板（角色介绍、角色技能、武器装备、游戏攻略、数据对比、版本更新公告、角色培养）。
- 页面之间可复制 / 粘贴元素，也可把选中元素移动到其他页面。
- 工程文件为 `.wikistudio`，支持保存、另存为、打开；安装包注册 `.wikistudio` 文件关联，双击可直接打开。
- 导出当前页面 PNG，或多页面批量导出 PNG（可选择输出目录）。
- 界面主题与设置：浅色、深色、跟随系统、自定义六个界面颜色（HEX / RGB 输入）；设置面板统一管理外观颜色、快捷键和关于信息。快捷键支持逐项录制、冲突检测和恢复默认。
- 本地自动保存：意外关闭后重新打开会恢复上次内容以及未保存状态。

## 开发

环境要求：Node.js 18+、Rust 稳定版、Microsoft Visual Studio 生成工具（MSVC）、WebView2（Windows 10/11 通常已自带）。首次打包时需要联网获取 Tauri 的 NSIS 打包工具；如果所在网络无法访问 GitHub，可提前缓存 NSIS 工具链。

```bash
npm install
npm run dev        # 浏览器中预览前端（http://localhost:1420）
npm run tauri:dev  # 启动桌面端开发窗口
npm run build      # 类型检查并打包前端
npm run tauri:build  # 生成 Windows 安装包
```

安装包输出目录：`src-tauri/target/release/bundle/nsis`，可执行文件在 `src-tauri/target/release/wiki-studio.exe`。

## 目录结构

- `src/`：React 前端，包含 Konva 画布渲染、编辑器状态、属性面板、模板 / 组件 / 素材库和导出逻辑。
- `src-tauri/`：Tauri 2 Rust 后端、窗口与文件对话框配置、打包配置。
- `docs/`：界面预览截图。
- `AI-NOTICE.md`：AI 辅助创作声明。
- `LICENSE`、`NOTICE`：PolyForm Noncommercial License 1.0.0 许可条款与版权声明。

## 常用快捷键

快捷键可在“设置 → 快捷键”中修改；下表为默认值。

| 操作 | 快捷键 |
| --- | --- |
| 撤销 / 重做 | `Ctrl+Z` / `Ctrl+Y`（或 `Ctrl+Shift+Z`） |
| 保存 / 另存为 | `Ctrl+S` / `Ctrl+Shift+S` |
| 打开工程 | `Ctrl+O` |
| 复制 / 剪切 / 粘贴元素 | `Ctrl+C` / `Ctrl+X` / `Ctrl+V` |
| 复制 / 粘贴样式 | `Ctrl+Shift+C` / `Ctrl+Shift+V` |
| 复制选中元素 | `Ctrl+D` |
| 全选 | `Ctrl+A` |
| 删除选中元素 | `Delete` / `Backspace` |
| 导出当前页面 PNG | `Ctrl+E` |
| 微移元素（按住 Shift 每次 10px） | 方向键 |
| 适应窗口 / 100% 显示 | `Ctrl+0` / `Ctrl+1` |
| 放大 / 缩小 | `Ctrl+=` / `Ctrl+-` |
| 取消选择 / 关闭文本编辑 / 取消取色 | `Esc` |
| 按住空格拖动 / 中键拖动 | 平移画布 |

## 本地数据

- 工程文件：用户选择保存位置的 `.wikistudio` JSON 文件。
- 自动保存与界面设置：WebView 本地存储（`localStorage`）。
- 素材库、组件库、模板库：本地 IndexedDB（`wikistudio` 数据库）。
- 不会上传任何图片、工程或素材。

## 文件格式版本

当前工程格式为 `format: "wikistudio"`, `formatVersion: 1`；组件格式为 `wikicomponent` v1；模板格式为 `wikitpl` v1。版本号 `0.2.0`，更新记录见 [CHANGELOG.md](CHANGELOG.md)。

## AI 辅助创作声明

本项目在需求整理、编码实现、问题修复、构建配置和文档编写过程中使用了 AI 编程助手辅助。AI 生成的代码、文案与文档经过维护者审核后提交，最终发布内容由维护者负责。详细说明见 [AI-NOTICE.md](AI-NOTICE.md)。

## 许可协议

本项目基于 [PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0) 发布。

Required Notice: Copyright (c) 2026 ke25019

基于本协议发布：允许为非商业目的使用、修改和分发，禁止任何商业用途，且必须保留上面的版权声明。

完整条款见 [LICENSE](LICENSE)，版权与许可说明另见 [NOTICE](NOTICE)。
