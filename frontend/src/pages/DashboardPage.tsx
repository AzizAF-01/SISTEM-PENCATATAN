import { useEffect, useState } from 'react'
import { getAppAPI } from '../api/client'
import type { DashboardSummary } from '../types'
import { StatusBadge } from '../components/StatusBadge'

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
      <div className="rounded-lg border border-line bg-white p-8 text-sm text-muted">
        Memuat ringkasan jadwal dan validasi aturan lokal...
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        <p className="font-semibold">Gagal memuat data</p>
        <p className="mt-1">{error}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-3 rounded bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800"
        >
          Muat Ulang
        </button>
      </div>
    )
  }

  if (!data || !data.hasData) {
    return (
      <div className="rounded-lg border border-line bg-white p-8">
        <h1 className="text-xl font-semibold text-ink">Selamat Datang di Sistem Pencatatan & Penjadwalan Akademik</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Database SQLite lokal Anda masih kosong. Anda dapat langsung mengisi data master cabang sendiri atau memuat data contoh prototype untuk melihat simulasi anti-bentrok Kebumen, aturan 3x/minggu, kuota mapel UTBK (PK 4x, PM 4x), prioritas tentor kontrak, share WhatsApp, dan checklist event pusat.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleSeed()}
            className="rounded bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50"
          >
            {seeding ? 'Menyiapkan Data Contoh...' : 'Muat Data Contoh (Demo)'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('master')}
            className="rounded border border-line bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-paper"
          >
            Isi Master Data Sendiri
          </button>
        </div>
      </div>
    )
  }

  const totalSessionsToday = (data.todaySessions || []).length
  const conflictsCount = (data.todayConflicts || []).length

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-ink">Ringkasan Operasional Hari Ini</h1>
          <p className="mt-0.5 text-sm text-muted">
            Tanggal acuan: <span className="font-medium text-ink tabular-nums">{data.todayDate}</span> | Bulan aktif:{' '}
            <span className="font-medium text-ink tabular-nums">{data.currentMonth}</span>
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onNavigate('daily')}
            className="rounded bg-brand px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-hover"
          >
            Kelola Hari Ini & Share WA
          </button>
          <button
            type="button"
            onClick={() => onNavigate('monthly')}
            className="rounded border border-line bg-white px-3.5 py-2 text-sm font-medium text-ink hover:bg-paper"
          >
            Buka Jadwal Bulanan
          </button>
        </div>
      </div>

      {/* Priority Alert Banner for Kebumen Conflicts on Today */}
      {conflictsCount > 0 && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-red-900">
                Perhatian Hari Ini: {conflictsCount} Sesi Berpotensi Bentrok dengan Cabang Kebumen
              </h2>
              <ul className="mt-2 space-y-1 text-sm text-red-800">
                {data.todayConflicts.map((s) => (
                  <li key={s.id}>
                    <span className="font-medium tabular-nums">{s.startTime}-{s.endTime}</span> | Kelas {s.className} ({s.subjectCode}) | Tentor {s.tutorName}: {s.kebumenConflictDetail}
                  </li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('daily')}
              className="rounded bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800"
            >
              Selesaikan di Jadwal Harian
            </button>
          </div>
        </div>
      )}

      {/* Key Operational Counters */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <div className="rounded-lg border border-line bg-white p-4">
          <p className="text-xs font-medium text-muted">Sesi Hari Ini ({data.todayDate})</p>
          <p className="mt-1 text-2xl font-semibold text-ink tabular-nums">{totalSessionsToday} Sesi</p>
          <p className="mt-1 text-xs text-muted">
            Share WA belum dikirim: <span className="font-semibold text-ink tabular-nums">{data.todaySharePending}/{data.todayShareTotal}</span>
          </p>
        </div>

        <div className="rounded-lg border border-line bg-white p-4">
          <p className="text-xs font-medium text-muted">Kepatuhan 3x/Minggu Berjalan</p>
          <p className={`mt-1 text-2xl font-semibold tabular-nums ${(data.classesUnderWeekly || []).length > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
            {(data.classesUnderWeekly || []).length} Kelas Kurang
          </p>
          <p className="mt-1 text-xs text-muted">Target minimal 3 sesi tiap kelas minggu ini</p>
        </div>

        <div className="rounded-lg border border-line bg-white p-4">
          <p className="text-xs font-medium text-muted">Beban Kontrak vs Freelance</p>
          <p className="mt-1 text-2xl font-semibold text-ink tabular-nums">
            {data.contractAvgSessions.toFixed(1)} vs {data.freelanceAvgSessions.toFixed(1)}
          </p>
          <p className="mt-1 text-xs text-muted">Rata-rata sesi/tentor bulan {data.currentMonth}</p>
        </div>

        <div className="rounded-lg border border-line bg-white p-4">
          <p className="text-xs font-medium text-muted">Request Siswa Menunggu</p>
          <p className="mt-1 text-2xl font-semibold text-ink tabular-nums">{data.pendingRequestsCount} Request</p>
          <button
            type="button"
            onClick={() => onNavigate('requests')}
            className="mt-1 text-xs font-medium text-brand hover:underline"
          >
            Tinjau antrean request
          </button>
        </div>
      </div>

      {/* Main Split: Today Agenda + Weekly Compliance */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-lg border border-line bg-white">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold text-ink">Agenda Belajar Hari Ini ({data.todayDate})</h2>
            <button
              type="button"
              onClick={() => onNavigate('daily')}
              className="text-xs font-medium text-brand hover:underline"
            >
              Lihat detail & edit
            </button>
          </div>
          {totalSessionsToday === 0 ? (
            <div className="p-6 text-sm text-muted">Tidak ada sesi terjadwal untuk tanggal {data.todayDate}.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-paper text-xs text-muted">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Jam</th>
                    <th className="px-4 py-2.5 font-medium">Kelas</th>
                    <th className="px-4 py-2.5 font-medium">Mapel</th>
                    <th className="px-4 py-2.5 font-medium">Tentor</th>
                    <th className="px-4 py-2.5 font-medium">Status Kebumen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.todaySessions.map((s) => (
                    <tr key={s.id} className="hover:bg-paper/60">
                      <td className="px-4 py-2.5 font-medium tabular-nums">{s.startTime}-{s.endTime}</td>
                      <td className="px-4 py-2.5">{s.className}</td>
                      <td className="px-4 py-2.5">{s.subjectCode}</td>
                      <td className="px-4 py-2.5">
                        {s.tutorName}{' '}
                        <span className="text-xs text-muted">({s.tutorEmploymentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'})</span>
                      </td>
                      <td className="px-4 py-2.5">
                        {s.kebumenConflictLevel === 'HARD_BLOCK' && <StatusBadge label="Bentrok Kebumen" tone="danger" />}
                        {s.kebumenConflictLevel === 'BUFFER_WARNING' && <StatusBadge label="Buffer Mepet" tone="warning" />}
                        {s.kebumenConflictLevel === 'NONE' && <StatusBadge label="Aman" tone="success" />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right column: Weekly 3x alerts & Upcoming Central Events */}
        <div className="space-y-5">
          <div className="rounded-lg border border-line bg-white p-4">
            <h2 className="text-sm font-semibold text-ink">Kelas Belum Memenuhi 3x Minggu Ini</h2>
            {(data.classesUnderWeekly || []).length === 0 ? (
              <p className="mt-2 text-xs text-emerald-800">Semua kelas aktif sudah mencapai target 3x pada minggu berjalan.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {data.classesUnderWeekly.map((w) => (
                  <li key={`${w.classGroupId}-${w.weekStart}`} className="flex items-center justify-between rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs">
                    <div>
                      <p className="font-semibold text-ink">{w.className}</p>
                      <p className="text-muted tabular-nums">Minggu {w.weekStart} s.d. {w.weekEnd}</p>
                    </div>
                    <StatusBadge label={`${w.scheduledCount}/${w.targetCount} sesi`} tone="warning" />
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-lg border border-line bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">Persiapan Event Pusat</h2>
              <button
                type="button"
                onClick={() => onNavigate('events')}
                className="text-xs font-medium text-brand hover:underline"
              >
                Kelola
              </button>
            </div>
            {(data.upcomingEvents || []).length === 0 ? (
              <p className="mt-2 text-xs text-muted">Belum ada event pusat tercatat.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {data.upcomingEvents.map((ev) => {
                  const total = (ev.checklist || []).length
                  const done = (ev.checklist || []).filter((c) => c.status === 'DONE').length
                  return (
                    <li key={ev.id} className="rounded border border-line p-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-ink">{ev.title}</span>
                        <span className="tabular-nums text-muted">{ev.startDate}</span>
                      </div>
                      <p className="mt-1 text-muted tabular-nums">
                        Checklist siap: {done}/{total} tugas selesai
                      </p>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Split: Subject Quotas & Contract vs Freelance */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-lg border border-line bg-white p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-ink">Progres Komposisi Mapel Bulanan ({data.currentMonth})</h2>
            <button
              type="button"
              onClick={() => onNavigate('monthly')}
              className="text-xs font-medium text-brand hover:underline"
            >
              Atur jadwal
            </button>
          </div>
          {(data.subjectQuotas || []).length === 0 ? (
            <p className="text-xs text-muted">Belum ada kuota mapel bulanan untuk bulan ini.</p>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {data.subjectQuotas.map((q) => (
                <div key={`${q.classGroupId}-${q.subjectId}`} className="rounded border border-line px-3 py-2 text-xs">
                  <p className="text-muted truncate">{q.className}</p>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="font-semibold text-ink">{q.subjectCode}</span>
                    <span className="font-semibold tabular-nums text-ink">
                      {q.scheduledCount}/{q.targetCount}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-line bg-white p-4">
          <h2 className="text-sm font-semibold text-ink mb-2">Perbandingan Beban Tentor (Kontrak vs Freelance)</h2>
          {data.contractPriorityAlert && (
            <div className="mb-3 rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {data.contractPriorityAlert}
            </div>
          )}
          <div className="space-y-2">
            {(data.tutorWorkloads || []).map((w) => (
              <div key={w.tutorId} className="flex items-center justify-between border-b border-line pb-1.5 text-xs last:border-b-0">
                <div>
                  <span className="font-medium text-ink">{w.tutorName}</span>{' '}
                  <StatusBadge
                    label={w.employmentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'}
                    tone={w.employmentType === 'CONTRACT' ? 'brand' : 'neutral'}
                  />
                </div>
                <div className="text-right tabular-nums">
                  <span className="font-semibold text-ink">{w.sessionCount} sesi</span>{' '}
                  <span className="text-muted">({w.totalHours.toFixed(1)} jam)</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
