# Wiki Studio

![Wiki Studio 界面预览](docs/screenshot.png)

本地运行的 Windows 桌面 Wiki 图片编辑器，用来制作角色介绍图、技能说明图、攻略信息图、数据对比图和版本更新公告等图片。核心编辑功能完全在本地运行，不需要注册 Wiki Studio 账号；工程文件、素材和设置默认保存在本地，也可以自行配置第三方 WebDAV 服务器进行云同步。

[![License: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/license-PolyForm%20Noncommercial%201.0.0-B8904A)](https://polyformproject.org/licenses/noncommercial/1.0.0)
![Version](https://img.shields.io/badge/version-0.4.0-2F3E4E)
![Platform](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-4C8BF5)
![Tauri](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)

技术栈：Tauri 2 + React + TypeScript + Konva.js（react-konva）+ Rust。

## 下载与安装

当前版本 `0.4.0` 的安装包、免安装版和校验值发布在 [GitHub Releases](https://github.com/ke25019/Wiki-Studio/releases/latest)：

| 文件 | 说明 |
| --- | --- |
| `Wiki.Studio_0.4.0_x64-setup.exe` | NSIS 安装包，注册 `.wikistudio` 文件关联并附带卸载程序 |
| `Wiki.Studio_0.4.0_x64-portable.exe` | 免安装版，下载后直接运行 |
| `SHA256SUMS.txt` | 安装包与免安装版的 SHA256 校验值 |

- 支持 Windows 10 / Windows 11（x64），需要 WebView2 运行时；Windows 11 和已更新的 Windows 10 通常已自带。
- 安装包未做代码签名，SmartScreen 可能提示“未知发布者”。可先对照 `SHA256SUMS.txt` 校验文件，再选择“更多信息 → 仍要运行”。
- 首次启动显示 Word 风格的起始页，可新建空白画布、从模板新建或打开工程；空白画布不会自动加载背景图片。

## 功能

- 单画布 / 多画布工程，底层统一为页面数组结构；支持互转、新建、删除、复制、重命名、拖动排序和页面缩略图。多画布转单画布时必须选择保留的页面。
- 画布支持 16:9、16:10、4:3、1:1 和自定义尺寸；预览缩放不影响作品实际尺寸。滚轮缩放、空格键或鼠标中键拖动画布、适应窗口、1:1 显示。
- 页面背景支持透明、纯色和图片；图片背景支持 Contain / Cover / Custom（缩放、偏移）以及不透明度。更换背景不影响已有排版。
- 文字与卡片改为单文本块，不再拆分段落和管理段落；按 Enter 直接换行，按 Ctrl+Enter 或点击关闭完成编辑。旧工程和旧组件中的多段落文字会自动用换行合并。
- 起始页参考 Microsoft Word 的布局：左侧为“开始 / 新建 / 打开 / 设置”导航，主区域提供空白画布、内置与自定义模板卡片，以及本机最近打开或保存的工程列表。编辑中可点击标题栏的 Wiki Studio 或工具栏“开始”返回起始页，并可继续上次编辑。
- Word 式文字工具：字体、常用字号下拉选择（也可直接输入）、字体颜色和左 / 中 / 右对齐按钮。对齐只在固定文本框宽度内移动文字，不会拉伸文本框或放大字号。
- 字体颜色及其他颜色字段使用统一颜色面板：60 个标准色、最近使用、自定义颜色（系统取色器或 HEX / RGB 输入），并可将自定义颜色加入收藏持久保存。
- 支持主标题、副标题、正文、注释、标签、数值、自由文本等文本类型。右键网页默认菜单已禁用，改为画布元素的快捷菜单：编辑文字、复制、剪切、粘贴、复制一份、复制 / 粘贴样式、调整层级、锁定、隐藏、删除。
- 卡片外观可单独设置背景色与不透明度、边框色 / 粗细 / 不透明度、四角独立圆角、四向内边距、水平与垂直对齐、阴影、背景模糊（页面背景为图片时生效）。文本框不再用整体透明度叠加，文字、背景和边框透明度互不影响。
- 图片素材支持 PNG / WebP / JPEG 批量导入，可移动、缩放、旋转、调整不透明度、锁定、隐藏、复制、删除、调整层级；支持替换图片且保留位置、尺寸、旋转、透明度和层级。PNG 透明通道在预览、画布和 PNG 导出中保留。
- 可将 PNG / WebP / JPEG 图片直接从文件资源管理器拖入画布，图片会按落点添加并自动选中；也可把图片拖入左侧“素材”区加入本地素材库。
- 图片支持与文本框一致的“卡片外观”：背景颜色与不透明度、边框、统一/独立圆角、四向内边距和阴影；新添加的图片默认带圆角卡片效果，旧工程保持原来的原始图片外观。
- 图片裁剪（非破坏性，可重置）、自由拉伸变换与宽高比锁定、形状蒙版（圆角矩形、椭圆、菱形、三角形、星形）、取色器。
- 图片非破坏性调整：亮度、对比度、饱和度、模糊、圆角、边框、阴影。不修改原始素材文件。
- 样式预设、格式刷、元素对齐、等距分布、相同宽度 / 相同高度、层级调整。
- 拖动元素、拖拽缩放手柄或旋转时，属性面板的 X / Y / 宽 / 高 / 旋转实时刷新；松手后合并为一步撤销记录。缩放文字卡片时卡片重新排版，字号和文字不会被跟着拉大后再恢复。
- 智能吸附：画布边缘 / 中心、其他元素边缘与中心、等距吸附、网格吸附、自定义参考线、多列布局网格和安全边距辅助线。可输入精确的 X / Y / 宽 / 高 / 旋转。
- 自定义参考线可在画布上拖动调整位置、双击删除；参考线横跨当前整个可见工作区，平移或缩放后自动延伸到新的视野边缘（伪无限长度）。多列布局网格和安全边距只用于编辑辅助，不会导出到 PNG。
- 本地素材库、组件库、模板库。组件使用 `.wikicomponent`，模板使用 `.wikitpl`，均支持导入与导出并检查素材完整性。内置 7 套常用 Wiki 模板（角色介绍、角色技能、武器装备、游戏攻略、数据对比、版本更新公告、角色培养）。
- 素材库支持按名称搜索、默认分类与自定义分类（未分类、角色、场景、道具、背景、图标、文字、其他，可新建分类）、卡片内直接重命名和修改分类，无需弹出网页 prompt。
- 页面之间可复制 / 粘贴元素，也可把选中元素移动到其他页面。
- 工程文件为 `.wikistudio`，支持保存、另存为、打开；安装包注册 `.wikistudio` 文件关联，双击可直接打开。
- 导出当前页面 PNG，或多页面批量导出。批量导出前会询问是“分别保存 PNG”还是“打包为 ZIP”；默认分别保存、不打包，可在设置中更改默认方式或关闭询问。
- 关闭行为：可设置关闭主窗口时“关闭应用”或“最小化到托盘”。首次关闭会显示选择弹窗，未勾选“记住我的选择，不再询问”前每次关闭都会再次询问；勾选后记住选择并可在设置中重新开启询问或更改行为。最小化到托盘后可通过托盘菜单显示主窗口或退出。
- WebDAV 云同步：可在“设置 → 云同步”或“云空间”里添加第三方 WebDAV 服务器地址、账号和密码 / 授权码，可同时添加多个数据源。首次连接或同步时会在服务器上自动创建整理文件夹（默认 `WikiStudio`，可自定义），工程以 `.wikistudio` 文件上传到对应文件夹；云空间按数据源分别显示各自的云端工程，支持上传当前工程、刷新、下载打开和删除云端文件。已有一个数据源时会显示“可以继续添加数据源”的引导，可在设置中关闭。应用不提供云服务器，不上传未配置的数据。
- 界面主题与设置：浅色、深色、跟随系统、自定义六个界面颜色（HEX / RGB 输入）；设置面板统一管理外观、常规（关闭与导出行为）、云同步、快捷键和关于信息。快捷键支持逐项录制、冲突检测和恢复默认。
- 最大化 / 向下还原图标会随窗口最大化状态同步切换（包括标题栏按钮、双击标题栏和系统最大化）。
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
- 最近工程列表：只在本机 `localStorage` 中保存工程名称、文件路径、页数、画布模式和最近打开/保存时间，用于起始页快速访问，不会上传。
- 素材库、组件库、模板库：本地 IndexedDB（`wikistudio` 数据库）。
- WebDAV 数据源配置（服务器地址、账号、授权码、云端目录等）：也在本地 IndexedDB 中保存。账号和授权码仅用于向用户配置的 WebDAV 服务器发起请求，不会发送到其他服务，也不会写入日志。
- 默认不会联网。只有用户配置 WebDAV 并点击测试连接、读取云端列表、上传当前工程、打开或删除云端工程时，才会连接对应的 WebDAV 服务器；当前工程只会上传到用户选择的那个数据源。
- 隐私说明见 [PRIVACY.md](PRIVACY.md)。

## 文件格式版本

当前工程格式为 `format: "wikistudio"`, `formatVersion: 1`；组件格式为 `wikicomponent` v1；模板格式为 `wikitpl` v1。版本号 `0.4.0`，更新记录见 [CHANGELOG.md](CHANGELOG.md)。

## AI 辅助创作声明

本项目在需求整理、编码实现、问题修复、构建配置和文档编写过程中使用了 AI 编程助手辅助。AI 生成的代码、文案与文档经过维护者审核后提交，最终发布内容由维护者负责。详细说明见 [AI-NOTICE.md](AI-NOTICE.md)。

## 许可协议

本项目基于 [PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0) 发布。

Required Notice: Copyright (c) 2026 ke25019

基于本协议发布：允许为非商业目的使用、修改和分发，禁止任何商业用途，且必须保留上面的版权声明。

完整条款见 [LICENSE](LICENSE)，版权与许可说明另见 [NOTICE](NOTICE)。
