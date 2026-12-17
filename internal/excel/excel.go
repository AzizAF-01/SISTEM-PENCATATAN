package excel

import (
	"encoding/csv"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/xuri/excelize/v2"

	"sistem-pencatatan/internal/models"
)

// ParsedKebumenRow represents one imported or pasted row of a Kebumen schedule.
type ParsedKebumenRow struct {
	Date      string
	TutorName string
	StartTime string
	EndTime   string
	Notes     string
}

// ParsedRequestRow represents one imported CSV row of a student request (e.g., from Google Form).
type ParsedRequestRow struct {
	ClassName        string
	RequesterName    string
	RequestType      string
	SubjectCode      string
	PreferredDate    string
	PreferredStart   string
	PreferredEnd     string
	Reason           string
}

// CreateKebumenTemplate generates an Excel template for importing Cabang Kebumen schedules.
func CreateKebumenTemplate(destPath string) error {
	f := excelize.NewFile()
	defer f.Close()

	sheet := "Jadwal Kebumen"
	f.SetSheetName("Sheet1", sheet)

	headers := []string{"Tanggal (YYYY-MM-DD)", "Nama Tentor", "Jam Mulai (HH:MM)", "Jam Selesai (HH:MM)", "Keterangan"}
	for idx, h := range headers {
		cell, _ := excelize.CoordinatesToCellName(idx+1, 1)
		_ = f.SetCellValue(sheet, cell, h)
	}

	samples := [][]string{
		{"2026-12-17", "Pak Budi Santoso (Contoh)", "09:00", "10:30", "Mengajar Kelas Kebumen A"},
		{"2026-12-18", "Bu Sari Dewi (Contoh)", "13:00", "14:30", "Mengajar Kelas Kebumen B"},
	}
	for rIdx, row := range samples {
		for cIdx, val := range row {
			cell, _ := excelize.CoordinatesToCellName(cIdx+1, rIdx+2)
			_ = f.SetCellValue(sheet, cell, val)
		}
	}

	_ = f.SetColWidth(sheet, "A", "E", 24)
	return f.SaveAs(destPath)
}

// ImportKebumenFile parses .xlsx or .csv files containing Cabang Kebumen schedules.
func ImportKebumenFile(filePath string) ([]ParsedKebumenRow, error) {
	ext := strings.ToLower(filepath.Ext(filePath))
	var rows [][]string

	if ext == ".csv" {
		fp, err := os.Open(filePath)
		if err != nil {
			return nil, err
		}
		defer fp.Close()
		r := csv.NewReader(fp)
		r.FieldsPerRecord = -1
		data, err := r.ReadAll()
		if err != nil {
			return nil, err
		}
		rows = data
	} else {
		f, err := excelize.OpenFile(filePath)
		if err != nil {
			return nil, err
		}
		defer f.Close()
		sheets := f.GetSheetList()
		if len(sheets) == 0 {
			return nil, fmt.Errorf("file Excel tidak memiliki sheet")
		}
		data, err := f.GetRows(sheets[0])
		if err != nil {
			return nil, err
		}
		rows = data
	}

	var parsed []ParsedKebumenRow
	for i, row := range rows {
		if len(row) < 4 {
			continue
		}
		c0 := strings.TrimSpace(row[0])
		// Skip header row
		if i == 0 && (strings.Contains(strings.ToLower(c0), "tanggal") || strings.Contains(strings.ToLower(c0), "date")) {
			continue
		}
		if c0 == "" {
			continue
		}
		notes := ""
		if len(row) >= 5 {
			notes = strings.TrimSpace(row[4])
		}
		parsed = append(parsed, ParsedKebumenRow{
			Date:      normalizeDateCell(c0),
			TutorName: strings.TrimSpace(row[1]),
			StartTime: normalizeTimeCell(row[2]),
			EndTime:   normalizeTimeCell(row[3]),
			Notes:     notes,
		})
	}
	return parsed, nil
}

// ParseKebumenQuickPaste parses multi-line text pasted from WhatsApp messages.
// Supported line format: "2026-12-17 | Nama Tentor | 09:00-10:30 | Keterangan"
func ParseKebumenQuickPaste(text string) []ParsedKebumenRow {
	var parsed []ParsedKebumenRow
	lines := strings.Split(strings.ReplaceAll(text, "\r\n", "\n"), "\n")
	for _, line := range lines {
		line = strings.TrimSpace(line)
		if line == "" {
			continue
		}
		sep := "|"
		if !strings.Contains(line, "|") && strings.Contains(line, ";") {
			sep = ";"
		} else if !strings.Contains(line, "|") && strings.Contains(line, ",") {
			sep = ","
		}
		parts := strings.Split(line, sep)
		if len(parts) < 3 {
			continue
		}
		date := normalizeDateCell(parts[0])
		tutorName := strings.TrimSpace(parts[1])
		timeRange := strings.TrimSpace(parts[2])
		timeParts := strings.Split(timeRange, "-")
		if len(timeParts) != 2 {
			continue
		}
		notes := ""
		if len(parts) >= 4 {
			notes = strings.TrimSpace(parts[3])
		}
		parsed = append(parsed, ParsedKebumenRow{
			Date:      date,
			TutorName: tutorName,
			StartTime: normalizeTimeCell(timeParts[0]),
			EndTime:   normalizeTimeCell(timeParts[1]),
			Notes:     notes,
		})
	}
	return parsed
}

