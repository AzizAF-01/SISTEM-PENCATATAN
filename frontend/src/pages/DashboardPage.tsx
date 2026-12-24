import { useEffect, useState } from 'react'
import { getAppAPI } from '../api/client'
import type { DashboardSummary } from '../types'
import { StatusBadge } from '../components/StatusBadge'
import { TutorLeaveBadge } from '../components/TutorLeaveBadge'
import { SplitPanelSkeleton, StatStripSkeleton } from '../components/Skeleton'

interface DashboardPageProps {
  todayDate: string
  onNavigate: (tab: string) => void
}

export function DashboardPage({ todayDate, onNavigate }: DashboardPageProps) {
  const [data, setData] = useState<DashboardSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [seeding, setSeeding] = useState(false)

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
          <div className="h-7 w-72 rounded-input bg-paper-3" />
          <div className="h-4 w-56 rounded-input bg-paper-2" />
        </div>
        <StatStripSkeleton />
        <SplitPanelSkeleton />
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-card border border-danger-rule bg-danger-soft p-6 text-sm text-danger-ink">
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
          Database SQLite lokal Anda masih kosong. Anda dapat langsung mengisi data master cabang sendiri atau memuat data contoh prototype untuk melihat simulasi anti-bentrok Kebumen, aturan 3x/minggu, kuota mapel UTBK (PK 4x, PM 4x), prioritas tentor kontrak, share WhatsApp, dan checklist event pusat.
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

  const totalSessionsToday = (data.todaySessions || []).length
  const conflictsCount = (data.todayConflicts || []).length
  const todayLeaveConflicts = (data.todaySessions || []).filter(
    (s) => s.tutorOnLeave && s.executionStatus !== 'CANCELLED' && s.executionStatus !== 'RESCHEDULED'
  )
  const maxWorkload = Math.max(
    1,
    ...(data.tutorWorkloads || []).map((w) => w.sessionCount)
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-ink">Ringkasan Operasional Hari Ini</h1>
          <dl className="mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted">
            <div className="flex items-center gap-1.5">
              <dt>Tanggal acuan:</dt>
              <dd className="mono-figure font-medium text-ink">{data.todayDate}</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt>Bulan aktif:</dt>
              <dd className="mono-figure font-medium text-ink">{data.currentMonth}</dd>
            </div>
          </dl>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={() => onNavigate('daily')} className="btn-primary whitespace-nowrap">
            Kelola Hari Ini &amp; Share WA
          </button>
          <button type="button" onClick={() => onNavigate('monthly')} className="btn-secondary">
            Buka Jadwal Bulanan
          </button>
        </div>
      </div>

      {/* Priority Alert Banner for Kebumen Conflicts */}
      {conflictsCount > 0 && (
        <section
          aria-label="Peringatan bentrok Cabang Kebumen"
          className="rounded-card border border-danger-rule bg-danger-soft p-4"
        >
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row">
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-bold text-danger-ink">
                Perhatian Hari Ini: {conflictsCount} Sesi Berpotensi Bentrok dengan Cabang Kebumen
              </h2>
              <ul className="mt-2 divide-y divide-danger-rule text-sm text-danger-ink">
                {data.todayConflicts.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-1.5 first:pt-0 last:pb-0">
                    <span className="mono-figure font-medium">
                      {s.startTime}-{s.endTime}
                    </span>
                    <span className="font-medium">
                      Kelas {s.className} ({s.subjectCode})
                    </span>
                    <span>
                      Tentor {s.tutorName}: {s.kebumenConflictDetail}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('daily')}
              className="btn-danger btn-sm shrink-0 whitespace-nowrap"
            >
              Selesaikan di Jadwal Harian
            </button>
          </div>
        </section>
      )}

      {todayLeaveConflicts.length > 0 && (
        <section
          aria-label="Peringatan tentor izin hari ini"
          className="rounded-card border border-warn-rule bg-warn-soft p-4"
        >
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row">
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-bold text-danger-ink">
                Perhatian Hari Ini: {todayLeaveConflicts.length} Sesi dengan Tentor Izin
              </h2>
              <ul className="mt-2 divide-y divide-warn-rule text-sm text-warn-ink">
                {todayLeaveConflicts.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-1.5 first:pt-0 last:pb-0">
                    <span className="mono-figure font-medium text-ink">
                      {s.startTime}-{s.endTime}
                    </span>
                    <span className="font-medium text-ink">
                      Kelas {s.className} ({s.subjectCode})
                    </span>
                    <span>
                      Tentor {s.tutorName}: {s.tutorLeaveReason || 'Terdaftar izin'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('daily')}
              className="btn-secondary btn-sm shrink-0 whitespace-nowrap"
            >
              Selesaikan di Jadwal Harian
            </button>
          </div>
        </section>
      )}

      {/* Ruled Operational Summary Strip (replaces 4 detached KPI cards) */}
      <section aria-label="Indikator operasional cabang" className="surface-panel">
        <div className="grid grid-cols-1 divide-y divide-rule md:grid-cols-4 md:divide-x md:divide-y-0">
          <div className="p-4">
            <p className="text-xs font-medium text-muted">Sesi Hari Ini ({data.todayDate})</p>
            <p className="font-display tabular-nums mt-1.5 text-2xl font-bold text-ink">{totalSessionsToday} Sesi</p>
            <p className="mt-1 text-xs text-muted">
              Share WA belum dikirim:{' '}
              <span className="mono-figure font-medium text-ink">
                {data.todaySharePending}/{data.todayShareTotal}
              </span>
            </p>
          </div>

          <div className="p-4">
            <p className="text-xs font-medium text-muted">Kepatuhan 3x/Minggu Berjalan</p>
            <p
              className={`font-display tabular-nums mt-1.5 text-2xl font-bold ${
                (data.classesUnderWeekly || []).length > 0 ? 'text-warn-ink' : 'text-ok-ink'
              }`}
            >
              {(data.classesUnderWeekly || []).length} Kelas Kurang
            </p>
            <p className="mt-1 text-xs text-muted">Target minimal 3 sesi tiap kelas minggu ini</p>
          </div>

          <div className="p-4">
            <p className="text-xs font-medium text-muted">Beban Kontrak vs Freelance</p>
            <p className="font-display tabular-nums mt-1.5 text-2xl font-bold text-ink">
              {data.contractAvgSessions.toFixed(1)} vs {data.freelanceAvgSessions.toFixed(1)}
            </p>
            <p className="mt-1 text-xs text-muted">Rata-rata sesi/tentor bulan {data.currentMonth}</p>
          </div>

          <div className="p-4">
            <p className="text-xs font-medium text-muted">Request Siswa Menunggu</p>
            <p className="font-display tabular-nums mt-1.5 text-2xl font-bold text-ink">{data.pendingRequestsCount} Request</p>
            <div className="mt-1">
              <button
                type="button"
                onClick={() => onNavigate('requests')}
                className="btn-ghost btn-sm -ml-3"
              >
                Tinjau antrean request
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Split: Signature Agenda Ledger + Weekly & Event Rail */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        <section className="surface-panel lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-5 py-3.5">
            <h2 className="text-base font-bold text-ink">Agenda Belajar Hari Ini ({data.todayDate})</h2>
            <button type="button" onClick={() => onNavigate('daily')} className="btn-ghost btn-sm">
              Lihat detail &amp; edit
            </button>
          </div>
          {totalSessionsToday === 0 ? (
            <div className="p-6 text-sm text-muted">Tidak ada sesi terjadwal untuk tanggal {data.todayDate}.</div>
          ) : (
            <>
              {/* Mobile stacked ledger (<640px) */}
              <ul className="divide-y divide-rule sm:hidden">
                {data.todaySessions.map((s) => (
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
                        {s.kebumenConflictLevel === 'HARD_BLOCK' && <StatusBadge label="Bentrok / Buffer Kebumen" tone="danger" />}
                        {s.kebumenConflictLevel === 'BUFFER_WARNING' && <StatusBadge label="Jeda Panjang" tone="warning" />}
                        {s.kebumenConflictLevel === 'NONE' && !s.tutorOnLeave && <StatusBadge label="Aman" tone="success" />}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-ink">{s.className}</span>
                      <StatusBadge label={s.subjectCode} tone="brand" />
                    </div>
                    <p className="text-xs text-muted">
                      {s.tutorName} ({s.tutorEmploymentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'})
                    </p>
                  </li>
                ))}
              </ul>

              {/* Desktop ruled ledger table */}
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-rule bg-paper-2 text-xs text-muted">
                    <tr>
                      <th className="whitespace-nowrap px-5 py-2.5 font-medium">Jam</th>
                      <th className="whitespace-nowrap px-4 py-2.5 font-medium">Kelas</th>
                      <th className="whitespace-nowrap px-4 py-2.5 font-medium">Mapel</th>
                      <th className="whitespace-nowrap px-4 py-2.5 font-medium">Tentor</th>
                      <th className="whitespace-nowrap px-5 py-2.5 font-medium">Status Kebumen</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {data.todaySessions.map((s) => (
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
                            {s.kebumenConflictLevel === 'HARD_BLOCK' && <StatusBadge label="Bentrok / Buffer Kebumen" tone="danger" />}
                            {s.kebumenConflictLevel === 'BUFFER_WARNING' && <StatusBadge label="Jeda Panjang" tone="warning" />}
                            {s.kebumenConflictLevel === 'NONE' && !s.tutorOnLeave && <StatusBadge label="Aman" tone="success" />}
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

        {/* Right column: Weekly 3x alerts & Upcoming Central Events */}
        <div className="space-y-5">
          <section className="surface-well p-4">
            <h2 className="text-base font-bold text-ink">Kelas Belum Memenuhi 3x Minggu Ini</h2>
            {(data.classesUnderWeekly || []).length === 0 ? (
              <p className="mt-2.5 text-xs text-ok-ink">
                Semua kelas aktif sudah mencapai target 3x pada minggu berjalan.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-rule">
                {data.classesUnderWeekly.map((w) => {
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
                            Minggu {w.weekStart} s.d. {w.weekEnd}
                          </p>
                        </div>
                        <StatusBadge
                          label={
                            isReschedule
                              ? `Perlu Jadwal Pengganti (${w.scheduledCount}/${w.targetCount})`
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
                            Jadwalkan Pengganti
                          </button>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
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
                        Checklist siap: {done}/{total} tugas
                      </p>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Bottom Split: Subject Quotas & Contract vs Freelance */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="surface-panel p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-ink">Progres Komposisi Mapel Bulanan ({data.currentMonth})</h2>
            <button type="button" onClick={() => onNavigate('monthly')} className="btn-ghost btn-sm">
              Atur jadwal
            </button>
          </div>
          {(data.subjectQuotas || []).length === 0 ? (
            <p className="text-xs text-muted">Belum ada kuota mapel bulanan untuk bulan ini.</p>
          ) : (
            <ul className="divide-y divide-rule">
              {data.subjectQuotas.map((q) => (
                <li
                  key={`${q.classGroupId}-${q.subjectId}`}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-ink">{q.className}</span>
                    <span className="ml-2 text-xs text-muted">{q.subjectCode}: {q.subjectName}</span>
                  </div>
                  <StatusBadge
                    label={`${q.scheduledCount}/${q.targetCount}`}
                    tone={q.status === 'PAS' ? 'success' : q.status === 'KURANG' ? 'neutral' : 'brand'}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="surface-panel p-5">
          <h2 className="mb-3 text-base font-bold text-ink">Perbandingan Beban Tentor (Kontrak vs Freelance)</h2>
          {data.contractPriorityAlert && (
            <div className="mb-4 rounded-input border border-warn-rule bg-warn-soft px-3.5 py-2.5 text-xs text-warn-ink">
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
                      <StatusBadge
                        label={w.employmentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'}
                        tone={w.employmentType === 'CONTRACT' ? 'brand' : 'neutral'}
                      />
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
        </section>
      </div>
    </div>
  )
}
