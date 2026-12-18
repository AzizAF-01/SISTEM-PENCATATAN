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
