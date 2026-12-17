import { useEffect, useState } from 'react'
import { getAppAPI } from '../api/client'
import type { ClassGroup, MonthlySubjectQuota, Room, Subject, Tutor } from '../types'
import { StatusBadge } from '../components/StatusBadge'

export function MasterDataPage() {
  const [tab, setTab] = useState<'classes' | 'quotas' | 'tutors' | 'subjects'>('classes')
  const [classes, setClasses] = useState<ClassGroup[]>([])
  const [quotas, setQuotas] = useState<MonthlySubjectQuota[]>([])
  const [tutors, setTutors] = useState<Tutor[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [monthYear, setMonthYear] = useState('2026-12')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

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
      await getAppAPI().SaveSubject({ code: subCode, name: subName })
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink">Master Data & Aturan Akademik</h1>
          <p className="mt-0.5 text-sm text-muted">
            Atur kelas (target 3x/minggu), komposisi mapel bulanan, status tentor Kontrak/Freelance, mapel, dan ruangan.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            ['classes', 'Kelas & Target Mingguan'],
            ['quotas', 'Kuota Mapel Bulanan'],
            ['tutors', 'Tentor (Kontrak / Freelance)'],
            ['subjects', 'Mapel & Ruangan']
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id as typeof tab)}
              className={`rounded px-3 py-1.5 text-xs font-medium ${
                tab === id ? 'bg-brand text-white' : 'border border-line bg-white text-ink hover:bg-paper'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="rounded border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{error}</div>}
      {notice && <div className="rounded border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{notice}</div>}

      {tab === 'classes' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <form onSubmit={(e) => void saveClass(e)} className="rounded-lg border border-line bg-white p-4 space-y-3 h-fit">
            <h2 className="text-sm font-semibold text-ink">Tambah Kelas Baru</h2>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Nama Kelas</label>
              <input type="text" required value={clsName} onChange={(e) => setClsName(e.target.value)} placeholder="Contoh: UTBK-3" className="w-full rounded border border-line px-3 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Program</label>
                <input type="text" value={clsProg} onChange={(e) => setClsProg(e.target.value)} className="w-full rounded border border-line px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Target / Minggu</label>
                <input type="number" min={1} max={7} value={clsWeekly} onChange={(e) => setClsWeekly(Number(e.target.value))} className="w-full rounded border border-line px-3 py-2 text-sm tabular-nums" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Perwakilan Kelas</label>
                <input type="text" value={clsRep} onChange={(e) => setClsRep(e.target.value)} placeholder="Nama siswa" className="w-full rounded border border-line px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">No. WA Kelas</label>
                <input type="text" value={clsWa} onChange={(e) => setClsWa(e.target.value)} placeholder="0812..." className="w-full rounded border border-line px-3 py-2 text-sm tabular-nums" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Jumlah Siswa</label>
              <input type="number" min={0} value={clsCount} onChange={(e) => setClsCount(Number(e.target.value))} className="w-full rounded border border-line px-3 py-2 text-sm tabular-nums" />
            </div>
            <button type="submit" className="w-full rounded bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover">
              Simpan Kelas
            </button>
          </form>

          <div className="lg:col-span-2 rounded-lg border border-line bg-white overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-paper text-xs text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Kelas</th>
                  <th className="px-4 py-2.5 font-medium">Program</th>
                  <th className="px-4 py-2.5 font-medium">Target/Minggu</th>
                  <th className="px-4 py-2.5 font-medium">Perwakilan & WA</th>
                  <th className="px-4 py-2.5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {classes.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-2.5 font-semibold">{c.name}</td>
                    <td className="px-4 py-2.5">{c.program}</td>
                    <td className="px-4 py-2.5 tabular-nums">{c.targetWeeklySessions}x / minggu</td>
                    <td className="px-4 py-2.5 text-xs">
                      {c.classRepName || '-'} <span className="text-muted tabular-nums">({c.classRepWa || '-'})</span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          await getAppAPI().DeleteClass(c.id)
                          await load()
                        }}
                        className="text-xs font-medium text-red-700 hover:underline"
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'quotas' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <form onSubmit={(e) => void saveQuota(e)} className="rounded-lg border border-line bg-white p-4 space-y-3 h-fit">
            <h2 className="text-sm font-semibold text-ink">Atur Komposisi Mapel Bulanan</h2>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Bulan</label>
              <input type="month" value={monthYear} onChange={(e) => setMonthYear(e.target.value)} className="w-full rounded border border-line px-3 py-2 text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Kelas</label>
              <select value={qClassId} onChange={(e) => setQClassId(Number(e.target.value))} className="w-full rounded border border-line bg-white px-3 py-2 text-sm">
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Mata Pelajaran</label>
              <select value={qSubjectId} onChange={(e) => setQSubjectId(Number(e.target.value))} className="w-full rounded border border-line bg-white px-3 py-2 text-sm">
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.code} - {s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Target Sesi per Bulan</label>
              <input type="number" min={1} max={20} value={qTarget} onChange={(e) => setQTarget(Number(e.target.value))} className="w-full rounded border border-line px-3 py-2 text-sm tabular-nums" />
            </div>
            <button type="submit" className="w-full rounded bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover">
              Simpan Kuota Mapel
            </button>
          </form>

          <div className="lg:col-span-2 rounded-lg border border-line bg-white overflow-x-auto">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2 className="text-sm font-semibold text-ink">Target Komposisi Mapel Bulan {monthYear}</h2>
            </div>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-paper text-xs text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Kelas</th>
                  <th className="px-4 py-2.5 font-medium">Mapel</th>
                  <th className="px-4 py-2.5 font-medium">Target / Bulan</th>
                  <th className="px-4 py-2.5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {quotas.map((q) => {
                  const clsName = classes.find((c) => c.id === q.classGroupId)?.name || `Kelas #${q.classGroupId}`
                  return (
                    <tr key={q.id}>
                      <td className="px-4 py-2.5 font-medium">{clsName}</td>
                      <td className="px-4 py-2.5">{q.subjectCode} - {q.subjectName}</td>
                      <td className="px-4 py-2.5 font-semibold tabular-nums">{q.targetCount}x</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            await getAppAPI().DeleteMonthlyQuota(q.id)
                            await load()
                          }}
                          className="text-xs font-medium text-red-700 hover:underline"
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
        </div>
      )}

      {tab === 'tutors' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <form onSubmit={(e) => void saveTutor(e)} className="rounded-lg border border-line bg-white p-4 space-y-3 h-fit">
            <h2 className="text-sm font-semibold text-ink">Tambah Tentor Baru</h2>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Nama Tentor</label>
              <input type="text" required value={tName} onChange={(e) => setTName(e.target.value)} placeholder="Nama lengkap tentor" className="w-full rounded border border-line px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">No. WhatsApp</label>
              <input type="text" value={tWa} onChange={(e) => setTWa(e.target.value)} placeholder="0813..." className="w-full rounded border border-line px-3 py-2 text-sm tabular-nums" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Status Kepegawaian</label>
                <select value={tEmp} onChange={(e) => setTEmp(e.target.value as typeof tEmp)} className="w-full rounded border border-line bg-white px-3 py-2 text-sm">
                  <option value="CONTRACT">Kontrak (Prioritas)</option>
                  <option value="FREELANCE">Freelance</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Min. Sesi / Bulan</label>
                <input type="number" min={0} value={tMinSess} disabled={tEmp === 'FREELANCE'} onChange={(e) => setTMinSess(Number(e.target.value))} className="w-full rounded border border-line px-3 py-2 text-sm tabular-nums disabled:bg-paper" />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
              <input type="checkbox" checked={tShared} onChange={(e) => setTShared(e.target.checked)} className="rounded border-line" />
              <span>Juga mengajar di Cabang Kebumen (Induk)</span>
            </label>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Mapel yang Diampu</label>
              <div className="flex flex-wrap gap-2">
                {subjects.map((s) => {
                  const checked = tSubIds.includes(s.id)
                  return (
                    <label key={s.id} className="flex items-center gap-1 rounded border border-line px-2 py-1 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) setTSubIds([...tSubIds, s.id])
                          else setTSubIds(tSubIds.filter((id) => id !== s.id))
                        }}
                      />
                      <span>{s.code}</span>
                    </label>
                  )
                })}
              </div>
            </div>
            <button type="submit" className="w-full rounded bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover">
              Simpan Tentor
            </button>
          </form>

          <div className="lg:col-span-2 rounded-lg border border-line bg-white overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-paper text-xs text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Nama</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Mapel</th>
                  <th className="px-4 py-2.5 font-medium">Kebumen</th>
                  <th className="px-4 py-2.5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {tutors.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-2.5">
                      <div className="font-medium">{t.name}</div>
                      <div className="text-xs text-muted tabular-nums">{t.phoneWa || '-'}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge label={t.employmentType === 'CONTRACT' ? 'Kontrak' : 'Freelance'} tone={t.employmentType === 'CONTRACT' ? 'brand' : 'neutral'} />
                    </td>
                    <td className="px-4 py-2.5 text-xs">{(t.subjectCodes || []).join(', ') || '-'}</td>
                    <td className="px-4 py-2.5 text-xs">{t.isSharedKebumen ? 'Ya (Lintas Cabang)' : 'Lokal Saja'}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          await getAppAPI().DeleteTutor(t.id)
                          await load()
                        }}
                        className="text-xs font-medium text-red-700 hover:underline"
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'subjects' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-lg border border-line bg-white p-4 space-y-4">
            <h2 className="text-sm font-semibold text-ink">Mata Pelajaran</h2>
            <form onSubmit={(e) => void saveSubject(e)} className="flex gap-2">
              <input type="text" required value={subCode} onChange={(e) => setSubCode(e.target.value)} placeholder="Kode (PK)" className="w-24 rounded border border-line px-3 py-1.5 text-sm uppercase" />
              <input type="text" required value={subName} onChange={(e) => setSubName(e.target.value)} placeholder="Nama Mapel" className="flex-1 rounded border border-line px-3 py-1.5 text-sm" />
              <button type="submit" className="rounded bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-hover">Tambah</button>
            </form>
            <div className="divide-y divide-line border-t border-line">
              {subjects.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-2 text-sm">
                  <span><span className="font-semibold">{s.code}</span> - {s.name}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await getAppAPI().DeleteSubject(s.id)
                      await load()
                    }}
                    className="text-xs text-red-700 hover:underline"
                  >
                    Hapus
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-line bg-white p-4 space-y-4">
            <h2 className="text-sm font-semibold text-ink">Ruangan Belajar</h2>
            <form onSubmit={(e) => void saveRoom(e)} className="flex gap-2">
              <input type="text" required value={roomName} onChange={(e) => setRoomName(e.target.value)} placeholder="Nama Ruang (R-104)" className="flex-1 rounded border border-line px-3 py-1.5 text-sm" />
              <input type="number" min={1} value={roomCap} onChange={(e) => setRoomCap(Number(e.target.value))} className="w-24 rounded border border-line px-3 py-1.5 text-sm tabular-nums" />
              <button type="submit" className="rounded bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-hover">Tambah</button>
            </form>
            <div className="divide-y divide-line border-t border-line">
              {rooms.map((r) => (
                <div key={r.id} className="flex items-center justify-between py-2 text-sm">
                  <span><span className="font-semibold">{r.name}</span> (Kapasitas {r.capacity} siswa)</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await getAppAPI().DeleteRoom(r.id)
                      await load()
                    }}
                    className="text-xs text-red-700 hover:underline"
                  >
                    Hapus
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
