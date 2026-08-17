# OpenCode GO 用量看板

[English](./README_EN.md) | **中文**

> 🚀 **在线体验（GitHub Pages 部署示例）：https://apale7.github.io/** — 打开即用，填入你的 Key 即可查询。

纯前端 · Vue 3 + TypeScript + Vite 的 API Key 用量查询与汇总看板。

把多个 opencode-go API Key 保存在浏览器本地（localStorage），一键查询每个 Key 在
**5 小时滚动 / 每周 / 每月** 窗口的用量百分比与重置时间；任一窗口用量 **≥100% 或状态异常**的
Key 会整卡标红置顶。每个访问者看到的都是自己浏览器里的 Key，互不干扰。

## 功能

- 批量添加 Key（支持 `sk-xxx` / `sk-xxx 昵称` / `昵称 sk-xxx` 三种行格式，自动去重）
- **录入/导入后立即自动查询**，无需手动触发
- **默认每分钟自动刷新**（设置里可改为 30s / 5min 或关闭，仅页面可见时执行）
- 昵称展示与内联改名、Key 打码显示/复制
- 卡片紧凑布局：昵称+脱敏 Key 纵向居左（左列固定宽度，徽标与「显示/复制/删除」按钮跨卡片严格对齐），5h/weekly/monthly 三窗口压缩成一行居右
- 排序规则（默认按 weekly）：**0<百分比<100 升序排最前 → 0% 排中间 → ≥100% 排最后**，无数据/查询失败垫底；可一键切换 monthly / 5h 滚动 / 按昵称
- 「🔄 刷新」一键刷新全部（串行，逐个卡片实时更新）
- 三个窗口各自的进度条 + 已用/剩余百分比 + 重置倒计时（每秒跳动）
- 受限 Key 红色标记 + 置顶排序，头部统计（总数/正常/受限/上次刷新）
- Key 列表 JSON 导出/导入备份
- **深色/浅色主题切换**（默认跟随系统 `prefers-color-scheme`，系统切换时实时生效）
- 请求模式：自动 / 同源代理 / 直连 / 自定义代理（见下）

## 快速开始

```bash
npm install
npm run dev        # 开发（/api 已配置代理到 opencode.ai）
npm test           # 39 个单元/集成测试（vitest + jsdom + node）
npm run build      # 产物输出到 dist/（自动带上 _worker.js）
```

直接 `npm run dev` 后即可在浏览器使用；开发模式下「同源代理」请求模式同样可用。

## 部署（推荐：Cloudflare Pages，零配置）

该 API（`opencode.ai/zen/go/v1/usage`）**未开启 CORS**，浏览器跨域直连会被拦截。
仓库自带 `_worker.js`（Cloudflare Pages 同源代理桥）：页面发往 `/api/*` 的请求由 Worker
透传到 `opencode.ai/zen/go/v1/*`，浏览器 ↔ Cloudflare ↔ opencode.ai，Key 不经任何第三方。

```bash
npm run build
npx wrangler pages deploy dist --project-name=opencode-go-usage
```

或直接在 GitHub 仓库上连接 Cloudflare Pages（构建命令 `npm run build`，输出目录 `dist`）。

### 部署到 GitHub Pages（静态示例站）

本项目也演示了部署到 GitHub Pages：**https://apale7.github.io/**（把 `dist/` 内容推送到
`<用户名>.github.io` 仓库即可，仓库自带 `.github/workflows/deploy.yml` 工作流，推送到
`main` 分支即自动构建部署）。

> ⚠️ **注意**：GitHub Pages 是纯静态托管，`_worker.js` 代理桥不会生效，且该 API 未开启 CORS，
> 因此示例站上查询用量需在页面「设置 → 自定义代理」中配置一个可用的 CORS 代理模板
> （如 `https://corsproxy.io/?url={url}`）；需要零配置开箱即用请用 Cloudflare Pages 方案。

### 请求模式说明

| 模式 | 说明 |
| --- | --- |
| 自动(默认) | 依次尝试：同源代理 → 直连 → 自定义代理，取第一个成功者 |
| 同源代理 | `/api/usage`，部署在 CF Pages（或任意实现同源代理的站点）时生效 |
| 直连 | 直接请求 opencode.ai，仅当 API 开启 CORS 或浏览器环境允许时可用 |
| 自定义代理 | 填模板 URL，支持 `{url}` 占位符，如 `https://corsproxy.io/?url={url}` |

## 项目结构

```
├── _worker.js              # CF Pages 同源代理桥（构建时复制进 dist/）
├── index.html              # Vite 入口
├── src/
│   ├── api.ts              # 请求模式解析 + 超时 + 回退链
│   ├── storage.ts          # localStorage 持久化（含 schema 版本迁移）
│   ├── store.ts            # 响应式状态（添加/删除/改名）
│   ├── types.ts            # 类型与窗口元信息
│   ├── utils/              # parse（响应/行解析、受限判定）format（时间/打码）sort（排序）
│   ├── composables/useTicker.ts  # 全局 1s 心跳（倒计时）
│   └── components/         # StatsBar / KeyForm / KeyCard / WindowCell / SettingsModal
└── tests/                  # parse / api / store / sort / worker / App 集成 共 39 例
```

## 安全说明

- Key 仅保存在**当前浏览器** localStorage，不上传任何服务器；页面为纯静态，无后端存储。
- 同源代理模式下请求仍由浏览器直发（经 Cloudflare 透传），Key 不落第三方。
- 请勿将页面部署在不受你信任的域名下（恶意脚本可窃取 localStorage）。
- localStorage 对同源下所有 JS 可见，这是纯前端方案的固有权衡。

## API 参考

```
GET https://opencode.ai/zen/go/v1/usage
Authorization: Bearer <OPENCODE_API_KEY>

200 → {"usage":{"rolling":{"status":"ok","percent":0,"resetsAt":"..."},
                "weekly":{...},"monthly":{...}}}
401 → {"type":"error","error":{"type":"AuthError","message":"Unauthorized"}}
```
