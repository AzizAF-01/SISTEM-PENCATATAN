import { useCallback, useEffect, useId, useState } from 'react'
import { getAppAPI } from '../api/client'
import type {
  ClassGroup,
  DailyShareItem,
  RequestImpactPreview,
  Room,
  StudentRequest,
  Subject,
  TutorCandidate
} from '../types'
import { StatusBadge } from '../components/StatusBadge'
import { ActionMenu } from '../components/ActionMenu'
import { SegmentedTabs } from '../components/SegmentedTabs'
import { Modal } from '../components/Modal'
import { TableSkeleton } from '../components/Skeleton'

interface RequestsPageProps {
  defaultDate?: string
}

type StatusFilter = 'ALL' | 'PENDING' | 'DONE'

const DEFAULT_REJECT_REASON = 'Slot/kuota belum memungkinkan pada tanggal tersebut'

export function RequestsPage({ defaultDate = '2026-12-20' }: RequestsPageProps) {
  const baseId = useId()
  const [requests, setRequests] = useState<StudentRequest[]>([])
  const [classes, setClasses] = useState<ClassGroup[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  // Create request modal
  const [createOpen, setCreateOpen] = useState(false)
  const [createError, setCreateError] = useState('')
  const [classGroupId, setClassGroupId] = useState(0)
  const [requesterName, setRequesterName] = useState('')
  const [requestType, setRequestType] = useState<'SUBJECT_REQUEST' | 'RESCHEDULE'>('SUBJECT_REQUEST')
  const [requestedSubjectId, setRequestedSubjectId] = useState(0)
  const [preferredDate, setPreferredDate] = useState(defaultDate)
  const [preferredStartTime, setPreferredStartTime] = useState('16:00')
  const [preferredEndTime, setPreferredEndTime] = useState('17:30')
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [importingCsv, setImportingCsv] = useState(false)

  // Broadcast ask modal
  const [askOpen, setAskOpen] = useState(false)
  const [askError, setAskError] = useState('')
  const [askClassId, setAskClassId] = useState(0)
  const [askMessage, setAskMessage] = useState<DailyShareItem | null>(null)
  const [askLoading, setAskLoading] = useState(false)

  // Impact preview / approval modal
  const [activeReq, setActiveReq] = useState<StudentRequest | null>(null)
  const [preview, setPreview] = useState<RequestImpactPreview | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState('')
  const [liveTutors, setLiveTutors] = useState<TutorCandidate[]>([])
  const [rankLoading, setRankLoading] = useState(false)
  const [selectedTutorId, setSelectedTutorId] = useState(0)
  const [selectedRoomId, setSelectedRoomId] = useState(0)
  const [approveDate, setApproveDate] = useState('')
  const [approveStart, setApproveStart] = useState('')
  const [approveEnd, setApproveEnd] = useState('')
  const [decisionNote, setDecisionNote] = useState('')
  const [approving, setApproving] = useState(false)
  const [approveError, setApproveError] = useState('')

  // Rejection confirmation modal
  const [rejectTarget, setRejectTarget] = useState<StudentRequest | null>(null)
  const [rejectReason, setRejectReason] = useState(DEFAULT_REJECT_REASON)
  const [rejecting, setRejecting] = useState(false)
  const [rejectError, setRejectError] = useState('')

  useEffect(() => {
    setPreferredDate(defaultDate)
  }, [defaultDate])

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const api = getAppAPI()
      const [reqs, cls, subs, rms] = await Promise.all([
        api.GetRequests(),
        api.GetClasses(),
        api.GetSubjects(),
        api.GetRooms()
      ])
      setRequests(reqs || [])
      setClasses(cls || [])
      setSubjects(subs || [])
      setRooms(rms || [])
      if (classGroupId === 0 && cls && cls.length > 0) {
        setClassGroupId(cls[0].id)
        setAskClassId(cls[0].id)
      }
      if (requestedSubjectId === 0 && subs && subs.length > 0) {
        setRequestedSubjectId(subs[0].id)
      }
      if (selectedRoomId === 0 && rms && rms.length > 0) {
        setSelectedRoomId(rms[0].id)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat request siswa.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const generateAskForClass = useCallback(async (cid: number) => {
    if (!cid) return
    setAskError('')
    setAskLoading(true)
    try {
      const item = await getAppAPI().GetAskRequestMessage(cid)
      setAskMessage(item)
    } catch (err) {
      setAskError(err instanceof Error ? err.message : 'Gagal membuat pesan tanya request.')
    } finally {
      setAskLoading(false)
    }
  }, [])

  useEffect(() => {
    if (askOpen && askClassId > 0) {
      void generateAskForClass(askClassId)
    }
  }, [askOpen, askClassId, generateAskForClass])

  // Refresh tutor availability whenever approveDate/Start/End changes in the approval modal
  useEffect(() => {
    if (!activeReq || !preview || !approveDate || !approveStart || !approveEnd || approveStart >= approveEnd) {
      return
    }
    let cancelled = false
    const refreshTutors = async () => {
      setRankLoading(true)
      try {
        const list = await getAppAPI().RankTutorsForSlot(
          activeReq.requestedSubjectId || 0,
          approveDate,
          approveStart,
          approveEnd,
          activeReq.targetSessionId || 0
        )
        if (cancelled) return
        const safe = list || []
        setLiveTutors(safe)
        setSelectedTutorId((prev) => {
          const stillAvail = safe.find((t) => t.tutorId === prev && t.available)
          if (stillAvail) return prev
          const firstAvail = safe.find((t) => t.available) || safe[0]
          return firstAvail?.tutorId || 0
        })
      } catch {
        // Fallback to preview.suggestedTutors if live rank fails
      } finally {
        if (!cancelled) setRankLoading(false)
      }
    }
    void refreshTutors()
    return () => {
      cancelled = true
    }
  }, [activeReq, preview, approveDate, approveStart, approveEnd])

  const openCreateModal = () => {
    setCreateError('')
    setCreateOpen(true)
  }

  const closeCreateModal = () => {
    if (submitting) return
    setCreateOpen(false)
    setCreateError('')
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreateError('')
    setError('')
    setNotice('')

    if (classGroupId <= 0) {
      setCreateError('Pilih kelas terlebih dahulu sebelum menyimpan request.')
      return
    }
    if (!requesterName.trim()) {
      setCreateError('Nama pemohon atau perwakilan kelas wajib diisi.')
      return
    }
    if (!preferredDate) {
      setCreateError('Tanggal usulan wajib diisi.')
      return
    }
    if (!preferredStartTime || !preferredEndTime || preferredStartTime >= preferredEndTime) {
      setCreateError('Jam selesai usulan harus lebih besar dari jam mulai.')
      return
    }
    if (requestType === 'SUBJECT_REQUEST' && requestedSubjectId <= 0) {
      setCreateError('Pilih mata pelajaran yang diminta terlebih dahulu.')
      return
    }

    setSubmitting(true)
    try {
      await getAppAPI().CreateRequest({
        classGroupId,
        requesterName: requesterName.trim(),
        requestType,
        requestedSubjectId: requestType === 'SUBJECT_REQUEST' ? requestedSubjectId : 0,
        preferredDate,
        preferredStartTime,
        preferredEndTime,
        reason: reason.trim()
      })
      setRequesterName('')
      setReason('')
      setCreateOpen(false)
      setNotice('Request siswa berhasil dicatat.')
      await load()
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Gagal mencatat request.')
    } finally {
      setSubmitting(false)
    }
  }

  const openAskModal = () => {
    setAskError('')
    setAskOpen(true)
  }

  const closeAskModal = () => {
    setAskOpen(false)
    setAskError('')
  }

  const handleImportCSV = async () => {
    setError('')
    setNotice('')
    setImportingCsv(true)
    try {
      const res = await getAppAPI().ImportRequestsCSVDialog()
      if (res.importedCount > 0 || res.skippedCount > 0) {
        setNotice(`Impor CSV selesai: ${res.importedCount} request masuk, ${res.skippedCount} dilewati.`)
        await load()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengimpor CSV request.')
    } finally {
      setImportingCsv(false)
    }
  }

  const openApprovePreview = async (req: StudentRequest) => {
    setActiveReq(req)
    setPreview(null)
    setLiveTutors([])
    setPreviewError('')
    setApproveError('')
    setPreviewLoading(true)
    setApproveDate(req.preferredDate || defaultDate || '2026-12-20')
    setApproveStart(req.preferredStartTime || '16:00')
    setApproveEnd(req.preferredEndTime || '17:30')
    setDecisionNote('')
    try {
      const pv = await getAppAPI().PreviewRequestImpact(req.id)
      setPreview(pv)
      setLiveTutors(pv.suggestedTutors || [])
      const firstAvail = pv.suggestedTutors?.find((t) => t.available) || pv.suggestedTutors?.[0]
      setSelectedTutorId(firstAvail?.tutorId || 0)
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : 'Gagal menganalisis dampak request.')
    } finally {
      setPreviewLoading(false)
    }
  }

  const closeApproveModal = () => {
    if (approving) return
    setActiveReq(null)
    setPreview(null)
    setLiveTutors([])
    setPreviewError('')
    setApproveError('')
  }

  const handleApprove = async () => {
    if (!activeReq) return
    setApproveError('')

    if (!approveDate) {
      setApproveError('Tanggal penerapan jadwal wajib diisi.')
      return
    }
    if (!approveStart || !approveEnd || approveStart >= approveEnd) {
      setApproveError('Jam selesai harus lebih besar dari jam mulai.')
      return
    }
    if (selectedTutorId <= 0) {
      setApproveError('Pilih tentor yang tersedia terlebih dahulu.')
      return
    }
    if (selectedRoomId <= 0) {
      setApproveError('Pilih ruangan belajar terlebih dahulu.')
      return
    }

    setApproving(true)
    try {
      const res = await getAppAPI().ApproveRequest(
        activeReq.id,
        selectedTutorId,
        selectedRoomId,
        approveDate,
        approveStart,
        approveEnd,
        decisionNote.trim() || 'Disetujui dan diterapkan ke jadwal'
      )
      if (!res.allowed) {
        setApproveError(res.hardErrors?.join('; ') || 'Gagal menerapkan request karena bentrok jadwal.')
        return
      }
      setActiveReq(null)
      setPreview(null)
      setApproveError('')
      setNotice('Request disetujui dan langsung diterapkan ke jadwal.')
      await load()
    } catch (err) {
      setApproveError(err instanceof Error ? err.message : 'Gagal menyetujui request.')
    } finally {
      setApproving(false)
    }
  }

  const openRejectModal = (req: StudentRequest) => {
    setRejectTarget(req)
    setRejectReason(DEFAULT_REJECT_REASON)
    setRejectError('')
  }

  const closeRejectModal = () => {
    if (rejecting) return
    setRejectTarget(null)
    setRejectError('')
  }

  const confirmReject = async () => {
    if (!rejectTarget) return
    if (!rejectReason.trim()) {
      setRejectError('Alasan penolakan wajib diisi agar tercatat jelas.')
      return
    }
    setRejecting(true)
    setRejectError('')
    setError('')
    try {
      await getAppAPI().RejectRequest(rejectTarget.id, rejectReason.trim())
      setRejectTarget(null)
      setNotice('Request siswa berhasil ditolak.')
      await load()
    } catch (err) {
      setRejectError(err instanceof Error ? err.message : 'Gagal menolak request siswa.')
    } finally {
      setRejecting(false)
    }
  }

  const pendingCount = requests.filter((r) => r.status === 'PENDING').length
  const filteredRequests = requests.filter((r) => {
    if (statusFilter === 'PENDING') return r.status === 'PENDING'
    if (statusFilter === 'DONE') return r.status !== 'PENDING'
    return true
  })

  const tutorChoices = liveTutors.length > 0 ? liveTutors : preview?.suggestedTutors || []

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-ink">Request Siswa</h1>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={openCreateModal} className="btn-primary whitespace-nowrap">
            + Catat Request
          </button>
          <button type="button" onClick={openAskModal} className="btn-secondary whitespace-nowrap">
            Tanya Request WA
          </button>
          <ActionMenu
            label="Lainnya"
            items={[
              {
                label: importingCsv ? 'Mengimpor CSV…' : 'Impor CSV (Google Form)',
                disabled: importingCsv,
                onClick: () => void handleImportCSV()
              }
            ]}
          />
        </div>
      </div>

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
        <TableSkeleton rows={5} />
      ) : (
        <section className="surface-panel">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-3.5">
            <h2 className="text-base font-bold text-ink">Antrean Request ({filteredRequests.length})</h2>
            <SegmentedTabs
              idPrefix={`${baseId}-status`}
              ariaLabel="Filter status request"
              activeId={statusFilter}
              onChange={setStatusFilter}
              tabs={[
                { id: 'ALL', label: `Semua (${requests.length})` },
                { id: 'PENDING', label: `Menunggu (${pendingCount})` },
                { id: 'DONE', label: `Selesai (${requests.length - pendingCount})` }
              ]}
            />
          </div>

          <div
            id={`${baseId}-status-panel-${statusFilter}`}
            role="tabpanel"
            aria-labelledby={`${baseId}-status-tab-${statusFilter}`}
          >
            {filteredRequests.length === 0 ? (
              <div className="space-y-3 p-8 text-center">
                <p className="text-sm text-muted">
                  {requests.length === 0
                    ? 'Belum ada request siswa yang dicatat.'
                    : 'Tidak ada request pada filter ini.'}
                </p>
                {requests.length === 0 && (
                  <button type="button" onClick={openCreateModal} className="btn-secondary btn-sm">
                    + Catat Request
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-rule">
                {filteredRequests.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 transition-colors duration-[var(--dur-micro)] hover:bg-paper"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-ink">{r.className}</span>
                        <span className="text-xs text-muted">
                          &middot; {r.requestType === 'SUBJECT_REQUEST' ? 'Request Mapel' : 'Ganti Jam'}
                        </span>
                        <StatusBadge
                          label={
                            r.status === 'PENDING' ? 'Menunggu' : r.status === 'APPROVED' ? 'Disetujui' : 'Ditolak'
                          }
                          tone={r.status === 'PENDING' ? 'warning' : r.status === 'APPROVED' ? 'success' : 'neutral'}
                        />
                      </div>
                      <p className="text-xs text-ink">
                        Pemohon: <span className="font-medium">{r.requesterName}</span> &middot; Usulan:{' '}
                        <span className="mono-figure font-medium">
                          {r.preferredDate} {r.preferredStartTime}-{r.preferredEndTime}
                        </span>
                        {r.requestedSubjectName ? ` · Mapel: ${r.requestedSubjectName}` : ''}
                      </p>
                      <p className="text-xs text-muted">Alasan: {r.reason || '-'}</p>
                      {r.decisionNote && (
                        <p className={`text-xs ${r.status === 'REJECTED' ? 'text-danger-ink' : 'text-ok-ink'}`}>
                          Keputusan: {r.decisionNote}
                        </p>
                      )}
                    </div>
                    {r.status === 'PENDING' && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void openApprovePreview(r)}
                          className="btn-soft btn-sm whitespace-nowrap"
                        >
                          Tinjau &amp; Setujui
                        </button>
                        <button
                          type="button"
                          onClick={() => openRejectModal(r)}
                          className="btn-ghost-danger"
                        >
                          Tolak
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Create Request Modal */}
      <Modal
        open={createOpen}
        onClose={closeCreateModal}
        preventClose={submitting}
        title="Catat Request Siswa Baru"
        subtitle="Simpan usulan mapel atau ganti jam dari siswa untuk ditinjau dampaknya."
        maxWidth="max-w-lg"
      >
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-3.5">
          {createError && (
            <div role="alert" className="rounded-input border border-danger-rule bg-danger-soft p-3 text-xs text-danger-ink">
              {createError}
            </div>
          )}
          <div>
            <label htmlFor={`${baseId}-req-cls`} className="mb-1 block text-xs font-medium text-muted">
              Kelas
            </label>
            <select
              id={`${baseId}-req-cls`}
              value={classGroupId}
              disabled={classes.length === 0}
              onChange={(e) => {
                setClassGroupId(Number(e.target.value))
                if (createError) setCreateError('')
              }}
              className="field"
            >
              {classes.length === 0 ? (
                <option value={0}>Belum ada kelas (isi di Master Data)</option>
              ) : (
                classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))
              )}
            </select>
          </div>
          <div>
            <label htmlFor={`${baseId}-req-name`} className="mb-1 block text-xs font-medium text-muted">
              Nama Pemohon / Perwakilan
            </label>
            <input
              id={`${baseId}-req-name`}
              type="text"
              required
              value={requesterName}
              onChange={(e) => {
                setRequesterName(e.target.value)
                if (createError) setCreateError('')
              }}
              placeholder="Contoh: Nadia (Perwakilan UTBK-1)"
              className="field"
            />
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label htmlFor={`${baseId}-req-type`} className="mb-1 block text-xs font-medium text-muted">
                Jenis Request
              </label>
              <select
                id={`${baseId}-req-type`}
                value={requestType}
                onChange={(e) => setRequestType(e.target.value as typeof requestType)}
                className="field"
              >
                <option value="SUBJECT_REQUEST">Request Mapel</option>
                <option value="RESCHEDULE">Minta Ganti Jam</option>
              </select>
            </div>
            {requestType === 'SUBJECT_REQUEST' && (
              <div>
                <label htmlFor={`${baseId}-req-sub`} className="mb-1 block text-xs font-medium text-muted">
                  Mapel yang Diminta
                </label>
                <select
                  id={`${baseId}-req-sub`}
                  value={requestedSubjectId}
                  disabled={subjects.length === 0}
                  onChange={(e) => setRequestedSubjectId(Number(e.target.value))}
                  className="field"
                >
                  {subjects.length === 0 ? (
                    <option value={0}>Belum ada mapel</option>
                  ) : (
                    subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} - {s.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div>
              <label htmlFor={`${baseId}-req-date`} className="mb-1 block text-xs font-medium text-muted">
                Tanggal Usulan
              </label>
              <input
                id={`${baseId}-req-date`}
                type="date"
                value={preferredDate}
                onChange={(e) => {
                  setPreferredDate(e.target.value)
                  if (createError) setCreateError('')
                }}
                className="field mono-figure text-xs"
              />
            </div>
            <div>
              <label htmlFor={`${baseId}-req-start`} className="mb-1 block text-xs font-medium text-muted">
                Mulai
              </label>
              <input
                id={`${baseId}-req-start`}
                type="time"
                value={preferredStartTime}
                onChange={(e) => {
                  setPreferredStartTime(e.target.value)
                  if (createError) setCreateError('')
                }}
                className="field mono-figure text-xs"
              />
            </div>
            <div>
              <label htmlFor={`${baseId}-req-end`} className="mb-1 block text-xs font-medium text-muted">
                Selesai
              </label>
              <input
                id={`${baseId}-req-end`}
                type="time"
                value={preferredEndTime}
                onChange={(e) => {
                  setPreferredEndTime(e.target.value)
                  if (createError) setCreateError('')
                }}
                className="field mono-figure text-xs"
              />
            </div>
          </div>
          <div>
            <label htmlFor={`${baseId}-req-reason`} className="mb-1 block text-xs font-medium text-muted">
              Alasan / Catatan
            </label>
            <textarea
              id={`${baseId}-req-reason`}
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Butuh pendalaman materi logika PM"
              className="field-textarea"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-rule pt-4">
            <button type="button" disabled={submitting} onClick={closeCreateModal} className="btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={submitting || classes.length === 0} className="btn-primary">
              {submitting ? 'Menyimpan…' : 'Simpan Request'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Ask Request WA Modal */}
      <Modal
        open={askOpen}
        onClose={closeAskModal}
        title="Tanya Request ke Perwakilan Kelas"
        subtitle="Pilih kelas untuk langsung menyiapkan pesan WhatsApp penjaringan request."
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          {askError && (
            <div role="alert" className="rounded-input border border-danger-rule bg-danger-soft p-3 text-xs text-danger-ink">
              {askError}
            </div>
          )}
          <div>
            <label htmlFor={`${baseId}-ask-cls`} className="mb-1 block text-xs font-medium text-muted">
              Pilih Kelas
            </label>
            <select
              id={`${baseId}-ask-cls`}
              value={askClassId}
              disabled={classes.length === 0}
              onChange={(e) => setAskClassId(Number(e.target.value))}
              className="field"
            >
              {classes.length === 0 ? (
                <option value={0}>Belum ada kelas</option>
              ) : (
                classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.classRepName || 'Perwakilan'})
                  </option>
                ))
              )}
            </select>
          </div>

          {askLoading ? (
            <p className="text-xs text-muted">Menyiapkan template pesan WhatsApp…</p>
          ) : askMessage && (
            <div className="space-y-3 rounded-input border border-rule bg-paper p-3.5">
              <pre className="whitespace-pre-wrap font-body text-xs leading-relaxed text-ink">
                {askMessage.messageBody}
              </pre>
              <div className="flex flex-wrap items-center gap-2 border-t border-rule pt-3">
                <button
                  type="button"
                  disabled={!askMessage.phoneWa.trim()}
                  title={
                    !askMessage.phoneWa.trim()
                      ? 'Nomor WhatsApp perwakilan kelas belum diisi di Master Data'
                      : undefined
                  }
                  onClick={async () => {
                    setAskError('')
                    try {
                      await getAppAPI().OpenWhatsAppURL(askMessage.whatsAppUrl)
                      setNotice(`Membuka WhatsApp Desktop untuk ${askMessage.recipientName}.`)
                    } catch (err) {
                      setAskError(err instanceof Error ? err.message : 'Gagal membuka WhatsApp Desktop.')
                    }
                  }}
                  className="btn-soft btn-sm whitespace-nowrap"
                >
                  Buka WhatsApp Desktop
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setAskError('')
                    try {
                      await navigator.clipboard.writeText(askMessage.messageBody)
                      setNotice('Pesan tanya request disalin ke clipboard.')
                    } catch (err) {
                      setAskError(err instanceof Error ? err.message : 'Gagal menyalin pesan ke clipboard.')
                    }
                  }}
                  className="btn-secondary btn-sm whitespace-nowrap"
                >
                  Salin Pesan
                </button>
                {!askMessage.phoneWa.trim() && (
                  <span className="text-xs text-muted">(Nomor WA perwakilan belum diisi)</span>
                )}
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Approval Modal */}
      <Modal
        open={Boolean(activeReq)}
        onClose={closeApproveModal}
        preventClose={approving}
        title="Tinjau Dampak & Terapkan Request"
        subtitle={activeReq ? `${activeReq.className} - ${activeReq.requesterName}` : ''}
      >
        {previewLoading ? (
          <div className="space-y-4 py-2 text-sm text-muted">
            <p>Memeriksa dampak aturan 3x/minggu, kuota mapel, dan ketersediaan tentor bebas Kebumen…</p>
            <div className="surface-well space-y-2.5 p-4" aria-hidden="true">
              <div className="h-3.5 w-44 rounded-input bg-paper-3" />
              <div className="h-3 w-full rounded-input bg-paper-2" />
              <div className="h-3 w-5/6 rounded-input bg-paper-2" />
            </div>
          </div>
        ) : previewError ? (
          <div className="space-y-4 text-sm">
            <div role="alert" className="rounded-input border border-danger-rule bg-danger-soft p-3.5 text-danger-ink">
              <p className="font-semibold">Gagal Menganalisis Dampak Request</p>
              <p className="mt-1">{previewError}</p>
            </div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-rule pt-4">
              <button type="button" onClick={closeApproveModal} className="btn-secondary">
                Tutup
              </button>
              {activeReq && (
                <button
                  type="button"
                  onClick={() => void openApprovePreview(activeReq)}
                  className="btn-soft whitespace-nowrap"
                >
                  Coba Muat Ulang
                </button>
              )}
            </div>
          </div>
        ) : (
          preview && (
            <div className="space-y-4 text-sm">
              {approveError && (
                <div role="alert" className="rounded-input border border-danger-rule bg-danger-soft p-3.5 text-xs text-danger-ink">
                  <p className="font-semibold">Tidak Dapat Menerapkan Request:</p>
                  <p className="mt-0.5">{approveError}</p>
                </div>
              )}

              <dl className="surface-well space-y-2 p-3.5 text-xs">
                <div>
                  <dt className="font-semibold text-ink">Dampak 3x/Minggu</dt>
                  <dd className="text-ink-2">{preview.weeklyImpact}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-ink">Dampak Kuota Mapel</dt>
                  <dd className="text-ink-2">{preview.quotaImpact}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-ink">Cek Kebumen</dt>
                  <dd className="text-ink-2">{preview.kebumenCheck}</dd>
                </div>
              </dl>

              {preview.warnings && preview.warnings.length > 0 && (
                <div role="status" className="rounded-input border border-warn-rule bg-warn-soft p-3 text-xs text-warn-ink">
                  {preview.warnings.join('; ')}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div>
                  <label htmlFor={`${baseId}-app-date`} className="mb-1 block text-xs font-medium text-muted">
                    Tanggal Terapkan
                  </label>
                  <input
                    id={`${baseId}-app-date`}
                    type="date"
                    value={approveDate}
                    onChange={(e) => {
                      setApproveDate(e.target.value)
                      setApproveError('')
                    }}
                    className="field mono-figure"
                  />
                </div>
                <div>
                  <label htmlFor={`${baseId}-app-start`} className="mb-1 block text-xs font-medium text-muted">
                    Jam Mulai
                  </label>
                  <input
                    id={`${baseId}-app-start`}
                    type="time"
                    value={approveStart}
                    onChange={(e) => {
                      setApproveStart(e.target.value)
                      setApproveError('')
                    }}
                    className="field mono-figure"
                  />
                </div>
                <div>
                  <label htmlFor={`${baseId}-app-end`} className="mb-1 block text-xs font-medium text-muted">
                    Jam Selesai
                  </label>
                  <input
                    id={`${baseId}-app-end`}
                    type="time"
                    value={approveEnd}
                    onChange={(e) => {
                      setApproveEnd(e.target.value)
                      setApproveError('')
                    }}
                    className="field mono-figure"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label htmlFor={`${baseId}-app-tutor`} className="mb-1 block text-xs font-medium text-muted">
                    Pilih Tentor {rankLoading ? '(Memeriksa slot…)' : '(Prioritas Kontrak)'}
                  </label>
                  <select
                    id={`${baseId}-app-tutor`}
                    value={selectedTutorId}
                    onChange={(e) => {
                      setSelectedTutorId(Number(e.target.value))
                      setApproveError('')
                    }}
                    className="field"
                  >
                    <option value={0}>Pilih tentor…</option>
                    {tutorChoices.map((c) => (
                      <option key={c.tutorId} value={c.tutorId}>
                        [{c.employmentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'}] {c.tutorName} (
                        {c.available ? (c.onLeave ? 'Izin' : 'Aman') : 'Bentrok'})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor={`${baseId}-app-room`} className="mb-1 block text-xs font-medium text-muted">
                    Ruangan
                  </label>
                  <select
                    id={`${baseId}-app-room`}
                    value={selectedRoomId}
                    onChange={(e) => {
                      setSelectedRoomId(Number(e.target.value))
                      setApproveError('')
                    }}
                    className="field"
                  >
                    <option value={0}>Pilih ruangan…</option>
                    {rooms.map((rm) => (
                      <option key={rm.id} value={rm.id}>
                        {rm.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor={`${baseId}-app-note`} className="mb-1 block text-xs font-medium text-muted">
                  Catatan Persetujuan
                </label>
                <input
                  id={`${baseId}-app-note`}
                  type="text"
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder="Contoh: Disetujui, jadwal sudah masuk agenda"
                  className="field"
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t border-rule pt-4">
                <button type="button" disabled={approving} onClick={closeApproveModal} className="btn-secondary">
                  Batal
                </button>
                <button
                  type="button"
                  disabled={approving}
                  onClick={() => void handleApprove()}
                  className="btn-primary whitespace-nowrap"
                >
                  {approving ? 'Menyetujui…' : 'Setujui & Terapkan ke Jadwal'}
                </button>
              </div>
            </div>
          )
        )}
      </Modal>

      {/* Rejection Confirmation Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={closeRejectModal}
        preventClose={rejecting}
        title="Tolak Request Siswa?"
        subtitle={rejectTarget ? `${rejectTarget.className} - ${rejectTarget.requesterName}` : ''}
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-sm">
          {rejectError && (
            <div role="alert" className="rounded-input border border-danger-rule bg-danger-soft p-3 text-xs text-danger-ink">
              {rejectError}
            </div>
          )}
          <p className="text-ink-2">
            Request akan ditandai <span className="font-semibold text-ink">Ditolak</span> beserta alasan berikut agar mudah dijelaskan ke perwakilan kelas.
          </p>
          <div>
            <label htmlFor={`${baseId}-rej-reason`} className="mb-1 block text-xs font-medium text-muted">
              Alasan Penolakan
            </label>
            <textarea
              id={`${baseId}-rej-reason`}
              rows={3}
              value={rejectReason}
              onChange={(e) => {
                setRejectReason(e.target.value)
                setRejectError('')
              }}
              className="field-textarea text-xs"
            />
          </div>
          <div className="flex flex-wrap justify-end gap-2 border-t border-rule pt-4">
            <button type="button" disabled={rejecting} onClick={closeRejectModal} className="btn-secondary">
              Batal
            </button>
            <button
              type="button"
              disabled={rejecting}
              onClick={() => void confirmReject()}
              className="confirm-danger whitespace-nowrap"
            >
              {rejecting ? 'Menolak…' : 'Tolak Request'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
