import { useEffect, useState } from 'react'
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

export function MonthlySchedulePage() {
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

  const handleToggleExempt = async (weekStart: string, currentlyExempt: boolean) => {
    const reason = currentlyExempt ? '' : 'Libur Nasional / Try Out Pusat'
    await getAppAPI().ToggleWeekExemption(monthYear, weekStart, reason)
    await load()
  }

  const handleDeleteSession = async (id: number) => {
    await getAppAPI().DeleteSession(id)
    await load()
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold text-ink">Jadwal Bulanan</h1>
            {summary && (
              <StatusBadge
                label={summary.publishStatus === 'PUBLISHED' ? 'Published' : summary.publishStatus === 'MIXED' ? 'Sebagian Draft' : 'Draft'}
                tone={summary.publishStatus === 'PUBLISHED' ? 'success' : 'warning'}
              />
            )}
          </div>
          <p className="mt-0.5 text-sm text-muted">
            Susun jadwal bulanan dengan validator otomatis 3x/minggu, kuota mapel (PK 4x, PM 4x), dan prioritas tentor kontrak.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={monthYear}
            onChange={(e) => setMonthYear(e.target.value)}
            className="rounded border border-line bg-white px-3 py-1.5 text-sm text-ink tabular-nums"
          />
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(Number(e.target.value))}
            className="rounded border border-line bg-white px-3 py-1.5 text-sm text-ink"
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
            className="rounded bg-brand px-3.5 py-1.5 text-sm font-medium text-white hover:bg-brand-hover"
          >
            + Tambah Sesi
          </button>
          <button
            type="button"
            onClick={() => setCopyOpen(true)}
            className="rounded border border-line bg-white px-3 py-1.5 text-sm font-medium text-ink hover:bg-paper"
          >
            Salin Minggu
          </button>
          <button
            type="button"
            onClick={() => void handlePublish()}
            className="rounded border border-brand bg-brand-soft px-3 py-1.5 text-sm font-medium text-brand hover:bg-teal-100"
          >
            Publikasikan Bulan
          </button>
          <button
            type="button"
            onClick={() => void handleExport()}
            className="rounded border border-line bg-white px-3 py-1.5 text-sm font-medium text-ink hover:bg-paper"
          >
            Ekspor Excel
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{error}</div>
      )}
      {feedback && (
        <div className="rounded border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{feedback}</div>
      )}

      {loading ? (
        <div className="rounded-lg border border-line bg-white p-8 text-sm text-muted">Memuat jadwal bulanan...</div>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          {/* Left 2/3: Session List Grouped by Date */}
          <div className="xl:col-span-2 rounded-lg border border-line bg-white">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2 className="text-sm font-semibold text-ink">
                Daftar Sesi Terjadwal ({filteredSessions.length} sesi)
              </h2>
              {summary && summary.totalConflicts > 0 && (
                <StatusBadge label={`${summary.totalConflicts} Konflik Kebumen`} tone="danger" />
              )}
            </div>
            {filteredSessions.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted">
                Belum ada sesi pada bulan {monthYear}. Klik "+ Tambah Sesi" untuk mulai menjadwalkan.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line bg-paper text-xs text-muted">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">Tanggal & Jam</th>
                      <th className="px-3 py-2.5 font-medium">Kelas</th>
                      <th className="px-3 py-2.5 font-medium">Mapel</th>
                      <th className="px-3 py-2.5 font-medium">Tentor</th>
                      <th className="px-3 py-2.5 font-medium">Ruang</th>
                      <th className="px-3 py-2.5 font-medium">Status</th>
                      <th className="px-3 py-2.5 font-medium text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filteredSessions.map((s) => (
                      <tr key={s.id} className="hover:bg-paper/60">
                        <td className="px-3 py-2.5 tabular-nums">
                          <div className="font-medium text-ink">{s.date}</div>
                          <div className="text-xs text-muted">{s.startTime} - {s.endTime}</div>
                        </td>
                        <td className="px-3 py-2.5 font-medium">{s.className}</td>
                        <td className="px-3 py-2.5">{s.subjectCode}</td>
                        <td className="px-3 py-2.5">
                          <div>{s.tutorName}</div>
                          <div className="text-xs text-muted">
                            {s.tutorEmploymentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">{s.roomName}</td>
                        <td className="px-3 py-2.5 space-y-1">
                          <div>
                            <StatusBadge
                              label={s.executionStatus === 'COMPLETED' ? 'Selesai' : s.executionStatus === 'CANCELLED' ? 'Batal' : s.monthStatus}
                              tone={s.executionStatus === 'CANCELLED' ? 'neutral' : s.monthStatus === 'PUBLISHED' ? 'success' : 'brand'}
                            />
                          </div>
                          {s.kebumenConflictLevel !== 'NONE' && (
                            <div>
                              <StatusBadge
                                label={s.kebumenConflictLevel === 'HARD_BLOCK' ? 'Bentrok Kebumen' : 'Buffer Mepet'}
                                tone={s.kebumenConflictLevel === 'HARD_BLOCK' ? 'danger' : 'warning'}
                              />
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSession(s)
                              setModalOpen(true)
                            }}
                            className="text-xs font-medium text-brand hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteSession(s.id)}
                            className="text-xs font-medium text-red-700 hover:underline"
                          >
                            Hapus
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Right 1/3: Real-Time Rule Validators */}
          <div className="space-y-4">
            {/* Validator 1: Weekly 3x/week */}
            <div className="rounded-lg border border-line bg-white p-4">
              <h3 className="text-sm font-semibold text-ink">Validator 3x / Minggu per Kelas</h3>
              <p className="mt-0.5 text-xs text-muted">Klik "Kecualikan" pada minggu libur nasional / Try Out penuh.</p>
              <div className="mt-3 max-h-64 overflow-y-auto space-y-2 pr-1">
                {filteredCompliance.map((w) => (
                  <div key={`${w.classGroupId}-${w.weekStart}`} className="flex items-center justify-between rounded border border-line px-2.5 py-2 text-xs">
                    <div>
                      <div className="font-semibold text-ink">{w.className} (M{w.weekIndex})</div>
                      <div className="text-muted tabular-nums">{w.weekStart} s.d. {w.weekEnd}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        label={w.isExempt ? 'Dikecualikan' : `${w.scheduledCount}/${w.targetCount}`}
                        tone={
                          w.status === 'PAS'
                            ? 'success'
                            : w.status === 'KURANG'
                              ? 'danger'
                              : w.status === 'DIKECUALIKAN'
                                ? 'neutral'
                                : 'warning'
                        }
                      />
                      <button
                        type="button"
                        onClick={() => void handleToggleExempt(w.weekStart, w.isExempt)}
                        className="text-[11px] font-medium text-brand hover:underline"
                      >
                        {w.isExempt ? 'Aktifkan' : 'Kecualikan'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Validator 2: Monthly Subject Quotas */}
            <div className="rounded-lg border border-line bg-white p-4">
              <h3 className="text-sm font-semibold text-ink">Validator Komposisi Mapel Bulanan</h3>
              <div className="mt-3 max-h-60 overflow-y-auto space-y-2 pr-1">
                {filteredQuotas.length === 0 ? (
                  <p className="text-xs text-muted">Belum ada target kuota mapel untuk bulan ini. Atur di menu Master Data.</p>
                ) : (
                  filteredQuotas.map((q) => (
                    <div key={`${q.classGroupId}-${q.subjectId}`} className="flex items-center justify-between rounded border border-line px-2.5 py-1.5 text-xs">
                      <div>
                        <span className="font-semibold text-ink">{q.className}</span>{' '}
                        <span className="text-muted">({q.subjectCode})</span>
                      </div>
                      <StatusBadge
                        label={`${q.scheduledCount}/${q.targetCount}`}
                        tone={q.status === 'PAS' ? 'success' : q.status === 'KURANG' ? 'danger' : 'warning'}
                      />
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Validator 3: Contract vs Freelance */}
            <div className="rounded-lg border border-line bg-white p-4">
              <h3 className="text-sm font-semibold text-ink">Prioritas Tentor Kontrak vs Freelance</h3>
              {summary?.contractPriorityAlert && (
                <div className="mt-2 rounded border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
                  {summary.contractPriorityAlert}
                </div>
              )}
              <div className="mt-3 space-y-1.5">
                {(summary?.tutorWorkloads || []).map((w) => (
                  <div key={w.tutorId} className="flex items-center justify-between text-xs">
                    <span className="text-ink">
                      {w.tutorName} ({w.employmentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'})
                    </span>
                    <span className={`font-semibold tabular-nums ${w.freelanceAlert ? 'text-amber-700' : 'text-ink'}`}>
                      {w.sessionCount} sesi
                    </span>
                  </div>
                ))}
              </div>
            </div>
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
            <label className="block text-xs font-medium text-muted mb-1">Tanggal Awal Minggu Asal</label>
            <input
              type="date"
              value={copySrcWeek}
              onChange={(e) => setCopySrcWeek(e.target.value)}
              className="w-full rounded border border-line bg-white px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Tanggal Awal Minggu Tujuan</label>
            <input
              type="date"
              value={copyDstWeek}
              onChange={(e) => setCopyDstWeek(e.target.value)}
              className="w-full rounded border border-line bg-white px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCopyOpen(false)}
              className="rounded border border-line px-3 py-1.5 text-sm text-ink hover:bg-paper"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => void handleCopyWeek()}
              className="rounded bg-brand px-4 py-1.5 text-sm font-medium text-white hover:bg-brand-hover"
            >
              Salin Sekarang
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
