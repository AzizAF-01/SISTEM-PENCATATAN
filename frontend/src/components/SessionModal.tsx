import { useEffect, useId, useState } from 'react'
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
  const baseId = useId()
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
  const [candidateLoading, setCandidateLoading] = useState(false)
  const [candidateError, setCandidateError] = useState('')
  const [hardErrors, setHardErrors] = useState<string[]>([])
  const [warnings, setWarnings] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setHardErrors([])
    setWarnings([])
    setCandidateError('')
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
    if (startTime >= endTime) {
      setCandidates([])
      setCandidateLoading(false)
      setCandidateError('Jam selesai harus lebih besar dari jam mulai untuk memeriksa ketersediaan tentor.')
      return
    }

    let cancelled = false
    const loadCandidates = async () => {
      setCandidateLoading(true)
      setCandidateError('')
      try {
        const list = await getAppAPI().RankTutorsForSlot(
          subjectId,
          date,
          startTime,
          endTime,
          initialSession?.id || 0
        )
        if (cancelled) return
        const safeList = list || []
        setCandidates(safeList)
        setTutorId((prev) => {
          if (prev > 0) return prev
          if (safeList.length > 0) {
            const firstAvail = safeList.find((c) => c.available) || safeList[0]
            return firstAvail.tutorId
          }
          return 0
        })
      } catch (err) {
        if (cancelled) return
        setCandidates([])
        setCandidateError(err instanceof Error ? err.message : 'Gagal memuat rekomendasi tentor untuk slot ini.')
      } finally {
        if (!cancelled) setCandidateLoading(false)
      }
    }
    void loadCandidates()

    return () => {
      cancelled = true
    }
  }, [open, subjectId, date, startTime, endTime, initialSession?.id])

  const resetValidationFeedback = () => {
    if (hardErrors.length > 0) setHardErrors([])
    if (warnings.length > 0) setWarnings([])
  }

  const submit = async (confirmWarnings: boolean) => {
    const validationErrors: string[] = []
    if (classGroupId <= 0) validationErrors.push('Kelas wajib dipilih.')
    if (subjectId <= 0) validationErrors.push('Mata pelajaran wajib dipilih.')
    if (!date) validationErrors.push('Tanggal sesi wajib diisi.')
    if (!startTime || !endTime || startTime >= endTime) {
      validationErrors.push('Jam selesai harus lebih besar dari jam mulai.')
    }
    if (tutorId <= 0) validationErrors.push('Tentor wajib dipilih.')
    if (roomId <= 0) validationErrors.push('Ruangan wajib dipilih.')

    if (validationErrors.length > 0) {
      setHardErrors(validationErrors)
      return
    }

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
          notes: notes.trim()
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

  const selectedCandidate = candidates.find((c) => c.tutorId === tutorId)
  const awaitingWarningConfirm = warnings.length > 0 && hardErrors.length === 0

  return (
    <Modal
      open={open}
      onClose={onClose}
      preventClose={saving}
      title={initialSession?.id ? 'Edit Sesi Jadwal' : 'Tambah Sesi Jadwal Baru'}
      subtitle="Rekomendasi tentor otomatis mengutamakan Tentor Kontrak yang bebas bentrok Cabang Kebumen."
    >
      <div className="space-y-4">
        {hardErrors.length > 0 && (
          <div role="alert" className="rounded-input border border-danger-rule bg-danger-soft p-3.5 text-sm text-danger-ink">
            <p className="font-medium">Diblokir oleh Aturan Sistem:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {hardErrors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </div>
        )}

        {awaitingWarningConfirm && (
          <div role="status" aria-live="polite" className="rounded-input border border-warn-rule bg-warn-soft p-3.5 text-sm text-warn-ink">
            <p className="font-medium">Peringatan Kebijakan Jadwal:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => void submit(true)}
                className="btn-soft btn-sm whitespace-nowrap"
              >
                Tetap Simpan dengan Peringatan
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => setWarnings([])}
                className="btn-secondary btn-sm"
              >
                Ubah Pilihan
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor={`${baseId}-cls`} className="mb-1 block text-xs font-medium text-muted">
              Kelas
            </label>
            <select
              id={`${baseId}-cls`}
              value={classGroupId}
              onChange={(e) => {
                setClassGroupId(Number(e.target.value))
                resetValidationFeedback()
              }}
              className="field"
            >
              <option value={0}>Pilih kelas…</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.program})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`${baseId}-sub`} className="mb-1 block text-xs font-medium text-muted">
              Mata Pelajaran
            </label>
            <select
              id={`${baseId}-sub`}
              value={subjectId}
              onChange={(e) => {
                setSubjectId(Number(e.target.value))
                resetValidationFeedback()
              }}
              className="field"
            >
              <option value={0}>Pilih mapel…</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} - {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor={`${baseId}-date`} className="mb-1 block text-xs font-medium text-muted">
              Tanggal
            </label>
            <input
              id={`${baseId}-date`}
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value)
                resetValidationFeedback()
              }}
              className="field mono-figure"
            />
          </div>
          <div>
            <label htmlFor={`${baseId}-start`} className="mb-1 block text-xs font-medium text-muted">
              Jam Mulai
            </label>
            <input
              id={`${baseId}-start`}
              type="time"
              value={startTime}
              onChange={(e) => {
                setStartTime(e.target.value)
                resetValidationFeedback()
              }}
              className="field mono-figure"
            />
          </div>
          <div>
            <label htmlFor={`${baseId}-end`} className="mb-1 block text-xs font-medium text-muted">
              Jam Selesai
            </label>
            <input
              id={`${baseId}-end`}
              type="time"
              value={endTime}
              onChange={(e) => {
                setEndTime(e.target.value)
                resetValidationFeedback()
              }}
              className="field mono-figure"
            />
          </div>
        </div>

        <div>
          <label htmlFor={`${baseId}-tutor`} className="mb-1 block text-xs font-medium text-muted">
            Tentor (Urutan Prioritas: Kontrak &amp; Bebas Kebumen di Atas)
          </label>
          <select
            id={`${baseId}-tutor`}
            value={tutorId}
            onChange={(e) => {
              setTutorId(Number(e.target.value))
              resetValidationFeedback()
            }}
            className="field"
          >
            <option value={0}>Pilih tentor…</option>
            {candidates.map((c) => {
              const typeLabel = c.employmentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'
              const statusTag = !c.available
                ? 'Bentrok'
                : c.onLeave
                  ? 'Izin'
                  : c.kebumenLevel === 'BUFFER_WARNING'
                    ? 'Jeda Panjang'
                    : 'Aman'
              return (
                <option key={c.tutorId} value={c.tutorId}>
                  [{typeLabel}] {c.tutorName} ({c.currentMonthCount} sesi) · {statusTag}
                </option>
              )
            })}
          </select>

          {candidateError ? (
            <p role="alert" className="mt-2 rounded-input border border-danger-rule bg-danger-soft px-3 py-2 text-xs text-danger-ink">
              {candidateError}
            </p>
          ) : candidateLoading ? (
            <p className="mt-1.5 text-xs text-muted">Memeriksa ketersediaan tentor dan buffer Kebumen…</p>
          ) : selectedCandidate ? (
            <div
              role="status"
              aria-live="polite"
              className={`mt-2 rounded-input border px-3 py-2 text-xs ${
                !selectedCandidate.available
                  ? 'border-danger-rule bg-danger-soft text-danger-ink'
                  : selectedCandidate.onLeave || selectedCandidate.kebumenLevel === 'BUFFER_WARNING'
                    ? 'border-warn-rule bg-warn-soft text-warn-ink'
                    : 'border-ok-rule bg-ok-soft text-ok-ink'
              }`}
            >
              {!selectedCandidate.available
                ? `Tentor bentrok: ${selectedCandidate.localConflict || selectedCandidate.kebumenDetail || 'Jadwal tidak tersedia.'}`
                : selectedCandidate.onLeave
                  ? `Peringatan Tentor Izin: ${selectedCandidate.leaveReason || 'Terdaftar izin pada tanggal ini.'} Pertimbangkan memilih tentor lain.`
                  : selectedCandidate.kebumenLevel === 'BUFFER_WARNING'
                    ? `Perhatian transisi cabang: ${selectedCandidate.kebumenDetail}`
                    : `Status slot tentor aman (${selectedCandidate.kebumenDetail || 'bebas bentrok Kebumen dan ruang lokal'}).`}
            </div>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor={`${baseId}-room`} className="mb-1 block text-xs font-medium text-muted">
              Ruangan
            </label>
            <select
              id={`${baseId}-room`}
              value={roomId}
              onChange={(e) => {
                setRoomId(Number(e.target.value))
                resetValidationFeedback()
              }}
              className="field"
            >
              <option value={0}>Pilih ruangan…</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} (Kapasitas {r.capacity})
                </option>
              ))}
            </select>
          </div>
          {initialSession?.id ? (
            <div>
              <label htmlFor={`${baseId}-exec`} className="mb-1 block text-xs font-medium text-muted">
                Status Pelaksanaan
              </label>
              <select
                id={`${baseId}-exec`}
                value={executionStatus}
                onChange={(e) => setExecutionStatus(e.target.value as typeof executionStatus)}
                className="field"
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
          <label htmlFor={`${baseId}-notes`} className="mb-1 block text-xs font-medium text-muted">
            Catatan Materi / Ruangan
          </label>
          <input
            id={`${baseId}-notes`}
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contoh: Fokus latihan soal UTBK bab peluang"
            className="field"
          />
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-rule pt-4">
          <button type="button" disabled={saving} onClick={onClose} className="btn-secondary">
            Batal
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void submit(awaitingWarningConfirm)}
            className="btn-primary whitespace-nowrap"
          >
            {saving
              ? awaitingWarningConfirm
                ? 'Menyimpan…'
                : 'Memeriksa…'
              : awaitingWarningConfirm
                ? 'Tetap Simpan dengan Peringatan'
                : 'Simpan Sesi'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
