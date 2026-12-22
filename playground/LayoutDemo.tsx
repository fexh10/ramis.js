import { useState } from 'react'
import { Fragment, Presentation, Slide } from '../src'
import { LayoutComponentsSlide } from './LayoutComponentsSlide'

const alignments = ['left', 'center', 'right', 'stretch'] as const
const verticalAlignments = [
  'top',
  'center',
  'bottom',
  'space-between',
  'space-around',
  'space-evenly',
] as const

export function LayoutDemo({ fullPage }: { fullPage: boolean }) {
  const [align, setAlign] = useState<(typeof alignments)[number]>('left')
  const [valign, setValign] =
    useState<(typeof verticalAlignments)[number]>('top')
  const [padding, setPadding] = useState(80)
  const [gap, setGap] = useState(24)

  const deck = (
    <Presentation
      fullPage={fullPage}
      slideNumber="c/t"
      controls={
        <div className="demo-custom-controls">
          <a href="?">Main playground</a>{' '}
          <a href={fullPage ? '?layout=embedded' : '?layout=full-page'}>
            {fullPage ? 'Open embedded example' : 'Open full-page example'}
          </a>{' '}
          <label>
            Align{' '}
            <select
              value={align}
              onChange={(event) => setAlign(event.target.value as typeof align)}
            >
              {alignments.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>{' '}
          <label>
            Vertical align{' '}
            <select
              value={valign}
              onChange={(event) =>
                setValign(event.target.value as typeof valign)
              }
            >
              {verticalAlignments.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>{' '}
          <label>
            Padding ({padding}){' '}
            <input
              type="range"
              min={0}
              max={160}
              value={padding}
              onChange={(event) => setPadding(event.target.valueAsNumber)}
            />
          </label>{' '}
          <label>
            Gap ({gap}){' '}
            <input
              type="range"
              min={0}
              max={120}
              value={gap}
              onChange={(event) => setGap(event.target.valueAsNumber)}
            />
          </label>
        </div>
      }
    >
      <Slide
        title="Full logical canvas"
        align={align}
        valign={valign}
        padding={padding}
        gap={gap}
        style={{ background: '#f5f8fc', fontSize: 56 }}
      >
        <h1 style={{ margin: 0, background: '#d9e7fa' }}>Layout foundations</h1>
        <p style={{ margin: 0, background: '#d9e7fa' }}>
          The tinted area covers the 1920 × 1080 slide canvas.
        </p>
        <Fragment as="p" style={{ margin: 0, background: '#d9e7fa' }}>
          Advance once to reveal this fragment.
        </Fragment>
      </Slide>
      <Slide
        title="CSS lengths"
        align="stretch"
        valign="center"
        padding="4% 6%"
        gap="0.5em"
        textAlign="center"
        style={{ background: '#f5f8fc', fontSize: 56 }}
      >
        <h2 style={{ margin: 0, background: '#d9e7fa' }}>CSS lengths</h2>
        <p style={{ margin: 0 }}>
          These blocks stretch while their text is centered.
        </p>
      </Slide>
      <Slide
        title="Existing custom CSS"
        className="demo"
        align="stretch"
        valign="bottom"
        padding={24}
        gap={8}
        style={{ background: '#f5f8fc' }}
      >
        <h2>Existing custom CSS</h2>
        <p>
          The main playground’s CSS class overrides this slide’s layout props.
        </p>
      </Slide>
      <LayoutComponentsSlide />
    </Presentation>
  )

  return fullPage ? (
    deck
  ) : (
    <div
      style={{
        width: 'min(90%, 960px)',
        height: 'min(75dvh, 660px)',
        margin: '2rem auto',
      }}
    >
      {deck}
    </div>
  )
}
