import { useEffect, useState } from 'react'
import { getAppAPI } from '../api/client'
import type { KebumenSchedule, Tutor } from '../types'
import { StatusBadge } from '../components/StatusBadge'
import { Modal } from '../components/Modal'

export function KebumenSyncPage() {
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

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const api = getAppAPI()
      const [list, tut] = await Promise.all([
        api.GetKebumenSchedules(monthFilter),
        api.GetTutors()
      ])
      setSchedules(list || [])
      setTutors(tut || [])
      if (tutorId === 0 && tut && tut.length > 0) {
        setTutorId(tut[0].id)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat jadwal Cabang Kebumen.')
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
    try {
      const path = await getAppAPI().DownloadKebumenTemplateDialog()
      if (path) setNotice(`Template Excel tersimpan di: ${path}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunduh template.')
    }
  }

  const handleImportFile = async () => {
    setError('')
    setNotice('')
    try {
      const res = await getAppAPI().ImportKebumenFileDialog()
      if (res.importedCount > 0 || res.skippedCount > 0) {
        setNotice(
          `Impor selesai: ${res.importedCount} baris masuk, ${res.skippedCount} dilewati.${
            res.warnings?.length ? ' Catatan: ' + res.warnings.join('; ') : ''
          }`
        )
        await load()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengimpor file Kebumen.')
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

  const handleDelete = async (id: number) => {
    await getAppAPI().DeleteKebumenSchedule(id)
    await load()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink">Jadwal Cabang Kebumen (Induk)</h1>
          <p className="mt-0.5 text-sm text-muted">
            Catat atau impor jadwal tentor di Cabang Kebumen agar sistem memblokir tabrakan dan memperingatkan jeda perjalanan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="rounded border border-line bg-white px-3 py-1.5 text-sm tabular-nums"
          />
          <button
            type="button"
            onClick={() => void handleDownloadTemplate()}
            className="rounded border border-line bg-white px-3 py-1.5 text-sm font-medium text-ink hover:bg-paper"
          >
            Unduh Template Excel
          </button>
          <button
            type="button"
            onClick={() => void handleImportFile()}
            className="rounded border border-brand bg-brand-soft px-3 py-1.5 text-sm font-medium text-brand hover:bg-teal-100"
          >
            Impor Excel / CSV
          </button>
          <button
            type="button"
            onClick={() => setPasteOpen(true)}
            className="rounded bg-brand px-3.5 py-1.5 text-sm font-medium text-white hover:bg-brand-hover"
          >
            Tempel Cepat dari WA
          </button>
        </div>
      </div>

      {error && <div className="rounded border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{error}</div>}
      {notice && <div className="rounded border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{notice}</div>}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Form input cepat */}
        <form onSubmit={(e) => void handleSaveManual(e)} className="rounded-lg border border-line bg-white p-4 space-y-3 h-fit">
          <h2 className="text-sm font-semibold text-ink">Input Cepat Jadwal Kebumen</h2>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Tentor</label>
            <select
              value={tutorId}
              onChange={(e) => setTutorId(Number(e.target.value))}
              className="w-full rounded border border-line bg-white px-3 py-2 text-sm"
            >
              <option value={0}>Pilih tentor...</option>
              {tutors.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.employmentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Tanggal</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded border border-line bg-white px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Jam Mulai</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded border border-line bg-white px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Jam Selesai</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded border border-line bg-white px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Keterangan (Opsional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Kelas UTBK Kebumen Ruang 2"
              className="w-full rounded border border-line bg-white px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover"
          >
            Simpan Jadwal Kebumen
          </button>
        </form>

        {/* Table of Kebumen commitments */}
        <div className="lg:col-span-2 rounded-lg border border-line bg-white">
          <div className="border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold text-ink">
              Daftar Komitmen Tentor di Cabang Kebumen ({schedules.length})
            </h2>
          </div>
          {loading ? (
            <div className="p-6 text-sm text-muted">Memuat data jadwal Kebumen...</div>
          ) : schedules.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted">
              Belum ada jadwal Cabang Kebumen tercatat untuk bulan {monthFilter}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-paper text-xs text-muted">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Tanggal</th>
                    <th className="px-4 py-2.5 font-medium">Jam</th>
                    <th className="px-4 py-2.5 font-medium">Tentor</th>
                    <th className="px-4 py-2.5 font-medium">Sumber</th>
                    <th className="px-4 py-2.5 font-medium">Keterangan</th>
                    <th className="px-4 py-2.5 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {schedules.map((k) => (
                    <tr key={k.id} className="hover:bg-paper/60">
                      <td className="px-4 py-2.5 tabular-nums font-medium">{k.date}</td>
                      <td className="px-4 py-2.5 tabular-nums">{k.startTime} - {k.endTime}</td>
                      <td className="px-4 py-2.5">{k.tutorName}</td>
                      <td className="px-4 py-2.5">
                        <StatusBadge label={k.source} tone="neutral" />
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted">{k.notes || '-'}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleDelete(k.id)}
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
      </div>

      <Modal
        open={pasteOpen}
        onClose={() => setPasteOpen(false)}
        title="Tempel Cepat Jadwal Kebumen dari WhatsApp"
        subtitle="Format setiap baris: YYYY-MM-DD | Nama Tentor | HH:MM-HH:MM | Keterangan"
      >
        <div className="space-y-4">
          <textarea
            rows={6}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            className="w-full rounded border border-line bg-white p-3 text-sm font-mono"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPasteOpen(false)}
              className="rounded border border-line px-3 py-1.5 text-sm"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => void handleQuickPaste()}
              className="rounded bg-brand px-4 py-1.5 text-sm font-medium text-white hover:bg-brand-hover"
            >
              Proses & Impor
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
