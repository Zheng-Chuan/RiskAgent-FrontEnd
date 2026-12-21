import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig(() => {
  const apiProxyTarget = process.env.VITE_API_PROXY_TARGET ?? 'http://127.0.0.1:18080'

  return {
    plugins: [react()],
    build: {
      rolldownOptions: {
        input: {
          workspace: path.resolve(__dirname, 'index.html'),
          agentic: path.resolve(__dirname, 'tools/agentic/index.html'),
          graph: path.resolve(__dirname, 'tools/graph/index.html'),
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      proxy: {
        '^/rag/(?:v1/|healthz$|readyz$)': {
          target: process.env.RAG_PROXY_TARGET ?? 'http://127.0.0.1:8001',
          changeOrigin: true,
          rewrite: (path) => path.slice(4),
        },
        '^/graph/(?:v1/|healthz$|readyz$)': {
          target: process.env.GRAPH_PROXY_TARGET ?? 'http://127.0.0.1:8000',
          changeOrigin: true,
          rewrite: (path) => path.slice(6),
        },
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
      },
    },
  }
})
