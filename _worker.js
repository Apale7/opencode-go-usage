/**
 * Cloudflare Pages 同源代理桥 (advanced mode `_worker.js`)
 *
 * 页面(index.html)是纯静态资源；本 worker 只把浏览器发往
 * /api/* 的请求透传到 opencode.ai/zen/go/v1/*，从而绕过该 API
 * 未开启 CORS 的限制。Key 只存在于请求的 Authorization 头中，
 * 直接走浏览器 → Cloudflare → opencode.ai，不经任何第三方。
 *
 * 部署：把整个目录推到 Cloudflare Pages 即可自动生效（零配置）。
 * 本地预览：npx wrangler pages dev .
 */

const UPSTREAM = 'https://opencode.ai/zen/go/v1';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: corsHeaders() });
      }
      const target = UPSTREAM + url.pathname.slice('/api'.length) + url.search;
      const method = request.method.toUpperCase();
      const resp = await fetch(target, {
        method,
        headers: request.headers,
        body: (method === 'GET' || method === 'HEAD') ? undefined : request.body,
        redirect: 'follow',
      });
      return new Response(resp.body, {
        status: resp.status,
        statusText: resp.statusText,
        headers: {
          'content-type': resp.headers.get('content-type') ?? 'application/json',
          'cache-control': 'no-store',
          ...corsHeaders(),
        },
      });
    }

    // 其余路径：正常托管静态资源
    return env.ASSETS.fetch(request);
  },
};

function corsHeaders() {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'authorization, content-type',
    'access-control-max-age': '86400',
  };
}