// ImportRequestsCSV parses a CSV file (e.g., Google Form export) of student requests.
// Expected columns: Kelas, Nama Pemohon, Jenis (SUBJECT_REQUEST/RESCHEDULE), Kode Mapel, Tanggal (YYYY-MM-DD), Jam Mulai, Jam Selesai, Alasan
func ImportRequestsCSV(filePath string) ([]ParsedRequestRow, error) {
	fp, err := os.Open(filePath)
	if err != nil {
		return nil, err
	}
	defer fp.Close()

	r := csv.NewReader(fp)
	r.FieldsPerRecord = -1
	rows, err := r.ReadAll()
	if err != nil {
		return nil, err
	}

	var out []ParsedRequestRow
	for i, row := range rows {
		if len(row) < 3 {
			continue
		}
		c0 := strings.TrimSpace(row[0])
		if i == 0 && (strings.Contains(strings.ToLower(c0), "kelas") || strings.Contains(strings.ToLower(c0), "class")) {
			continue
		}
		if c0 == "" {
			continue
		}
		get := func(idx int) string {
			if idx < len(row) {
				return strings.TrimSpace(row[idx])
			}
			return ""
		}
		reqType := strings.ToUpper(get(2))
		if strings.Contains(reqType, "GANTI") || strings.Contains(reqType, "JAM") || strings.Contains(reqType, "RESCHEDULE") {
			reqType = "RESCHEDULE"
		} else {
			reqType = "SUBJECT_REQUEST"
		}

		out = append(out, ParsedRequestRow{
			ClassName:      c0,
			RequesterName:  get(1),
			RequestType:    reqType,
			SubjectCode:    strings.ToUpper(get(3)),
			PreferredDate:  normalizeDateCell(get(4)),
			PreferredStart: normalizeTimeCell(get(5)),
			PreferredEnd:   normalizeTimeCell(get(6)),
			Reason:         get(7),
		})
	}
	return out, nil
}

// ExportMonthlyReportXLSX writes a 3-sheet Excel report: Schedule, Subject Quotas, and Tutor Workloads.
func ExportMonthlyReportXLSX(destPath string, summary models.MonthlySummary) error {
	f := excelize.NewFile()
	defer f.Close()

	// Sheet 1: Jadwal Bulanan
	s1 := "Jadwal Bulanan"
	f.SetSheetName("Sheet1", s1)
	h1 := []string{"Tanggal", "Mulai", "Selesai", "Kelas", "Mapel", "Tentor", "Tipe Tentor", "Ruang", "Status Bulan", "Status Pelaksanaan", "Status Kebumen"}
	for idx, h := range h1 {
		cell, _ := excelize.CoordinatesToCellName(idx+1, 1)
		_ = f.SetCellValue(s1, cell, h)
	}
	for rIdx, sess := range summary.Sessions {
		vals := []any{
			sess.Date, sess.StartTime, sess.EndTime, sess.ClassName,
			fmt.Sprintf("%s (%s)", sess.SubjectName, sess.SubjectCode),
			sess.TutorName, sess.TutorEmploymentType, sess.RoomName,
			sess.MonthStatus, sess.ExecutionStatus, sess.KebumenConflictLevel,
		}
		for cIdx, v := range vals {
			cell, _ := excelize.CoordinatesToCellName(cIdx+1, rIdx+2)
			_ = f.SetCellValue(s1, cell, v)
		}
	}
	_ = f.SetColWidth(s1, "A", "K", 18)

	// Sheet 2: Komposisi Mapel
	s2 := "Komposisi Mapel"
	_, _ = f.NewSheet(s2)
	h2 := []string{"Kelas", "Kode Mapel", "Nama Mapel", "Target Bulanan", "Terjadwal", "Terlaksana", "Status"}
	for idx, h := range h2 {
		cell, _ := excelize.CoordinatesToCellName(idx+1, 1)
		_ = f.SetCellValue(s2, cell, h)
	}
	for rIdx, q := range summary.SubjectQuotas {
		vals := []any{q.ClassName, q.SubjectCode, q.SubjectName, q.TargetCount, q.ScheduledCount, q.CompletedCount, q.Status}
		for cIdx, v := range vals {
			cell, _ := excelize.CoordinatesToCellName(cIdx+1, rIdx+2)
			_ = f.SetCellValue(s2, cell, v)
		}
	}
	_ = f.SetColWidth(s2, "A", "G", 20)

	// Sheet 3: Rekap Tentor (Kontrak vs Freelance)
	s3 := "Rekap Tentor"
	_, _ = f.NewSheet(s3)
	h3 := []string{"Nama Tentor", "Status Kontrak", "Lintas Kebumen", "Jumlah Sesi", "Total Jam", "Target Minimal", "Catatan"}
	for idx, h := range h3 {
		cell, _ := excelize.CoordinatesToCellName(idx+1, 1)
		_ = f.SetCellValue(s3, cell, h)
	}
	for rIdx, w := range summary.TutorWorkloads {
		kebumenFlag := "Tidak"
		if w.IsSharedKebumen {
			kebumenFlag = "Ya"
		}
		vals := []any{w.TutorName, w.EmploymentType, kebumenFlag, w.SessionCount, fmt.Sprintf("%.1f", w.TotalHours), w.MinMonthlySessions, w.AlertDetail}
		for cIdx, v := range vals {
			cell, _ := excelize.CoordinatesToCellName(cIdx+1, rIdx+2)
			_ = f.SetCellValue(s3, cell, v)
		}
	}
	_ = f.SetColWidth(s3, "A", "G", 22)

	return f.SaveAs(destPath)
}

func normalizeDateCell(s string) string {
	s = strings.TrimSpace(s)
	s = strings.ReplaceAll(s, "/", "-")
	return s
}

func normalizeTimeCell(s string) string {
	s = strings.TrimSpace(s)
	s = strings.ReplaceAll(s, ".", ":")
	if len(s) == 4 && strings.Index(s, ":") == 1 {
		s = "0" + s
	}
	if len(s) > 5 {
		s = s[:5]
	}
	return s
}
