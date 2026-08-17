#!/usr/bin/env node
/**
 * 构建后把 CF Pages 同源代理桥复制进 dist/，
 * 使 dist 目录可直接整体部署到 Cloudflare Pages。
 */
import { copyFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const src = join(root, '_worker.js')
const dst = join(root, 'dist', '_worker.js')

if (!existsSync(src)) {
  console.error('[copy-worker] 未找到 _worker.js，跳过')
  process.exit(1)
}
copyFileSync(src, dst)
console.log('[copy-worker] _worker.js → dist/_worker.js')
