import { ArrowUpRight, CodeXml } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Carousel,
  CarouselItem,
  Fragment,
  Highlight,
  InfoTrigger,
  DetailPanel,
  Presentation,
  Slide,
  SlideGroup,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  usePresentation,
} from '../src'
import type { Transition } from '../src'
import pipeline from './assets/carousel-pipeline.png'
import runs from './assets/carousel-runs.png'
import health from './assets/carousel-health.png'
import panorama from './assets/background-panorama.jpg'
import animatedBackground from './assets/background-wave.gif'
import backgroundMp4 from './assets/background-wave.mp4'
import backgroundWebm from './assets/background-wave.webm'
import { ThemeDemo } from './ThemeDemo'

const ratio =
  new URLSearchParams(window.location.search).get('ratio') === '4:3'
    ? '4:3'
    : '16:9'

const iframeBackground = `${import.meta.env.BASE_URL}background-preview.html`
const keyboardShortcuts = { toggleFullscreen: 'G', first: false } as const

const screenshots = [
  {
    src: pipeline,
    caption: 'Pipeline configuration',
    alt: 'Console showing the three enabled order processing stages',
  },
  {
    src: runs,
    caption: 'Execution history',
    alt: 'Console showing three successful pipeline runs',
  },
  {
    src: health,
    caption: 'Delivery health',
    alt: 'Console showing healthy request, order and delivery checks',
  },
]

function FlowCarousel({ minimal = false }: { minimal?: boolean }) {
  return (
    <Carousel
      variant={minimal ? 'minimal' : 'classic'}
      aria-label={minimal ? 'Request stages' : 'Request flow details'}
      autoplay={!minimal}
      counter={!minimal}
      expandable={!minimal}
    >
      <CarouselItem caption="Request received">
        <div className="demo-flow">
          <span>Browser</span>→
          <span>
            <Highlight>API</Highlight>
          </span>
        </div>
      </CarouselItem>
      <CarouselItem caption="Order retrieved">
        <div className="demo-flow">
          <span>API</span>→<span>Database</span>
        </div>
      </CarouselItem>
      <CarouselItem caption="Response returned">
        <div className="demo-flow">
          <span>API</span>→<span>Browser</span>
        </div>
      </CarouselItem>
    </Carousel>
  )
}

function Counter() {
  const [count, setCount] = useState(0)
  return <button onClick={() => setCount(count + 1)}>Count · {count}</button>
}

function BackgroundNote({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <div className="demo-background-note">
      <h2>{title}</h2>
      <p>{children}</p>
    </div>
  )
}

