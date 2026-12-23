import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import dts from 'vite-plugin-dts'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    dts({
      compilerOptions: { stripInternal: true },
      copyDtsFiles: true,
      // Emit the public entry points and the types their signatures use.
      include: [
        'src/index.ts',
        'src/plugins.ts',
        'src/math/types.ts',
        'src/highlight/{types.ts,Code.tsx}',
        'src/markdown/{types.ts,MarkdownSlides.tsx}',
        'src/styles.d.ts',
        'src/core/{background,plugins,presentation}.ts',
        'src/react/{appearance,context,presentationThemes,slideStyling}.ts',
        'src/react/{DetailPanel,Fragment,Highlight,InfoTrigger,Layout,Slide,SlideGroup}.tsx',
        'src/react/carousel/{Carousel,CarouselItem}.tsx',
        'src/react/carousel/carouselConfig.ts',
        'src/react/presentation/Presentation.tsx',
        'src/react/tabs/Tabs.tsx',
        'src/tools/config.ts',
      ],
      entryRoot: 'src',
    }),
  ],
  build: {
    lib: {
      entry: { index: 'src/index.ts', plugins: 'src/plugins.ts' },
      formats: ['es'],
      cssFileName: 'styles',
    },
    rolldownOptions: {
      external: [
        /^(react|react-dom|reveal\.js|lucide-react|embla-carousel-react|embla-carousel-autoplay)(\/|$)/,
      ],
    },
  },
  test: {
    coverage: { include: ['src/**/*.{ts,tsx}'] },
    onUnhandledError(error) {
      if (
        error.message === 'e.cancelAnimationFrame is not a function' &&
        error.stack?.includes('reveal.js/dist/reveal.mjs')
      ) {
        return false
      }
    },
  },
})
