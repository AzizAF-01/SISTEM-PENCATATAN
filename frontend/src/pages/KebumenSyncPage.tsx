import { useEffect, useId, useState } from 'react'
import { getAppAPI } from '../api/client'
import type {
  BranchComparisonRow,
  BranchComparisonSummary,
  ClassGroup,
  KebumenSchedule,
  Room,
  ScheduleSession,
  Subject,
  Tutor
} from '../types'
import { StatusBadge } from '../components/StatusBadge'
import { ActionMenu } from '../components/ActionMenu'
import { SegmentedTabs } from '../components/SegmentedTabs'
import { SessionModal } from '../components/SessionModal'
import { Modal } from '../components/Modal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { StatStripSkeleton, TableSkeleton } from '../components/Skeleton'

type ViewTab = 'compare' | 'manage'
type CompareFilter = 'ALL' | 'CROSS' | 'CONFLICT' | 'LONGGAP'

interface KebumenSyncPageProps {
  defaultMonth?: string
  defaultDate?: string
}

const SAMPLE_PASTE_TEXT =
  '2026-12-19 | Pak Budi Santoso | 09:00-10:30 | Kelas Kebumen Pagi\n2026-12-20 | Bu Sari Dewi | 13:00-14:30 | Kelas Kebumen Siang'

