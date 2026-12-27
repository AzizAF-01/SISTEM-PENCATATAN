import { useEffect, useId, useState } from 'react'
import { getAppAPI } from '../api/client'
import type { ScheduleSession, Tutor, TutorLeave } from '../types'
import { Modal } from './Modal'
import { StatusBadge } from './StatusBadge'
import { ConfirmDialog } from './ConfirmDialog'

type LeaveScope = 'ALL_DAY' | 'EXISTING_SESSION' | 'CUSTOM_TIME'

interface TutorLeaveModalProps {
  open: boolean
  defaultDate: string
  filterScope: string
  tutors: Tutor[]
  onClose: () => void
  onChanged: () => void
}

export function TutorLeaveModal({
  open,
  defaultDate,
  filterScope,
  tutors,
  onClose,
  onChanged
}: TutorLeaveModalProps) {
  const baseId = useId()
  const [editingId, setEditingId] = useState<number>(0)
  const [tutorId, setTutorId] = useState<number>(0)
  const [date, setDate] = useState(defaultDate)
  const [scope, setScope] = useState<LeaveScope>('ALL_DAY')
  const [sessionId, setSessionId] = useState<number>(0)
  const [startTime, setStartTime] = useState('16:00')
  const [endTime, setEndTime] = useState('17:30')
  const [sessionLabel, setSessionLabel] = useState('')
  const [reason, setReason] = useState('')

  const [daySessions, setDaySessions] = useState<ScheduleSession[]>([])
  const [conflicts, setConflicts] = useState<ScheduleSession[]>([])
  const [checkingConflicts, setCheckingConflicts] = useState(false)

  const [leaves, setLeaves] = useState<TutorLeave[]>([])
  const [listMode, setListMode] = useState<'PERIOD' | 'ALL'>('PERIOD')
  const [loadingList, setLoadingList] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<number>(0)
  const [pendingDeleteLeave, setPendingDeleteLeave] = useState<TutorLeave | null>(null)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const resetForm = (nextDate = defaultDate) => {
    setEditingId(0)
    setTutorId((prev) => (prev > 0 ? prev : tutors[0]?.id || 0))
    setDate(nextDate)
    setScope('ALL_DAY')
    setSessionId(0)
    setStartTime('16:00')
    setEndTime('17:30')
    setSessionLabel('')
    setReason('')
    setError('')
  }

  const loadLeaves = async (mode = listMode) => {
    setLoadingList(true)
    try {
      const scopeArg = mode === 'PERIOD' ? filterScope : ''
      const rows = await getAppAPI().GetTutorLeaves(scopeArg)
      setLeaves(rows || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar izin tentor.')
    } finally {
      setLoadingList(false)
    }
  }

  useEffect(() => {
    if (!open) return
    setFeedback('')
    setError('')
    setEditingId(0)
    setTutorId(tutors[0]?.id || 0)
    setDate(defaultDate)
    setScope('ALL_DAY')
    setSessionId(0)
    setStartTime('16:00')
    setEndTime('17:30')
    setSessionLabel('')
    setReason('')
    void loadLeaves(listMode)
  }, [open, defaultDate, filterScope, tutors])

  useEffect(() => {
    if (!open) return
    void loadLeaves(listMode)
  }, [listMode])

  useEffect(() => {
    if (!open || !date) {
      setDaySessions([])
      return
    }
    let cancelled = false
    void getAppAPI()
      .GetDailySessions(date)
      .then((rows) => {
        if (!cancelled) {
          setDaySessions(
            (rows || []).filter(
              (s) => s.executionStatus !== 'CANCELLED' && s.executionStatus !== 'RESCHEDULED'
            )
          )
        }
      })
      .catch(() => {
        if (!cancelled) setDaySessions([])
      })
    return () => {
      cancelled = true
    }
  }, [open, date])

  useEffect(() => {
    if (!open || tutorId <= 0 || !date) {
      setConflicts([])
      return
    }
    let cancelled = false
    const checkStart = scope === 'ALL_DAY' ? '' : startTime
    const checkEnd = scope === 'ALL_DAY' ? '' : endTime
    const checkSessionId = scope === 'EXISTING_SESSION' ? sessionId : 0

    if (scope === 'EXISTING_SESSION' && checkSessionId <= 0) {
      setConflicts([])
      return
    }
    if (scope === 'CUSTOM_TIME' && (!checkStart || !checkEnd || checkStart >= checkEnd)) {
      setConflicts([])
      return
    }

    setCheckingConflicts(true)
    void getAppAPI()
      .PreviewTutorLeaveConflicts(tutorId, date, checkSessionId, checkStart, checkEnd)
      .then((rows) => {
        if (!cancelled) setConflicts(rows || [])
      })
      .catch(() => {
        if (!cancelled) setConflicts([])
      })
      .finally(() => {
        if (!cancelled) setCheckingConflicts(false)
      })

    return () => {
      cancelled = true
    }
  }, [open, tutorId, date, scope, sessionId, startTime, endTime])

  const tutorSessionsOnDate = daySessions.filter((s) => s.tutorId === tutorId)

  const handleSelectExistingSession = (id: number) => {
    setSessionId(id)
    const found = tutorSessionsOnDate.find((s) => s.id === id)
    if (found) {
      setStartTime(found.startTime)
      setEndTime(found.endTime)
      setSessionLabel(`${found.startTime}-${found.endTime} · ${found.className} (${found.subjectCode})`)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setFeedback('')

    if (tutorId <= 0) {
      setError('Tentor wajib dipilih.')
      return
    }
    if (!date) {
      setError('Tanggal izin wajib diisi.')
      return
    }
    if (!reason.trim()) {
      setError('Catatan atau alasan izin wajib diisi.')
      return
    }

    let payloadSessionId = 0
    let payloadStart = ''
    let payloadEnd = ''
    let payloadLabel = 'Semua Sesi (Seharian)'

    if (scope === 'EXISTING_SESSION') {
      if (sessionId <= 0) {
        setError('Pilih salah satu sesi jadwal pada tanggal tersebut.')
        return
      }
      const found = daySessions.find((s) => s.id === sessionId)
      payloadSessionId = sessionId
      payloadStart = found?.startTime || startTime
      payloadEnd = found?.endTime || endTime
      payloadLabel =
        sessionLabel.trim() ||
        (found ? `${found.startTime}-${found.endTime} · ${found.className} (${found.subjectCode})` : `Sesi ${payloadStart}-${payloadEnd}`)
    } else if (scope === 'CUSTOM_TIME') {
      if (!startTime || !endTime || startTime >= endTime) {
        setError('Jam selesai izin harus lebih besar dari jam mulai.')
        return
      }
      payloadStart = startTime
      payloadEnd = endTime
      payloadLabel = sessionLabel.trim() || `Sesi ${startTime}-${endTime}`
    }

    setSaving(true)
    try {
      await getAppAPI().SaveTutorLeave({
        id: editingId,
        tutorId,
        date,
        sessionId: payloadSessionId,
        sessionLabel: payloadLabel,
        startTime: payloadStart,
        endTime: payloadEnd,
        reason: reason.trim()
      })
      setFeedback(
        editingId > 0
          ? 'Catatan izin tentor berhasil diperbarui.'
          : conflicts.length > 0
            ? `Catatan izin disimpan. Peringatan otomatis muncul pada ${conflicts.length} sesi jadwal yang bentrok.`
            : 'Catatan izin tentor mendatang berhasil disimpan.'
      )
      resetForm(date)
      await loadLeaves(listMode)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan catatan izin tentor.')
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (lv: TutorLeave) => {
    setError('')
    setFeedback('')
    setEditingId(lv.id)
    setTutorId(lv.tutorId)
    setDate(lv.date)
    setReason(lv.reason)
    if (lv.sessionId > 0) {
      setScope('EXISTING_SESSION')
      setSessionId(lv.sessionId)
      setStartTime(lv.startTime || '16:00')
      setEndTime(lv.endTime || '17:30')
      setSessionLabel(lv.sessionLabel || '')
    } else if (lv.startTime && lv.endTime) {
      setScope('CUSTOM_TIME')
      setSessionId(0)
      setStartTime(lv.startTime)
      setEndTime(lv.endTime)
      setSessionLabel(lv.sessionLabel || '')
    } else {
      setScope('ALL_DAY')
      setSessionId(0)
      setStartTime('16:00')
      setEndTime('17:30')
      setSessionLabel('')
    }
  }

  const confirmDeleteLeave = async () => {
    if (!pendingDeleteLeave) return
    const target = pendingDeleteLeave
    setDeletingId(target.id)
    setError('')
    setFeedback('')
    try {
      await getAppAPI().DeleteTutorLeave(target.id)
      if (editingId === target.id) {
        resetForm(defaultDate)
      }
      setPendingDeleteLeave(null)
      setFeedback('Catatan izin tentor berhasil dihapus.')
      await loadLeaves(listMode)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus catatan izin.')
    } finally {
      setDeletingId(0)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      preventClose={saving}
      maxWidth="max-w-2xl"
      title="Catat & Kelola Tentor Izin"
      subtitle="Input rencana izin tentor untuk tanggal mendatang. Peringatan otomatis langsung muncul jika bentrok dengan jadwal."
    >
      <div className="space-y-5">
        {error && (
          <div role="alert" className="rounded-input border border-danger-rule bg-danger-soft px-3.5 py-2.5 text-xs text-danger-ink">
            {error}
          </div>
        )}
        {feedback && (
          <div role="status" aria-live="polite" className="rounded-input border border-ok-rule bg-ok-soft px-3.5 py-2.5 text-xs text-ok-ink">
            {feedback}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="surface-well space-y-3.5 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-ink">
              {editingId > 0 ? 'Edit Catatan Izin Tentor' : 'Input Catatan Izin Baru'}
            </h3>
            {editingId > 0 && (
              <button type="button" onClick={() => resetForm(defaultDate)} className="btn-ghost btn-sm">
                Batal Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`${baseId}-tutor`} className="mb-1 block text-xs font-medium text-muted">
                Tentor
              </label>
              <select
                id={`${baseId}-tutor`}
                value={tutorId}
                onChange={(e) => {
                  setTutorId(Number(e.target.value))
                  setSessionId(0)
                }}
                className="field"
              >
                <option value={0}>Pilih tentor…</option>
                {tutors.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.employmentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor={`${baseId}-date`} className="mb-1 block text-xs font-medium text-muted">
                Tanggal Izin
              </label>
              <input
                id={`${baseId}-date`}
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value)
                  setSessionId(0)
                }}
                className="field mono-figure"
              />
            </div>
          </div>

          <div>
            <label htmlFor={`${baseId}-scope`} className="mb-1 block text-xs font-medium text-muted">
              Cakupan Sesi
            </label>
            <select
              id={`${baseId}-scope`}
              value={scope}
              onChange={(e) => {
                const next = e.target.value as LeaveScope
                setScope(next)
                setSessionId(0)
                if (next === 'ALL_DAY') setSessionLabel('')
              }}
              className="field"
            >
              <option value="ALL_DAY">Semua Sesi (Seharian)</option>
              <option value="EXISTING_SESSION">Pilih Sesi Jadwal di Tanggal Ini</option>
              <option value="CUSTOM_TIME">Rentang Jam / Sesi Mendatang</option>
            </select>
          </div>

          {scope === 'EXISTING_SESSION' && (
            <div>
              <label htmlFor={`${baseId}-sess`} className="mb-1 block text-xs font-medium text-muted">
                Pilih Sesi Terjadwal
              </label>
              <select
                id={`${baseId}-sess`}
                value={sessionId}
                onChange={(e) => handleSelectExistingSession(Number(e.target.value))}
                className="field"
              >
                <option value={0}>
                  {tutorSessionsOnDate.length === 0
                    ? 'Tidak ada sesi terjadwal untuk tentor ini pada tanggal tersebut'
                    : 'Pilih sesi…'}
                </option>
                {tutorSessionsOnDate.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.startTime}-{s.endTime} · {s.className} ({s.subjectCode}) · Ruang {s.roomName}
                  </option>
                ))}
              </select>
            </div>
          )}

          {scope === 'CUSTOM_TIME' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor={`${baseId}-start`} className="mb-1 block text-xs font-medium text-muted">
                  Jam Mulai
                </label>
                <input
                  id={`${baseId}-start`}
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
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
                  onChange={(e) => setEndTime(e.target.value)}
                  className="field mono-figure"
                />
              </div>
              <div>
                <label htmlFor={`${baseId}-label`} className="mb-1 block text-xs font-medium text-muted">
                  Nama Sesi (Opsional)
                </label>
                <input
                  id={`${baseId}-label`}
                  type="text"
                  value={sessionLabel}
                  onChange={(e) => setSessionLabel(e.target.value)}
                  placeholder="Contoh: Sesi Sore"
                  className="field"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor={`${baseId}-reason`} className="mb-1 block text-xs font-medium text-muted">
              Catatan / Alasan Izin
            </label>
            <textarea
              id={`${baseId}-reason`}
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Kontrol rumah sakit, acara keluarga, atau jadwal kuliah bentrok"
              className="field-textarea text-xs"
            />
          </div>

          {checkingConflicts ? (
            <p className="text-xs text-muted">Memeriksa bentrok jadwal pada tanggal {date}…</p>
          ) : conflicts.length > 0 ? (
            <div className="rounded-input border border-warn-rule bg-warn-soft p-3 text-xs text-warn-ink">
              <p className="font-semibold text-danger-ink">
                Peringatan Bentrok: {conflicts.length} sesi terjadwal terdampak izin ini
              </p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
                {conflicts.map((c) => (
                  <li key={c.id}>
                    <span className="mono-figure font-medium">
                      {c.startTime}-{c.endTime}
                    </span>{' '}
                    · {c.className} ({c.subjectCode}) · Ruang {c.roomName}
                  </li>
                ))}
              </ul>
            </div>
          ) : tutorId > 0 && date ? (
            <p className="text-xs text-ok-ink">
              Belum ada jadwal bentrok pada tanggal {date}. Catatan izin akan otomatis memberi peringatan jika nanti tentor dijadwalkan.
            </p>
          ) : null}

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button type="submit" disabled={saving} className="btn-primary btn-sm whitespace-nowrap">
              {saving
                ? 'Menyimpan…'
                : editingId > 0
                  ? 'Perbarui Catatan Izin'
                  : 'Simpan Catatan Izin'}
            </button>
          </div>
        </form>

        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-ink">Daftar Tentor Izin ({leaves.length})</h3>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setListMode('PERIOD')}
                className={listMode === 'PERIOD' ? 'btn-soft btn-sm whitespace-nowrap' : 'btn-secondary btn-sm whitespace-nowrap'}
              >
                Periode Aktif ({filterScope})
              </button>
              <button
                type="button"
                onClick={() => setListMode('ALL')}
                className={listMode === 'ALL' ? 'btn-soft btn-sm whitespace-nowrap' : 'btn-secondary btn-sm whitespace-nowrap'}
              >
                Semua Data Izin
              </button>
            </div>
          </div>

          {loadingList ? (
            <p className="py-3 text-xs text-muted">Memuat daftar izin…</p>
          ) : leaves.length === 0 ? (
            <div className="rounded-input border border-rule bg-paper-2 p-4 text-center text-xs text-muted">
              Belum ada catatan tentor izin untuk filter ini.
            </div>
          ) : (
            <div className="max-h-60 divide-y divide-rule overflow-y-auto rounded-input border border-rule bg-surface">
              {leaves.map((lv) => (
                <div key={lv.id} className="flex flex-col gap-2 px-3.5 py-3 text-xs sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink">{lv.tutorName}</span>
                      <span className="mono-figure text-muted">{lv.date}</span>
                      <StatusBadge label={lv.sessionLabel || 'Semua Sesi (Seharian)'} tone="neutral" />
                      {lv.conflictCount > 0 && (
                        <StatusBadge label={`Bentrok ${lv.conflictCount} sesi`} tone="warning" />
                      )}
                    </div>
                    <p className="text-ink-2">{lv.reason}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleEdit(lv)}
                      className="btn-ghost btn-sm"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === lv.id}
                      onClick={() => setPendingDeleteLeave(lv)}
                      className="btn-ghost-danger"
                    >
                      {deletingId === lv.id ? 'Menghapus…' : 'Hapus'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(pendingDeleteLeave)}
        title="Hapus Catatan Izin Tentor?"
        description={
          pendingDeleteLeave
            ? `Catatan izin ${pendingDeleteLeave.tutorName} pada ${pendingDeleteLeave.date} (${pendingDeleteLeave.sessionLabel || 'Semua Sesi'}) akan dihapus.`
            : ''
        }
        confirmLabel="Hapus Izin"
        busy={deletingId !== 0}
        onCancel={() => setPendingDeleteLeave(null)}
        onConfirm={confirmDeleteLeave}
      />
    </Modal>
  )
}
