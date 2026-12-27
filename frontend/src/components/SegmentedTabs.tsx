import { useRef } from 'react'

export interface SegmentedTabItem<T extends string> {
  id: T
  label: string
  badge?: number | string
  alertDot?: boolean
  alertLabel?: string
}

interface SegmentedTabsProps<T extends string> {
  tabs: Array<SegmentedTabItem<T>>
  activeId: T
  onChange: (id: T) => void
  ariaLabel: string
  idPrefix: string
  fullWidth?: boolean
}

export function SegmentedTabs<T extends string>({
  tabs,
  activeId,
  onChange,
  ariaLabel,
  idPrefix,
  fullWidth = false
}: SegmentedTabsProps<T>) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = -1
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length
    else if (e.key === 'Home') nextIndex = 0
    else if (e.key === 'End') nextIndex = tabs.length - 1

    if (nextIndex >= 0) {
      e.preventDefault()
      const targetTab = tabs[nextIndex]
      if (targetTab) {
        onChange(targetTab.id)
        tabRefs.current[nextIndex]?.focus()
      }
    }
  }

  return (
    <div
      className={`segmented-tabs ${fullWidth ? 'w-full justify-between' : ''}`}
      role="tablist"
      aria-label={ariaLabel}
    >
      {tabs.map((tab, idx) => {
        const active = tab.id === activeId
        return (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[idx] = el
            }}
            id={`${idPrefix}-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={`${idPrefix}-panel-${tab.id}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`segmented-tab ${fullWidth ? 'flex-1 justify-center' : ''} ${
              active ? 'segmented-tab-active' : ''
            }`}
          >
            <span>{tab.label}</span>
            {tab.badge !== undefined && tab.badge !== null && tab.badge !== '' && (
              <span className="mono-figure rounded-full bg-warn-soft px-1.5 py-0.5 text-[10px] font-semibold text-warn-ink">
                {tab.badge}
              </span>
            )}
            {tab.alertDot && (
              <span
                className="h-2 w-2 rounded-full bg-warn"
                aria-label={tab.alertLabel || 'Ada peringatan'}
              />
            )}
          </button>
        )
      })}
    </div>
  )
}
