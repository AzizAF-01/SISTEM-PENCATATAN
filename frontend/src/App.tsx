import { useState } from 'react'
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
  { id: 'kebumen', label: 'Jadwal Kebumen (Induk)', group: 'Koordinasi' },
  { id: 'requests', label: 'Request Siswa', group: 'Koordinasi' },
  { id: 'events', label: 'Event Pusat', group: 'Koordinasi' },
  { id: 'master', label: 'Master Data & Kuota', group: 'Konfigurasi' },
  { id: 'settings', label: 'Pengaturan & Backup', group: 'Konfigurasi' }
]

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('dashboard')
  const [todayDate] = useState('2026-12-17')

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-paper text-ink">
      <aside className="no-print flex w-64 shrink-0 flex-col border-r border-line bg-white">
        <div className="border-b border-line px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand">Agenda Akademik Cabang</p>
          <p className="mt-0.5 text-sm font-semibold text-ink">Sistem Pencatatan Jadwal</p>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Menu Utama">
          {['Operasional', 'Perencanaan', 'Koordinasi', 'Konfigurasi'].map((group) => (
            <div key={group}>
              <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted">{group}</p>
              <div className="mt-1.5 space-y-1">
                {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                  const active = activeTab === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full rounded px-3 py-2 text-left text-sm font-medium transition-colors ${
                        active
                          ? 'bg-brand text-white'
                          : 'text-ink hover:bg-paper'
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

        <div className="border-t border-line px-4 py-3 text-xs text-muted">
          <p className="font-medium text-ink">Mode Offline-First (SQLite)</p>
          <p className="mt-0.5 tabular-nums">Tanggal aktif: {todayDate}</p>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-7xl">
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
