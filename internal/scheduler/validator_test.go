package scheduler

import (
	"testing"

	"sistem-pencatatan/internal/models"
)

func TestCheckKebumenConflict_OverlapAndBuffer(t *testing.T) {
	kebumen := []models.KebumenSchedule{
		{TutorID: 1, TutorName: "Pak Budi", Date: "2026-12-17", StartTime: "15:30", EndTime: "17:00", Notes: "Kebumen A"},
		{TutorID: 2, TutorName: "Bu Sari", Date: "2026-12-17", StartTime: "13:00", EndTime: "14:30", Notes: "Kebumen B"},
	}

	// Overlap case -> HARD_BLOCK
	lvl, _ := CheckKebumenConflict(kebumen, 1, "2026-12-17", "16:00", "17:30", 30)
	if lvl != "HARD_BLOCK" {
		t.Fatalf("expected HARD_BLOCK for overlap, got %s", lvl)
	}

	// 20-minute gap (< 30m mandatory buffer, Kebumen -> Gombong) -> HARD_BLOCK
	lvlShortAfter, _ := CheckKebumenConflict(kebumen, 2, "2026-12-17", "14:50", "16:20", 30)
	if lvlShortAfter != "HARD_BLOCK" {
		t.Fatalf("expected HARD_BLOCK for 20m gap after Kebumen, got %s", lvlShortAfter)
	}

	// 15-minute gap (< 30m mandatory buffer, Gombong -> Kebumen) -> HARD_BLOCK
	lvlShortBefore, _ := CheckKebumenConflict(kebumen, 2, "2026-12-17", "11:15", "12:45", 30)
	if lvlShortBefore != "HARD_BLOCK" {
		t.Fatalf("expected HARD_BLOCK for 15m gap before Kebumen, got %s", lvlShortBefore)
	}

	// Exactly 30-minute gap (efficient transition) -> NONE
	lvlSafe30, _ := CheckKebumenConflict(kebumen, 2, "2026-12-17", "15:00", "16:30", 30)
	if lvlSafe30 != "NONE" {
		t.Fatalf("expected NONE for 30m gap, got %s", lvlSafe30)
	}

	// 90-minute gap (30..120m safe & efficient) -> NONE
	lvlSafe90, _ := CheckKebumenConflict(kebumen, 2, "2026-12-17", "16:00", "17:30", 30)
	if lvlSafe90 != "NONE" {
		t.Fatalf("expected NONE for 90m gap, got %s", lvlSafe90)
	}

	// 150-minute gap (> 120m long idle warning) -> BUFFER_WARNING
	lvlLongGap, _ := CheckKebumenConflict(kebumen, 2, "2026-12-17", "17:00", "18:30", 30)
	if lvlLongGap != "BUFFER_WARNING" {
		t.Fatalf("expected BUFFER_WARNING for 150m gap, got %s", lvlLongGap)
	}
}

func TestRankTutorCandidates_ContractPriority(t *testing.T) {
	tutors := []models.Tutor{
		{ID: 4, Name: "Kak Rina (Freelance)", EmploymentType: "FREELANCE", SubjectIDs: []int64{1}},
		{ID: 1, Name: "Pak Budi (Contract)", EmploymentType: "CONTRACT", SubjectIDs: []int64{1}},
		{ID: 3, Name: "Mas Dimas (Contract)", EmploymentType: "CONTRACT", SubjectIDs: []int64{1}},
	}
	kebumen := []models.KebumenSchedule{
		{TutorID: 1, Date: "2026-12-17", StartTime: "15:30", EndTime: "17:00"},
	}
	counts := map[int64]int{1: 4, 3: 6, 4: 2}

	cands := RankTutorCandidates(1, "2026-12-17", "16:00", "17:30", 0, tutors, nil, kebumen, 60, counts)
	if len(cands) != 3 {
		t.Fatalf("expected 3 candidates, got %d", len(cands))
	}
	// Mas Dimas (Contract, available) must rank #1 ahead of Kak Rina (Freelance, available), and Pak Budi (Kebumen conflict) must be last
	if cands[0].TutorID != 3 {
		t.Fatalf("expected Contract tutor ID 3 first, got ID %d (%s)", cands[0].TutorID, cands[0].TutorName)
	}
	if cands[1].TutorID != 4 {
		t.Fatalf("expected Freelance tutor ID 4 second, got ID %d", cands[1].TutorID)
	}
	if cands[2].TutorID != 1 || cands[2].Available {
		t.Fatalf("expected Kebumen-conflicted tutor ID 1 unavailable & last, got %+v", cands[2])
	}
}

