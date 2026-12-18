import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import dts from 'vite-plugin-dts'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    dts({
      compilerOptions: { stripInternal: true },
      copyDtsFiles: true,
      include: ['src'],
      exclude: [
        'src/adapters',
        'src/react/keyboard.ts',
        'src/react/overlay.ts',
        'src/react/OverlayDialog.tsx',
        'src/react/carousel/useCarousel.ts',
        'src/react/tabs/visibility.ts',
        'src/react/Toolbar.tsx',
        'src/react/SlideMenu.tsx',
        'src/react/ThemeMenu.tsx',
        'src/react/useTheme.ts',
        'src/react/tools',
        'src/tools/{canvas,geometry,history,laser,pointerGesture,surface}.ts',
      ],
      entryRoot: 'src',
    }),
  ],
  build: {
    lib: {
      entry: 'src/index.ts',
      formats: ['es'],
      fileName: 'index',
      cssFileName: 'styles',
    },
    rolldownOptions: {
      external: [
        /^(react|react-dom|reveal\.js|lucide-react|embla-carousel-react|embla-carousel-autoplay)(\/|$)/,
      ],
    },
  },
  test: { coverage: { include: ['src/**/*.{ts,tsx}'] } },
})
