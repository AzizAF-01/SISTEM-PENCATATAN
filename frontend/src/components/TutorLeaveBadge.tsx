import { useEffect, useId, useRef, useState } from 'react'
import type { ScheduleSession } from '../types'

interface TutorLeaveBadgeProps {
  session: ScheduleSession
  onEditSession?: () => void
  onManageLeave?: () => void
}

export function TutorLeaveBadge({ session, onEditSession, onManageLeave }: TutorLeaveBadgeProps) {
  const popoverId = useId()
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const popoverRef = useRef<HTMLDivElement | null>(null)
  const [hovered, setHovered] = useState(false)
  const [pinned, setPinned] = useState(false)
  const [coords, setCoords] = useState<{ top: number; left: number; placement: 'bottom' | 'top' }>({
    top: 0,
    left: 0,
    placement: 'bottom'
  })

  const open = hovered || pinned

  const updatePosition = () => {
    const el = triggerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const width = 288
    const estimatedHeight = 170
    const padding = 12
    const spaceBelow = window.innerHeight - rect.bottom
    const placement = spaceBelow < estimatedHeight && rect.top > estimatedHeight ? 'top' : 'bottom'
    let left = rect.left
    if (left + width > window.innerWidth - padding) {
      left = Math.max(padding, window.innerWidth - width - padding)
    }
    if (left < padding) left = padding
    const top = placement === 'bottom' ? rect.bottom + 6 : Math.max(padding, rect.top - 6)
    setCoords({ top, left, placement })
  }

  useEffect(() => {
    if (!open) return
    updatePosition()
    const onScrollOrResize = () => updatePosition()
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setPinned(false)
        setHovered(false)
        triggerRef.current?.focus()
      }
    }
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        pinned &&
        !triggerRef.current?.contains(target) &&
        !popoverRef.current?.contains(target)
      ) {
        setPinned(false)
      }
    }
    window.addEventListener('scroll', onScrollOrResize, true)
    window.addEventListener('resize', onScrollOrResize)
    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onPointerDown)
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true)
      window.removeEventListener('resize', onScrollOrResize)
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onPointerDown)
    }
  }, [open, pinned])

  if (!session.tutorOnLeave) return null

  const scopeText = session.tutorLeaveSession || 'Semua Sesi (Seharian)'
  const reasonText = session.tutorLeaveReason || 'Tidak ada catatan alasan.'

  return (
    <span className="inline-flex items-center">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        aria-label={`Detail izin tentor ${session.tutorName}`}
        onMouseEnter={() => {
          updatePosition()
          setHovered(true)
        }}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => {
          updatePosition()
          setHovered(true)
        }}
        onBlur={(e) => {
          if (!popoverRef.current?.contains(e.relatedTarget as Node)) {
            setHovered(false)
          }
        }}
        onClick={(e) => {
          e.stopPropagation()
          updatePosition()
          setPinned((prev) => !prev)
        }}
        className="inline-flex min-h-[24px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-pill border border-warn-rule bg-warn-soft px-2.5 py-0.5 text-xs font-semibold text-warn-ink transition-colors hover:border-danger-rule hover:bg-danger-soft hover:text-danger-ink"
      >
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-danger" aria-hidden="true" />
        Tentor Izin
      </button>

      {open && (
        <div
          ref={popoverRef}
          id={popoverId}
          role="dialog"
          aria-label={`Catatan izin tentor ${session.tutorName}`}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          style={{
            position: 'fixed',
            top: coords.top,
            left: coords.left,
            transform: coords.placement === 'top' ? 'translateY(-100%)' : undefined,
            width: 288
          }}
          className="z-[var(--z-modal)] rounded-card border border-warn-rule bg-surface p-3.5 text-left shadow-lift"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-bold text-danger-ink">
              Tentor Izin — {session.tutorName}
            </p>
            {pinned && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setPinned(false)
                  setHovered(false)
                  triggerRef.current?.focus()
                }}
                className="inline-flex min-h-[24px] items-center rounded-input px-2 text-xs font-medium text-muted hover:bg-paper-2 hover:text-ink"
                aria-label="Tutup catatan izin"
              >
                Tutup
              </button>
            )}
          </div>
          <dl className="mt-2 space-y-1.5 text-xs">
            <div>
              <dt className="font-medium text-muted">Sesi Izin</dt>
              <dd className="mono-figure text-ink">{scopeText}</dd>
            </div>
            <div>
              <dt className="font-medium text-muted">Catatan / Alasan</dt>
              <dd className="whitespace-pre-wrap text-ink-2">{reasonText}</dd>
            </div>
          </dl>
          {(onEditSession || onManageLeave) && (
            <div className="mt-3 flex flex-wrap gap-1.5 border-t border-rule pt-2.5">
              {onEditSession && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setPinned(false)
                    setHovered(false)
                    onEditSession()
                  }}
                  className="btn-secondary btn-sm whitespace-nowrap"
                >
                  Ganti Tentor / Edit
                </button>
              )}
              {onManageLeave && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setPinned(false)
                    setHovered(false)
                    onManageLeave()
                  }}
                  className="btn-ghost btn-sm whitespace-nowrap"
                >
                  Kelola Izin
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </span>
  )
}
