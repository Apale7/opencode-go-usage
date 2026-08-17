# OpenCode GO Usage Dashboard

[中文](./README.md) | **English**

> 🚀 **Live demo (GitHub Pages deployment example): https://apale7.github.io/** — open it, paste your keys, and query away.
>
> ⚠️ **Privacy notice (read first)**: the official OpenCode API does not support CORS, so browsers cannot call it cross-origin directly. On this demo site, usage queries are **relayed through the site owner's personal server (cchub.apale7.cn)** before reaching opencode.ai — your requests carry your API key (Authorization header).
> **Please only use the demo if you accept this privacy boundary**; self-hosted builds never route through any third-party server.

A pure frontend dashboard for querying and summarizing your OpenCode GO API key usage, built with **Vue 3 + TypeScript + Vite**.

Store multiple opencode-go API keys in your browser's localStorage, then query each key's usage percentage and reset time across the **5-hour rolling / weekly / monthly** windows with one click. Any key that reaches **≥100% usage in any window, or reports an abnormal status**, gets the whole card marked in red and pinned to the top. Every visitor sees only the keys stored in their own browser — nothing is shared between users.

## Features

- Batch add keys (line formats: `sk-xxx` / `sk-xxx nickname` / `nickname sk-xxx`, automatic dedup)
- **Keys are queried immediately after being added or imported** — no manual trigger needed
- **Auto-refresh every 5 minutes by default** (customizable seconds in Settings, or off; runs only while the page is visible)
- Nickname display with inline rename, masked key display/copy
- Compact card layout: nickname + masked key stacked on the left (fixed column width so badges and the show/copy/delete buttons align perfectly across cards), with the 5h/weekly/monthly windows compressed into one row on the right
- Sorting rules (default: by weekly): **0 < percent < 100 ascending first → 0% in the middle → ≥100% last**; keys without data or with failed queries sink to the bottom. Switch anytime to monthly / 5h rolling / by nickname
- One-click "🔄 Refresh All" (serial; each card updates in real time)
- Per-window progress bar + used/remaining percentage + live reset countdown (ticks every second)
- Limited keys are marked red and pinned to the top; header stats (total / ok / limited / last refresh)
- Key list JSON export/import backup
- **Dark/light theme toggle** (default follows the system via `prefers-color-scheme`, applies instantly when the system theme changes)
- Request modes: auto / same-origin proxy / direct / custom proxy (see below)

## Quick Start

```bash
npm install
npm run dev        # development (the /api route is already proxied to opencode.ai)
npm test           # 39 unit/integration tests (vitest + jsdom + node)
npm run build      # outputs to dist/ (automatically includes _worker.js)
```

Run `npm run dev` and use it in your browser; the "same-origin proxy" request mode also works in dev mode.

## Deployment (recommended: Cloudflare Pages, zero config)

The API (`opencode.ai/zen/go/v1/usage`) **does not enable CORS**, so cross-origin requests from browsers are blocked. This repo ships with `_worker.js` (a Cloudflare Pages same-origin proxy bridge): requests from the page to `/api/*` are forwarded by the Worker to `opencode.ai/zen/go/v1/*`. Traffic flows browser → Cloudflare → opencode.ai, and keys never touch any third party.

```bash
npm run build
npx wrangler pages deploy dist --project-name=opencode-go-usage
```

Alternatively, connect Cloudflare Pages directly to the GitHub repo (build command `npm run build`, output directory `dist`).

### Deploying to GitHub Pages (static demo site)

This project also demonstrates a GitHub Pages deployment: **https://apale7.github.io/** (push the contents of `dist/` to your `<username>.github.io` repo).

> ⚠️ **Proxy relay notice (important)**: the official OpenCode API (`opencode.ai/zen/go/v1/usage`)
> **does not support CORS**, so browsers cannot call it cross-origin directly — a proxy relay is
> required for any frontend call. **On the GitHub Pages demo site (https://apale7.github.io/), usage
> queries are relayed through the site owner's personal server (cchub.apale7.cn)** before reaching
> opencode.ai: your requests carry your API key (Authorization header) through the owner's server.
> Please be aware of this privacy boundary before using the demo.
>
> **Self-hosted builds are unaffected**: a plain `npm run build` output enables no proxy by default
> and contains **no server information whatsoever**. For zero-config working queries, deploy to
> Cloudflare Pages as described above (ships with the same-origin proxy bridge), or configure your
> own proxy template in Settings → Custom Proxy (supports the `{url}` / `{path}` placeholders).
>
> To replicate the demo build (with the default proxy injected), use `npm run build:gh` (reads `.env.gh`).

### Request modes

| Mode | Description |
| --- | --- |
| Auto (default) | Tries in order: same-origin proxy → direct → custom proxy; returns the first success |
| Same-origin proxy | `/api/usage`, works when deployed on CF Pages (or any site providing a same-origin proxy) |
| Direct | Requests opencode.ai directly; only usable if the API enables CORS or the environment allows it |
| Custom proxy | A template URL supporting the `{url}` (encoded full URL) / `{path}` (path prefix) placeholders, e.g. `https://corsproxy.io/?url={url}` or `https://example.com/opencode-api{path}` |

## Project Structure

```
├── _worker.js              # CF Pages same-origin proxy bridge (copied into dist/ on build)
├── index.html              # Vite entry
├── src/
│   ├── api.ts              # request mode resolution + timeout + fallback chain
│   ├── storage.ts          # localStorage persistence (with schema-version migration)
│   ├── store.ts            # reactive state (add/remove/rename)
│   ├── types.ts            # types and window metadata
│   ├── utils/              # parse (response/line parsing, limit detection) format (time/mask) sort
│   ├── composables/useTicker.ts  # global 1s heartbeat (countdown)
│   └── components/         # StatsBar / KeyForm / KeyCard / WindowCell / SettingsModal
└── tests/                  # parse / api / store / sort / worker / App integration — 39 cases
```

## Security Notes

- Keys are stored only in the **current browser's** localStorage and are never uploaded to any server; the page is fully static with no backend storage.
- In same-origin proxy mode, requests are still sent by the browser (relayed through Cloudflare); keys never land with a third party.
- Do not deploy this page on a domain you do not trust (malicious scripts can read localStorage).
- localStorage is visible to all JS on the same origin — an inherent trade-off of the pure-frontend approach.

## API Reference

```
GET https://opencode.ai/zen/go/v1/usage
Authorization: Bearer <OPENCODE_API_KEY>

200 → {"usage":{"rolling":{"status":"ok","percent":0,"resetsAt":"..."},
                "weekly":{...},"monthly":{...}}}
401 → {"type":"error","error":{"type":"AuthError","message":"Unauthorized"}}
```
