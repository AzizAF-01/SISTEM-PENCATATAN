import { useEffect, useState } from 'react'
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

export function RequestsPage() {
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink">Penjaringan & Manajemen Request Siswa</h1>
          <p className="mt-0.5 text-sm text-muted">
            Tanyakan kebutuhan request mapel atau ganti jam ke kelas, catat request, dan cek dampak aturan sebelum disetujui.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleImportCSV()}
          className="rounded border border-line bg-white px-3.5 py-1.5 text-sm font-medium text-ink hover:bg-paper"
        >
          Impor CSV (Google Form)
        </button>
      </div>

      {error && <div className="rounded border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{error}</div>}
      {notice && <div className="rounded border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{notice}</div>}

      {/* Broadcast Tanya Request Box */}
      <div className="rounded-lg border border-line bg-white p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-ink">Tanya Request Mapel / Ganti Jam ke Kelas</h2>
            <p className="text-xs text-muted">Buat pesan siap kirim ke perwakilan kelas melalui WhatsApp Desktop atau salin ke grup kelas.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={askClassId}
              onChange={(e) => setAskClassId(Number(e.target.value))}
              className="rounded border border-line bg-white px-3 py-1.5 text-sm"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.classRepName || 'Perwakilan'})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void handleGenerateAsk()}
              className="rounded bg-brand px-3.5 py-1.5 text-sm font-medium text-white hover:bg-brand-hover"
            >
              Siapkan Pesan Tanya Request
            </button>
          </div>
        </div>

        {askMessage && (
          <div className="mt-3 rounded border border-line bg-paper p-3 space-y-2">
            <pre className="whitespace-pre-wrap text-xs font-sans text-ink">{askMessage.messageBody}</pre>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void getAppAPI().OpenWhatsAppURL(askMessage.whatsAppUrl)}
                className="rounded bg-brand px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-hover"
              >
                Buka WhatsApp Desktop
              </button>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(askMessage.messageBody)
                  setNotice('Pesan tanya request disalin ke clipboard.')
                }}
                className="rounded border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper"
              >
                Salin Pesan
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Form Catat Request */}
        <form onSubmit={(e) => void handleCreate(e)} className="rounded-lg border border-line bg-white p-4 space-y-3 h-fit">
          <h2 className="text-sm font-semibold text-ink">Catat Request Siswa Baru</h2>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Kelas</label>
            <select
              value={classGroupId}
              onChange={(e) => setClassGroupId(Number(e.target.value))}
              className="w-full rounded border border-line bg-white px-3 py-2 text-sm"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Nama Pemohon / Perwakilan</label>
            <input
              type="text"
              required
              value={requesterName}
              onChange={(e) => setRequesterName(e.target.value)}
              placeholder="Contoh: Nadia (Perwakilan UTBK-1)"
              className="w-full rounded border border-line bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Jenis Request</label>
            <select
              value={requestType}
              onChange={(e) => setRequestType(e.target.value as typeof requestType)}
              className="w-full rounded border border-line bg-white px-3 py-2 text-sm"
            >
              <option value="SUBJECT_REQUEST">Request Mapel</option>
              <option value="RESCHEDULE">Minta Ganti Jam</option>
            </select>
          </div>
          {requestType === 'SUBJECT_REQUEST' && (
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Mapel yang Diminta</label>
              <select
                value={requestedSubjectId}
                onChange={(e) => setRequestedSubjectId(Number(e.target.value))}
                className="w-full rounded border border-line bg-white px-3 py-2 text-sm"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.code} - {s.name}</option>
                ))}
              </select>
            </div>
          )}
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Tanggal</label>
              <input
                type="date"
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
                className="w-full rounded border border-line bg-white px-2 py-2 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Mulai</label>
              <input
                type="time"
                value={preferredStartTime}
                onChange={(e) => setPreferredStartTime(e.target.value)}
                className="w-full rounded border border-line bg-white px-2 py-2 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Selesai</label>
              <input
                type="time"
                value={preferredEndTime}
                onChange={(e) => setPreferredEndTime(e.target.value)}
                className="w-full rounded border border-line bg-white px-2 py-2 text-xs tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Alasan / Catatan</label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Butuh pendalaman materi logika PM"
              className="w-full rounded border border-line bg-white px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover"
          >
            Simpan Request
          </button>
        </form>

        {/* Queue */}
        <div className="lg:col-span-2 rounded-lg border border-line bg-white">
          <div className="border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold text-ink">Antrean Request Siswa ({requests.length})</h2>
          </div>
          {loading ? (
            <div className="p-6 text-sm text-muted">Memuat antrean request...</div>
          ) : requests.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted">Belum ada request siswa yang dicatat.</div>
          ) : (
            <div className="divide-y divide-line">
              {requests.map((r) => (
                <div key={r.id} className="p-4 flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink">{r.className}</span>
                      <StatusBadge
                        label={r.requestType === 'SUBJECT_REQUEST' ? 'Request Mapel' : 'Ganti Jam'}
                        tone="brand"
                      />
                      <StatusBadge
                        label={r.status === 'PENDING' ? 'Menunggu' : r.status === 'APPROVED' ? 'Disetujui' : 'Ditolak'}
                        tone={r.status === 'PENDING' ? 'warning' : r.status === 'APPROVED' ? 'success' : 'neutral'}
                      />
                    </div>
                    <p className="text-xs text-ink">
                      Pemohon: <span className="font-medium">{r.requesterName}</span> | Usulan:{' '}
                      <span className="tabular-nums font-medium">{r.preferredDate} {r.preferredStartTime}-{r.preferredEndTime}</span>
                      {r.requestedSubjectName ? ` | Mapel: ${r.requestedSubjectName}` : ''}
                    </p>
                    <p className="text-xs text-muted">Alasan: {r.reason || '-'}</p>
                    {r.decisionNote && <p className="text-xs text-emerald-800">Keputusan: {r.decisionNote}</p>}
                  </div>
                  {r.status === 'PENDING' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void openApprovePreview(r)}
                        className="rounded bg-brand px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-hover"
                      >
                        Tinjau Dampak & Setujui
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleReject(r.id)}
                        className="rounded border border-line bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-paper"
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
      </div>

      <Modal
        open={Boolean(activeReq)}
        onClose={() => setActiveReq(null)}
        title="Tinjau Dampak & Terapkan Request"
        subtitle={activeReq ? `${activeReq.className} - ${activeReq.requesterName}` : ''}
      >
        {preview && (
          <div className="space-y-4 text-sm">
            <div className="rounded border border-line bg-paper p-3 space-y-1.5 text-xs">
              <p><span className="font-semibold text-ink">Dampak 3x/Minggu:</span> {preview.weeklyImpact}</p>
              <p><span className="font-semibold text-ink">Dampak Kuota Mapel:</span> {preview.quotaImpact}</p>
              <p><span className="font-semibold text-ink">Cek Kebumen:</span> {preview.kebumenCheck}</p>
            </div>

            {preview.warnings && preview.warnings.length > 0 && (
              <div className="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                {preview.warnings.join('; ')}
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Tanggal Terapkan</label>
                <input
                  type="date"
                  value={approveDate}
                  onChange={(e) => setApproveDate(e.target.value)}
                  className="w-full rounded border border-line px-2 py-1.5 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Jam Mulai</label>
                <input
                  type="time"
                  value={approveStart}
                  onChange={(e) => setApproveStart(e.target.value)}
                  className="w-full rounded border border-line px-2 py-1.5 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Jam Selesai</label>
                <input
                  type="time"
                  value={approveEnd}
                  onChange={(e) => setApproveEnd(e.target.value)}
                  className="w-full rounded border border-line px-2 py-1.5 text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Pilih Tentor (Prioritas Kontrak)</label>
                <select
                  value={selectedTutorId}
                  onChange={(e) => setSelectedTutorId(Number(e.target.value))}
                  className="w-full rounded border border-line px-3 py-2 text-sm"
                >
                  {(preview.suggestedTutors || []).map((c) => (
                    <option key={c.tutorId} value={c.tutorId}>
                      [{c.employmentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'}] {c.tutorName} ({c.available ? 'Aman' : 'Bentrok'})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Ruangan</label>
                <select
                  value={selectedRoomId}
                  onChange={(e) => setSelectedRoomId(Number(e.target.value))}
                  className="w-full rounded border border-line px-3 py-2 text-sm"
                >
                  {rooms.map((rm) => (
                    <option key={rm.id} value={rm.id}>{rm.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-muted mb-1">Catatan Persetujuan</label>
              <input
                type="text"
                value={decisionNote}
                onChange={(e) => setDecisionNote(e.target.value)}
                placeholder="Contoh: Disetujui, jadwal sudah masuk agenda"
                className="w-full rounded border border-line px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveReq(null)}
                className="rounded border border-line px-3 py-1.5 text-sm"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleApprove()}
                className="rounded bg-brand px-4 py-1.5 text-sm font-medium text-white hover:bg-brand-hover"
              >
                Setujui & Terapkan ke Jadwal
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
