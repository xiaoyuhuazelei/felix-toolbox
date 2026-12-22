/**
 * 博客占位数据。
 * 当前阶段只做列表骨架：下面 4 条是「计划中的笔记」，各自对应一个预留分类，
 * 还没有独立文章页。以后写正式文章时，可以把这里替换成内容集合或真实文章数据。
 */

export const postCategories = ['go', 'backend', 'game-server', 'tooling'] as const;
export type PostCategory = (typeof postCategories)[number];

export const postCategoryMeta: Record<PostCategory, { label: string; description: string }> = {
  go: {
    label: 'Go',
    description: 'Services, standard library patterns, and practical Go.',
  },
  backend: {
    label: 'Backend',
    description: 'APIs, data consistency, concurrency, and system design.',
  },
  'game-server': {
    label: 'Game Server',
    description: 'Rooms, ticks, state sync, and real-time networking.',
  },
  tooling: {
    label: 'Tooling',
    description: 'Small utilities, developer workflows, and lessons from building them.',
  },
};

export interface PlannedPost {
  id: string;
  title: string;
  description: string;
  category: PostCategory;
  readTime: string;
}

export const plannedPosts: PlannedPost[] = [
  {
    id: '01',
    title: 'Context, cancellation, and graceful shutdown in small Go services',
    description:
      'How a small Go service can stop cleanly without a framework — and why timeouts belong in more places than you think.',
    category: 'go',
    readTime: '6 min read',
  },
  {
    id: '02',
    title: 'Idempotency keys without the guesswork',
    description:
      'A practical look at retries, request fingerprints, and what a safe duplicate response actually needs to store.',
    category: 'backend',
    readTime: '7 min read',
  },
  {
    id: '03',
    title: 'Room loops and state sync for small real-time games',
    description:
      'Notes on tick rates, server authority, and keeping a two-player room fair when packets arrive late.',
    category: 'game-server',
    readTime: '8 min read',
  },
  {
    id: '04',
    title: 'Why I build the small tool first',
    description:
      'A short argument for narrow utilities, boring dependencies, and finishing before the scope grows.',
    category: 'tooling',
    readTime: '4 min read',
  },
];
