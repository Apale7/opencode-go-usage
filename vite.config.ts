import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  base: './', // 相对路径，兼容 github.io 子路径等任意部署位置
  server: {
    proxy: {
      // 开发环境模拟 CF Pages 同源代理：/api/* → opencode.ai/zen/go/v1/*
      '/api': {
        target: 'https://opencode.ai',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api/, '/zen/go/v1'),
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
})
