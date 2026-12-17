package whatsapp

import (
	"strings"
	"testing"

	"sistem-pencatatan/internal/models"
)

func TestBuildMessagesPersonalizedAndNormalized(t *testing.T) {
	if got := NormalizePhone("0812-3456-7890"); got != "6281234567890" {
		t.Fatalf("expected 6281234567890, got %s", got)
	}

	tutor := models.Tutor{ID: 1, Name: "Pak Budi", PhoneWa: "081311110001"}
	sessions := []models.ScheduleSession{
		{StartTime: "16:00", EndTime: "17:30", ClassName: "UTBK-1", SubjectName: "Penalaran Matematika", SubjectCode: "PM", RoomName: "R-101"},
	}
	msg := BuildTutorMessage(tutor, "2026-12-17", sessions, "", true)
	if !strings.HasPrefix(msg, "[UPDATE JADWAL]") {
		t.Fatalf("expected [UPDATE JADWAL] prefix, got %s", msg)
	}
	if !strings.Contains(msg, "Pak Budi") || !strings.Contains(msg, "UTBK-1") {
		t.Fatalf("expected tutor and class name in message: %s", msg)
	}
}
