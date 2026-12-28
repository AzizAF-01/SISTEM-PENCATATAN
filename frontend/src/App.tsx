import { useEffect, useRef, useState } from 'react'
import { getAppAPI } from './api/client'
import { applyTheme, normalizeThemeId } from './themes'
import type { AppUpdateInfo } from './types'
import { DashboardPage } from './pages/DashboardPage'
import { MonthlySchedulePage } from './pages/MonthlySchedulePage'
import { DailySchedulePage } from './pages/DailySchedulePage'
import { KebumenSyncPage } from './pages/KebumenSyncPage'
import { RequestsPage } from './pages/RequestsPage'
import { EventsPage } from './pages/EventsPage'
import { MasterDataPage } from './pages/MasterDataPage'
import { SettingsPage } from './pages/SettingsPage'

type TabId =
  | 'dashboard'
  | 'monthly'
  | 'daily'
  | 'kebumen'
  | 'requests'
  | 'events'
  | 'master'
  | 'settings'

const NAV_ITEMS: Array<{ id: TabId; label: string; group: string }> = [
  { id: 'dashboard', label: 'Beranda', group: 'Jadwal' },
  { id: 'daily', label: 'Jadwal Harian', group: 'Jadwal' },
  { id: 'monthly', label: 'Jadwal Bulanan', group: 'Jadwal' },
  { id: 'kebumen', label: 'Gombong vs Kebumen', group: 'Koordinasi' },
  { id: 'requests', label: 'Request Siswa', group: 'Koordinasi' },
  { id: 'events', label: 'Event Pusat', group: 'Koordinasi' },
  { id: 'master', label: 'Master Data', group: 'Pengaturan' },
  { id: 'settings', label: 'Pengaturan', group: 'Pengaturan' }
]

const VALID_TABS = new Set<TabId>(NAV_ITEMS.map((item) => item.id))

