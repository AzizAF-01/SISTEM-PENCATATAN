import { useEffect, useId, useState } from 'react'
import { getAppAPI } from '../api/client'
import type { AppSettings, AppUpdateInfo, AppUpdateProgress, AuditLog } from '../types'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { SplitPanelSkeleton } from '../components/Skeleton'

interface SettingsPageProps {
  updateInfo?: AppUpdateInfo | null
  onUpdateInfoChange?: (info: AppUpdateInfo | null) => void
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return ''
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatPublishedDate(iso: string): string {
  if (!iso) return ''
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return iso.slice(0, 10)
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  })
}

export function SettingsPage({ updateInfo: propUpdateInfo, onUpdateInfoChange }: SettingsPageProps = {}) {
  const baseId = useId()
  const [cfg, setCfg] = useState<AppSettings | null>(null)
  const [dbPath, setDbPath] = useState('')
  const [appVersion, setAppVersion] = useState('')
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [seedOpen, setSeedOpen] = useState(false)
  const [seeding, setSeeding] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [resetting, setResetting] = useState(false)

  const [localUpdateInfo, setLocalUpdateInfo] = useState<AppUpdateInfo | null>(propUpdateInfo ?? null)
  const [checkingUpdate, setCheckingUpdate] = useState(false)
  const [updateChecked, setUpdateChecked] = useState(false)
  const [updateError, setUpdateError] = useState('')
  const [updateOpen, setUpdateOpen] = useState(false)
  const [updating, setUpdating] = useState(false)
  const [updateProgress, setUpdateProgress] = useState<AppUpdateProgress | null>(null)

  const activeUpdateInfo = propUpdateInfo !== undefined ? propUpdateInfo : localUpdateInfo

  const setResolvedUpdateInfo = (info: AppUpdateInfo | null) => {
    setLocalUpdateInfo(info)
    onUpdateInfoChange?.(info)
  }

  const load = async (silent = false) => {
    if (!silent) setLoading(true)
    setError('')
    try {
      const api = getAppAPI()
      const [settings, path, audit, version] = await Promise.all([
        api.GetSettings(),
        api.GetDBPath(),
        api.GetAuditLogs(),
        api.GetAppVersion().catch(() => '')
      ])
      setCfg(settings)
      setDbPath(path)
      setLogs(audit || [])
      if (version) setAppVersion(version)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat pengaturan.')
    } finally {
      if (!silent) setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  useEffect(() => {
    const subscribe = window.runtime?.EventsOn
    if (!subscribe) return
    const off = subscribe('update:progress', (payload) => {
      if (payload && typeof payload === 'object') {
        const p = payload as Partial<AppUpdateProgress>
        if (typeof p.message === 'string' && typeof p.percent === 'number') {
          setUpdateProgress({
            stage: typeof p.stage === 'string' ? p.stage : 'download',
            message: p.message,
            percent: p.percent
          })
        }
      }
    })
    return () => {
      if (typeof off === 'function') off()
    }
  }, [])

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true)
    setUpdateError('')
    setNotice('')
    try {
      const info = await getAppAPI().CheckForUpdates()
      setResolvedUpdateInfo(info)
      setUpdateChecked(true)
      if (info.currentVersion) setAppVersion(info.currentVersion)
    } catch (err) {
      setUpdateError(err instanceof Error ? err.message : 'Gagal memeriksa pembaruan aplikasi.')
    } finally {
      setCheckingUpdate(false)
    }
  }

  const confirmApplyUpdate = async () => {
    setUpdating(true)
    setUpdateError('')
    setNotice('')
    setUpdateOpen(false)
    setUpdateProgress({
      stage: 'backup',
      message: 'Menyiapkan backup database otomatis sebelum update…',
      percent: 5
    })
    try {
      const res = await getAppAPI().ApplyAppUpdate()
      setUpdateProgress({
        stage: 'apply',
        message: res.message,
        percent: 100
      })
      const backupNote = res.backupPaths?.length
        ? ` Backup disimpan di: ${res.backupPaths.join(' | ')}`
        : ''
      setNotice(`${res.message}${backupNote}`)
      await load(true)
    } catch (err) {
      setUpdateProgress(null)
      setUpdateError(err instanceof Error ? err.message : 'Gagal menjalankan pembaruan aplikasi.')
    } finally {
      setUpdating(false)
    }
  }

  const handleOpenReleaseURL = async (url: string) => {
    if (!url) return
    try {
      await getAppAPI().OpenExternalURL(url)
    } catch (err) {
      setUpdateError(err instanceof Error ? err.message : 'Gagal membuka tautan rilis GitHub.')
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!cfg) return
    setError('')
    setNotice('')
    setSaving(true)
    try {
      await getAppAPI().SaveSettings(cfg)
      setNotice('Pengaturan operasional dan template WhatsApp berhasil disimpan.')
      await load(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.')
    } finally {
      setSaving(false)
    }
  }

  const handleChooseBackupDir = async () => {
    setError('')
    setNotice('')
    try {
      const dir = await getAppAPI().ChooseBackupDirectoryDialog()
      if (dir && cfg) {
        setCfg({ ...cfg, backupDir: dir })
        setNotice(`Folder backup otomatis disimpan ke: ${dir}`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memilih folder backup.')
    }
  }

  const handleBackup = async () => {
    setError('')
    setNotice('')
    try {
      const saved = await getAppAPI().BackupDatabaseDialog()
      if (saved) setNotice(`Backup SQLite berhasil disimpan ke: ${saved}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat backup.')
    }
  }

  const handleRestore = async () => {
    setError('')
    setNotice('')
    try {
      const src = await getAppAPI().RestoreDatabaseDialog()
      if (src) {
        setNotice(`Database berhasil dipulihkan dari: ${src}`)
        await load(true)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memulihkan database.')
    }
  }

  const confirmSeedDemo = async () => {
    setSeeding(true)
    setError('')
    setNotice('')
    try {
      await getAppAPI().SeedDemoData()
      setSeedOpen(false)
      setNotice('Data contoh prototype berhasil dimuat ke SQLite lokal.')
      await load(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data contoh prototype.')
      setSeedOpen(false)
    } finally {
      setSeeding(false)
    }
  }

  const confirmReset = async () => {
    setResetting(true)
    setError('')
    setNotice('')
    try {
      await getAppAPI().ResetAllData()
      setResetOpen(false)
      setNotice('Seluruh data jadwal dan master berhasil dikosongkan.')
      await load(true)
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

      {loading ? (
        <SplitPanelSkeleton />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {cfg ? (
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
              <button type="submit" disabled={saving} className="btn-primary whitespace-nowrap">
                {saving ? 'Menyimpan Pengaturan…' : 'Simpan Pengaturan'}
              </button>
            </form>
          ) : (
            <section className="surface-panel p-5 text-sm text-muted">
              Pengaturan operasional tidak tersedia. Coba muat ulang halaman ini.
            </section>
          )}

          <div className="space-y-5">
            <section className="surface-well space-y-3.5 p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-ink">Pembaruan Aplikasi (Auto-Update)</h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Versi terinstal:{' '}
                    <span className="mono-figure font-medium text-ink">
                      {activeUpdateInfo?.currentVersion || appVersion || '-'}
                    </span>
                    {activeUpdateInfo?.installMode && (
                      <span className="ml-2 inline-flex items-center rounded-input bg-paper px-1.5 py-0.5 text-[11px] font-medium text-ink-2">
                        {activeUpdateInfo.installMode === 'portable' ? 'Portable' : 'Installer'}
                      </span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={checkingUpdate || updating}
                  onClick={() => void handleCheckUpdate()}
                  className="btn-secondary btn-sm whitespace-nowrap"
                >
                  {checkingUpdate ? 'Memeriksa…' : 'Cek Pembaruan'}
                </button>
              </div>

              {updateError && (
                <div className="rounded-input border border-danger-rule bg-danger-soft px-3 py-2 text-xs text-danger-ink">
                  {updateError}
                </div>
              )}

              {activeUpdateInfo?.updateAvailable ? (
                <div className="space-y-3 rounded-input border border-ok-rule bg-ok-soft p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-ok-ink">
                      Versi baru tersedia:{' '}
                      <span className="mono-figure">
                        {activeUpdateInfo.currentVersion || appVersion} → {activeUpdateInfo.latestVersion}
                      </span>
                    </p>
                    <p className="mono-figure text-xs text-ok-ink">
                      {[
                        formatFileSize(activeUpdateInfo.assetSize),
                        formatPublishedDate(activeUpdateInfo.publishedAt)
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>

                  {activeUpdateInfo.releaseNotes && (
                    <div className="max-h-28 overflow-y-auto rounded-input border border-ok-rule bg-surface px-3 py-2 text-xs text-ink-2 whitespace-pre-wrap">
                      {activeUpdateInfo.releaseNotes}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={updating}
                      onClick={() => setUpdateOpen(true)}
                      className="btn-primary btn-sm whitespace-nowrap"
                    >
                      {updating ? 'Memproses Update…' : 'Backup & Update Sekarang'}
                    </button>
                    {activeUpdateInfo.releaseUrl && (
                      <button
                        type="button"
                        onClick={() => void handleOpenReleaseURL(activeUpdateInfo.releaseUrl)}
                        className="btn-secondary btn-sm whitespace-nowrap"
                      >
                        Lihat di GitHub
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                updateChecked &&
                !updateError && (
                  <p className="text-xs font-medium text-ok-ink">
                    Aplikasi sudah menggunakan versi terbaru.
                  </p>
                )
              )}

              {updateProgress && (
                <div className="space-y-1.5 rounded-input border border-rule bg-surface p-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-ink">{updateProgress.message}</span>
                    <span className="mono-figure shrink-0 text-muted">{updateProgress.percent}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-paper-2">
                    <div
                      className="h-full rounded-full bg-accent transition-[width] duration-200 ease-out"
                      style={{ width: `${Math.max(0, Math.min(100, updateProgress.percent))}%` }}
                    />
                  </div>
                </div>
              )}

              <p className="text-xs text-muted">
                Setiap pembaruan otomatis membuat backup database SQLite terlebih dahulu, memverifikasi checksum SHA-256, lalu mengganti aplikasi lama.
              </p>
            </section>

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
                <button
                  type="button"
                  onClick={() => void handleChooseBackupDir()}
                  className="btn-secondary btn-sm whitespace-nowrap"
                >
                  Pilih Folder Backup (OneDrive/Drive)
                </button>
                <button type="button" onClick={() => void handleBackup()} className="btn-soft btn-sm whitespace-nowrap">
                  Backup Database Sekarang
                </button>
                <button
                  type="button"
                  onClick={() => void handleRestore()}
                  className="btn-secondary btn-sm whitespace-nowrap"
                >
                  Restore dari File Backup
                </button>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-rule pt-3.5">
                <button
                  type="button"
                  onClick={() => setSeedOpen(true)}
                  className="btn-soft btn-sm whitespace-nowrap"
                >
                  Muat Ulang Data Contoh (Demo)
                </button>
                <button
                  type="button"
                  onClick={() => setResetOpen(true)}
                  className="btn-danger btn-sm whitespace-nowrap"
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
      )}

      <ConfirmDialog
        open={seedOpen}
        tone="primary"
        title="Muat Ulang Data Contoh (Demo)?"
        description="Tindakan ini akan menimpa data lokal saat ini dengan dataset simulasi (Desember 2026) untuk pengujian fitur. Pastikan Anda sudah membuat backup jika menyimpan data asli."
        confirmLabel="Ya, Muat Data Demo"
        busy={seeding}
        onCancel={() => setSeedOpen(false)}
        onConfirm={confirmSeedDemo}
      />

      <ConfirmDialog
        open={resetOpen}
        title="Kosongkan Seluruh Data?"
        description="Seluruh jadwal bulanan, jadwal harian, data kelas, tentor, mapel, jadwal Kebumen, request siswa, dan event pusat di database SQLite lokal akan dihapus permanen. Pastikan Anda sudah membuat backup jika diperlukan."
        confirmLabel="Ya, Kosongkan Semua"
        busy={resetting}
        onCancel={() => setResetOpen(false)}
        onConfirm={confirmReset}
      />

      <ConfirmDialog
        open={updateOpen}
        tone="primary"
        title={`Update ke ${activeUpdateInfo?.latestVersion ?? 'Versi Terbaru'}?`}
        description={
          activeUpdateInfo?.installMode === 'installer'
            ? 'Database SQLite akan dibackup otomatis terlebih dahulu. Setelah itu aplikasi akan menutup dan menjalankan installer versi terbaru untuk mengganti aplikasi lama.'
            : 'Database SQLite akan dibackup otomatis terlebih dahulu. Setelah unduhan terverifikasi SHA-256, aplikasi lama akan ditutup, file .exe lama dihapus/diganti versi baru, lalu aplikasi akan terbuka kembali secara otomatis.'
        }
        confirmLabel="Ya, Backup & Update"
        busy={updating}
        onCancel={() => setUpdateOpen(false)}
        onConfirm={confirmApplyUpdate}
      />
    </div>
  )
}
