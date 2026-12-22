# Simple HTTP Tester

HTTP 请求调试器：组成 method / URL / headers / query / JSON body，查看 status、响应头、耗时与 body，保存常用请求并复制 curl。

双模式：

- **Mock (offline)**（默认）：本地确定性回显，不依赖网络、不受 CORS 影响；`/health` 返回 200，`/error/404`、`/error/500`、`/error/401` 演示错误状态。
- **Live (fetch)**：浏览器真实发请求，被 CORS 拦截时给出友好提示。

## 文件

- `http.ts` — 纯逻辑：请求构建、header/query 解析、URL 与 JSON 校验、Mock 响应、curl 生成、防御式持久化；无 DOM、无 fetch 依赖。
- `SimpleHttpTester.astro` — 请求区、响应区、保存列表、挂载脚本与局部样式。

## 本地运行

本工具是站点的一部分，没有独立入口。在仓库根目录：

```bash
npm install
npm run dev
```

打开 <http://localhost:4321/tools/simple-http-tester/>。

## 依赖

组件层依赖 `../ui.css`、`../shared/clipboard.ts` 与项目共享样式，需在 Astro 项目内运行；逻辑层 `http.ts` 可单独 import 复用。保存的请求在本浏览器 `localStorage`（`felix-simple-http-tester`），Mock 模式无后端、无外部接口。
