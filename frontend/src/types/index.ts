export interface AppSettings {
  travelBufferMinutes: number
  defaultWeeklyTarget: number
  defaultContractMinSessions: number
  waTutorTemplate: string
  waClassTemplate: string
  waAskRequestTemplate: string
  backupDir: string
  theme?: string
}

export interface Subject {
  id: number
  code: string
  name: string
}

export interface Room {
  id: number
  name: string
  capacity: number
}

export interface ClassGroup {
  id: number
  name: string
  program: string
  targetWeeklySessions: number
  classRepName: string
  classRepWa: string
  studentCount: number
}

export interface MonthlySubjectQuota {
  id: number
  classGroupId: number
  monthYear: string
  subjectId: number
  subjectCode: string
  subjectName: string
  targetCount: number
}

export interface Tutor {
  id: number
  name: string
  phoneWa: string
  employmentType: 'CONTRACT' | 'FREELANCE'
  isSharedKebumen: boolean
  minMonthlySessions: number
  subjectIds: number[]
  subjectCodes: string[]
}

export interface KebumenSchedule {
  id: number
  tutorId: number
  tutorName: string
  date: string
  startTime: string
  endTime: string
  source: string
  notes: string
}

export interface TutorLeave {
  id: number
  tutorId: number
  tutorName: string
  date: string
  sessionId: number
  sessionLabel: string
  startTime: string
  endTime: string
  reason: string
  createdAt: string
  conflictCount: number
}

export interface ScheduleSession {
  id: number
  classGroupId: number
  className: string
  subjectId: number
  subjectCode: string
  subjectName: string
  tutorId: number
  tutorName: string
  tutorEmploymentType: 'CONTRACT' | 'FREELANCE'
  roomId: number
  roomName: string
  date: string
  startTime: string
  endTime: string
  monthStatus: 'DRAFT' | 'PUBLISHED'
  executionStatus: 'PLANNED' | 'COMPLETED' | 'CANCELLED' | 'RESCHEDULED'
  notes: string
  kebumenConflictLevel: 'NONE' | 'BUFFER_WARNING' | 'HARD_BLOCK'
  kebumenConflictDetail: string
  tutorOnLeave?: boolean
  tutorLeaveId?: number
  tutorLeaveSession?: string
  tutorLeaveReason?: string
}

export interface WeekExemption {
  id: number
  monthYear: string
  weekStart: string
  reason: string
}

export interface StudentRequest {
  id: number
  classGroupId: number
  className: string
  requesterName: string
  requestType: 'SUBJECT_REQUEST' | 'RESCHEDULE'
  requestedSubjectId: number
  requestedSubjectName: string
  targetSessionId: number
  preferredDate: string
  preferredStartTime: string
  preferredEndTime: string
  reason: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  decisionNote: string
  createdAt: string
}

export interface EventChecklistItem {
  id: number
  eventId: number
  taskName: string
  picName: string
  dueDate: string
  status: 'TODO' | 'IN_PROGRESS' | 'DONE'
}

export interface CentralEvent {
  id: number
  title: string
  eventType: 'TRY_OUT' | 'SEMESTER_2' | 'OTHER'
  startDate: string
  endDate: string
  blocksRegular: boolean
  notes: string
  status: string
  checklist: EventChecklistItem[]
  impactedSessions: ScheduleSession[]
}

export interface AuditLog {
  id: number
  entityType: string
  entityId: number
  action: string
  detail: string
  createdAt: string
}

export interface SessionValidationResult {
  allowed: boolean
  hardErrors: string[]
  warnings: string[]
  kebumenLevel: string
  kebumenDetail: string
  savedSessionId: number
  requiresConfirm: boolean
}

export interface WeeklyComplianceItem {
  classGroupId: number
  className: string
  weekIndex: number
  weekStart: string
  weekEnd: string
  scheduledCount: number
  targetCount: number
  status: 'KURANG' | 'PAS' | 'LEBIH' | 'PERLU_RESCHEDULE' | 'DIKECUALIKAN'
  isExempt: boolean
  exemptReason: string
}

