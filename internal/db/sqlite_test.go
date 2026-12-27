package db

import (
	"testing"

	"sistem-pencatatan/internal/models"
)

func TestSQLiteSeedAndKebumenBlock(t *testing.T) {
	store, err := Open(":memory:")
	if err != nil {
		t.Fatalf("open memory sqlite failed: %v", err)
	}
	defer store.Close()

	if err := store.SeedDemoData(); err != nil {
		t.Fatalf("seed demo data failed: %v", err)
	}

	sessions, err := store.GetSessionsByDate("2026-12-17")
	if err != nil {
		t.Fatalf("get sessions by date failed: %v", err)
	}
	if len(sessions) == 0 {
		t.Fatalf("expected seeded sessions on 2026-12-17")
	}

	// Verify deliberate conflict on 2026-12-17 (Pak Budi overlapping 15:30-17:00 Kebumen)
	foundConflict := false
	for _, s := range sessions {
		if s.TutorID == 1 && s.KebumenConflictLevel == "HARD_BLOCK" {
			foundConflict = true
		}
	}
	if !foundConflict {
		t.Fatalf("expected HARD_BLOCK Kebumen conflict on 2026-12-17 in demo seed")
	}

	// Verify adding a new overlapping session with Pak Budi on 2026-12-17 is blocked
	val, err := store.ValidateAndSaveSession(models.ScheduleSession{
		ClassGroupID: 2,
		SubjectID:    1,
		TutorID:      1,
		RoomID:       3,
		Date:         "2026-12-17",
		StartTime:    "16:00",
		EndTime:      "17:30",
	}, true)
	if err != nil {
		t.Fatalf("validate save returned error: %v", err)
	}
	if val.Allowed {
		t.Fatalf("expected overlapping session to be rejected")
	}

	// Verify default travel buffer is 30m and < 30m buffer violation is blocked
	cfg, err := store.GetSettings()
	if err != nil {
		t.Fatalf("get settings failed: %v", err)
	}
	if cfg.TravelBufferMinutes != 30 {
		t.Fatalf("expected default travel buffer 30m, got %d", cfg.TravelBufferMinutes)
	}
	valBuf, err := store.ValidateAndSaveSession(models.ScheduleSession{
		ClassGroupID: 2,
		SubjectID:    3,
		TutorID:      2,
		RoomID:       3,
		Date:         "2026-12-17",
		StartTime:    "14:45",
		EndTime:      "16:15",
	}, true)
	if err != nil {
		t.Fatalf("validate save buffer check error: %v", err)
	}
	if valBuf.Allowed || valBuf.KebumenLevel != "HARD_BLOCK" {
		t.Fatalf("expected 15m gap (< 30m buffer) to be HARD_BLOCK, got %+v", valBuf)
	}
}

