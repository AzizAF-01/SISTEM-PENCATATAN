import type {
  AppSettings,
  AppUpdateInfo,
  AppUpdateResult,
  AuditLog,
  BranchComparisonRow,
  BranchComparisonSummary,
  CentralEvent,
  ClassGroup,
  DailyShareItem,
  DashboardSummary,
  ImportResult,
  KebumenSchedule,
  MonthlySubjectQuota,
  MonthlySummary,
  RequestImpactPreview,
  Room,
  ScheduleSession,
  SessionValidationResult,
  StudentRequest,
  Subject,
  Tutor,
  TutorCandidate,
  TutorLeave,
  TutorWorkloadItem,
  WeeklyComplianceItem,
  SubjectQuotaProgress
} from '../types'

interface DevMockStore {
  settings: AppSettings
  subjects: Subject[]
  rooms: Room[]
  classes: ClassGroup[]
  tutors: Tutor[]
  quotas: MonthlySubjectQuota[]
  sessions: ScheduleSession[]
  kebumen: KebumenSchedule[]
  tutorLeaves: TutorLeave[]
  requests: StudentRequest[]
  events: CentralEvent[]
  auditLogs: AuditLog[]
  shareStates: Record<string, { status: 'PENDING' | 'SENT' | 'MANUAL_COPIED'; sentAt: string }>
  exemptions: Array<{ id: number; monthYear: string; weekStart: string; reason: string }>
  nextId: number
}

