import { useEffect, useId, useState } from 'react'
import { getAppAPI } from '../api/client'
import type { BranchComparisonRow, BranchComparisonSummary, KebumenSchedule, Tutor } from '../types'
import { StatusBadge } from '../components/StatusBadge'
import { Modal } from '../components/Modal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { StatStripSkeleton, TableSkeleton } from '../components/Skeleton'

type ViewTab = 'compare' | 'manage'
type CompareFilter = 'ALL' | 'CROSS' | 'CONFLICT' | 'LONGGAP'

export function KebumenSyncPage() {
  const baseId = useId()
  const [viewTab, setViewTab] = useState<ViewTab>('compare')
  const [compareFilter, setCompareFilter] = useState<CompareFilter>('ALL')
  const [comparison, setComparison] = useState<BranchComparisonSummary | null>(null)
  const [schedules, setSchedules] = useState<KebumenSchedule[]>([])
  const [tutors, setTutors] = useState<Tutor[]>([])
  const [monthFilter, setMonthFilter] = useState('2026-12')
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  // Quick manual form
  const [tutorId, setTutorId] = useState(0)
  const [date, setDate] = useState('2026-12-17')
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('10:30')
  const [notes, setNotes] = useState('')

  // Quick paste modal
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteText, setPasteText] = useState(
    '2026-12-19 | Pak Budi Santoso | 09:00-10:30 | Kelas Kebumen Pagi\n2026-12-20 | Bu Sari Dewi | 13:00-14:30 | Kelas Kebumen Siang'
  )

  const [pendingDelete, setPendingDelete] = useState<KebumenSchedule | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const api = getAppAPI()
      const [list, tut, comp] = await Promise.all([
        api.GetKebumenSchedules(monthFilter),
        api.GetTutors(),
        api.GetBranchComparison(monthFilter)
      ])
      setSchedules(list || [])
      setTutors(tut || [])
      setComparison(comp)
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

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setNotice('')
    try {
      await getAppAPI().SaveKebumenSchedule({
        tutorId,
        date,
        startTime,
        endTime,
        source: 'MANUAL',
        notes
      })
      setNotes('')
      setNotice('Jadwal Cabang Kebumen berhasil ditambahkan ke pemeriksa bentrok lokal.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah jadwal Kebumen.')
    }
  }

  const handleDownloadTemplate = async () => {
    setError('')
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
    try {
      const res = await getAppAPI().ImportStandardScheduleDialog('MONTHLY', monthFilter)
      if (res.importedCount > 0 || res.skippedCount > 0) {
        setNotice(
          `Upload bulanan ${monthFilter} selesai: ${res.importedCount} baris masuk, ${res.skippedCount} dilewati.${
            res.warnings?.length ? ' Catatan: ' + res.warnings.join('; ') : ''
          }`
        )
        await load()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengupload jadwal bulanan.')
    }
  }

  const handleExportComparison = async () => {
    setError('')
    try {
      const path = await getAppAPI().ExportBranchComparisonDialog(monthFilter)
      if (path) setNotice(`Laporan perbandingan Gombong vs Kebumen tersimpan di: ${path}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengekspor perbandingan.')
    }
  }

  const handleQuickPaste = async () => {
    setError('')
    setNotice('')
    try {
      const res = await getAppAPI().QuickPasteKebumen(pasteText)
      setPasteOpen(false)
      setNotice(
        `Tempel cepat selesai: ${res.importedCount} jadwal Kebumen ditambahkan, ${res.skippedCount} dilewati.${
          res.warnings?.length ? ' Catatan: ' + res.warnings.join('; ') : ''
        }`
      )
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses teks jadwal.')
    }
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    try {
      await getAppAPI().DeleteKebumenSchedule(pendingDelete.id)
      setPendingDelete(null)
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

  const renderCompareBadge = (row: BranchComparisonRow) => {
    if (row.status === 'HARD_BLOCK') return <StatusBadge label="Bentrok / Buffer" tone="danger" />
    if (row.status === 'BUFFER_WARNING') return <StatusBadge label="Jeda Panjang" tone="warning" />
    if (row.status === 'SAFE_TRANSITION') return <StatusBadge label="Transisi Efisien" tone="success" />
    if (row.status === 'GOMBONG_ONLY') return <StatusBadge label="Gombong Saja" tone="brand" />
    return <StatusBadge label="Kebumen Saja" tone="neutral" />
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-ink">Perbandingan &amp; Sinkronisasi Gombong vs Kebumen</h1>
          <p className="mt-1 max-w-[65ch] text-sm text-muted">
            Upload spreadsheet baku bulanan untuk membandingkan jadwal Cabang Gombong dan Cabang Kebumen dengan validasi buffer perjalanan minimal 30 menit.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
          <button type="button" onClick={() => void handleDownloadTemplate()} className="btn-secondary whitespace-nowrap">
            Unduh Template Baku
          </button>
          <button type="button" onClick={() => void handleImportStandardMonthly()} className="btn-primary whitespace-nowrap">
            Upload Jadwal Bulanan
          </button>
          <button type="button" onClick={() => setPasteOpen(true)} className="btn-secondary whitespace-nowrap">
            Tempel Cepat dari WA
          </button>
        </div>
      </div>

      {/* View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2" role="tablist" aria-label="Tampilan Gombong vs Kebumen">
          <button
            type="button"
            role="tab"
            aria-selected={viewTab === 'compare'}
            onClick={() => setViewTab('compare')}
            className={viewTab === 'compare' ? 'btn-soft btn-sm whitespace-nowrap' : 'btn-secondary btn-sm whitespace-nowrap'}
          >
            Perbandingan Bulanan ({comparison?.rows?.length || 0})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewTab === 'manage'}
            onClick={() => setViewTab('manage')}
            className={viewTab === 'manage' ? 'btn-soft btn-sm whitespace-nowrap' : 'btn-secondary btn-sm whitespace-nowrap'}
          >
            Input &amp; Daftar Kebumen ({schedules.length})
          </button>
        </div>

        {viewTab === 'compare' && (
          <button type="button" onClick={() => void handleExportComparison()} className="btn-secondary btn-sm whitespace-nowrap">
            Ekspor Perbandingan (.xlsx)
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-input border border-danger-rule bg-danger-soft px-4 py-2.5 text-sm text-danger-ink">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-input border border-ok-rule bg-ok-soft px-4 py-2.5 text-sm text-ok-ink">
          {notice}
        </div>
      )}

      {viewTab === 'compare' && (
        <div className="space-y-5">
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
                    <p className="mt-1 text-xs text-muted">Aktif pada bulan {comparison.monthYear}</p>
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
                    <p className="mt-1 text-xs text-muted">Aman (30-120m) vs jeda &gt; 120m</p>
                  </div>
                </div>
              </section>

              <section className="surface-panel">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-3.5">
                  <h2 className="text-base font-bold text-ink">
                    Matriks Perbandingan Jadwal Bulan <span className="mono-figure">{comparison.monthYear}</span>
                  </h2>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      ['ALL', 'Semua'],
                      ['CROSS', 'Lintas Cabang'],
                      ['CONFLICT', 'Bentrok / Buffer'],
                      ['LONGGAP', 'Jeda Panjang']
                    ].map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setCompareFilter(id as CompareFilter)}
                        className={
                          compareFilter === id ? 'btn-soft btn-sm whitespace-nowrap' : 'btn-secondary btn-sm whitespace-nowrap'
                        }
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
                      {compRows.map((row, idx) => (
                        <li key={`${row.date}-${row.tutorId}-${idx}`} className="space-y-1.5 px-4 py-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="mono-figure text-sm font-medium text-ink">{row.date}</span>
                            {renderCompareBadge(row)}
                          </div>
                          <p className="text-sm font-medium text-ink">{row.tutorName}</p>
                          <p className="text-xs text-ink-2">
                            Gombong: <span className="mono-figure">{row.gombongTime}</span> ({row.gombongDetail})
                          </p>
                          <p className="text-xs text-ink-2">
                            Kebumen: <span className="mono-figure">{row.kebumenTime}</span> ({row.kebumenDetail})
                          </p>
                          <p className="text-xs text-muted">{row.statusDetail}</p>
                        </li>
                      ))}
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
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-rule">
                          {compRows.map((row, idx) => (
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
                                <div>{renderCompareBadge(row)}</div>
                                <div className="mt-1 text-xs text-muted">{row.statusDetail}</div>
                              </td>
                            </tr>
                          ))}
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
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
          {/* Form input cepat */}
          <form onSubmit={(e) => void handleSaveManual(e)} className="surface-well h-fit space-y-3.5 p-5">
            <h2 className="text-base font-bold text-ink">Input Cepat Jadwal Kebumen</h2>
            <div>
              <label htmlFor={`${baseId}-tutor`} className="mb-1 block text-xs font-medium text-muted">
                Tentor
              </label>
              <select
                id={`${baseId}-tutor`}
                value={tutorId}
                onChange={(e) => setTutorId(Number(e.target.value))}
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
                onChange={(e) => setDate(e.target.value)}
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
            <button type="submit" className="btn-soft w-full">
              Simpan Jadwal Kebumen
            </button>
          </form>

          {/* Table of Kebumen commitments */}
          <div className="lg:col-span-2">
            {loading ? (
              <TableSkeleton rows={4} />
            ) : (
              <section className="surface-panel">
                <div className="border-b border-rule px-5 py-3.5">
                  <h2 className="text-base font-bold text-ink">
                    Daftar Komitmen Tentor di Cabang Kebumen ({schedules.length})
                  </h2>
                </div>
                {schedules.length === 0 ? (
                  <div className="p-8 text-center text-sm text-muted">
                    Belum ada jadwal Cabang Kebumen tercatat untuk bulan {monthFilter}.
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
                            <StatusBadge label={k.source} tone="neutral" />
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
                              <td className="whitespace-nowrap px-4 py-3">
                                <StatusBadge label={k.source} tone="neutral" />
                              </td>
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
        </div>
      )}

      <Modal
        open={pasteOpen}
        onClose={() => setPasteOpen(false)}
        title="Tempel Cepat Jadwal Kebumen dari WhatsApp"
        subtitle="Format setiap baris: YYYY-MM-DD | Nama Tentor | HH:MM-HH:MM | Keterangan"
      >
        <div className="space-y-4">
          <label htmlFor={`${baseId}-paste`} className="visually-hidden">
            Teks jadwal WhatsApp Kebumen
          </label>
          <textarea
            id={`${baseId}-paste`}
            rows={6}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            className="field-textarea mono-figure text-xs"
          />
          <div className="flex justify-end gap-2 border-t border-rule pt-4">
            <button type="button" onClick={() => setPasteOpen(false)} className="btn-secondary">
              Batal
            </button>
            <button type="button" onClick={() => void handleQuickPaste()} className="btn-primary">
              Proses &amp; Impor
            </button>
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