func TestComputeWeeklyCompliance_ThreePerWeekAndExemption(t *testing.T) {
	classes := []models.ClassGroup{
		{ID: 1, Name: "UTBK-1", TargetWeeklySessions: 3},
	}
	sessions := []models.ScheduleSession{
		// Week 1 (2026-12-01..06): 3 sessions -> PAS
		{ID: 1, ClassGroupID: 1, Date: "2026-12-01", ExecutionStatus: "COMPLETED"},
		{ID: 2, ClassGroupID: 1, Date: "2026-12-03", ExecutionStatus: "PLANNED"},
		{ID: 3, ClassGroupID: 1, Date: "2026-12-05", ExecutionStatus: "PLANNED"},
		// Week 2 (2026-12-07..13): 2 sessions -> KURANG
		{ID: 4, ClassGroupID: 1, Date: "2026-12-08", ExecutionStatus: "PLANNED"},
		{ID: 5, ClassGroupID: 1, Date: "2026-12-10", ExecutionStatus: "PLANNED"},
	}
	exemptions := []models.WeekExemption{
		{MonthYear: "2026-12", WeekStart: "2026-12-28", Reason: "Libur Tahun Baru"},
	}

	items := ComputeWeeklyCompliance("2026-12", classes, sessions, exemptions)
	if len(items) < 4 {
		t.Fatalf("expected at least 4 weeks in 2026-12, got %d", len(items))
	}
	if items[0].Status != "PAS" || items[0].ScheduledCount != 3 {
		t.Fatalf("expected week 1 PAS (3), got %+v", items[0])
	}
	if items[1].Status != "KURANG" || items[1].ScheduledCount != 2 {
		t.Fatalf("expected week 2 KURANG (2), got %+v", items[1])
	}
	last := items[len(items)-1]
	if last.WeekStart == "2026-12-28" && last.Status != "PERLU_RESCHEDULE" {
		t.Fatalf("expected week 2026-12-28 PERLU_RESCHEDULE when cut by holiday < 3x, got %+v", last)
	}

	// Add 3 replacement sessions in the holiday week -> quota fulfilled (PAS)
	sessionsWithReplacement := append(sessions,
		models.ScheduleSession{ID: 6, ClassGroupID: 1, Date: "2026-12-29", ExecutionStatus: "PLANNED"},
		models.ScheduleSession{ID: 7, ClassGroupID: 1, Date: "2026-12-30", ExecutionStatus: "PLANNED"},
		models.ScheduleSession{ID: 8, ClassGroupID: 1, Date: "2026-12-31", ExecutionStatus: "PLANNED"},
	)
	itemsAfter := ComputeWeeklyCompliance("2026-12", classes, sessionsWithReplacement, exemptions)
	lastAfter := itemsAfter[len(itemsAfter)-1]
	if lastAfter.WeekStart == "2026-12-28" && lastAfter.Status != "PAS" {
		t.Fatalf("expected week 2026-12-28 PAS after replacement sessions added, got %+v", lastAfter)
	}
}

func TestComputeSubjectQuotaProgress_PK4PM4(t *testing.T) {
	classes := []models.ClassGroup{{ID: 1, Name: "UTBK-1"}}
	quotas := []models.MonthlySubjectQuota{
		{ClassGroupID: 1, SubjectID: 1, SubjectCode: "PK", SubjectName: "Pengetahuan Kuantitatif", TargetCount: 4},
		{ClassGroupID: 1, SubjectID: 2, SubjectCode: "PM", SubjectName: "Penalaran Matematika", TargetCount: 4},
	}
	sessions := []models.ScheduleSession{
		{ClassGroupID: 1, SubjectID: 1, ExecutionStatus: "COMPLETED"},
		{ClassGroupID: 1, SubjectID: 1, ExecutionStatus: "COMPLETED"},
		{ClassGroupID: 1, SubjectID: 1, ExecutionStatus: "PLANNED"},
		{ClassGroupID: 1, SubjectID: 1, ExecutionStatus: "PLANNED"},
		{ClassGroupID: 1, SubjectID: 2, ExecutionStatus: "PLANNED"},
		{ClassGroupID: 1, SubjectID: 2, ExecutionStatus: "CANCELLED"},
	}

	progress := ComputeSubjectQuotaProgress(classes, quotas, sessions)
	if len(progress) != 2 {
		t.Fatalf("expected 2 quota items, got %d", len(progress))
	}
	if progress[0].SubjectCode != "PK" || progress[0].ScheduledCount != 4 || progress[0].Status != "PAS" {
		t.Fatalf("expected PK 4/4 PAS, got %+v", progress[0])
	}
	if progress[1].SubjectCode != "PM" || progress[1].ScheduledCount != 1 || progress[1].Status != "KURANG" {
		t.Fatalf("expected PM 1/4 KURANG (cancelled excluded), got %+v", progress[1])
	}
}

