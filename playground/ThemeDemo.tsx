import { useId, useState } from 'react'
import {
  Carousel,
  CarouselItem,
  DetailPanel,
  Fragment,
  Highlight,
  InfoTrigger,
  Presentation,
  Slide,
  SlideGroup,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  presentationThemes,
} from '../src'
import type { AspectRatio, PresentationTheme } from '../src'

const themes = {
  ...presentationThemes,
  custom: {
    ...presentationThemes.academic,
    highlightColor: '#15803d',
    style: {
      ...presentationThemes.academic.style,
      '--ramis-slide-number-font-size': '20px',
    },
  } satisfies PresentationTheme,
}

function DeliveryExample() {
  const panel = useId()
  return (
    <>
      <p className="demo-theme-summary">
        <Highlight>Orders</Highlight> shipped{' '}
        <Fragment as="span" effect="highlight-current">
          within two days
        </Fragment>
        <InfoTrigger target={panel} aria-label="View delivery details" />
      </p>
      <Tabs variant="pills">
        <TabsList aria-label="Delivery report">
          <TabsTrigger value="stages">Stages</TabsTrigger>
          <TabsTrigger value="notes">Notes</TabsTrigger>
        </TabsList>
        <TabsContent value="stages">
          <Carousel aria-label="Delivery stages" counter expandable>
            <CarouselItem caption="Order accepted by the warehouse">
              <p>Received</p>
            </CarouselItem>
            <CarouselItem caption="Parcel handed to the carrier">
              <p>Dispatched</p>
            </CarouselItem>
          </Carousel>
        </TabsContent>
        <TabsContent value="notes">
          <p>Delivery estimates use business days.</p>
        </TabsContent>
      </Tabs>
      <DetailPanel id={panel} title="Delivery details">
        <p>
          The <Highlight>warehouse</Highlight> scans each parcel before
          dispatch.
        </p>
      </DetailPanel>
    </>
  )
}

export function ThemeDemo({
  aspectRatio,
  close,
}: {
  aspectRatio: AspectRatio
  close(): void
}) {
  const [selected, setSelected] = useState<keyof typeof themes>('default')
  return (
    <div className="demo-themes">
      <div className="demo-theme-picker">
        <button type="button" onClick={close}>
          Back to playground
        </button>
        <label>
          Presentation theme{' '}
          <select
            value={selected}
            onChange={(event) =>
              setSelected(event.target.value as keyof typeof themes)
            }
          >
            <option value="default">Default</option>
            <option value="academic">Academic</option>
            <option value="midnight">Midnight</option>
            <option value="editorial">Editorial</option>
            <option value="minimal">Minimal</option>
            <option value="custom">Custom academic</option>
          </select>
        </label>
      </div>
      <Presentation
        aspectRatio={aspectRatio}
        presentationTheme={themes[selected]}
        slideNumber="c/t"
        progress
      >
        <Slide title="Delivery report" className="demo-theme-slide">
          <h1>Delivery report</h1>
          <DeliveryExample />
        </Slide>
        <SlideGroup
          accentColor={selected === 'midnight' ? '#c4b5fd' : '#7540b8'}
        >
          <Slide
            title="Group and slide overrides"
            className="demo-theme-slide"
            highlightColor={selected === 'midnight' ? '#6ee7b7' : '#0f766e'}
          >
            <h1>Delivery report</h1>
            <p>Violet group accent and a teal slide highlight.</p>
            <DeliveryExample />
          </Slide>
        </SlideGroup>
      </Presentation>
    </div>
  )
}
