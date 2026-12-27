import { useEffect, useId, useState } from 'react'
import { getAppAPI } from '../api/client'
import type { CentralEvent } from '../types'
import { StatusBadge } from '../components/StatusBadge'
import { Modal } from '../components/Modal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { SplitPanelSkeleton } from '../components/Skeleton'

interface EventsPageProps {
  defaultDate?: string
}

export function EventsPage({ defaultDate = '2026-12-27' }: EventsPageProps) {
  const baseId = useId()
  const [events, setEvents] = useState<CentralEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [createOpen, setCreateOpen] = useState(false)
  const [createError, setCreateError] = useState('')
  const [title, setTitle] = useState('')
  const [eventType, setEventType] = useState<'TRY_OUT' | 'SEMESTER_2' | 'OTHER'>('TRY_OUT')
  const [startDate, setStartDate] = useState(defaultDate)
  const [endDate, setEndDate] = useState(defaultDate)
  const [blocksRegular, setBlocksRegular] = useState(true)
  const [notes, setNotes] = useState('')

  const [pendingDelete, setPendingDelete] = useState<CentralEvent | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setStartDate(defaultDate)
    setEndDate(defaultDate)
  }, [defaultDate])

  const load = async (silent = false) => {
    if (!silent) setLoading(true)
    setError('')
    try {
      const list = await getAppAPI().GetEvents()
      setEvents(list || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar event pusat.')
    } finally {
      if (!silent) setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const openCreateModal = () => {
    setCreateError('')
    setCreateOpen(true)
  }

  const closeCreateModal = () => {
    if (creating) return
    setCreateOpen(false)
    setCreateError('')
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreateError('')
    setError('')
    setNotice('')

    if (!title.trim()) {
      setCreateError('Nama event pusat wajib diisi.')
      return
    }
    if (!startDate || !endDate) {
      setCreateError('Tanggal mulai dan tanggal selesai wajib diisi.')
      return
    }
    if (endDate < startDate) {
      setCreateError('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.')
      return
    }

    setCreating(true)
    try {
      await getAppAPI().CreateEventWithTemplate({
        title: title.trim(),
        eventType,
        startDate,
        endDate,
        blocksRegular,
        notes: notes.trim()
      })
      setTitle('')
      setNotes('')
      setCreateOpen(false)
      setNotice('Event pusat dibuat beserta template checklist persiapan otomatis.')
      await load(true)
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Gagal membuat event pusat.')
    } finally {
      setCreating(false)
    }
  }

  const handleToggleChecklist = async (eventId: number, itemId: number, currentStatus: string) => {
    const next = currentStatus === 'DONE' ? 'TODO' : 'DONE'
    const previous = events
    setError('')

    setEvents((prev) =>
      prev.map((ev) =>
        ev.id !== eventId
          ? ev
          : {
              ...ev,
              checklist: (ev.checklist || []).map((item) =>
                item.id === itemId ? { ...item, status: next } : item
              )
            }
      )
    )

    try {
      await getAppAPI().ToggleChecklistItem(itemId, next)
      await load(true)
    } catch (err) {
      setEvents(previous)
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status checklist event.')
    }
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    setError('')
    setNotice('')
    try {
      await getAppAPI().DeleteEvent(pendingDelete.id)
      setPendingDelete(null)
      setNotice('Event pusat berhasil dihapus.')
      await load(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus event pusat.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-ink">Event Pusat</h1>
        <button type="button" onClick={openCreateModal} className="btn-primary whitespace-nowrap">
          + Tambah Event
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-input border border-danger-rule bg-danger-soft px-4 py-2.5 text-sm text-danger-ink"
        >
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="btn-danger btn-sm">
            Muat Ulang
          </button>
        </div>
      )}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-input border border-ok-rule bg-ok-soft px-4 py-2.5 text-sm text-ok-ink"
        >
          {notice}
        </div>
      )}

      {loading ? (
        <SplitPanelSkeleton />
      ) : events.length === 0 ? (
        <div className="surface-panel space-y-3 p-8 text-center">
          <p className="text-sm text-muted">
            Belum ada event pusat tercatat. Klik “+ Tambah Event” untuk membuat agenda baru.
          </p>
          <button type="button" onClick={openCreateModal} className="btn-secondary btn-sm">
            + Tambah Event
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {events.map((ev) => {
            const items = ev.checklist || []
            const done = items.filter((i) => i.status === 'DONE').length
            const pct = items.length > 0 ? Math.round((done / items.length) * 100) : 0
            const typeLabel =
              ev.eventType === 'TRY_OUT' ? 'Try Out' : ev.eventType === 'SEMESTER_2' ? 'Semester 2' : 'Lainnya'

            return (
              <article key={ev.id} className="surface-panel space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-base font-bold text-ink">{ev.title}</h2>
                      <StatusBadge
                        label={`${done}/${items.length} tugas (${pct}%)`}
                        tone={pct === 100 ? 'success' : 'warning'}
                      />
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {typeLabel} &middot;{' '}
                      <span className="mono-figure">
                        {ev.startDate}
                        {ev.endDate !== ev.startDate ? ` s.d. ${ev.endDate}` : ''}
                      </span>
                      {ev.notes ? ` · ${ev.notes}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(ev)}
                    className="btn-ghost-danger shrink-0"
                  >
                    Hapus
                  </button>
                </div>

                <div
                  className="progress-track"
                  role="progressbar"
                  aria-label={`Progres persiapan ${ev.title}`}
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="progress-fill" style={{ transform: `scaleX(${pct / 100})` }} />
                </div>

                {ev.impactedSessions && ev.impactedSessions.length > 0 && (
                  <div role="status" className="rounded-input border border-warn-rule bg-warn-soft p-3 text-xs text-warn-ink">
                    <p className="font-semibold">
                      Sesi Reguler Terdampak (Perlu Reschedule agar Tetap 3x/Minggu):
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-5">
                      {ev.impactedSessions.map((s) => (
                        <li key={s.id}>
                          <span className="mono-figure">
                            {s.date} {s.startTime}-{s.endTime}
                          </span>
                          : {s.className} ({s.subjectCode})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="divide-y divide-rule border-t border-rule">
                  {items.map((item) => (
                    <label
                      key={item.id}
                      className="flex min-h-[36px] cursor-pointer flex-col gap-1 py-2.5 text-xs transition-colors duration-[var(--dur-micro)] hover:bg-paper sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={item.status === 'DONE'}
                          onChange={() => void handleToggleChecklist(ev.id, item.id, item.status)}
                          className="h-4 w-4 rounded border-muted accent-accent"
                        />
                        <span className={item.status === 'DONE' ? 'text-muted' : 'font-medium text-ink'}>
                          {item.taskName}
                        </span>
                      </div>
                      <span className="mono-figure text-muted sm:shrink-0">
                        {item.picName} &middot; Tenggat {item.dueDate}
                      </span>
                    </label>
                  ))}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Create Event Modal */}
      <Modal
        open={createOpen}
        onClose={closeCreateModal}
        preventClose={creating}
        title="Tambah Event Pusat Baru"
        subtitle="Otomatis membuat checklist persiapan sesuai template event."
        maxWidth="max-w-lg"
      >
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-3.5">
          {createError && (
            <div role="alert" className="rounded-input border border-danger-rule bg-danger-soft p-3 text-xs text-danger-ink">
              {createError}
            </div>
          )}
          <div>
            <label htmlFor={`${baseId}-title`} className="mb-1 block text-xs font-medium text-muted">
              Nama Event
            </label>
            <input
              id={`${baseId}-title`}
              type="text"
              required
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                if (createError) setCreateError('')
              }}
              placeholder="Contoh: Try Out UTBK Nasional #2"
              className="field"
            />
          </div>
          <div>
            <label htmlFor={`${baseId}-type`} className="mb-1 block text-xs font-medium text-muted">
              Template Checklist
            </label>
            <select
              id={`${baseId}-type`}
              value={eventType}
              onChange={(e) => setEventType(e.target.value as typeof eventType)}
              className="field"
            >
              <option value="TRY_OUT">Try Out Pusat (6 tugas standar)</option>
              <option value="SEMESTER_2">Pembukaan Kelas Semester 2 (6 tugas standar)</option>
              <option value="OTHER">Event Lainnya (3 tugas standar)</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor={`${baseId}-start`} className="mb-1 block text-xs font-medium text-muted">
                Tanggal Mulai
              </label>
              <input
                id={`${baseId}-start`}
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value)
                  if (createError) setCreateError('')
                }}
                className="field mono-figure"
              />
            </div>
            <div>
              <label htmlFor={`${baseId}-end`} className="mb-1 block text-xs font-medium text-muted">
                Tanggal Selesai
              </label>
              <input
                id={`${baseId}-end`}
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value)
                  if (createError) setCreateError('')
                }}
                className="field mono-figure"
              />
            </div>
          </div>
          <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-xs text-ink">
            <input
              type="checkbox"
              checked={blocksRegular}
              onChange={(e) => setBlocksRegular(e.target.checked)}
              className="h-4 w-4 rounded border-muted accent-accent"
            />
            <span>Blokir KBM reguler (tampilkan kelas yang perlu reschedule)</span>
          </label>
          <div>
            <label htmlFor={`${baseId}-notes`} className="mb-1 block text-xs font-medium text-muted">
              Catatan Pusat
            </label>
            <textarea
              id={`${baseId}-notes`}
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Instruksi khusus dari pusat"
              className="field-textarea"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-rule pt-4">
            <button type="button" disabled={creating} onClick={closeCreateModal} className="btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={creating} className="btn-primary whitespace-nowrap">
              {creating ? 'Membuat…' : 'Buat Event & Checklist'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Hapus Event Pusat?"
        description={
          pendingDelete
            ? `Agenda “${pendingDelete.title}” beserta seluruh item checklist persiapannya akan dihapus.`
            : ''
        }
        confirmLabel="Hapus Event"
        busy={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
