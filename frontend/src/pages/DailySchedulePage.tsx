import { useEffect, useState } from 'react'
import { getAppAPI } from '../api/client'
import type {
  ClassGroup,
  DailyShareItem,
  Room,
  ScheduleSession,
  Subject
} from '../types'
import { StatusBadge } from '../components/StatusBadge'
import { SessionModal } from '../components/SessionModal'

interface DailySchedulePageProps {
  defaultDate: string
}

export function DailySchedulePage({ defaultDate }: DailySchedulePageProps) {
  const [date, setDate] = useState(defaultDate)
  const [sessions, setSessions] = useState<ScheduleSession[]>([])
  const [shareItems, setShareItems] = useState<DailyShareItem[]>([])
  const [classes, setClasses] = useState<ClassGroup[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [isUpdateNotice, setIsUpdateNotice] = useState(false)
  const [shareTab, setShareTab] = useState<'TUTOR' | 'CLASS'>('TUTOR')
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingSession, setEditingSession] = useState<Partial<ScheduleSession> | null>(null)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const api = getAppAPI()
      const [sess, shares, cls, sub, rm] = await Promise.all([
        api.GetDailySessions(date),
        api.GetDailyShareItems(date, isUpdateNotice),
        api.GetClasses(),
        api.GetSubjects(),
        api.GetRooms()
      ])
      setSessions(sess || [])
      setShareItems(shares || [])
      setClasses(cls || [])
      setSubjects(sub || [])
      setRooms(rm || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat jadwal harian.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [date, isUpdateNotice])

  const hardConflicts = sessions.filter(
    (s) => s.kebumenConflictLevel === 'HARD_BLOCK' && s.executionStatus !== 'CANCELLED' && s.executionStatus !== 'RESCHEDULED'
  )

  const handleCopyMessage = async (item: DailyShareItem) => {
    try {
      await navigator.clipboard.writeText(item.messageBody)
      await getAppAPI().MarkShareStatus(item, date, 'MANUAL_COPIED')
      setNotice(`Pesan untuk ${item.recipientName} berhasil disalin ke clipboard.`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyalin pesan.')
    }
  }

  const handleOpenWhatsApp = async (item: DailyShareItem) => {
    try {
      await getAppAPI().OpenWhatsAppURL(item.whatsAppUrl)
      await getAppAPI().MarkShareStatus(item, date, 'SENT')
      setNotice(`Membuka WhatsApp Desktop untuk ${item.recipientName}.`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuka WhatsApp Desktop.')
    }
  }

  const filteredShares = shareItems.filter((i) => i.recipientType === shareTab)

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink">Jadwal Harian & Share WhatsApp</h1>
          <p className="mt-0.5 text-sm text-muted">
            Otomatis diturunkan dari Jadwal Bulanan. Cek bentrok Kebumen sebelum membagikan jadwal personal ke tentor dan kelas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded border border-line bg-white px-3 py-1.5 text-sm text-ink tabular-nums"
          />
          <button
            type="button"
            onClick={() => {
              setEditingSession({ date, startTime: '16:00', endTime: '17:30' })
              setModalOpen(true)
            }}
            className="rounded bg-brand px-3.5 py-1.5 text-sm font-medium text-white hover:bg-brand-hover"
          >
            + Tambah Sesi Hari Ini
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded border border-line bg-white px-3 py-1.5 text-sm font-medium text-ink hover:bg-paper"
          >
            Cetak Jadwal
          </button>
        </div>
      </div>

      {error && (
        <div className="no-print rounded border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{error}</div>
      )}
      {notice && (
        <div className="no-print rounded border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{notice}</div>
      )}

      {hardConflicts.length > 0 && (
        <div className="no-print rounded-lg border border-red-300 bg-red-50 p-4">
          <h2 className="text-sm font-semibold text-red-900">
            Peringatan Hari H: {hardConflicts.length} Sesi Bentrok dengan Cabang Kebumen
          </h2>
          <p className="mt-1 text-xs text-red-800">
            Selesaikan bentrok berikut dengan mengganti tentor (prioritas Kontrak) atau mengubah jam sebelum share jadwal WhatsApp.
          </p>
          <div className="mt-2.5 space-y-2">
            {hardConflicts.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-red-200 bg-white px-3 py-2 text-xs">
                <div>
                  <span className="font-semibold text-ink tabular-nums">{s.startTime}-{s.endTime}</span> | Kelas {s.className} ({s.subjectCode}) | Tentor {s.tutorName} ({s.kebumenConflictDetail})
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingSession(s)
                    setModalOpen(true)
                  }}
                  className="rounded bg-red-700 px-3 py-1 font-medium text-white hover:bg-red-800"
                >
                  Ganti Tentor / Jam
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Daily Agenda Table */}
        <div className="lg:col-span-7 rounded-lg border border-line bg-white">
          <div className="border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold text-ink">
              Agenda Harian Tanggal <span className="tabular-nums">{date}</span> ({sessions.length} sesi)
            </h2>
          </div>

          {loading ? (
            <div className="p-6 text-sm text-muted">Memuat jadwal harian...</div>
          ) : sessions.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted">
              Tidak ada sesi belajar pada tanggal {date}.
            </div>
          ) : (
            <div className="divide-y divide-line">
              {sessions.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-paper/50">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink tabular-nums">
                        {s.startTime} - {s.endTime}
                      </span>
                      <span className="text-sm font-medium text-ink">{s.className}</span>
                      <StatusBadge label={`${s.subjectCode}`} tone="brand" />
                      <span className="text-xs text-muted">Ruang {s.roomName}</span>
                    </div>
                    <div className="text-xs text-muted">
                      Tentor: <span className="font-medium text-ink">{s.tutorName}</span> ({s.tutorEmploymentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'})
                      {s.notes ? ` | Catatan: ${s.notes}` : ''}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <StatusBadge
                        label={
                          s.executionStatus === 'COMPLETED'
                            ? 'Terlaksana'
                            : s.executionStatus === 'CANCELLED'
                              ? 'Dibatalkan'
                              : s.executionStatus === 'RESCHEDULED'
                                ? 'Dijadwal Ulang'
                                : 'Terjadwal'
                        }
                        tone={s.executionStatus === 'COMPLETED' ? 'success' : s.executionStatus === 'CANCELLED' ? 'neutral' : 'brand'}
                      />
                      {s.kebumenConflictLevel === 'HARD_BLOCK' && (
                        <StatusBadge label="Bentrok Kebumen" tone="danger" />
                      )}
                      {s.kebumenConflictLevel === 'BUFFER_WARNING' && (
                        <StatusBadge label="Buffer Kebumen Mepet" tone="warning" />
                      )}
                    </div>
                  </div>
                  <div className="no-print flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSession(s)
                        setModalOpen(true)
                      }}
                      className="rounded border border-line bg-white px-2.5 py-1 text-xs font-medium text-ink hover:bg-paper"
                    >
                      Edit / Ganti Tentor
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Share WhatsApp Personal Panel */}
        <div className="no-print lg:col-span-5 rounded-lg border border-line bg-white p-4 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-ink">Share Jadwal Personal ke WhatsApp</h2>
            <p className="mt-0.5 text-xs text-muted">
              Setiap tentor hanya menerima sesi mengajarnya; setiap kelas hanya menerima jadwal kelasnya.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setShareTab('TUTOR')}
                className={`rounded px-3 py-1.5 text-xs font-medium ${
                  shareTab === 'TUTOR' ? 'bg-brand text-white' : 'border border-line bg-paper text-ink'
                }`}
              >
                Per Tentor ({shareItems.filter((i) => i.recipientType === 'TUTOR').length})
              </button>
              <button
                type="button"
                onClick={() => setShareTab('CLASS')}
                className={`rounded px-3 py-1.5 text-xs font-medium ${
                  shareTab === 'CLASS' ? 'bg-brand text-white' : 'border border-line bg-paper text-ink'
                }`}
              >
                Per Kelas ({shareItems.filter((i) => i.recipientType === 'CLASS').length})
              </button>
            </div>
            <label className="flex items-center gap-1.5 text-xs text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={isUpdateNotice}
                onChange={(e) => setIsUpdateNotice(e.target.checked)}
                className="rounded border-line"
              />
              <span>Label [UPDATE JADWAL]</span>
            </label>
          </div>

          {hardConflicts.length > 0 && (
            <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              Tombol kirim WhatsApp ditahan sementara karena masih ada bentrok Cabang Kebumen pada tanggal ini.
            </div>
          )}

          {filteredShares.length === 0 ? (
            <p className="text-xs text-muted">Tidak ada penerima aktif pada tanggal {date}.</p>
          ) : (
            <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
              {filteredShares.map((item) => (
                <div key={`${item.recipientType}-${item.recipientId}`} className="rounded border border-line p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-ink">{item.recipientName}</p>
                      <p className="text-[11px] text-muted tabular-nums">
                        WA: {item.phoneWa || 'Belum diisi'} | {item.sessionCount} sesi
                      </p>
                    </div>
                    <StatusBadge
                      label={item.status === 'SENT' ? 'Terkirim' : item.status === 'MANUAL_COPIED' ? 'Disalin' : 'Menunggu'}
                      tone={item.status === 'PENDING' ? 'warning' : 'success'}
                    />
                  </div>
                  <pre className="whitespace-pre-wrap rounded border border-line bg-paper p-2 text-[11px] font-sans text-ink">
                    {item.messageBody}
                  </pre>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={hardConflicts.length > 0}
                      onClick={() => void handleOpenWhatsApp(item)}
                      className="rounded bg-brand px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-hover disabled:opacity-40"
                    >
                      Buka WhatsApp Desktop
                    </button>
                    <button
                      type="button"
                      disabled={hardConflicts.length > 0}
                      onClick={() => void handleCopyMessage(item)}
                      className="rounded border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper disabled:opacity-40"
                    >
                      Salin Pesan
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <SessionModal
        open={modalOpen}
        initialSession={editingSession}
        classes={classes}
        subjects={subjects}
        rooms={rooms}
        onClose={() => setModalOpen(false)}
        onSaved={() => void load()}
      />
    </div>
  )
}
