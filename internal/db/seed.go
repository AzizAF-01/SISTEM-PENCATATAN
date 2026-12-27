package db

import (
	"fmt"

	"sistem-pencatatan/internal/models"
)

// ResetAllData clears all operational and master records while preserving app settings.
func (s *Store) ResetAllData() error {
	tables := []string{
		"share_delivery_logs",
		"tutor_leaves",
		"student_requests",
		"event_checklist_items",
		"central_events",
		"week_exemptions",
		"schedule_sessions",
		"kebumen_schedules",
		"monthly_subject_quotas",
		"tutor_subjects",
		"tutors",
		"class_groups",
		"rooms",
		"subjects",
		"audit_logs",
	}
	tx, err := s.DB.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	for _, tbl := range tables {
		if _, err := tx.Exec("DELETE FROM " + tbl); err != nil {
			return err
		}
	}
	var seqExists int
	if err := tx.QueryRow(`SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'sqlite_sequence'`).Scan(&seqExists); err != nil {
		return err
	}
	if seqExists > 0 {
		if _, err := tx.Exec(`DELETE FROM sqlite_sequence`); err != nil {
			return err
		}
	}
	return tx.Commit()
}

// SeedDemoData populates clearly labeled sample records for 2026-12 so the user can test every rule immediately.
func (s *Store) SeedDemoData() error {
	if err := s.ResetAllData(); err != nil {
		return err
	}

	tx, err := s.DB.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	// 1. Subjects
	subjects := []struct {
		id   int64
		code string
		name string
	}{
		{1, "PK", "Pengetahuan Kuantitatif"},
		{2, "PM", "Penalaran Matematika"},
		{3, "PPU", "Pengetahuan & Pemahaman Umum"},
		{4, "LBI", "Literasi Bahasa Indonesia"},
		{5, "LBE", "Literasi Bahasa Inggris"},
		{6, "FIS", "Fisika SMA"},
	}
	for _, sub := range subjects {
		if _, err := tx.Exec(`INSERT INTO subjects (id, code, name) VALUES (?, ?, ?)`, sub.id, sub.code, sub.name); err != nil {
			return err
		}
	}

	// 2. Rooms
	rooms := []struct {
		id   int64
		name string
		cap  int
	}{
		{1, "R-101", 16},
		{2, "R-102", 16},
		{3, "R-103", 12},
	}
	for _, r := range rooms {
		if _, err := tx.Exec(`INSERT INTO rooms (id, name, capacity) VALUES (?, ?, ?)`, r.id, r.name, r.cap); err != nil {
			return err
		}
	}

	// 3. Classes
	classes := []struct {
		id      int64
		name    string
		program string
		weekly  int
		rep     string
		wa      string
		count   int
	}{
		{1, "UTBK-1 (Contoh)", "UTBK", 3, "Nadia", "081234560001", 14},
		{2, "UTBK-2 (Contoh)", "UTBK", 3, "Raka", "081234560002", 12},
		{3, "SMA-11A (Contoh)", "Reguler SMA", 3, "Sinta", "081234560003", 10},
	}
	for _, c := range classes {
		if _, err := tx.Exec(`
			INSERT INTO class_groups (id, name, program, target_weekly_sessions, class_rep_name, class_rep_wa, student_count)
			VALUES (?, ?, ?, ?, ?, ?, ?)
		`, c.id, c.name, c.program, c.weekly, c.rep, c.wa, c.count); err != nil {
			return err
		}
	}

	// 4. Monthly Subject Quotas for 2026-12 (UTBK-1: PK 4x, PM 4x, PPU 2x, LBI 2x = 12 sessions/month)
	quotas := []struct {
		clsID  int64
		subID  int64
		target int
	}{
		{1, 1, 4}, {1, 2, 4}, {1, 3, 2}, {1, 4, 2},
		{2, 1, 4}, {2, 2, 4}, {2, 5, 4},
		{3, 2, 4}, {3, 6, 4}, {3, 4, 4},
	}
	for _, q := range quotas {
		if _, err := tx.Exec(`
			INSERT INTO monthly_subject_quotas (class_group_id, month_year, subject_id, target_count)
			VALUES (?, '2026-12', ?, ?)
		`, q.clsID, q.subID, q.target); err != nil {
			return err
		}
	}

	// 5. Tutors (3 CONTRACT, 2 FREELANCE)
	tutors := []struct {
		id     int64
		name   string
		wa     string
		emp    string
		shared int
		minS   int
		subs   []int64
	}{
		{1, "Pak Budi Santoso (Contoh)", "081311110001", "CONTRACT", 1, 12, []int64{1, 2}},
		{2, "Bu Sari Dewi (Contoh)", "081311110002", "CONTRACT", 1, 12, []int64{3, 4, 5}},
		{3, "Mas Dimas Pratama (Contoh)", "081311110003", "CONTRACT", 0, 12, []int64{2, 6}},
		{4, "Kak Rina (Freelance Contoh)", "081311110004", "FREELANCE", 0, 0, []int64{1, 2}},
		{5, "Kak Yoga (Freelance Contoh)", "081311110005", "FREELANCE", 1, 0, []int64{3, 5, 6}},
	}
	for _, t := range tutors {
		if _, err := tx.Exec(`
			INSERT INTO tutors (id, name, phone_wa, employment_type, is_shared_kebumen, min_monthly_sessions)
			VALUES (?, ?, ?, ?, ?, ?)
		`, t.id, t.name, t.wa, t.emp, t.shared, t.minS); err != nil {
			return err
		}
		for _, sid := range t.subs {
			if _, err := tx.Exec(`INSERT INTO tutor_subjects (tutor_id, subject_id) VALUES (?, ?)`, t.id, sid); err != nil {
				return err
			}
		}
	}

	// 6. Kebumen Schedules (including deliberate conflict & buffer warning on 2026-12-17!)
	kebumen := []struct {
		tutorID int64
		date    string
		start   string
		end     string
		source  string
		notes   string
	}{
		{1, "2026-12-17", "15:30", "17:00", "IMPORT", "Kelas Kebumen UTBK-A (Bentrok dengan sesi 16:00)"},
		{2, "2026-12-17", "13:00", "14:30", "IMPORT", "Kelas Kebumen B (Transisi aman 30 menit ke 15:00)"},
		{5, "2026-12-18", "09:00", "11:00", "MANUAL", "Kelas Kebumen C"},
	}
	for _, k := range kebumen {
		if _, err := tx.Exec(`
			INSERT INTO kebumen_schedules (tutor_id, date, start_time, end_time, source, notes)
			VALUES (?, ?, ?, ?, ?, ?)
		`, k.tutorID, k.date, k.start, k.end, k.source, k.notes); err != nil {
			return err
		}
	}

	// 7. Schedule Sessions in 2026-12
	sessions := []struct {
		clsID   int64
		subID   int64
		tutorID int64
		roomID  int64
		date    string
		start   string
		end     string
		mStat   string
		eStat   string
		notes   string
	}{
		// Week 1: 2026-12-01..06 (UTBK-1 gets 3x)
		{1, 1, 1, 1, "2026-12-01", "16:00", "17:30", "PUBLISHED", "COMPLETED", "PK Aljabar"},
		{1, 2, 3, 1, "2026-12-03", "16:00", "17:30", "PUBLISHED", "COMPLETED", "PM Logika"},
		{1, 3, 2, 1, "2026-12-05", "16:00", "17:30", "PUBLISHED", "COMPLETED", "PPU Paragraf"},
		// Week 2: 2026-12-07..13 (UTBK-1 gets 3x)
		{1, 1, 1, 1, "2026-12-08", "16:00", "17:30", "PUBLISHED", "COMPLETED", "PK Geometri"},
		{1, 2, 1, 1, "2026-12-10", "16:00", "17:30", "PUBLISHED", "COMPLETED", "PM Peluang"},
		{1, 4, 2, 1, "2026-12-12", "16:00", "17:30", "PUBLISHED", "COMPLETED", "LBI Teks"},
		// Week 3: 2026-12-14..20 (Includes Today 2026-12-17)
		{1, 1, 1, 1, "2026-12-15", "16:00", "17:30", "PUBLISHED", "COMPLETED", "PK Statistika"},
		{1, 2, 1, 1, "2026-12-17", "16:00", "17:30", "PUBLISHED", "PLANNED", "Bentrok Kebumen untuk simulasi ganti tentor"},
		{1, 3, 2, 1, "2026-12-19", "16:00", "17:30", "PUBLISHED", "PLANNED", "PPU Kalimat Efektif"},
		// UTBK-2 in Week 3 (only 2x so far -> triggers < 3x warning!)
		{2, 1, 4, 2, "2026-12-15", "18:30", "20:00", "PUBLISHED", "COMPLETED", "PK Dasar"},
		{2, 5, 2, 2, "2026-12-17", "15:00", "16:30", "PUBLISHED", "PLANNED", "LBE Reading (Jeda 30 menit dari Kebumen)"},
		// SMA-11A in Week 3 (only 1x so far)
		{3, 6, 3, 3, "2026-12-17", "16:00", "17:30", "PUBLISHED", "PLANNED", "Fisika Dinamika"},
		// Week 4: 2026-12-21..27
		{1, 1, 1, 1, "2026-12-22", "16:00", "17:30", "DRAFT", "PLANNED", "PK Review"},
		{1, 2, 3, 1, "2026-12-24", "16:00", "17:30", "DRAFT", "PLANNED", "PM Try Out"},
		{1, 4, 2, 1, "2026-12-26", "16:00", "17:30", "DRAFT", "PLANNED", "LBI Evaluasi"},
	}
	var rescheduleTargetSessionID int64
	for idx, x := range sessions {
		res, err := tx.Exec(`
			INSERT INTO schedule_sessions (class_group_id, subject_id, tutor_id, room_id, date, start_time, end_time, month_status, execution_status, notes)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
		`, x.clsID, x.subID, x.tutorID, x.roomID, x.date, x.start, x.end, x.mStat, x.eStat, x.notes)
		if err != nil {
			return err
		}
		if idx == 10 {
			id, err := res.LastInsertId()
			if err != nil {
				return err
			}
			rescheduleTargetSessionID = id
		}
	}

	// 8. Student Requests
	if _, err := tx.Exec(`
		INSERT INTO student_requests (class_group_id, requester_name, request_type, requested_subject_id, target_session_id, preferred_date, preferred_start_time, preferred_end_time, reason, status, decision_note, created_at)
		VALUES
		(1, 'Nadia (Perwakilan UTBK-1)', 'SUBJECT_REQUEST', 2, NULL, '2026-12-26', '14:00', '15:30', 'Minta tambahan pembahasan PM soal HOTS', 'PENDING', '', '2026-12-17 09:30'),
		(2, 'Raka (Perwakilan UTBK-2)', 'RESCHEDULE', NULL, ?, '2026-12-18', '16:00', '17:30', 'Banyak siswa ada kegiatan sekolah sore ini', 'PENDING', '', '2026-12-17 10:15')
	`, rescheduleTargetSessionID); err != nil {
		return err
	}

	// 8b. Sample Tutor Leaves (Tutor 3 / Mas Dimas Pratama so Kebumen tests on Tutor 1 & 2 stay intact)
	if _, err := tx.Exec(`
		INSERT INTO tutor_leaves (tutor_id, date, session_id, session_label, start_time, end_time, reason, created_at)
		VALUES
		(3, '2026-12-17', NULL, 'Sesi 16:00-17:30', '16:00', '17:30', 'Izin mengantar orang tua kontrol rumah sakit (Contoh)', '2026-12-16 08:30:00'),
		(3, '2026-12-24', NULL, 'Semua Sesi (Seharian)', '', '', 'Rencana izin acara keluarga di luar kota (Contoh)', '2026-12-17 09:00:00')
	`); err != nil {
		return err
	}

	if err := tx.Commit(); err != nil {
		return err
	}

	// 9. Central Events via CreateEventWithTemplate so checklists auto-generate
	_, _ = s.CreateEventWithTemplate(models.CentralEvent{
		Title:         "Try Out Pusat UTBK Desember (Contoh)",
		EventType:     "TRY_OUT",
		StartDate:     "2026-12-20",
		EndDate:       "2026-12-20",
		BlocksRegular: false,
		Notes:         "Pelaksanaan serentak seluruh cabang",
		Status:        "PLANNED",
	})
	_, _ = s.CreateEventWithTemplate(models.CentralEvent{
		Title:         "Persiapan Pembukaan Kelas Semester 2 (Contoh)",
		EventType:     "SEMESTER_2",
		StartDate:     "2027-01-05",
		EndDate:       "2027-01-05",
		BlocksRegular: false,
		Notes:         "Kurikulum baru dari pusat siap mulai Januari",
		Status:        "PLANNED",
	})

	s.LogAudit("SYSTEM", 0, "SEED", fmt.Sprintf("Muat data contoh prototype (bulan 2026-12)"))
	return nil
}
