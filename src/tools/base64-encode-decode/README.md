# Base64 Encode / Decode

UTF-8 文本与 Base64 互转：支持 URL-safe 字母表、data URL、文件编码，非法输入给出明确错误。

## 文件

- `base64.ts` — 纯逻辑：`encodeText`、`decodeBase64`、`bytesToBase64`、`formatBytes`；无 DOM 依赖。
- `Base64Tool.astro` — 界面、挂载脚本与局部样式。

## 本地运行

本工具是站点的一部分，没有独立入口。在仓库根目录：

```bash
npm install
npm run dev
```

打开 <http://localhost:4321/tools/base64-encode-decode/>。

## 依赖

组件层依赖 `../ui.css`、`../shared/clipboard.ts` 与项目共享样式，需在 Astro 项目内运行；逻辑层 `base64.ts` 可单独 import 复用。无后端、无持久化。