function createInitialStore(): DevMockStore {
  return {
    nextId: 200,
    tutorLeaves: [
      {
        id: 101,
        tutorId: 2,
        tutorName: 'Bu Sari Dewi',
        date: '2026-12-17',
        sessionId: 0,
        sessionLabel: 'Semua Sesi (Seharian)',
        startTime: '',
        endTime: '',
        reason: 'Izin acara keluarga mendadak (Contoh)',
        createdAt: '2026-12-16 09:00:00',
        conflictCount: 0
      }
    ],
    settings: {
      travelBufferMinutes: 30,
      defaultWeeklyTarget: 3,
      defaultContractMinSessions: 24,
      waTutorTemplate:
        'Halo {nama_tentor}, berikut jadwal mengajar tanggal {tanggal}:\n{daftar_sesi}\nTerima kasih.',
      waClassTemplate:
        'Halo {nama_kelas}, berikut jadwal belajar tanggal {tanggal}:\n{daftar_sesi}\nMohon hadir tepat waktu.',
      waAskRequestTemplate:
        'Halo {nama_perwakilan} ({nama_kelas}), silakan kirimkan request mapel atau usulan jadwal untuk minggu depan.',
      backupDir: 'C:\\Users\\Admin\\OneDrive\\Backup-Akademik',
      theme: 'dose'
    },
    subjects: [
      { id: 1, code: 'PK', name: 'Pengetahuan Kuantitatif' },
      { id: 2, code: 'PM', name: 'Penalaran Matematika' },
      { id: 3, code: 'LBI', name: 'Literasi Bahasa Indonesia' },
      { id: 4, code: 'LBE', name: 'Literasi Bahasa Inggris' },
      { id: 5, code: 'PPU', name: 'Pengetahuan & Pemahaman Umum' }
    ],
    rooms: [
      { id: 1, name: 'R-101', capacity: 16 },
      { id: 2, name: 'R-102', capacity: 14 },
      { id: 3, name: 'R-103', capacity: 18 }
    ],
    classes: [
      {
        id: 1,
        name: 'UTBK-1',
        program: 'UTBK Intensif',
        targetWeeklySessions: 3,
        classRepName: 'Nadia Putri',
        classRepWa: '081226001101',
        studentCount: 14
      },
      {
        id: 2,
        name: 'UTBK-2',
        program: 'UTBK Reguler',
        targetWeeklySessions: 3,
        classRepName: 'Rafi Pratama',
        classRepWa: '081226001102',
        studentCount: 12
      },
      {
        id: 3,
        name: 'SMA-11',
        program: 'Reguler SMA',
        targetWeeklySessions: 3,
        classRepName: 'Salsa Kirana',
        classRepWa: '081226001103',
        studentCount: 10
      }
    ],
    tutors: [
      {
        id: 1,
        name: 'Pak Budi Santoso',
        phoneWa: '081327002201',
        employmentType: 'CONTRACT',
        isSharedKebumen: true,
        minMonthlySessions: 24,
        subjectIds: [1, 2],
        subjectCodes: ['PK', 'PM']
      },
      {
        id: 2,
        name: 'Bu Sari Dewi',
        phoneWa: '081327002202',
        employmentType: 'CONTRACT',
        isSharedKebumen: true,
        minMonthlySessions: 24,
        subjectIds: [3, 5],
        subjectCodes: ['LBI', 'PPU']
      },
      {
        id: 3,
        name: 'Mas Dimas Aditya',
        phoneWa: '081327002203',
        employmentType: 'FREELANCE',
        isSharedKebumen: false,
        minMonthlySessions: 0,
        subjectIds: [1, 4],
        subjectCodes: ['PK', 'LBE']
      }
    ],
    quotas: [
      { id: 1, classGroupId: 1, monthYear: '2026-12', subjectId: 1, subjectCode: 'PK', subjectName: 'Pengetahuan Kuantitatif', targetCount: 4 },
      { id: 2, classGroupId: 1, monthYear: '2026-12', subjectId: 2, subjectCode: 'PM', subjectName: 'Penalaran Matematika', targetCount: 4 },
      { id: 3, classGroupId: 2, monthYear: '2026-12', subjectId: 3, subjectCode: 'LBI', subjectName: 'Literasi Bahasa Indonesia', targetCount: 4 },
      { id: 4, classGroupId: 2, monthYear: '2026-12', subjectId: 4, subjectCode: 'LBE', subjectName: 'Literasi Bahasa Inggris', targetCount: 4 }
    ],
    kebumen: [
      {
        id: 1,
        tutorId: 1,
        tutorName: 'Pak Budi Santoso',
        date: '2026-12-17',
        startTime: '15:30',
        endTime: '17:00',
        source: 'IMPORT',
        notes: 'UTBK Kebumen Ruang 1'
      },
      {
        id: 2,
        tutorId: 2,
        tutorName: 'Bu Sari Dewi',
        date: '2026-12-17',
        startTime: '16:00',
        endTime: '17:30',
        source: 'MANUAL',
        notes: 'Kelas Reguler Kebumen'
      }
    ],
    sessions: [
      {
        id: 10,
        classGroupId: 1,
        className: 'UTBK-1',
        subjectId: 1,
        subjectCode: 'PK',
        subjectName: 'Pengetahuan Kuantitatif',
        tutorId: 1,
        tutorName: 'Pak Budi Santoso',
        tutorEmploymentType: 'CONTRACT',
        roomId: 1,
        roomName: 'R-101',
        date: '2026-12-17',
        startTime: '16:00',
        endTime: '17:30',
        monthStatus: 'PUBLISHED',
        executionStatus: 'PLANNED',
        notes: 'Fokus aljabar dan perbandingan kuantitatif',
        kebumenConflictLevel: 'HARD_BLOCK',
        kebumenConflictDetail: 'Mengajar di Kebumen 15:30-17:00'
      },
      {
        id: 11,
        classGroupId: 2,
        className: 'UTBK-2',
        subjectId: 3,
        subjectCode: 'LBI',
        subjectName: 'Literasi Bahasa Indonesia',
        tutorId: 2,
        tutorName: 'Bu Sari Dewi',
        tutorEmploymentType: 'CONTRACT',
        roomId: 2,
        roomName: 'R-102',
        date: '2026-12-17',
        startTime: '18:15',
        endTime: '19:45',
        monthStatus: 'PUBLISHED',
        executionStatus: 'PLANNED',
        notes: 'Latihan pemahaman bacaan',
        kebumenConflictLevel: 'BUFFER_WARNING',
        kebumenConflictDetail: 'Jeda 45 menit dari Kebumen (minimal 60 menit)'
      },
      {
        id: 12,
        classGroupId: 3,
        className: 'SMA-11',
        subjectId: 4,
        subjectCode: 'LBE',
        subjectName: 'Literasi Bahasa Inggris',
        tutorId: 3,
        tutorName: 'Mas Dimas Aditya',
        tutorEmploymentType: 'FREELANCE',
        roomId: 3,
        roomName: 'R-103',
        date: '2026-12-17',
        startTime: '19:00',
        endTime: '20:30',
        monthStatus: 'PUBLISHED',
        executionStatus: 'COMPLETED',
        notes: 'Reading comprehension',
        kebumenConflictLevel: 'NONE',
        kebumenConflictDetail: ''
      },
      {
        id: 13,
        classGroupId: 1,
        className: 'UTBK-1',
        subjectId: 2,
        subjectCode: 'PM',
        subjectName: 'Penalaran Matematika',
        tutorId: 1,
        tutorName: 'Pak Budi Santoso',
        tutorEmploymentType: 'CONTRACT',
        roomId: 1,
        roomName: 'R-101',
        date: '2026-12-18',
        startTime: '16:00',
        endTime: '17:30',
        monthStatus: 'DRAFT',
        executionStatus: 'PLANNED',
        notes: 'Bab peluang dan statistika',
        kebumenConflictLevel: 'NONE',
        kebumenConflictDetail: ''
      }
    ],
    requests: [
      {
        id: 1,
        classGroupId: 1,
        className: 'UTBK-1',
        requesterName: 'Nadia Putri',
        requestType: 'SUBJECT_REQUEST',
        requestedSubjectId: 2,
        requestedSubjectName: 'PM - Penalaran Matematika',
        targetSessionId: 0,
        preferredDate: '2026-12-20',
        preferredStartTime: '16:00',
        preferredEndTime: '17:30',
        reason: 'Pendalaman soal cerita matriks sebelum Try Out',
        status: 'PENDING',
        decisionNote: '',
        createdAt: '2026-12-17 08:30'
      }
    ],
    events: [
      {
        id: 1,
        title: 'Try Out UTBK Nasional #2',
        eventType: 'TRY_OUT',
        startDate: '2026-12-27',
        endDate: '2026-12-27',
        blocksRegular: true,
        notes: 'Wajib serentak pukul 08:00 WIB',
        status: 'PLANNED',
        checklist: [
          { id: 1, eventId: 1, taskName: 'Konfirmasi ruang dan pengawas lokal', picName: 'Admin Cabang', dueDate: '2026-12-23', status: 'DONE' },
          { id: 2, eventId: 1, taskName: 'Cetak lembar berita acara & absensi', picName: 'Admin Cabang', dueDate: '2026-12-25', status: 'DONE' },
          { id: 3, eventId: 1, taskName: 'Broadcast pengingat peserta via WA kelas', picName: 'Koordinator Kelas', dueDate: '2026-12-26', status: 'TODO' }
        ],
        impactedSessions: []
      }
    ],
    auditLogs: [
      {
        id: 1,
        entityType: 'ScheduleSession',
        entityId: 10,
        action: 'CONFLICT_FLAGGED',
        detail: 'Sesi UTBK-1 16:00-17:30 terdeteksi bentrok dengan jadwal Pak Budi Santoso di Kebumen.',
        createdAt: '2026-12-17 07:45'
      },
      {
        id: 2,
        entityType: 'MonthlySchedule',
        entityId: 202612,
        action: 'PUBLISH',
        detail: 'Jadwal minggu ke-3 bulan 2026-12 dipublikasikan ke Jadwal Harian.',
        createdAt: '2026-12-16 17:10'
      }
    ],
    shareStates: {
      'TUTOR-1': { status: 'PENDING', sentAt: '' },
      'TUTOR-2': { status: 'SENT', sentAt: '2026-12-17 08:00' },
      'TUTOR-3': { status: 'MANUAL_COPIED', sentAt: '2026-12-17 08:05' },
      'CLASS-1': { status: 'PENDING', sentAt: '' },
      'CLASS-2': { status: 'SENT', sentAt: '2026-12-17 08:12' },
      'CLASS-3': { status: 'PENDING', sentAt: '' }
    },
    exemptions: []
  }
}

let store: DevMockStore = createInitialStore()

