/// <reference types="vite/client" />

import type {
  AppSettings,
  AppUpdateInfo,
  AppUpdateResult,
  AuditLog,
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
  TutorLeave
} from '../types'

interface WailsAppAPI {
  GetSettings(): Promise<AppSettings>
  SaveSettings(cfg: AppSettings): Promise<void>
  SeedDemoData(): Promise<void>
  ResetAllData(): Promise<void>
  GetAuditLogs(): Promise<AuditLog[]>
  ChooseBackupDirectoryDialog(): Promise<string>
  BackupDatabaseDialog(): Promise<string>
  RestoreDatabaseDialog(): Promise<string>
  GetDBPath(): Promise<string>
  GetAppVersion(): Promise<string>
  CheckForUpdates(): Promise<AppUpdateInfo>
  ApplyAppUpdate(): Promise<AppUpdateResult>
  OpenExternalURL(url: string): Promise<void>

  GetSubjects(): Promise<Subject[]>
  SaveSubject(sub: Partial<Subject>): Promise<number>
  DeleteSubject(id: number): Promise<void>

  GetRooms(): Promise<Room[]>
  SaveRoom(r: Partial<Room>): Promise<number>
  DeleteRoom(id: number): Promise<void>

  GetClasses(): Promise<ClassGroup[]>
  SaveClass(c: Partial<ClassGroup>): Promise<number>
  DeleteClass(id: number): Promise<void>

  GetMonthlyQuotas(monthYear: string): Promise<MonthlySubjectQuota[]>
  SaveMonthlyQuota(q: Partial<MonthlySubjectQuota>): Promise<void>
  DeleteMonthlyQuota(id: number): Promise<void>

  GetTutors(): Promise<Tutor[]>
  SaveTutor(t: Partial<Tutor>): Promise<number>
  DeleteTutor(id: number): Promise<void>

  GetMonthlySummary(monthYear: string): Promise<MonthlySummary>
  SaveSession(sess: Partial<ScheduleSession>, confirmWarnings: boolean): Promise<SessionValidationResult>
  DeleteSession(id: number): Promise<void>
  PublishMonth(monthYear: string): Promise<void>
  CopyWeekSessions(sourceWeekStart: string, targetWeekStart: string): Promise<ImportResult>
  ToggleWeekExemption(monthYear: string, weekStart: string, reason: string): Promise<void>

  GetDailySessions(date: string): Promise<ScheduleSession[]>
  RankTutorsForSlot(
    subjectId: number,
    date: string,
    startTime: string,
    endTime: string,
    excludeSessionId: number
  ): Promise<TutorCandidate[]>

  GetTutorLeaves(monthOrDate: string): Promise<TutorLeave[]>
  SaveTutorLeave(leave: Partial<TutorLeave>): Promise<number>
  DeleteTutorLeave(id: number): Promise<void>
  PreviewTutorLeaveConflicts(
    tutorId: number,
    date: string,
    sessionId: number,
    startTime: string,
    endTime: string
  ): Promise<ScheduleSession[]>

  GetDailyShareItems(date: string, isUpdate: boolean): Promise<DailyShareItem[]>
  MarkShareStatus(item: DailyShareItem, date: string, status: string): Promise<void>
  OpenWhatsAppURL(url: string): Promise<void>

  GetKebumenSchedules(monthOrDate: string): Promise<KebumenSchedule[]>
  SaveKebumenSchedule(k: Partial<KebumenSchedule>): Promise<number>
  DeleteKebumenSchedule(id: number): Promise<void>
  DownloadKebumenTemplateDialog(): Promise<string>
  ImportKebumenFileDialog(): Promise<ImportResult>
  QuickPasteKebumen(text: string): Promise<ImportResult>

  GetRequests(): Promise<StudentRequest[]>
  CreateRequest(req: Partial<StudentRequest>): Promise<number>
  RejectRequest(id: number, reason: string): Promise<void>
  GetAskRequestMessage(classGroupId: number): Promise<DailyShareItem>
  ImportRequestsCSVDialog(): Promise<ImportResult>
  PreviewRequestImpact(reqId: number): Promise<RequestImpactPreview>
  ApproveRequest(
    reqId: number,
    tutorId: number,
    roomId: number,
    date: string,
    startTime: string,
    endTime: string,
    note: string
  ): Promise<SessionValidationResult>

  GetEvents(): Promise<CentralEvent[]>
  CreateEventWithTemplate(ev: Partial<CentralEvent>): Promise<number>
  ToggleChecklistItem(itemId: number, status: string): Promise<void>
  DeleteEvent(id: number): Promise<void>

  GetDashboardSummary(todayDate: string): Promise<DashboardSummary>
  ExportMonthlyReportDialog(monthYear: string): Promise<string>
  DownloadStandardScheduleTemplateDialog(): Promise<string>
  ImportStandardScheduleDialog(scope: string, filterValue: string): Promise<ImportResult>
  GetBranchComparison(monthYear: string): Promise<BranchComparisonSummary>
  ExportBranchComparisonDialog(monthYear: string): Promise<string>
}

declare global {
  interface Window {
    go?: {
      main?: {
        App?: WailsAppAPI
      }
    }
    runtime?: {
      EventsOn?: (eventName: string, cb: (data: unknown) => void) => () => void
    }
  }
}

import { getDevMockAPI } from './devMock'

export function getAppAPI(): WailsAppAPI {
  const api = window.go?.main?.App
  if (!api) {
    if (import.meta.env.DEV) {
      return getDevMockAPI()
    }
    throw new Error('Wails runtime belum terhubung. Jalankan aplikasi melalui jendela desktop Wails.')
  }
  return api
}
