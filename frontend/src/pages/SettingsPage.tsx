import { useEffect, useId, useState } from 'react'
import { getAppAPI } from '../api/client'
import type { AppSettings, AuditLog } from '../types'
import { ConfirmDialog } from '../components/ConfirmDialog'

export function SettingsPage() {
  const baseId = useId()
  const [cfg, setCfg] = useState<AppSettings | null>(null)
  const [dbPath, setDbPath] = useState('')
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [resetOpen, setResetOpen] = useState(false)
  const [resetting, setResetting] = useState(false)

  const load = async () => {
    setError('')
    try {
      const api = getAppAPI()
      const [settings, path, audit] = await Promise.all([
        api.GetSettings(),
        api.GetDBPath(),
        api.GetAuditLogs()
      ])
      setCfg(settings)
      setDbPath(path)
      setLogs(audit || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat pengaturan.')
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!cfg) return
    setError('')
    setNotice('')
    try {
      await getAppAPI().SaveSettings(cfg)
      setNotice('Pengaturan operasional dan template WhatsApp berhasil disimpan.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.')
    }
  }

  const handleChooseBackupDir = async () => {
    const dir = await getAppAPI().ChooseBackupDirectoryDialog()
    if (dir && cfg) {
      setCfg({ ...cfg, backupDir: dir })
      setNotice(`Folder backup diatur ke: ${dir}`)
    }
  }

  const handleBackup = async () => {
    try {
      const saved = await getAppAPI().BackupDatabaseDialog()
      if (saved) setNotice(`Backup SQLite berhasil disimpan ke: ${saved}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat backup.')
    }
  }

  const handleRestore = async () => {
    try {
      const src = await getAppAPI().RestoreDatabaseDialog()
      if (src) {
        setNotice(`Database berhasil dipulihkan dari: ${src}`)
        await load()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memulihkan database.')
    }
  }

  const handleSeedDemo = async () => {
    await getAppAPI().SeedDemoData()
    setNotice('Data contoh prototype berhasil dimuat ke SQLite lokal.')
    await load()
  }

  const confirmReset = async () => {
    setResetting(true)
    try {
      await getAppAPI().ResetAllData()
      setResetOpen(false)
      setNotice('Seluruh data jadwal dan master berhasil dikosongkan.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengosongkan data.')
    } finally {
      setResetting(false)
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink">Pengaturan, Backup &amp; Riwayat Perubahan</h1>
        <p className="mt-1 max-w-[65ch] text-sm text-muted">
          Sesuaikan durasi travel buffer Kebumen, template pesan WhatsApp, lokasi backup SQLite, dan pantau audit log lokal.
        </p>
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

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {cfg && (
          <form onSubmit={(e) => void handleSave(e)} className="surface-panel space-y-4 p-5">
            <h2 className="text-base font-bold text-ink">Parameter Aturan &amp; Template WhatsApp</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor={`${baseId}-buf`} className="mb-1 block text-xs font-medium text-muted">
                  Travel Buffer Kebumen (min. 30 menit)
                </label>
                <input
                  id={`${baseId}-buf`}
                  type="number"
                  min={30}
                  max={180}
                  value={cfg.travelBufferMinutes}
                  onChange={(e) => setCfg({ ...cfg, travelBufferMinutes: Number(e.target.value) })}
                  className="field mono-figure"
                />
              </div>
              <div>
                <label htmlFor={`${baseId}-wk`} className="mb-1 block text-xs font-medium text-muted">
                  Target Default / Minggu
                </label>
                <input
                  id={`${baseId}-wk`}
                  type="number"
                  min={1}
                  max={7}
                  value={cfg.defaultWeeklyTarget}
                  onChange={(e) => setCfg({ ...cfg, defaultWeeklyTarget: Number(e.target.value) })}
                  className="field mono-figure"
                />
              </div>
              <div>
                <label htmlFor={`${baseId}-min`} className="mb-1 block text-xs font-medium text-muted">
                  Min. Sesi Kontrak / Bln
                </label>
                <input
                  id={`${baseId}-min`}
                  type="number"
                  min={0}
                  value={cfg.defaultContractMinSessions}
                  onChange={(e) => setCfg({ ...cfg, defaultContractMinSessions: Number(e.target.value) })}
                  className="field mono-figure"
                />
              </div>
            </div>

            <div>
              <label htmlFor={`${baseId}-wa-tutor`} className="mb-1 block text-xs font-medium text-muted">
                Template WA Tentor (variabel: {'{nama_tentor}'}, {'{tanggal}'}, {'{daftar_sesi}'})
              </label>
              <textarea
                id={`${baseId}-wa-tutor`}
                rows={4}
                value={cfg.waTutorTemplate}
                onChange={(e) => setCfg({ ...cfg, waTutorTemplate: e.target.value })}
                className="field-textarea text-xs"
              />
            </div>

            <div>
              <label htmlFor={`${baseId}-wa-class`} className="mb-1 block text-xs font-medium text-muted">
                Template WA Kelas (variabel: {'{nama_kelas}'}, {'{tanggal}'}, {'{daftar_sesi}'})
              </label>
              <textarea
                id={`${baseId}-wa-class`}
                rows={4}
                value={cfg.waClassTemplate}
                onChange={(e) => setCfg({ ...cfg, waClassTemplate: e.target.value })}
                className="field-textarea text-xs"
              />
            </div>

            <div>
              <label htmlFor={`${baseId}-wa-ask`} className="mb-1 block text-xs font-medium text-muted">
                Template WA Tanya Request Siswa (variabel: {'{nama_perwakilan}'}, {'{nama_kelas}'})
              </label>
              <textarea
                id={`${baseId}-wa-ask`}
                rows={4}
                value={cfg.waAskRequestTemplate}
                onChange={(e) => setCfg({ ...cfg, waAskRequestTemplate: e.target.value })}
                className="field-textarea text-xs"
              />
            </div>

            <p className="text-xs text-muted">
              Sistem memblokir otomatis jadwal lintas cabang di dalam rentang buffer minimal 30 menit dan memberi peringatan efisiensi bila jeda melebihi 120 menit.
            </p>
            <button type="submit" className="btn-primary">
              Simpan Pengaturan
            </button>
          </form>
        )}

        <div className="space-y-5">
          <section className="surface-well space-y-3.5 p-5">
            <h2 className="text-base font-bold text-ink">Database SQLite Lokal &amp; Backup</h2>
            <p className="break-all text-xs text-muted">
              Lokasi DB aktif: <span className="mono-figure text-ink">{dbPath}</span>
            </p>
            {cfg?.backupDir && (
              <p className="break-all text-xs text-muted">
                Folder Backup Default: <span className="mono-figure text-ink">{cfg.backupDir}</span>
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void handleChooseBackupDir()} className="btn-secondary btn-sm whitespace-nowrap">
                Pilih Folder Backup (OneDrive/Drive)
              </button>
              <button type="button" onClick={() => void handleBackup()} className="btn-soft btn-sm">
                Backup Database Sekarang
              </button>
              <button type="button" onClick={() => void handleRestore()} className="btn-secondary btn-sm">
                Restore dari File Backup
              </button>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-rule pt-3.5">
              <button type="button" onClick={() => void handleSeedDemo()} className="btn-soft btn-sm whitespace-nowrap">
                Muat Ulang Data Contoh (Demo)
              </button>
              <button
                type="button"
                onClick={() => setResetOpen(true)}
                className="btn-danger btn-sm"
              >
                Kosongkan Semua Data
              </button>
            </div>
          </section>

          <section className="surface-panel p-5">
            <h2 className="mb-3 text-base font-bold text-ink">Riwayat Perubahan Lokal (Audit Log)</h2>
            <div className="max-h-72 divide-y divide-rule overflow-y-auto pr-1">
              {logs.length === 0 ? (
                <p className="py-4 text-xs text-muted">Belum ada catatan aktivitas.</p>
              ) : (
                logs.map((l) => (
                  <div key={l.id} className="py-2.5 text-xs first:pt-0 last:pb-0">
                    <div className="flex justify-between gap-2 text-muted">
                      <span className="font-semibold text-ink">
                        {l.entityType} - {l.action}
                      </span>
                      <span className="mono-figure shrink-0">{l.createdAt}</span>
                    </div>
                    <p className="mt-0.5 text-ink-2">{l.detail}</p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={resetOpen}
        title="Kosongkan Seluruh Data?"
        description="Seluruh jadwal bulanan, jadwal harian, data kelas, tentor, mapel, jadwal Kebumen, request siswa, dan event pusat di database SQLite lokal akan dihapus permanen. Pastikan Anda sudah membuat backup jika diperlukan."
        confirmLabel="Ya, Kosongkan Semua"
        busy={resetting}
        onCancel={() => setResetOpen(false)}
        onConfirm={confirmReset}
      />
    </div>
  )
}