function buildWeeklyCompliance(monthYear: string): WeeklyComplianceItem[] {
  const weeks = [
    { weekIndex: 1, weekStart: `${monthYear}-01`, weekEnd: `${monthYear}-06` },
    { weekIndex: 2, weekStart: `${monthYear}-07`, weekEnd: `${monthYear}-13` },
    { weekIndex: 3, weekStart: `${monthYear}-14`, weekEnd: `${monthYear}-20` }
  ]
  const out: WeeklyComplianceItem[] = []
  for (const cls of store.classes) {
    for (const wk of weeks) {
      const ex = store.exemptions.find((e) => e.monthYear === monthYear && e.weekStart === wk.weekStart)
      const count = store.sessions.filter(
        (s) => s.classGroupId === cls.id && s.date >= wk.weekStart && s.date <= wk.weekEnd && s.executionStatus !== 'CANCELLED'
      ).length
      const status: WeeklyComplianceItem['status'] = ex
        ? count < cls.targetWeeklySessions
          ? 'PERLU_RESCHEDULE'
          : count === cls.targetWeeklySessions
            ? 'PAS'
            : 'LEBIH'
        : count < cls.targetWeeklySessions
          ? 'KURANG'
          : count === cls.targetWeeklySessions
            ? 'PAS'
            : 'LEBIH'
      out.push({
        classGroupId: cls.id,
        className: cls.name,
        weekIndex: wk.weekIndex,
        weekStart: wk.weekStart,
        weekEnd: wk.weekEnd,
        scheduledCount: count,
        targetCount: cls.targetWeeklySessions,
        status,
        isExempt: Boolean(ex),
        exemptReason: ex?.reason || ''
      })
    }
  }
  return out
}

function buildSubjectQuotas(monthYear: string): SubjectQuotaProgress[] {
  return store.quotas
    .filter((q) => q.monthYear === monthYear)
    .map((q) => {
      const cls = store.classes.find((c) => c.id === q.classGroupId)
      const relevant = store.sessions.filter(
        (s) => s.classGroupId === q.classGroupId && s.subjectId === q.subjectId && s.date.startsWith(monthYear)
      )
      const scheduledCount = relevant.length
      const completedCount = relevant.filter((s) => s.executionStatus === 'COMPLETED').length
      const status: SubjectQuotaProgress['status'] =
        scheduledCount < q.targetCount ? 'KURANG' : scheduledCount === q.targetCount ? 'PAS' : 'LEBIH'
      return {
        classGroupId: q.classGroupId,
        className: cls?.name || `Kelas #${q.classGroupId}`,
        subjectId: q.subjectId,
        subjectCode: q.subjectCode,
        subjectName: q.subjectName,
        targetCount: q.targetCount,
        scheduledCount,
        completedCount,
        status
      }
    })
}

function buildTutorWorkloads(monthYear: string): TutorWorkloadItem[] {
  return store.tutors.map((t) => {
    const count = store.sessions.filter((s) => s.tutorId === t.id && s.date.startsWith(monthYear)).length
    return {
      tutorId: t.id,
      tutorName: t.name,
      employmentType: t.employmentType,
      isSharedKebumen: t.isSharedKebumen,
      sessionCount: count,
      totalHours: count * 1.5,
      minMonthlySessions: t.minMonthlySessions,
      belowMinTarget: t.employmentType === 'CONTRACT' && count < t.minMonthlySessions,
      freelanceAlert: t.employmentType === 'FREELANCE' && count > 2,
      alertDetail: t.employmentType === 'CONTRACT' && count < t.minMonthlySessions ? 'Masih di bawah target minimum kontrak' : ''
    }
  })
}

function buildShareItems(date: string, isUpdate: boolean): DailyShareItem[] {
  const daily = store.sessions.filter((s) => s.date === date && s.executionStatus !== 'CANCELLED')
  const items: DailyShareItem[] = []
  const prefix = isUpdate ? '[UPDATE JADWAL] ' : ''

  for (const t of store.tutors) {
    const mine = daily.filter((s) => s.tutorId === t.id)
    if (mine.length === 0) continue
    const key = `TUTOR-${t.id}`
    const st = store.shareStates[key] || { status: 'PENDING', sentAt: '' }
    const lines = mine.map((s) => `- ${s.startTime}-${s.endTime} | ${s.className} (${s.subjectCode}) | Ruang ${s.roomName}`).join('\n')
    const body = `${prefix}Jadwal Mengajar ${t.name} (${date}):\n${lines}`
    items.push({
      recipientType: 'TUTOR',
      recipientId: t.id,
      recipientName: t.name,
      phoneWa: t.phoneWa,
      sessionCount: mine.length,
      messageBody: body,
      whatsAppUrl: `https://wa.me/${t.phoneWa}?text=${encodeURIComponent(body)}`,
      isUpdateNotice: isUpdate,
      status: st.status,
      sentAt: st.sentAt
    })
  }

  for (const c of store.classes) {
    const mine = daily.filter((s) => s.classGroupId === c.id)
    if (mine.length === 0) continue
    const key = `CLASS-${c.id}`
    const st = store.shareStates[key] || { status: 'PENDING', sentAt: '' }
    const lines = mine.map((s) => `- ${s.startTime}-${s.endTime} | ${s.subjectCode} bersama ${s.tutorName} (${s.roomName})`).join('\n')
    const body = `${prefix}Jadwal Belajar ${c.name} (${date}):\n${lines}`
    items.push({
      recipientType: 'CLASS',
      recipientId: c.id,
      recipientName: c.name,
      phoneWa: c.classRepWa,
      sessionCount: mine.length,
      messageBody: body,
      whatsAppUrl: `https://wa.me/${c.classRepWa}?text=${encodeURIComponent(body)}`,
      isUpdateNotice: isUpdate,
      status: st.status,
      sentAt: st.sentAt
    })
  }

  return items
}