export function KebumenSyncPage({
  defaultMonth = '2026-12',
  defaultDate = '2026-12-17'
}: KebumenSyncPageProps) {
  const baseId = useId()
  const [viewTab, setViewTab] = useState<ViewTab>('compare')
  const [compareFilter, setCompareFilter] = useState<CompareFilter>('ALL')
  const [comparison, setComparison] = useState<BranchComparisonSummary | null>(null)
  const [schedules, setSchedules] = useState<KebumenSchedule[]>([])
  const [tutors, setTutors] = useState<Tutor[]>([])
  const [monthSessions, setMonthSessions] = useState<ScheduleSession[]>([])
  const [classes, setClasses] = useState<ClassGroup[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [monthFilter, setMonthFilter] = useState(defaultMonth)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const [warnNotice, setWarnNotice] = useState('')
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)

  // Inline session resolution modal
  const [sessionModalOpen, setSessionModalOpen] = useState(false)
  const [editingSession, setEditingSession] = useState<Partial<ScheduleSession> | null>(null)

  // Quick manual modal
  const [manualOpen, setManualOpen] = useState(false)
  const [manualError, setManualError] = useState('')
  const [tutorId, setTutorId] = useState(0)
  const [date, setDate] = useState(defaultDate)
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('10:30')
  const [notes, setNotes] = useState('')
  const [savingManual, setSavingManual] = useState(false)

  // Quick paste modal
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [pasteError, setPasteError] = useState('')
  const [pasting, setPasting] = useState(false)

  const [pendingDelete, setPendingDelete] = useState<KebumenSchedule | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setMonthFilter(defaultMonth)
  }, [defaultMonth])

  useEffect(() => {
    setDate(defaultDate)
  }, [defaultDate])

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const api = getAppAPI()
      const [list, tut, comp, sum, cls, sub, rms] = await Promise.all([
        api.GetKebumenSchedules(monthFilter),
        api.GetTutors(),
        api.GetBranchComparison(monthFilter),
        api.GetMonthlySummary(monthFilter),
        api.GetClasses(),
        api.GetSubjects(),
        api.GetRooms()
      ])
      setSchedules(list || [])
      setTutors(tut || [])
      setComparison(comp)
      setMonthSessions(sum?.sessions || [])
      setClasses(cls || [])
      setSubjects(sub || [])
      setRooms(rms || [])
      if (tutorId === 0 && tut && tut.length > 0) {
        setTutorId(tut[0].id)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data Gombong vs Kebumen.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [monthFilter])

  const findSessionForRow = (row: BranchComparisonRow): ScheduleSession | undefined => {
    return monthSessions.find(
      (s) =>
        s.date === row.date &&
        s.tutorId === row.tutorId &&
        s.executionStatus !== 'CANCELLED' &&
        s.executionStatus !== 'RESCHEDULED'
    )
  }

  const openManualModal = () => {
    setManualError('')
    setManualOpen(true)
  }

  const closeManualModal = () => {
    if (savingManual) return
    setManualOpen(false)
    setManualError('')
  }

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault()
    setManualError('')
    setError('')
    setNotice('')
    setWarnNotice('')

    if (tutorId <= 0) {
      setManualError('Pilih tentor terlebih dahulu sebelum menyimpan jadwal Kebumen.')
      return
    }
    if (!date) {
      setManualError('Tanggal jadwal Kebumen wajib diisi.')
      return
    }
    if (!startTime || !endTime || startTime >= endTime) {
      setManualError('Jam selesai jadwal Kebumen harus lebih besar dari jam mulai.')
      return
    }

    setSavingManual(true)
    try {
      await getAppAPI().SaveKebumenSchedule({
        tutorId,
        date,
        startTime,
        endTime,
        source: 'MANUAL',
        notes: notes.trim()
      })
      setNotes('')
      setManualOpen(false)
      setNotice('Jadwal Cabang Kebumen berhasil ditambahkan ke pemeriksa bentrok lokal.')
      await load()
    } catch (err) {
      setManualError(err instanceof Error ? err.message : 'Gagal menambah jadwal Kebumen.')
    } finally {
      setSavingManual(false)
    }
  }

  const handleDownloadTemplate = async () => {
    setError('')
    setWarnNotice('')
    try {
      const path = await getAppAPI().DownloadStandardScheduleTemplateDialog()
      if (path) setNotice(`Template spreadsheet baku tersimpan di: ${path}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunduh template baku.')
    }
  }

  const handleImportStandardMonthly = async () => {
    setError('')
    setNotice('')
    setWarnNotice('')
    setUploading(true)
    try {
      const res = await getAppAPI().ImportStandardScheduleDialog('MONTHLY', monthFilter)
      const noteSuffix = res.warnings?.length ? ` Catatan: ${res.warnings.join('; ')}` : ''
      if (res.importedCount > 0) {
        setNotice(
          `Upload bulanan ${monthFilter} selesai: ${res.importedCount} baris masuk, ${res.skippedCount} dilewati.${noteSuffix}`
        )
        await load()
      } else if (res.skippedCount > 0 || (res.warnings && res.warnings.length > 0)) {
        setWarnNotice(
          `Upload bulanan ${monthFilter}: tidak ada baris baru yang masuk (${res.skippedCount} dilewati).${noteSuffix}`
        )
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengupload jadwal bulanan.')
    } finally {
      setUploading(false)
    }
  }

  const handleExportComparison = async () => {
    setError('')
    setWarnNotice('')
    try {
      const path = await getAppAPI().ExportBranchComparisonDialog(monthFilter)
      if (path) setNotice(`Laporan perbandingan Gombong vs Kebumen tersimpan di: ${path}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengekspor perbandingan.')
    }
  }

  const openPasteModal = () => {
    setPasteError('')
    setPasteOpen(true)
  }

  const closePasteModal = () => {
    if (pasting) return
    setPasteOpen(false)
    setPasteError('')
  }

  const handleQuickPaste = async () => {
    setPasteError('')
    setError('')
    setNotice('')
    setWarnNotice('')

    if (!pasteText.trim()) {
      setPasteError('Tempel minimal satu baris jadwal Kebumen terlebih dahulu.')
      return
    }

    setPasting(true)
    try {
      const res = await getAppAPI().QuickPasteKebumen(pasteText)
      const noteSuffix = res.warnings?.length ? ` Catatan: ${res.warnings.join('; ')}` : ''
      setPasteOpen(false)
      setPasteText('')
      if (res.importedCount > 0) {
        setNotice(
          `Tempel cepat selesai: ${res.importedCount} jadwal Kebumen ditambahkan, ${res.skippedCount} dilewati.${noteSuffix}`
        )
        await load()
      } else {
        setWarnNotice(
          `Tempel cepat selesai tanpa baris baru: 0 masuk, ${res.skippedCount} dilewati.${noteSuffix}`
        )
      }
    } catch (err) {
      setPasteError(err instanceof Error ? err.message : 'Gagal memproses teks jadwal Kebumen.')
    } finally {
      setPasting(false)
    }
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    setError('')
    setNotice('')
    setWarnNotice('')
    try {
      await getAppAPI().DeleteKebumenSchedule(pendingDelete.id)
      setPendingDelete(null)
      setNotice('Jadwal Cabang Kebumen berhasil dihapus.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus jadwal Kebumen.')
    } finally {
      setDeleting(false)
    }
  }

  const compRows = (comparison?.rows || []).filter((r) => {
    if (compareFilter === 'CROSS') {
      return r.status === 'HARD_BLOCK' || r.status === 'BUFFER_WARNING' || r.status === 'SAFE_TRANSITION'
    }
    if (compareFilter === 'CONFLICT') return r.status === 'HARD_BLOCK'
    if (compareFilter === 'LONGGAP') return r.status === 'BUFFER_WARNING'
    return true
  })

  const renderCompareStatus = (row: BranchComparisonRow) => {
    if (row.status === 'HARD_BLOCK') return <StatusBadge label="Bentrok / Buffer" tone="danger" />
    if (row.status === 'BUFFER_WARNING') return <StatusBadge label="Jeda Panjang" tone="warning" />
    if (row.status === 'SAFE_TRANSITION') return <StatusBadge label="Transisi Efisien" tone="success" />
    if (row.status === 'GOMBONG_ONLY') return <span className="text-xs font-medium text-ink-2">Gombong Saja</span>
    return <span className="text-xs text-muted">Kebumen Saja</span>
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-ink">Gombong vs Kebumen</h1>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={uploading}
            onClick={() => void handleImportStandardMonthly()}
            className="btn-primary whitespace-nowrap"
          >
            {uploading ? 'Mengupload…' : 'Upload Bulanan'}
          </button>
          <button type="button" onClick={openPasteModal} className="btn-secondary whitespace-nowrap">
            Tempel WA
          </button>
          <ActionMenu
            label="Lainnya"
            items={[
              {
                label: 'Unduh Template Baku',
                onClick: () => void handleDownloadTemplate()
              },
              {
                label: 'Ekspor Perbandingan (.xlsx)',
                onClick: () => void handleExportComparison()
              }
            ]}
          />
        </div>
      </div>

      {/* Sub-bar: View Switcher + Month Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs
          idPrefix={`${baseId}-view`}
          ariaLabel="Tampilan Gombong vs Kebumen"
          activeId={viewTab}
          onChange={setViewTab}
          tabs={[
            { id: 'compare', label: `Perbandingan Bulanan (${comparison?.rows?.length || 0})` },
            { id: 'manage', label: `Daftar Kebumen (${schedules.length})` }
          ]}
        />

        <div>
          <label htmlFor={`${baseId}-month`} className="visually-hidden">
            Filter bulan perbandingan
          </label>
          <input
            id={`${baseId}-month`}
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="field-inline mono-figure"
          />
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
      {warnNotice && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-input border border-warn-rule bg-warn-soft px-4 py-2.5 text-sm text-warn-ink"
        >
          {warnNotice}
        </div>
      )}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-input border border-ok-rule bg-ok-soft px-4 py-2.5 text-sm text-ok-ink"
        >
          {notice}
        </div>
      )}

      {viewTab === 'compare' && (
        <div
          id={`${baseId}-view-panel-compare`}
          role="tabpanel"
          aria-labelledby={`${baseId}-view-tab-compare`}
          className="space-y-5"
        >
          {loading || !comparison ? (
            <>
              <StatStripSkeleton />
              <TableSkeleton rows={5} />
            </>
          ) : (
            <>
              {/* Ruled Summary Strip */}
              <section aria-label="Ringkasan perbandingan Gombong vs Kebumen" className="surface-panel">
                <div className="grid grid-cols-1 divide-y divide-rule md:grid-cols-4 md:divide-x md:divide-y-0">
                  <div className="p-4">
                    <p className="text-xs font-medium text-muted">Sesi Cabang Gombong</p>
                    <p className="font-display tabular-nums mt-1.5 text-2xl font-bold text-ink">
                      {comparison.totalGombongSessions} Sesi
                    </p>
                    <p className="mt-1 text-xs text-muted">Aktif pada {comparison.monthYear}</p>
                  </div>
                  <div className="p-4">
                    <p className="text-xs font-medium text-muted">Sesi Cabang Kebumen</p>
                    <p className="font-display tabular-nums mt-1.5 text-2xl font-bold text-ink">
                      {comparison.totalKebumenSessions} Sesi
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Hari lintas cabang: <span className="mono-figure font-medium text-ink">{comparison.crossBranchDays}</span>
                    </p>
                  </div>
                  <div className="p-4">
                    <p className="text-xs font-medium text-muted">Bentrok / Langgar Buffer</p>
                    <p
                      className={`font-display tabular-nums mt-1.5 text-2xl font-bold ${
                        comparison.conflictCount > 0 ? 'text-danger-ink' : 'text-ok-ink'
                      }`}
                    >
                      {comparison.conflictCount} Temuan
                    </p>
                    <p className="mt-1 text-xs text-muted">Buffer minimal {comparison.travelBufferMinutes} menit</p>
                  </div>
                  <div className="p-4">
                    <p className="text-xs font-medium text-muted">Transisi Efisien &amp; Jeda Panjang</p>
                    <p className="font-display tabular-nums mt-1.5 text-2xl font-bold text-ink">
                      {comparison.safeTransitionCount} / {comparison.longGapCount}
                    </p>
                    <p className="mt-1 text-xs text-muted">Aman (30–120m) vs jeda &gt; 120m</p>
                  </div>
                </div>
              </section>

              <section className="surface-panel">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-3.5">
                  <h2 className="text-base font-bold text-ink">
                    Matriks Perbandingan <span className="mono-figure">{comparison.monthYear}</span>
                  </h2>
                  <div className="segmented-tabs" role="group" aria-label="Filter baris perbandingan">
                    {[
                      ['ALL', 'Semua'],
                      ['CROSS', 'Lintas Cabang'],
                      ['CONFLICT', 'Bentrok'],
                      ['LONGGAP', 'Jeda Panjang']
                    ].map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={compareFilter === id}
                        onClick={() => setCompareFilter(id as CompareFilter)}
                        className={`segmented-tab ${compareFilter === id ? 'segmented-tab-active' : ''}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {compRows.length === 0 ? (
                  <div className="p-8 text-center text-sm text-muted">
                    Tidak ada baris perbandingan yang cocok dengan filter pada bulan {monthFilter}.
                  </div>
                ) : (
                  <>
                    <ul className="divide-y divide-rule sm:hidden">
                      {compRows.map((row, idx) => {
                        const matchedSession =
                          row.status === 'HARD_BLOCK' || row.status === 'BUFFER_WARNING'
                            ? findSessionForRow(row)
                            : undefined
                        return (
                          <li key={`${row.date}-${row.tutorId}-${idx}`} className="space-y-1.5 px-4 py-3.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="mono-figure text-sm font-medium text-ink">{row.date}</span>
                              {renderCompareStatus(row)}
                            </div>
                            <p className="text-sm font-medium text-ink">{row.tutorName}</p>
                            <p className="text-xs text-ink-2">
                              Gombong: <span className="mono-figure">{row.gombongTime}</span> ({row.gombongDetail})
                            </p>
                            <p className="text-xs text-ink-2">
                              Kebumen: <span className="mono-figure">{row.kebumenTime}</span> ({row.kebumenDetail})
                            </p>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-xs text-muted">{row.statusDetail}</p>
                              {matchedSession && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingSession(matchedSession)
                                    setSessionModalOpen(true)
                                  }}
                                  className={`${row.status === 'HARD_BLOCK' ? 'btn-danger' : 'btn-secondary'} btn-sm whitespace-nowrap`}
                                >
                                  Selesaikan
                                </button>
                              )}
                            </div>
                          </li>
                        )
                      })}
                    </ul>

                    <div className="hidden overflow-x-auto sm:block">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-rule bg-paper-2 text-xs text-muted">
                          <tr>
                            <th className="whitespace-nowrap px-4 py-2.5 font-medium">Tanggal</th>
                            <th className="whitespace-nowrap px-4 py-2.5 font-medium">Tentor</th>
                            <th className="whitespace-nowrap px-4 py-2.5 font-medium">Cabang Gombong</th>
                            <th className="whitespace-nowrap px-4 py-2.5 font-medium">Cabang Kebumen</th>
                            <th className="whitespace-nowrap px-4 py-2.5 font-medium">Jeda</th>
                            <th className="whitespace-nowrap px-4 py-2.5 font-medium">Status</th>
                            <th className="whitespace-nowrap px-4 py-2.5 text-right font-medium">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-rule">
                          {compRows.map((row, idx) => {
                            const matchedSession =
                              row.status === 'HARD_BLOCK' || row.status === 'BUFFER_WARNING'
                                ? findSessionForRow(row)
                                : undefined
                            return (
                              <tr
                                key={`${row.date}-${row.tutorId}-${idx}`}
                                className="transition-colors duration-[var(--dur-micro)] hover:bg-paper"
                              >
                                <td className="mono-figure whitespace-nowrap px-4 py-3 font-medium text-ink">
                                  {row.date}
                                </td>
                                <td className="px-4 py-3">
                                  <div className="font-medium text-ink">{row.tutorName}</div>
                                  <div className="text-xs text-muted">
                                    {row.employmentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'}
                                  </div>
                                </td>
                                <td className="px-4 py-3">
                                  <div className="mono-figure font-medium text-ink">{row.gombongTime}</div>
                                  <div className="text-xs text-muted">{row.gombongDetail}</div>
                                </td>
                                <td className="px-4 py-3">
                                  <div className="mono-figure font-medium text-ink">{row.kebumenTime}</div>
                                  <div className="text-xs text-muted">{row.kebumenDetail}</div>
                                </td>
                                <td className="mono-figure whitespace-nowrap px-4 py-3 text-ink-2">
                                  {row.gapMinutes >= 0 ? `${row.gapMinutes} mnt` : '-'}
                                </td>
                                <td className="px-4 py-3">
                                  <div>{renderCompareStatus(row)}</div>
                                  <div className="mt-1 text-xs text-muted">{row.statusDetail}</div>
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-right">
                                  {matchedSession ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingSession(matchedSession)
                                        setSessionModalOpen(true)
                                      }}
                                      className={`${
                                        row.status === 'HARD_BLOCK' ? 'btn-danger' : 'btn-secondary'
                                      } btn-sm whitespace-nowrap`}
                                    >
                                      Selesaikan
                                    </button>
                                  ) : (
                                    <span className="text-xs text-muted">—</span>
                                  )}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </section>
            </>
          )}
        </div>
      )}

      {viewTab === 'manage' && (
        <div
          id={`${baseId}-view-panel-manage`}
          role="tabpanel"
          aria-labelledby={`${baseId}-view-tab-manage`}
        >
          {loading ? (
            <TableSkeleton rows={4} />
          ) : (
            <section className="surface-panel">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-3.5">
                <h2 className="text-base font-bold text-ink">
                  Daftar Komitmen Tentor di Cabang Kebumen ({schedules.length})
                </h2>
                <button
                  type="button"
                  onClick={openManualModal}
                  className="btn-primary btn-sm whitespace-nowrap"
                >
                  + Tambah Jadwal Kebumen
                </button>
              </div>
              {schedules.length === 0 ? (
                <div className="space-y-3 p-8 text-center">
                  <p className="text-sm text-muted">
                    Belum ada jadwal Cabang Kebumen tercatat untuk bulan {monthFilter}.
                  </p>
                  <button type="button" onClick={openManualModal} className="btn-secondary btn-sm">
                    + Tambah Jadwal Kebumen
                  </button>
                </div>
              ) : (
                <>
                  <ul className="divide-y divide-rule sm:hidden">
                    {schedules.map((k) => (
                      <li key={k.id} className="space-y-1.5 px-4 py-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="mono-figure text-sm font-medium text-ink">
                            {k.date} ({k.startTime}-{k.endTime})
                          </span>
                          <span className="text-xs text-muted">{k.source}</span>
                        </div>
                        <p className="text-sm font-medium text-ink">{k.tutorName}</p>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-muted">{k.notes || '-'}</span>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(k)}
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
                          <th className="whitespace-nowrap px-4 py-2.5 font-medium">Tanggal</th>
                          <th className="whitespace-nowrap px-4 py-2.5 font-medium">Jam</th>
                          <th className="whitespace-nowrap px-4 py-2.5 font-medium">Tentor</th>
                          <th className="whitespace-nowrap px-4 py-2.5 font-medium">Sumber</th>
                          <th className="whitespace-nowrap px-4 py-2.5 font-medium">Keterangan</th>
                          <th className="whitespace-nowrap px-4 py-2.5 text-right font-medium">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rule">
                        {schedules.map((k) => (
                          <tr key={k.id} className="transition-colors duration-[var(--dur-micro)] hover:bg-paper">
                            <td className="mono-figure whitespace-nowrap px-4 py-3 font-medium text-ink">{k.date}</td>
                            <td className="mono-figure whitespace-nowrap px-4 py-3 text-ink-2">
                              {k.startTime} - {k.endTime}
                            </td>
                            <td className="px-4 py-3 text-ink">{k.tutorName}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-xs text-muted">{k.source}</td>
                            <td className="px-4 py-3 text-xs text-muted">{k.notes || '-'}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => setPendingDelete(k)}
                                className="btn-ghost-danger"
                              >
                                Hapus
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          )}
        </div>
      )}

      {/* Inline Session Resolution Modal */}
      <SessionModal
        open={sessionModalOpen}
        initialSession={editingSession}
        classes={classes}
        subjects={subjects}
        rooms={rooms}
        onClose={() => setSessionModalOpen(false)}
        onSaved={() => {
          setNotice('Sesi Cabang Gombong diperbarui dan perbandingan langsung disinkronkan.')
          void load()
        }}
      />

      {/* Manual Kebumen Schedule Modal */}
      <Modal
        open={manualOpen}
        onClose={closeManualModal}
        preventClose={savingManual}
        title="Tambah Jadwal Cabang Kebumen"
        subtitle="Catat jadwal mengajar tentor di Cabang Kebumen untuk pengecekan bentrok otomatis."
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void handleSaveManual(e)} className="space-y-3.5">
          {manualError && (
            <div role="alert" className="rounded-input border border-danger-rule bg-danger-soft p-3 text-xs text-danger-ink">
              {manualError}
            </div>
          )}
          <div>
            <label htmlFor={`${baseId}-tutor`} className="mb-1 block text-xs font-medium text-muted">
              Tentor
            </label>
            <select
              id={`${baseId}-tutor`}
              value={tutorId}
              onChange={(e) => {
                setTutorId(Number(e.target.value))
                if (manualError) setManualError('')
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
              Tanggal
            </label>
            <input
              id={`${baseId}-date`}
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value)
                if (manualError) setManualError('')
              }}
              className="field mono-figure"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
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
                  if (manualError) setManualError('')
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
                  if (manualError) setManualError('')
                }}
                className="field mono-figure"
              />
            </div>
          </div>
          <div>
            <label htmlFor={`${baseId}-notes`} className="mb-1 block text-xs font-medium text-muted">
              Keterangan (Opsional)
            </label>
            <input
              id={`${baseId}-notes`}
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Kelas UTBK Kebumen Ruang 2"
              className="field"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-rule pt-4">
            <button type="button" disabled={savingManual} onClick={closeManualModal} className="btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={savingManual || tutors.length === 0} className="btn-primary">
              {savingManual ? 'Menyimpan…' : 'Simpan Jadwal'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={pasteOpen}
        onClose={closePasteModal}
        preventClose={pasting}
        title="Tempel Cepat Jadwal Kebumen dari WhatsApp"
        subtitle="Format setiap baris: YYYY-MM-DD | Nama Tentor | HH:MM-HH:MM | Keterangan"
      >
        <div className="space-y-4">
          {pasteError && (
            <div role="alert" className="rounded-input border border-danger-rule bg-danger-soft p-3 text-xs text-danger-ink">
              {pasteError}
            </div>
          )}
          <label htmlFor={`${baseId}-paste`} className="visually-hidden">
            Teks jadwal WhatsApp Kebumen
          </label>
          <textarea
            id={`${baseId}-paste`}
            rows={6}
            value={pasteText}
            onChange={(e) => {
              setPasteText(e.target.value)
              if (pasteError) setPasteError('')
            }}
            placeholder={SAMPLE_PASTE_TEXT}
            className="field-textarea mono-figure text-xs"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-4">
            <button
              type="button"
              disabled={pasting}
              onClick={() => {
                setPasteText(SAMPLE_PASTE_TEXT)
                setPasteError('')
              }}
              className="btn-ghost btn-sm whitespace-nowrap"
            >
              Isi Contoh Format
            </button>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={pasting} onClick={closePasteModal} className="btn-secondary">
                Batal
              </button>
              <button
                type="button"
                disabled={pasting}
                onClick={() => void handleQuickPaste()}
                className="btn-primary whitespace-nowrap"
              >
                {pasting ? 'Memproses…' : 'Proses & Impor'}
              </button>
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Hapus Jadwal Kebumen?"
        description={
          pendingDelete
            ? `Komitmen ${pendingDelete.tutorName} di Cabang Kebumen pada ${pendingDelete.date} (${pendingDelete.startTime}-${pendingDelete.endTime}) akan dihapus dari pemeriksa bentrok lokal.`
            : ''
        }
        confirmLabel="Hapus Jadwal"
        busy={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
