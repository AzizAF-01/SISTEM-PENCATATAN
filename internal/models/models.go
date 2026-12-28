package models

// AppSettings holds configurable operational defaults for the branch desktop app.
type AppSettings struct {
	TravelBufferMinutes        int    `json:"travelBufferMinutes"`
	DefaultWeeklyTarget        int    `json:"defaultWeeklyTarget"`
	DefaultContractMinSessions int    `json:"defaultContractMinSessions"`
	WaTutorTemplate            string `json:"waTutorTemplate"`
	WaClassTemplate            string `json:"waClassTemplate"`
	WaAskRequestTemplate       string `json:"waAskRequestTemplate"`
	BackupDir                  string `json:"backupDir"`
	Theme                      string `json:"theme"`
}

// Subject represents a taught academic subject (e.g., PK, PM, PPU).
type Subject struct {
	ID   int64  `json:"id"`
	Code string `json:"code"`
	Name string `json:"name"`
}

// Room represents a physical classroom in the branch.
type Room struct {
	ID       int64  `json:"id"`
	Name     string `json:"name"`
	Capacity int    `json:"capacity"`
}

// ClassGroup represents a student class with weekly frequency target and class rep contact.
type ClassGroup struct {
	ID                   int64  `json:"id"`
	Name                 string `json:"name"`
	Program              string `json:"program"`
	TargetWeeklySessions int    `json:"targetWeeklySessions"`
	ClassRepName         string `json:"classRepName"`
	ClassRepWa           string `json:"classRepWa"`
	StudentCount         int    `json:"studentCount"`
}

// MonthlySubjectQuota defines target sessions per subject per class in a month (YYYY-MM).
type MonthlySubjectQuota struct {
	ID           int64  `json:"id"`
	ClassGroupID int64  `json:"classGroupId"`
	MonthYear    string `json:"monthYear"`
	SubjectID    int64  `json:"subjectId"`
	SubjectCode  string `json:"subjectCode"`
	SubjectName  string `json:"subjectName"`
	TargetCount  int    `json:"targetCount"`
}

// Tutor represents an instructor (CONTRACT or FREELANCE) and Kebumen sharing status.
type Tutor struct {
	ID                 int64    `json:"id"`
	Name               string   `json:"name"`
	PhoneWa            string   `json:"phoneWa"`
	EmploymentType     string   `json:"employmentType"` // CONTRACT | FREELANCE
	IsSharedKebumen    bool     `json:"isSharedKebumen"`
	MinMonthlySessions int      `json:"minMonthlySessions"`
	SubjectIDs         []int64  `json:"subjectIds"`
	SubjectCodes       []string `json:"subjectCodes"`
}

// KebumenSchedule represents a tutor's scheduled commitment at Kebumen (parent) branch.
type KebumenSchedule struct {
	ID        int64  `json:"id"`
	TutorID   int64  `json:"tutorId"`
	TutorName string `json:"tutorName"`
	Date      string `json:"date"`      // YYYY-MM-DD
	StartTime string `json:"startTime"` // HH:MM
	EndTime   string `json:"endTime"`   // HH:MM
	Source    string `json:"source"`    // MANUAL | IMPORT | PASTE
	Notes     string `json:"notes"`
}

// TutorLeave records a planned or actual leave for a tutor on a specific date/session.
type TutorLeave struct {
	ID            int64  `json:"id"`
	TutorID       int64  `json:"tutorId"`
	TutorName     string `json:"tutorName"`
	Date          string `json:"date"`      // YYYY-MM-DD
	SessionID     int64  `json:"sessionId"` // 0 when full-day or future time-range leave
	SessionLabel  string `json:"sessionLabel"`
	StartTime     string `json:"startTime"` // optional HH:MM
	EndTime       string `json:"endTime"`   // optional HH:MM
	Reason        string `json:"reason"`
	CreatedAt     string `json:"createdAt"`
	ConflictCount int    `json:"conflictCount"`
}

// ScheduleSession represents a single scheduled learning session in monthly/daily planning.
type ScheduleSession struct {
	ID                    int64  `json:"id"`
	ClassGroupID          int64  `json:"classGroupId"`
	ClassName             string `json:"className"`
	SubjectID             int64  `json:"subjectId"`
	SubjectCode           string `json:"subjectCode"`
	SubjectName           string `json:"subjectName"`
	TutorID               int64  `json:"tutorId"`
	TutorName             string `json:"tutorName"`
	TutorEmploymentType   string `json:"tutorEmploymentType"`
	RoomID                int64  `json:"roomId"`
	RoomName              string `json:"roomName"`
	Date                  string `json:"date"`            // YYYY-MM-DD
	StartTime             string `json:"startTime"`       // HH:MM
	EndTime               string `json:"endTime"`         // HH:MM
	MonthStatus           string `json:"monthStatus"`     // DRAFT | PUBLISHED
	ExecutionStatus       string `json:"executionStatus"` // PLANNED | COMPLETED | CANCELLED | RESCHEDULED
	Notes                 string `json:"notes"`
	KebumenConflictLevel  string `json:"kebumenConflictLevel"`  // NONE | BUFFER_WARNING | HARD_BLOCK
	KebumenConflictDetail string `json:"kebumenConflictDetail"`
	TutorOnLeave          bool   `json:"tutorOnLeave"`
	TutorLeaveID          int64  `json:"tutorLeaveId"`
	TutorLeaveSession     string `json:"tutorLeaveSession"`
	TutorLeaveReason      string `json:"tutorLeaveReason"`
}

