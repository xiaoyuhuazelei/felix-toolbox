/**
 * 站点级个人信息与 About 文案。
 * 标有 TODO 的占位值请在部署前换成你的真实信息。
 */
export const site = {
  name: 'Felix',
  // TODO: 换成真实域名（同时更新 astro.config.mjs 或构建环境变量 SITE_URL）
  url: 'https://felix.example.com',
  // TODO: 换成真实邮箱
  email: 'hello@example.com',
  socials: [
    // TODO: 替换成你的 GitHub / Upwork 主页
    { label: 'GitHub', url: 'https://github.com/your-github-username' },
    { label: 'Upwork', url: 'https://www.upwork.com/freelancers/your-upwork-id' },
    { label: 'Email', url: 'mailto:hello@example.com' },
  ],
};

export const profile = {
  name: 'Felix',
  role: 'Backend engineer',
  tagline: 'Build small, solid, useful things.',
  // 首页主简介（按需求固定文案）
  intro: 'I build simple, reliable tools and backend demos for developers.',
  // 首页补充说明
  heroSub:
    "I'm Felix, a backend engineer. This is my workbench: small tools that do one job well, plus demos for the backend problems I run into.",
  bio: [
    "I'm Felix, a backend engineer. Most of my work lives on the server side — Go services, APIs, data consistency, and the unglamorous details that make a system dependable.",
    'This site is my workbench. It collects small tools I want to exist, alongside demos that make backend ideas — idempotency, locking, HTTP debugging — easy to see and poke at.',
    'I prefer boring technology, obvious interfaces, and software that is easy to hand over. The tools here follow the same rule: one job, clear boundaries, and no reason to log in.',
  ],
  facts: [
    { label: 'Role', value: 'Backend engineer' },
    { label: 'Focus', value: 'Go · APIs · backend systems' },
    { label: 'Building', value: 'Small tools and practical demos' },
    { label: 'Status', value: 'Open to freelance & collaborations' },
  ],
};

export interface Principle {
  title: string;
  description: string;
}

export const principles: Principle[] = [
  {
    title: 'Small',
    description:
      'One tool, one job. A narrow scope keeps the interface obvious and the code short enough to understand in one sitting.',
  },
  {
    title: 'Solid',
    description:
      'Predictable behavior beats clever behavior. Clear errors, boring dependencies, and no surprise state hiding in the corners.',
  },
  {
    title: 'Useful',
    description:
      'Start from a real workflow. If a tool does not save time or remove friction, it does not ship.',
  },
];

export interface SiteNote {
  title: string;
  text: string;
}

export const siteNotes: SiteNote[] = [
  {
    title: 'Static by design',
    text: 'Generated with Astro and hosted on Cloudflare Pages. No database, no login, no admin panel, no trackers.',
  },
  {
    title: 'Client-side first',
    text: '纯前端 tools are designed to run entirely in your browser. SQLite Demo and Backend Demo pages stay as placeholders until their standalone apps are ready.',
  },
  {
    title: 'Open to ideas',
    text: 'Have a workflow worth simplifying, or a backend problem worth a second pair of eyes? Email is the best way to reach me.',
  },
];
