# Quick start — run the whole site locally

One repo, one command, no database, no login. Follow this if you just cloned the
project or moved to a new machine.

## 1. Prerequisites

| Tool | Version | Notes |
| --- | --- | --- |
| Node.js | **22.23.4** (or newer 22.x) | Pinned in `.nvmrc` and `package.json#engines` |
| npm | >= 9.6.5 | Ships with Node 22 |
| Python | 3.10+ (optional) | Only needed for the FastAPI + SQLite reference demos in `backend-demos/` |

If you use [nvm](https://github.com/nvm-sh/nvm) (or nvm-windows), `nvm use` picks
up the right Node version automatically. Without nvm, just make sure `node -v`
shows 22.x before continuing.

## 2. One-liner

macOS / Linux / Git Bash:

```bash
nvm use && npm install && npm run dev
```

Windows PowerShell (skip `nvm use` if you manage Node another way):

```powershell
npm install; npm run dev
```

Then open **http://localhost:4321**. The homepage, Tools, Blog, About and all
10 live tools work immediately; tool data lives in your browser's
`localStorage`, so nothing else needs to be set up.

## 3. Everyday commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload at `http://localhost:4321` |
| `npm run check` | Type check (`astro check`) |
| `npm run build` | Type check + production build into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run astro -- <args>` | Pass through any Astro CLI command |

A clean production check before deploying:

```bash
npm run build && npm run preview
```

## 4. Tool pages

All tools are reachable from `/tools/` or directly:

```
/tools/cron-preview-validator/
/tools/timestamp-timezone-converter/
/tools/text-batch-tool/
/tools/base64-encode-decode/
/tools/color-converter/
/tools/idempotency-demo/
/tools/inventory-lock-demo/
/tools/minimal-todo-board/
/tools/snippet-notes/
/tools/simple-http-tester/
```

Each tool directory has a short `README.md` with its exact purpose and files.

## 5. Optional: the server-side reference demos

`backend-demos/` is **separate** from the Astro site. It is a FastAPI + `sqlite3`
implementation of the idempotency and inventory-locking demos, useful if you
want to see the real backend semantics instead of the browser-side simulation.

```bash
cd backend-demos
python -m pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8000
```

Open `http://127.0.0.1:8000/` (or `/demo/idempotency`, `/demo/inventory`).
See `backend-demos/README.md` for expected results and tuning knobs.

## 6. Troubleshooting

| Symptom | Fix |
| --- | --- |
| `The engine "node" is incompatible` | Upgrade to Node 22.23.4+; run `nvm use` if you use nvm |
| `ETARGET` / package not found while installing | Use the official registry: `npm install --registry=https://registry.npmjs.org` |
| `Cannot find native binding` after install | Delete `node_modules/` and `package-lock.json`, then `npm install` again on Node 22 |
| Port 4321 already in use | `npm run dev -- --port 4322` |
| Build fails with a type error | Run `npm run check` to see the exact file and line |
| Tool state looks stale | Each tool stores data in `localStorage`; use its Reset button or clear site data |

## 7. Deploy

The site is a static build: `npm run build` produces `dist/`, which can be
uploaded to Cloudflare Pages or any static host. See the deployment section in
`README.md` for environment variables and custom-domain notes.
