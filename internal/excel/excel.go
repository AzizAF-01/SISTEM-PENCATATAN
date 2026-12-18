package excel

import (
	"encoding/csv"
	"fmt"
	"os"
	"path/filepath"
	"strconv"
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

// ParsedStandardScheduleRow represents one row from the standardized cross-branch schedule spreadsheet.
type ParsedStandardScheduleRow struct {
	Date            string
	StartTime       string
	EndTime         string
	Branch          string // GOMBONG | KEBUMEN
	ClassName       string
	SubjectCode     string
	ClassSubjectRaw string
	TutorRef        string // Tutor name or numeric ID
	RoomName        string
	Notes           string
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

// CreateKebumenTemplate generates the standardized Excel template (delegates to CreateStandardScheduleTemplate).
func CreateKebumenTemplate(destPath string) error {
	return CreateStandardScheduleTemplate(destPath)
}

// CreateStandardScheduleTemplate writes a uniform spreadsheet template for daily/monthly schedule uploads across Gombong and Kebumen.
func CreateStandardScheduleTemplate(destPath string) error {
	f := excelize.NewFile()
	defer f.Close()

	sheet := "Template Jadwal"
	f.SetSheetName("Sheet1", sheet)

	headers := []string{
		"Tanggal",
		"Jam Mulai",
		"Jam Selesai",
		"Cabang",
		"Kelas/Mapel",
		"Nama/ID Tentor",
		"Ruang",
		"Keterangan",
	}
	for idx, h := range headers {
		cell, _ := excelize.CoordinatesToCellName(idx+1, 1)
		_ = f.SetCellValue(sheet, cell, h)
	}

	samples := [][]string{
		{"2026-12-17", "16:00", "17:30", "Gombong", "UTBK-1 / PK", "Pak Budi Santoso", "R-101", "Sesi reguler Gombong"},
		{"2026-12-17", "13:00", "14:30", "Kebumen", "Kelas Kebumen A", "1", "", "Jadwal induk Kebumen (contoh pakai ID tentor 1)"},
		{"2026-12-18", "15:30", "17:00", "Gombong", "UTBK-2 / PM", "Mas Dimas Pratama", "R-102", "Contoh jadwal Gombong"},
	}
	for rIdx, row := range samples {
		for cIdx, val := range row {
			cell, _ := excelize.CoordinatesToCellName(cIdx+1, rIdx+2)
			_ = f.SetCellValue(sheet, cell, val)
		}
	}
	_ = f.SetColWidth(sheet, "A", "H", 22)

	guide := "Panduan Pengisian"
	_, _ = f.NewSheet(guide)
	guideRows := [][]string{
		{"Kolom", "Format Baku", "Contoh"},
		{"Tanggal", "YYYY-MM-DD", "2026-12-17"},
		{"Jam Mulai / Jam Selesai", "HH:MM (24 jam)", "16:00 dan 17:30"},
		{"Cabang", "Gombong atau Kebumen", "Gombong"},
		{"Kelas/Mapel", "Nama Kelas / Kode Mapel (untuk Gombong) atau nama kelas Kebumen", "UTBK-1 / PK"},
		{"Nama/ID Tentor", "Nama lengkap tentor atau ID angka dari Master Data", "Pak Budi Santoso atau 1"},
		{"Ruang", "Nama ruangan di Gombong (opsional, default ruang pertama)", "R-101"},
		{"Keterangan", "Catatan tambahan (opsional)", "Pendalaman UTBK"},
	}
	for rIdx, row := range guideRows {
		for cIdx, val := range row {
			cell, _ := excelize.CoordinatesToCellName(cIdx+1, rIdx+1)
			_ = f.SetCellValue(guide, cell, val)
		}
	}
	_ = f.SetColWidth(guide, "A", "C", 36)

	return f.SaveAs(destPath)
}

// ImportStandardScheduleFile parses a standardized .xlsx or .csv file for daily/monthly Gombong & Kebumen uploads.
// Also supports the legacy 5-column Kebumen-only layout.
func ImportStandardScheduleFile(filePath string) ([]ParsedStandardScheduleRow, error) {
	ext := strings.ToLower(filepath.Ext(filePath))
	var rows [][]string

	if ext == ".csv" {
		rawBytes, err := os.ReadFile(filePath)
		if err != nil {
			return nil, err
		}
		text := string(rawBytes)
		comma := ','
		firstLine := strings.SplitN(text, "\n", 2)[0]
		if strings.Count(firstLine, ";") > strings.Count(firstLine, ",") {
			comma = ';'
		}
		r := csv.NewReader(strings.NewReader(text))
		r.Comma = comma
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

	if len(rows) == 0 {
		return nil, nil
	}

	colIdx := map[string]int{
		"date":   0,
		"start":  1,
		"end":    2,
		"branch": 3,
		"clsSub": 4,
		"tutor":  5,
		"room":   6,
		"notes":  7,
	}
	startRow := 0
	isLegacyKebumen := false

	headerJoined := strings.ToLower(strings.Join(rows[0], " | "))
	if strings.Contains(headerJoined, "tanggal") || strings.Contains(headerJoined, "date") {
		startRow = 1
		hasBranchHeader := strings.Contains(headerJoined, "cabang") || strings.Contains(headerJoined, "branch")
		if !hasBranchHeader && len(rows[0]) <= 5 && strings.Contains(headerJoined, "tentor") {
			isLegacyKebumen = true
			colIdx = map[string]int{
				"date":  0,
				"tutor": 1,
				"start": 2,
				"end":   3,
				"notes": 4,
			}
		} else {
			mapped := map[string]int{}
			for i, h := range rows[0] {
				hl := strings.ToLower(strings.TrimSpace(h))
				switch {
				case strings.Contains(hl, "tanggal") || strings.Contains(hl, "date"):
					mapped["date"] = i
				case strings.Contains(hl, "mulai") || strings.Contains(hl, "start"):
					mapped["start"] = i
				case strings.Contains(hl, "selesai") || strings.Contains(hl, "end"):
					mapped["end"] = i
				case strings.Contains(hl, "cabang") || strings.Contains(hl, "branch"):
					mapped["branch"] = i
				case strings.Contains(hl, "kelas") || strings.Contains(hl, "mapel") || strings.Contains(hl, "class"):
					mapped["clsSub"] = i
				case strings.Contains(hl, "tentor") || strings.Contains(hl, "tutor"):
					mapped["tutor"] = i
				case strings.Contains(hl, "ruang") || strings.Contains(hl, "room"):
					mapped["room"] = i
				case strings.Contains(hl, "ket") || strings.Contains(hl, "catatan") || strings.Contains(hl, "note"):
					mapped["notes"] = i
				}
			}
			for k, v := range mapped {
				colIdx[k] = v
			}
		}
	}

	cellAt := func(row []string, key string) string {
		idx, ok := colIdx[key]
		if !ok || idx < 0 || idx >= len(row) {
			return ""
		}
		return strings.TrimSpace(row[idx])
	}

	var parsed []ParsedStandardScheduleRow
	for i := startRow; i < len(rows); i++ {
		row := rows[i]
		dateVal := normalizeDateCell(cellAt(row, "date"))
		if dateVal == "" {
			continue
		}

		if isLegacyKebumen {
			parsed = append(parsed, ParsedStandardScheduleRow{
				Date:      dateVal,
				StartTime: normalizeTimeCell(cellAt(row, "start")),
				EndTime:   normalizeTimeCell(cellAt(row, "end")),
				Branch:    "KEBUMEN",
				TutorRef:  cellAt(row, "tutor"),
				Notes:     cellAt(row, "notes"),
			})
			continue
		}

		branchRaw := strings.ToUpper(cellAt(row, "branch"))
		branch := "GOMBONG"
		if strings.Contains(branchRaw, "KEBUMEN") || strings.Contains(branchRaw, "INDUK") || strings.Contains(branchRaw, "KBM") {
			branch = "KEBUMEN"
		}

		clsSub := cellAt(row, "clsSub")
		clsName, subCode := splitClassSubject(clsSub)

		parsed = append(parsed, ParsedStandardScheduleRow{
			Date:            dateVal,
			StartTime:       normalizeTimeCell(cellAt(row, "start")),
			EndTime:         normalizeTimeCell(cellAt(row, "end")),
			Branch:          branch,
			ClassName:       clsName,
			SubjectCode:     subCode,
			ClassSubjectRaw: clsSub,
			TutorRef:        cellAt(row, "tutor"),
			RoomName:        cellAt(row, "room"),
			Notes:           cellAt(row, "notes"),
		})
	}

	return parsed, nil
}

func splitClassSubject(raw string) (string, string) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "", ""
	}
	for _, sep := range []string{"/", "|", " - "} {
		if strings.Contains(raw, sep) {
			parts := strings.SplitN(raw, sep, 2)
			return strings.TrimSpace(parts[0]), strings.ToUpper(strings.TrimSpace(parts[1]))
		}
	}
	return raw, ""
}

// ParseTutorIDRef extracts a numeric tutor ID if ref is an integer or prefixed ID (e.g. "1", "T-1", "#1").
func ParseTutorIDRef(ref string) (int64, bool) {
	clean := strings.TrimSpace(ref)
	clean = strings.TrimPrefix(clean, "#")
	clean = strings.TrimPrefix(strings.ToUpper(clean), "T-")
	id, err := strconv.ParseInt(clean, 10, 64)
	if err != nil || id <= 0 {
		return 0, false
	}
	return id, true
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

// ExportBranchComparisonXLSX exports the monthly Gombong vs Kebumen comparison to a 2-sheet workbook.
func ExportBranchComparisonXLSX(destPath string, comp models.BranchComparisonSummary) error {
	f := excelize.NewFile()
	defer f.Close()

	s1 := "Perbandingan Cabang"
	f.SetSheetName("Sheet1", s1)
	h1 := []string{
		"Tanggal",
		"Tentor",
		"Tipe",
		"Jam Gombong",
		"Detail Gombong",
		"Jam Kebumen",
		"Detail Kebumen",
		"Jeda (Menit)",
		"Status",
		"Keterangan",
	}
	for idx, h := range h1 {
		cell, _ := excelize.CoordinatesToCellName(idx+1, 1)
		_ = f.SetCellValue(s1, cell, h)
	}
	for rIdx, r := range comp.Rows {
		gapText := "-"
		if r.GapMinutes >= 0 {
			gapText = fmt.Sprintf("%d menit", r.GapMinutes)
		}
		vals := []any{
			r.Date,
			r.TutorName,
			r.EmploymentType,
			r.GombongTime,
			r.GombongDetail,
			r.KebumenTime,
			r.KebumenDetail,
			gapText,
			r.Status,
			r.StatusDetail,
		}
		for cIdx, v := range vals {
			cell, _ := excelize.CoordinatesToCellName(cIdx+1, rIdx+2)
			_ = f.SetCellValue(s1, cell, v)
		}
	}
	_ = f.SetColWidth(s1, "A", "J", 20)

	s2 := "Ringkasan"
	_, _ = f.NewSheet(s2)
	rows := [][]any{
		{"Bulan", comp.MonthYear},
		{"Buffer Minimal Perjalanan", fmt.Sprintf("%d menit", comp.TravelBufferMinutes)},
		{"Total Sesi Gombong", comp.TotalGombongSessions},
		{"Total Sesi Kebumen", comp.TotalKebumenSessions},
		{"Hari Lintas Cabang", comp.CrossBranchDays},
		{"Bentrok / Langgar Buffer", comp.ConflictCount},
		{"Jeda Panjang (>120 menit)", comp.LongGapCount},
		{"Transisi Aman & Efisien", comp.SafeTransitionCount},
	}
	for rIdx, row := range rows {
		for cIdx, v := range row {
			cell, _ := excelize.CoordinatesToCellName(cIdx+1, rIdx+1)
			_ = f.SetCellValue(s2, cell, v)
		}
	}
	_ = f.SetColWidth(s2, "A", "B", 28)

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