export interface SubjectQuotaProgress {
  classGroupId: number
  className: string
  subjectId: number
  subjectCode: string
  subjectName: string
  targetCount: number
  scheduledCount: number
  completedCount: number
  status: 'KURANG' | 'PAS' | 'LEBIH'
}

export interface TutorWorkloadItem {
  tutorId: number
  tutorName: string
  employmentType: 'CONTRACT' | 'FREELANCE'
  isSharedKebumen: boolean
  sessionCount: number
  totalHours: number
  minMonthlySessions: number
  belowMinTarget: boolean
  freelanceAlert: boolean
  alertDetail: string
}

export interface MonthlySummary {
  monthYear: string
  publishStatus: string
  sessions: ScheduleSession[]
  weeklyCompliance: WeeklyComplianceItem[]
  subjectQuotas: SubjectQuotaProgress[]
  tutorWorkloads: TutorWorkloadItem[]
  exemptions: WeekExemption[]
  contractAvgSessions: number
  freelanceAvgSessions: number
  contractPriorityAlert: string
  totalConflicts: number
  totalTutorLeaves?: number
}

export interface DailyShareItem {
  recipientType: 'TUTOR' | 'CLASS'
  recipientId: number
  recipientName: string
  phoneWa: string
  sessionCount: number
  messageBody: string
  whatsAppUrl: string
  isUpdateNotice: boolean
  status: 'PENDING' | 'SENT' | 'MANUAL_COPIED'
  sentAt: string
}

export interface TutorCandidate {
  tutorId: number
  tutorName: string
  employmentType: 'CONTRACT' | 'FREELANCE'
  currentMonthCount: number
  localConflict: string
  kebumenLevel: string
  kebumenDetail: string
  recommendedPriority: number
  available: boolean
  onLeave?: boolean
  leaveReason?: string
}

export interface RequestImpactPreview {
  requestId: number
  canApply: boolean
  hardBlocks: string[]
  warnings: string[]
  weeklyImpact: string
  quotaImpact: string
  kebumenCheck: string
  suggestedTutors: TutorCandidate[]
}

export interface DashboardSummary {
  hasData: boolean
  todayDate: string
  currentMonth: string
  todaySessions: ScheduleSession[]
  todayConflicts: ScheduleSession[]
  classesUnderWeekly: WeeklyComplianceItem[]
  subjectQuotas: SubjectQuotaProgress[]
  tutorWorkloads: TutorWorkloadItem[]
  contractAvgSessions: number
  freelanceAvgSessions: number
  contractPriorityAlert: string
  pendingRequestsCount: number
  pendingRequests: StudentRequest[]
  upcomingEvents: CentralEvent[]
  todaySharePending: number
  todayShareTotal: number
}

export interface ImportResult {
  importedCount: number
  skippedCount: number
  warnings: string[]
}

export interface BranchComparisonRow {
  date: string
  tutorId: number
  tutorName: string
  employmentType: string
  gombongTime: string
  gombongDetail: string
  kebumenTime: string
  kebumenDetail: string
  gapMinutes: number
  status: 'HARD_BLOCK' | 'BUFFER_WARNING' | 'SAFE_TRANSITION' | 'GOMBONG_ONLY' | 'KEBUMEN_ONLY'
  statusDetail: string
}

export interface BranchComparisonSummary {
  monthYear: string
  travelBufferMinutes: number
  totalGombongSessions: number
  totalKebumenSessions: number
  crossBranchDays: number
  conflictCount: number
  longGapCount: number
  safeTransitionCount: number
  rows: BranchComparisonRow[]
}

export interface AppUpdateInfo {
  currentVersion: string
  latestVersion: string
  updateAvailable: boolean
  releaseName: string
  releaseNotes: string
  publishedAt: string
  releaseUrl: string
  installMode: 'portable' | 'installer' | string
  assetName: string
  assetSize: number
  downloadUrl: string
  checksumUrl: string
}

export interface AppUpdateProgress {
  stage: 'backup' | 'download' | 'verify' | 'extract' | 'apply' | string
  message: string
  percent: number
}

export interface AppUpdateResult {
  success: boolean
  targetVersion: string
  installMode: string
  backupPaths: string[]
  message: string
  willRestart: boolean
}
