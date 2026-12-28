export namespace models {
	
	export class AppSettings {
	    travelBufferMinutes: number;
	    defaultWeeklyTarget: number;
	    defaultContractMinSessions: number;
	    waTutorTemplate: string;
	    waClassTemplate: string;
	    waAskRequestTemplate: string;
	    backupDir: string;
	    theme: string;
	
	    static createFrom(source: any = {}) {
	        return new AppSettings(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.travelBufferMinutes = source["travelBufferMinutes"];
	        this.defaultWeeklyTarget = source["defaultWeeklyTarget"];
	        this.defaultContractMinSessions = source["defaultContractMinSessions"];
	        this.waTutorTemplate = source["waTutorTemplate"];
	        this.waClassTemplate = source["waClassTemplate"];
	        this.waAskRequestTemplate = source["waAskRequestTemplate"];
	        this.backupDir = source["backupDir"];
	        this.theme = source["theme"];
	    }
	}
	export class AppUpdateInfo {
	    currentVersion: string;
	    latestVersion: string;
	    updateAvailable: boolean;
	    releaseName: string;
	    releaseNotes: string;
	    publishedAt: string;
	    releaseUrl: string;
	    installMode: string;
	    assetName: string;
	    assetSize: number;
	    downloadUrl: string;
	    checksumUrl: string;
	
	    static createFrom(source: any = {}) {
	        return new AppUpdateInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.currentVersion = source["currentVersion"];
	        this.latestVersion = source["latestVersion"];
	        this.updateAvailable = source["updateAvailable"];
	        this.releaseName = source["releaseName"];
	        this.releaseNotes = source["releaseNotes"];
	        this.publishedAt = source["publishedAt"];
	        this.releaseUrl = source["releaseUrl"];
	        this.installMode = source["installMode"];
	        this.assetName = source["assetName"];
	        this.assetSize = source["assetSize"];
	        this.downloadUrl = source["downloadUrl"];
	        this.checksumUrl = source["checksumUrl"];
	    }
	}
	export class AppUpdateResult {
	    success: boolean;
	    targetVersion: string;
	    installMode: string;
	    backupPaths: string[];
	    message: string;
	    willRestart: boolean;
	
	    static createFrom(source: any = {}) {
	        return new AppUpdateResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.success = source["success"];
	        this.targetVersion = source["targetVersion"];
	        this.installMode = source["installMode"];
	        this.backupPaths = source["backupPaths"];
	        this.message = source["message"];
	        this.willRestart = source["willRestart"];
	    }
	}
	export class AuditLog {
	    id: number;
	    entityType: string;
	    entityId: number;
	    action: string;
	    detail: string;
	    createdAt: string;
	
	    static createFrom(source: any = {}) {
	        return new AuditLog(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.entityType = source["entityType"];
	        this.entityId = source["entityId"];
	        this.action = source["action"];
	        this.detail = source["detail"];
	        this.createdAt = source["createdAt"];
	    }
	}
	export class BranchComparisonRow {
	    date: string;
	    tutorId: number;
	    tutorName: string;
	    employmentType: string;
	    gombongTime: string;
	    gombongDetail: string;
	    kebumenTime: string;
	    kebumenDetail: string;
	    gapMinutes: number;
	    status: string;
	    statusDetail: string;
	
	    static createFrom(source: any = {}) {
	        return new BranchComparisonRow(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.date = source["date"];
	        this.tutorId = source["tutorId"];
	        this.tutorName = source["tutorName"];
	        this.employmentType = source["employmentType"];
	        this.gombongTime = source["gombongTime"];
	        this.gombongDetail = source["gombongDetail"];
	        this.kebumenTime = source["kebumenTime"];
	        this.kebumenDetail = source["kebumenDetail"];
	        this.gapMinutes = source["gapMinutes"];
	        this.status = source["status"];
	        this.statusDetail = source["statusDetail"];
	    }
	}
	export class BranchComparisonSummary {
	    monthYear: string;
	    travelBufferMinutes: number;
	    totalGombongSessions: number;
	    totalKebumenSessions: number;
	    crossBranchDays: number;
	    conflictCount: number;
	    longGapCount: number;
	    safeTransitionCount: number;
	    rows: BranchComparisonRow[];
	
	    static createFrom(source: any = {}) {
	        return new BranchComparisonSummary(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.monthYear = source["monthYear"];
	        this.travelBufferMinutes = source["travelBufferMinutes"];
	        this.totalGombongSessions = source["totalGombongSessions"];
	        this.totalKebumenSessions = source["totalKebumenSessions"];
	        this.crossBranchDays = source["crossBranchDays"];
	        this.conflictCount = source["conflictCount"];
	        this.longGapCount = source["longGapCount"];
	        this.safeTransitionCount = source["safeTransitionCount"];
	        this.rows = this.convertValues(source["rows"], BranchComparisonRow);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class ScheduleSession {
	    id: number;
	    classGroupId: number;
	    className: string;
	    subjectId: number;
	    subjectCode: string;
	    subjectName: string;
	    tutorId: number;
	    tutorName: string;
	    tutorEmploymentType: string;
	    roomId: number;
	    roomName: string;
	    date: string;
	    startTime: string;
	    endTime: string;
	    monthStatus: string;
	    executionStatus: string;
	    notes: string;
	    kebumenConflictLevel: string;
	    kebumenConflictDetail: string;
	    tutorOnLeave: boolean;
	    tutorLeaveId: number;
	    tutorLeaveSession: string;
	    tutorLeaveReason: string;
	
	    static createFrom(source: any = {}) {
	        return new ScheduleSession(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.classGroupId = source["classGroupId"];
	        this.className = source["className"];
	        this.subjectId = source["subjectId"];
	        this.subjectCode = source["subjectCode"];
	        this.subjectName = source["subjectName"];
	        this.tutorId = source["tutorId"];
	        this.tutorName = source["tutorName"];
	        this.tutorEmploymentType = source["tutorEmploymentType"];
	        this.roomId = source["roomId"];
	        this.roomName = source["roomName"];
	        this.date = source["date"];
	        this.startTime = source["startTime"];
	        this.endTime = source["endTime"];
	        this.monthStatus = source["monthStatus"];
	        this.executionStatus = source["executionStatus"];
	        this.notes = source["notes"];
	        this.kebumenConflictLevel = source["kebumenConflictLevel"];
	        this.kebumenConflictDetail = source["kebumenConflictDetail"];
	        this.tutorOnLeave = source["tutorOnLeave"];
	        this.tutorLeaveId = source["tutorLeaveId"];
	        this.tutorLeaveSession = source["tutorLeaveSession"];
	        this.tutorLeaveReason = source["tutorLeaveReason"];
	    }
	}
	export class EventChecklistItem {
	    id: number;
	    eventId: number;
	    taskName: string;
	    picName: string;
	    dueDate: string;
	    status: string;
	
	    static createFrom(source: any = {}) {
	        return new EventChecklistItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.eventId = source["eventId"];
	        this.taskName = source["taskName"];
	        this.picName = source["picName"];
	        this.dueDate = source["dueDate"];
	        this.status = source["status"];
	    }
	}
	export class CentralEvent {
	    id: number;
	    title: string;
	    eventType: string;
	    startDate: string;
	    endDate: string;
	    blocksRegular: boolean;
	    notes: string;
	    status: string;
	    checklist: EventChecklistItem[];
	    impactedSessions: ScheduleSession[];
	
	    static createFrom(source: any = {}) {
	        return new CentralEvent(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.title = source["title"];
	        this.eventType = source["eventType"];
	        this.startDate = source["startDate"];
	        this.endDate = source["endDate"];
	        this.blocksRegular = source["blocksRegular"];
	        this.notes = source["notes"];
	        this.status = source["status"];
	        this.checklist = this.convertValues(source["checklist"], EventChecklistItem);
	        this.impactedSessions = this.convertValues(source["impactedSessions"], ScheduleSession);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class ClassGroup {
	    id: number;
	    name: string;
	    program: string;
	    targetWeeklySessions: number;
	    classRepName: string;
	    classRepWa: string;
	    studentCount: number;
	
	    static createFrom(source: any = {}) {
	        return new ClassGroup(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.program = source["program"];
	        this.targetWeeklySessions = source["targetWeeklySessions"];
	        this.classRepName = source["classRepName"];
	        this.classRepWa = source["classRepWa"];
	        this.studentCount = source["studentCount"];
	    }
	}
	export class DailyShareItem {
	    recipientType: string;
	    recipientId: number;
	    recipientName: string;
	    phoneWa: string;
	    sessionCount: number;
	    messageBody: string;
	    whatsAppUrl: string;
	    isUpdateNotice: boolean;
	    status: string;
	    sentAt: string;
	
	    static createFrom(source: any = {}) {
	        return new DailyShareItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.recipientType = source["recipientType"];
	        this.recipientId = source["recipientId"];
	        this.recipientName = source["recipientName"];
	        this.phoneWa = source["phoneWa"];
	        this.sessionCount = source["sessionCount"];
	        this.messageBody = source["messageBody"];
	        this.whatsAppUrl = source["whatsAppUrl"];
	        this.isUpdateNotice = source["isUpdateNotice"];
	        this.status = source["status"];
	        this.sentAt = source["sentAt"];
	    }
	}
	export class StudentRequest {
	    id: number;
	    classGroupId: number;
	    className: string;
	    requesterName: string;
	    requestType: string;
	    requestedSubjectId: number;
	    requestedSubjectName: string;
	    targetSessionId: number;
	    preferredDate: string;
	    preferredStartTime: string;
	    preferredEndTime: string;
	    reason: string;
	    status: string;
	    decisionNote: string;
	    createdAt: string;
	
	    static createFrom(source: any = {}) {
	        return new StudentRequest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.classGroupId = source["classGroupId"];
	        this.className = source["className"];
	        this.requesterName = source["requesterName"];
	        this.requestType = source["requestType"];
	        this.requestedSubjectId = source["requestedSubjectId"];
	        this.requestedSubjectName = source["requestedSubjectName"];
	        this.targetSessionId = source["targetSessionId"];
	        this.preferredDate = source["preferredDate"];
	        this.preferredStartTime = source["preferredStartTime"];
	        this.preferredEndTime = source["preferredEndTime"];
	        this.reason = source["reason"];
	        this.status = source["status"];
	        this.decisionNote = source["decisionNote"];
	        this.createdAt = source["createdAt"];
	    }
	}
	export class TutorWorkloadItem {
	    tutorId: number;
	    tutorName: string;
	    employmentType: string;
	    isSharedKebumen: boolean;
	    sessionCount: number;
	    totalHours: number;
	    minMonthlySessions: number;
	    belowMinTarget: boolean;
	    freelanceAlert: boolean;
	    alertDetail: string;
	
	    static createFrom(source: any = {}) {
	        return new TutorWorkloadItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.tutorId = source["tutorId"];
	        this.tutorName = source["tutorName"];
	        this.employmentType = source["employmentType"];
	        this.isSharedKebumen = source["isSharedKebumen"];
	        this.sessionCount = source["sessionCount"];
	        this.totalHours = source["totalHours"];
	        this.minMonthlySessions = source["minMonthlySessions"];
	        this.belowMinTarget = source["belowMinTarget"];
	        this.freelanceAlert = source["freelanceAlert"];
	        this.alertDetail = source["alertDetail"];
	    }
	}
	export class SubjectQuotaProgress {
	    classGroupId: number;
	    className: string;
	    subjectId: number;
	    subjectCode: string;
	    subjectName: string;
	    targetCount: number;
	    scheduledCount: number;
	    completedCount: number;
	    status: string;
	
	    static createFrom(source: any = {}) {
	        return new SubjectQuotaProgress(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.classGroupId = source["classGroupId"];
	        this.className = source["className"];
	        this.subjectId = source["subjectId"];
	        this.subjectCode = source["subjectCode"];
	        this.subjectName = source["subjectName"];
	        this.targetCount = source["targetCount"];
	        this.scheduledCount = source["scheduledCount"];
	        this.completedCount = source["completedCount"];
	        this.status = source["status"];
	    }
	}
	export class WeeklyComplianceItem {
	    classGroupId: number;
	    className: string;
	    weekIndex: number;
	    weekStart: string;
	    weekEnd: string;
	    scheduledCount: number;
	    targetCount: number;
	    status: string;
	    isExempt: boolean;
	    exemptReason: string;
	
	    static createFrom(source: any = {}) {
	        return new WeeklyComplianceItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.classGroupId = source["classGroupId"];
	        this.className = source["className"];
	        this.weekIndex = source["weekIndex"];
	        this.weekStart = source["weekStart"];
	        this.weekEnd = source["weekEnd"];
	        this.scheduledCount = source["scheduledCount"];
	        this.targetCount = source["targetCount"];
	        this.status = source["status"];
	        this.isExempt = source["isExempt"];
	        this.exemptReason = source["exemptReason"];
	    }
	}
	export class DashboardSummary {
	    hasData: boolean;
	    todayDate: string;
	    currentMonth: string;
	    todaySessions: ScheduleSession[];
	    todayConflicts: ScheduleSession[];
	    classesUnderWeekly: WeeklyComplianceItem[];
	    subjectQuotas: SubjectQuotaProgress[];
	    tutorWorkloads: TutorWorkloadItem[];
	    contractAvgSessions: number;
	    freelanceAvgSessions: number;
	    contractPriorityAlert: string;
	    pendingRequestsCount: number;
	    pendingRequests: StudentRequest[];
	    upcomingEvents: CentralEvent[];
	    todaySharePending: number;
	    todayShareTotal: number;
	
	    static createFrom(source: any = {}) {
	        return new DashboardSummary(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.hasData = source["hasData"];
	        this.todayDate = source["todayDate"];
	        this.currentMonth = source["currentMonth"];
	        this.todaySessions = this.convertValues(source["todaySessions"], ScheduleSession);
	        this.todayConflicts = this.convertValues(source["todayConflicts"], ScheduleSession);
	        this.classesUnderWeekly = this.convertValues(source["classesUnderWeekly"], WeeklyComplianceItem);
	        this.subjectQuotas = this.convertValues(source["subjectQuotas"], SubjectQuotaProgress);
	        this.tutorWorkloads = this.convertValues(source["tutorWorkloads"], TutorWorkloadItem);
	        this.contractAvgSessions = source["contractAvgSessions"];
	        this.freelanceAvgSessions = source["freelanceAvgSessions"];
	        this.contractPriorityAlert = source["contractPriorityAlert"];
	        this.pendingRequestsCount = source["pendingRequestsCount"];
	        this.pendingRequests = this.convertValues(source["pendingRequests"], StudentRequest);
	        this.upcomingEvents = this.convertValues(source["upcomingEvents"], CentralEvent);
	        this.todaySharePending = source["todaySharePending"];
	        this.todayShareTotal = source["todayShareTotal"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class ImportResult {
	    importedCount: number;
	    skippedCount: number;
	    warnings: string[];
	
	    static createFrom(source: any = {}) {
	        return new ImportResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.importedCount = source["importedCount"];
	        this.skippedCount = source["skippedCount"];
	        this.warnings = source["warnings"];
	    }
	}
	export class KebumenSchedule {
	    id: number;
	    tutorId: number;
	    tutorName: string;
	    date: string;
	    startTime: string;
	    endTime: string;
	    source: string;
	    notes: string;
	
	    static createFrom(source: any = {}) {
	        return new KebumenSchedule(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.tutorId = source["tutorId"];
	        this.tutorName = source["tutorName"];
	        this.date = source["date"];
	        this.startTime = source["startTime"];
	        this.endTime = source["endTime"];
	        this.source = source["source"];
	        this.notes = source["notes"];
	    }
	}
	export class MonthlySubjectQuota {
	    id: number;
	    classGroupId: number;
	    monthYear: string;
	    subjectId: number;
	    subjectCode: string;
	    subjectName: string;
	    targetCount: number;
	
	    static createFrom(source: any = {}) {
	        return new MonthlySubjectQuota(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.classGroupId = source["classGroupId"];
	        this.monthYear = source["monthYear"];
	        this.subjectId = source["subjectId"];
	        this.subjectCode = source["subjectCode"];
	        this.subjectName = source["subjectName"];
	        this.targetCount = source["targetCount"];
	    }
	}
	export class WeekExemption {
	    id: number;
	    monthYear: string;
	    weekStart: string;
	    reason: string;
	
	    static createFrom(source: any = {}) {
	        return new WeekExemption(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.monthYear = source["monthYear"];
	        this.weekStart = source["weekStart"];
	        this.reason = source["reason"];
	    }
	}
	export class MonthlySummary {
	    monthYear: string;
	    publishStatus: string;
	    sessions: ScheduleSession[];
	    weeklyCompliance: WeeklyComplianceItem[];
	    subjectQuotas: SubjectQuotaProgress[];
	    tutorWorkloads: TutorWorkloadItem[];
	    exemptions: WeekExemption[];
	    contractAvgSessions: number;
	    freelanceAvgSessions: number;
	    contractPriorityAlert: string;
	    totalConflicts: number;
	    totalTutorLeaves: number;
	
	    static createFrom(source: any = {}) {
	        return new MonthlySummary(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.monthYear = source["monthYear"];
	        this.publishStatus = source["publishStatus"];
	        this.sessions = this.convertValues(source["sessions"], ScheduleSession);
	        this.weeklyCompliance = this.convertValues(source["weeklyCompliance"], WeeklyComplianceItem);
	        this.subjectQuotas = this.convertValues(source["subjectQuotas"], SubjectQuotaProgress);
	        this.tutorWorkloads = this.convertValues(source["tutorWorkloads"], TutorWorkloadItem);
	        this.exemptions = this.convertValues(source["exemptions"], WeekExemption);
	        this.contractAvgSessions = source["contractAvgSessions"];
	        this.freelanceAvgSessions = source["freelanceAvgSessions"];
	        this.contractPriorityAlert = source["contractPriorityAlert"];
	        this.totalConflicts = source["totalConflicts"];
	        this.totalTutorLeaves = source["totalTutorLeaves"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class TutorCandidate {
	    tutorId: number;
	    tutorName: string;
	    employmentType: string;
	    currentMonthCount: number;
	    localConflict: string;
	    kebumenLevel: string;
	    kebumenDetail: string;
	    recommendedPriority: number;
	    available: boolean;
	    onLeave: boolean;
	    leaveReason: string;
	
	    static createFrom(source: any = {}) {
	        return new TutorCandidate(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.tutorId = source["tutorId"];
	        this.tutorName = source["tutorName"];
	        this.employmentType = source["employmentType"];
	        this.currentMonthCount = source["currentMonthCount"];
	        this.localConflict = source["localConflict"];
	        this.kebumenLevel = source["kebumenLevel"];
	        this.kebumenDetail = source["kebumenDetail"];
	        this.recommendedPriority = source["recommendedPriority"];
	        this.available = source["available"];
	        this.onLeave = source["onLeave"];
	        this.leaveReason = source["leaveReason"];
	    }
	}
	export class RequestImpactPreview {
	    requestId: number;
	    canApply: boolean;
	    hardBlocks: string[];
	    warnings: string[];
	    weeklyImpact: string;
	    quotaImpact: string;
	    kebumenCheck: string;
	    suggestedTutors: TutorCandidate[];
	
	    static createFrom(source: any = {}) {
	        return new RequestImpactPreview(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.requestId = source["requestId"];
	        this.canApply = source["canApply"];
	        this.hardBlocks = source["hardBlocks"];
	        this.warnings = source["warnings"];
	        this.weeklyImpact = source["weeklyImpact"];
	        this.quotaImpact = source["quotaImpact"];
	        this.kebumenCheck = source["kebumenCheck"];
	        this.suggestedTutors = this.convertValues(source["suggestedTutors"], TutorCandidate);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Room {
	    id: number;
	    name: string;
	    capacity: number;
	
	    static createFrom(source: any = {}) {
	        return new Room(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.capacity = source["capacity"];
	    }
	}
	
	export class SessionValidationResult {
	    allowed: boolean;
	    hardErrors: string[];
	    warnings: string[];
	    kebumenLevel: string;
	    kebumenDetail: string;
	    savedSessionId: number;
	    requiresConfirm: boolean;
	
	    static createFrom(source: any = {}) {
	        return new SessionValidationResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.allowed = source["allowed"];
	        this.hardErrors = source["hardErrors"];
	        this.warnings = source["warnings"];
	        this.kebumenLevel = source["kebumenLevel"];
	        this.kebumenDetail = source["kebumenDetail"];
	        this.savedSessionId = source["savedSessionId"];
	        this.requiresConfirm = source["requiresConfirm"];
	    }
	}
	
	export class Subject {
	    id: number;
	    code: string;
	    name: string;
	
	    static createFrom(source: any = {}) {
	        return new Subject(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.code = source["code"];
	        this.name = source["name"];
	    }
	}
	
	export class Tutor {
	    id: number;
	    name: string;
	    phoneWa: string;
	    employmentType: string;
	    isSharedKebumen: boolean;
	    minMonthlySessions: number;
	    subjectIds: number[];
	    subjectCodes: string[];
	
	    static createFrom(source: any = {}) {
	        return new Tutor(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.phoneWa = source["phoneWa"];
	        this.employmentType = source["employmentType"];
	        this.isSharedKebumen = source["isSharedKebumen"];
	        this.minMonthlySessions = source["minMonthlySessions"];
	        this.subjectIds = source["subjectIds"];
	        this.subjectCodes = source["subjectCodes"];
	    }
	}
	
	export class TutorLeave {
	    id: number;
	    tutorId: number;
	    tutorName: string;
	    date: string;
	    sessionId: number;
	    sessionLabel: string;
	    startTime: string;
	    endTime: string;
	    reason: string;
	    createdAt: string;
	    conflictCount: number;
	
	    static createFrom(source: any = {}) {
	        return new TutorLeave(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.tutorId = source["tutorId"];
	        this.tutorName = source["tutorName"];
	        this.date = source["date"];
	        this.sessionId = source["sessionId"];
	        this.sessionLabel = source["sessionLabel"];
	        this.startTime = source["startTime"];
	        this.endTime = source["endTime"];
	        this.reason = source["reason"];
	        this.createdAt = source["createdAt"];
	        this.conflictCount = source["conflictCount"];
	    }
	}
	
	

}