function readHashTab(): TabId {
  const raw = window.location.hash.replace(/^#\/?/, '') as TabId
  return VALID_TABS.has(raw) ? raw : 'dashboard'
}

function getLocalTodayDate(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>(() => readHashTab())
  const [todayDate, setTodayDate] = useState<string>(() => getLocalTodayDate())
  const [navOpen, setNavOpen] = useState(false)
  const menuBtnRef = useRef<HTMLButtonElement | null>(null)
  const sidebarRef = useRef<HTMLElement | null>(null)
  const [appVersion, setAppVersion] = useState('')
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null)
  const localToday = getLocalTodayDate()
  const activeMonth = todayDate.slice(0, 7)

  useEffect(() => {
    let active = true
    const api = getAppAPI()
    void api
      .GetAppVersion()
      .then((ver) => {
        if (active && ver) setAppVersion(ver)
      })
      .catch(() => {})
    void api
      .GetSettings()
      .then((settings) => {
        if (active && settings?.theme) {
          applyTheme(normalizeThemeId(settings.theme))
        }
      })
      .catch(() => {})
    void api
      .CheckForUpdates()
      .then((info) => {
        if (active) setUpdateInfo(info)
      })
      .catch(() => {
        // Offline-first: silently ignore background update check failures.
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const onHashChange = () => {
      setActiveTab(readHashTab())
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    const nextHash = `#/${activeTab}`
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash
    }
    setNavOpen(false)
  }, [activeTab])

  useEffect(() => {
    if (!navOpen) return
    const raf = window.requestAnimationFrame(() => {
      sidebarRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
    })
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNavOpen(false)
        menuBtnRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.cancelAnimationFrame(raf)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [navOpen])

  return (
    <div className="paper-ground flex min-h-dvh w-full flex-col text-ink lg:flex-row">
      {/* Compact mobile top bar (<60rem) */}
      <header className="no-print flex items-center justify-between gap-3 border-b border-rule bg-surface px-4 py-2.5 lg:hidden">
        <div className="min-w-0">
          <p className="truncate font-display text-base font-bold text-ink">Sistem Pencatatan</p>
          <p className="text-xs text-muted">Jadwal Akademik Cabang</p>
        </div>
        <button
          ref={menuBtnRef}
          type="button"
          onClick={() => setNavOpen((prev) => !prev)}
          aria-expanded={navOpen}
          aria-controls="app-sidebar"
          className="btn-secondary btn-sm shrink-0"
        >
          {navOpen ? 'Tutup Menu' : 'Menu'}
        </button>
      </header>

      {/* Mobile drawer scrim */}
      {navOpen && (
        <button
          type="button"
          aria-label="Tutup navigasi"
          onClick={() => {
            setNavOpen(false)
            menuBtnRef.current?.focus()
          }}
          className="no-print fixed inset-0 z-[var(--z-dropdown)] bg-scrim lg:hidden"
        />
      )}

      <aside
        ref={sidebarRef}
        id="app-sidebar"
        className={`no-print ${
          navOpen ? 'fixed inset-y-0 left-0 z-[var(--z-sticky)] flex' : 'hidden lg:flex'
        } w-60 shrink-0 flex-col border-r border-rule bg-surface lg:sticky lg:top-0 lg:h-dvh`}
      >
        <div className="border-b border-rule px-5 py-4">
          <p className="font-display text-base font-bold text-ink">Sistem Pencatatan</p>
          <p className="mt-0.5 text-xs text-muted">Jadwal Akademik Cabang</p>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Menu Utama">
          {['Jadwal', 'Koordinasi', 'Pengaturan'].map((group) => (
            <div key={group}>
              <p className="px-2.5 text-xs font-medium text-muted">{group}</p>
              <div className="mt-1.5 space-y-1">
                {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                  const active = activeTab === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex min-h-[36px] w-full items-center justify-between gap-2 whitespace-nowrap rounded-input px-3 py-2 text-left text-sm font-medium transition-colors duration-[var(--dur-micro)] ease-[var(--ease-out)] active:translate-y-[1px] ${
                        active
                          ? 'bg-accent-soft text-accent-soft-ink'
                          : 'text-ink-2 hover:bg-paper-2 hover:text-ink'
                      }`}
                    >
                      <span className="truncate">{item.label}</span>
                      {item.id === 'settings' && updateInfo?.updateAvailable && (
                        <span className="shrink-0 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-accent-ink">
                          Update
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-rule px-4 py-3 text-xs text-muted">
          {updateInfo?.updateAvailable && (
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="mb-2.5 w-full rounded-input border border-ok-rule bg-ok-soft px-2.5 py-1.5 text-left text-[11px] font-medium text-ok-ink transition-colors hover:bg-accent-soft"
            >
              Versi {updateInfo.latestVersion} tersedia — Buka Update
            </button>
          )}
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="active-date-input" className="text-xs font-medium text-muted">
              Tanggal acuan
            </label>
            {appVersion && <span className="mono-figure text-[11px] text-muted">{appVersion}</span>}
          </div>
          <p className="mt-0.5 text-xs text-muted">Acuan hari aktif di Beranda &amp; Harian.</p>
          <input
            id="active-date-input"
            type="date"
            value={todayDate}
            onChange={(e) => {
              if (e.target.value) setTodayDate(e.target.value)
            }}
            className="field mono-figure mt-1.5 text-xs"
          />
          {todayDate !== localToday && (
            <button
              type="button"
              onClick={() => setTodayDate(localToday)}
              className="btn-secondary btn-sm mt-2 w-full whitespace-nowrap"
            >
              Kembali ke Hari Ini
            </button>
          )}
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
        <div className="mx-auto w-full max-w-[1400px]">
          {activeTab === 'dashboard' && (
            <DashboardPage todayDate={todayDate} onNavigate={(t) => setActiveTab(t as TabId)} />
          )}
          {activeTab === 'monthly' && <MonthlySchedulePage defaultMonth={activeMonth} />}
          {activeTab === 'daily' && <DailySchedulePage defaultDate={todayDate} />}
          {activeTab === 'kebumen' && (
            <KebumenSyncPage defaultMonth={activeMonth} defaultDate={todayDate} />
          )}
          {activeTab === 'requests' && <RequestsPage defaultDate={todayDate} />}
          {activeTab === 'events' && <EventsPage defaultDate={todayDate} />}
          {activeTab === 'master' && <MasterDataPage defaultMonth={activeMonth} />}
          {activeTab === 'settings' && (
            <SettingsPage updateInfo={updateInfo} onUpdateInfoChange={setUpdateInfo} />
          )}
        </div>
      </main>
    </div>
  )
}

export default App
