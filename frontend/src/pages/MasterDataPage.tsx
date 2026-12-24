import { useEffect, useId, useState } from 'react'
import { getAppAPI } from '../api/client'
import type { ClassGroup, MonthlySubjectQuota, Room, Subject, Tutor } from '../types'
import { StatusBadge } from '../components/StatusBadge'
import { ConfirmDialog } from '../components/ConfirmDialog'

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
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    setMonthYear(defaultMonth)
  }, [defaultMonth])

  // Class form
  const [clsName, setClsName] = useState('')
  const [clsProg, setClsProg] = useState('UTBK')
  const [clsWeekly, setClsWeekly] = useState(3)
  const [clsRep, setClsRep] = useState('')
  const [clsWa, setClsWa] = useState('')
  const [clsCount, setClsCount] = useState(12)

  // Quota form
  const [qClassId, setQClassId] = useState(0)
  const [qSubjectId, setQSubjectId] = useState(0)
  const [qTarget, setQTarget] = useState(4)

  // Tutor form
  const [tName, setTName] = useState('')
  const [tWa, setTWa] = useState('')
  const [tEmp, setTEmp] = useState<'CONTRACT' | 'FREELANCE'>('CONTRACT')
  const [tShared, setTShared] = useState(false)
  const [tMinSess, setTMinSess] = useState(24)
  const [tSubIds, setTSubIds] = useState<number[]>([])

  // Subject & Room forms
  const [subCode, setSubCode] = useState('')
  const [subName, setSubName] = useState('')
  const [roomName, setRoomName] = useState('')
  const [roomCap, setRoomCap] = useState(15)

  const [pendingDelete, setPendingDelete] = useState<DeleteTarget | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = async () => {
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
    }
  }

  useEffect(() => {
    void load()
  }, [monthYear])

  const saveClass = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      await getAppAPI().SaveClass({
        name: clsName,
        program: clsProg,
        targetWeeklySessions: clsWeekly,
        classRepName: clsRep,
        classRepWa: clsWa,
        studentCount: clsCount
      })
      setClsName('')
      setClsRep('')
      setClsWa('')
      setNotice('Kelas berhasil disimpan.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kelas.')
    }
  }

  const saveQuota = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      await getAppAPI().SaveMonthlyQuota({
        classGroupId: qClassId,
        monthYear,
        subjectId: qSubjectId,
        targetCount: qTarget
      })
      setNotice('Kuota mapel bulanan disimpan.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kuota mapel.')
    }
  }

  const saveTutor = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      await getAppAPI().SaveTutor({
        name: tName,
        phoneWa: tWa,
        employmentType: tEmp,
        isSharedKebumen: tShared,
        minMonthlySessions: tEmp === 'CONTRACT' ? tMinSess : 0,
        subjectIds: tSubIds
      })
      setTName('')
      setTWa('')
      setTSubIds([])
      setNotice('Data tentor disimpan.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan tentor.')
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
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan mapel.')
    }
  }

  const saveRoom = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      await getAppAPI().SaveRoom({ name: roomName, capacity: roomCap })
      setRoomName('')
      setNotice('Ruangan disimpan.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan ruangan.')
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
      await load()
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-ink">Master Data &amp; Aturan Akademik</h1>
          <p className="mt-1 max-w-[65ch] text-sm text-muted">
            Atur kelas (target 3x/minggu), komposisi mapel bulanan, status tentor Kontrak/Freelance, mapel, dan ruangan.
          </p>
        </div>
        <div className="flex max-w-full gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Kategori master data">
          {[
            ['classes', 'Kelas & Target Mingguan'],
            ['quotas', 'Kuota Mapel Bulanan'],
            ['tutors', 'Tentor (Kontrak / Freelance)'],
            ['subjects', 'Mapel & Ruangan']
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id as typeof tab)}
              className={tab === id ? 'btn-soft btn-sm' : 'btn-secondary btn-sm'}
            >
              {label}
            </button>
          ))}
        </div>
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

      {tab === 'classes' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <form onSubmit={(e) => void saveClass(e)} className="surface-well h-fit space-y-3.5 p-5">
            <h2 className="text-base font-bold text-ink">Tambah Kelas Baru</h2>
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
            <button type="submit" className="btn-primary w-full">
              Simpan Kelas
            </button>
          </form>

          <section className="surface-panel overflow-hidden lg:col-span-2">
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
                    <button
                      type="button"
                      onClick={() => setPendingDelete({ kind: 'class', item: c })}
                      className="btn-ghost-danger"
                    >
                      Hapus
                    </button>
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
                        {c.classRepName || '-'} <span className="mono-figure text-muted">({c.classRepWa || '-'})</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setPendingDelete({ kind: 'class', item: c })}
                          className="btn-ghost-danger"
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === 'quotas' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <form onSubmit={(e) => void saveQuota(e)} className="surface-well h-fit space-y-3.5 p-5">
            <h2 className="text-base font-bold text-ink">Atur Komposisi Mapel Bulanan</h2>
            <div>
              <label htmlFor={`${baseId}-q-month`} className="mb-1 block text-xs font-medium text-muted">
                Bulan
              </label>
              <input
                id={`${baseId}-q-month`}
                type="month"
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
                min={1}
                max={20}
                value={qTarget}
                onChange={(e) => setQTarget(Number(e.target.value))}
                className="field mono-figure"
              />
            </div>
            <button type="submit" className="btn-primary w-full">
              Simpan Kuota Mapel
            </button>
          </form>

          <section className="surface-panel overflow-hidden lg:col-span-2">
            <div className="border-b border-rule px-5 py-3.5">
              <h2 className="text-base font-bold text-ink">
                Target Komposisi Mapel Bulan <span className="mono-figure">{monthYear}</span>
              </h2>
            </div>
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
                    const clsName = classes.find((c) => c.id === q.classGroupId)?.name || `Kelas #${q.classGroupId}`
                    return (
                      <tr key={q.id} className="transition-colors duration-[var(--dur-micro)] hover:bg-paper">
                        <td className="px-4 py-3 font-medium text-ink">{clsName}</td>
                        <td className="px-4 py-3 text-ink-2">
                          {q.subjectCode} - {q.subjectName}
                        </td>
                        <td className="mono-figure px-4 py-3 font-semibold text-ink">{q.targetCount}x</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setPendingDelete({ kind: 'quota', item: q })}
                            className="btn-ghost-danger"
                          >
                            Hapus
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === 'tutors' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <form onSubmit={(e) => void saveTutor(e)} className="surface-well h-fit space-y-3.5 p-5">
            <h2 className="text-base font-bold text-ink">Tambah Tentor Baru</h2>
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
            <label className="flex cursor-pointer items-center gap-2 text-xs text-ink">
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
                          ? 'border-ok-rule bg-accent-soft text-ok-ink'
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
            <button type="submit" className="btn-primary w-full">
              Simpan Tentor
            </button>
          </form>

          <section className="surface-panel overflow-hidden lg:col-span-2">
            <ul className="divide-y divide-rule sm:hidden">
              {tutors.map((t) => (
                <li key={t.id} className="space-y-1.5 px-4 py-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-ink">{t.name}</span>
                    <StatusBadge
                      label={t.employmentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'}
                      tone={t.employmentType === 'CONTRACT' ? 'brand' : 'neutral'}
                    />
                  </div>
                  <p className="mono-figure text-xs text-muted">{t.phoneWa || '-'}</p>
                  <div className="flex items-center justify-between gap-2 text-xs text-ink-2">
                    <span>
                      {(t.subjectCodes || []).join(', ') || '-'} ({t.isSharedKebumen ? 'Lintas Kebumen' : 'Lokal Saja'})
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingDelete({ kind: 'tutor', item: t })}
                      className="btn-ghost-danger"
                    >
                      Hapus
                    </button>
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
                        <StatusBadge
                          label={t.employmentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'}
                          tone={t.employmentType === 'CONTRACT' ? 'brand' : 'neutral'}
                        />
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-2">{(t.subjectCodes || []).join(', ') || '-'}</td>
                      <td className="px-4 py-3 text-xs text-ink-2">
                        {t.isSharedKebumen ? 'Ya (Lintas Cabang)' : 'Lokal Saja'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setPendingDelete({ kind: 'tutor', item: t })}
                          className="btn-ghost-danger"
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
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
            <div className="divide-y divide-rule border-t border-rule">
              {subjects.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span>
                    <span className="font-semibold text-ink">{s.code}</span> - {s.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPendingDelete({ kind: 'subject', item: s })}
                    className="btn-ghost-danger"
                  >
                    Hapus
                  </button>
                </div>
              ))}
            </div>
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
            <div className="divide-y divide-rule border-t border-rule">
              {rooms.map((r) => (
                <div key={r.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span>
                    <span className="font-semibold text-ink">{r.name}</span> (Kapasitas {r.capacity} siswa)
                  </span>
                  <button
                    type="button"
                    onClick={() => setPendingDelete({ kind: 'room', item: r })}
                    className="btn-ghost-danger"
                  >
                    Hapus
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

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
