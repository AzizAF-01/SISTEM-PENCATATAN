import { useEffect, useState } from 'react'
import { getAppAPI } from '../api/client'
import type { CentralEvent } from '../types'
import { StatusBadge } from '../components/StatusBadge'

export function EventsPage() {
  const [events, setEvents] = useState<CentralEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [title, setTitle] = useState('')
  const [eventType, setEventType] = useState<'TRY_OUT' | 'SEMESTER_2' | 'OTHER'>('TRY_OUT')
  const [startDate, setStartDate] = useState('2026-12-27')
  const [endDate, setEndDate] = useState('2026-12-27')
  const [blocksRegular, setBlocksRegular] = useState(true)
  const [notes, setNotes] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const list = await getAppAPI().GetEvents()
      setEvents(list || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar event pusat.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setNotice('')
    try {
      await getAppAPI().CreateEventWithTemplate({
        title,
        eventType,
        startDate,
        endDate,
        blocksRegular,
        notes
      })
      setTitle('')
      setNotes('')
      setNotice('Event pusat dibuat beserta template checklist persiapan otomatis.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat event pusat.')
    }
  }

  const handleToggleChecklist = async (itemId: number, currentStatus: string) => {
    const next = currentStatus === 'DONE' ? 'TODO' : 'DONE'
    await getAppAPI().ToggleChecklistItem(itemId, next)
    await load()
  }

  const handleDelete = async (id: number) => {
    await getAppAPI().DeleteEvent(id)
    await load()
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-ink">Persiapan Event Pusat</h1>
        <p className="mt-0.5 text-sm text-muted">
          Kelola agenda Try Out dan Pembukaan Kelas Semester 2 dengan template checklist otomatis dan deteksi bentrok jadwal reguler.
        </p>
      </div>

      {error && <div className="rounded border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{error}</div>}
      {notice && <div className="rounded border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{notice}</div>}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <form onSubmit={(e) => void handleCreate(e)} className="rounded-lg border border-line bg-white p-4 space-y-3 h-fit">
          <h2 className="text-sm font-semibold text-ink">Tambah Event Pusat Baru</h2>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Nama Event</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Try Out UTBK Nasional #2"
              className="w-full rounded border border-line px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Template Checklist</label>
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value as typeof eventType)}
              className="w-full rounded border border-line bg-white px-3 py-2 text-sm"
            >
              <option value="TRY_OUT">Try Out Pusat (6 tugas standar)</option>
              <option value="SEMESTER_2">Pembukaan Kelas Semester 2 (6 tugas standar)</option>
              <option value="OTHER">Event Lainnya (3 tugas standar)</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Tanggal Mulai</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded border border-line px-2.5 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Tanggal Selesai</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded border border-line px-2.5 py-2 text-sm tabular-nums"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={blocksRegular}
              onChange={(e) => setBlocksRegular(e.target.checked)}
              className="rounded border-line"
            />
            <span>Blokir KBM reguler (tampilkan kelas yang perlu reschedule)</span>
          </label>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Catatan Pusat</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Instruksi khusus dari pusat"
              className="w-full rounded border border-line px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover"
          >
            Buat Event & Checklist
          </button>
        </form>

        <div className="lg:col-span-2 space-y-4">
          {loading ? (
            <div className="rounded-lg border border-line bg-white p-6 text-sm text-muted">Memuat event pusat...</div>
          ) : events.length === 0 ? (
            <div className="rounded-lg border border-line bg-white p-8 text-center text-sm text-muted">
              Belum ada event pusat tercatat.
            </div>
          ) : (
            events.map((ev) => {
              const items = ev.checklist || []
              const done = items.filter((i) => i.status === 'DONE').length
              const pct = items.length > 0 ? Math.round((done / items.length) * 100) : 0
              return (
                <div key={ev.id} className="rounded-lg border border-line bg-white p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-ink">{ev.title}</h3>
                        <StatusBadge
                          label={ev.eventType === 'TRY_OUT' ? 'Try Out' : ev.eventType === 'SEMESTER_2' ? 'Semester 2' : 'Lainnya'}
                          tone="brand"
                        />
                        <StatusBadge label={`${done}/${items.length} selesai (${pct}%)`} tone={pct === 100 ? 'success' : 'warning'} />
                      </div>
                      <p className="mt-1 text-xs text-muted tabular-nums">
                        Pelaksanaan: {ev.startDate}{ev.endDate !== ev.startDate ? ` s.d. ${ev.endDate}` : ''}
                        {ev.notes ? ` | ${ev.notes}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDelete(ev.id)}
                      className="text-xs font-medium text-red-700 hover:underline"
                    >
                      Hapus Event
                    </button>
                  </div>

                  {/* Progress bar */}
                  <div className="h-2 w-full rounded bg-paper overflow-hidden border border-line">
                    <div className="h-full bg-brand transition-all" style={{ width: `${pct}%` }} />
                  </div>

                  {ev.impactedSessions && ev.impactedSessions.length > 0 && (
                    <div className="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                      <p className="font-semibold">Sesi Reguler Terdampak (Perlu Reschedule agar Tetap 3x/Minggu):</p>
                      <ul className="mt-1 list-disc pl-5 space-y-0.5">
                        {ev.impactedSessions.map((s) => (
                          <li key={s.id}>
                            <span className="tabular-nums">{s.date} {s.startTime}-{s.endTime}</span>: {s.className} ({s.subjectCode})
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="divide-y divide-line rounded border border-line">
                    {items.map((item) => (
                      <label
                        key={item.id}
                        className="flex items-center justify-between gap-3 px-3 py-2 text-xs hover:bg-paper cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={item.status === 'DONE'}
                            onChange={() => void handleToggleChecklist(item.id, item.status)}
                            className="rounded border-line"
                          />
                          <span className={item.status === 'DONE' ? 'line-through text-muted' : 'text-ink font-medium'}>
                            {item.taskName}
                          </span>
                        </div>
                        <span className="shrink-0 text-muted tabular-nums">
                          {item.picName} | Tenggat: {item.dueDate}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