// WeekExemption marks a week in a month as exempted from the 3x/week requirement (e.g., Holiday/Try Out).
type WeekExemption struct {
	ID        int64  `json:"id"`
	MonthYear string `json:"monthYear"`
	WeekStart string `json:"weekStart"` // YYYY-MM-DD (Monday)
	Reason    string `json:"reason"`
}

// StudentRequest tracks student requests for subject emphasis or schedule time changes.
type StudentRequest struct {
	ID                   int64  `json:"id"`
	ClassGroupID         int64  `json:"classGroupId"`
	ClassName            string `json:"className"`
	RequesterName        string `json:"requesterName"`
	RequestType          string `json:"requestType"` // SUBJECT_REQUEST | RESCHEDULE
	RequestedSubjectID   int64  `json:"requestedSubjectId"`
	RequestedSubjectName string `json:"requestedSubjectName"`
	TargetSessionID      int64  `json:"targetSessionId"`
	PreferredDate        string `json:"preferredDate"`
	PreferredStartTime   string `json:"preferredStartTime"`
	PreferredEndTime     string `json:"preferredEndTime"`
	Reason               string `json:"reason"`
	Status               string `json:"status"` // PENDING | APPROVED | REJECTED
	DecisionNote         string `json:"decisionNote"`
	CreatedAt            string `json:"createdAt"`
}

// ShareDeliveryLog records daily schedule WhatsApp message dispatches.
type ShareDeliveryLog struct {
	ID             int64  `json:"id"`
	TargetDate     string `json:"targetDate"`
	RecipientType  string `json:"recipientType"` // TUTOR | CLASS
	RecipientID    int64  `json:"recipientId"`
	RecipientName  string `json:"recipientName"`
	PhoneWa        string `json:"phoneWa"`
	MessageBody    string `json:"messageBody"`
	IsUpdateNotice bool   `json:"isUpdateNotice"`
	Status         string `json:"status"` // PENDING | SENT | MANUAL_COPIED
	SentAt         string `json:"sentAt"`
}

// CentralEvent represents a central headquarters event such as Try Out or Semester 2 launch.
type CentralEvent struct {
	ID               int64                `json:"id"`
	Title            string               `json:"title"`
	EventType        string               `json:"eventType"` // TRY_OUT | SEMESTER_2 | OTHER
	StartDate        string               `json:"startDate"`
	EndDate          string               `json:"endDate"`
	BlocksRegular    bool                 `json:"blocksRegular"`
	Notes            string               `json:"notes"`
	Status           string               `json:"status"`
	Checklist        []EventChecklistItem `json:"checklist"`
	ImpactedSessions []ScheduleSession    `json:"impactedSessions"`
}

// EventChecklistItem tracks a preparation task for a central event.
type EventChecklistItem struct {
	ID       int64  `json:"id"`
	EventID  int64  `json:"eventId"`
	TaskName string `json:"taskName"`
	PicName  string `json:"picName"`
	DueDate  string `json:"dueDate"`
	Status   string `json:"status"` // TODO | IN_PROGRESS | DONE
}

// AuditLog records schedule changes and administrative actions locally.
type AuditLog struct {
	ID         int64  `json:"id"`
	EntityType string `json:"entityType"`
	EntityID   int64  `json:"entityId"`
	Action     string `json:"action"`
	Detail     string `json:"detail"`
	CreatedAt  string `json:"createdAt"`
}

// SessionValidationResult reports hard blocks and soft warnings for saving a schedule session.
type SessionValidationResult struct {
	Allowed         bool     `json:"allowed"`
	HardErrors      []string `json:"hardErrors"`
	Warnings        []string `json:"warnings"`
	KebumenLevel    string   `json:"kebumenLevel"`
	KebumenDetail   string   `json:"kebumenDetail"`
	SavedSessionID  int64    `json:"savedSessionId"`
	RequiresConfirm bool     `json:"requiresConfirm"`
}