export function getDevMockAPI() {
  return {
    async GetSettings(): Promise<AppSettings> {
      return { ...store.settings }
    },
    async SaveSettings(cfg: AppSettings): Promise<void> {
      store.settings = { ...cfg }
    },
    async SeedDemoData(): Promise<void> {
      store = createInitialStore()
    },
    async ResetAllData(): Promise<void> {
      store = {
        ...createInitialStore(),
        classes: [],
        tutors: [],
        quotas: [],
        sessions: [],
        kebumen: [],
        requests: [],
        events: [],
        auditLogs: []
      }
    },
    async GetAuditLogs(): Promise<AuditLog[]> {
      return [...store.auditLogs]
    },
    async ChooseBackupDirectoryDialog(): Promise<string> {
      return store.settings.backupDir
    },
    async BackupDatabaseDialog(): Promise<string> {
      return `${store.settings.backupDir}\\backup-akademik-2026-12-17.db`
    },
    async RestoreDatabaseDialog(): Promise<string> {
      return ''
    },
    async GetDBPath(): Promise<string> {
      return 'C:\\Users\\Admin\\AppData\\Local\\SistemPencatatan\\akademik.db'
    },

    async GetSubjects(): Promise<Subject[]> {
      return [...store.subjects]
    },
    async SaveSubject(sub: Partial<Subject>): Promise<number> {
      if (sub.id && sub.id > 0) {
        store.subjects = store.subjects.map((s) =>
          s.id === sub.id ? { ...s, code: sub.code || s.code, name: sub.name || s.name } : s
        )
        return sub.id
      }
      const id = ++store.nextId
      store.subjects.push({ id, code: sub.code || 'MAPEL', name: sub.name || 'Mapel Baru' })
      return id
    },
    async DeleteSubject(id: number): Promise<void> {
      store.subjects = store.subjects.filter((s) => s.id !== id)
    },

    async GetRooms(): Promise<Room[]> {
      return [...store.rooms]
    },
    async SaveRoom(r: Partial<Room>): Promise<number> {
      if (r.id && r.id > 0) {
        store.rooms = store.rooms.map((rm) =>
          rm.id === r.id ? { ...rm, name: r.name || rm.name, capacity: r.capacity || rm.capacity } : rm
        )
        return r.id
      }
      const id = ++store.nextId
      store.rooms.push({ id, name: r.name || 'R-Baru', capacity: r.capacity || 15 })
      return id
    },
    async DeleteRoom(id: number): Promise<void> {
      store.rooms = store.rooms.filter((r) => r.id !== id)
    },

    async GetClasses(): Promise<ClassGroup[]> {
      return [...store.classes]
    },
    async SaveClass(c: Partial<ClassGroup>): Promise<number> {
      if (c.id && c.id > 0) {
        store.classes = store.classes.map((cls) =>
          cls.id === c.id
            ? {
                ...cls,
                name: c.name ?? cls.name,
                program: c.program ?? cls.program,
                targetWeeklySessions: c.targetWeeklySessions ?? cls.targetWeeklySessions,
                classRepName: c.classRepName ?? cls.classRepName,
                classRepWa: c.classRepWa ?? cls.classRepWa,
                studentCount: c.studentCount ?? cls.studentCount
              }
            : cls
        )
        return c.id
      }
      const id = ++store.nextId
      store.classes.push({
        id,
        name: c.name || 'Kelas Baru',
        program: c.program || 'UTBK',
        targetWeeklySessions: c.targetWeeklySessions || 3,
        classRepName: c.classRepName || '',
        classRepWa: c.classRepWa || '',
        studentCount: c.studentCount || 12
      })
      return id
    },
    async DeleteClass(id: number): Promise<void> {
      store.classes = store.classes.filter((c) => c.id !== id)
    },

    async GetMonthlyQuotas(monthYear: string): Promise<MonthlySubjectQuota[]> {
      return store.quotas.filter((q) => q.monthYear === monthYear)
    },
    async SaveMonthlyQuota(q: Partial<MonthlySubjectQuota>): Promise<void> {
      const sub = store.subjects.find((s) => s.id === q.subjectId)
      const existing = store.quotas.find(
        (item) =>
          item.classGroupId === (q.classGroupId || 1) &&
          item.monthYear === (q.monthYear || '2026-12') &&
          item.subjectId === (q.subjectId || 1)
      )
      if (existing) {
        existing.targetCount = q.targetCount ?? existing.targetCount
        return
      }
      store.quotas.push({
        id: ++store.nextId,
        classGroupId: q.classGroupId || 1,
        monthYear: q.monthYear || '2026-12',
        subjectId: q.subjectId || 1,
        subjectCode: sub?.code || 'PK',
        subjectName: sub?.name || 'Mapel',
        targetCount: q.targetCount || 4
      })
    },
    async DeleteMonthlyQuota(id: number): Promise<void> {
      store.quotas = store.quotas.filter((q) => q.id !== id)
    },

    async GetTutors(): Promise<Tutor[]> {
      return [...store.tutors]
    },
    async SaveTutor(t: Partial<Tutor>): Promise<number> {
      const subjectIds = t.subjectIds || []
      const subjectCodes = store.subjects.filter((s) => subjectIds.includes(s.id)).map((s) => s.code)
      if (t.id && t.id > 0) {
        store.tutors = store.tutors.map((tut) =>
          tut.id === t.id
            ? {
                ...tut,
                name: t.name ?? tut.name,
                phoneWa: t.phoneWa ?? tut.phoneWa,
                employmentType: t.employmentType ?? tut.employmentType,
                isSharedKebumen: t.isSharedKebumen ?? tut.isSharedKebumen,
                minMonthlySessions: t.minMonthlySessions ?? tut.minMonthlySessions,
                subjectIds,
                subjectCodes
              }
            : tut
        )
        return t.id
      }
      const id = ++store.nextId
      store.tutors.push({
        id,
        name: t.name || 'Tentor Baru',
        phoneWa: t.phoneWa || '',
        employmentType: t.employmentType || 'CONTRACT',
        isSharedKebumen: Boolean(t.isSharedKebumen),
        minMonthlySessions: t.minMonthlySessions || 0,
        subjectIds,
        subjectCodes
      })
      return id
    },
    async DeleteTutor(id: number): Promise<void> {
      store.tutors = store.tutors.filter((t) => t.id !== id)
    },

    async GetMonthlySummary(monthYear: string): Promise<MonthlySummary> {
      const matchesLeave = (lv: TutorLeave, s: ScheduleSession) => {
        if (lv.tutorId !== s.tutorId || lv.date !== s.date) return false
        if (lv.sessionId > 0) return lv.sessionId === s.id
        if (!lv.startTime && !lv.endTime) return true
        return s.startTime < lv.endTime && lv.startTime < s.endTime
      }
      const enrich = (s: ScheduleSession): ScheduleSession => {
        if (s.executionStatus === 'CANCELLED' || s.executionStatus === 'RESCHEDULED') return s
        const matched = store.tutorLeaves.filter((lv) => matchesLeave(lv, s))
        if (!matched.length) return { ...s, tutorOnLeave: false, tutorLeaveId: 0, tutorLeaveSession: '', tutorLeaveReason: '' }
        return {
          ...s,
          tutorOnLeave: true,
          tutorLeaveId: matched[0].id,
          tutorLeaveSession: matched.map((m) => m.sessionLabel || 'Semua Sesi (Seharian)').join('; '),
          tutorLeaveReason: matched.map((m) => m.reason).join('; ')
        }
      }
      const sessions = store.sessions.filter((s) => s.date.startsWith(monthYear)).map(enrich)
      const tutorWorkloads = buildTutorWorkloads(monthYear)
      const contract = tutorWorkloads.filter((w) => w.employmentType === 'CONTRACT')
      const freelance = tutorWorkloads.filter((w) => w.employmentType === 'FREELANCE')
      const contractAvg = contract.length ? contract.reduce((a, b) => a + b.sessionCount, 0) / contract.length : 0
      const freelanceAvg = freelance.length ? freelance.reduce((a, b) => a + b.sessionCount, 0) / freelance.length : 0
      return {
        monthYear,
        publishStatus: sessions.some((s) => s.monthStatus === 'DRAFT') ? 'MIXED' : 'PUBLISHED',
        sessions,
        weeklyCompliance: buildWeeklyCompliance(monthYear),
        subjectQuotas: buildSubjectQuotas(monthYear),
        tutorWorkloads,
        exemptions: [...store.exemptions],
        contractAvgSessions: contractAvg,
        freelanceAvgSessions: freelanceAvg,
        contractPriorityAlert: 'Prioritaskan tentor kontrak sebelum menambah jam freelance.',
        totalConflicts: sessions.filter((s) => s.kebumenConflictLevel === 'HARD_BLOCK').length,
        totalTutorLeaves: sessions.filter((s) => s.tutorOnLeave).length
      }
    },
    async SaveSession(sess: Partial<ScheduleSession>, _confirmWarnings: boolean): Promise<SessionValidationResult> {
      const cls = store.classes.find((c) => c.id === sess.classGroupId)
      const sub = store.subjects.find((s) => s.id === sess.subjectId)
      const tut = store.tutors.find((t) => t.id === sess.tutorId)
      const rm = store.rooms.find((r) => r.id === sess.roomId)
      const id = sess.id && sess.id > 0 ? sess.id : ++store.nextId
      const next: ScheduleSession = {
        id,
        classGroupId: sess.classGroupId || 1,
        className: cls?.name || 'UTBK-1',
        subjectId: sess.subjectId || 1,
        subjectCode: sub?.code || 'PK',
        subjectName: sub?.name || 'Mapel',
        tutorId: sess.tutorId || 1,
        tutorName: tut?.name || 'Tentor',
        tutorEmploymentType: tut?.employmentType || 'CONTRACT',
        roomId: sess.roomId || 1,
        roomName: rm?.name || 'R-101',
        date: sess.date || '2026-12-17',
        startTime: sess.startTime || '16:00',
        endTime: sess.endTime || '17:30',
        monthStatus: sess.monthStatus || 'DRAFT',
        executionStatus: sess.executionStatus || 'PLANNED',
        notes: sess.notes || '',
        kebumenConflictLevel: 'NONE',
        kebumenConflictDetail: ''
      }
      const idx = store.sessions.findIndex((s) => s.id === id)
      if (idx >= 0) store.sessions[idx] = next
      else store.sessions.push(next)
      return {
        allowed: true,
        hardErrors: [],
        warnings: [],
        kebumenLevel: 'NONE',
        kebumenDetail: '',
        savedSessionId: id,
        requiresConfirm: false
      }
    },
    async DeleteSession(id: number): Promise<void> {
      store.sessions = store.sessions.filter((s) => s.id !== id)
    },
    async PublishMonth(monthYear: string): Promise<void> {
      store.sessions = store.sessions.map((s) => (s.date.startsWith(monthYear) ? { ...s, monthStatus: 'PUBLISHED' } : s))
    },
    async CopyWeekSessions(_sourceWeekStart: string, _targetWeekStart: string): Promise<ImportResult> {
      return { importedCount: 2, skippedCount: 0, warnings: [] }
    },
    async ToggleWeekExemption(monthYear: string, weekStart: string, reason: string): Promise<void> {
      const idx = store.exemptions.findIndex((e) => e.monthYear === monthYear && e.weekStart === weekStart)
      if (idx >= 0) store.exemptions.splice(idx, 1)
      else store.exemptions.push({ id: ++store.nextId, monthYear, weekStart, reason })
    },

    async GetDailySessions(date: string): Promise<ScheduleSession[]> {
      return store.sessions
        .filter((s) => s.date === date)
        .map((s) => {
          if (s.executionStatus === 'CANCELLED' || s.executionStatus === 'RESCHEDULED') return s
          const matched = store.tutorLeaves.filter((lv) => {
            if (lv.tutorId !== s.tutorId || lv.date !== s.date) return false
            if (lv.sessionId > 0) return lv.sessionId === s.id
            if (!lv.startTime && !lv.endTime) return true
            return s.startTime < lv.endTime && lv.startTime < s.endTime
          })
          if (!matched.length) return { ...s, tutorOnLeave: false, tutorLeaveId: 0, tutorLeaveSession: '', tutorLeaveReason: '' }
          return {
            ...s,
            tutorOnLeave: true,
            tutorLeaveId: matched[0].id,
            tutorLeaveSession: matched.map((m) => m.sessionLabel || 'Semua Sesi (Seharian)').join('; '),
            tutorLeaveReason: matched.map((m) => m.reason).join('; ')
          }
        })
    },
    async RankTutorsForSlot(_subjectId: number, date: string, startTime: string, endTime: string, excludeSessionId: number): Promise<TutorCandidate[]> {
      return store.tutors.map((t, idx) => {
        const matched = store.tutorLeaves.filter((lv) => {
          if (lv.tutorId !== t.id || lv.date !== date) return false
          if (lv.sessionId > 0) {
            if (excludeSessionId > 0 && lv.sessionId === excludeSessionId) return true
            return Boolean(lv.startTime && lv.endTime && startTime < lv.endTime && lv.startTime < endTime)
          }
          if (!lv.startTime && !lv.endTime) return true
          return startTime < lv.endTime && lv.startTime < endTime
        })
        return {
          tutorId: t.id,
          tutorName: t.name,
          employmentType: t.employmentType,
          currentMonthCount: store.sessions.filter((s) => s.tutorId === t.id).length,
          localConflict: '',
          kebumenLevel: 'NONE',
          kebumenDetail: '',
          recommendedPriority: idx + 1,
          available: true,
          onLeave: matched.length > 0,
          leaveReason: matched.map((m) => m.reason).join('; ')
        }
      })
    },
    async GetTutorLeaves(monthOrDate: string): Promise<TutorLeave[]> {
      const q = (monthOrDate || '').trim()
      const filtered = store.tutorLeaves.filter((lv) => {
        if (!q) return true
        if (q.length === 7) return lv.date.startsWith(q)
        return lv.date === q
      })
      return filtered.map((lv) => ({
        ...lv,
        conflictCount: store.sessions.filter((s) => {
          if (s.executionStatus === 'CANCELLED' || s.executionStatus === 'RESCHEDULED') return false
          if (lv.tutorId !== s.tutorId || lv.date !== s.date) return false
          if (lv.sessionId > 0) return lv.sessionId === s.id
          if (!lv.startTime && !lv.endTime) return true
          return s.startTime < lv.endTime && lv.startTime < s.endTime
        }).length
      }))
    },
    async SaveTutorLeave(leave: Partial<TutorLeave>): Promise<number> {
      const tut = store.tutors.find((t) => t.id === leave.tutorId)
      const id = leave.id && leave.id > 0 ? leave.id : ++store.nextId
      const startTime = (leave.startTime || '').trim()
      const endTime = (leave.endTime || '').trim()
      const sessionLabel =
        (leave.sessionLabel || '').trim() ||
        (startTime && endTime ? `Sesi ${startTime}-${endTime}` : 'Semua Sesi (Seharian)')
      const next: TutorLeave = {
        id,
        tutorId: leave.tutorId || 1,
        tutorName: tut?.name || 'Tentor',
        date: (leave.date || '2026-12-17').trim(),
        sessionId: leave.sessionId || 0,
        sessionLabel,
        startTime,
        endTime,
        reason: (leave.reason || '').trim(),
        createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
        conflictCount: 0
      }
      const idx = store.tutorLeaves.findIndex((x) => x.id === id)
      if (idx >= 0) store.tutorLeaves[idx] = next
      else store.tutorLeaves.push(next)
      return id
    },
    async DeleteTutorLeave(id: number): Promise<void> {
      store.tutorLeaves = store.tutorLeaves.filter((x) => x.id !== id)
    },
    async PreviewTutorLeaveConflicts(
      tutorId: number,
      date: string,
      sessionId: number,
      startTime: string,
      endTime: string
    ): Promise<ScheduleSession[]> {
      return store.sessions.filter((s) => {
        if (s.executionStatus === 'CANCELLED' || s.executionStatus === 'RESCHEDULED') return false
        if (s.tutorId !== tutorId || s.date !== date) return false
        if (sessionId > 0) return s.id === sessionId
        if (!startTime && !endTime) return true
        return s.startTime < endTime && startTime < s.endTime
      })
    },
    async GetDailyShareItems(date: string, isUpdate: boolean): Promise<DailyShareItem[]> {
      return buildShareItems(date, isUpdate)
    },
    async MarkShareStatus(item: DailyShareItem, _date: string, status: string): Promise<void> {
      const key = `${item.recipientType}-${item.recipientId}`
      store.shareStates[key] = {
        status: status as 'PENDING' | 'SENT' | 'MANUAL_COPIED',
        sentAt: new Date().toISOString().slice(0, 16).replace('T', ' ')
      }
    },
    async OpenWhatsAppURL(): Promise<void> {
      // No-op in browser dev preview
    },

    async GetKebumenSchedules(monthOrDate: string): Promise<KebumenSchedule[]> {
      return store.kebumen.filter((k) => k.date.startsWith(monthOrDate))
    },
    async SaveKebumenSchedule(k: Partial<KebumenSchedule>): Promise<number> {
      const id = ++store.nextId
      const tut = store.tutors.find((t) => t.id === k.tutorId)
      store.kebumen.push({
        id,
        tutorId: k.tutorId || 1,
        tutorName: tut?.name || 'Tentor',
        date: k.date || '2026-12-17',
        startTime: k.startTime || '09:00',
        endTime: k.endTime || '10:30',
        source: k.source || 'MANUAL',
        notes: k.notes || ''
      })
      return id
    },
    async DeleteKebumenSchedule(id: number): Promise<void> {
      store.kebumen = store.kebumen.filter((k) => k.id !== id)
    },
    async DownloadKebumenTemplateDialog(): Promise<string> {
      return 'C:\\Users\\Admin\\Downloads\\template-kebumen.xlsx'
    },
    async ImportKebumenFileDialog(): Promise<ImportResult> {
      return { importedCount: 0, skippedCount: 0, warnings: [] }
    },
    async QuickPasteKebumen(text: string): Promise<ImportResult> {
      const lines = text.split('\n').filter((l) => l.trim().length > 0)
      return { importedCount: lines.length, skippedCount: 0, warnings: [] }
    },

    async GetRequests(): Promise<StudentRequest[]> {
      return [...store.requests]
    },
    async CreateRequest(req: Partial<StudentRequest>): Promise<number> {
      const id = ++store.nextId
      const cls = store.classes.find((c) => c.id === req.classGroupId)
      const sub = store.subjects.find((s) => s.id === req.requestedSubjectId)
      store.requests.push({
        id,
        classGroupId: req.classGroupId || 1,
        className: cls?.name || 'UTBK-1',
        requesterName: req.requesterName || 'Siswa',
        requestType: req.requestType || 'SUBJECT_REQUEST',
        requestedSubjectId: req.requestedSubjectId || 0,
        requestedSubjectName: sub ? `${sub.code} - ${sub.name}` : '',
        targetSessionId: 0,
        preferredDate: req.preferredDate || '2026-12-20',
        preferredStartTime: req.preferredStartTime || '16:00',
        preferredEndTime: req.preferredEndTime || '17:30',
        reason: req.reason || '',
        status: 'PENDING',
        decisionNote: '',
        createdAt: '2026-12-17 09:00'
      })
      return id
    },
    async RejectRequest(id: number, reason: string): Promise<void> {
      store.requests = store.requests.map((r) => (r.id === id ? { ...r, status: 'REJECTED', decisionNote: reason } : r))
    },
    async GetAskRequestMessage(classGroupId: number): Promise<DailyShareItem> {
      const cls = store.classes.find((c) => c.id === classGroupId)
      const msg = `Halo ${cls?.classRepName || 'Perwakilan'} (${cls?.name || 'Kelas'}), silakan kirimkan request mapel atau ganti jam untuk jadwal minggu depan.`
      return {
        recipientType: 'CLASS',
        recipientId: classGroupId,
        recipientName: cls?.name || 'Kelas',
        phoneWa: cls?.classRepWa || '',
        sessionCount: 0,
        messageBody: msg,
        whatsAppUrl: `https://wa.me/${cls?.classRepWa || ''}?text=${encodeURIComponent(msg)}`,
        isUpdateNotice: false,
        status: 'PENDING',
        sentAt: ''
      }
    },
    async ImportRequestsCSVDialog(): Promise<ImportResult> {
      return { importedCount: 0, skippedCount: 0, warnings: [] }
    },
    async PreviewRequestImpact(reqId: number): Promise<RequestImpactPreview> {
      const req = store.requests.find((r) => r.id === reqId)
      return {
        requestId: reqId,
        canApply: true,
        hardBlocks: [],
        warnings: [],
        weeklyImpact: 'Menambah 1 sesi pada minggu ke-3 (menuju target 3x/minggu)',
        quotaImpact: 'Mendukung kuota bulanan PM (target 4x)',
        kebumenCheck: 'Tidak ada bentrok jadwal Kebumen pada slot usulan',
        suggestedTutors: await this.RankTutorsForSlot(
          req?.requestedSubjectId || 0,
          req?.preferredDate || '',
          req?.preferredStartTime || '',
          req?.preferredEndTime || '',
          req?.targetSessionId || 0
        )
      }
    },
    async ApproveRequest(
      reqId: number,
      tutorId: number,
      roomId: number,
      date: string,
      startTime: string,
      endTime: string,
      note: string
    ): Promise<SessionValidationResult> {
      const req = store.requests.find((r) => r.id === reqId)
      if (req) {
        await this.SaveSession(
          {
            classGroupId: req.classGroupId,
            subjectId: req.requestedSubjectId || 1,
            tutorId,
            roomId,
            date,
            startTime,
            endTime,
            monthStatus: 'DRAFT',
            executionStatus: 'PLANNED',
            notes: note
          },
          true
        )
        store.requests = store.requests.map((r) => (r.id === reqId ? { ...r, status: 'APPROVED', decisionNote: note } : r))
      }
      return {
        allowed: true,
        hardErrors: [],
        warnings: [],
        kebumenLevel: 'NONE',
        kebumenDetail: '',
        savedSessionId: reqId,
        requiresConfirm: false
      }
    },

    async GetEvents(): Promise<CentralEvent[]> {
      return [...store.events]
    },
    async CreateEventWithTemplate(ev: Partial<CentralEvent>): Promise<number> {
      const id = ++store.nextId
      store.events.push({
        id,
        title: ev.title || 'Event Pusat',
        eventType: ev.eventType || 'TRY_OUT',
        startDate: ev.startDate || '2026-12-27',
        endDate: ev.endDate || '2026-12-27',
        blocksRegular: Boolean(ev.blocksRegular),
        notes: ev.notes || '',
        status: 'PLANNED',
        checklist: [
          { id: ++store.nextId, eventId: id, taskName: 'Konfirmasi ruang dan pengawas lokal', picName: 'Admin Cabang', dueDate: ev.startDate || '2026-12-25', status: 'TODO' }
        ],
        impactedSessions: []
      })
      return id
    },
    async ToggleChecklistItem(itemId: number, status: string): Promise<void> {
      store.events = store.events.map((ev) => ({
        ...ev,
        checklist: ev.checklist.map((item) =>
          item.id === itemId ? { ...item, status: status as 'TODO' | 'IN_PROGRESS' | 'DONE' } : item
        )
      }))
    },
    async DeleteEvent(id: number): Promise<void> {
      store.events = store.events.filter((e) => e.id !== id)
    },

    async GetDashboardSummary(todayDate: string): Promise<DashboardSummary> {
      const month = todayDate.slice(0, 7)
      const todaySessions = store.sessions
        .filter((s) => s.date === todayDate)
        .map((s) => {
          if (s.executionStatus === 'CANCELLED' || s.executionStatus === 'RESCHEDULED') return s
          const matched = store.tutorLeaves.filter((lv) => {
            if (lv.tutorId !== s.tutorId || lv.date !== s.date) return false
            if (lv.sessionId > 0) return lv.sessionId === s.id
            if (!lv.startTime && !lv.endTime) return true
            return s.startTime < lv.endTime && lv.startTime < s.endTime
          })
          if (!matched.length) return { ...s, tutorOnLeave: false, tutorLeaveId: 0, tutorLeaveSession: '', tutorLeaveReason: '' }
          return {
            ...s,
            tutorOnLeave: true,
            tutorLeaveId: matched[0].id,
            tutorLeaveSession: matched.map((m) => m.sessionLabel || 'Semua Sesi (Seharian)').join('; '),
            tutorLeaveReason: matched.map((m) => m.reason).join('; ')
          }
        })
      const todayConflicts = todaySessions.filter((s) => s.kebumenConflictLevel === 'HARD_BLOCK')
      const weekly = buildWeeklyCompliance(month)
      const tutorWorkloads = buildTutorWorkloads(month)
      const contract = tutorWorkloads.filter((w) => w.employmentType === 'CONTRACT')
      const freelance = tutorWorkloads.filter((w) => w.employmentType === 'FREELANCE')
      const contractAvg = contract.length ? contract.reduce((a, b) => a + b.sessionCount, 0) / contract.length : 0
      const freelanceAvg = freelance.length ? freelance.reduce((a, b) => a + b.sessionCount, 0) / freelance.length : 0
      const shares = buildShareItems(todayDate, false)

      return {
        hasData: store.classes.length > 0 || store.sessions.length > 0,
        todayDate,
        currentMonth: month,
        todaySessions,
        todayConflicts,
        classesUnderWeekly: weekly.filter((w) => w.status === 'KURANG' || w.status === 'PERLU_RESCHEDULE').slice(0, 5),
        subjectQuotas: buildSubjectQuotas(month),
        tutorWorkloads,
        contractAvgSessions: contractAvg,
        freelanceAvgSessions: freelanceAvg,
        contractPriorityAlert: 'Pastikan kuota minimum tentor kontrak tercapai sebelum penugasan freelance.',
        pendingRequestsCount: store.requests.filter((r) => r.status === 'PENDING').length,
        pendingRequests: store.requests.filter((r) => r.status === 'PENDING'),
        upcomingEvents: store.events,
        todaySharePending: shares.filter((s) => s.status === 'PENDING').length,
        todayShareTotal: shares.length
      }
    },
    async ExportMonthlyReportDialog(monthYear: string): Promise<string> {
      return `C:\\Users\\Admin\\Documents\\Laporan-Akademik-${monthYear}.xlsx`
    },
    async DownloadStandardScheduleTemplateDialog(): Promise<string> {
      return 'C:\\Users\\Admin\\Downloads\\template-jadwal-baku.xlsx'
    },
    async ImportStandardScheduleDialog(_scope: string, _filterValue: string): Promise<ImportResult> {
      return { importedCount: 2, skippedCount: 0, warnings: [] }
    },
    async GetBranchComparison(monthYear: string): Promise<BranchComparisonSummary> {
      const parseMin = (hhmm: string) => {
        const [h, m] = hhmm.split(':').map(Number)
        return h * 60 + m
      }
      const rows: BranchComparisonRow[] = []
      const activeG = store.sessions.filter(
        (s) => s.date.startsWith(monthYear) && s.executionStatus !== 'CANCELLED' && s.executionStatus !== 'RESCHEDULED'
      )
      const activeK = store.kebumen.filter((k) => k.date.startsWith(monthYear))
      const buf = Math.max(30, store.settings.travelBufferMinutes)
      const keys = new Set<string>([
        ...activeG.map((s) => `${s.date}|${s.tutorId}`),
        ...activeK.map((k) => `${k.date}|${k.tutorId}`)
      ])
      let conflictCount = 0
      let longGapCount = 0
      let safeTransitionCount = 0
      let crossBranchDays = 0

      for (const k of keys) {
        const [date, tidStr] = k.split('|')
        const tid = Number(tidStr)
        const tut = store.tutors.find((t) => t.id === tid)
        const gs = activeG.filter((s) => s.date === date && s.tutorId === tid)
        const ks = activeK.filter((kb) => kb.date === date && kb.tutorId === tid)
        if (gs.length > 0 && ks.length > 0) {
          crossBranchDays++
          for (const g of gs) {
            for (const kb of ks) {
              const gS = parseMin(g.startTime)
              const gE = parseMin(g.endTime)
              const kS = parseMin(kb.startTime)
              const kE = parseMin(kb.endTime)
              let gap = -1
              let status: BranchComparisonRow['status'] = 'SAFE_TRANSITION'
              let detail = ''
              if (gS < kE && kS < gE) {
                status = 'HARD_BLOCK'
                detail = 'Bentrok langsung antara Kebumen dan Gombong'
                conflictCount++
              } else {
                gap = gE <= kS ? kS - gE : gS - kE
                if (gap < buf) {
                  status = 'HARD_BLOCK'
                  detail = `Jeda hanya ${gap} menit (< buffer minimal ${buf} menit)`
                  conflictCount++
                } else if (gap > 120) {
                  status = 'BUFFER_WARNING'
                  detail = `Jeda kosong ${gap} menit (> 120 menit, kurang efisien)`
                  longGapCount++
                } else {
                  status = 'SAFE_TRANSITION'
                  detail = `Transisi aman dan efisien (jeda ${gap} menit)`
                  safeTransitionCount++
                }
              }
              rows.push({
                date,
                tutorId: tid,
                tutorName: tut?.name || g.tutorName,
                employmentType: tut?.employmentType || g.tutorEmploymentType,
                gombongTime: `${g.startTime}-${g.endTime}`,
                gombongDetail: `${g.className} (${g.subjectCode}) - ${g.roomName}`,
                kebumenTime: `${kb.startTime}-${kb.endTime}`,
                kebumenDetail: kb.notes || 'Jadwal Kebumen',
                gapMinutes: gap,
                status,
                statusDetail: detail
              })
            }
          }
        } else {
          for (const g of gs) {
            rows.push({
              date,
              tutorId: tid,
              tutorName: tut?.name || g.tutorName,
              employmentType: tut?.employmentType || g.tutorEmploymentType,
              gombongTime: `${g.startTime}-${g.endTime}`,
              gombongDetail: `${g.className} (${g.subjectCode}) - ${g.roomName}`,
              kebumenTime: '-',
              kebumenDetail: 'Tidak ada sesi Kebumen',
              gapMinutes: -1,
              status: 'GOMBONG_ONLY',
              statusDetail: 'Hanya mengajar di Gombong'
            })
          }
          for (const kb of ks) {
            rows.push({
              date,
              tutorId: tid,
              tutorName: tut?.name || kb.tutorName,
              employmentType: tut?.employmentType || 'CONTRACT',
              gombongTime: '-',
              gombongDetail: 'Tidak ada sesi Gombong',
              kebumenTime: `${kb.startTime}-${kb.endTime}`,
              kebumenDetail: kb.notes || 'Jadwal Kebumen',
              gapMinutes: -1,
              status: 'KEBUMEN_ONLY',
              statusDetail: 'Hanya mengajar di Kebumen'
            })
          }
        }
      }

      return {
        monthYear,
        travelBufferMinutes: buf,
        totalGombongSessions: activeG.length,
        totalKebumenSessions: activeK.length,
        crossBranchDays,
        conflictCount,
        longGapCount,
        safeTransitionCount,
        rows
      }
    },
    async ExportBranchComparisonDialog(monthYear: string): Promise<string> {
      return `C:\\Users\\Admin\\Documents\\perbandingan-gombong-kebumen-${monthYear}.xlsx`
    },
    async GetAppVersion(): Promise<string> {
      return 'v0.3.0'
    },
    async CheckForUpdates(): Promise<AppUpdateInfo> {
      return {
        currentVersion: 'v0.3.0',
        latestVersion: 'v0.3.0',
        updateAvailable: false,
        releaseName: 'Sistem Pencatatan Akademik v0.3.0',
        releaseNotes: 'Versi simulasi pengembangan sudah terbaru.',
        publishedAt: '2026-12-24T00:00:00Z',
        releaseUrl: 'https://github.com/AzizAF-01/SISTEM-PENCATATAN/releases',
        installMode: 'portable',
        assetName: 'sistem-pencatatan-v0.3.0-windows-amd64-portable.zip',
        assetSize: 0,
        downloadUrl: '',
        checksumUrl: ''
      }
    },
    async ApplyAppUpdate(): Promise<AppUpdateResult> {
      return {
        success: true,
        targetVersion: 'v0.3.0',
        installMode: 'portable',
        backupPaths: ['%LocalAppData%\\SistemPencatatanAkademik\\backups\\pencatatan-pre-update-v0.3.0-mock.db'],
        message: 'Mode dev mock: simulasi backup dan pembaruan berhasil (browser tidak ditutup).',
        willRestart: false
      }
    },
    async OpenExternalURL(url: string): Promise<void> {
      if (url.startsWith('https://')) {
        window.open(url, '_blank', 'noopener,noreferrer')
      }
    }
  }
}
