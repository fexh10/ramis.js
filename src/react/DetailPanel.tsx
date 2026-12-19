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
}

export function DetailPanel({
  id,
  title,
  children,
  className,
}: DetailPanelProps): ReactElement | null {
  const { active, register, close, panelTool } = useOverlay()
  const { enabled } = useTools()
  const [token] = useState(() => Symbol())
  useIsomorphicLayoutEffect(() => register(id, token), [register, id, token])
  if (!active || !isOverlayOpen(active, token)) return null

  return (
    <OverlayDialog
      root={active.root}
      token={token}
      title={title}
      label="Details"
      closeLabel="Close details"
      className={className}
      current={active.token === token}
      laser={enabled && panelTool === 'laser'}
      close={close}
    >
      {children}
    </OverlayDialog>
  )
}