// WeeklyComplianceItem tracks 3x/week adherence for one class in one week of a month.
type WeeklyComplianceItem struct {
	ClassGroupID   int64  `json:"classGroupId"`
	ClassName      string `json:"className"`
	WeekIndex      int    `json:"weekIndex"`
	WeekStart      string `json:"weekStart"`
	WeekEnd        string `json:"weekEnd"`
	ScheduledCount int    `json:"scheduledCount"`
	TargetCount    int    `json:"targetCount"`
	Status         string `json:"status"` // KURANG | PAS | LEBIH | PERLU_RESCHEDULE | DIKECUALIKAN
	IsExempt       bool   `json:"isExempt"`
	ExemptReason   string `json:"exemptReason"`
}

// SubjectQuotaProgress compares planned/completed sessions against monthly subject quota.
type SubjectQuotaProgress struct {
	ClassGroupID   int64  `json:"classGroupId"`
	ClassName      string `json:"className"`
	SubjectID      int64  `json:"subjectId"`
	SubjectCode    string `json:"subjectCode"`
	SubjectName    string `json:"subjectName"`
	TargetCount    int    `json:"targetCount"`
	ScheduledCount int    `json:"scheduledCount"`
	CompletedCount int    `json:"completedCount"`
	Status         string `json:"status"` // KURANG | PAS | LEBIH
}

// TutorWorkloadItem tracks monthly sessions and hours per tutor to enforce Contract > Freelance.
type TutorWorkloadItem struct {
	TutorID            int64   `json:"tutorId"`
	TutorName          string  `json:"tutorName"`
	EmploymentType     string  `json:"employmentType"`
	IsSharedKebumen    bool    `json:"isSharedKebumen"`
	SessionCount       int     `json:"sessionCount"`
	TotalHours         float64 `json:"totalHours"`
	MinMonthlySessions int     `json:"minMonthlySessions"`
	BelowMinTarget     bool    `json:"belowMinTarget"`
	FreelanceAlert     bool    `json:"freelanceAlert"`
	AlertDetail        string  `json:"alertDetail"`
}

// MonthlySummary aggregates monthly scheduling, validation metrics, and exemptions.
type MonthlySummary struct {
	MonthYear             string                 `json:"monthYear"`
	PublishStatus         string                 `json:"publishStatus"` // DRAFT | PUBLISHED | MIXED
	Sessions              []ScheduleSession      `json:"sessions"`
	WeeklyCompliance      []WeeklyComplianceItem `json:"weeklyCompliance"`
	SubjectQuotas         []SubjectQuotaProgress `json:"subjectQuotas"`
	TutorWorkloads        []TutorWorkloadItem    `json:"tutorWorkloads"`
	Exemptions            []WeekExemption        `json:"exemptions"`
	ContractAvgSessions   float64                `json:"contractAvgSessions"`
	FreelanceAvgSessions  float64                `json:"freelanceAvgSessions"`
	ContractPriorityAlert string                 `json:"contractPriorityAlert"`
	TotalConflicts        int                    `json:"totalConflicts"`
	TotalTutorLeaves      int                    `json:"totalTutorLeaves"`
}

// DailyShareItem represents a personalized WhatsApp message ready for a tutor or class.
type DailyShareItem struct {
	RecipientType  string `json:"recipientType"` // TUTOR | CLASS
	RecipientID    int64  `json:"recipientId"`
	RecipientName  string `json:"recipientName"`
	PhoneWa        string `json:"phoneWa"`
	SessionCount   int    `json:"sessionCount"`
	MessageBody    string `json:"messageBody"`
	WhatsAppURL    string `json:"whatsAppUrl"`
	IsUpdateNotice bool   `json:"isUpdateNotice"`
	Status         string `json:"status"` // PENDING | SENT | MANUAL_COPIED
	SentAt         string `json:"sentAt"`
}

// TutorCandidate ranks available tutors for a given slot (Contract priority + Kebumen-safe).
type TutorCandidate struct {
	TutorID             int64  `json:"tutorId"`
	TutorName           string `json:"tutorName"`
	EmploymentType      string `json:"employmentType"`
	CurrentMonthCount   int    `json:"currentMonthCount"`
	LocalConflict       string `json:"localConflict"`
	KebumenLevel        string `json:"kebumenLevel"`
	KebumenDetail       string `json:"kebumenDetail"`
	RecommendedPriority int    `json:"recommendedPriority"`
	Available           bool   `json:"available"`
	OnLeave             bool   `json:"onLeave"`
	LeaveReason         string `json:"leaveReason"`
}

// RequestImpactPreview previews rule impacts before approving a student request.
type RequestImpactPreview struct {
	RequestID          int64    `json:"requestId"`
	CanApply           bool     `json:"canApply"`
	HardBlocks         []string `json:"hardBlocks"`
	Warnings           []string `json:"warnings"`
	WeeklyImpact       string   `json:"weeklyImpact"`
	QuotaImpact        string   `json:"quotaImpact"`
	KebumenCheck       string   `json:"kebumenCheck"`
	SuggestedTutors    []TutorCandidate `json:"suggestedTutors"`
}

