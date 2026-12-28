import { useEffect, useId, useState } from 'react'
import { getAppAPI } from '../api/client'
import { THEME_OPTIONS, applyTheme, normalizeThemeId, readStoredTheme, type ThemeId } from '../themes'
import type { AppSettings, AppUpdateInfo, AppUpdateProgress, AuditLog } from '../types'
import { SegmentedTabs } from '../components/SegmentedTabs'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { SplitPanelSkeleton } from '../components/Skeleton'

interface SettingsPageProps {
  updateInfo?: AppUpdateInfo | null
  onUpdateInfoChange?: (info: AppUpdateInfo | null) => void
}

const DEFAULT_WA_TUTOR =
  'Yth. {nama_tentor},\nBerikut jadwal mengajar Anda untuk {tanggal}:\n\n{daftar_sesi}\n\nMohon konfirmasi apabila ada kendala. Terima kasih.'
const DEFAULT_WA_CLASS =
  'Halo teman-teman kelas {nama_kelas},\nBerikut jadwal belajar untuk {tanggal}:\n\n{daftar_sesi}\n\nJika ada request mapel atau usulan ganti jam untuk pertemuan berikutnya, silakan kabari admin.'
const DEFAULT_WA_ASK =
  'Halo {nama_perwakilan} (Kelas {nama_kelas}),\nUntuk jadwal belajar minggu depan, apakah teman-teman ada request pendalaman mapel tertentu atau usulan ganti jam?\nSilakan balas pesan ini dengan format:\n- Jenis: Request Mapel / Ganti Jam\n- Mapel / Jam yang diinginkan:\n- Alasan singkat:'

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
  const [settingsTab, setSettingsTab] = useState<'rules' | 'appearance' | 'backup' | 'audit'>('rules')
  const [activeTheme, setActiveTheme] = useState<ThemeId>(() => readStoredTheme())
  const [cfg, setCfg] = useState<AppSettings | null>(null)
  const [savingTheme, setSavingTheme] = useState(false)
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
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false)
  const [restoring, setRestoring] = useState(false)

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
      const resolvedTheme = normalizeThemeId(settings.theme)
      setActiveTheme(resolvedTheme)
      applyTheme(resolvedTheme)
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
    if (!cfg.waTutorTemplate.includes('{daftar_sesi}') || !cfg.waClassTemplate.includes('{daftar_sesi}')) {
      setError('Template WA Tentor dan Template WA Kelas harus menyertakan variabel {daftar_sesi}.')
      return
    }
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

  const handleSelectTheme = async (nextTheme: ThemeId) => {
    setError('')
    setNotice('')
    setActiveTheme(nextTheme)
    applyTheme(nextTheme)
    const chosen = THEME_OPTIONS.find((t) => t.id === nextTheme)
    if (!cfg) {
      setNotice(`Tema ${chosen?.name ?? nextTheme} diterapkan.`)
      return
    }
    const nextCfg: AppSettings = { ...cfg, theme: nextTheme }
    setCfg(nextCfg)
    setSavingTheme(true)
    try {
      await getAppAPI().SaveSettings(nextCfg)
      setNotice(
        `Tema ${chosen?.name ?? nextTheme} aktif (${chosen?.fontsLabel ?? ''}) dan disimpan ke database lokal.`
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pilihan tema.')
    } finally {
      setSavingTheme(false)
    }
  }

  const handleResetTemplates = () => {
    if (!cfg) return
    setCfg({
      ...cfg,
      waTutorTemplate: DEFAULT_WA_TUTOR,
      waClassTemplate: DEFAULT_WA_CLASS,
      waAskRequestTemplate: DEFAULT_WA_ASK
    })
    setNotice('Template WhatsApp dikembalikan ke bawaan. Klik “Simpan Pengaturan” untuk menerapkan.')
  }

  const handleChooseBackupDir = async () => {
    setError('')
    setNotice('')
    try {
      const dir = await getAppAPI().ChooseBackupDirectoryDialog()
      if (dir && cfg) {
        const nextCfg = { ...cfg, backupDir: dir }
        setCfg(nextCfg)
        await getAppAPI().SaveSettings(nextCfg)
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

  const confirmRestore = async () => {
    setRestoring(true)
    setError('')
    setNotice('')
    try {
      const src = await getAppAPI().RestoreDatabaseDialog()
      setRestoreConfirmOpen(false)
      if (src) {
        setNotice(`Database berhasil dipulihkan dari: ${src}`)
        await load(true)
      }
    } catch (err) {
      setRestoreConfirmOpen(false)
      setError(err instanceof Error ? err.message : 'Gagal memulihkan database.')
    } finally {
      setRestoring(false)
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-ink">Pengaturan</h1>
      </div>

      <SegmentedTabs
        idPrefix={`${baseId}-settings`}
        ariaLabel="Kategori pengaturan"
        activeId={settingsTab}
        onChange={setSettingsTab}
        tabs={[
          { id: 'rules', label: 'Aturan & Template WA' },
          { id: 'appearance', label: 'Tampilan' },
          {
            id: 'backup',
            label: 'Backup & Pembaruan',
            alertDot: Boolean(activeUpdateInfo?.updateAvailable),
            alertLabel: 'Pembaruan tersedia'
          },
          { id: 'audit', label: `Riwayat Audit (${logs.length})` }
        ]}
      />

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
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-input border border-ok-rule bg-ok-soft px-4 py-2.5 text-sm text-ok-ink"
        >
          {notice}
        </div>
      )}

      {loading ? (
        <SplitPanelSkeleton />
      ) : (
        <div
          id={`${baseId}-settings-panel-${settingsTab}`}
          role="tabpanel"
          aria-labelledby={`${baseId}-settings-tab-${settingsTab}`}
        >
          {settingsTab === 'rules' &&
            (cfg ? (
              <form onSubmit={(e) => void handleSave(e)} className="surface-panel max-w-3xl space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-ink">Parameter Aturan &amp; Template WhatsApp</h2>
                  <button
                    type="button"
                    onClick={handleResetTemplates}
                    className="btn-ghost btn-sm whitespace-nowrap"
                  >
                    Reset Template Default
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor={`${baseId}-buf`} className="mb-1 block text-xs font-medium text-muted">
                      Travel Buffer Kebumen (min. 30 mnt)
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
                    Template WA Tentor ({'{nama_tentor}'}, {'{tanggal}'}, {'{daftar_sesi}'})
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
                    Template WA Kelas ({'{nama_kelas}'}, {'{tanggal}'}, {'{daftar_sesi}'})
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
                    Template WA Tanya Request ({'{nama_perwakilan}'}, {'{nama_kelas}'})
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
                  {saving ? 'Menyimpan…' : 'Simpan Pengaturan'}
                </button>
              </form>
            ) : (
              <section className="surface-panel p-5 text-sm text-muted">
                Pengaturan operasional tidak tersedia. Coba muat ulang halaman ini.
              </section>
            ))}

          {settingsTab === 'appearance' && (
            <section className="surface-panel space-y-5 p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-ink">Tema &amp; Tipografi</h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Pilih salah satu tema Hallmark kurasi. Warna permukaan, tombol, dan paket font lokal akan langsung berganti secara offline.
                  </p>
                </div>
                {savingTheme && (
                  <span role="status" aria-live="polite" className="text-xs text-muted">
                    Menyimpan…
                  </span>
                )}
              </div>

              <div
                role="radiogroup"
                aria-label="Pilih tema tampilan aplikasi"
                className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
              >
                {THEME_OPTIONS.map((option) => {
                  const selected = activeTheme === option.id
                  const p = option.preview
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => void handleSelectTheme(option.id)}
                      className={`group flex flex-col gap-3 rounded-card border p-3.5 text-left transition-colors duration-[var(--dur-micro)] ease-[var(--ease-out)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-[1px] ${
                        selected
                          ? 'border-accent bg-accent-soft/45'
                          : 'border-rule bg-surface hover:border-rule-strong hover:bg-paper-2'
                      }`}
                    >
                      <div
                        className="w-full overflow-hidden rounded-input border p-2.5"
                        style={{
                          backgroundColor: p.paper,
                          borderColor: p.rule
                        }}
                        aria-hidden="true"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="truncate text-xs font-semibold"
                            style={{ color: p.ink, fontFamily: option.displayFont }}
                          >
                            Jadwal 08:30
                          </span>
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px] font-medium"
                            style={{
                              backgroundColor: p.accent,
                              color: p.accentInk,
                              fontFamily: option.bodyFont
                            }}
                          >
                            Simpan
                          </span>
                        </div>
                        <div
                          className="mt-2 flex items-center justify-between rounded border px-2 py-1.5"
                          style={{
                            backgroundColor: p.surface,
                            borderColor: p.rule
                          }}
                        >
                          <span
                            className="text-[11px]"
                            style={{ color: p.muted, fontFamily: option.monoFont }}
                          >
                            UTBK-1 · PK
                          </span>
                          <span className="flex items-center gap-1">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: p.ok }}
                            />
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: p.warn }}
                            />
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: p.danger }}
                            />
                          </span>
                        </div>
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="truncate text-sm font-semibold text-ink"
                            style={{ fontFamily: option.displayFont }}
                          >
                            {option.name}
                          </span>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <span className="rounded-pill border border-rule bg-paper-2 px-2 py-0.5 text-[11px] text-muted">
                              {option.mode}
                            </span>
                            {selected && (
                              <span className="rounded-pill bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-ink">
                                Aktif
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="text-xs leading-relaxed text-ink-2">{option.summary}</p>
                        <p
                          className="truncate text-[11px] text-muted"
                          style={{ fontFamily: option.monoFont }}
                        >
                          {option.fontsLabel}
                        </p>
                      </div>
                    </button>
                  )
                })}
              </div>

              <p className="border-t border-rule pt-3 text-xs text-muted">
                Seluruh font sudah dibundel lokal agar tetap berjalan 100% offline. Mode cetak jadwal tetap menggunakan latar putih terang agar hemat tinta.
              </p>
            </section>
          )}

          {settingsTab === 'backup' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <section className="surface-panel space-y-3.5 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-ink">Pembaruan Aplikasi</h2>
                    <p className="mt-0.5 text-xs text-muted">
                      Versi terinstal:{' '}
                      <span className="mono-figure font-medium text-ink">
                        {activeUpdateInfo?.currentVersion || appVersion || '-'}
                      </span>
                      {activeUpdateInfo?.installMode && (
                        <span className="ml-2 text-[11px] text-muted">
                          ({activeUpdateInfo.installMode === 'portable' ? 'Portable' : 'Installer'})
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
                  <div role="alert" className="rounded-input border border-danger-rule bg-danger-soft px-3 py-2 text-xs text-danger-ink">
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
                      <div className="max-h-28 overflow-y-auto whitespace-pre-wrap rounded-input border border-ok-rule bg-surface px-3 py-2 text-xs text-ink-2">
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
                    <p role="status" aria-live="polite" className="text-xs font-medium text-ok-ink">
                      Aplikasi sudah menggunakan versi terbaru.
                    </p>
                  )
                )}

                {updateProgress && (
                  <div className="space-y-1.5 rounded-input border border-rule bg-paper p-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-ink">{updateProgress.message}</span>
                      <span className="mono-figure shrink-0 text-muted">{updateProgress.percent}%</span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={updateProgress.message}
                      aria-valuenow={Math.max(0, Math.min(100, updateProgress.percent))}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="h-2 w-full overflow-hidden rounded-full bg-paper-3"
                    >
                      <div
                        className="h-full rounded-full bg-accent transition-[width] duration-200 ease-out"
                        style={{ width: `${Math.max(0, Math.min(100, updateProgress.percent))}%` }}
                      />
                    </div>
                  </div>
                )}

                <p className="text-xs text-muted">
                  Setiap pembaruan otomatis membuat backup database SQLite dan memverifikasi checksum SHA-256 sebelum mengganti file aplikasi.
                </p>
              </section>

              <section className="surface-panel space-y-4 p-5">
                <div className="space-y-2.5">
                  <h2 className="text-base font-bold text-ink">Database SQLite &amp; Backup</h2>
                  <p className="break-all text-xs text-muted">
                    Lokasi DB aktif: <span className="mono-figure text-ink">{dbPath}</span>
                  </p>
                  {cfg?.backupDir && (
                    <p className="break-all text-xs text-muted">
                      Folder Backup Default: <span className="mono-figure text-ink">{cfg.backupDir}</span>
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleChooseBackupDir()}
                      className="btn-secondary btn-sm whitespace-nowrap"
                    >
                      Pilih Folder Backup
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleBackup()}
                      className="btn-soft btn-sm whitespace-nowrap"
                    >
                      Backup Sekarang
                    </button>
                    <button
                      type="button"
                      onClick={() => setRestoreConfirmOpen(true)}
                      className="btn-secondary btn-sm whitespace-nowrap"
                    >
                      Restore dari Backup
                    </button>
                  </div>
                </div>

                <div className="border-t border-rule pt-4">
                  <h3 className="text-sm font-bold text-ink">Data Demo &amp; Reset</h3>
                  <p className="mt-1 text-xs text-muted">
                    Muat dataset simulasi untuk pengujian atau kosongkan database lokal.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSeedOpen(true)}
                      className="btn-secondary btn-sm whitespace-nowrap"
                    >
                      Muat Data Contoh (Demo)
                    </button>
                    <button
                      type="button"
                      onClick={() => setResetOpen(true)}
                      className="btn-danger btn-sm whitespace-nowrap"
                    >
                      Kosongkan Semua Data
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )}

          {settingsTab === 'audit' && (
            <section className="surface-panel p-5">
              <h2 className="mb-3 text-base font-bold text-ink">Riwayat Perubahan Lokal (Audit Log)</h2>
              <div className="max-h-[540px] divide-y divide-rule overflow-y-auto pr-1">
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
          )}
        </div>
      )}

      <ConfirmDialog
        open={restoreConfirmOpen}
        title="Pulihkan Database dari Backup?"
        description="Memilih file backup akan menimpa seluruh data SQLite lokal yang sedang aktif saat ini. Pastikan Anda sudah membuat backup data terbaru jika diperlukan."
        confirmLabel="Pilih File Backup"
        busy={restoring}
        onCancel={() => setRestoreConfirmOpen(false)}
        onConfirm={confirmRestore}
      />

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
