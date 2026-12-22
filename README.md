<p align="center">
  <img src="https://raw.githubusercontent.com/fexh10/ramis.js/main/assets/logo.png" alt="Ramis.js" width="360" />
</p>

<h1 align="center">Ramis.js</h1>

<p align="center">
  Build interactive presentations with React.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/ramisjs"><img src="https://img.shields.io/npm/v/ramisjs?color=16a34a" alt="npm version" /></a>
  <img src="https://img.shields.io/badge/React-18%20%7C%2019-61dafb" alt="React 18 and 19" />
  <img src="https://img.shields.io/badge/TypeScript-ready-3178c6" alt="TypeScript" />
  <img src="https://img.shields.io/badge/license-MIT-16a34a" alt="MIT License" />
</p>

Ramis.js is an open-source, code-first presentation library for React and TypeScript. It combines slide-based presentations with interactive React components, presenter tools, and customizable themes.

Built on top of [Reveal.js](https://revealjs.com/), Ramis.js provides a declarative React API without requiring direct interaction with the underlying presentation engine. Create anything from a simple slide deck to an interactive technical presentation with rich content and custom controls.

## Features

| Feature             | Description                                                                     |
| ------------------- | ------------------------------------------------------------------------------- |
| Declarative slides  | Compose presentations with React components and JSX.                            |
| Layout              | Arrange content with flex and grid components, shared defaults, and typography. |
| Interactive content | Carousels, tabs, and contextual detail panels.                                  |
| Presenter tools     | Laser pointer, pen, highlighter, eraser, and annotation history.                |
| Animations          | Fragments, slide transitions, and Auto-Animate.                                 |
| Theming             | Built-in themes, custom backgrounds, and scoped styles.                         |
| Navigation          | Fullscreen, slide selection, progress indicators, and keyboard shortcuts.       |
| Extensibility       | Custom controls and the `usePresentation` hook.                                 |
| TypeScript          | Fully typed public API and bundled type declarations.                           |

## Getting started

Install Ramis.js in your React project:

```bash
npm install ramisjs
```

Ramis.js supports React and React DOM 18 and 19.

### Your first presentation

```tsx
import { Presentation, Slide } from 'ramisjs'
import 'ramisjs/styles.css'

export default function App() {
  return (
    <Presentation slideNumber="c/t" progress>
      <Slide>
        <h1>Hello, Ramis.js!</h1>
        <p>Build presentations with React.</p>
      </Slide>

      <Slide>
        <h2>More than slides</h2>
        <p>Compose your presentation with React components.</p>
      </Slide>
    </Presentation>
  )
}
```

### Layout and typography

Use `fullPage` on a standalone deck or give an embedded deck a sized parent. Use `slideDefaults` for shared canvas spacing and `typography` for deck-wide text styles.

```tsx
import { Box, Grid, Presentation, Slide } from 'ramisjs'
import 'ramisjs/styles.css'

export default function App() {
  return (
    <Presentation
      fullPage
      slideDefaults={{ padding: 80, gap: 24, background: { color: '#f5f8fc' } }}
      typography={{ fontSize: 44, h1: { fontSize: 88, margin: 0 } }}
    >
      <Slide title="Pilot results">
        <h1>Pilot results</h1>
        <Grid columns={2} gap={24}>
          <Box padding={32} background="#d9e7fa">
            12 teams onboarded
          </Box>
          <Box padding={32} background="#e6edf6">
            Two-day median setup
          </Box>
        </Grid>
      </Slide>
    </Presentation>
  )
}
```

See the [layout components](https://ramisjs.vercel.app/docs/layout-components) and [slide styling](https://ramisjs.vercel.app/docs/slide-styling) guides for nesting, sizing, and overrides.

### Interactive components

Use regular React components alongside the interactive components provided by Ramis.js.

```tsx
import {
  Presentation,
  Slide,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from 'ramisjs'
import 'ramisjs/styles.css'

export default function App() {
  return (
    <Presentation>
      <Slide>
        <h2>Interactive content</h2>
        <Tabs defaultValue="overview">
          <TabsList aria-label="Presentation information">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="details">Details</TabsTrigger>
          </TabsList>
          <TabsContent value="overview">A brief introduction.</TabsContent>
          <TabsContent value="details">Additional information.</TabsContent>
        </Tabs>
      </Slide>
    </Presentation>
  )
}
```

### Themes

Choose a built-in theme or customize the appearance of your presentation.

```tsx
import { Presentation, Slide, presentationThemes } from 'ramisjs'
import 'ramisjs/styles.css'

export default function App() {
  return (
    <Presentation
      presentationTheme={presentationThemes.academic}
      slideNumber="c/t"
    >
      <Slide>
        <h1>Academic presentation</h1>
      </Slide>
    </Presentation>
  )
}
```

Available presets: `default`, `academic`, `midnight`, `editorial`, and `minimal`.

### Custom controls

Build your own navigation interface using the public presentation hook.

```tsx
import { Presentation, Slide, usePresentation } from 'ramisjs'
import 'ramisjs/styles.css'

function Navigation() {
  const { previous, next, canPrevious, canNext } = usePresentation()

  return (
    <nav aria-label="Presentation navigation">
      <button onClick={previous} disabled={!canPrevious}>
        Previous
      </button>
      <button onClick={next} disabled={!canNext}>
        Next
      </button>
    </nav>
  )
}

export default function App() {
  return (
    <Presentation showToolbar={false} controls={<Navigation />}>
      <Slide>First slide</Slide>
      <Slide>Second slide</Slide>
    </Presentation>
  )
}
```

## Documentation

Read the [official documentation](https://ramisjs.vercel.app/docs) for installation, guides, examples, and API reference. The documentation site source and local development instructions are in [docs](./docs). The [playground](./playground) contains additional examples.

## Development

```bash
npm ci
npm run setup:hooks
npm run build
npm test
```

Run `npm run dev` to open the playground. Use `?layout=embedded` or `?layout=full-page` to try the same deck in either mode, and `?styling` for a complete deck using the layout and typography APIs.

## Built with

- [React](https://react.dev/) for declarative slides and components.
- [Reveal.js](https://revealjs.com/) for the presentation engine.
- [Embla Carousel](https://www.embla-carousel.com/) for swipeable carousels and autoplay.
- [Tailwind CSS](https://tailwindcss.com/) for scoped utility styles.
- [Lucide](https://lucide.dev/) for interface icons.

## License

Ramis.js is released under the [MIT License](./LICENSE).

Third-party notices are in [`licenses/`](./licenses/) for [Reveal.js](./licenses/reveal.js.txt), [Tailwind CSS](./licenses/tailwindcss.txt), [Embla Carousel](./licenses/embla-carousel.txt), and [Lucide](./licenses/lucide-react.txt).
