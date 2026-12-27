import { useEffect, useId, useState } from 'react'
import { getAppAPI } from '../api/client'
import type { DashboardSummary } from '../types'
import { StatusBadge } from '../components/StatusBadge'
import { TutorLeaveBadge } from '../components/TutorLeaveBadge'
import { SegmentedTabs } from '../components/SegmentedTabs'
import { SplitPanelSkeleton, StatStripSkeleton } from '../components/Skeleton'

interface DashboardPageProps {
  todayDate: string
  onNavigate: (tab: string) => void
}

export function DashboardPage({ todayDate, onNavigate }: DashboardPageProps) {
  const tabsPrefix = useId()
  const [data, setData] = useState<DashboardSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [seeding, setSeeding] = useState(false)
  const [alertsExpanded, setAlertsExpanded] = useState(false)
  const [weeklyExpanded, setWeeklyExpanded] = useState(false)
  const [bottomTab, setBottomTab] = useState<'quotas' | 'workloads'>('quotas')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await getAppAPI().GetDashboardSummary(todayDate)
      setData(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat ringkasan operasional.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [todayDate])

  const handleSeed = async () => {
    setSeeding(true)
    try {
      await getAppAPI().SeedDemoData()
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data contoh.')
    } finally {
      setSeeding(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="h-7 w-56 rounded-input bg-paper-3" />
          <div className="h-4 w-44 rounded-input bg-paper-2" />
        </div>
        <StatStripSkeleton />
        <SplitPanelSkeleton />
      </div>
    )
  }

  if (error) {
    return (
      <div role="alert" className="rounded-card border border-danger-rule bg-danger-soft p-6 text-sm text-danger-ink">
        <p className="font-semibold">Gagal memuat data</p>
        <p className="mt-1">{error}</p>
        <button type="button" onClick={() => void load()} className="btn-danger btn-sm mt-4">
          Muat Ulang
        </button>
      </div>
    )
  }

  if (!data || !data.hasData) {
    return (
      <section className="surface-panel p-8">
        <h1 className="text-2xl font-bold text-ink">Selamat Datang di Sistem Pencatatan &amp; Penjadwalan Akademik</h1>
        <p className="mt-3 max-w-[65ch] text-sm text-muted">
          Database SQLite lokal Anda masih kosong. Anda dapat langsung mengisi data master cabang sendiri atau memuat data contoh untuk melihat simulasi anti-bentrok Kebumen, aturan 3x/minggu, kuota mapel, dan share WhatsApp.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleSeed()}
            className="btn-primary"
          >
            {seeding ? 'Menyiapkan Data Contoh…' : 'Muat Data Contoh (Demo)'}
          </button>
          <button type="button" onClick={() => onNavigate('master')} className="btn-secondary">
            Isi Master Data Sendiri
          </button>
        </div>
      </section>
    )
  }

  const todaySessions = data.todaySessions || []
  const totalSessionsToday = todaySessions.length
  const conflicts = data.todayConflicts || []
  const conflictsCount = conflicts.length
  const todayLeaveConflicts = todaySessions.filter(
    (s) => s.tutorOnLeave && s.executionStatus !== 'CANCELLED' && s.executionStatus !== 'RESCHEDULED'
  )

  const combinedAlerts = [
    ...conflicts.map((s) => ({
      key: `kebumen-${s.id}`,
      time: `${s.startTime}-${s.endTime}`,
      className: s.className,
      subjectCode: s.subjectCode,
      tutorName: s.tutorName,
      detail: s.kebumenConflictDetail || 'Bentrok jadwal Kebumen'
    })),
    ...todayLeaveConflicts.map((s) => ({
      key: `leave-${s.id}`,
      time: `${s.startTime}-${s.endTime}`,
      className: s.className,
      subjectCode: s.subjectCode,
      tutorName: s.tutorName,
      detail: `Tentor izin: ${s.tutorLeaveReason || 'Terdaftar izin'}`
    }))
  ]

  const visibleAlerts = alertsExpanded ? combinedAlerts : combinedAlerts.slice(0, 3)
  const hasHardConflict = conflictsCount > 0

  const classesUnder = data.classesUnderWeekly || []
  const distinctUnderClasses = new Set(classesUnder.map((w) => w.classGroupId)).size
  const visibleWeekly = weeklyExpanded ? classesUnder : classesUnder.slice(0, 4)

  const maxWorkload = Math.max(1, ...(data.tutorWorkloads || []).map((w) => w.sessionCount))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-ink">Beranda</h1>
          <p className="mt-1 text-sm text-muted">
            Acuan <span className="mono-figure font-medium text-ink">{data.todayDate}</span> · Bulan{' '}
            <span className="mono-figure font-medium text-ink">{data.currentMonth}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => onNavigate('daily')} className="btn-primary whitespace-nowrap">
            Jadwal Harian &amp; WA
          </button>
          <button type="button" onClick={() => onNavigate('monthly')} className="btn-secondary whitespace-nowrap">
            Jadwal Bulanan
          </button>
        </div>
      </div>

      {/* Unified Attention Banner */}
      {combinedAlerts.length > 0 && (
        <section
          role="alert"
          aria-label="Perhatian operasional hari ini"
          className={`rounded-card border p-4 ${
            hasHardConflict
              ? 'border-danger-rule bg-danger-soft text-danger-ink'
              : 'border-warn-rule bg-warn-soft text-warn-ink'
          }`}
        >
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row">
            <div className="min-w-0 flex-1">
              <h2 className={`text-base font-bold ${hasHardConflict ? 'text-danger-ink' : 'text-ink'}`}>
                Perhatian Hari Ini: {combinedAlerts.length} Sesi Perlu Penanganan
                <span className="ml-2 text-xs font-medium opacity-85">
                  ({[
                    conflictsCount > 0 ? `${conflictsCount} bentrok Kebumen` : '',
                    todayLeaveConflicts.length > 0 ? `${todayLeaveConflicts.length} tentor izin` : ''
                  ]
                    .filter(Boolean)
                    .join(', ')})
                </span>
              </h2>
              <ul className={`mt-2 divide-y text-sm ${hasHardConflict ? 'divide-danger-rule' : 'divide-warn-rule'}`}>
                {visibleAlerts.map((item) => (
                  <li
                    key={item.key}
                    className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-1.5 first:pt-0 last:pb-0"
                  >
                    <span className="mono-figure font-medium">{item.time}</span>
                    <span className="font-medium">
                      {item.className} ({item.subjectCode})
                    </span>
                    <span>
                      {item.tutorName} — {item.detail}
                    </span>
                  </li>
                ))}
              </ul>
              {combinedAlerts.length > 3 && (
                <button
                  type="button"
                  onClick={() => setAlertsExpanded((prev) => !prev)}
                  className="mt-2 min-h-[28px] text-xs font-semibold underline underline-offset-2"
                >
                  {alertsExpanded ? 'Ringkas' : `Tampilkan semua (${combinedAlerts.length})`}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('daily')}
              className={`${hasHardConflict ? 'btn-danger' : 'btn-secondary'} btn-sm shrink-0 whitespace-nowrap`}
            >
              Selesaikan di Jadwal Harian
            </button>
          </div>
        </section>
      )}

      {/* Ruled Operational Summary Strip */}
      <section aria-label="Indikator operasional cabang" className="surface-panel">
        <div className="grid grid-cols-1 divide-y divide-rule md:grid-cols-4 md:divide-x md:divide-y-0">
          <div className="p-4">
            <p className="text-xs font-medium text-muted">Sesi Hari Ini</p>
            <p className="font-display tabular-nums mt-1.5 text-2xl font-bold text-ink">{totalSessionsToday} Sesi</p>
            <p className="mt-1 text-xs text-muted">
              WA belum dikirim:{' '}
              <span className="mono-figure font-medium text-ink">
                {data.todaySharePending}/{data.todayShareTotal}
              </span>
            </p>
          </div>

          <div className="p-4">
            <p className="text-xs font-medium text-muted">Target 3x/Minggu</p>
            <p
              className={`font-display tabular-nums mt-1.5 text-2xl font-bold ${
                distinctUnderClasses > 0 ? 'text-warn-ink' : 'text-ok-ink'
              }`}
            >
              {distinctUnderClasses} Kelas Kurang
            </p>
            <p className="mt-1 text-xs text-muted">
              {classesUnder.length > 0
                ? `${classesUnder.length} slot minggu belum capai 3x`
                : 'Semua minggu memenuhi 3 sesi'}
            </p>
          </div>

          <div className="p-4">
            <p className="text-xs font-medium text-muted">Kontrak vs Freelance</p>
            <p className="font-display tabular-nums mt-1.5 text-2xl font-bold text-ink">
              {data.contractAvgSessions.toFixed(1)} vs {data.freelanceAvgSessions.toFixed(1)}
            </p>
            <p className="mt-1 text-xs text-muted">Rata-rata sesi bulan ini</p>
          </div>

          <div className="p-4">
            <p className="text-xs font-medium text-muted">Request Menunggu</p>
            <p className="font-display tabular-nums mt-1.5 text-2xl font-bold text-ink">
              {data.pendingRequestsCount} Request
            </p>
            <div className="mt-1">
              <button type="button" onClick={() => onNavigate('requests')} className="btn-ghost btn-sm -ml-2">
                Tinjau request
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Split: Agenda Belajar Hari Ini + Weekly & Event Rail */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        <section className="surface-panel lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-5 py-3.5">
            <h2 className="text-base font-bold text-ink">Agenda Belajar Hari Ini ({data.todayDate})</h2>
            <button type="button" onClick={() => onNavigate('daily')} className="btn-ghost btn-sm">
              Kelola jadwal
            </button>
          </div>
          {totalSessionsToday === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 p-6 text-sm text-muted">
              <span>Tidak ada sesi terjadwal untuk tanggal {data.todayDate}.</span>
              <button type="button" onClick={() => onNavigate('monthly')} className="btn-secondary btn-sm">
                Lihat Jadwal Bulanan
              </button>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-rule sm:hidden">
                {todaySessions.map((s) => (
                  <li
                    key={s.id}
                    className={`space-y-1.5 px-4 py-3.5 ${s.tutorOnLeave ? 'bg-warn-soft/50' : ''}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="mono-figure text-sm font-medium text-ink">
                        {s.startTime}-{s.endTime}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {s.tutorOnLeave && <TutorLeaveBadge session={s} />}
                        {s.kebumenConflictLevel === 'HARD_BLOCK' && (
                          <StatusBadge label="Bentrok Kebumen" tone="danger" />
                        )}
                        {s.kebumenConflictLevel === 'BUFFER_WARNING' && (
                          <StatusBadge label="Jeda Panjang" tone="warning" />
                        )}
                        {s.kebumenConflictLevel === 'NONE' && !s.tutorOnLeave && (
                          <span className="text-xs text-muted">Aman</span>
                        )}
                      </div>
                    </div>
                    <p className="text-sm font-medium text-ink">
                      {s.className} · {s.subjectCode}
                    </p>
                    <p className="text-xs text-muted">
                      {s.tutorName} ({s.tutorEmploymentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'})
                    </p>
                  </li>
                ))}
              </ul>

              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-rule bg-paper-2 text-xs text-muted">
                    <tr>
                      <th className="whitespace-nowrap px-5 py-2.5 font-medium">Jam</th>
                      <th className="whitespace-nowrap px-4 py-2.5 font-medium">Kelas</th>
                      <th className="whitespace-nowrap px-4 py-2.5 font-medium">Mapel</th>
                      <th className="whitespace-nowrap px-4 py-2.5 font-medium">Tentor</th>
                      <th className="whitespace-nowrap px-5 py-2.5 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {todaySessions.map((s) => (
                      <tr
                        key={s.id}
                        className={`transition-colors duration-[var(--dur-micro)] ${
                          s.tutorOnLeave ? 'bg-warn-soft/50 hover:bg-warn-soft/80' : 'hover:bg-paper'
                        }`}
                      >
                        <td className="mono-figure whitespace-nowrap px-5 py-3 font-medium text-ink">
                          {s.startTime}-{s.endTime}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-medium text-ink">{s.className}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-ink-2">{s.subjectCode}</td>
                        <td className="px-4 py-3 text-ink">
                          {s.tutorName}{' '}
                          <span className="text-xs text-muted">
                            ({s.tutorEmploymentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'})
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {s.tutorOnLeave && <TutorLeaveBadge session={s} />}
                            {s.kebumenConflictLevel === 'HARD_BLOCK' && (
                              <StatusBadge label="Bentrok Kebumen" tone="danger" />
                            )}
                            {s.kebumenConflictLevel === 'BUFFER_WARNING' && (
                              <StatusBadge label="Jeda Panjang" tone="warning" />
                            )}
                            {s.kebumenConflictLevel === 'NONE' && !s.tutorOnLeave && (
                              <span className="text-xs text-muted">Aman</span>
                            )}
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

        {/* Right rail: Weekly 3x alerts & Upcoming Central Events */}
        <div className="space-y-5">
          <section className="surface-panel p-4">
            <h2 className="text-base font-bold text-ink">
              Minggu Belum 3x ({classesUnder.length})
            </h2>
            {classesUnder.length === 0 ? (
              <p className="mt-2.5 text-xs text-ok-ink">
                Semua kelas aktif sudah mencapai target 3x di bulan ini.
              </p>
            ) : (
              <>
                <ul className="mt-3 divide-y divide-rule">
                  {visibleWeekly.map((w) => {
                    const isReschedule = w.status === 'PERLU_RESCHEDULE'
                    const missing = Math.max(0, w.targetCount - w.scheduledCount)
                    return (
                      <li
                        key={`${w.classGroupId}-${w.weekStart}`}
                        className="space-y-1.5 py-2.5 text-xs first:pt-0 last:pb-0"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-medium text-ink">{w.className}</p>
                            <p className="mono-figure text-muted">
                              {w.weekStart} s.d. {w.weekEnd}
                            </p>
                          </div>
                          <StatusBadge
                            label={
                              isReschedule
                                ? `Perlu Pengganti (${w.scheduledCount}/${w.targetCount})`
                                : `${w.scheduledCount}/${w.targetCount} sesi`
                            }
                            tone="warning"
                          />
                        </div>
                        {isReschedule && (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-muted">
                              {w.exemptReason || 'Terpotong libur'} (kurang {missing} sesi)
                            </span>
                            <button
                              type="button"
                              onClick={() => onNavigate('monthly')}
                              className="btn-ghost btn-sm whitespace-nowrap"
                            >
                              Jadwalkan
                            </button>
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
                {classesUnder.length > 4 && (
                  <button
                    type="button"
                    onClick={() => setWeeklyExpanded((prev) => !prev)}
                    className="btn-ghost btn-sm mt-2 -ml-2"
                  >
                    {weeklyExpanded ? 'Tampilkan ringkas' : `Lihat semua (${classesUnder.length})`}
                  </button>
                )}
              </>
            )}
          </section>

          <section className="surface-panel p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-ink">Persiapan Event Pusat</h2>
              <button type="button" onClick={() => onNavigate('events')} className="btn-ghost btn-sm">
                Kelola
              </button>
            </div>
            {(data.upcomingEvents || []).length === 0 ? (
              <p className="mt-2.5 text-xs text-muted">Belum ada event pusat tercatat.</p>
            ) : (
              <ul className="mt-3 divide-y divide-rule">
                {data.upcomingEvents.map((ev) => {
                  const total = (ev.checklist || []).length
                  const done = (ev.checklist || []).filter((c) => c.status === 'DONE').length
                  return (
                    <li key={ev.id} className="py-2.5 text-xs first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-ink">{ev.title}</span>
                        <span className="mono-figure shrink-0 text-muted">{ev.startDate}</span>
                      </div>
                      <p className="mono-figure mt-1 text-muted">
                        Checklist: {done}/{total} selesai
                      </p>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Bottom Consolidated Panel: Subject Quotas | Tutor Workloads */}
      <section className="surface-panel">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-3.5">
          <SegmentedTabs
            idPrefix={tabsPrefix}
            ariaLabel="Ringkasan bulanan"
            activeId={bottomTab}
            onChange={setBottomTab}
            tabs={[
              { id: 'quotas', label: `Komposisi Mapel (${data.currentMonth})` },
              {
                id: 'workloads',
                label: 'Beban Tentor',
                alertDot: Boolean(data.contractPriorityAlert),
                alertLabel: 'Ada peringatan prioritas kontrak'
              }
            ]}
          />
          <button type="button" onClick={() => onNavigate('monthly')} className="btn-ghost btn-sm">
            Atur di Jadwal Bulanan
          </button>
        </div>

        <div
          id={`${tabsPrefix}-panel-${bottomTab}`}
          role="tabpanel"
          aria-labelledby={`${tabsPrefix}-tab-${bottomTab}`}
          className="p-5"
        >
          {bottomTab === 'quotas' ? (
            (data.subjectQuotas || []).length === 0 ? (
              <p className="text-xs text-muted">Belum ada kuota mapel bulanan untuk bulan ini.</p>
            ) : (
              <ul className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
                {data.subjectQuotas.map((q) => (
                  <li
                    key={`${q.classGroupId}-${q.subjectId}`}
                    className="flex items-center justify-between gap-3 border-b border-rule py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-ink">{q.className}</span>
                      <span className="ml-2 text-xs text-muted">
                        {q.subjectCode} · {q.subjectName}
                      </span>
                    </div>
                    {q.status === 'PAS' ? (
                      <span className="mono-figure text-xs font-medium text-ok-ink">
                        {q.scheduledCount}/{q.targetCount}
                      </span>
                    ) : (
                      <StatusBadge
                        label={`${q.scheduledCount}/${q.targetCount}`}
                        tone={q.status === 'KURANG' ? 'warning' : 'brand'}
                      />
                    )}
                  </li>
                ))}
              </ul>
            )
          ) : (
            <div>
              {data.contractPriorityAlert && (
                <div role="status" aria-live="polite" className="mb-4 rounded-input border border-warn-rule bg-warn-soft px-3.5 py-2.5 text-xs text-warn-ink">
                  {data.contractPriorityAlert}
                </div>
              )}
              <div className="divide-y divide-rule">
                {(data.tutorWorkloads || []).map((w) => {
                  const ratio = Math.min(1, w.sessionCount / maxWorkload)
                  return (
                    <div key={w.tutorId} className="space-y-1.5 py-2.5 text-xs first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-ink">{w.tutorName}</span>
                          <span className="text-muted">
                            · {w.employmentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'}
                          </span>
                        </div>
                        <div className="mono-figure shrink-0 whitespace-nowrap text-right">
                          <span className="font-medium text-ink">{w.sessionCount} sesi</span>{' '}
                          <span className="text-muted">({w.totalHours.toFixed(1)} jam)</span>
                        </div>
                      </div>
                      <div className="progress-track" aria-hidden="true">
                        <div className="progress-fill" style={{ transform: `scaleX(${ratio})` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
