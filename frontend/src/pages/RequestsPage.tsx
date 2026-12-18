import { useEffect, useId, useState } from 'react'
import { getAppAPI } from '../api/client'
import type {
  ClassGroup,
  DailyShareItem,
  RequestImpactPreview,
  Room,
  StudentRequest,
  Subject
} from '../types'
import { StatusBadge } from '../components/StatusBadge'
import { Modal } from '../components/Modal'
import { TableSkeleton } from '../components/Skeleton'

export function RequestsPage() {
  const baseId = useId()
  const [requests, setRequests] = useState<StudentRequest[]>([])
  const [classes, setClasses] = useState<ClassGroup[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  // New request form
  const [classGroupId, setClassGroupId] = useState(0)
  const [requesterName, setRequesterName] = useState('')
  const [requestType, setRequestType] = useState<'SUBJECT_REQUEST' | 'RESCHEDULE'>('SUBJECT_REQUEST')
  const [requestedSubjectId, setRequestedSubjectId] = useState(0)
  const [preferredDate, setPreferredDate] = useState('2026-12-20')
  const [preferredStartTime, setPreferredStartTime] = useState('16:00')
  const [preferredEndTime, setPreferredEndTime] = useState('17:30')
  const [reason, setReason] = useState('')

  // Broadcast ask modal
  const [askClassId, setAskClassId] = useState(0)
  const [askMessage, setAskMessage] = useState<DailyShareItem | null>(null)

  // Impact preview / approval modal
  const [activeReq, setActiveReq] = useState<StudentRequest | null>(null)
  const [preview, setPreview] = useState<RequestImpactPreview | null>(null)
  const [selectedTutorId, setSelectedTutorId] = useState(0)
  const [selectedRoomId, setSelectedRoomId] = useState(0)
  const [approveDate, setApproveDate] = useState('')
  const [approveStart, setApproveStart] = useState('')
  const [approveEnd, setApproveEnd] = useState('')
  const [decisionNote, setDecisionNote] = useState('')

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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setNotice('')
    try {
      await getAppAPI().CreateRequest({
        classGroupId,
        requesterName,
        requestType,
        requestedSubjectId: requestType === 'SUBJECT_REQUEST' ? requestedSubjectId : 0,
        preferredDate,
        preferredStartTime,
        preferredEndTime,
        reason
      })
      setRequesterName('')
      setReason('')
      setNotice('Request siswa berhasil dicatat.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencatat request.')
    }
  }

  const handleGenerateAsk = async () => {
    if (!askClassId) return
    try {
      const item = await getAppAPI().GetAskRequestMessage(askClassId)
      setAskMessage(item)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat pesan tanya request.')
    }
  }

  const handleImportCSV = async () => {
    setError('')
    setNotice('')
    try {
      const res = await getAppAPI().ImportRequestsCSVDialog()
      if (res.importedCount > 0 || res.skippedCount > 0) {
        setNotice(`Impor CSV selesai: ${res.importedCount} request masuk, ${res.skippedCount} dilewati.`)
        await load()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengimpor CSV request.')
    }
  }

  const openApprovePreview = async (req: StudentRequest) => {
    setActiveReq(req)
    setApproveDate(req.preferredDate || '2026-12-20')
    setApproveStart(req.preferredStartTime || '16:00')
    setApproveEnd(req.preferredEndTime || '17:30')
    setDecisionNote('')
    try {
      const pv = await getAppAPI().PreviewRequestImpact(req.id)
      setPreview(pv)
      const firstAvail = pv.suggestedTutors?.find((t) => t.available) || pv.suggestedTutors?.[0]
      setSelectedTutorId(firstAvail?.tutorId || 0)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menganalisis dampak request.')
    }
  }

  const handleApprove = async () => {
    if (!activeReq) return
    setError('')
    try {
      const res = await getAppAPI().ApproveRequest(
        activeReq.id,
        selectedTutorId,
        selectedRoomId,
        approveDate,
        approveStart,
        approveEnd,
        decisionNote || 'Disetujui dan diterapkan ke jadwal'
      )
      if (!res.allowed) {
        setError(res.hardErrors?.join('; ') || 'Gagal menerapkan request karena bentrok jadwal.')
        return
      }
      setActiveReq(null)
      setPreview(null)
      setNotice('Request disetujui dan langsung diterapkan ke jadwal.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyetujui request.')
    }
  }

  const handleReject = async (id: number) => {
    await getAppAPI().RejectRequest(id, 'Slot/kuota belum memungkinkan pada tanggal tersebut')
    await load()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-ink">Penjaringan &amp; Manajemen Request Siswa</h1>
          <p className="mt-1 max-w-[65ch] text-sm text-muted">
            Tanyakan kebutuhan request mapel atau ganti jam ke kelas, catat request, dan cek dampak aturan sebelum disetujui.
          </p>
        </div>
        <button type="button" onClick={() => void handleImportCSV()} className="btn-secondary shrink-0">
          Impor CSV (Google Form)
        </button>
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

      {/* Broadcast Tanya Request Box */}
      <section className="surface-well p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-ink">Tanya Request Mapel / Ganti Jam ke Kelas</h2>
            <p className="mt-1 text-xs text-muted">
              Buat pesan siap kirim ke perwakilan kelas melalui WhatsApp Desktop atau salin ke grup kelas.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor={`${baseId}-ask-cls`} className="visually-hidden">
              Pilih kelas untuk tanya request
            </label>
            <select
              id={`${baseId}-ask-cls`}
              value={askClassId}
              onChange={(e) => setAskClassId(Number(e.target.value))}
              className="field-inline"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.classRepName || 'Perwakilan'})
                </option>
              ))}
            </select>
            <button type="button" onClick={() => void handleGenerateAsk()} className="btn-soft whitespace-nowrap">
              Siapkan Pesan Tanya Request
            </button>
          </div>
        </div>

        {askMessage && (
          <div className="dose-slip mt-4">
            <pre className="whitespace-pre-wrap font-body text-xs leading-relaxed text-ink">
              {askMessage.messageBody}
            </pre>
            <div className="dose-slip-divider" />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void getAppAPI().OpenWhatsAppURL(askMessage.whatsAppUrl)}
                className="btn-soft btn-sm"
              >
                Buka WhatsApp Desktop
              </button>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(askMessage.messageBody)
                  setNotice('Pesan tanya request disalin ke clipboard.')
                }}
                className="btn-secondary btn-sm"
              >
                Salin Pesan
              </button>
            </div>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Form Catat Request */}
        <form onSubmit={(e) => void handleCreate(e)} className="surface-well h-fit space-y-3.5 p-5">
          <h2 className="text-base font-bold text-ink">Catat Request Siswa Baru</h2>
          <div>
            <label htmlFor={`${baseId}-req-cls`} className="mb-1 block text-xs font-medium text-muted">
              Kelas
            </label>
            <select
              id={`${baseId}-req-cls`}
              value={classGroupId}
              onChange={(e) => setClassGroupId(Number(e.target.value))}
              className="field"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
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
              onChange={(e) => setRequesterName(e.target.value)}
              placeholder="Contoh: Nadia (Perwakilan UTBK-1)"
              className="field"
            />
          </div>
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
                onChange={(e) => setRequestedSubjectId(Number(e.target.value))}
                className="field"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} - {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div>
              <label htmlFor={`${baseId}-req-date`} className="mb-1 block text-xs font-medium text-muted">
                Tanggal
              </label>
              <input
                id={`${baseId}-req-date`}
                type="date"
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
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
                onChange={(e) => setPreferredStartTime(e.target.value)}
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
                onChange={(e) => setPreferredEndTime(e.target.value)}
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
          <button type="submit" className="btn-primary w-full">
            Simpan Request
          </button>
        </form>

        {/* Queue */}
        <div className="lg:col-span-2">
          {loading ? (
            <TableSkeleton rows={4} />
          ) : (
            <section className="surface-panel">
              <div className="border-b border-rule px-5 py-3.5">
                <h2 className="text-base font-bold text-ink">Antrean Request Siswa ({requests.length})</h2>
              </div>
              {requests.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted">Belum ada request siswa yang dicatat.</div>
              ) : (
                <div className="divide-y divide-rule">
                  {requests.map((r) => (
                    <div
                      key={r.id}
                      className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 transition-colors duration-[var(--dur-micro)] hover:bg-paper"
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-ink">{r.className}</span>
                          <StatusBadge
                            label={r.requestType === 'SUBJECT_REQUEST' ? 'Request Mapel' : 'Ganti Jam'}
                            tone="brand"
                          />
                          <StatusBadge
                            label={
                              r.status === 'PENDING' ? 'Menunggu' : r.status === 'APPROVED' ? 'Disetujui' : 'Ditolak'
                            }
                            tone={r.status === 'PENDING' ? 'warning' : r.status === 'APPROVED' ? 'success' : 'neutral'}
                          />
                        </div>
                        <p className="text-xs text-ink">
                          Pemohon: <span className="font-medium">{r.requesterName}</span> | Usulan:{' '}
                          <span className="mono-figure font-medium">
                            {r.preferredDate} {r.preferredStartTime}-{r.preferredEndTime}
                          </span>
                          {r.requestedSubjectName ? ` | Mapel: ${r.requestedSubjectName}` : ''}
                        </p>
                        <p className="text-xs text-muted">Alasan: {r.reason || '-'}</p>
                        {r.decisionNote && <p className="text-xs text-ok-ink">Keputusan: {r.decisionNote}</p>}
                      </div>
                      {r.status === 'PENDING' && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => void openApprovePreview(r)}
                            className="btn-soft btn-sm whitespace-nowrap"
                          >
                            Tinjau Dampak &amp; Setujui
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleReject(r.id)}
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
            </section>
          )}
        </div>
      </div>

      <Modal
        open={Boolean(activeReq)}
        onClose={() => setActiveReq(null)}
        title="Tinjau Dampak & Terapkan Request"
        subtitle={activeReq ? `${activeReq.className} - ${activeReq.requesterName}` : ''}
      >
        {preview && (
          <div className="space-y-4 text-sm">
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
              <div className="rounded-input border border-warn-rule bg-warn-soft p-3 text-xs text-warn-ink">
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
                  onChange={(e) => setApproveDate(e.target.value)}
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
                  onChange={(e) => setApproveStart(e.target.value)}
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
                  onChange={(e) => setApproveEnd(e.target.value)}
                  className="field mono-figure"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label htmlFor={`${baseId}-app-tutor`} className="mb-1 block text-xs font-medium text-muted">
                  Pilih Tentor (Prioritas Kontrak)
                </label>
                <select
                  id={`${baseId}-app-tutor`}
                  value={selectedTutorId}
                  onChange={(e) => setSelectedTutorId(Number(e.target.value))}
                  className="field"
                >
                  {(preview.suggestedTutors || []).map((c) => (
                    <option key={c.tutorId} value={c.tutorId}>
                      [{c.employmentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'}] {c.tutorName} (
                      {c.available ? 'Aman' : 'Bentrok'})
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
                  onChange={(e) => setSelectedRoomId(Number(e.target.value))}
                  className="field"
                >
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
              <button type="button" onClick={() => setActiveReq(null)} className="btn-secondary">
                Batal
              </button>
              <button type="button" onClick={() => void handleApprove()} className="btn-primary whitespace-nowrap">
                Setujui &amp; Terapkan ke Jadwal
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
