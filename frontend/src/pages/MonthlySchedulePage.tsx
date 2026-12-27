import { useEffect, useId, useState } from 'react'
import { getAppAPI } from '../api/client'
import type {
  ClassGroup,
  MonthlySummary,
  Room,
  ScheduleSession,
  Subject,
  Tutor,
  WeeklyComplianceItem
} from '../types'
import { StatusBadge } from '../components/StatusBadge'
import { SessionModal } from '../components/SessionModal'
import { TutorLeaveBadge } from '../components/TutorLeaveBadge'
import { TutorLeaveModal } from '../components/TutorLeaveModal'
import { ActionMenu } from '../components/ActionMenu'
import { SegmentedTabs } from '../components/SegmentedTabs'
import { Modal } from '../components/Modal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { SplitPanelSkeleton } from '../components/Skeleton'

interface MonthlySchedulePageProps {
  defaultMonth?: string
}

interface WeekGroup {
  weekIndex: number
  weekStart: string
  weekEnd: string
  isExempt: boolean
  items: WeeklyComplianceItem[]
}

export function MonthlySchedulePage({ defaultMonth = '2026-12' }: MonthlySchedulePageProps) {
  const baseId = useId()
  const [monthYear, setMonthYear] = useState(defaultMonth)
  const [classFilter, setClassFilter] = useState<number>(0)
  const [validatorTab, setValidatorTab] = useState<'weekly' | 'quotas' | 'tutors'>('weekly')
  const [leaveAlertsExpanded, setLeaveAlertsExpanded] = useState(false)
  const [summary, setSummary] = useState<MonthlySummary | null>(null)
  const [classes, setClasses] = useState<ClassGroup[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [tutors, setTutors] = useState<Tutor[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [warnFeedback, setWarnFeedback] = useState('')
  const [feedback, setFeedback] = useState('')
  const [uploading, setUploading] = useState(false)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingSession, setEditingSession] = useState<Partial<ScheduleSession> | null>(null)
  const [leaveModalOpen, setLeaveModalOpen] = useState(false)

  const [publishOpen, setPublishOpen] = useState(false)
  const [publishing, setPublishing] = useState(false)

  const [copyOpen, setCopyOpen] = useState(false)
  const [copySrcWeek, setCopySrcWeek] = useState(`${defaultMonth}-01`)
  const [copyDstWeek, setCopyDstWeek] = useState(`${defaultMonth}-08`)
  const [copying, setCopying] = useState(false)
  const [copyError, setCopyError] = useState('')

  const [pendingDelete, setPendingDelete] = useState<ScheduleSession | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setMonthYear(defaultMonth)
  }, [defaultMonth])

  useEffect(() => {
    setCopySrcWeek(`${monthYear}-01`)
    setCopyDstWeek(`${monthYear}-08`)
  }, [monthYear])

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const api = getAppAPI()
      const [sum, cls, sub, rm, tut] = await Promise.all([
        api.GetMonthlySummary(monthYear),
        api.GetClasses(),
        api.GetSubjects(),
        api.GetRooms(),
        api.GetTutors()
      ])
      setSummary(sum)
      setClasses(cls || [])
      setSubjects(sub || [])
      setRooms(rm || [])
      setTutors(tut || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat jadwal bulanan.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [monthYear])

  const handlePublishConfirm = async () => {
    setPublishing(true)
    setFeedback('')
    setWarnFeedback('')
    setError('')
    try {
      await getAppAPI().PublishMonth(monthYear)
      setPublishOpen(false)
      setFeedback(`Jadwal bulan ${monthYear} berhasil dipublikasikan ke Jadwal Harian.`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mempublikasikan jadwal bulanan.')
      setPublishOpen(false)
    } finally {
      setPublishing(false)
    }
  }

  const handleExport = async () => {
    setError('')
    setWarnFeedback('')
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
    setWarnFeedback('')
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
    setWarnFeedback('')
    setUploading(true)
    try {
      const res = await getAppAPI().ImportStandardScheduleDialog('MONTHLY', monthYear)
      const noteSuffix = res.warnings?.length ? ` Catatan: ${res.warnings.join('; ')}` : ''
      if (res.importedCount > 0) {
        setFeedback(
          `Upload jadwal bulanan ${monthYear} selesai: ${res.importedCount} baris masuk, ${res.skippedCount} dilewati.${noteSuffix}`
        )
        await load()
      } else if (res.skippedCount > 0 || (res.warnings && res.warnings.length > 0)) {
        setWarnFeedback(
          `Upload jadwal bulanan ${monthYear}: tidak ada baris baru yang masuk (${res.skippedCount} dilewati).${noteSuffix}`
        )
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengupload spreadsheet bulanan.')
    } finally {
      setUploading(false)
    }
  }

  const handleToggleExempt = async (weekStart: string, currentlyExempt: boolean) => {
    setError('')
    setFeedback('')
    setWarnFeedback('')
    try {
      const reason = currentlyExempt ? '' : 'Libur Nasional / Try Out Pusat'
      await getAppAPI().ToggleWeekExemption(monthYear, weekStart, reason)
      setFeedback(
        currentlyExempt
          ? 'Status libur minggu dibatalkan.'
          : 'Minggu ditandai libur; kelas kurang dari 3x/minggu ditandai perlu jadwal pengganti.'
      )
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status libur minggu.')
    }
  }

  const confirmDeleteSession = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    setError('')
    setWarnFeedback('')
    setFeedback('')
    try {
      await getAppAPI().DeleteSession(pendingDelete.id)
      setPendingDelete(null)
      setFeedback('Sesi jadwal berhasil dihapus.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus sesi jadwal.')
    } finally {
      setDeleting(false)
    }
  }

  const openCopyModal = () => {
    setCopyError('')
    setCopyOpen(true)
  }

  const closeCopyModal = () => {
    if (copying) return
    setCopyOpen(false)
    setCopyError('')
  }

  const handleCopyWeek = async () => {
    setCopyError('')
    setError('')
    setFeedback('')
    setWarnFeedback('')

    if (!copySrcWeek || !copyDstWeek) {
      setCopyError('Tanggal awal minggu asal dan minggu tujuan wajib diisi.')
      return
    }
    if (copySrcWeek === copyDstWeek) {
      setCopyError('Tanggal minggu asal dan minggu tujuan tidak boleh sama.')
      return
    }

    setCopying(true)
    try {
      const res = await getAppAPI().CopyWeekSessions(copySrcWeek, copyDstWeek)
      setCopyOpen(false)
      if (res.importedCount > 0) {
        setFeedback(
          `Salin pola minggu selesai: ${res.importedCount} sesi disalin, ${res.skippedCount} dilewati karena bentrok.`
        )
        await load()
      } else {
        setWarnFeedback(
          `Tidak ada sesi baru disalin (${res.skippedCount} dilewati atau minggu asal kosong).`
        )
      }
    } catch (err) {
      setCopyError(err instanceof Error ? err.message : 'Gagal menyalin minggu.')
    } finally {
      setCopying(false)
    }
  }

  const filteredSessions = (summary?.sessions || []).filter(
    (s) => classFilter === 0 || s.classGroupId === classFilter
  )
  const leaveConflicts = filteredSessions.filter(
    (s) => s.tutorOnLeave && s.executionStatus !== 'CANCELLED' && s.executionStatus !== 'RESCHEDULED'
  )
  const visibleLeaveConflicts = leaveAlertsExpanded ? leaveConflicts : leaveConflicts.slice(0, 3)

  const filteredCompliance = (summary?.weeklyCompliance || []).filter(
    (w) => classFilter === 0 || w.classGroupId === classFilter
  )

  // Group compliance items by calendar week so "Tandai Libur" appears once per week instead of per class-week row
  const weekGroups: WeekGroup[] = []
  const weekMap = new Map<string, WeekGroup>()
  for (const w of filteredCompliance) {
    let grp = weekMap.get(w.weekStart)
    if (!grp) {
      grp = {
        weekIndex: w.weekIndex,
        weekStart: w.weekStart,
        weekEnd: w.weekEnd,
        isExempt: w.isExempt,
        items: []
      }
      weekMap.set(w.weekStart, grp)
      weekGroups.push(grp)
    }
    grp.items.push(w)
  }

  const filteredQuotas = (summary?.subjectQuotas || []).filter(
    (q) => classFilter === 0 || q.classGroupId === classFilter
  )

  const totalSessions = summary?.sessions?.length || 0
  const draftCount = (summary?.sessions || []).filter(
    (s) => s.monthStatus === 'DRAFT' && s.executionStatus !== 'CANCELLED'
  ).length
  const conflictCount = summary?.totalConflicts || 0
  const underTargetCount = (summary?.weeklyCompliance || []).filter(
    (w) => w.status === 'KURANG' || w.status === 'PERLU_RESCHEDULE'
  ).length

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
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

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingSession({ date: `${monthYear}-17`, startTime: '16:00', endTime: '17:30' })
              setModalOpen(true)
            }}
            className="btn-primary whitespace-nowrap"
          >
            + Tambah Sesi
          </button>
          <button
            type="button"
            disabled={publishing || loading || !summary}
            onClick={() => setPublishOpen(true)}
            className="btn-soft whitespace-nowrap"
          >
            Publikasikan Bulan
          </button>
          <ActionMenu
            label="Lainnya"
            items={[
              {
                label: 'Catat Tentor Izin',
                onClick: () => setLeaveModalOpen(true)
              },
              {
                label: 'Salin Pola Minggu',
                onClick: openCopyModal
              },
              {
                label: uploading ? 'Mengupload…' : 'Upload Jadwal Bulanan',
                disabled: uploading,
                dividerBefore: true,
                onClick: () => void handleUploadMonthly()
              },
              {
                label: 'Unduh Template Baku',
                onClick: () => void handleDownloadTemplate()
              },
              {
                label: 'Ekspor Excel (.xlsx)',
                onClick: () => void handleExport()
              }
            ]}
          />
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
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
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span className="mono-figure font-medium text-ink">{filteredSessions.length} sesi</span>
          {leaveConflicts.length > 0 && (
            <StatusBadge label={`${leaveConflicts.length} Tentor Izin`} tone="warning" />
          )}
          {summary && summary.totalConflicts > 0 && (
            <StatusBadge label={`${summary.totalConflicts} Konflik Kebumen`} tone="danger" />
          )}
        </div>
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
      {warnFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-input border border-warn-rule bg-warn-soft px-4 py-2.5 text-sm text-warn-ink"
        >
          {warnFeedback}
        </div>
      )}
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-input border border-ok-rule bg-ok-soft px-4 py-2.5 text-sm text-ok-ink"
        >
          {feedback}
        </div>
      )}

      {leaveConflicts.length > 0 && (
        <section
          role="status"
          aria-live="polite"
          aria-label="Peringatan jadwal bentrok tentor izin"
          className="rounded-card border border-warn-rule bg-warn-soft p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-ink">
                Peringatan Tentor Izin: {leaveConflicts.length} Sesi Terdampak
              </h2>
              <p className="mt-0.5 text-xs text-warn-ink">
                Klik badge “Tentor Izin” atau ganti tentor sesi yang terdampak.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLeaveModalOpen(true)}
              className="btn-secondary btn-sm whitespace-nowrap"
            >
              Kelola Daftar Izin
            </button>
          </div>
          <div className="mt-3 divide-y divide-warn-rule">
            {visibleLeaveConflicts.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs text-warn-ink first:pt-0 last:pb-0"
              >
                <div>
                  <span className="mono-figure font-medium text-ink">
                    {s.date} {s.startTime}-{s.endTime}
                  </span>{' '}
                  · {s.className} ({s.subjectCode}) · Tentor <span className="font-semibold text-ink">{s.tutorName}</span>
                  {s.tutorLeaveReason ? ` — ${s.tutorLeaveReason}` : ''}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingSession(s)
                    setModalOpen(true)
                  }}
                  className="btn-secondary btn-sm shrink-0 whitespace-nowrap"
                >
                  Ganti Tentor / Jam
                </button>
              </div>
            ))}
          </div>
          {leaveConflicts.length > 3 && (
            <button
              type="button"
              onClick={() => setLeaveAlertsExpanded((prev) => !prev)}
              className="mt-2 min-h-[28px] text-xs font-semibold text-warn-ink underline underline-offset-2"
            >
              {leaveAlertsExpanded ? 'Ringkas' : `Tampilkan semua (${leaveConflicts.length})`}
            </button>
          )}
        </section>
      )}

      {loading ? (
        <SplitPanelSkeleton />
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">
          {/* Left 2/3: Session List */}
          <section className="surface-panel xl:col-span-2">
            <div className="border-b border-rule px-5 py-3.5">
              <h2 className="text-base font-bold text-ink">Daftar Sesi Terjadwal</h2>
            </div>
            {filteredSessions.length === 0 ? (
              <div className="space-y-3 p-8 text-center">
                <p className="text-sm text-muted">
                  Belum ada sesi pada bulan {monthYear}. Klik “+ Tambah Sesi” untuk mulai menjadwalkan.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingSession({ date: `${monthYear}-17`, startTime: '16:00', endTime: '17:30' })
                    setModalOpen(true)
                  }}
                  className="btn-secondary btn-sm"
                >
                  + Tambah Sesi
                </button>
              </div>
            ) : (
              <>
                <ul className="divide-y divide-rule sm:hidden">
                  {filteredSessions.map((s) => (
                    <li
                      key={s.id}
                      className={`space-y-2 px-4 py-3.5 ${s.tutorOnLeave ? 'bg-warn-soft/50' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="mono-figure text-sm font-medium text-ink">
                          {s.date} ({s.startTime}-{s.endTime})
                        </span>
                        {s.executionStatus === 'COMPLETED' ? (
                          <StatusBadge label="Selesai" tone="success" />
                        ) : s.executionStatus === 'CANCELLED' ? (
                          <StatusBadge label="Batal" tone="neutral" />
                        ) : s.monthStatus === 'PUBLISHED' ? (
                          <span className="text-xs text-muted">Published</span>
                        ) : (
                          <StatusBadge label="Draft" tone="brand" />
                        )}
                      </div>
                      <p className="text-sm font-medium text-ink">
                        {s.className} · {s.subjectCode}{' '}
                        <span className="text-xs font-normal text-muted">· Ruang {s.roomName}</span>
                      </p>
                      <p className="text-xs text-muted">
                        {s.tutorName} ({s.tutorEmploymentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'})
                      </p>
                      {(s.tutorOnLeave || s.kebumenConflictLevel !== 'NONE') && (
                        <div className="flex flex-wrap gap-1.5">
                          {s.tutorOnLeave && (
                            <TutorLeaveBadge
                              session={s}
                              onEditSession={() => {
                                setEditingSession(s)
                                setModalOpen(true)
                              }}
                              onManageLeave={() => setLeaveModalOpen(true)}
                            />
                          )}
                          {s.kebumenConflictLevel !== 'NONE' && (
                            <StatusBadge
                              label={s.kebumenConflictLevel === 'HARD_BLOCK' ? 'Bentrok / Buffer' : 'Jeda Panjang'}
                              tone={s.kebumenConflictLevel === 'HARD_BLOCK' ? 'danger' : 'warning'}
                            />
                          )}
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
                        <tr
                          key={s.id}
                          className={`transition-colors duration-[var(--dur-micro)] ${
                            s.tutorOnLeave ? 'bg-warn-soft/50 hover:bg-warn-soft/80' : 'hover:bg-paper'
                          }`}
                        >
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
                              {s.executionStatus === 'COMPLETED' ? (
                                <StatusBadge label="Selesai" tone="success" />
                              ) : s.executionStatus === 'CANCELLED' ? (
                                <StatusBadge label="Batal" tone="neutral" />
                              ) : s.monthStatus === 'PUBLISHED' ? (
                                <span className="text-xs text-muted">Published</span>
                              ) : (
                                <StatusBadge label="Draft" tone="brand" />
                              )}
                            </div>
                            {s.tutorOnLeave && (
                              <div>
                                <TutorLeaveBadge
                                  session={s}
                                  onEditSession={() => {
                                    setEditingSession(s)
                                    setModalOpen(true)
                                  }}
                                  onManageLeave={() => setLeaveModalOpen(true)}
                                />
                              </div>
                            )}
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

          {/* Right 1/3: Consolidated Tabbed Validator Panel */}
          <section className="surface-panel">
            <div className="border-b border-rule px-4 py-3.5">
              <h2 className="text-base font-bold text-ink">Validator Aturan</h2>
              <div className="mt-3">
                <SegmentedTabs
                  idPrefix={`${baseId}-val`}
                  ariaLabel="Kategori validator"
                  activeId={validatorTab}
                  onChange={setValidatorTab}
                  fullWidth
                  tabs={[
                    {
                      id: 'weekly',
                      label: '3x/Minggu',
                      badge: underTargetCount > 0 ? underTargetCount : undefined
                    },
                    { id: 'quotas', label: 'Mapel' },
                    {
                      id: 'tutors',
                      label: 'Tentor',
                      alertDot: Boolean(summary?.contractPriorityAlert),
                      alertLabel: 'Peringatan prioritas kontrak'
                    }
                  ]}
                />
              </div>
            </div>

            <div
              id={`${baseId}-val-panel-${validatorTab}`}
              role="tabpanel"
              aria-labelledby={`${baseId}-val-tab-${validatorTab}`}
              className="p-4"
            >
              {validatorTab === 'weekly' && (
                <div>
                  <p className="mb-3 text-xs text-muted">
                    Tandai minggu libur untuk menjadwalkan sesi pengganti pada minggu terkait.
                  </p>
                  {weekGroups.length === 0 ? (
                    <p className="text-xs text-muted">Belum ada data evaluasi mingguan.</p>
                  ) : (
                    <div className="divide-y divide-rule">
                      {weekGroups.map((grp) => (
                        <div key={grp.weekStart} className="space-y-2 py-3 first:pt-0 last:pb-0">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-ink">Minggu {grp.weekIndex}</p>
                              <p className="mono-figure text-[11px] text-muted">
                                {grp.weekStart} s.d. {grp.weekEnd}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleToggleExempt(grp.weekStart, grp.isExempt)}
                              className="btn-ghost btn-sm shrink-0 whitespace-nowrap"
                            >
                              {grp.isExempt ? 'Batal Libur' : 'Tandai Libur'}
                            </button>
                          </div>

                          <div className="space-y-1.5 pl-2">
                            {grp.items.map((w) => {
                              const isReschedule = w.status === 'PERLU_RESCHEDULE'
                              return (
                                <div
                                  key={`${w.classGroupId}-${w.weekStart}`}
                                  className="flex flex-wrap items-center justify-between gap-2 text-xs"
                                >
                                  <span className="font-medium text-ink">{w.className}</span>
                                  <div className="flex items-center gap-1.5">
                                    {w.status === 'PAS' ? (
                                      <span className="mono-figure font-medium text-ok-ink">
                                        {w.scheduledCount}/{w.targetCount}
                                      </span>
                                    ) : (
                                      <StatusBadge
                                        label={
                                          isReschedule
                                            ? `Pengganti (${w.scheduledCount}/${w.targetCount})`
                                            : `${w.scheduledCount}/${w.targetCount}`
                                        }
                                        tone={
                                          w.status === 'KURANG' || w.status === 'DIKECUALIKAN'
                                            ? 'neutral'
                                            : 'warning'
                                        }
                                      />
                                    )}
                                    {isReschedule && (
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
                                    )}
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {validatorTab === 'quotas' && (
                <div className="divide-y divide-rule">
                  {filteredQuotas.length === 0 ? (
                    <p className="text-xs text-muted">
                      Belum ada target kuota mapel untuk bulan ini. Atur di menu Master Data.
                    </p>
                  ) : (
                    filteredQuotas.map((q) => (
                      <div
                        key={`${q.classGroupId}-${q.subjectId}`}
                        className="flex items-center justify-between gap-2 py-2.5 text-xs first:pt-0 last:pb-0"
                      >
                        <div>
                          <span className="font-medium text-ink">{q.className}</span>{' '}
                          <span className="text-muted">({q.subjectCode})</span>
                        </div>
                        {q.status === 'PAS' ? (
                          <span className="mono-figure font-medium text-ok-ink">
                            {q.scheduledCount}/{q.targetCount}
                          </span>
                        ) : (
                          <StatusBadge
                            label={`${q.scheduledCount}/${q.targetCount}`}
                            tone={q.status === 'KURANG' ? 'neutral' : 'warning'}
                          />
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {validatorTab === 'tutors' && (
                <div>
                  {summary?.contractPriorityAlert && (
                    <div role="status" aria-live="polite" className="mb-3 rounded-input border border-warn-rule bg-warn-soft p-2.5 text-xs text-warn-ink">
                      {summary.contractPriorityAlert}
                    </div>
                  )}
                  <div className="divide-y divide-rule">
                    {(summary?.tutorWorkloads || []).map((w) => (
                      <div
                        key={w.tutorId}
                        className="flex items-center justify-between py-2.5 text-xs first:pt-0 last:pb-0"
                      >
                        <span className="text-ink">
                          {w.tutorName}{' '}
                          <span className="text-muted">
                            ({w.employmentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'})
                          </span>
                        </span>
                        <span className={`mono-figure font-medium ${w.freelanceAlert ? 'text-warn-ink' : 'text-ink'}`}>
                          {w.sessionCount} sesi
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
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

      {/* Publish Month Confirmation Modal */}
      <Modal
        open={publishOpen}
        onClose={() => {
          if (!publishing) setPublishOpen(false)
        }}
        preventClose={publishing}
        title="Publikasikan Jadwal Bulanan?"
        subtitle={`Bulan ${monthYear}`}
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-sm">
          <p className="text-ink-2">
            Sesi berstatus Draft pada bulan <span className="mono-figure font-medium text-ink">{monthYear}</span> akan dipublikasikan ke Jadwal Harian dan siap dibagikan ke WhatsApp tentor serta kelas.
          </p>

          <dl className="surface-well space-y-2 p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">Total sesi draft siap publikasi</dt>
              <dd className="mono-figure font-semibold text-ink">{draftCount} sesi</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">Konflik Cabang Kebumen aktif</dt>
              <dd className={`mono-figure font-semibold ${conflictCount > 0 ? 'text-danger-ink' : 'text-ok-ink'}`}>
                {conflictCount} konflik
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">Minggu kelas di bawah target 3x</dt>
              <dd className={`mono-figure font-semibold ${underTargetCount > 0 ? 'text-warn-ink' : 'text-ok-ink'}`}>
                {underTargetCount} minggu
              </dd>
            </div>
          </dl>

          {conflictCount > 0 && (
            <div role="alert" className="rounded-input border border-danger-rule bg-danger-soft p-3 text-xs text-danger-ink">
              Masih ada {conflictCount} konflik jadwal lintas cabang dengan Cabang Kebumen. Sebaiknya selesaikan bentrok terlebih dahulu sebelum mengirim jadwal ke tentor atau kelas.
            </div>
          )}

          {totalSessions === 0 && (
            <div role="status" className="rounded-input border border-warn-rule bg-warn-soft p-3 text-xs text-warn-ink">
              Belum ada sesi pada bulan {monthYear}. Tambahkan minimal satu sesi sebelum publikasi.
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2 border-t border-rule pt-4">
            <button
              type="button"
              disabled={publishing}
              onClick={() => setPublishOpen(false)}
              className="btn-secondary"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={publishing || totalSessions === 0}
              onClick={() => void handlePublishConfirm()}
              className="btn-primary whitespace-nowrap"
            >
              {publishing ? 'Mempublikasikan…' : 'Ya, Publikasikan Bulan'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={copyOpen}
        onClose={closeCopyModal}
        preventClose={copying}
        title="Salin Pola Jadwal Mingguan"
        subtitle="Salin seluruh sesi aktif dari satu minggu (mulai Senin) ke minggu target; sesi yang bentrok otomatis dilewati."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          {copyError && (
            <div role="alert" className="rounded-input border border-danger-rule bg-danger-soft p-3 text-xs text-danger-ink">
              {copyError}
            </div>
          )}
          <div>
            <label htmlFor={`${baseId}-src-wk`} className="mb-1 block text-xs font-medium text-muted">
              Tanggal Awal Minggu Asal
            </label>
            <input
              id={`${baseId}-src-wk`}
              type="date"
              value={copySrcWeek}
              onChange={(e) => {
                setCopySrcWeek(e.target.value)
                if (copyError) setCopyError('')
              }}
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
              onChange={(e) => {
                setCopyDstWeek(e.target.value)
                if (copyError) setCopyError('')
              }}
              className="field mono-figure"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-rule pt-4">
            <button type="button" disabled={copying} onClick={closeCopyModal} className="btn-secondary">
              Batal
            </button>
            <button
              type="button"
              disabled={copying}
              onClick={() => void handleCopyWeek()}
              className="btn-primary whitespace-nowrap"
            >
              {copying ? 'Menyalin…' : 'Salin Sekarang'}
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

      <TutorLeaveModal
        open={leaveModalOpen}
        defaultDate={`${monthYear}-01`}
        filterScope={monthYear}
        tutors={tutors}
        onClose={() => setLeaveModalOpen(false)}
        onChanged={() => void load()}
      />
    </div>
  )
}
