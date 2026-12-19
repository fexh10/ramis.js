// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { useState } from 'react'
import {
  DetailPanel,
  InfoTrigger,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../../src'
import { deck, Example } from './fixtures'
import { active, button, playing } from './helpers'
import { setupCarousel } from './setup'

setupCarousel()

test('closes a tab-owned expansion when a controlled tab changes and keeps the live carousel mounted', async () => {
  function Scene() {
    const [value, setValue] = useState('gallery')
    return (
      <>
        <button onClick={() => setValue('other')}>Select other</button>
        <Tabs value={value} onValueChange={setValue}>
          <TabsList aria-label="Example">
            <TabsTrigger value="gallery">Gallery tab</TabsTrigger>
            <TabsTrigger value="other">Other tab</TabsTrigger>
          </TabsList>
          <TabsContent value="gallery">
            <Example expandable />
          </TabsContent>
          <TabsContent value="other">Other panel</TabsContent>
        </Tabs>
      </>
    )
  }
  await deck(<Scene />)
  fireEvent.click(button('Count 0'))
  fireEvent.click(button('Next item'))
  fireEvent.click(button('Expand carousel'))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  fireEvent.click(screen.getByText('Select other'))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.queryByRole('region', { name: 'Gallery' })).toBeNull()
  fireEvent.click(screen.getByRole('tab', { name: 'Gallery tab' }))
  expect(active(2)).toBeInTheDocument()
  fireEvent.click(button('Previous item'))
  expect(button('Count 1')).toBeVisible()
})

test('moves the same interactive content through expansion, fullscreen and focus restoration', async () => {
  const root = await deck(<Example variant="overlay" dots />, {
    controls: <button>Custom control</button>,
  })
  const requestFullscreen = vi.fn()
  root.requestFullscreen = requestFullscreen
  const expand = button('Expand carousel')
  const counter = button('Count 0')
  const custom = within(root).getByRole('button', { name: 'Custom control' })
  fireEvent.click(counter)
  fireEvent.click(button('Pause autoplay'))
  fireEvent.click(expand)
  const dialog = screen.getByRole('dialog', { name: 'Expanded Gallery' })
  expect(dialog.parentElement?.parentElement).toBe(root)
  expect(custom.closest('[inert]')).toBeInTheDocument()
  expect(requestFullscreen).not.toHaveBeenCalled()
  const slot = root.querySelector('.ramis-carousel-slot')!
  expect(slot.firstElementChild).toHaveAttribute('aria-hidden', 'true')
  expect(slot.firstElementChild).toHaveStyle({
    width: '300px',
    height: '100px',
    visibility: 'hidden',
  })
  expect(within(dialog).getByRole('button', { name: 'Count 1' })).toBe(counter)
  expect(screen.getByLabelText('Close expanded carousel')).toHaveFocus()
  const fullscreen = vi.fn<() => Element | null>().mockReturnValue(root)
  Object.defineProperty(document, 'fullscreenElement', {
    configurable: true,
    get: fullscreen,
  })
  fireEvent(document, new Event('fullscreenchange'))
  expect(root).toHaveAttribute('data-fullscreen')
  expect(custom.closest('[inert]')).toBeInTheDocument()
  custom.focus()
  expect(screen.getByLabelText('Close expanded carousel')).toHaveFocus()
  fireEvent.click(button('Next item'))
  expect(within(dialog).getByText('2 / 3')).toBeInTheDocument()
  expect(within(dialog).getByText('Execution')).toBeInTheDocument()
  playing(false)
  fireEvent.keyDown(button('Next item'), { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(slot.querySelector('div[style*="visibility: hidden"]')).toBeNull()
  expect(expand).toHaveFocus()
  expect(within(root).getByRole('button', { name: 'Custom control' })).toBe(
    custom,
  )
  expect(custom.closest('[inert]')).toBeNull()
  expect(active(2)).toBeInTheDocument()
  expect(screen.getByLabelText('First')).toHaveClass('present')
  fireEvent.click(button('Previous item'))
  expect(button('Count 1')).toBe(counter)
  fullscreen.mockReturnValue(null)
  fireEvent(document, new Event('fullscreenchange'))
  expect(root).not.toHaveAttribute('data-fullscreen')
})

test('reopens the parent panel with its carousel selection and expandable trigger focus', async () => {
  const root = await deck(
    <>
      <InfoTrigger target="detail">Details</InfoTrigger>
      <DetailPanel id="detail" title="Detail">
        <Example
          variant="overlay"
          style={{
            '--ramis-carousel-expanded-max-width': '75%',
            '--ramis-carousel-expanded-max-height': '70%',
          }}
        />
      </DetailPanel>
    </>,
    { controls: <button>Custom control</button> },
  )
  const trigger = screen.getByRole('button', { name: 'Details' })
  const custom = within(root).getByRole('button', { name: 'Custom control' })
  fireEvent.click(trigger)
  const detail = screen.getByRole('dialog', { name: 'Detail' })
  const closeDetail = within(detail).getByLabelText('Close details')
  expect(detail).not.toHaveClass('ramis-carousel-expanded')
  expect(custom.closest('[inert]')).toBeInTheDocument()
  const expand = button('Expand carousel')
  fireEvent.click(expand)
  const lightbox = screen.getByRole('dialog', { name: 'Expanded Gallery' })
  const closeLightbox = within(lightbox).getByLabelText(
    'Close expanded carousel',
  )
  closeDetail.focus()
  expect(closeLightbox).toHaveFocus()
  expect(custom.closest('[inert]')).toBeInTheDocument()
  expect(lightbox).toHaveClass('ramis-carousel-expanded')
  expect(
    lightbox.style.getPropertyValue('--ramis-carousel-expanded-max-width'),
  ).toBe('75%')
  expect(
    lightbox.style.getPropertyValue('--ramis-carousel-expanded-max-height'),
  ).toBe('70%')
  fireEvent.click(button('Next item'))
  fireEvent.click(closeLightbox)
  expect(screen.getByRole('dialog', { name: 'Detail' })).toBe(detail)
  expect(expand).toHaveFocus()
  expect(custom.closest('[inert]')).toBeInTheDocument()
  expect(active(2)).toBeInTheDocument()

  const slot = expand.closest<HTMLElement>('.ramis-carousel-slot')!
  fireEvent.click(expand)
  const reopened = screen.getByRole('dialog', { name: 'Expanded Gallery' })
  slot.hidden = true
  await waitFor(() => expect(reopened).not.toBeInTheDocument())
  expect(screen.getByRole('dialog', { name: 'Detail' })).toBe(detail)
  expect(closeDetail).toHaveFocus()

  slot.hidden = false
  fireEvent.click(expand)
  expect(
    screen.getByRole('dialog', { name: 'Expanded Gallery' }),
  ).toBeInTheDocument()
  trigger.hidden = true
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(root).toHaveFocus()
  expect(within(root).getByRole('button', { name: 'Custom control' })).toBe(
    custom,
  )
  expect(custom.closest('[inert]')).toBeNull()
})
