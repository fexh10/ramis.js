// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { createRef, StrictMode } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import {
  Box,
  Column,
  DetailPanel,
  Fragment,
  Grid,
  InfoTrigger,
  Presentation,
  Row,
  Slide,
  Spacer,
} from '../src'

afterEach(cleanup)

test('preserves direct nesting, standard div attributes, events and refs', () => {
  const ref = createRef<HTMLDivElement>()
  const onClick = vi.fn()
  render(
    <Column aria-label="Summary" gap={24}>
      <Row>
        <Box
          ref={ref}
          id="status"
          className="card"
          role="status"
          lang="en"
          onClick={onClick}
        >
          On schedule
        </Box>
        <Spacer data-testid="spacer" />
      </Row>
      <Grid columns={2}>
        <Box>First</Box>
        <Box>Second</Box>
      </Grid>
    </Column>,
  )

  const column = screen.getByLabelText('Summary')
  const status = screen.getByRole('status')
  expect(column.children).toHaveLength(2)
  expect(column.firstElementChild).toHaveAttribute(
    'data-ramis-container',
    'row',
  )
  expect(column.firstElementChild?.firstElementChild).toBe(status)
  expect(column.lastElementChild?.children).toHaveLength(2)
  expect(ref.current).toBe(status)
  expect(status).toHaveAttribute('lang', 'en')
  expect(status).toHaveClass('card')
  expect(screen.getByTestId('spacer')).toHaveAttribute('aria-hidden', 'true')
  expect(column.style.height).toBe('')
  fireEvent.click(status)
  expect(onClick).toHaveBeenCalledOnce()
})

test('applies numeric and CSS lengths and gives explicit style precedence', () => {
  render(
    <Box
      data-testid="box"
      width={280}
      height="30%"
      minWidth={120}
      minHeight="2em"
      maxWidth="50%"
      maxHeight={480}
      padding="12px 24px"
      margin={16}
      gap={8}
      grow={2}
      shrink={0}
      background="#eef4ff"
      style={{ width: '75%', '--surface-tone': '#112233' }}
    />,
  )

  const box = screen.getByTestId('box')
  expect(box).toHaveAttribute('data-ramis-container', 'column')
  expect(box.style).toMatchObject({
    width: '75%',
    height: '30%',
    minWidth: '120px',
    minHeight: '2em',
    maxWidth: '50%',
    maxHeight: '480px',
    padding: '12px 24px',
    margin: '16px',
    gap: '8px',
    flexGrow: '2',
    flexShrink: '0',
    backgroundColor: 'rgb(238, 244, 255)',
  })
  expect(box.style.getPropertyValue('--surface-tone')).toBe('#112233')
})

test('maps horizontal and vertical alignment for each layout and keeps text independent', () => {
  const { rerender } = render(
    <>
      <Box data-testid="box" textAlign="right" />
      <Row data-testid="row" align="right" valign="top" textAlign="left" />
      <Column data-testid="column" align="center" valign="space-evenly" />
      <Grid data-testid="grid" align="left" valign="bottom" />
    </>,
  )

  const box = screen.getByTestId('box')
  const row = screen.getByTestId('row')
  const column = screen.getByTestId('column')
  const grid = screen.getByTestId('grid')
  expect(box).toHaveAttribute('data-ramis-container', 'box')
  expect(box.style.textAlign).toBe('right')
  expect(row).toHaveStyle({
    justifyContent: 'right',
    alignItems: 'start',
    textAlign: 'left',
  })
  expect(column).toHaveStyle({ justifyContent: 'space-evenly' })
  expect(column).toHaveAttribute('data-ramis-column-align', 'center')
  expect(grid).toHaveStyle({ justifyItems: 'left', alignItems: 'end' })

  rerender(
    <>
      <Box data-testid="box" valign="center" />
      <Row data-testid="row" align="stretch" />
      <Column data-testid="column" valign="stretch" />
      <Grid data-testid="grid" valign="space-between" />
    </>,
  )
  expect(box).toHaveAttribute('data-ramis-container', 'column')
  expect(row).toHaveAttribute('data-ramis-stretch')
  expect(column).toHaveAttribute('data-ramis-stretch')
  expect(grid).toHaveStyle({ alignContent: 'space-between' })
  expect(grid.style.alignItems).toBe('')
})

test.each([
  [3, 'repeat(3, minmax(0px, 1fr))'],
  ['auto minmax(0, 2fr)', 'auto minmax(0px, 2fr)'],
  [0, 'repeat(1, minmax(0px, 1fr))'],
  [1.5, 'repeat(1, minmax(0px, 1fr))'],
  [undefined, ''],
])('uses %s as the grid column configuration', (columns, tracks) => {
  render(<Grid columns={columns} data-testid="grid" />)
  expect(screen.getByTestId('grid').style.gridTemplateColumns).toBe(tracks)
})

test('switches spacer sizing via flex basis without imposing a width or height', () => {
  const { rerender } = render(<Spacer data-testid="spacer" />)
  const spacer = screen.getByTestId('spacer')
  expect(spacer).toHaveStyle({
    flexGrow: '1',
    flexShrink: '0',
    flexBasis: '0px',
  })
  rerender(<Spacer data-testid="spacer" grow={3} />)
  expect(spacer.style.flexGrow).toBe('3')
  rerender(<Spacer data-testid="spacer" size={32} />)
  expect(spacer).toHaveStyle({
    flexGrow: '0',
    flexShrink: '0',
    flexBasis: '32px',
  })
  rerender(
    <Spacer data-testid="spacer" size="2em" style={{ flexBasis: '3em' }} />,
  )
  expect(spacer.style.flexBasis).toBe('3em')
  expect(spacer.style.width).toBe('')
  expect(spacer.style.height).toBe('')
})

test('discovers fragments and detail triggers inside a nested slide in StrictMode', async () => {
  const { container } = render(
    <StrictMode>
      <Presentation>
        <Slide title="Pilot review" padding={48}>
          <Column grow={1}>
            <Grid columns={2}>
              <Box>
                <Fragment>Next milestone</Fragment>
                <InfoTrigger target="details">Read report</InfoTrigger>
              </Box>
            </Grid>
          </Column>
          <DetailPanel id="details" title="Pilot report">
            <Row>
              <Box>All teams onboarded</Box>
            </Row>
          </DetailPanel>
        </Slide>
        <Slide title="Second slide" />
      </Presentation>
    </StrictMode>,
  )
  const deck = container.querySelector('.ramis-root')!
  await waitFor(() => expect(deck).toHaveAttribute('aria-busy', 'false'))
  const fragment = screen.getByText('Next milestone')
  expect(fragment).not.toHaveClass('visible')
  fireEvent.keyDown(deck, { key: 'ArrowRight' })
  expect(fragment).toHaveClass('visible')
  fireEvent.click(screen.getByRole('button', { name: 'Read report' }))
  expect(
    screen.getByRole('dialog', { name: 'Pilot report' }),
  ).toHaveTextContent('All teams onboarded')
  fireEvent.click(screen.getByRole('button', { name: 'Close details' }))
  fireEvent.keyDown(deck, { key: 'ArrowRight' })
  expect(
    container.querySelector('.ramis-canvas > .present'),
  ).toHaveAccessibleName('Second slide')
})
