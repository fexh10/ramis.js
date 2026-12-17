import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import dts from 'vite-plugin-dts'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    dts({ include: ['src'], entryRoot: 'src' }),
  ],
  build: {
    lib: {
      entry: 'src/index.ts',
      formats: ['es'],
      fileName: 'index',
      cssFileName: 'styles',
    },
    rolldownOptions: {
      external: [/^(react|react-dom|reveal\.js|lucide-react)(\/|$)/],
    },
  },
  test: { coverage: { include: ['src/**/*.{ts,tsx}'] } },
})
