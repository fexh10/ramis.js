import { ArrowUpRight } from 'lucide-react'
import { cloneElement, isValidElement } from 'react'
import type { HTMLAttributes, MouseEvent, ReactElement, ReactNode } from 'react'
import { useOverlay } from './overlay'

export interface InfoTriggerProps {
  target: string
  icon?: ReactNode
  children?: ReactElement | string | number
  className?: string
  'aria-label'?: string
}

export function InfoTrigger({
  target,
  icon,
  children,
  className,
  'aria-label': label,
}: InfoTriggerProps): ReactElement {
  const { open } = useOverlay()
  const activate = (event: MouseEvent<HTMLElement>) => {
    if (event.defaultPrevented) return
    event.preventDefault()
    open(target, event.currentTarget)
  }
  if (isValidElement<HTMLAttributes<HTMLElement>>(children)) {
    const props = children.props
    const needsButton =
      typeof children.type === 'string' &&
      !['button', 'input', 'select', 'textarea', 'summary'].includes(
        children.type,
      ) &&
      !(children.type === 'a' && 'href' in props && props.href != null) &&
      (!props.role || props.role === 'button')
    return cloneElement(children, {
      ...(needsButton && {
        role: 'button',
        tabIndex: props.tabIndex ?? 0,
        onKeyDown(event) {
          props.onKeyDown?.(event)
          if (event.defaultPrevented || event.target !== event.currentTarget)
            return
          if (event.key === ' ') event.preventDefault()
          if (event.key === 'Enter' && !event.repeat)
            event.currentTarget.click()
        },
        onKeyUp(event) {
          props.onKeyUp?.(event)
          if (
            !event.defaultPrevented &&
            event.target === event.currentTarget &&
            event.key === ' '
          )
            event.currentTarget.click()
        },
      }),
      'aria-haspopup': 'dialog',
      'aria-label': label ?? props['aria-label'],
      className: ['ramis-custom-trigger', props.className, className]
        .filter(Boolean)
        .join(' '),
      onClick(event) {
        props.onClick?.(event)
        activate(event)
      },
    })
  }
  return (
    <button
      type="button"
      className={`${children == null ? 'ramis-info-trigger' : 'ramis-custom-trigger'} ${className ?? ''}`.trim()}
      aria-label={label ?? (children == null ? 'More information' : undefined)}
      aria-haspopup="dialog"
      onClick={activate}
    >
      {children ??
        (icon === undefined ? (
          <ArrowUpRight aria-hidden size="1.25em" />
        ) : (
          <span aria-hidden="true" className="ramis-trigger-icon">
            {icon}
          </span>
        ))}
    </button>
  )
}