func TestTutorLeaveCRUDAndAutoConflict(t *testing.T) {
	store, err := Open(":memory:")
	if err != nil {
		t.Fatalf("open memory sqlite failed: %v", err)
	}
	defer store.Close()

	if err := store.SeedDemoData(); err != nil {
		t.Fatalf("seed demo data failed: %v", err)
	}

	// Demo seed should flag Tutor 3's session on 2026-12-17 automatically
	daySessions, err := store.GetSessionsByDate("2026-12-17")
	if err != nil {
		t.Fatalf("GetSessionsByDate failed: %v", err)
	}
	var foundLeave bool
	for _, s := range daySessions {
		if s.TutorID == 3 && s.TutorOnLeave {
			foundLeave = true
			if s.TutorLeaveReason == "" {
				t.Fatalf("expected leave reason to be populated")
			}
		}
	}
	if !foundLeave {
		t.Fatalf("expected seeded session for Tutor 3 on 2026-12-17 to be flagged TutorOnLeave")
	}

	// Save a full-day leave (session_id = 0 must insert SQL NULL without FK failure)
	leaveID, err := store.SaveTutorLeave(models.TutorLeave{
		TutorID:   2,
		Date:      "2026-12-19",
		SessionID: 0,
		Reason:    "Rapat keluarga mendadak",
	})
	if err != nil {
		t.Fatalf("SaveTutorLeave full-day failed: %v", err)
	}

	// Preview conflicts should return Tutor 2's active session on 2026-12-19
	conflicts, err := store.PreviewTutorLeaveConflicts(2, "2026-12-19", 0, "", "")
	if err != nil {
		t.Fatalf("PreviewTutorLeaveConflicts failed: %v", err)
	}
	if len(conflicts) != 1 || conflicts[0].TutorID != 2 {
		t.Fatalf("expected 1 conflict for Tutor 2 on 2026-12-19, got %+v", conflicts)
	}

	// GetMonthly should show TutorOnLeave = true on 2026-12-19
	monthSessions, err := store.GetSessionsByMonth("2026-12")
	if err != nil {
		t.Fatalf("GetSessionsByMonth failed: %v", err)
	}
	var flaggedDec19 bool
	for _, s := range monthSessions {
		if s.Date == "2026-12-19" && s.TutorID == 2 && s.TutorOnLeave && s.TutorLeaveReason == "Rapat keluarga mendadak" {
			flaggedDec19 = true
		}
	}
	if !flaggedDec19 {
		t.Fatalf("expected Tutor 2 session on 2026-12-19 to be flagged TutorOnLeave")
	}

	// ValidateAndSaveSession should emit a confirmable warning when scheduling a tutor on a leave date
	val, err := store.ValidateAndSaveSession(models.ScheduleSession{
		ClassGroupID: 2,
		SubjectID:    3,
		TutorID:      2,
		RoomID:       2,
		Date:         "2026-12-19",
		StartTime:    "10:00",
		EndTime:      "11:30",
	}, false)
	if err != nil {
		t.Fatalf("ValidateAndSaveSession failed: %v", err)
	}
	if !val.Allowed || !val.RequiresConfirm || len(val.Warnings) == 0 {
		t.Fatalf("expected confirmable warning for tutor on leave, got %+v", val)
	}

	// Deleting leave should clear TutorOnLeave back to false
	if err := store.DeleteTutorLeave(leaveID); err != nil {
		t.Fatalf("DeleteTutorLeave failed: %v", err)
	}
	dec19Sessions, err := store.GetSessionsByDate("2026-12-19")
	if err != nil {
		t.Fatalf("GetSessionsByDate 2026-12-19 failed: %v", err)
	}
	for _, s := range dec19Sessions {
		if s.TutorID == 2 && s.TutorOnLeave {
			t.Fatalf("expected TutorOnLeave to be cleared after DeleteTutorLeave")
		}
	}
}

func TestSeedDemoDataAfterReset(t *testing.T) {
	store, err := Open(":memory:")
	if err != nil {
		t.Fatalf("open memory sqlite failed: %v", err)
	}
	defer store.Close()

	if err := store.SeedDemoData(); err != nil {
		t.Fatalf("first SeedDemoData failed: %v", err)
	}
	if err := store.ResetAllData(); err != nil {
		t.Fatalf("ResetAllData failed: %v", err)
	}
	if err := store.SeedDemoData(); err != nil {
		t.Fatalf("SeedDemoData after ResetAllData failed: %v", err)
	}
	if err := store.SeedDemoData(); err != nil {
		t.Fatalf("re-seeding SeedDemoData directly failed: %v", err)
	}

	reqs, err := store.GetRequests()
	if err != nil {
		t.Fatalf("GetRequests failed: %v", err)
	}
	sessions, err := store.GetSessionsByMonth("2026-12")
	if err != nil {
		t.Fatalf("GetSessionsByMonth failed: %v", err)
	}
	sessionIDs := make(map[int64]bool, len(sessions))
	for _, s := range sessions {
		sessionIDs[s.ID] = true
	}

	var foundReschedule bool
	for _, r := range reqs {
		if r.RequestType == "RESCHEDULE" {
			foundReschedule = true
			if r.TargetSessionID == 0 {
				t.Fatalf("expected non-zero TargetSessionID on seeded reschedule request")
			}
			if !sessionIDs[r.TargetSessionID] {
				t.Fatalf("reschedule TargetSessionID %d does not match any 2026-12 session", r.TargetSessionID)
			}
		}
	}
	if !foundReschedule {
		t.Fatalf("expected seeded RESCHEDULE request in GetRequests")
	}
}
