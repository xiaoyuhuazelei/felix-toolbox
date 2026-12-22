/**
 * 已实现工具的注册表：slug -> 独立组件。
 *
 * 站点页面（src/pages/tools/[slug].astro）只从这里取组件挂载，
 * 不直接引用任何工具内部实现；每个工具的全部代码都在自己的
 * src/tools/<slug>/ 目录里。
 *
 * 新增一个已实现工具时：
 *   1. 在 src/tools/<slug>/ 写好 *.ts（纯逻辑）与 *.astro（界面）；
 *   2. 在下面 import 并登记一行；
 *   3. 在 src/data/tools.ts 给对应工具加 live: true。
 */
import type { AstroComponentFactory } from 'astro/runtime/server/index.js';

import CronPreviewValidator from './cron-preview-validator/CronPreviewValidator.astro';
import TimestampTimezoneConverter from './timestamp-timezone-converter/TimestampTimezoneConverter.astro';
import TextBatchTool from './text-batch-tool/TextBatchTool.astro';
import Base64Tool from './base64-encode-decode/Base64Tool.astro';
import ColorConverter from './color-converter/ColorConverter.astro';
import IdempotencyDemo from './idempotency-demo/IdempotencyDemo.astro';
import InventoryLockDemo from './inventory-lock-demo/InventoryLockDemo.astro';
import MinimalTodoBoard from './minimal-todo-board/MinimalTodoBoard.astro';
import SnippetNotes from './snippet-notes/SnippetNotes.astro';
import SimpleHttpTester from './simple-http-tester/SimpleHttpTester.astro';

const toolComponents = {
  'cron-preview-validator': CronPreviewValidator,
  'timestamp-timezone-converter': TimestampTimezoneConverter,
  'text-batch-tool': TextBatchTool,
  'base64-encode-decode': Base64Tool,
  'color-converter': ColorConverter,
  'idempotency-demo': IdempotencyDemo,
  'inventory-lock-demo': InventoryLockDemo,
  'minimal-todo-board': MinimalTodoBoard,
  'snippet-notes': SnippetNotes,
  'simple-http-tester': SimpleHttpTester,
} satisfies Record<string, AstroComponentFactory>;

/** 取某个工具的实现组件；未实现的工具返回 undefined（页面继续显示占位面板）。 */
export function getToolComponent(slug: string): AstroComponentFactory | undefined {
  return (toolComponents as Record<string, AstroComponentFactory>)[slug];
}

/** 当前已实现的工具 slug 列表（构建期一致性检查用）。 */
export const implementedSlugs = Object.keys(toolComponents);
