package scheduler

import (
	"testing"

	"sistem-pencatatan/internal/models"
)

func TestMatchesTutorLeave(t *testing.T) {
	fullDay := models.TutorLeave{ID: 1, TutorID: 3, Date: "2026-12-24", Reason: "Acara keluarga"}
	exactSession := models.TutorLeave{ID: 2, TutorID: 3, Date: "2026-12-17", SessionID: 12, StartTime: "16:00", EndTime: "17:30", SessionLabel: "16:00-17:30 · SMA-11A"}
	timeRange := models.TutorLeave{ID: 3, TutorID: 3, Date: "2026-12-18", StartTime: "15:00", EndTime: "17:00", SessionLabel: "Sesi 15:00-17:00"}

	// Full-day leave matches any session of same tutor/date
	if !MatchesTutorLeave(fullDay, 3, "2026-12-24", 99, "10:00", "11:30") {
		t.Fatalf("expected full-day leave to match same tutor/date")
	}
	// Different tutor or date does not match
	if MatchesTutorLeave(fullDay, 1, "2026-12-24", 99, "10:00", "11:30") {
		t.Fatalf("expected different tutor not to match")
	}
	if MatchesTutorLeave(fullDay, 3, "2026-12-25", 99, "10:00", "11:30") {
		t.Fatalf("expected different date not to match")
	}

	// Exact session leave matches same sessionID
	if !MatchesTutorLeave(exactSession, 3, "2026-12-17", 12, "16:00", "17:30") {
		t.Fatalf("expected exact sessionID to match")
	}
	// Different existing sessionID does not match exact session leave
	if MatchesTutorLeave(exactSession, 3, "2026-12-17", 99, "16:00", "17:30") {
		t.Fatalf("expected different sessionID not to match exact session leave")
	}
	// New proposed slot (sessionID == 0) falls back to time overlap
	if !MatchesTutorLeave(exactSession, 3, "2026-12-17", 0, "16:30", "18:00") {
		t.Fatalf("expected proposed slot (sessionID=0) overlapping exact session time to match")
	}
	if MatchesTutorLeave(exactSession, 3, "2026-12-17", 0, "17:30", "19:00") {
		t.Fatalf("expected adjacent non-overlapping proposed slot not to match")
	}

	// Time-range leave overlap / non-overlap
	if !MatchesTutorLeave(timeRange, 3, "2026-12-18", 44, "16:00", "18:00") {
		t.Fatalf("expected overlapping time range to match")
	}
	if MatchesTutorLeave(timeRange, 3, "2026-12-18", 44, "17:00", "18:30") {
		t.Fatalf("expected non-overlapping boundary time range not to match")
	}
}

func TestSummarizeTutorLeaves(t *testing.T) {
	leaves := []models.TutorLeave{
		{ID: 10, SessionLabel: "Sesi 16:00-17:30", Reason: "Kontrol RS"},
		{ID: 11, SessionLabel: "Sesi 16:00-17:30", Reason: "Acara keluarga"},
		{ID: 12, StartTime: "", EndTime: "", Reason: "Kontrol RS"},
	}
	id, sessText, reasonText := SummarizeTutorLeaves(leaves)
	if id != 10 {
		t.Fatalf("expected first leave ID 10, got %d", id)
	}
	if sessText != "Sesi 16:00-17:30; Semua Sesi (Seharian)" {
		t.Fatalf("unexpected sessionText: %q", sessText)
	}
	if reasonText != "Kontrol RS; Acara keluarga" {
		t.Fatalf("unexpected reasonText: %q", reasonText)
	}

	id0, sess0, reason0 := SummarizeTutorLeaves(nil)
	if id0 != 0 || sess0 != "" || reason0 != "" {
		t.Fatalf("expected empty summary for nil input")
	}
}
