package excel

import (
	"path/filepath"
	"testing"

	"sistem-pencatatan/internal/models"
)

func TestCreateAndImportStandardScheduleTemplate(t *testing.T) {
	tmp := t.TempDir()
	xlsxPath := filepath.Join(tmp, "template-jadwal-baku.xlsx")

	if err := CreateStandardScheduleTemplate(xlsxPath); err != nil {
		t.Fatalf("CreateStandardScheduleTemplate failed: %v", err)
	}

	rows, err := ImportStandardScheduleFile(xlsxPath)
	if err != nil {
		t.Fatalf("ImportStandardScheduleFile failed: %v", err)
	}
	if len(rows) != 3 {
		t.Fatalf("expected 3 sample rows from template, got %d", len(rows))
	}

	if rows[0].Branch != "GOMBONG" || rows[0].ClassName != "UTBK-1" || rows[0].SubjectCode != "PK" {
		t.Fatalf("unexpected row 0 parsed: %+v", rows[0])
	}
	if rows[1].Branch != "KEBUMEN" || rows[1].TutorRef != "1" {
		t.Fatalf("unexpected row 1 parsed: %+v", rows[1])
	}
	if id, ok := ParseTutorIDRef(rows[1].TutorRef); !ok || id != 1 {
		t.Fatalf("expected ParseTutorIDRef('1') = 1, got %d (%v)", id, ok)
	}
}

func TestExportBranchComparisonXLSX(t *testing.T) {
	tmp := t.TempDir()
	outPath := filepath.Join(tmp, "perbandingan.xlsx")

	comp := models.BranchComparisonSummary{
		MonthYear:            "2026-12",
		TravelBufferMinutes:  30,
		TotalGombongSessions: 2,
		TotalKebumenSessions: 1,
		CrossBranchDays:      1,
		ConflictCount:        1,
		Rows: []models.BranchComparisonRow{
			{
				Date:           "2026-12-17",
				TutorID:        1,
				TutorName:      "Pak Budi",
				EmploymentType: "CONTRACT",
				GombongTime:    "16:00-17:30",
				GombongDetail:  "UTBK-1 (PK) - R-101",
				KebumenTime:    "15:30-17:00",
				KebumenDetail:  "Kelas Kebumen A",
				GapMinutes:     -1,
				Status:         "HARD_BLOCK",
				StatusDetail:   "Bentrok langsung",
			},
		},
	}

	if err := ExportBranchComparisonXLSX(outPath, comp); err != nil {
		t.Fatalf("ExportBranchComparisonXLSX failed: %v", err)
	}
}
