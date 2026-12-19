import { render, within, waitFor } from '@testing-library/react'
import { StrictMode, useState } from 'react'
import type { ReactNode } from 'react'
import { expect } from 'vitest'
import { Carousel, CarouselItem, Presentation, Slide } from '../../src'
import type { CarouselProps } from '../../src'

export function Counter() {
  const [count, setCount] = useState(0)
  return <button onClick={() => setCount(count + 1)}>Count {count}</button>
}

export function Example(props: CarouselProps) {
  return (
    <Carousel aria-label="Gallery" {...props}>
      <CarouselItem
        caption="Pipeline"
        className="custom-item"
        style={{ color: 'red' }}
      >
        <Counter />
      </CarouselItem>
      <>
        <CarouselItem caption={<strong>Execution</strong>}>
          <label>
            Position <input type="range" defaultValue={50} />
          </label>
        </CarouselItem>
        <CarouselItem caption="Delivery">
          <img src="/console.png" alt="Delivery console" />
        </CarouselItem>
      </>
    </Carousel>
  )
}

export async function deck(
  children: ReactNode,
  options: { another?: boolean; controls?: ReactNode } = {},
) {
  const view = render(
    <StrictMode>
      <Presentation controls={options.controls}>
        <Slide title="First">{children}</Slide>
        <Slide title="Second">
          {options.another && <Example aria-label="Other gallery" />}
        </Slide>
      </Presentation>
    </StrictMode>,
  )
  const root = view.container.firstElementChild as HTMLElement
  await waitFor(() => {
    expect(root).toHaveAttribute('aria-busy', 'false')

    const carousels = within(root).queryAllByRole('region', {
      name: /gallery/i,
    })

    for (const carousel of carousels) {
      if (
        carousel.closest(
          '.fragment:not(.visible), section:not(.present), [hidden], [inert]',
        )
      ) {
        continue
      }

      const next = within(carousel).queryByRole('button', {
        name: 'Next item',
      })

      if (next) {
        expect(next).toBeEnabled()
      }
    }
  })

  return root
}
