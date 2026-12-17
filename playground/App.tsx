import { useEffect, useRef, useState } from 'react'
import { Presentation, Slide, usePresentation } from '../src'

const ratio = '16:9'

function Counter() {
  const [count, setCount] = useState(0)
  return <button onClick={() => setCount(count + 1)}>Count · {count}</button>
}

function Status() {
  const { currentSlide, currentIndex, totalSlides, goTo, isFullscreen } =
    usePresentation()
  return (
    <>
      <p>
        {currentIndex + 1} / {totalSlides} · {currentSlide?.title} ·{' '}
        {isFullscreen ? 'Fullscreen' : 'Embedded'}
      </p>
      <button onClick={() => goTo(0)}>Back to start</button>
    </>
  )
}

export function App() {
  const container = useRef<HTMLElement>(null)
  useEffect(() => {
    container.current?.querySelector<HTMLElement>('.ramis-root')?.focus()
  }, [])
  return (
    <main ref={container}>
      <Presentation aspectRatio={ratio}>
        <Slide id="start" title="Introduction" className="demo">
          <small>01 / 05</small>
          <h1>Ramis.js</h1>
          <p>Use ← and → to move. Press F for fullscreen.</p>
        </Slide>
        <Slide title="Layout" className="demo">
          <small>02 / 05</small>
          <h2>One canvas</h2>
          <div className="pair">
            <span>{ratio}</span>
            <span>Resize the window to check the edges.</span>
          </div>
        </Slide>
        <Slide title="React state" className="demo">
          <small>03 / 05</small>
          <h2>Local state</h2>
          <p>Click, leave this slide, then come back.</p>
          <Counter />
        </Slide>
        <Slide title="Keyboard input" className="demo">
          <small>04 / 05</small>
          <h2>Type here</h2>
          <input
            aria-label="Sample text"
            defaultValue="Try arrows, Home, End and F"
          />
          <p>Click outside the field to resume navigation.</p>
        </Slide>
        <Slide title="Presentation state" className="demo">
          <small>05 / 05</small>
          <h2>Live state</h2>
          <Status />
        </Slide>
      </Presentation>
    </main>
  )
}