function VolumeSettings() {
  const [view, setView] = useState('volume')
  return (
    <Tabs variant="bordered" value={view} onValueChange={setView}>
      <TabsList aria-label="Volume settings">
        <TabsTrigger value="volume">Volume</TabsTrigger>
        <TabsTrigger value="notes">Notes</TabsTrigger>
      </TabsList>
      <TabsContent value="volume">
        <label>
          Volume <input type="range" defaultValue={40} />
        </label>
      </TabsContent>
      <TabsContent value="notes">
        <label>
          Notes <input type="text" />
        </label>
      </TabsContent>
    </Tabs>
  )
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

function DynamicUpdates({
  extraSlide,
  toggleSlide,
}: {
  extraSlide: boolean
  toggleSlide: () => void
}) {
  const [extraStep, setExtraStep] = useState(false)
  return (
    <>
      <div className="demo-actions">
        <button onClick={toggleSlide}>
          {extraSlide ? 'Remove slide' : 'Insert slide before this one'}
        </button>
        <button onClick={() => setExtraStep(!extraStep)}>
          {extraStep ? 'Remove fragment' : 'Add fragment'}
        </button>
      </div>
      {extraStep && (
        <Fragment>This fragment was added during the presentation.</Fragment>
      )}
    </>
  )
}

function CustomControls() {
  const {
    canPrevious,
    canNext,
    previous,
    next,
    fragmentStep,
    totalFragmentSteps,
    toolsAvailable,
    activeTool,
    selectTool,
    canUndo,
    canRedo,
    canClear,
    undoAnnotation,
    redoAnnotation,
    clearAnnotations,
  } = usePresentation()
  return (
    <div
      className="demo-custom-controls"
      role="group"
      aria-label="Custom presentation controls"
    >
      <button disabled={!canPrevious} onClick={previous}>
        Previous step
      </button>
      <button disabled={!canNext} onClick={next}>
        Next step
      </button>
      <output>
        Fragments {fragmentStep}/{totalFragmentSteps}
      </output>
      <button
        disabled={!toolsAvailable}
        aria-pressed={activeTool === 'pen'}
        onClick={() => selectTool(activeTool === 'pen' ? 'pointer' : 'pen')}
      >
        Draw
      </button>
      <button disabled={!canUndo} onClick={undoAnnotation}>
        Undo
      </button>
      <button disabled={!canRedo} onClick={redoAnnotation}>
        Redo
      </button>
      <button disabled={!canClear} onClick={clearAnnotations}>
        Clear
      </button>
    </div>
  )
}

export function App() {
  const container = useRef<HTMLElement>(null)
  const [transition, setTransition] = useState<Transition>('none')
  const [showThemes, setShowThemes] = useState(false)
  const [extraSlide, setExtraSlide] = useState(false)
  useEffect(() => {
    container.current?.querySelector<HTMLElement>('.ramis-root')?.focus()
  }, [showThemes])
  if (showThemes)
    return (
      <main ref={container}>
        <ThemeDemo aspectRatio={ratio} close={() => setShowThemes(false)} />
      </main>
    )
  return (
    <main ref={container}>
      <Presentation
        aspectRatio={ratio}
        className="demo-deck"
        controls={<CustomControls />}
        keyboardShortcuts={keyboardShortcuts}
        presentationTheme={{
          accentColor: '#315e9d',
          highlightColor: '#ad243e',
          background: { color: '#e8eff6' },
        }}
        backgroundTransition="slide"
        parallaxBackground={{
          image: panorama,
          size: '3000px 1375px',
          horizontal: 36,
          vertical: 0,
        }}
        slideNumber="c/t"
        transition={transition}
        transitionSpeed="fast"
        progress
      >
        <Slide id="start" title="Introduction" className="demo">
          <h1>Ramis.js</h1>
          <p>
            Use <Highlight>← and →</Highlight> to move. This deck uses G for
            fullscreen and disables the Home shortcut.
          </p>
          <p>
            In fullscreen, press N to toggle navigation and T to toggle
            presentation tools.
          </p>
          <button type="button" onClick={() => setShowThemes(true)}>
            Compare presentation themes
          </button>
          <a href="?layout=embedded">Explore layout foundations</a>
          <a href="?styling">Explore slide styling</a>
        </Slide>
        <Slide title="Layout" className="demo">
          <h2>One canvas</h2>
          <p>{ratio} · Resize the window to check the edges.</p>
          <div className="demo-cards">
            <div className="demo-card">
              <strong>Order</strong>
              <span>Order #42 has shipped.</span>
            </div>
            <div className="demo-card">
              <strong>Request flow</strong>
              <InfoTrigger target="flow" aria-label="View request flow" />
              <span>Browser, API and database</span>
            </div>
            <InfoTrigger target="messages">
              <button type="button" className="demo-card">
                <strong>Messages</strong>
                <ArrowUpRight aria-hidden size="1.25em" />
                <span>Inspect request and response</span>
              </button>
            </InfoTrigger>
          </div>
          <div className="demo-actions">
            <InfoTrigger
              target="messages"
              aria-label="Inspect API messages"
              icon={<CodeXml size="1.25em" />}
            />
            <InfoTrigger target="flow">
              <button type="button" className="demo-link">
                View the request diagram
              </button>
            </InfoTrigger>
          </div>
          <DetailPanel id="flow" title="Request flow">
            <FlowCarousel />
            <p>
              The API looks up the order and returns its current status to the
              browser.
            </p>
            <p>
              Press L and drag for a temporary mark. Press V to use the panel
              normally.
            </p>
          </DetailPanel>
          <DetailPanel id="messages" title="Order lookup">
            <Tabs defaultValue="request" className="demo-messages">
              <TabsList aria-label="Message">
                <TabsTrigger value="request">
                  <CodeXml size="1em" aria-hidden /> Request
                </TabsTrigger>
                <TabsTrigger value="response">Response</TabsTrigger>
              </TabsList>
              <TabsContent value="request">
                <pre>GET /orders/42</pre>
                <label>
                  Notes <input />
                </label>
              </TabsContent>
              <TabsContent value="response">
                <pre>{'200 OK\n{ "status": "shipped" }'}</pre>
              </TabsContent>
            </Tabs>
          </DetailPanel>
        </Slide>
        <Slide title="React state" className="demo">
          <h2>Local state</h2>
          <p>
            Press V and click the counter. Draw around it with P, then leave
            this slide and return.
          </p>
          <Counter />
        </Slide>
        <Slide title="Keyboard input" className="demo">
          <h2>Type here</h2>
          <input
            aria-label="Sample text"
            defaultValue="Try arrows, Home, End and F"
          />
          <p>Click outside the field to resume navigation.</p>
        </Slide>
        <Slide title="Carousel screenshots" className="demo demo-carousel">
          <h2>Operations console</h2>
          <Carousel
            variant="overlay"
            className="demo-screenshots"
            aria-label="Operations console screenshots"
          >
            {screenshots.map(({ src, caption, alt }) => (
              <CarouselItem key={src} caption={caption}>
                <img src={src} alt={alt} width={1120} height={480} />
              </CarouselItem>
            ))}
          </Carousel>
          <p>
            Drag in pointer mode. Press P to annotate, V to return, or F for
            fullscreen.
          </p>
        </Slide>
        <SlideGroup accentColor="#0f766e" highlightColor="#0f766e">
          <Slide title="Carousel presets" className="demo demo-carousel">
            <h2>Interactive examples</h2>
            <div className="demo-carousel-pair">
              <div>
                <h3>Classic</h3>
                <Carousel
                  aria-label="Interactive components"
                  interval={8000}
                  style={{ '--ramis-carousel-dot-active': '#7c3aed' }}
                >
                  <CarouselItem caption="Local React state">
                    <div className="demo-carousel-example">
                      <Counter />
                    </div>
                  </CarouselItem>
                  <CarouselItem caption="Editable content">
                    <VolumeSettings />
                  </CarouselItem>
                </Carousel>
              </div>
              <div>
                <h3>Minimal · manual playback</h3>
                <FlowCarousel minimal />
              </div>
            </div>
          </Slide>
          <SlideGroup accentColor="#5eead4" highlightColor="#fbbf24">
            <Slide
              title="Tabs"
              className="demo demo-dark demo-carousel demo-tabs"
              highlightColor="#9a3412"
            >
              <h2>Request walkthrough</h2>
              <Tabs variant="pills" className="demo-tabs-example">
                <TabsList aria-label="Request walkthrough">
                  <TabsTrigger value="flow">Request flow</TabsTrigger>
                  <TabsTrigger value="notes">Review</TabsTrigger>
                  <TabsTrigger value="export" disabled>
                    Export
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="flow">
                  <FlowCarousel />
                </TabsContent>
                <TabsContent value="notes">
                  <Counter />
                </TabsContent>
                <TabsContent value="export" />
              </Tabs>
              <p>Switch tabs to pause the flow. Return to resume it.</p>
            </Slide>
          </SlideGroup>
        </SlideGroup>
        <SlideGroup accentColor="#7044b7" highlightColor="#7044b7">
          <Slide
            id="sequential-fragments"
            title="Sequential fragments"
            className="demo"
          >
            <h2>System architecture</h2>
            <p>Use ← and → or the toolbar arrows to step through the list.</p>
            <ol>
              <Fragment as="li" effect="highlight">
                Client application
              </Fragment>
              <Fragment as="li" effect="highlight-current">
                Backend services
              </Fragment>
              <Fragment as="li">Database layer</Fragment>
            </ol>
          </Slide>
          <Slide
            id="grouped-fragments"
            title="Grouped fragments and carousel"
            className="demo demo-carousel"
          >
            <h2>Trace a request</h2>
            <ul>
              <Fragment as="li" effect="fade-in" index={0}>
                Receive the order
              </Fragment>
              <Fragment as="li" effect="fade-up" index={0}>
                Read from the database
              </Fragment>
              <Fragment as="li" effect="highlight-blue" index={1}>
                Return the result
              </Fragment>
            </ul>
            <Fragment effect="fade-in" className="demo-fragment-carousel">
              <FlowCarousel />
            </Fragment>
          </Slide>
        </SlideGroup>
        <Slide
          id="animation-start"
          title="Auto-Animate · Client"
          className="demo"
          autoAnimate
          autoAnimateId="request"
        >
          <h2>Request flow</h2>
          <div className="demo-cards demo-animation-start">
            <div className="demo-card" data-id="client">
              Client
            </div>
          </div>
        </Slide>
        <Slide
          id="animation-end"
          title="Auto-Animate · Client and API"
          className="demo"
          autoAnimate
          autoAnimateId="request"
          autoAnimateDuration={0.9}
          autoAnimateEasing="ease-in-out"
        >
          <h2>Request flow</h2>
          <div className="demo-cards">
            <div className="demo-card" data-id="server">
              API
            </div>
            <div className="demo-card" data-id="client">
              Client
            </div>
          </div>
        </Slide>
        <Slide
          id="slide-transitions"
          title="Slide transitions"
          className="demo"
          transition="fade"
          transitionSpeed="slow"
        >
          <h2>Slide transitions</h2>
          <label>
            Presentation transition{' '}
            <select
              value={transition}
              onChange={(event) =>
                setTransition(event.target.value as Transition)
              }
            >
              <option value="none">None</option>
              <option value="fade">Fade</option>
              <option value="slide">Slide</option>
              <option value="convex">Convex</option>
              <option value="concave">Concave</option>
              <option value="zoom">Zoom</option>
            </select>
          </label>
          <p>
            This slide uses a slow fade. Move to another slide to see the
            presentation transition.
          </p>
        </Slide>
        <Slide
          id="background-color"
          title="Solid background"
          className="demo demo-background"
        >
          <BackgroundNote title="Solid color">
            This slide inherits its background from the presentation theme.
          </BackgroundNote>
        </Slide>
        <SlideGroup
          background={{
            gradient: 'linear-gradient(130deg, #162040, #286f94, #3cb2a6)',
          }}
        >
          <Slide
            id="background-gradient"
            title="Gradient background"
            className="demo demo-background"
          >
            <BackgroundNote title="Group gradient">
              A group can replace the presentation background for every slide it
              contains.
            </BackgroundNote>
          </Slide>
          <SlideGroup
            background={{
              image: pipeline,
              size: 'auto 88%',
              position: 'right center',
              repeat: 'no-repeat',
              opacity: 0.9,
            }}
          >
            <Slide
              id="background-image"
              title="Image background"
              className="demo demo-background"
            >
              <BackgroundNote title="Positioned image">
                This nested group sets the image size, position, repeat and
                opacity.
              </BackgroundNote>
            </Slide>
            <Slide
              id="background-gif"
              title="Animated GIF background"
              className="demo demo-background"
              background={{ image: animatedBackground }}
              backgroundTransition="fade"
            >
              <BackgroundNote title="Animated GIF">
                Leave and return to see Reveal restart the animation where the
                browser supports it.
              </BackgroundNote>
            </Slide>
          </SlideGroup>
          <Slide
            id="background-video"
            title="Video background"
            className="demo demo-background"
            background={{
              video: [backgroundMp4, backgroundWebm],
              muted: true,
              loop: true,
              size: 'contain',
              opacity: 0.9,
            }}
            backgroundTransition="zoom"
          >
            <BackgroundNote title="Looping video">
              The muted video has MP4 and WebM sources. It starts when you enter
              the slide.
            </BackgroundNote>
          </Slide>
        </SlideGroup>
        <Slide
          id="background-iframe"
          title="Lazy iframe background"
          className="demo demo-background"
          background={{ iframe: iframeBackground, opacity: 0.9 }}
        >
          <BackgroundNote title="Lazy iframe">
            The page loads on entry. The slide is the interactive layer.
          </BackgroundNote>
        </Slide>
        <Slide
          id="background-iframe-interactive"
          title="Interactive iframe background"
          background={{
            iframe: `${iframeBackground}?interactive`,
            preload: true,
            interactive: true,
          }}
          backgroundTransition="none"
        />
        <SlideGroup background={null}>
          <Slide
            id="background-parallax"
            title="Parallax background"
            className="demo demo-background"
          >
            <BackgroundNote title="Parallax">
              This group clears the inherited solid color to reveal the
              panorama.
            </BackgroundNote>
          </Slide>
          <Slide
            id="background-parallax-next"
            title="Parallax movement"
            className="demo demo-background"
          >
            <BackgroundNote title="Horizontal movement">
              Move back and forth to see the panorama shift across the slide
              canvas.
            </BackgroundNote>
          </Slide>
        </SlideGroup>
        {extraSlide && (
          <Slide id="inserted-demo" title="Inserted slide" className="demo">
            <h2>Inserted slide</h2>
            <p>This slide was added without moving the active slide.</p>
          </Slide>
        )}
        <Slide
          id="annotation-demo"
          title="Presentation state"
          className="demo demo-dark"
        >
          <h2>Annotate the slide</h2>
          <p>
            Press L and drag for a temporary underline. Use H to highlight the
            text, P to underline it, or E to erase a saved mark.
          </p>
          <p>
            Use Undo, Redo, or Clear in the tools toolbar. Press G or resize the
            window to check that your marks stay aligned.
          </p>
          <Status />
          <DynamicUpdates
            extraSlide={extraSlide}
            toggleSlide={() => setExtraSlide((shown) => !shown)}
          />
        </Slide>
      </Presentation>
    </main>
  )
}
