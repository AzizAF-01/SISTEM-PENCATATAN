import { useEffect, useId, useState } from 'react'
import { getAppAPI } from '../api/client'
import type { ClassGroup, MonthlySubjectQuota, Room, Subject, Tutor } from '../types'
import { SegmentedTabs } from '../components/SegmentedTabs'
import { Modal } from '../components/Modal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { TableSkeleton } from '../components/Skeleton'

type DeleteTarget =
  | { kind: 'class'; item: ClassGroup }
  | { kind: 'quota'; item: MonthlySubjectQuota }
  | { kind: 'tutor'; item: Tutor }
  | { kind: 'subject'; item: Subject }
  | { kind: 'room'; item: Room }

interface MasterDataPageProps {
  defaultMonth?: string
}

export function MasterDataPage({ defaultMonth = '2026-12' }: MasterDataPageProps) {
  const baseId = useId()
  const [tab, setTab] = useState<'classes' | 'quotas' | 'tutors' | 'subjects'>('classes')
  const [classes, setClasses] = useState<ClassGroup[]>([])
  const [quotas, setQuotas] = useState<MonthlySubjectQuota[]>([])
  const [tutors, setTutors] = useState<Tutor[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [monthYear, setMonthYear] = useState(defaultMonth)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // Modal state for classes / quotas / tutors / subject / room
  const [formKind, setFormKind] = useState<'class' | 'quota' | 'tutor' | 'subject' | 'room' | null>(null)
  const [formError, setFormError] = useState('')
  const [savingForm, setSavingForm] = useState(false)

  // Class form
  const [editingClassId, setEditingClassId] = useState(0)
  const [clsName, setClsName] = useState('')
  const [clsProg, setClsProg] = useState('UTBK')
  const [clsWeekly, setClsWeekly] = useState(3)
  const [clsRep, setClsRep] = useState('')
  const [clsWa, setClsWa] = useState('')
  const [clsCount, setClsCount] = useState(12)

  // Quota form
  const [editingQuota, setEditingQuota] = useState(false)
  const [qClassId, setQClassId] = useState(0)
  const [qSubjectId, setQSubjectId] = useState(0)
  const [qTarget, setQTarget] = useState(4)

  // Tutor form
  const [editingTutorId, setEditingTutorId] = useState(0)
  const [tName, setTName] = useState('')
  const [tWa, setTWa] = useState('')
  const [tEmp, setTEmp] = useState<'CONTRACT' | 'FREELANCE'>('CONTRACT')
  const [tShared, setTShared] = useState(false)
  const [tMinSess, setTMinSess] = useState(24)
  const [tSubIds, setTSubIds] = useState<number[]>([])

  // Subject & Room forms (inline add + modal edit)
  const [editingSubjectId, setEditingSubjectId] = useState(0)
  const [subCode, setSubCode] = useState('')
  const [subName, setSubName] = useState('')
  const [modalSubCode, setModalSubCode] = useState('')
  const [modalSubName, setModalSubName] = useState('')

  const [editingRoomId, setEditingRoomId] = useState(0)
  const [roomName, setRoomName] = useState('')
  const [roomCap, setRoomCap] = useState(15)
  const [modalRoomName, setModalRoomName] = useState('')
  const [modalRoomCap, setModalRoomCap] = useState(15)

  const [pendingDelete, setPendingDelete] = useState<DeleteTarget | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setMonthYear(defaultMonth)
  }, [defaultMonth])

  const load = async (silent = false) => {
    if (!silent) setLoading(true)
    setError('')
    try {
      const api = getAppAPI()
      const [cls, qs, tuts, subs, rms] = await Promise.all([
        api.GetClasses(),
        api.GetMonthlyQuotas(monthYear),
        api.GetTutors(),
        api.GetSubjects(),
        api.GetRooms()
      ])
      setClasses(cls || [])
      setQuotas(qs || [])
      setTutors(tuts || [])
      setSubjects(subs || [])
      setRooms(rms || [])
      if (qClassId === 0 && cls && cls.length > 0) setQClassId(cls[0].id)
      if (qSubjectId === 0 && subs && subs.length > 0) setQSubjectId(subs[0].id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat master data.')
    } finally {
      if (!silent) setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [monthYear])

  const openCreateClass = () => {
    setEditingClassId(0)
    setClsName('')
    setClsProg('UTBK')
    setClsWeekly(3)
    setClsRep('')
    setClsWa('')
    setClsCount(12)
    setFormError('')
    setFormKind('class')
  }

  const openEditClass = (c: ClassGroup) => {
    setEditingClassId(c.id)
    setClsName(c.name)
    setClsProg(c.program)
    setClsWeekly(c.targetWeeklySessions)
    setClsRep(c.classRepName)
    setClsWa(c.classRepWa)
    setClsCount(c.studentCount)
    setFormError('')
    setFormKind('class')
  }

  const openCreateQuota = () => {
    setEditingQuota(false)
    setQClassId(classes[0]?.id || 0)
    setQSubjectId(subjects[0]?.id || 0)
    setQTarget(4)
    setFormError('')
    setFormKind('quota')
  }

  const openEditQuota = (q: MonthlySubjectQuota) => {
    setEditingQuota(true)
    setQClassId(q.classGroupId)
    setQSubjectId(q.subjectId)
    setQTarget(q.targetCount)
    setFormError('')
    setFormKind('quota')
  }

  const openCreateTutor = () => {
    setEditingTutorId(0)
    setTName('')
    setTWa('')
    setTEmp('CONTRACT')
    setTShared(false)
    setTMinSess(24)
    setTSubIds([])
    setFormError('')
    setFormKind('tutor')
  }

  const openEditTutor = (t: Tutor) => {
    setEditingTutorId(t.id)
    setTName(t.name)
    setTWa(t.phoneWa)
    setTEmp(t.employmentType)
    setTShared(t.isSharedKebumen)
    setTMinSess(t.minMonthlySessions || 24)
    setTSubIds(t.subjectIds || [])
    setFormError('')
    setFormKind('tutor')
  }

  const openEditSubject = (s: Subject) => {
    setEditingSubjectId(s.id)
    setModalSubCode(s.code)
    setModalSubName(s.name)
    setFormError('')
    setFormKind('subject')
  }

  const openEditRoom = (r: Room) => {
    setEditingRoomId(r.id)
    setModalRoomName(r.name)
    setModalRoomCap(r.capacity)
    setFormError('')
    setFormKind('room')
  }

  const closeFormModal = () => {
    if (savingForm) return
    setFormKind(null)
    setFormError('')
  }

  const saveClass = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    setError('')
    setSavingForm(true)
    try {
      await getAppAPI().SaveClass({
        id: editingClassId,
        name: clsName,
        program: clsProg,
        targetWeeklySessions: clsWeekly,
        classRepName: clsRep,
        classRepWa: clsWa,
        studentCount: clsCount
      })
      setFormKind(null)
      setNotice(editingClassId > 0 ? 'Data kelas diperbarui.' : 'Kelas baru berhasil disimpan.')
      await load(true)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan kelas.')
    } finally {
      setSavingForm(false)
    }
  }

  const saveQuota = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    setError('')
    setSavingForm(true)
    try {
      await getAppAPI().SaveMonthlyQuota({
        classGroupId: qClassId,
        monthYear,
        subjectId: qSubjectId,
        targetCount: qTarget
      })
      setFormKind(null)
      setNotice('Kuota mapel bulanan disimpan.')
      await load(true)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan kuota mapel.')
    } finally {
      setSavingForm(false)
    }
  }

  const saveTutor = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    setError('')
    setSavingForm(true)
    try {
      await getAppAPI().SaveTutor({
        id: editingTutorId,
        name: tName,
        phoneWa: tWa,
        employmentType: tEmp,
        isSharedKebumen: tShared,
        minMonthlySessions: tEmp === 'CONTRACT' ? tMinSess : 0,
        subjectIds: tSubIds
      })
      setFormKind(null)
      setNotice(editingTutorId > 0 ? 'Data tentor diperbarui.' : 'Data tentor disimpan.')
      await load(true)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan tentor.')
    } finally {
      setSavingForm(false)
    }
  }

  const saveSubject = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      await getAppAPI().SaveSubject({ code: subCode.trim().toUpperCase(), name: subName })
      setSubCode('')
      setSubName('')
      setNotice('Mata pelajaran disimpan.')
      await load(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan mapel.')
    }
  }

  const saveEditedSubject = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    setSavingForm(true)
    try {
      await getAppAPI().SaveSubject({
        id: editingSubjectId,
        code: modalSubCode.trim().toUpperCase(),
        name: modalSubName
      })
      setFormKind(null)
      setNotice('Mata pelajaran diperbarui.')
      await load(true)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal memperbarui mapel.')
    } finally {
      setSavingForm(false)
    }
  }

  const saveRoom = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      await getAppAPI().SaveRoom({ name: roomName, capacity: roomCap })
      setRoomName('')
      setNotice('Ruangan disimpan.')
      await load(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan ruangan.')
    }
  }

  const saveEditedRoom = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    setSavingForm(true)
    try {
      await getAppAPI().SaveRoom({
        id: editingRoomId,
        name: modalRoomName,
        capacity: modalRoomCap
      })
      setFormKind(null)
      setNotice('Data ruangan diperbarui.')
      await load(true)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal memperbarui ruangan.')
    } finally {
      setSavingForm(false)
    }
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    setError('')
    setNotice('')
    try {
      const api = getAppAPI()
      if (pendingDelete.kind === 'class') await api.DeleteClass(pendingDelete.item.id)
      else if (pendingDelete.kind === 'quota') await api.DeleteMonthlyQuota(pendingDelete.item.id)
      else if (pendingDelete.kind === 'tutor') await api.DeleteTutor(pendingDelete.item.id)
      else if (pendingDelete.kind === 'subject') await api.DeleteSubject(pendingDelete.item.id)
      else await api.DeleteRoom(pendingDelete.item.id)
      setPendingDelete(null)
      setNotice('Data master berhasil dihapus.')
      await load(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus data master.')
    } finally {
      setDeleting(false)
    }
  }

  const deleteDescription = pendingDelete
    ? pendingDelete.kind === 'class'
      ? `Kelas ${pendingDelete.item.name} akan dihapus dari daftar kelas aktif.`
      : pendingDelete.kind === 'quota'
        ? `Target kuota ${pendingDelete.item.subjectCode} bulan ${pendingDelete.item.monthYear} akan dihapus.`
        : pendingDelete.kind === 'tutor'
          ? `Data tentor ${pendingDelete.item.name} akan dihapus dari master data.`
          : pendingDelete.kind === 'subject'
            ? `Mata pelajaran ${pendingDelete.item.code} - ${pendingDelete.item.name} akan dihapus.`
            : `Ruangan ${pendingDelete.item.name} akan dihapus.`
    : ''

  const primaryActionLabel =
    tab === 'classes'
      ? '+ Tambah Kelas'
      : tab === 'quotas'
        ? '+ Atur Kuota'
        : tab === 'tutors'
          ? '+ Tambah Tentor'
          : null

  const handlePrimaryClick = () => {
    if (tab === 'classes') openCreateClass()
    else if (tab === 'quotas') openCreateQuota()
    else if (tab === 'tutors') openCreateTutor()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-ink">Master Data</h1>
        {primaryActionLabel && (
          <button type="button" onClick={handlePrimaryClick} className="btn-primary whitespace-nowrap">
            {primaryActionLabel}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-full overflow-x-auto">
          <SegmentedTabs
            idPrefix={`${baseId}-tab`}
            ariaLabel="Kategori master data"
            activeId={tab}
            onChange={setTab}
            tabs={[
              { id: 'classes', label: 'Kelas' },
              { id: 'quotas', label: 'Kuota Mapel' },
              { id: 'tutors', label: 'Tentor' },
              { id: 'subjects', label: 'Mapel & Ruang' }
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
        <div
          id={`${baseId}-tab-panel-${tab}`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-tab-${tab}`}
        >
          {tab === 'classes' && (
            <section className="surface-panel overflow-hidden">
              {classes.length === 0 ? (
                <div className="space-y-3 p-8 text-center">
                  <p className="text-sm text-muted">Belum ada kelas terdaftar.</p>
                  <button type="button" onClick={openCreateClass} className="btn-secondary btn-sm">
                    + Tambah Kelas
                  </button>
                </div>
              ) : (
                <>
                  <ul className="divide-y divide-rule sm:hidden">
                    {classes.map((c) => (
                      <li key={c.id} className="space-y-1.5 px-4 py-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-ink">{c.name}</span>
                          <span className="mono-figure text-xs text-muted">{c.targetWeeklySessions}x / minggu</span>
                        </div>
                        <p className="text-xs text-ink-2">{c.program}</p>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-muted">
                            {c.classRepName || '-'} ({c.classRepWa || '-'})
                          </span>
                          <div className="flex items-center gap-1">
                            <button type="button" onClick={() => openEditClass(c)} className="btn-ghost btn-sm">
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDelete({ kind: 'class', item: c })}
                              className="btn-ghost-danger"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>

                  <div className="hidden overflow-x-auto sm:block">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-rule bg-paper-2 text-xs text-muted">
                        <tr>
                          <th className="whitespace-nowrap px-4 py-2.5 font-medium">Kelas</th>
                          <th className="whitespace-nowrap px-4 py-2.5 font-medium">Program</th>
                          <th className="whitespace-nowrap px-4 py-2.5 font-medium">Target/Minggu</th>
                          <th className="whitespace-nowrap px-4 py-2.5 font-medium">Perwakilan &amp; WA</th>
                          <th className="whitespace-nowrap px-4 py-2.5 text-right font-medium">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rule">
                        {classes.map((c) => (
                          <tr key={c.id} className="transition-colors duration-[var(--dur-micro)] hover:bg-paper">
                            <td className="px-4 py-3 font-semibold text-ink">{c.name}</td>
                            <td className="px-4 py-3 text-ink-2">{c.program}</td>
                            <td className="mono-figure px-4 py-3 text-ink">{c.targetWeeklySessions}x / minggu</td>
                            <td className="px-4 py-3 text-xs text-ink-2">
                              {c.classRepName || '-'}{' '}
                              <span className="mono-figure text-muted">({c.classRepWa || '-'})</span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button type="button" onClick={() => openEditClass(c)} className="btn-ghost btn-sm">
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDelete({ kind: 'class', item: c })}
                                  className="btn-ghost-danger"
                                >
                                  Hapus
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          )}

          {tab === 'quotas' && (
            <section className="surface-panel overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-3.5">
                <h2 className="text-base font-bold text-ink">
                  Target Komposisi Mapel Bulan <span className="mono-figure">{monthYear}</span>
                </h2>
                <div>
                  <label htmlFor={`${baseId}-q-month-bar`} className="visually-hidden">
                    Bulan kuota mapel
                  </label>
                  <input
                    id={`${baseId}-q-month-bar`}
                    type="month"
                    value={monthYear}
                    onChange={(e) => setMonthYear(e.target.value)}
                    className="field-inline mono-figure"
                  />
                </div>
              </div>
              {quotas.length === 0 ? (
                <div className="space-y-3 p-8 text-center">
                  <p className="text-sm text-muted">Belum ada target kuota mapel untuk bulan {monthYear}.</p>
                  <button
                    type="button"
                    disabled={classes.length === 0 || subjects.length === 0}
                    onClick={openCreateQuota}
                    className="btn-secondary btn-sm"
                  >
                    + Atur Kuota
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-rule bg-paper-2 text-xs text-muted">
                      <tr>
                        <th className="whitespace-nowrap px-4 py-2.5 font-medium">Kelas</th>
                        <th className="whitespace-nowrap px-4 py-2.5 font-medium">Mapel</th>
                        <th className="whitespace-nowrap px-4 py-2.5 font-medium">Target / Bulan</th>
                        <th className="whitespace-nowrap px-4 py-2.5 text-right font-medium">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rule">
                      {quotas.map((q) => {
                        const clsName =
                          classes.find((c) => c.id === q.classGroupId)?.name || `Kelas #${q.classGroupId}`
                        return (
                          <tr key={q.id} className="transition-colors duration-[var(--dur-micro)] hover:bg-paper">
                            <td className="px-4 py-3 font-medium text-ink">{clsName}</td>
                            <td className="px-4 py-3 text-ink-2">
                              {q.subjectCode} - {q.subjectName}
                            </td>
                            <td className="mono-figure px-4 py-3 font-semibold text-ink">{q.targetCount}x</td>
                            <td className="whitespace-nowrap px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button type="button" onClick={() => openEditQuota(q)} className="btn-ghost btn-sm">
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDelete({ kind: 'quota', item: q })}
                                  className="btn-ghost-danger"
                                >
                                  Hapus
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {tab === 'tutors' && (
            <section className="surface-panel overflow-hidden">
              {tutors.length === 0 ? (
                <div className="space-y-3 p-8 text-center">
                  <p className="text-sm text-muted">Belum ada data tentor terdaftar.</p>
                  <button type="button" onClick={openCreateTutor} className="btn-secondary btn-sm">
                    + Tambah Tentor
                  </button>
                </div>
              ) : (
                <>
                  <ul className="divide-y divide-rule sm:hidden">
                    {tutors.map((t) => (
                      <li key={t.id} className="space-y-1.5 px-4 py-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-ink">{t.name}</span>
                          <span
                            className={`text-xs font-medium ${
                              t.employmentType === 'CONTRACT' ? 'text-ok-ink' : 'text-muted'
                            }`}
                          >
                            {t.employmentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'}
                          </span>
                        </div>
                        <p className="mono-figure text-xs text-muted">{t.phoneWa || '-'}</p>
                        <div className="flex items-center justify-between gap-2 text-xs text-ink-2">
                          <span>
                            {(t.subjectCodes || []).join(', ') || '-'} ({t.isSharedKebumen ? 'Lintas Kebumen' : 'Lokal Saja'})
                          </span>
                          <div className="flex items-center gap-1">
                            <button type="button" onClick={() => openEditTutor(t)} className="btn-ghost btn-sm">
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDelete({ kind: 'tutor', item: t })}
                              className="btn-ghost-danger"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>

                  <div className="hidden overflow-x-auto sm:block">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-rule bg-paper-2 text-xs text-muted">
                        <tr>
                          <th className="whitespace-nowrap px-4 py-2.5 font-medium">Nama</th>
                          <th className="whitespace-nowrap px-4 py-2.5 font-medium">Status</th>
                          <th className="whitespace-nowrap px-4 py-2.5 font-medium">Mapel</th>
                          <th className="whitespace-nowrap px-4 py-2.5 font-medium">Kebumen</th>
                          <th className="whitespace-nowrap px-4 py-2.5 text-right font-medium">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rule">
                        {tutors.map((t) => (
                          <tr key={t.id} className="transition-colors duration-[var(--dur-micro)] hover:bg-paper">
                            <td className="px-4 py-3">
                              <div className="font-medium text-ink">{t.name}</div>
                              <div className="mono-figure text-xs text-muted">{t.phoneWa || '-'}</div>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`text-xs font-medium ${
                                  t.employmentType === 'CONTRACT' ? 'text-ok-ink' : 'text-muted'
                                }`}
                              >
                                {t.employmentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-xs text-ink-2">{(t.subjectCodes || []).join(', ') || '-'}</td>
                            <td className="px-4 py-3 text-xs text-ink-2">
                              {t.isSharedKebumen ? 'Ya (Lintas Cabang)' : 'Lokal Saja'}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button type="button" onClick={() => openEditTutor(t)} className="btn-ghost btn-sm">
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDelete({ kind: 'tutor', item: t })}
                                  className="btn-ghost-danger"
                                >
                                  Hapus
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          )}

          {tab === 'subjects' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <section className="surface-panel space-y-4 p-5">
                <h2 className="text-base font-bold text-ink">Mata Pelajaran</h2>
                <form onSubmit={(e) => void saveSubject(e)} className="flex flex-wrap gap-2 sm:flex-nowrap">
                  <label htmlFor={`${baseId}-sub-code`} className="visually-hidden">
                    Kode Mata Pelajaran
                  </label>
                  <input
                    id={`${baseId}-sub-code`}
                    type="text"
                    required
                    value={subCode}
                    onChange={(e) => setSubCode(e.target.value)}
                    placeholder="Kode (PK)"
                    className="field sm:w-28"
                  />
                  <label htmlFor={`${baseId}-sub-name`} className="visually-hidden">
                    Nama Mata Pelajaran
                  </label>
                  <input
                    id={`${baseId}-sub-name`}
                    type="text"
                    required
                    value={subName}
                    onChange={(e) => setSubName(e.target.value)}
                    placeholder="Nama Mapel"
                    className="field flex-1"
                  />
                  <button type="submit" className="btn-primary">
                    Tambah Mapel
                  </button>
                </form>
                {subjects.length === 0 ? (
                  <p className="border-t border-rule pt-4 text-center text-xs text-muted">
                    Belum ada mata pelajaran. Tambahkan kode &amp; nama mapel di atas.
                  </p>
                ) : (
                  <div className="divide-y divide-rule border-t border-rule">
                    {subjects.map((s) => (
                      <div key={s.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                        <span className="min-w-0 truncate">
                          <span className="font-semibold text-ink">{s.code}</span> - {s.name}
                        </span>
                        <div className="inline-flex shrink-0 items-center gap-1">
                          <button type="button" onClick={() => openEditSubject(s)} className="btn-ghost btn-sm">
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete({ kind: 'subject', item: s })}
                            className="btn-ghost-danger"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="surface-panel space-y-4 p-5">
                <h2 className="text-base font-bold text-ink">Ruangan Belajar</h2>
                <form onSubmit={(e) => void saveRoom(e)} className="flex flex-wrap gap-2 sm:flex-nowrap">
                  <label htmlFor={`${baseId}-room-name`} className="visually-hidden">
                    Nama Ruangan
                  </label>
                  <input
                    id={`${baseId}-room-name`}
                    type="text"
                    required
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder="Nama Ruang (R-104)"
                    className="field flex-1"
                  />
                  <label htmlFor={`${baseId}-room-cap`} className="visually-hidden">
                    Kapasitas Ruangan
                  </label>
                  <input
                    id={`${baseId}-room-cap`}
                    type="number"
                    min={1}
                    value={roomCap}
                    onChange={(e) => setRoomCap(Number(e.target.value))}
                    className="field mono-figure sm:w-24"
                  />
                  <button type="submit" className="btn-soft">
                    Tambah Ruang
                  </button>
                </form>
                {rooms.length === 0 ? (
                  <p className="border-t border-rule pt-4 text-center text-xs text-muted">
                    Belum ada ruangan belajar. Tambahkan nama ruang di atas.
                  </p>
                ) : (
                  <div className="divide-y divide-rule border-t border-rule">
                    {rooms.map((r) => (
                      <div key={r.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                        <span className="min-w-0 truncate">
                          <span className="font-semibold text-ink">{r.name}</span> (Kapasitas {r.capacity} siswa)
                        </span>
                        <div className="inline-flex shrink-0 items-center gap-1">
                          <button type="button" onClick={() => openEditRoom(r)} className="btn-ghost btn-sm">
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete({ kind: 'room', item: r })}
                            className="btn-ghost-danger"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={formKind !== null}
        onClose={closeFormModal}
        preventClose={savingForm}
        title={
          formKind === 'class'
            ? editingClassId > 0
              ? 'Edit Data Kelas'
              : 'Tambah Kelas Baru'
            : formKind === 'quota'
              ? editingQuota
                ? 'Edit Komposisi Mapel Bulanan'
                : 'Atur Komposisi Mapel Bulanan'
              : formKind === 'tutor'
                ? editingTutorId > 0
                  ? 'Edit Data Tentor'
                  : 'Tambah Tentor Baru'
                : formKind === 'subject'
                  ? 'Edit Mata Pelajaran'
                  : 'Edit Ruangan Belajar'
        }
        maxWidth="max-w-lg"
      >
        {formKind === 'class' && (
          <form onSubmit={(e) => void saveClass(e)} className="space-y-3.5">
            {formError && (
              <div role="alert" className="rounded-input border border-danger-rule bg-danger-soft p-3 text-xs text-danger-ink">
                {formError}
              </div>
            )}
            <div>
              <label htmlFor={`${baseId}-cls-name`} className="mb-1 block text-xs font-medium text-muted">
                Nama Kelas
              </label>
              <input
                id={`${baseId}-cls-name`}
                type="text"
                required
                value={clsName}
                onChange={(e) => setClsName(e.target.value)}
                placeholder="Contoh: UTBK-3"
                className="field"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor={`${baseId}-cls-prog`} className="mb-1 block text-xs font-medium text-muted">
                  Program
                </label>
                <input
                  id={`${baseId}-cls-prog`}
                  type="text"
                  value={clsProg}
                  onChange={(e) => setClsProg(e.target.value)}
                  className="field"
                />
              </div>
              <div>
                <label htmlFor={`${baseId}-cls-wk`} className="mb-1 block text-xs font-medium text-muted">
                  Target / Minggu
                </label>
                <input
                  id={`${baseId}-cls-wk`}
                  type="number"
                  min={1}
                  max={7}
                  value={clsWeekly}
                  onChange={(e) => setClsWeekly(Number(e.target.value))}
                  className="field mono-figure"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor={`${baseId}-cls-rep`} className="mb-1 block text-xs font-medium text-muted">
                  Perwakilan Kelas
                </label>
                <input
                  id={`${baseId}-cls-rep`}
                  type="text"
                  value={clsRep}
                  onChange={(e) => setClsRep(e.target.value)}
                  placeholder="Nama siswa"
                  className="field"
                />
              </div>
              <div>
                <label htmlFor={`${baseId}-cls-wa`} className="mb-1 block text-xs font-medium text-muted">
                  No. WA Kelas
                </label>
                <input
                  id={`${baseId}-cls-wa`}
                  type="text"
                  value={clsWa}
                  onChange={(e) => setClsWa(e.target.value)}
                  placeholder="0812…"
                  className="field mono-figure"
                />
              </div>
            </div>
            <div>
              <label htmlFor={`${baseId}-cls-cnt`} className="mb-1 block text-xs font-medium text-muted">
                Jumlah Siswa
              </label>
              <input
                id={`${baseId}-cls-cnt`}
                type="number"
                min={0}
                value={clsCount}
                onChange={(e) => setClsCount(Number(e.target.value))}
                className="field mono-figure"
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-rule pt-4">
              <button type="button" disabled={savingForm} onClick={closeFormModal} className="btn-secondary">
                Batal
              </button>
              <button type="submit" disabled={savingForm} className="btn-primary">
                {savingForm ? 'Menyimpan…' : 'Simpan Kelas'}
              </button>
            </div>
          </form>
        )}

        {formKind === 'quota' && (
          <form onSubmit={(e) => void saveQuota(e)} className="space-y-3.5">
            {formError && (
              <div role="alert" className="rounded-input border border-danger-rule bg-danger-soft p-3 text-xs text-danger-ink">
                {formError}
              </div>
            )}
            <div>
              <label htmlFor={`${baseId}-q-month`} className="mb-1 block text-xs font-medium text-muted">
                Bulan
              </label>
              <input
                id={`${baseId}-q-month`}
                type="month"
                disabled={editingQuota}
                value={monthYear}
                onChange={(e) => setMonthYear(e.target.value)}
                className="field mono-figure"
              />
            </div>
            <div>
              <label htmlFor={`${baseId}-q-cls`} className="mb-1 block text-xs font-medium text-muted">
                Kelas
              </label>
              <select
                id={`${baseId}-q-cls`}
                disabled={editingQuota}
                value={qClassId}
                onChange={(e) => setQClassId(Number(e.target.value))}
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
              <label htmlFor={`${baseId}-q-sub`} className="mb-1 block text-xs font-medium text-muted">
                Mata Pelajaran
              </label>
              <select
                id={`${baseId}-q-sub`}
                disabled={editingQuota}
                value={qSubjectId}
                onChange={(e) => setQSubjectId(Number(e.target.value))}
                className="field"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} - {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`${baseId}-q-tgt`} className="mb-1 block text-xs font-medium text-muted">
                Target Sesi per Bulan
              </label>
              <input
                id={`${baseId}-q-tgt`}
                type="number"
                min={0}
                max={20}
                value={qTarget}
                onChange={(e) => setQTarget(Number(e.target.value))}
                className="field mono-figure"
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-rule pt-4">
              <button type="button" disabled={savingForm} onClick={closeFormModal} className="btn-secondary">
                Batal
              </button>
              <button type="submit" disabled={savingForm} className="btn-primary">
                {savingForm ? 'Menyimpan…' : 'Simpan Kuota'}
              </button>
            </div>
          </form>
        )}

        {formKind === 'tutor' && (
          <form onSubmit={(e) => void saveTutor(e)} className="space-y-3.5">
            {formError && (
              <div role="alert" className="rounded-input border border-danger-rule bg-danger-soft p-3 text-xs text-danger-ink">
                {formError}
              </div>
            )}
            <div>
              <label htmlFor={`${baseId}-t-name`} className="mb-1 block text-xs font-medium text-muted">
                Nama Tentor
              </label>
              <input
                id={`${baseId}-t-name`}
                type="text"
                required
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                placeholder="Nama lengkap tentor"
                className="field"
              />
            </div>
            <div>
              <label htmlFor={`${baseId}-t-wa`} className="mb-1 block text-xs font-medium text-muted">
                No. WhatsApp
              </label>
              <input
                id={`${baseId}-t-wa`}
                type="text"
                value={tWa}
                onChange={(e) => setTWa(e.target.value)}
                placeholder="0813…"
                className="field mono-figure"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor={`${baseId}-t-emp`} className="mb-1 block text-xs font-medium text-muted">
                  Status Kepegawaian
                </label>
                <select
                  id={`${baseId}-t-emp`}
                  value={tEmp}
                  onChange={(e) => setTEmp(e.target.value as typeof tEmp)}
                  className="field"
                >
                  <option value="CONTRACT">Kontrak (Prioritas)</option>
                  <option value="FREELANCE">Freelance</option>
                </select>
              </div>
              <div>
                <label htmlFor={`${baseId}-t-min`} className="mb-1 block text-xs font-medium text-muted">
                  Min. Sesi / Bulan
                </label>
                <input
                  id={`${baseId}-t-min`}
                  type="number"
                  min={0}
                  value={tMinSess}
                  disabled={tEmp === 'FREELANCE'}
                  onChange={(e) => setTMinSess(Number(e.target.value))}
                  className="field mono-figure"
                />
              </div>
            </div>
            <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-xs text-ink">
              <input
                type="checkbox"
                checked={tShared}
                onChange={(e) => setTShared(e.target.checked)}
                className="h-4 w-4 rounded border-muted accent-accent"
              />
              <span>Juga mengajar di Cabang Kebumen (Induk)</span>
            </label>
            <div>
              <p className="mb-1.5 text-xs font-medium text-muted">Mapel yang Diampu</p>
              <div className="flex flex-wrap gap-2">
                {subjects.map((s) => {
                  const checked = tSubIds.includes(s.id)
                  return (
                    <label
                      key={s.id}
                      className={`flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-input border px-2.5 py-1 text-xs ${
                        checked
                          ? 'border-accent-soft-rule bg-accent-soft text-accent-soft-ink'
                          : 'border-rule bg-surface text-ink'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) setTSubIds([...tSubIds, s.id])
                          else setTSubIds(tSubIds.filter((id) => id !== s.id))
                        }}
                        className="h-3.5 w-3.5 rounded border-muted accent-accent"
                      />
                      <span>{s.code}</span>
                    </label>
                  )
                })}
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-rule pt-4">
              <button type="button" disabled={savingForm} onClick={closeFormModal} className="btn-secondary">
                Batal
              </button>
              <button type="submit" disabled={savingForm} className="btn-primary">
                {savingForm ? 'Menyimpan…' : 'Simpan Tentor'}
              </button>
            </div>
          </form>
        )}

        {formKind === 'subject' && (
          <form onSubmit={(e) => void saveEditedSubject(e)} className="space-y-3.5">
            {formError && (
              <div role="alert" className="rounded-input border border-danger-rule bg-danger-soft p-3 text-xs text-danger-ink">
                {formError}
              </div>
            )}
            <div>
              <label htmlFor={`${baseId}-msub-code`} className="mb-1 block text-xs font-medium text-muted">
                Kode Mata Pelajaran
              </label>
              <input
                id={`${baseId}-msub-code`}
                type="text"
                required
                value={modalSubCode}
                onChange={(e) => setModalSubCode(e.target.value)}
                className="field"
              />
            </div>
            <div>
              <label htmlFor={`${baseId}-msub-name`} className="mb-1 block text-xs font-medium text-muted">
                Nama Mata Pelajaran
              </label>
              <input
                id={`${baseId}-msub-name`}
                type="text"
                required
                value={modalSubName}
                onChange={(e) => setModalSubName(e.target.value)}
                className="field"
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-rule pt-4">
              <button type="button" disabled={savingForm} onClick={closeFormModal} className="btn-secondary">
                Batal
              </button>
              <button type="submit" disabled={savingForm} className="btn-primary">
                {savingForm ? 'Menyimpan…' : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        )}

        {formKind === 'room' && (
          <form onSubmit={(e) => void saveEditedRoom(e)} className="space-y-3.5">
            {formError && (
              <div role="alert" className="rounded-input border border-danger-rule bg-danger-soft p-3 text-xs text-danger-ink">
                {formError}
              </div>
            )}
            <div>
              <label htmlFor={`${baseId}-mroom-name`} className="mb-1 block text-xs font-medium text-muted">
                Nama Ruangan
              </label>
              <input
                id={`${baseId}-mroom-name`}
                type="text"
                required
                value={modalRoomName}
                onChange={(e) => setModalRoomName(e.target.value)}
                className="field"
              />
            </div>
            <div>
              <label htmlFor={`${baseId}-mroom-cap`} className="mb-1 block text-xs font-medium text-muted">
                Kapasitas Siswa
              </label>
              <input
                id={`${baseId}-mroom-cap`}
                type="number"
                min={1}
                value={modalRoomCap}
                onChange={(e) => setModalRoomCap(Number(e.target.value))}
                className="field mono-figure"
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-rule pt-4">
              <button type="button" disabled={savingForm} onClick={closeFormModal} className="btn-secondary">
                Batal
              </button>
              <button type="submit" disabled={savingForm} className="btn-primary">
                {savingForm ? 'Menyimpan…' : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Konfirmasi Hapus Data"
        description={deleteDescription}
        confirmLabel="Ya, Hapus"
        busy={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
