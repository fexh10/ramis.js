import { useIsomorphicLayoutEffect } from './useIsomorphicLayoutEffect.js'
import { useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { isOverlayOpen, useOverlay } from './overlay'
import { OverlayDialog } from './OverlayDialog'
import { useTools } from './tools/context'

export interface DetailPanelProps {
  id: string
  title?: string
  children?: ReactNode
  className?: string
  /** Keep content mounted after the first opening. Defaults to true. */
  keepMounted?: boolean
}

export function DetailPanel({
  id,
  title,
  children,
  className,
  keepMounted = true,
}: DetailPanelProps): ReactElement | null {
  const { active, register, close, panelTool } = useOverlay()
  const { enabled } = useTools()
  const [token] = useState(() => Symbol())
  const [retainedRoot, setRetainedRoot] = useState<HTMLElement>()
  useIsomorphicLayoutEffect(() => register(id, token), [register, id, token])
  const openRoot =
    active && isOverlayOpen(active, token) ? active.root : undefined
  // Keep the portal in the same container for the lifetime of its content.
  const nextRetainedRoot = keepMounted ? (openRoot ?? retainedRoot) : undefined
  if (nextRetainedRoot !== retainedRoot) setRetainedRoot(nextRetainedRoot)
  const root = openRoot ?? nextRetainedRoot
  if (!root) return null

  return (
    <OverlayDialog
      root={root}
      token={token}
      title={title}
      label="Details"
      closeLabel="Close details"
      className={className}
      open={!!openRoot}
      current={active?.token === token}
      laser={enabled && panelTool === 'laser'}
      close={close}
    >
      {children}
    </OverlayDialog>
  )
}