func TestComputeTutorWorkloads_FreelanceExceedsContractAlert(t *testing.T) {
	tutors := []models.Tutor{
		{ID: 1, Name: "Kontrak A", EmploymentType: "CONTRACT", MinMonthlySessions: 8},
		{ID: 2, Name: "Freelance B", EmploymentType: "FREELANCE"},
	}
	sessions := []models.ScheduleSession{
		{TutorID: 1, StartTime: "16:00", EndTime: "17:30", ExecutionStatus: "PLANNED"},
		{TutorID: 2, StartTime: "16:00", EndTime: "17:30", ExecutionStatus: "PLANNED"},
		{TutorID: 2, StartTime: "18:00", EndTime: "19:30", ExecutionStatus: "PLANNED"},
	}

	items, cAvg, fAvg, alert := ComputeTutorWorkloads(tutors, sessions)
	if cAvg != 1.0 || fAvg != 2.0 {
		t.Fatalf("expected contract avg 1.0, freelance avg 2.0, got %.1f / %.1f", cAvg, fAvg)
	}
	if alert == "" {
		t.Fatalf("expected priority alert when freelance > contract")
	}
	if len(items) != 2 || !items[0].BelowMinTarget || !items[1].FreelanceAlert {
		t.Fatalf("expected contract below min and freelance alert, got %+v", items)
	}
}

func TestComputeBranchComparison(t *testing.T) {
	tutors := []models.Tutor{
		{ID: 1, Name: "Pak Budi", EmploymentType: "CONTRACT"},
		{ID: 2, Name: "Bu Sari", EmploymentType: "CONTRACT"},
		{ID: 3, Name: "Mas Dimas", EmploymentType: "FREELANCE"},
	}
	gombong := []models.ScheduleSession{
		{TutorID: 1, TutorName: "Pak Budi", ClassName: "UTBK-1", SubjectCode: "PK", RoomName: "R-101", Date: "2026-12-17", StartTime: "16:00", EndTime: "17:30", ExecutionStatus: "PLANNED"},
		{TutorID: 2, TutorName: "Bu Sari", ClassName: "UTBK-2", SubjectCode: "LBI", RoomName: "R-102", Date: "2026-12-17", StartTime: "15:00", EndTime: "16:30", ExecutionStatus: "PLANNED"},
		{TutorID: 3, TutorName: "Mas Dimas", ClassName: "SMA-11", SubjectCode: "LBE", RoomName: "R-103", Date: "2026-12-18", StartTime: "18:00", EndTime: "19:30", ExecutionStatus: "PLANNED"},
	}
	kebumen := []models.KebumenSchedule{
		{TutorID: 1, TutorName: "Pak Budi", Date: "2026-12-17", StartTime: "15:30", EndTime: "17:00", Notes: "Kebumen A"},
		{TutorID: 2, TutorName: "Bu Sari", Date: "2026-12-17", StartTime: "13:00", EndTime: "14:30", Notes: "Kebumen B"},
		{TutorID: 2, TutorName: "Bu Sari", Date: "2026-12-19", StartTime: "09:00", EndTime: "10:30", Notes: "Kebumen C"},
	}

	comp := ComputeBranchComparison("2026-12", tutors, gombong, kebumen, 30)
	if comp.TravelBufferMinutes != 30 {
		t.Fatalf("expected buffer 30m, got %d", comp.TravelBufferMinutes)
	}
	if comp.TotalGombongSessions != 3 || comp.TotalKebumenSessions != 3 {
		t.Fatalf("unexpected totals: %+v", comp)
	}
	if comp.CrossBranchDays != 2 || comp.ConflictCount != 1 || comp.SafeTransitionCount != 1 {
		t.Fatalf("expected 2 cross-branch days, 1 conflict, 1 safe transition, got %+v", comp)
	}
	if len(comp.Rows) != 4 {
		t.Fatalf("expected 4 comparison rows, got %d", len(comp.Rows))
	}
}
