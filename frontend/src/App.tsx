import { useEffect, useState } from 'react'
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
  { id: 'dashboard', label: 'Ringkasan Hari Ini', group: 'Operasional' },
  { id: 'daily', label: 'Jadwal Harian & Share WA', group: 'Operasional' },
  { id: 'monthly', label: 'Jadwal Bulanan', group: 'Perencanaan' },
  { id: 'kebumen', label: 'Gombong vs Kebumen', group: 'Koordinasi' },
  { id: 'requests', label: 'Request Siswa', group: 'Koordinasi' },
  { id: 'events', label: 'Event Pusat', group: 'Koordinasi' },
  { id: 'master', label: 'Master Data & Kuota', group: 'Konfigurasi' },
  { id: 'settings', label: 'Pengaturan & Backup', group: 'Konfigurasi' }
]

const VALID_TABS = new Set<TabId>(NAV_ITEMS.map((item) => item.id))

function readHashTab(): TabId {
  const raw = window.location.hash.replace(/^#\/?/, '') as TabId
  return VALID_TABS.has(raw) ? raw : 'dashboard'
}

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>(() => readHashTab())
  const [todayDate] = useState('2026-12-17')
  const [navOpen, setNavOpen] = useState(false)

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

  return (
    <div className="paper-ground flex min-h-dvh w-full flex-col text-ink lg:flex-row">
      {/* Compact mobile top bar (<60rem) */}
      <header className="no-print flex items-center justify-between gap-3 border-b border-rule bg-surface px-4 py-2.5 lg:hidden">
        <div className="min-w-0">
          <p className="truncate font-display text-base font-bold text-ink">Sistem Pencatatan Jadwal</p>
          <p className="text-xs text-muted">Agenda Akademik Cabang</p>
        </div>
        <button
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
          onClick={() => setNavOpen(false)}
          className="no-print fixed inset-0 z-[var(--z-dropdown)] bg-scrim lg:hidden"
        />
      )}

      <aside
        id="app-sidebar"
        className={`no-print ${
          navOpen ? 'fixed inset-y-0 left-0 z-[var(--z-sticky)] flex' : 'hidden lg:flex'
        } w-64 shrink-0 flex-col border-r border-rule bg-surface lg:sticky lg:top-0 lg:h-dvh`}
      >
        <div className="border-b border-rule px-5 py-4">
          <p className="font-display text-base font-bold text-ink">Sistem Pencatatan Jadwal</p>
          <p className="mt-0.5 text-xs font-medium text-accent-deep">Agenda Akademik Cabang</p>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Menu Utama">
          {['Operasional', 'Perencanaan', 'Koordinasi', 'Konfigurasi'].map((group) => (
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
                      className={`flex min-h-[36px] w-full items-center whitespace-nowrap rounded-input px-3 py-2 text-left text-sm font-medium transition-colors duration-[var(--dur-micro)] ease-[var(--ease-out)] active:translate-y-[1px] ${
                        active
                          ? 'bg-accent-soft text-ok-ink'
                          : 'text-ink-2 hover:bg-paper-2 hover:text-ink'
                      }`}
                    >
                      {item.label}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-rule px-4 py-3 text-xs text-muted">
          <p className="font-medium text-ink">Mode Offline-First (SQLite)</p>
          <p className="mt-0.5">
            Tanggal aktif: <span className="mono-figure text-ink-2">{todayDate}</span>
          </p>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
        <div className="mx-auto w-full max-w-[1400px]">
          {activeTab === 'dashboard' && (
            <DashboardPage todayDate={todayDate} onNavigate={(t) => setActiveTab(t as TabId)} />
          )}
          {activeTab === 'monthly' && <MonthlySchedulePage />}
          {activeTab === 'daily' && <DailySchedulePage defaultDate={todayDate} />}
          {activeTab === 'kebumen' && <KebumenSyncPage />}
          {activeTab === 'requests' && <RequestsPage />}
          {activeTab === 'events' && <EventsPage />}
          {activeTab === 'master' && <MasterDataPage />}
          {activeTab === 'settings' && <SettingsPage />}
        </div>
      </main>
    </div>
  )
}

export default App
