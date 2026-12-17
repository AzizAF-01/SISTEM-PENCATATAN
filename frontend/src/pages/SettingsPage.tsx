import { useEffect, useState } from 'react'
import { getAppAPI } from '../api/client'
import type { AppSettings, AuditLog } from '../types'

export function SettingsPage() {
  const [cfg, setCfg] = useState<AppSettings | null>(null)
  const [dbPath, setDbPath] = useState('')
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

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

  const handleReset = async () => {
    await getAppAPI().ResetAllData()
    setNotice('Seluruh data jadwal dan master berhasil dikosongkan.')
    await load()
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-ink">Pengaturan, Backup & Riwayat Perubahan</h1>
        <p className="mt-0.5 text-sm text-muted">
          Sesuaikan durasi travel buffer Kebumen, template pesan WhatsApp, lokasi backup SQLite, dan pantau audit log lokal.
        </p>
      </div>

      {error && <div className="rounded border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{error}</div>}
      {notice && <div className="rounded border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{notice}</div>}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {cfg && (
          <form onSubmit={(e) => void handleSave(e)} className="rounded-lg border border-line bg-white p-4 space-y-3">
            <h2 className="text-sm font-semibold text-ink">Parameter Aturan & Template WhatsApp</h2>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Travel Buffer Kebumen (menit)</label>
                <input
                  type="number"
                  min={0}
                  max={180}
                  value={cfg.travelBufferMinutes}
                  onChange={(e) => setCfg({ ...cfg, travelBufferMinutes: Number(e.target.value) })}
                  className="w-full rounded border border-line px-3 py-1.5 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Target Default / Minggu</label>
                <input
                  type="number"
                  min={1}
                  max={7}
                  value={cfg.defaultWeeklyTarget}
                  onChange={(e) => setCfg({ ...cfg, defaultWeeklyTarget: Number(e.target.value) })}
                  className="w-full rounded border border-line px-3 py-1.5 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Min. Sesi Kontrak / Bln</label>
                <input
                  type="number"
                  min={0}
                  value={cfg.defaultContractMinSessions}
                  onChange={(e) => setCfg({ ...cfg, defaultContractMinSessions: Number(e.target.value) })}
                  className="w-full rounded border border-line px-3 py-1.5 text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-muted mb-1">
                Template WA Tentor (variabel: {'{nama_tentor}'}, {'{tanggal}'}, {'{daftar_sesi}'})
              </label>
              <textarea
                rows={4}
                value={cfg.waTutorTemplate}
                onChange={(e) => setCfg({ ...cfg, waTutorTemplate: e.target.value })}
                className="w-full rounded border border-line p-2.5 text-xs font-sans"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted mb-1">
                Template WA Kelas (variabel: {'{nama_kelas}'}, {'{tanggal}'}, {'{daftar_sesi}'})
              </label>
              <textarea
                rows={4}
                value={cfg.waClassTemplate}
                onChange={(e) => setCfg({ ...cfg, waClassTemplate: e.target.value })}
                className="w-full rounded border border-line p-2.5 text-xs font-sans"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted mb-1">
                Template WA Tanya Request Siswa (variabel: {'{nama_perwakilan}'}, {'{nama_kelas}'})
              </label>
              <textarea
                rows={4}
                value={cfg.waAskRequestTemplate}
                onChange={(e) => setCfg({ ...cfg, waAskRequestTemplate: e.target.value })}
                className="w-full rounded border border-line p-2.5 text-xs font-sans"
              />
            </div>

            <button type="submit" className="rounded bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover">
              Simpan Pengaturan
            </button>
          </form>
        )}

        <div className="space-y-5">
          <div className="rounded-lg border border-line bg-white p-4 space-y-3">
            <h2 className="text-sm font-semibold text-ink">Database SQLite Lokal & Backup</h2>
            <p className="text-xs text-muted break-all">Lokasi DB aktif: <span className="font-mono text-ink">{dbPath}</span></p>
            {cfg?.backupDir && (
              <p className="text-xs text-muted break-all">Folder Backup Default: <span className="font-mono text-ink">{cfg.backupDir}</span></p>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void handleChooseBackupDir()} className="rounded border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper">
                Pilih Folder Backup (OneDrive/Drive)
              </button>
              <button type="button" onClick={() => void handleBackup()} className="rounded bg-brand px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-hover">
                Backup Database Sekarang
              </button>
              <button type="button" onClick={() => void handleRestore()} className="rounded border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper">
                Restore dari File Backup
              </button>
            </div>
            <div className="border-t border-line pt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => void handleSeedDemo()} className="rounded border border-brand bg-brand-soft px-3 py-1.5 text-xs font-medium text-brand hover:bg-teal-100">
                Muat Ulang Data Contoh (Demo)
              </button>
              <button type="button" onClick={() => void handleReset()} className="rounded border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-100">
                Kosongkan Semua Data
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-line bg-white p-4">
            <h2 className="text-sm font-semibold text-ink mb-2">Riwayat Perubahan Lokal (Audit Log)</h2>
            <div className="max-h-72 overflow-y-auto divide-y divide-line">
              {logs.length === 0 ? (
                <p className="text-xs text-muted py-4">Belum ada catatan aktivitas.</p>
              ) : (
                logs.map((l) => (
                  <div key={l.id} className="py-2 text-xs">
                    <div className="flex justify-between text-muted tabular-nums">
                      <span className="font-semibold text-ink">{l.entityType} - {l.action}</span>
                      <span>{l.createdAt}</span>
                    </div>
                    <p className="text-ink mt-0.5">{l.detail}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
