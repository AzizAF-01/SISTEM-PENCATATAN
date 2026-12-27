import { useEffect, useId, useRef, useState } from 'react'

export interface ActionMenuItem {
  label: string
  onClick: () => void
  disabled?: boolean
  tone?: 'default' | 'danger'
  dividerBefore?: boolean
}

interface ActionMenuProps {
  label?: string
  items: ActionMenuItem[]
  align?: 'left' | 'right'
}

export function ActionMenu({ label = 'Lainnya', items, align = 'right' }: ActionMenuProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const menuId = useId()

  const focusMenuItem = (index: number) => {
    const enabled = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])') || []
    )
    if (enabled.length === 0) return
    const wrapped = ((index % enabled.length) + enabled.length) % enabled.length
    enabled[wrapped]?.focus()
  }

  useEffect(() => {
    if (!open) return
    const raf = window.requestAnimationFrame(() => focusMenuItem(0))

    const handlePointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setOpen(false)
        triggerRef.current?.focus()
      } else if (e.key === 'Tab') {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.cancelAnimationFrame(raf)
      document.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const enabled = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])') || []
    )
    if (enabled.length === 0) return
    const currentIndex = enabled.indexOf(document.activeElement as HTMLButtonElement)

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      focusMenuItem(currentIndex < 0 ? 0 : currentIndex + 1)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      focusMenuItem(currentIndex < 0 ? enabled.length - 1 : currentIndex - 1)
    } else if (e.key === 'Home') {
      e.preventDefault()
      focusMenuItem(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      focusMenuItem(enabled.length - 1)
    }
  }

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault()
            setOpen(true)
          }
        }}
        className="btn-secondary whitespace-nowrap"
      >
        <span>{label}</span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
          aria-hidden="true"
          className={`transition-transform duration-[var(--dur-micro)] ease-[var(--ease-out)] ${
            open ? 'rotate-180' : ''
          }`}
        >
          <path
            d="M3.5 5.25L7 8.75L10.5 5.25"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          onKeyDown={handleMenuKeyDown}
          className={`absolute ${
            align === 'left' ? 'left-0' : 'right-0'
          } z-[var(--z-dropdown)] mt-1.5 min-w-[210px] rounded-card border border-rule bg-surface py-1 shadow-card`}
        >
          {items.map((item) => (
            <div key={item.label}>
              {item.dividerBefore && <div className="my-1 border-t border-rule" role="separator" />}
              <button
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  if (item.disabled) return
                  setOpen(false)
                  item.onClick()
                }}
                className={`flex min-h-[36px] w-full items-center px-3.5 py-2 text-left text-sm font-medium transition-colors duration-[var(--dur-micro)] disabled:cursor-not-allowed disabled:opacity-50 ${
                  item.tone === 'danger'
                    ? 'text-danger-ink hover:bg-danger-soft focus-visible:bg-danger-soft'
                    : 'text-ink hover:bg-paper-2 focus-visible:bg-paper-2'
                }`}
              >
                {item.label}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