// DashboardSummary powers the primary operational decision screen.
type DashboardSummary struct {
	HasData               bool                   `json:"hasData"`
	TodayDate             string                 `json:"todayDate"`
	CurrentMonth          string                 `json:"currentMonth"`
	TodaySessions         []ScheduleSession      `json:"todaySessions"`
	TodayConflicts        []ScheduleSession      `json:"todayConflicts"`
	ClassesUnderWeekly    []WeeklyComplianceItem `json:"classesUnderWeekly"`
	SubjectQuotas         []SubjectQuotaProgress `json:"subjectQuotas"`
	TutorWorkloads        []TutorWorkloadItem    `json:"tutorWorkloads"`
	ContractAvgSessions   float64                `json:"contractAvgSessions"`
	FreelanceAvgSessions  float64                `json:"freelanceAvgSessions"`
	ContractPriorityAlert string                 `json:"contractPriorityAlert"`
	PendingRequestsCount  int                    `json:"pendingRequestsCount"`
	PendingRequests       []StudentRequest       `json:"pendingRequests"`
	UpcomingEvents        []CentralEvent         `json:"upcomingEvents"`
	TodaySharePending     int                    `json:"todaySharePending"`
	TodayShareTotal       int                    `json:"todayShareTotal"`
}

// ImportResult summarizes Excel/CSV import counts and detected schedule conflicts.
type ImportResult struct {
	ImportedCount int      `json:"importedCount"`
	SkippedCount  int      `json:"skippedCount"`
	Warnings      []string `json:"warnings"`
}

// BranchComparisonRow compares Gombong (local) vs Kebumen (parent) schedules for one tutor on one date.
type BranchComparisonRow struct {
	Date           string `json:"date"`
	TutorID        int64  `json:"tutorId"`
	TutorName      string `json:"tutorName"`
	EmploymentType string `json:"employmentType"`
	GombongTime    string `json:"gombongTime"`
	GombongDetail  string `json:"gombongDetail"`
	KebumenTime    string `json:"kebumenTime"`
	KebumenDetail  string `json:"kebumenDetail"`
	GapMinutes     int    `json:"gapMinutes"` // -1 if N/A or direct overlap
	Status         string `json:"status"`     // HARD_BLOCK | BUFFER_WARNING | SAFE_TRANSITION | GOMBONG_ONLY | KEBUMEN_ONLY
	StatusDetail   string `json:"statusDetail"`
}

// BranchComparisonSummary aggregates monthly schedule comparison between Gombong and Kebumen.
type BranchComparisonSummary struct {
	MonthYear            string                `json:"monthYear"`
	TravelBufferMinutes  int                   `json:"travelBufferMinutes"`
	TotalGombongSessions int                   `json:"totalGombongSessions"`
	TotalKebumenSessions int                   `json:"totalKebumenSessions"`
	CrossBranchDays      int                   `json:"crossBranchDays"`
	ConflictCount        int                   `json:"conflictCount"`
	LongGapCount         int                   `json:"longGapCount"`
	SafeTransitionCount  int                   `json:"safeTransitionCount"`
	Rows                 []BranchComparisonRow `json:"rows"`
}

// AppUpdateInfo describes the latest public release available for in-app update.
type AppUpdateInfo struct {
	CurrentVersion  string `json:"currentVersion"`
	LatestVersion   string `json:"latestVersion"`
	UpdateAvailable bool   `json:"updateAvailable"`
	ReleaseName     string `json:"releaseName"`
	ReleaseNotes    string `json:"releaseNotes"`
	PublishedAt     string `json:"publishedAt"`
	ReleaseURL      string `json:"releaseUrl"`
	InstallMode     string `json:"installMode"` // portable | installer
	AssetName       string `json:"assetName"`
	AssetSize       int64  `json:"assetSize"`
	DownloadURL     string `json:"downloadUrl"`
	ChecksumURL     string `json:"checksumUrl"`
}

// AppUpdateProgress reports live update stage progress to the frontend.
type AppUpdateProgress struct {
	Stage   string `json:"stage"` // backup | download | verify | extract | apply
	Message string `json:"message"`
	Percent int    `json:"percent"`
}

// AppUpdateResult summarizes the outcome of triggering an in-app update.
type AppUpdateResult struct {
	Success       bool     `json:"success"`
	TargetVersion string   `json:"targetVersion"`
	InstallMode   string   `json:"installMode"`
	BackupPaths   []string `json:"backupPaths"`
	Message       string   `json:"message"`
	WillRestart   bool     `json:"willRestart"`
}
