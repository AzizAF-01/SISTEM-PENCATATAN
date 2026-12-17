import { useEffect, useState } from 'react'
import { getAppAPI } from '../api/client'
import type {
  ClassGroup,
  Room,
  ScheduleSession,
  Subject,
  TutorCandidate
} from '../types'
import { Modal } from './Modal'

interface SessionModalProps {
  open: boolean
  initialSession: Partial<ScheduleSession> | null
  classes: ClassGroup[]
  subjects: Subject[]
  rooms: Room[]
  onClose: () => void
  onSaved: () => void
}

export function SessionModal({
  open,
  initialSession,
  classes,
  subjects,
  rooms,
  onClose,
  onSaved
}: SessionModalProps) {
  const [classGroupId, setClassGroupId] = useState<number>(0)
  const [subjectId, setSubjectId] = useState<number>(0)
  const [tutorId, setTutorId] = useState<number>(0)
  const [roomId, setRoomId] = useState<number>(0)
  const [date, setDate] = useState('2026-12-17')
  const [startTime, setStartTime] = useState('16:00')
  const [endTime, setEndTime] = useState('17:30')
  const [executionStatus, setExecutionStatus] = useState<'PLANNED' | 'COMPLETED' | 'CANCELLED' | 'RESCHEDULED'>('PLANNED')
  const [notes, setNotes] = useState('')

  const [candidates, setCandidates] = useState<TutorCandidate[]>([])
  const [hardErrors, setHardErrors] = useState<string[]>([])
  const [warnings, setWarnings] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setHardErrors([])
    setWarnings([])
    setClassGroupId(initialSession?.classGroupId || classes[0]?.id || 0)
    setSubjectId(initialSession?.subjectId || subjects[0]?.id || 0)
    setTutorId(initialSession?.tutorId || 0)
    setRoomId(initialSession?.roomId || rooms[0]?.id || 0)
    setDate(initialSession?.date || '2026-12-17')
    setStartTime(initialSession?.startTime || '16:00')
    setEndTime(initialSession?.endTime || '17:30')
    setExecutionStatus(initialSession?.executionStatus || 'PLANNED')
    setNotes(initialSession?.notes || '')
  }, [open, initialSession, classes, subjects, rooms])

  useEffect(() => {
    if (!open || !date || !startTime || !endTime) return
    const loadCandidates = async () => {
      try {
        const list = await getAppAPI().RankTutorsForSlot(
          subjectId,
          date,
          startTime,
          endTime,
          initialSession?.id || 0
        )
        const safeList = list || []
        setCandidates(safeList)
        if (!tutorId && safeList.length > 0) {
          const firstAvail = safeList.find((c) => c.available) || safeList[0]
          setTutorId(firstAvail.tutorId)
        }
      } catch {
        setCandidates([])
      }
    }
    void loadCandidates()
  }, [open, subjectId, date, startTime, endTime, initialSession?.id])

  const submit = async (confirmWarnings: boolean) => {
    setSaving(true)
    setHardErrors([])
    try {
      const res = await getAppAPI().SaveSession(
        {
          id: initialSession?.id || 0,
          classGroupId,
          subjectId,
          tutorId,
          roomId,
          date,
          startTime,
          endTime,
          monthStatus: initialSession?.monthStatus || 'DRAFT',
          executionStatus,
          notes
        },
        confirmWarnings
      )
      if (!res.allowed) {
        setHardErrors(res.hardErrors || ['Gagal menyimpan sesi karena bentrok aturan.'])
        setWarnings(res.warnings || [])
        return
      }
      if (res.requiresConfirm && !confirmWarnings) {
        setWarnings(res.warnings || [])
        return
      }
      onSaved()
      onClose()
    } catch (err) {
      setHardErrors([err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan sesi.'])
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialSession?.id ? 'Edit Sesi Jadwal' : 'Tambah Sesi Jadwal Baru'}
      subtitle="Rekomendasi tentor otomatis mengutamakan Tentor Kontrak yang bebas bentrok Cabang Kebumen."
    >
      <div className="space-y-4">
        {hardErrors.length > 0 && (
          <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <p className="font-semibold">Diblokir oleh Aturan Sistem:</p>
            <ul className="mt-1 list-disc pl-5 space-y-0.5">
              {hardErrors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </div>
        )}

        {warnings.length > 0 && hardErrors.length === 0 && (
          <div className="rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <p className="font-semibold">Peringatan Kebijakan Jadwal:</p>
            <ul className="mt-1 list-disc pl-5 space-y-0.5">
              {warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => void submit(true)}
                className="rounded bg-amber-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800"
              >
                Tetap Simpan dengan Peringatan
              </button>
              <button
                type="button"
                onClick={() => setWarnings([])}
                className="rounded border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
              >
                Ubah Pilihan
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Kelas</label>
            <select
              value={classGroupId}
              onChange={(e) => setClassGroupId(Number(e.target.value))}
              className="w-full rounded border border-line bg-white px-3 py-2 text-sm text-ink"
            >
              <option value={0}>Pilih kelas...</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.program})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Mata Pelajaran</label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(Number(e.target.value))}
              className="w-full rounded border border-line bg-white px-3 py-2 text-sm text-ink"
            >
              <option value={0}>Pilih mapel...</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} - {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Tanggal</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded border border-line bg-white px-3 py-2 text-sm text-ink tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Jam Mulai</label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full rounded border border-line bg-white px-3 py-2 text-sm text-ink tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Jam Selesai</label>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full rounded border border-line bg-white px-3 py-2 text-sm text-ink tabular-nums"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-muted mb-1">
            Tentor (Urutan Prioritas: Kontrak & Bebas Kebumen di Atas)
          </label>
          <select
            value={tutorId}
            onChange={(e) => setTutorId(Number(e.target.value))}
            className="w-full rounded border border-line bg-white px-3 py-2 text-sm text-ink"
          >
            <option value={0}>Pilih tentor...</option>
            {candidates.map((c) => {
              const typeLabel = c.employmentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'
              const statusTag = !c.available
                ? `BENTROK: ${c.localConflict || c.kebumenDetail}`
                : c.kebumenLevel === 'BUFFER_WARNING'
                  ? `BUFFER: ${c.kebumenDetail}`
                  : 'Aman'
              return (
                <option key={c.tutorId} value={c.tutorId}>
                  [{typeLabel}] {c.tutorName} ({c.currentMonthCount} sesi) - {statusTag}
                </option>
              )
            })}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Ruangan</label>
            <select
              value={roomId}
              onChange={(e) => setRoomId(Number(e.target.value))}
              className="w-full rounded border border-line bg-white px-3 py-2 text-sm text-ink"
            >
              <option value={0}>Pilih ruangan...</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} (Kapasitas {r.capacity})
                </option>
              ))}
            </select>
          </div>
          {initialSession?.id ? (
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Status Pelaksanaan</label>
              <select
                value={executionStatus}
                onChange={(e) => setExecutionStatus(e.target.value as typeof executionStatus)}
                className="w-full rounded border border-line bg-white px-3 py-2 text-sm text-ink"
              >
                <option value="PLANNED">Terjadwal (Planned)</option>
                <option value="COMPLETED">Terlaksana (Completed)</option>
                <option value="CANCELLED">Dibatalkan (Cancelled)</option>
                <option value="RESCHEDULED">Dijadwal Ulang (Rescheduled)</option>
              </select>
            </div>
          ) : (
            <div />
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-muted mb-1">Catatan Materi / Ruangan</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contoh: Fokus latihan soal UTBK bab peluang"
            className="w-full rounded border border-line bg-white px-3 py-2 text-sm text-ink"
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-line bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-paper"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void submit(false)}
            className="rounded bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50"
          >
            {saving ? 'Memeriksa...' : 'Simpan Sesi'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
