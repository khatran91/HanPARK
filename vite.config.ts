import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { sites } from '@openai/sites-vite-plugin'

const repositoryName = process.env.GITHUB_REPOSITORY?.split('/')[1] ?? 'HanPARK'

export default defineConfig(({ isSsrBuild }) => ({
  base: process.env.GITHUB_PAGES === 'true' ? `/${repositoryName}/` : '/',
  plugins: [react(), sites()],
  build: isSsrBuild
    ? {
        copyPublicDir: false,
        emptyOutDir: false,
        outDir: 'dist/server',
        rollupOptions: {
          output: {
            entryFileNames: 'index.js',
            format: 'es',
          },
        },
      }
    : {
        outDir: 'dist/client',
      },
  test: {
    environment: 'jsdom',
    globals: true,
  },
}))
