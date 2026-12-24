import { useEffect, useId, useState } from 'react'
import { getAppAPI } from '../api/client'
import type {
  ClassGroup,
  DailyShareItem,
  Room,
  ScheduleSession,
  Subject,
  Tutor
} from '../types'
import { StatusBadge } from '../components/StatusBadge'
import { SessionModal } from '../components/SessionModal'
import { TutorLeaveBadge } from '../components/TutorLeaveBadge'
import { TutorLeaveModal } from '../components/TutorLeaveModal'
import { TableSkeleton } from '../components/Skeleton'

interface DailySchedulePageProps {
  defaultDate: string
}

export function DailySchedulePage({ defaultDate }: DailySchedulePageProps) {
  const dateInputId = useId()
  const [date, setDate] = useState(defaultDate)
  const [sessions, setSessions] = useState<ScheduleSession[]>([])
  const [shareItems, setShareItems] = useState<DailyShareItem[]>([])
  const [classes, setClasses] = useState<ClassGroup[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [tutors, setTutors] = useState<Tutor[]>([])
  const [isUpdateNotice, setIsUpdateNotice] = useState(false)
  const [shareTab, setShareTab] = useState<'TUTOR' | 'CLASS'>('TUTOR')
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [notice, setNotice] = useState('')
  const [warnNotice, setWarnNotice] = useState('')
  const [error, setError] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingSession, setEditingSession] = useState<Partial<ScheduleSession> | null>(null)
  const [leaveModalOpen, setLeaveModalOpen] = useState(false)

  useEffect(() => {
    setDate(defaultDate)
  }, [defaultDate])

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const api = getAppAPI()
      const [sess, shares, cls, sub, rm, tut] = await Promise.all([
        api.GetDailySessions(date),
        api.GetDailyShareItems(date, isUpdateNotice),
        api.GetClasses(),
        api.GetSubjects(),
        api.GetRooms(),
        api.GetTutors()
      ])
      setSessions(sess || [])
      setShareItems(shares || [])
      setClasses(cls || [])
      setSubjects(sub || [])
      setRooms(rm || [])
      setTutors(tut || [])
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
  const leaveConflicts = sessions.filter(
    (s) => s.tutorOnLeave && s.executionStatus !== 'CANCELLED' && s.executionStatus !== 'RESCHEDULED'
  )

  const handleCopyMessage = async (item: DailyShareItem) => {
    setError('')
    setWarnNotice('')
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
    if (!item.phoneWa.trim()) {
      setError(`Nomor WhatsApp untuk ${item.recipientName} belum diisi di Master Data. Gunakan “Salin Pesan”.`)
      return
    }
    setError('')
    setWarnNotice('')
    try {
      await getAppAPI().OpenWhatsAppURL(item.whatsAppUrl)
      await getAppAPI().MarkShareStatus(item, date, 'SENT')
      setNotice(`Membuka WhatsApp Desktop untuk ${item.recipientName}.`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuka WhatsApp Desktop.')
    }
  }

  const handleUploadDaily = async () => {
    setError('')
    setNotice('')
    setWarnNotice('')
    setUploading(true)
    try {
      const res = await getAppAPI().ImportStandardScheduleDialog('DAILY', date)
      const noteSuffix = res.warnings?.length ? ` Catatan: ${res.warnings.join('; ')}` : ''
      if (res.importedCount > 0) {
        setNotice(
          `Upload jadwal harian ${date} selesai: ${res.importedCount} baris masuk, ${res.skippedCount} dilewati.${noteSuffix}`
        )
        await load()
      } else if (res.skippedCount > 0 || (res.warnings && res.warnings.length > 0)) {
        setWarnNotice(
          `Upload jadwal harian ${date}: tidak ada baris baru yang masuk (${res.skippedCount} dilewati).${noteSuffix}`
        )
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengupload jadwal harian.')
    } finally {
      setUploading(false)
    }
  }

  const filteredShares = shareItems.filter((i) => i.recipientType === shareTab)

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-ink">Jadwal Harian &amp; Share WhatsApp</h1>
          <p className="mt-1 max-w-[65ch] text-sm text-muted">
            Otomatis diturunkan dari Jadwal Bulanan. Cek bentrok Kebumen sebelum membagikan jadwal personal ke tentor dan kelas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={dateInputId} className="visually-hidden">
            Tanggal jadwal harian
          </label>
          <input
            id={dateInputId}
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="field-inline mono-figure"
          />
          <button
            type="button"
            onClick={() => {
              setEditingSession({ date, startTime: '16:00', endTime: '17:30' })
              setModalOpen(true)
            }}
            className="btn-primary whitespace-nowrap"
          >
            + Tambah Sesi Hari Ini
          </button>
          <button
            type="button"
            onClick={() => setLeaveModalOpen(true)}
            className="btn-secondary whitespace-nowrap"
          >
            + Catat Tentor Izin
          </button>
          <button
            type="button"
            disabled={uploading}
            onClick={() => void handleUploadDaily()}
            className="btn-soft whitespace-nowrap"
          >
            {uploading ? 'Mengupload…' : 'Upload Harian'}
          </button>
          <button type="button" onClick={() => window.print()} className="btn-secondary whitespace-nowrap">
            Cetak Jadwal
          </button>
        </div>
      </div>

      {error && (
        <div className="no-print rounded-input border border-danger-rule bg-danger-soft px-4 py-2.5 text-sm text-danger-ink">
          {error}
        </div>
      )}
      {warnNotice && (
        <div className="no-print rounded-input border border-warn-rule bg-warn-soft px-4 py-2.5 text-sm text-warn-ink">
          {warnNotice}
        </div>
      )}
      {notice && (
        <div className="no-print rounded-input border border-ok-rule bg-ok-soft px-4 py-2.5 text-sm text-ok-ink">
          {notice}
        </div>
      )}

      {hardConflicts.length > 0 && (
        <section
          aria-label="Peringatan hari H bentrok Kebumen"
          className="no-print rounded-card border border-danger-rule bg-danger-soft p-4"
        >
          <h2 className="text-base font-bold text-danger-ink">
            Peringatan Hari H: {hardConflicts.length} Sesi Bentrok dengan Cabang Kebumen
          </h2>
          <p className="mt-1 text-xs text-danger-ink">
            Selesaikan bentrok berikut dengan mengganti tentor (prioritas Kontrak) atau mengubah jam sebelum share jadwal WhatsApp.
          </p>
          <div className="mt-3 divide-y divide-danger-rule">
            {hardConflicts.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs text-danger-ink first:pt-0 last:pb-0"
              >
                <div>
                  <span className="mono-figure font-medium">
                    {s.startTime}-{s.endTime}
                  </span>{' '}
                  | Kelas {s.className} ({s.subjectCode}) | Tentor {s.tutorName} ({s.kebumenConflictDetail})
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingSession(s)
                    setModalOpen(true)
                  }}
                  className="btn-danger btn-sm shrink-0 whitespace-nowrap"
                >
                  Ganti Tentor / Jam
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {leaveConflicts.length > 0 && (
        <section
          aria-label="Peringatan hari H tentor izin"
          className="no-print rounded-card border border-warn-rule bg-warn-soft p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-danger-ink">
                Peringatan Hari H: {leaveConflicts.length} Sesi dengan Tentor Izin
              </h2>
              <p className="mt-0.5 text-xs text-warn-ink">
                Pastikan sesi berikut sudah dicarikan tentor pengganti sebelum jadwal dikirim via WhatsApp.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLeaveModalOpen(true)}
              className="btn-secondary btn-sm whitespace-nowrap"
            >
              Kelola Daftar Izin
            </button>
          </div>
          <div className="mt-3 divide-y divide-warn-rule">
            {leaveConflicts.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs text-warn-ink first:pt-0 last:pb-0"
              >
                <div>
                  <span className="mono-figure font-medium text-ink">
                    {s.startTime}-{s.endTime}
                  </span>{' '}
                  | Kelas {s.className} ({s.subjectCode}) | Tentor <span className="font-semibold text-ink">{s.tutorName}</span>
                  {s.tutorLeaveReason ? ` — ${s.tutorLeaveReason}` : ''}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingSession(s)
                    setModalOpen(true)
                  }}
                  className="btn-secondary btn-sm shrink-0 whitespace-nowrap"
                >
                  Ganti Tentor / Jam
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Daily Agenda Ledger */}
        <div className="lg:col-span-7">
          {loading ? (
            <TableSkeleton rows={4} />
          ) : (
            <section className="surface-panel">
              <div className="border-b border-rule px-5 py-3.5">
                <h2 className="text-base font-bold text-ink">
                  Agenda Harian Tanggal <span className="mono-figure">{date}</span> ({sessions.length} sesi)
                </h2>
              </div>

              {sessions.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted">
                  Tidak ada sesi belajar pada tanggal {date}.
                </div>
              ) : (
                <div className="divide-y divide-rule">
                  {sessions.map((s) => (
                    <div
                      key={s.id}
                      className={`flex flex-col gap-3 px-5 py-3.5 transition-colors duration-[var(--dur-micro)] sm:flex-row sm:items-center sm:justify-between ${
                        s.tutorOnLeave ? 'bg-warn-soft/50 hover:bg-warn-soft/80' : 'hover:bg-paper'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="mono-figure text-sm font-medium text-ink">
                            {s.startTime} - {s.endTime}
                          </span>
                          <span className="text-sm font-medium text-ink">{s.className}</span>
                          <StatusBadge label={s.subjectCode} tone="brand" />
                          <span className="text-xs text-muted">Ruang {s.roomName}</span>
                        </div>
                        <div className="text-xs text-muted">
                          Tentor: <span className="font-medium text-ink">{s.tutorName}</span> (
                          {s.tutorEmploymentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'})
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
                            tone={
                              s.executionStatus === 'COMPLETED'
                                ? 'success'
                                : s.executionStatus === 'CANCELLED'
                                  ? 'neutral'
                                  : 'brand'
                            }
                          />
                          {s.tutorOnLeave && (
                            <TutorLeaveBadge
                              session={s}
                              onEditSession={() => {
                                setEditingSession(s)
                                setModalOpen(true)
                              }}
                              onManageLeave={() => setLeaveModalOpen(true)}
                            />
                          )}
                          {s.kebumenConflictLevel === 'HARD_BLOCK' && (
                            <StatusBadge label="Bentrok / Buffer Kebumen" tone="danger" />
                          )}
                          {s.kebumenConflictLevel === 'BUFFER_WARNING' && (
                            <StatusBadge label="Jeda Panjang (>2 jam)" tone="warning" />
                          )}
                        </div>
                      </div>
                      <div className="no-print flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSession(s)
                            setModalOpen(true)
                          }}
                          className="btn-secondary btn-sm whitespace-nowrap"
                        >
                          Edit / Ganti Tentor
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Share WhatsApp Personal Panel (Dose paper slips) */}
        <section className="no-print surface-well space-y-4 p-4 lg:col-span-5">
          <div>
            <h2 className="text-base font-bold text-ink">Share Jadwal Personal ke WhatsApp</h2>
            <p className="mt-1 text-xs text-muted">
              Setiap tentor hanya menerima sesi mengajarnya; setiap kelas hanya menerima jadwal kelasnya.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setShareTab('TUTOR')}
                className={shareTab === 'TUTOR' ? 'btn-soft btn-sm whitespace-nowrap' : 'btn-secondary btn-sm whitespace-nowrap'}
              >
                Per Tentor ({shareItems.filter((i) => i.recipientType === 'TUTOR').length})
              </button>
              <button
                type="button"
                onClick={() => setShareTab('CLASS')}
                className={shareTab === 'CLASS' ? 'btn-soft btn-sm whitespace-nowrap' : 'btn-secondary btn-sm whitespace-nowrap'}
              >
                Per Kelas ({shareItems.filter((i) => i.recipientType === 'CLASS').length})
              </button>
            </div>
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-ink">
              <input
                type="checkbox"
                checked={isUpdateNotice}
                onChange={(e) => setIsUpdateNotice(e.target.checked)}
                className="h-4 w-4 rounded border-muted accent-accent"
              />
              <span>Label [UPDATE JADWAL]</span>
            </label>
          </div>

          {hardConflicts.length > 0 && (
            <div className="rounded-input border border-danger-rule bg-danger-soft px-3 py-2 text-xs text-danger-ink">
              Tombol kirim WhatsApp ditahan sementara karena masih ada bentrok Cabang Kebumen pada tanggal ini.
            </div>
          )}

          {filteredShares.length === 0 ? (
            <p className="text-xs text-muted">Tidak ada penerima aktif pada tanggal {date}.</p>
          ) : (
            <div className="max-h-[560px] space-y-3 overflow-y-auto pr-1">
              {filteredShares.map((item) => {
                const missingPhone = !item.phoneWa.trim()
                return (
                  <article key={`${item.recipientType}-${item.recipientId}`} className="dose-slip">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink">{item.recipientName}</p>
                        <p className="mono-figure mt-0.5 text-xs text-muted">
                          WA: {item.phoneWa || 'Belum diisi'} | {item.sessionCount} sesi
                        </p>
                      </div>
                      {item.status === 'PENDING' ? (
                        <StatusBadge label="Menunggu" tone="warning" />
                      ) : (
                        <span className="dose-stamp">
                          {item.status === 'SENT' ? 'Terkirim' : 'Disalin'}
                        </span>
                      )}
                    </div>

                    <div className="dose-slip-divider" />

                    <pre className="whitespace-pre-wrap font-body text-xs leading-relaxed text-ink-2">
                      {item.messageBody}
                    </pre>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={hardConflicts.length > 0 || missingPhone}
                        title={
                          missingPhone ? 'Nomor WhatsApp penerima belum diisi di Master Data' : undefined
                        }
                        onClick={() => void handleOpenWhatsApp(item)}
                        className="btn-soft btn-sm whitespace-nowrap"
                      >
                        Buka WhatsApp Desktop
                      </button>
                      <button
                        type="button"
                        disabled={hardConflicts.length > 0}
                        onClick={() => void handleCopyMessage(item)}
                        className="btn-secondary btn-sm whitespace-nowrap"
                      >
                        Salin Pesan
                      </button>
                      {missingPhone && (
                        <span className="text-xs text-muted">(Isi nomor WA di Master Data)</span>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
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

      <TutorLeaveModal
        open={leaveModalOpen}
        defaultDate={date}
        filterScope={date}
        tutors={tutors}
        onClose={() => setLeaveModalOpen(false)}
        onChanged={() => void load()}
      />
    </div>
  )
}
