import { useEffect, useId } from 'react'

interface ModalProps {
  open: boolean
  title: string
  subtitle?: string
  onClose: () => void
  children: React.ReactNode
  maxWidth?: string
  preventClose?: boolean
}

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-xl',
  preventClose = false
}: ModalProps) {
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !preventClose) onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose, preventClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center bg-scrim p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget && !preventClose) onClose()
      }}
    >
      <div className={`surface-modal w-full ${maxWidth} max-h-[90dvh] overflow-y-auto`}>
        <div className="flex items-start justify-between gap-4 border-b border-rule px-6 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-bold text-ink">
              {title}
            </h2>
            {subtitle && <p className="mt-1 text-xs text-muted">{subtitle}</p>}
          </div>
          <button
            type="button"
            disabled={preventClose}
            onClick={onClose}
            className="btn-secondary btn-sm shrink-0"
          >
            Tutup (Esc)
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  )
}
