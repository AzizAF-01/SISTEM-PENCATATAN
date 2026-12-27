import { useCallback, useEffect, useId, useState } from 'react'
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
import { ActionMenu } from '../components/ActionMenu'
import { SegmentedTabs } from '../components/SegmentedTabs'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { TableSkeleton } from '../components/Skeleton'

interface DailySchedulePageProps {
  defaultDate: string
}

function shiftISODate(isoDate: string, deltaDays: number): string {
  const parts = isoDate.split('-').map(Number)
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + deltaDays))
  return dt.toISOString().slice(0, 10)
}

export function DailySchedulePage({ defaultDate }: DailySchedulePageProps) {
  const baseId = useId()
  const [date, setDate] = useState(defaultDate)
  const [sessions, setSessions] = useState<ScheduleSession[]>([])
  const [shareItems, setShareItems] = useState<DailyShareItem[]>([])
  const [classes, setClasses] = useState<ClassGroup[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [tutors, setTutors] = useState<Tutor[]>([])
  const [isUpdateNotice, setIsUpdateNotice] = useState(false)
  const [shareTab, setShareTab] = useState<'TUTOR' | 'CLASS'>('TUTOR')
  const [expandedShareKey, setExpandedShareKey] = useState<string | null>(null)
  const [alertsExpanded, setAlertsExpanded] = useState(false)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [completingId, setCompletingId] = useState<number>(0)
  const [notice, setNotice] = useState('')
  const [warnNotice, setWarnNotice] = useState('')
  const [error, setError] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingSession, setEditingSession] = useState<Partial<ScheduleSession> | null>(null)
  const [leaveModalOpen, setLeaveModalOpen] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<ScheduleSession | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [pendingLeaveShare, setPendingLeaveShare] = useState<{
    action: 'WA' | 'COPY'
    item: DailyShareItem
  } | null>(null)

  useEffect(() => {
    setDate(defaultDate)
  }, [defaultDate])

  const loadMasterData = useCallback(async () => {
    try {
      const api = getAppAPI()
      const [cls, sub, rm, tut] = await Promise.all([
        api.GetClasses(),
        api.GetSubjects(),
        api.GetRooms(),
        api.GetTutors()
      ])
      setClasses(cls || [])
      setSubjects(sub || [])
      setRooms(rm || [])
      setTutors(tut || [])
    } catch {
      // Errors on initial load will surface through loadDayData
    }
  }, [])

  useEffect(() => {
    void loadMasterData()
  }, [loadMasterData])

  const loadDayData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const api = getAppAPI()
      const [sess, shares] = await Promise.all([
        api.GetDailySessions(date),
        api.GetDailyShareItems(date, isUpdateNotice)
      ])
      setSessions(sess || [])
      setShareItems(shares || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat jadwal harian.')
    } finally {
      setLoading(false)
    }
  }, [date, isUpdateNotice])

  useEffect(() => {
    void loadDayData()
  }, [loadDayData])

  const refreshSharesOnly = useCallback(async () => {
    try {
      const shares = await getAppAPI().GetDailyShareItems(date, isUpdateNotice)
      setShareItems(shares || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui daftar share WhatsApp.')
    }
  }, [date, isUpdateNotice])

  const hardConflicts = sessions.filter(
    (s) => s.kebumenConflictLevel === 'HARD_BLOCK' && s.executionStatus !== 'CANCELLED' && s.executionStatus !== 'RESCHEDULED'
  )
  const leaveConflicts = sessions.filter(
    (s) => s.tutorOnLeave && s.executionStatus !== 'CANCELLED' && s.executionStatus !== 'RESCHEDULED'
  )

  const combinedAlerts = [
    ...hardConflicts.map((s) => ({
      key: `kebumen-${s.id}`,
      session: s,
      detail: s.kebumenConflictDetail || 'Bentrok jadwal Kebumen'
    })),
    ...leaveConflicts.map((s) => ({
      key: `leave-${s.id}`,
      session: s,
      detail: `Tentor izin${s.tutorLeaveReason ? `: ${s.tutorLeaveReason}` : ''}`
    }))
  ]
  const visibleAlerts = alertsExpanded ? combinedAlerts : combinedAlerts.slice(0, 3)
  const hasHardConflict = hardConflicts.length > 0

  const isShareAffectedByLeave = (item: DailyShareItem): boolean => {
    if (item.recipientType === 'TUTOR') {
      return leaveConflicts.some((s) => s.tutorId === item.recipientId)
    }
    return leaveConflicts.some((s) => s.classGroupId === item.recipientId)
  }

  const executeCopyMessage = async (item: DailyShareItem) => {
    setError('')
    setWarnNotice('')
    try {
      await navigator.clipboard.writeText(item.messageBody)
      await getAppAPI().MarkShareStatus(item, date, 'MANUAL_COPIED')
      setNotice(`Pesan untuk ${item.recipientName} berhasil disalin ke clipboard.`)
      await refreshSharesOnly()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyalin pesan.')
    }
  }

  const executeOpenWhatsApp = async (item: DailyShareItem) => {
    if (!item.phoneWa.trim()) {
      setError(`Nomor WhatsApp untuk ${item.recipientName} belum diisi di Master Data. Gunakan “Salin”.`)
      return
    }
    setError('')
    setWarnNotice('')
    try {
      await getAppAPI().OpenWhatsAppURL(item.whatsAppUrl)
      await getAppAPI().MarkShareStatus(item, date, 'SENT')
      setNotice(`Membuka WhatsApp Desktop untuk ${item.recipientName}.`)
      await refreshSharesOnly()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuka WhatsApp Desktop.')
    }
  }

  const handleCopyMessage = (item: DailyShareItem) => {
    if (isShareAffectedByLeave(item)) {
      setPendingLeaveShare({ action: 'COPY', item })
      return
    }
    void executeCopyMessage(item)
  }

  const handleOpenWhatsApp = (item: DailyShareItem) => {
    if (!item.phoneWa.trim()) {
      setError(`Nomor WhatsApp untuk ${item.recipientName} belum diisi di Master Data. Gunakan “Salin”.`)
      return
    }
    if (isShareAffectedByLeave(item)) {
      setPendingLeaveShare({ action: 'WA', item })
      return
    }
    void executeOpenWhatsApp(item)
  }

  const confirmLeaveShare = async () => {
    if (!pendingLeaveShare) return
    const target = pendingLeaveShare
    setPendingLeaveShare(null)
    if (target.action === 'WA') {
      await executeOpenWhatsApp(target.item)
    } else {
      await executeCopyMessage(target.item)
    }
  }

  const handleQuickComplete = async (s: ScheduleSession) => {
    setCompletingId(s.id)
    setError('')
    setNotice('')
    try {
      const res = await getAppAPI().SaveSession(
        {
          id: s.id,
          classGroupId: s.classGroupId,
          subjectId: s.subjectId,
          tutorId: s.tutorId,
          roomId: s.roomId,
          date: s.date,
          startTime: s.startTime,
          endTime: s.endTime,
          monthStatus: s.monthStatus,
          executionStatus: 'COMPLETED',
          notes: s.notes
        },
        true
      )
      if (!res.allowed) {
        setError(res.hardErrors?.join('; ') || 'Gagal menandai sesi selesai.')
        return
      }
      setNotice(`Sesi ${s.className} (${s.subjectCode}) ditandai terlaksana.`)
      await loadDayData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status sesi.')
    } finally {
      setCompletingId(0)
    }
  }

  const confirmDeleteSession = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    setError('')
    setNotice('')
    try {
      await getAppAPI().DeleteSession(pendingDelete.id)
      setPendingDelete(null)
      setNotice('Sesi jadwal berhasil dihapus.')
      await loadDayData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus sesi jadwal.')
    } finally {
      setDeleting(false)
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
        await loadDayData()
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
  const tutorShareCount = shareItems.filter((i) => i.recipientType === 'TUTOR').length
  const classShareCount = shareItems.filter((i) => i.recipientType === 'CLASS').length

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-ink">Jadwal Harian</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              aria-label="Hari sebelumnya"
              title="Hari sebelumnya"
              onClick={() => setDate((prev) => shiftISODate(prev, -1))}
              className="btn-secondary btn-sm min-w-[36px] px-2.5"
            >
              &lsaquo;
            </button>
            <label htmlFor={`${baseId}-date`} className="visually-hidden">
              Tanggal jadwal harian
            </label>
            <input
              id={`${baseId}-date`}
              type="date"
              value={date}
              onChange={(e) => {
                if (e.target.value) setDate(e.target.value)
              }}
              className="field-inline mono-figure"
            />
            <button
              type="button"
              aria-label="Hari berikutnya"
              title="Hari berikutnya"
              onClick={() => setDate((prev) => shiftISODate(prev, 1))}
              className="btn-secondary btn-sm min-w-[36px] px-2.5"
            >
              &rsaquo;
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingSession({ date, startTime: '16:00', endTime: '17:30' })
              setModalOpen(true)
            }}
            className="btn-primary whitespace-nowrap"
          >
            + Tambah Sesi
          </button>
          <ActionMenu
            label="Lainnya"
            items={[
              {
                label: 'Catat Tentor Izin',
                onClick: () => setLeaveModalOpen(true)
              },
              {
                label: uploading ? 'Mengupload…' : 'Upload Jadwal Harian',
                disabled: uploading,
                onClick: () => void handleUploadDaily()
              },
              {
                label: 'Cetak Jadwal',
                dividerBefore: true,
                onClick: () => window.print()
              }
            ]}
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="no-print flex flex-wrap items-center justify-between gap-2 rounded-input border border-danger-rule bg-danger-soft px-4 py-2.5 text-sm text-danger-ink"
        >
          <span>{error}</span>
          <button type="button" onClick={() => void loadDayData()} className="btn-danger btn-sm">
            Muat Ulang
          </button>
        </div>
      )}
      {warnNotice && (
        <div
          role="status"
          aria-live="polite"
          className="no-print rounded-input border border-warn-rule bg-warn-soft px-4 py-2.5 text-sm text-warn-ink"
        >
          {warnNotice}
        </div>
      )}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="no-print rounded-input border border-ok-rule bg-ok-soft px-4 py-2.5 text-sm text-ok-ink"
        >
          {notice}
        </div>
      )}

      {combinedAlerts.length > 0 && (
        <section
          role="alert"
          aria-label="Peringatan hari H"
          className={`no-print rounded-card border p-4 ${
            hasHardConflict
              ? 'border-danger-rule bg-danger-soft text-danger-ink'
              : 'border-warn-rule bg-warn-soft text-warn-ink'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className={`text-base font-bold ${hasHardConflict ? 'text-danger-ink' : 'text-ink'}`}>
                Perhatian Hari H: {combinedAlerts.length} Sesi Perlu Penyesuaian
              </h2>
              <p className="mt-0.5 text-xs opacity-90">
                Selesaikan bentrok atau tentor izin sebelum mengirim jadwal via WhatsApp.
              </p>
            </div>
            {leaveConflicts.length > 0 && (
              <button
                type="button"
                onClick={() => setLeaveModalOpen(true)}
                className="btn-secondary btn-sm whitespace-nowrap"
              >
                Kelola Daftar Izin
              </button>
            )}
          </div>
          <div className={`mt-3 divide-y ${hasHardConflict ? 'divide-danger-rule' : 'divide-warn-rule'}`}>
            {visibleAlerts.map(({ key, session: s, detail }) => (
              <div
                key={key}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs first:pt-0 last:pb-0"
              >
                <div>
                  <span className="mono-figure font-medium text-ink">
                    {s.startTime}-{s.endTime}
                  </span>{' '}
                  · {s.className} ({s.subjectCode}) · <span className="font-semibold text-ink">{s.tutorName}</span> —{' '}
                  {detail}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingSession(s)
                    setModalOpen(true)
                  }}
                  className={`${hasHardConflict ? 'btn-danger' : 'btn-secondary'} btn-sm shrink-0 whitespace-nowrap`}
                >
                  Ganti Tentor / Jam
                </button>
              </div>
            ))}
          </div>
          {combinedAlerts.length > 3 && (
            <button
              type="button"
              onClick={() => setAlertsExpanded((prev) => !prev)}
              className="mt-2 min-h-[28px] text-xs font-semibold underline underline-offset-2"
            >
              {alertsExpanded ? 'Ringkas' : `Tampilkan semua (${combinedAlerts.length})`}
            </button>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Daily Agenda Ledger */}
        <div className="lg:col-span-7">
          {loading ? (
            <TableSkeleton rows={4} />
          ) : (
            <section className="surface-panel">
              <div className="border-b border-rule px-5 py-3.5">
                <h2 className="text-base font-bold text-ink">
                  Agenda Tanggal <span className="mono-figure">{date}</span> ({sessions.length} sesi)
                </h2>
              </div>

              {sessions.length === 0 ? (
                <div className="space-y-3 p-8 text-center">
                  <p className="text-sm text-muted">Tidak ada sesi belajar pada tanggal {date}.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSession({ date, startTime: '16:00', endTime: '17:30' })
                      setModalOpen(true)
                    }}
                    className="btn-secondary btn-sm"
                  >
                    + Tambah Sesi Tanggal Ini
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-rule">
                  {sessions.map((s) => {
                    const hasExceptionStatus =
                      s.executionStatus === 'COMPLETED' ||
                      s.executionStatus === 'CANCELLED' ||
                      s.executionStatus === 'RESCHEDULED'
                    const hasBadges =
                      hasExceptionStatus || s.tutorOnLeave || s.kebumenConflictLevel !== 'NONE'

                    return (
                      <div
                        key={s.id}
                        className={`flex flex-col gap-2.5 px-5 py-3.5 transition-colors duration-[var(--dur-micro)] sm:flex-row sm:items-center sm:justify-between ${
                          s.tutorOnLeave ? 'bg-warn-soft/50 hover:bg-warn-soft/80' : 'hover:bg-paper'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                            <span className="mono-figure text-sm font-medium text-ink">
                              {s.startTime} - {s.endTime}
                            </span>
                            <span className="text-sm font-medium text-ink">
                              {s.className} · {s.subjectCode}
                            </span>
                            <span className="text-xs text-muted">Ruang {s.roomName}</span>
                          </div>
                          <p className="text-xs text-muted">
                            Tentor: <span className="font-medium text-ink">{s.tutorName}</span> (
                            {s.tutorEmploymentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'})
                            {s.notes ? ` · ${s.notes}` : ''}
                          </p>
                          {hasBadges && (
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {hasExceptionStatus && (
                                <StatusBadge
                                  label={
                                    s.executionStatus === 'COMPLETED'
                                      ? 'Terlaksana'
                                      : s.executionStatus === 'CANCELLED'
                                        ? 'Dibatalkan'
                                        : 'Dijadwal Ulang'
                                  }
                                  tone={
                                    s.executionStatus === 'COMPLETED'
                                      ? 'success'
                                      : s.executionStatus === 'CANCELLED'
                                        ? 'neutral'
                                        : 'brand'
                                  }
                                />
                              )}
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
                                <StatusBadge label="Bentrok Kebumen" tone="danger" />
                              )}
                              {s.kebumenConflictLevel === 'BUFFER_WARNING' && (
                                <StatusBadge label="Jeda Panjang" tone="warning" />
                              )}
                            </div>
                          )}
                        </div>
                        <div className="no-print flex shrink-0 flex-wrap items-center gap-1">
                          {s.executionStatus === 'PLANNED' && (
                            <button
                              type="button"
                              disabled={completingId === s.id}
                              onClick={() => void handleQuickComplete(s)}
                              className="btn-ghost btn-sm whitespace-nowrap"
                            >
                              {completingId === s.id ? 'Menyimpan…' : 'Selesai'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSession(s)
                              setModalOpen(true)
                            }}
                            className="btn-ghost btn-sm whitespace-nowrap"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(s)}
                            className="btn-ghost-danger"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Share WhatsApp Personal Panel */}
        <section className="no-print surface-panel lg:col-span-5">
          <div className="border-b border-rule px-5 py-3.5">
            <h2 className="text-base font-bold text-ink">Share WhatsApp Personal</h2>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <SegmentedTabs
                idPrefix={`${baseId}-share`}
                ariaLabel="Penerima WhatsApp"
                activeId={shareTab}
                onChange={setShareTab}
                tabs={[
                  { id: 'TUTOR', label: `Tentor (${tutorShareCount})` },
                  { id: 'CLASS', label: `Kelas (${classShareCount})` }
                ]}
              />
              <label
                className="flex min-h-[36px] cursor-pointer items-center gap-2 px-1 text-xs text-ink-2"
                title="Tambahkan label pembaruan jadwal pada pesan WhatsApp"
              >
                <input
                  type="checkbox"
                  checked={isUpdateNotice}
                  onChange={(e) => setIsUpdateNotice(e.target.checked)}
                  className="h-4 w-4 rounded border-muted accent-accent"
                />
                <span>Tandai Update Jadwal</span>
              </label>
            </div>
          </div>

          {hardConflicts.length > 0 && (
            <div role="alert" className="mx-5 mt-4 rounded-input border border-danger-rule bg-danger-soft px-3 py-2 text-xs text-danger-ink">
              Tombol kirim WhatsApp ditahan sementara karena masih ada bentrok Cabang Kebumen.
            </div>
          )}

          {hardConflicts.length === 0 && leaveConflicts.length > 0 && (
            <div role="status" aria-live="polite" className="mx-5 mt-4 rounded-input border border-warn-rule bg-warn-soft px-3 py-2 text-xs text-warn-ink">
              Ada {leaveConflicts.length} sesi dengan tentor berstatus izin. Penerima terkait akan meminta konfirmasi sebelum dikirim.
            </div>
          )}

          <div
            id={`${baseId}-share-panel-${shareTab}`}
            role="tabpanel"
            aria-labelledby={`${baseId}-share-tab-${shareTab}`}
          >
            {filteredShares.length === 0 ? (
              <p className="p-6 text-center text-xs text-muted">Tidak ada penerima aktif pada tanggal {date}.</p>
            ) : (
              <div className="max-h-[560px] divide-y divide-rule overflow-y-auto">
                {filteredShares.map((item) => {
                  const key = `${item.recipientType}-${item.recipientId}`
                  const missingPhone = !item.phoneWa.trim()
                  const isExpanded = expandedShareKey === key
                  const affectedByLeave = isShareAffectedByLeave(item)

                  return (
                    <article key={key} className="space-y-2.5 px-5 py-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-ink">{item.recipientName}</p>
                          <p className="mono-figure mt-0.5 text-xs text-muted">
                            {item.sessionCount} sesi · {item.phoneWa || 'WA belum diisi'}
                            {affectedByLeave ? ' · Ada tentor izin' : ''}
                          </p>
                        </div>
                        {item.status === 'PENDING' ? (
                          <StatusBadge label="Menunggu" tone="warning" />
                        ) : (
                          <span className="dose-stamp">{item.status === 'SENT' ? 'Terkirim' : 'Disalin'}</span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={hardConflicts.length > 0 || missingPhone}
                          title={
                            missingPhone ? 'Nomor WhatsApp penerima belum diisi di Master Data' : undefined
                          }
                          onClick={() => handleOpenWhatsApp(item)}
                          className="btn-soft btn-sm whitespace-nowrap"
                        >
                          Kirim WA
                        </button>
                        <button
                          type="button"
                          disabled={hardConflicts.length > 0}
                          onClick={() => handleCopyMessage(item)}
                          className="btn-secondary btn-sm whitespace-nowrap"
                        >
                          Salin
                        </button>
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() => setExpandedShareKey(isExpanded ? null : key)}
                          className="btn-ghost btn-sm whitespace-nowrap"
                        >
                          {isExpanded ? 'Tutup pesan' : 'Lihat pesan'}
                        </button>
                      </div>

                      {isExpanded && (
                        <pre className="whitespace-pre-wrap rounded-input border border-rule bg-paper p-3 font-body text-xs leading-relaxed text-ink-2">
                          {item.messageBody}
                        </pre>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      <SessionModal
        open={modalOpen}
        initialSession={editingSession}
        classes={classes}
        subjects={subjects}
        rooms={rooms}
        onClose={() => setModalOpen(false)}
        onSaved={() => void loadDayData()}
      />

      <TutorLeaveModal
        open={leaveModalOpen}
        defaultDate={date}
        filterScope={date}
        tutors={tutors}
        onClose={() => setLeaveModalOpen(false)}
        onChanged={() => void loadDayData()}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Hapus Sesi Jadwal?"
        description={
          pendingDelete
            ? `Sesi ${pendingDelete.className} (${pendingDelete.subjectCode}) pada ${pendingDelete.date} pukul ${pendingDelete.startTime}-${pendingDelete.endTime} akan dihapus dari jadwal.`
            : ''
        }
        confirmLabel="Hapus Sesi"
        busy={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDeleteSession}
      />

      <ConfirmDialog
        open={Boolean(pendingLeaveShare)}
        tone="primary"
        title="Sesi Masih Melibatkan Tentor Izin"
        description={
          pendingLeaveShare
            ? `Jadwal untuk ${pendingLeaveShare.item.recipientName} masih memiliki sesi dengan tentor berstatus izin. Apakah Anda yakin tetap ingin ${
                pendingLeaveShare.action === 'WA' ? 'membuka WhatsApp' : 'menyalin pesan'
              } sekarang?`
            : ''
        }
        confirmLabel={pendingLeaveShare?.action === 'WA' ? 'Tetap Buka WhatsApp' : 'Tetap Salin Pesan'}
        onCancel={() => setPendingLeaveShare(null)}
        onConfirm={confirmLeaveShare}
      />
    </div>
  )
}
