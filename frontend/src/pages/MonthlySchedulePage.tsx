import { useEffect, useId, useState } from 'react'
import { getAppAPI } from '../api/client'
import type {
  ClassGroup,
  MonthlySummary,
  Room,
  ScheduleSession,
  Subject
} from '../types'
import { StatusBadge } from '../components/StatusBadge'
import { SessionModal } from '../components/SessionModal'
import { Modal } from '../components/Modal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { SplitPanelSkeleton } from '../components/Skeleton'

export function MonthlySchedulePage() {
  const baseId = useId()
  const [monthYear, setMonthYear] = useState('2026-12')
  const [classFilter, setClassFilter] = useState<number>(0)
  const [summary, setSummary] = useState<MonthlySummary | null>(null)
  const [classes, setClasses] = useState<ClassGroup[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingSession, setEditingSession] = useState<Partial<ScheduleSession> | null>(null)

  const [copyOpen, setCopyOpen] = useState(false)
  const [copySrcWeek, setCopySrcWeek] = useState('2026-12-01')
  const [copyDstWeek, setCopyDstWeek] = useState('2026-12-21')

  const [pendingDelete, setPendingDelete] = useState<ScheduleSession | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const api = getAppAPI()
      const [sum, cls, sub, rm] = await Promise.all([
        api.GetMonthlySummary(monthYear),
        api.GetClasses(),
        api.GetSubjects(),
        api.GetRooms()
      ])
      setSummary(sum)
      setClasses(cls || [])
      setSubjects(sub || [])
      setRooms(rm || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat jadwal bulanan.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [monthYear])

  const handlePublish = async () => {
    setFeedback('')
    setError('')
    try {
      await getAppAPI().PublishMonth(monthYear)
      setFeedback(`Jadwal bulan ${monthYear} berhasil dipublikasikan ke Jadwal Harian.`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mempublikasikan jadwal bulanan.')
    }
  }

  const handleExport = async () => {
    try {
      const savedPath = await getAppAPI().ExportMonthlyReportDialog(monthYear)
      if (savedPath) {
        setFeedback(`Laporan Excel tersimpan di: ${savedPath}`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengekspor Excel.')
    }
  }

  const handleDownloadTemplate = async () => {
    setError('')
    try {
      const savedPath = await getAppAPI().DownloadStandardScheduleTemplateDialog()
      if (savedPath) {
        setFeedback(`Template spreadsheet baku tersimpan di: ${savedPath}`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunduh template baku.')
    }
  }

  const handleUploadMonthly = async () => {
    setError('')
    setFeedback('')
    try {
      const res = await getAppAPI().ImportStandardScheduleDialog('MONTHLY', monthYear)
      if (res.importedCount > 0 || res.skippedCount > 0) {
        setFeedback(
          `Upload jadwal bulanan ${monthYear} selesai: ${res.importedCount} baris masuk, ${res.skippedCount} dilewati.${
            res.warnings?.length ? ' Catatan: ' + res.warnings.join('; ') : ''
          }`
        )
        await load()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengupload spreadsheet bulanan.')
    }
  }

  const handleToggleExempt = async (weekStart: string, currentlyExempt: boolean) => {
    const reason = currentlyExempt ? '' : 'Libur Nasional / Try Out Pusat'
    await getAppAPI().ToggleWeekExemption(monthYear, weekStart, reason)
    await load()
  }

  const confirmDeleteSession = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    try {
      await getAppAPI().DeleteSession(pendingDelete.id)
      setPendingDelete(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus sesi jadwal.')
    } finally {
      setDeleting(false)
    }
  }

  const handleCopyWeek = async () => {
    try {
      const res = await getAppAPI().CopyWeekSessions(copySrcWeek, copyDstWeek)
      setCopyOpen(false)
      setFeedback(
        `Salin pola minggu selesai: ${res.importedCount} sesi disalin, ${res.skippedCount} dilewati karena bentrok.`
      )
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyalin minggu.')
    }
  }

  const filteredSessions = (summary?.sessions || []).filter(
    (s) => classFilter === 0 || s.classGroupId === classFilter
  )

  const filteredCompliance = (summary?.weeklyCompliance || []).filter(
    (w) => classFilter === 0 || w.classGroupId === classFilter
  )

  const filteredQuotas = (summary?.subjectQuotas || []).filter(
    (q) => classFilter === 0 || q.classGroupId === classFilter
  )

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-ink">Jadwal Bulanan</h1>
            {summary && (
              <StatusBadge
                label={
                  summary.publishStatus === 'PUBLISHED'
                    ? 'Published'
                    : summary.publishStatus === 'MIXED'
                      ? 'Sebagian Draft'
                      : 'Draft'
                }
                tone={summary.publishStatus === 'PUBLISHED' ? 'success' : 'warning'}
              />
            )}
          </div>
          <p className="mt-1 max-w-[65ch] text-sm text-muted">
            Susun jadwal bulanan dengan validator otomatis 3x/minggu, kuota mapel (PK 4x, PM 4x), dan prioritas tentor kontrak.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={`${baseId}-month`} className="visually-hidden">
            Pilih bulan jadwal
          </label>
          <input
            id={`${baseId}-month`}
            type="month"
            value={monthYear}
            onChange={(e) => setMonthYear(e.target.value)}
            className="field-inline mono-figure"
          />
          <label htmlFor={`${baseId}-class`} className="visually-hidden">
            Filter kelas
          </label>
          <select
            id={`${baseId}-class`}
            value={classFilter}
            onChange={(e) => setClassFilter(Number(e.target.value))}
            className="field-inline"
          >
            <option value={0}>Semua Kelas</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              setEditingSession({ date: `${monthYear}-17`, startTime: '16:00', endTime: '17:30' })
              setModalOpen(true)
            }}
            className="btn-primary"
          >
            + Tambah Sesi
          </button>
          <button type="button" onClick={() => setCopyOpen(true)} className="btn-secondary whitespace-nowrap">
            Salin Minggu
          </button>
          <button type="button" onClick={() => void handleDownloadTemplate()} className="btn-secondary whitespace-nowrap">
            Template Baku
          </button>
          <button type="button" onClick={() => void handleUploadMonthly()} className="btn-soft whitespace-nowrap">
            Upload Bulanan
          </button>
          <button type="button" onClick={() => void handlePublish()} className="btn-soft whitespace-nowrap">
            Publikasikan Bulan
          </button>
          <button type="button" onClick={() => void handleExport()} className="btn-secondary whitespace-nowrap">
            Ekspor Excel
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-input border border-danger-rule bg-danger-soft px-4 py-2.5 text-sm text-danger-ink">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-input border border-ok-rule bg-ok-soft px-4 py-2.5 text-sm text-ok-ink">
          {feedback}
        </div>
      )}

      {loading ? (
        <SplitPanelSkeleton />
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">
          {/* Left 2/3: Session List */}
          <section className="surface-panel xl:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-5 py-3.5">
              <h2 className="text-base font-bold text-ink">
                Daftar Sesi Terjadwal ({filteredSessions.length} sesi)
              </h2>
              {summary && summary.totalConflicts > 0 && (
                <StatusBadge label={`${summary.totalConflicts} Konflik Kebumen`} tone="danger" />
              )}
            </div>
            {filteredSessions.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted">
                Belum ada sesi pada bulan {monthYear}. Klik “+ Tambah Sesi” untuk mulai menjadwalkan.
              </div>
            ) : (
              <>
                <ul className="divide-y divide-rule sm:hidden">
                  {filteredSessions.map((s) => (
                    <li key={s.id} className="space-y-2 px-4 py-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="mono-figure text-sm font-medium text-ink">
                          {s.date} ({s.startTime}-{s.endTime})
                        </span>
                        <StatusBadge
                          label={
                            s.executionStatus === 'COMPLETED'
                              ? 'Selesai'
                              : s.executionStatus === 'CANCELLED'
                                ? 'Batal'
                                : s.monthStatus === 'PUBLISHED'
                                  ? 'Published'
                                  : 'Draft'
                          }
                          tone={
                            s.executionStatus === 'CANCELLED'
                              ? 'neutral'
                              : s.monthStatus === 'PUBLISHED'
                                ? 'success'
                                : 'brand'
                          }
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-ink">{s.className}</span>
                        <StatusBadge label={s.subjectCode} tone="brand" />
                        <span className="text-xs text-muted">Ruang {s.roomName}</span>
                      </div>
                      <p className="text-xs text-muted">
                        {s.tutorName} ({s.tutorEmploymentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'})
                      </p>
                      {s.kebumenConflictLevel !== 'NONE' && (
                        <div>
                          <StatusBadge
                            label={s.kebumenConflictLevel === 'HARD_BLOCK' ? 'Bentrok / Buffer' : 'Jeda Panjang'}
                            tone={s.kebumenConflictLevel === 'HARD_BLOCK' ? 'danger' : 'warning'}
                          />
                        </div>
                      )}
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSession(s)
                            setModalOpen(true)
                          }}
                          className="btn-secondary btn-sm"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(s)}
                          className="btn-ghost-danger"
                        >
                          Hapus
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="hidden overflow-x-auto sm:block">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-rule bg-paper-2 text-xs text-muted">
                      <tr>
                        <th className="whitespace-nowrap px-4 py-2.5 font-medium">Tanggal &amp; Jam</th>
                        <th className="whitespace-nowrap px-3 py-2.5 font-medium">Kelas</th>
                        <th className="whitespace-nowrap px-3 py-2.5 font-medium">Mapel</th>
                        <th className="whitespace-nowrap px-3 py-2.5 font-medium">Tentor</th>
                        <th className="whitespace-nowrap px-3 py-2.5 font-medium">Ruang</th>
                        <th className="whitespace-nowrap px-3 py-2.5 font-medium">Status</th>
                        <th className="whitespace-nowrap px-4 py-2.5 text-right font-medium">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rule">
                      {filteredSessions.map((s) => (
                        <tr key={s.id} className="transition-colors duration-[var(--dur-micro)] hover:bg-paper">
                          <td className="mono-figure whitespace-nowrap px-4 py-3">
                            <div className="font-medium text-ink">{s.date}</div>
                            <div className="text-xs text-muted">
                              {s.startTime} - {s.endTime}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 font-medium text-ink">{s.className}</td>
                          <td className="whitespace-nowrap px-3 py-3 text-ink-2">{s.subjectCode}</td>
                          <td className="px-3 py-3">
                            <div className="text-ink">{s.tutorName}</div>
                            <div className="text-xs text-muted">
                              {s.tutorEmploymentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-ink-2">{s.roomName}</td>
                          <td className="space-y-1 px-3 py-3">
                            <div>
                              <StatusBadge
                                label={
                                  s.executionStatus === 'COMPLETED'
                                    ? 'Selesai'
                                    : s.executionStatus === 'CANCELLED'
                                      ? 'Batal'
                                      : s.monthStatus === 'PUBLISHED'
                                        ? 'Published'
                                        : 'Draft'
                                }
                                tone={
                                  s.executionStatus === 'CANCELLED'
                                    ? 'neutral'
                                    : s.monthStatus === 'PUBLISHED'
                                      ? 'success'
                                      : 'brand'
                                }
                              />
                            </div>
                            {s.kebumenConflictLevel !== 'NONE' && (
                              <div>
                                <StatusBadge
                                  label={s.kebumenConflictLevel === 'HARD_BLOCK' ? 'Bentrok / Buffer' : 'Jeda Panjang'}
                                  tone={s.kebumenConflictLevel === 'HARD_BLOCK' ? 'danger' : 'warning'}
                                />
                              </div>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSession(s)
                                  setModalOpen(true)
                                }}
                                className="btn-ghost btn-sm"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDelete(s)}
                                className="btn-ghost-danger"
                              >
                                Hapus
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          {/* Right 1/3: Real-Time Rule Validators */}
          <div className="space-y-4">
            <section className="surface-well p-4">
              <h2 className="text-base font-bold text-ink">Validator 3x / Minggu per Kelas</h2>
              <p className="mt-1 text-xs text-muted">
                Klik “Tandai Libur” pada minggu yang terpotong hari libur untuk menandai kelas perlu jadwal pengganti.
              </p>
              <div className="mt-3 divide-y divide-rule">
                {filteredCompliance.map((w) => {
                  const isReschedule = w.status === 'PERLU_RESCHEDULE'
                  return (
                    <div
                      key={`${w.classGroupId}-${w.weekStart}`}
                      className="space-y-1.5 py-2.5 text-xs first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-medium text-ink">
                            {w.className} (M{w.weekIndex})
                          </div>
                          <div className="mono-figure text-muted">
                            {w.weekStart} s.d. {w.weekEnd}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <StatusBadge
                            label={
                              isReschedule
                                ? `Perlu Jadwal Pengganti (${w.scheduledCount}/${w.targetCount})`
                                : `${w.scheduledCount}/${w.targetCount}`
                            }
                            tone={
                              w.status === 'PAS'
                                ? 'success'
                                : isReschedule
                                  ? 'warning'
                                  : w.status === 'KURANG' || w.status === 'DIKECUALIKAN'
                                    ? 'neutral'
                                    : 'warning'
                            }
                          />
                          <button
                            type="button"
                            onClick={() => void handleToggleExempt(w.weekStart, w.isExempt)}
                            className="btn-ghost btn-sm whitespace-nowrap"
                          >
                            {w.isExempt ? 'Batal Libur' : 'Tandai Libur'}
                          </button>
                        </div>
                      </div>
                      {isReschedule && (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-muted">
                            Terpotong libur: perlu {Math.max(0, w.targetCount - w.scheduledCount)} sesi pengganti
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSession({
                                classGroupId: w.classGroupId,
                                date: w.weekStart,
                                startTime: '16:00',
                                endTime: '17:30',
                                notes: 'Jadwal pengganti (terpotong hari libur)'
                              })
                              setModalOpen(true)
                            }}
                            className="btn-soft btn-sm whitespace-nowrap"
                          >
                            + Pengganti
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>

            <section className="surface-panel p-4">
              <h2 className="text-base font-bold text-ink">Validator Komposisi Mapel Bulanan</h2>
              <div className="mt-3 divide-y divide-rule">
                {filteredQuotas.length === 0 ? (
                  <p className="text-xs text-muted">
                    Belum ada target kuota mapel untuk bulan ini. Atur di menu Master Data.
                  </p>
                ) : (
                  filteredQuotas.map((q) => (
                    <div
                      key={`${q.classGroupId}-${q.subjectId}`}
                      className="flex items-center justify-between gap-2 py-2 text-xs first:pt-0 last:pb-0"
                    >
                      <div>
                        <span className="font-medium text-ink">{q.className}</span>{' '}
                        <span className="text-muted">({q.subjectCode})</span>
                      </div>
                      <StatusBadge
                        label={`${q.scheduledCount}/${q.targetCount}`}
                        tone={q.status === 'PAS' ? 'success' : q.status === 'KURANG' ? 'neutral' : 'warning'}
                      />
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="surface-panel p-4">
              <h2 className="text-base font-bold text-ink">Prioritas Tentor Kontrak vs Freelance</h2>
              {summary?.contractPriorityAlert && (
                <div className="mt-2.5 rounded-input border border-warn-rule bg-warn-soft p-2.5 text-xs text-warn-ink">
                  {summary.contractPriorityAlert}
                </div>
              )}
              <div className="mt-3 divide-y divide-rule">
                {(summary?.tutorWorkloads || []).map((w) => (
                  <div key={w.tutorId} className="flex items-center justify-between py-2 text-xs first:pt-0 last:pb-0">
                    <span className="text-ink">
                      {w.tutorName} ({w.employmentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'})
                    </span>
                    <span className={`mono-figure font-medium ${w.freelanceAlert ? 'text-warn-ink' : 'text-ink'}`}>
                      {w.sessionCount} sesi
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      <SessionModal
        open={modalOpen}
        initialSession={editingSession}
        classes={classes}
        subjects={subjects}
        rooms={rooms}
        onClose={() => setModalOpen(false)}
        onSaved={() => void load()}
      />

      <Modal
        open={copyOpen}
        onClose={() => setCopyOpen(false)}
        title="Salin Pola Jadwal Mingguan"
        subtitle="Salin seluruh sesi aktif dari satu minggu (Senin) ke minggu target; sesi yang bentrok otomatis dilewati."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div>
            <label htmlFor={`${baseId}-src-wk`} className="mb-1 block text-xs font-medium text-muted">
              Tanggal Awal Minggu Asal
            </label>
            <input
              id={`${baseId}-src-wk`}
              type="date"
              value={copySrcWeek}
              onChange={(e) => setCopySrcWeek(e.target.value)}
              className="field mono-figure"
            />
          </div>
          <div>
            <label htmlFor={`${baseId}-dst-wk`} className="mb-1 block text-xs font-medium text-muted">
              Tanggal Awal Minggu Tujuan
            </label>
            <input
              id={`${baseId}-dst-wk`}
              type="date"
              value={copyDstWeek}
              onChange={(e) => setCopyDstWeek(e.target.value)}
              className="field mono-figure"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-rule pt-4">
            <button type="button" onClick={() => setCopyOpen(false)} className="btn-secondary">
              Batal
            </button>
            <button type="button" onClick={() => void handleCopyWeek()} className="btn-primary">
              Salin Sekarang
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Hapus Sesi Jadwal?"
        description={
          pendingDelete
            ? `Sesi ${pendingDelete.className} (${pendingDelete.subjectCode}) pada ${pendingDelete.date} pukul ${pendingDelete.startTime}-${pendingDelete.endTime} akan dihapus dari jadwal bulanan.`
            : ''
        }
        confirmLabel="Hapus Sesi"
        busy={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDeleteSession}
      />
    </div>
  )
}
