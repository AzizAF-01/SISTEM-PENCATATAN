package db

import (
	"database/sql"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"

	_ "modernc.org/sqlite"

	"sistem-pencatatan/internal/models"
	"sistem-pencatatan/internal/scheduler"
)

// Store wraps the local SQLite database handle and provides domain CRUD & query operations.
type Store struct {
	DB     *sql.DB
	DBPath string
}

// DefaultDBPath returns %LocalAppData%\SistemPencatatanAkademik\pencatatan.db (or ./data/pencatatan.db fallback).
func DefaultDBPath() string {
	localAppData := os.Getenv("LOCALAPPDATA")
	if localAppData == "" {
		return filepath.Join(".", "data", "pencatatan.db")
	}
	return filepath.Join(localAppData, "SistemPencatatanAkademik", "pencatatan.db")
}

// Open initializes the SQLite connection, ensures schema migrations, and seeds default settings.
func Open(dbPath string) (*Store, error) {
	if dbPath != ":memory:" {
		dir := filepath.Dir(dbPath)
		if err := os.MkdirAll(dir, 0o755); err != nil {
			return nil, fmt.Errorf("gagal membuat folder database: %w", err)
		}
	}

	conn, err := sql.Open("sqlite", dbPath)
	if err != nil {
		return nil, fmt.Errorf("gagal membuka SQLite: %w", err)
	}
	conn.SetMaxOpenConns(1)

	if _, err := conn.Exec(`PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;`); err != nil {
		_ = conn.Close()
		return nil, err
	}

	s := &Store{DB: conn, DBPath: dbPath}
	if err := s.migrate(); err != nil {
		_ = conn.Close()
		return nil, err
	}
	return s, nil
}

// Close closes the underlying SQLite connection.
func (s *Store) Close() error {
	if s.DB != nil {
		return s.DB.Close()
	}
	return nil
}

func (s *Store) migrate() error {
	schema := `
	CREATE TABLE IF NOT EXISTS app_settings (
		id INTEGER PRIMARY KEY CHECK (id = 1),
		travel_buffer_minutes INTEGER NOT NULL DEFAULT 30,
		default_weekly_target INTEGER NOT NULL DEFAULT 3,
		default_contract_min_sessions INTEGER NOT NULL DEFAULT 24,
		wa_tutor_template TEXT NOT NULL,
		wa_class_template TEXT NOT NULL,
		wa_ask_request_template TEXT NOT NULL,
		backup_dir TEXT NOT NULL DEFAULT '',
		theme TEXT NOT NULL DEFAULT 'dose'
	);

	CREATE TABLE IF NOT EXISTS subjects (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		code TEXT NOT NULL UNIQUE,
		name TEXT NOT NULL
	);

	CREATE TABLE IF NOT EXISTS rooms (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		name TEXT NOT NULL UNIQUE,
		capacity INTEGER NOT NULL DEFAULT 15
	);

	CREATE TABLE IF NOT EXISTS class_groups (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		name TEXT NOT NULL UNIQUE,
		program TEXT NOT NULL DEFAULT 'UTBK',
		target_weekly_sessions INTEGER NOT NULL DEFAULT 3,
		class_rep_name TEXT NOT NULL DEFAULT '',
		class_rep_wa TEXT NOT NULL DEFAULT '',
		student_count INTEGER NOT NULL DEFAULT 0
	);

	CREATE TABLE IF NOT EXISTS monthly_subject_quotas (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		class_group_id INTEGER NOT NULL REFERENCES class_groups(id) ON DELETE CASCADE,
		month_year TEXT NOT NULL,
		subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
		target_count INTEGER NOT NULL DEFAULT 0,
		UNIQUE(class_group_id, month_year, subject_id)
	);

	CREATE TABLE IF NOT EXISTS tutors (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		name TEXT NOT NULL UNIQUE,
		phone_wa TEXT NOT NULL DEFAULT '',
		employment_type TEXT NOT NULL CHECK (employment_type IN ('CONTRACT', 'FREELANCE')),
		is_shared_kebumen INTEGER NOT NULL DEFAULT 0,
		min_monthly_sessions INTEGER NOT NULL DEFAULT 24
	);

	CREATE TABLE IF NOT EXISTS tutor_subjects (
		tutor_id INTEGER NOT NULL REFERENCES tutors(id) ON DELETE CASCADE,
		subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
		PRIMARY KEY (tutor_id, subject_id)
	);

	CREATE TABLE IF NOT EXISTS kebumen_schedules (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		tutor_id INTEGER NOT NULL REFERENCES tutors(id) ON DELETE CASCADE,
		date TEXT NOT NULL,
		start_time TEXT NOT NULL,
		end_time TEXT NOT NULL,
		source TEXT NOT NULL DEFAULT 'MANUAL',
		notes TEXT NOT NULL DEFAULT ''
	);

	CREATE TABLE IF NOT EXISTS schedule_sessions (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		class_group_id INTEGER NOT NULL REFERENCES class_groups(id) ON DELETE CASCADE,
		subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
		tutor_id INTEGER NOT NULL REFERENCES tutors(id) ON DELETE CASCADE,
		room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
		date TEXT NOT NULL,
		start_time TEXT NOT NULL,
		end_time TEXT NOT NULL,
		month_status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (month_status IN ('DRAFT', 'PUBLISHED')),
		execution_status TEXT NOT NULL DEFAULT 'PLANNED' CHECK (execution_status IN ('PLANNED', 'COMPLETED', 'CANCELLED', 'RESCHEDULED')),
		notes TEXT NOT NULL DEFAULT ''
	);

	CREATE TABLE IF NOT EXISTS week_exemptions (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		month_year TEXT NOT NULL,
		week_start TEXT NOT NULL,
		reason TEXT NOT NULL,
		UNIQUE(month_year, week_start)
	);

	CREATE TABLE IF NOT EXISTS student_requests (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		class_group_id INTEGER NOT NULL REFERENCES class_groups(id) ON DELETE CASCADE,
		requester_name TEXT NOT NULL DEFAULT '',
		request_type TEXT NOT NULL CHECK (request_type IN ('SUBJECT_REQUEST', 'RESCHEDULE')),
		requested_subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
		target_session_id INTEGER REFERENCES schedule_sessions(id) ON DELETE SET NULL,
		preferred_date TEXT NOT NULL DEFAULT '',
		preferred_start_time TEXT NOT NULL DEFAULT '',
		preferred_end_time TEXT NOT NULL DEFAULT '',
		reason TEXT NOT NULL DEFAULT '',
		status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
		decision_note TEXT NOT NULL DEFAULT '',
		created_at TEXT NOT NULL
	);

	CREATE TABLE IF NOT EXISTS share_delivery_logs (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		target_date TEXT NOT NULL,
		recipient_type TEXT NOT NULL CHECK (recipient_type IN ('TUTOR', 'CLASS')),
		recipient_id INTEGER NOT NULL,
		recipient_name TEXT NOT NULL,
		phone_wa TEXT NOT NULL DEFAULT '',
		message_body TEXT NOT NULL,
		is_update_notice INTEGER NOT NULL DEFAULT 0,
		status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SENT', 'MANUAL_COPIED')),
		sent_at TEXT NOT NULL DEFAULT ''
	);

	CREATE TABLE IF NOT EXISTS central_events (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		title TEXT NOT NULL,
		event_type TEXT NOT NULL CHECK (event_type IN ('TRY_OUT', 'SEMESTER_2', 'OTHER')),
		start_date TEXT NOT NULL,
		end_date TEXT NOT NULL,
		blocks_regular INTEGER NOT NULL DEFAULT 0,
		notes TEXT NOT NULL DEFAULT '',
		status TEXT NOT NULL DEFAULT 'PLANNED'
	);

	CREATE TABLE IF NOT EXISTS event_checklist_items (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		event_id INTEGER NOT NULL REFERENCES central_events(id) ON DELETE CASCADE,
		task_name TEXT NOT NULL,
		pic_name TEXT NOT NULL DEFAULT 'Admin Cabang',
		due_date TEXT NOT NULL DEFAULT '',
		status TEXT NOT NULL DEFAULT 'TODO' CHECK (status IN ('TODO', 'IN_PROGRESS', 'DONE'))
	);

	CREATE TABLE IF NOT EXISTS audit_logs (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		entity_type TEXT NOT NULL,
		entity_id INTEGER NOT NULL DEFAULT 0,
		action TEXT NOT NULL,
		detail TEXT NOT NULL,
		created_at TEXT NOT NULL
	);

	CREATE TABLE IF NOT EXISTS tutor_leaves (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		tutor_id INTEGER NOT NULL REFERENCES tutors(id) ON DELETE CASCADE,
		date TEXT NOT NULL,
		session_id INTEGER REFERENCES schedule_sessions(id) ON DELETE SET NULL,
		session_label TEXT NOT NULL DEFAULT '',
		start_time TEXT NOT NULL DEFAULT '',
		end_time TEXT NOT NULL DEFAULT '',
		reason TEXT NOT NULL DEFAULT '',
		created_at TEXT NOT NULL DEFAULT ''
	);
	`
	if _, err := s.DB.Exec(schema); err != nil {
		return err
	}

	if err := s.ensureColumn("app_settings", "theme", "TEXT NOT NULL DEFAULT 'dose'"); err != nil {
		return err
	}

	defaultTutorTpl := "Yth. {nama_tentor},\nBerikut jadwal mengajar Anda untuk {tanggal}:\n\n{daftar_sesi}\n\nMohon konfirmasi apabila ada kendala. Terima kasih."
	defaultClassTpl := "Halo teman-teman kelas {nama_kelas},\nBerikut jadwal belajar untuk {tanggal}:\n\n{daftar_sesi}\n\nJika ada request mapel atau usulan ganti jam untuk pertemuan berikutnya, silakan kabari admin."
	defaultAskTpl := "Halo {nama_perwakilan} (Kelas {nama_kelas}),\nUntuk jadwal belajar minggu depan, apakah teman-teman ada request pendalaman mapel tertentu atau usulan ganti jam?\nSilakan balas pesan ini dengan format:\n- Jenis: Request Mapel / Ganti Jam\n- Mapel / Jam yang diinginkan:\n- Alasan singkat:"

	_, err := s.DB.Exec(`
		INSERT OR IGNORE INTO app_settings (
			id, travel_buffer_minutes, default_weekly_target, default_contract_min_sessions,
			wa_tutor_template, wa_class_template, wa_ask_request_template, backup_dir, theme
		) VALUES (1, 30, 3, 24, ?, ?, ?, '', 'dose')
	`, defaultTutorTpl, defaultClassTpl, defaultAskTpl)
	return err
}

func (s *Store) ensureColumn(table, column, definition string) error {
	rows, err := s.DB.Query(fmt.Sprintf("PRAGMA table_info(%s)", table))
	if err != nil {
		return err
	}
	defer rows.Close()

	var (
		cid       int
		name      string
		colType   string
		notNull   int
		dfltValue sql.NullString
		pk        int
	)
	for rows.Next() {
		if err := rows.Scan(&cid, &name, &colType, &notNull, &dfltValue, &pk); err != nil {
			return err
		}
		if name == column {
			return nil
		}
	}
	if err := rows.Err(); err != nil {
		return err
	}
	_, err = s.DB.Exec(fmt.Sprintf("ALTER TABLE %s ADD COLUMN %s %s", table, column, definition))
	return err
}

func normalizeTheme(theme string) string {
	switch strings.ToLower(strings.TrimSpace(theme)) {
	case "dose", "coral", "cobalt", "console", "dusk":
		return strings.ToLower(strings.TrimSpace(theme))
	default:
		return "dose"
	}
}

// LogAudit inserts a local audit trail entry.
func (s *Store) LogAudit(entityType string, entityID int64, action, detail string) {
	now := time.Now().Format("2006-01-02 15:04:05")
	_, _ = s.DB.Exec(`INSERT INTO audit_logs (entity_type, entity_id, action, detail, created_at) VALUES (?, ?, ?, ?, ?)`,
		entityType, entityID, action, detail, now)
}

// GetAuditLogs returns the most recent local audit log entries.
func (s *Store) GetAuditLogs(limit int) ([]models.AuditLog, error) {
	if limit <= 0 {
		limit = 50
	}
	rows, err := s.DB.Query(`SELECT id, entity_type, entity_id, action, detail, created_at FROM audit_logs ORDER BY id DESC LIMIT ?`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []models.AuditLog
	for rows.Next() {
		var a models.AuditLog
		if err := rows.Scan(&a.ID, &a.EntityType, &a.EntityID, &a.Action, &a.Detail, &a.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, a)
	}
	return out, nil
}

// GetSettings loads AppSettings.
func (s *Store) GetSettings() (models.AppSettings, error) {
	var cfg models.AppSettings
	err := s.DB.QueryRow(`
		SELECT travel_buffer_minutes, default_weekly_target, default_contract_min_sessions,
		       wa_tutor_template, wa_class_template, wa_ask_request_template, backup_dir, theme
		FROM app_settings WHERE id = 1
	`).Scan(
		&cfg.TravelBufferMinutes,
		&cfg.DefaultWeeklyTarget,
		&cfg.DefaultContractMinSessions,
		&cfg.WaTutorTemplate,
		&cfg.WaClassTemplate,
		&cfg.WaAskRequestTemplate,
		&cfg.BackupDir,
		&cfg.Theme,
	)
	if err == nil {
		if cfg.TravelBufferMinutes < scheduler.MinTravelBufferMinutes {
			cfg.TravelBufferMinutes = scheduler.MinTravelBufferMinutes
		}
		cfg.Theme = normalizeTheme(cfg.Theme)
	}
	return cfg, err
}

// SaveSettings updates AppSettings.
func (s *Store) SaveSettings(cfg models.AppSettings) error {
	if cfg.TravelBufferMinutes < scheduler.MinTravelBufferMinutes {
		cfg.TravelBufferMinutes = scheduler.MinTravelBufferMinutes
	}
	if cfg.DefaultWeeklyTarget <= 0 {
		cfg.DefaultWeeklyTarget = 3
	}
	if cfg.DefaultContractMinSessions < 0 {
		cfg.DefaultContractMinSessions = 0
	}
	cfg.Theme = normalizeTheme(cfg.Theme)
	_, err := s.DB.Exec(`
		UPDATE app_settings
		SET travel_buffer_minutes = ?, default_weekly_target = ?, default_contract_min_sessions = ?,
		    wa_tutor_template = ?, wa_class_template = ?, wa_ask_request_template = ?, backup_dir = ?, theme = ?
		WHERE id = 1
	`, cfg.TravelBufferMinutes, cfg.DefaultWeeklyTarget, cfg.DefaultContractMinSessions,
		cfg.WaTutorTemplate, cfg.WaClassTemplate, cfg.WaAskRequestTemplate, cfg.BackupDir, cfg.Theme)
	if err == nil {
		s.LogAudit("SETTINGS", 1, "UPDATE", fmt.Sprintf("Buffer Kebumen=%d menit, Target mingguan=%dx, Tema=%s", cfg.TravelBufferMinutes, cfg.DefaultWeeklyTarget, cfg.Theme))
	}
	return err
}

// --- Subjects & Rooms ---

func (s *Store) GetSubjects() ([]models.Subject, error) {
	rows, err := s.DB.Query(`SELECT id, code, name FROM subjects ORDER BY code ASC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []models.Subject
	for rows.Next() {
		var x models.Subject
		if err := rows.Scan(&x.ID, &x.Code, &x.Name); err != nil {
			return nil, err
		}
		out = append(out, x)
	}
	return out, nil
}

func (s *Store) SaveSubject(sub models.Subject) (int64, error) {
	sub.Code = strings.ToUpper(strings.TrimSpace(sub.Code))
	sub.Name = strings.TrimSpace(sub.Name)
	if sub.Code == "" || sub.Name == "" {
		return 0, fmt.Errorf("kode dan nama mapel wajib diisi")
	}
	if sub.ID == 0 {
		res, err := s.DB.Exec(`INSERT INTO subjects (code, name) VALUES (?, ?)`, sub.Code, sub.Name)
		if err != nil {
			return 0, err
		}
		return res.LastInsertId()
	}
	_, err := s.DB.Exec(`UPDATE subjects SET code = ?, name = ? WHERE id = ?`, sub.Code, sub.Name, sub.ID)
	return sub.ID, err
}

func (s *Store) DeleteSubject(id int64) error {
	_, err := s.DB.Exec(`DELETE FROM subjects WHERE id = ?`, id)
	return err
}

func (s *Store) GetRooms() ([]models.Room, error) {
	rows, err := s.DB.Query(`SELECT id, name, capacity FROM rooms ORDER BY name ASC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []models.Room
	for rows.Next() {
		var x models.Room
		if err := rows.Scan(&x.ID, &x.Name, &x.Capacity); err != nil {
			return nil, err
		}
		out = append(out, x)
	}
	return out, nil
}

func (s *Store) SaveRoom(room models.Room) (int64, error) {
	room.Name = strings.TrimSpace(room.Name)
	if room.Name == "" {
		return 0, fmt.Errorf("nama ruangan wajib diisi")
	}
	if room.Capacity <= 0 {
		room.Capacity = 15
	}
	if room.ID == 0 {
		res, err := s.DB.Exec(`INSERT INTO rooms (name, capacity) VALUES (?, ?)`, room.Name, room.Capacity)
		if err != nil {
			return 0, err
		}
		return res.LastInsertId()
	}
	_, err := s.DB.Exec(`UPDATE rooms SET name = ?, capacity = ? WHERE id = ?`, room.Name, room.Capacity, room.ID)
	return room.ID, err
}

func (s *Store) DeleteRoom(id int64) error {
	_, err := s.DB.Exec(`DELETE FROM rooms WHERE id = ?`, id)
	return err
}

// --- ClassGroups ---

func (s *Store) GetClasses() ([]models.ClassGroup, error) {
	rows, err := s.DB.Query(`
		SELECT id, name, program, target_weekly_sessions, class_rep_name, class_rep_wa, student_count
		FROM class_groups ORDER BY name ASC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []models.ClassGroup
	for rows.Next() {
		var c models.ClassGroup
		if err := rows.Scan(&c.ID, &c.Name, &c.Program, &c.TargetWeeklySessions, &c.ClassRepName, &c.ClassRepWa, &c.StudentCount); err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, nil
}

func (s *Store) SaveClass(c models.ClassGroup) (int64, error) {
	c.Name = strings.TrimSpace(c.Name)
	c.Program = strings.TrimSpace(c.Program)
	if c.Name == "" {
		return 0, fmt.Errorf("nama kelas wajib diisi")
	}
	if c.Program == "" {
		c.Program = "UTBK"
	}
	if c.TargetWeeklySessions <= 0 {
		c.TargetWeeklySessions = 3
	}
	if c.ID == 0 {
		res, err := s.DB.Exec(`
			INSERT INTO class_groups (name, program, target_weekly_sessions, class_rep_name, class_rep_wa, student_count)
			VALUES (?, ?, ?, ?, ?, ?)
		`, c.Name, c.Program, c.TargetWeeklySessions, c.ClassRepName, c.ClassRepWa, c.StudentCount)
		if err != nil {
			return 0, err
		}
		id, _ := res.LastInsertId()
		s.LogAudit("CLASS", id, "CREATE", fmt.Sprintf("Tambah kelas %s (%dx/minggu)", c.Name, c.TargetWeeklySessions))
		return id, nil
	}
	_, err := s.DB.Exec(`
		UPDATE class_groups
		SET name = ?, program = ?, target_weekly_sessions = ?, class_rep_name = ?, class_rep_wa = ?, student_count = ?
		WHERE id = ?
	`, c.Name, c.Program, c.TargetWeeklySessions, c.ClassRepName, c.ClassRepWa, c.StudentCount, c.ID)
	if err == nil {
		s.LogAudit("CLASS", c.ID, "UPDATE", fmt.Sprintf("Perbarui kelas %s (%dx/minggu)", c.Name, c.TargetWeeklySessions))
	}
	return c.ID, err
}

func (s *Store) DeleteClass(id int64) error {
	_, err := s.DB.Exec(`DELETE FROM class_groups WHERE id = ?`, id)
	return err
}

// --- Monthly Subject Quotas ---

func (s *Store) GetMonthlyQuotas(monthYear string) ([]models.MonthlySubjectQuota, error) {
	rows, err := s.DB.Query(`
		SELECT q.id, q.class_group_id, q.month_year, q.subject_id, sub.code, sub.name, q.target_count
		FROM monthly_subject_quotas q
		JOIN subjects sub ON sub.id = q.subject_id
		WHERE q.month_year = ?
		ORDER BY q.class_group_id, sub.code
	`, monthYear)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []models.MonthlySubjectQuota
	for rows.Next() {
		var q models.MonthlySubjectQuota
		if err := rows.Scan(&q.ID, &q.ClassGroupID, &q.MonthYear, &q.SubjectID, &q.SubjectCode, &q.SubjectName, &q.TargetCount); err != nil {
			return nil, err
		}
		out = append(out, q)
	}
	return out, nil
}

func (s *Store) SaveMonthlyQuota(q models.MonthlySubjectQuota) error {
	if q.ClassGroupID <= 0 || q.SubjectID <= 0 || q.MonthYear == "" {
		return fmt.Errorf("kelas, bulan, dan mapel wajib dipilih")
	}
	if q.TargetCount < 0 {
		q.TargetCount = 0
	}
	_, err := s.DB.Exec(`
		INSERT INTO monthly_subject_quotas (class_group_id, month_year, subject_id, target_count)
		VALUES (?, ?, ?, ?)
		ON CONFLICT(class_group_id, month_year, subject_id)
		DO UPDATE SET target_count = excluded.target_count
	`, q.ClassGroupID, q.MonthYear, q.SubjectID, q.TargetCount)
	return err
}

func (s *Store) DeleteMonthlyQuota(id int64) error {
	_, err := s.DB.Exec(`DELETE FROM monthly_subject_quotas WHERE id = ?`, id)
	return err
}

// --- Tutors ---

func (s *Store) GetTutors() ([]models.Tutor, error) {
	rows, err := s.DB.Query(`
		SELECT id, name, phone_wa, employment_type, is_shared_kebumen, min_monthly_sessions
		FROM tutors ORDER BY CASE WHEN employment_type='CONTRACT' THEN 0 ELSE 1 END, name ASC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var tutors []models.Tutor
	for rows.Next() {
		var t models.Tutor
		var sharedInt int
		if err := rows.Scan(&t.ID, &t.Name, &t.PhoneWa, &t.EmploymentType, &sharedInt, &t.MinMonthlySessions); err != nil {
			return nil, err
		}
		t.IsSharedKebumen = sharedInt == 1
		tutors = append(tutors, t)
	}
	rows.Close()

	for i := range tutors {
		subRows, err := s.DB.Query(`
			SELECT sub.id, sub.code
			FROM tutor_subjects ts
			JOIN subjects sub ON sub.id = ts.subject_id
			WHERE ts.tutor_id = ?
			ORDER BY sub.code ASC
		`, tutors[i].ID)
		if err != nil {
			return nil, err
		}
		for subRows.Next() {
			var sid int64
			var scode string
			if err := subRows.Scan(&sid, &scode); err == nil {
				tutors[i].SubjectIDs = append(tutors[i].SubjectIDs, sid)
				tutors[i].SubjectCodes = append(tutors[i].SubjectCodes, scode)
			}
		}
		subRows.Close()
	}
	return tutors, nil
}

func (s *Store) SaveTutor(t models.Tutor) (int64, error) {
	t.Name = strings.TrimSpace(t.Name)
	if t.Name == "" {
		return 0, fmt.Errorf("nama tentor wajib diisi")
	}
	if t.EmploymentType != "CONTRACT" && t.EmploymentType != "FREELANCE" {
		return 0, fmt.Errorf("tipe tentor harus CONTRACT atau FREELANCE")
	}
	sharedInt := 0
	if t.IsSharedKebumen {
		sharedInt = 1
	}

	tx, err := s.DB.Begin()
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()

	if t.ID == 0 {
		res, err := tx.Exec(`
			INSERT INTO tutors (name, phone_wa, employment_type, is_shared_kebumen, min_monthly_sessions)
			VALUES (?, ?, ?, ?, ?)
		`, t.Name, t.PhoneWa, t.EmploymentType, sharedInt, t.MinMonthlySessions)
		if err != nil {
			return 0, err
		}
		t.ID, _ = res.LastInsertId()
	} else {
		_, err := tx.Exec(`
			UPDATE tutors SET name = ?, phone_wa = ?, employment_type = ?, is_shared_kebumen = ?, min_monthly_sessions = ?
			WHERE id = ?
		`, t.Name, t.PhoneWa, t.EmploymentType, sharedInt, t.MinMonthlySessions, t.ID)
		if err != nil {
			return 0, err
		}
		if _, err := tx.Exec(`DELETE FROM tutor_subjects WHERE tutor_id = ?`, t.ID); err != nil {
			return 0, err
		}
	}

	for _, sid := range t.SubjectIDs {
		if _, err := tx.Exec(`INSERT OR IGNORE INTO tutor_subjects (tutor_id, subject_id) VALUES (?, ?)`, t.ID, sid); err != nil {
			return 0, err
		}
	}

	if err := tx.Commit(); err != nil {
		return 0, err
	}
	s.LogAudit("TUTOR", t.ID, "SAVE", fmt.Sprintf("Simpan tentor %s (%s)", t.Name, t.EmploymentType))
	return t.ID, nil
}

func (s *Store) DeleteTutor(id int64) error {
	_, err := s.DB.Exec(`DELETE FROM tutors WHERE id = ?`, id)
	return err
}

// --- Kebumen Schedules ---

func (s *Store) GetKebumenSchedules(monthOrDate string) ([]models.KebumenSchedule, error) {
	query := `
		SELECT k.id, k.tutor_id, t.name, k.date, k.start_time, k.end_time, k.source, k.notes
		FROM kebumen_schedules k
		JOIN tutors t ON t.id = k.tutor_id
	`
	var args []any
	if len(monthOrDate) == 7 {
		query += ` WHERE substr(k.date, 1, 7) = ?`
		args = append(args, monthOrDate)
	} else if len(monthOrDate) == 10 {
		query += ` WHERE k.date = ?`
		args = append(args, monthOrDate)
	}
	query += ` ORDER BY k.date ASC, k.start_time ASC`

	rows, err := s.DB.Query(query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []models.KebumenSchedule
	for rows.Next() {
		var k models.KebumenSchedule
		if err := rows.Scan(&k.ID, &k.TutorID, &k.TutorName, &k.Date, &k.StartTime, &k.EndTime, &k.Source, &k.Notes); err != nil {
			return nil, err
		}
		out = append(out, k)
	}
	return out, nil
}

func (s *Store) SaveKebumenSchedule(k models.KebumenSchedule) (int64, error) {
	if k.TutorID <= 0 || k.Date == "" || k.StartTime == "" || k.EndTime == "" {
		return 0, fmt.Errorf("tentor, tanggal, jam mulai, dan jam selesai wajib diisi")
	}
	if _, err := time.Parse("2006-01-02", k.Date); err != nil {
		return 0, fmt.Errorf("format tanggal Kebumen harus YYYY-MM-DD")
	}
	sMin, e1 := scheduler.ParseMinutes(k.StartTime)
	eMin, e2 := scheduler.ParseMinutes(k.EndTime)
	if e1 != nil || e2 != nil || eMin <= sMin {
		return 0, fmt.Errorf("jam selesai Kebumen harus lebih besar dari jam mulai")
	}
	if k.Source == "" {
		k.Source = "MANUAL"
	}

	if k.ID == 0 {
		res, err := s.DB.Exec(`
			INSERT INTO kebumen_schedules (tutor_id, date, start_time, end_time, source, notes)
			VALUES (?, ?, ?, ?, ?, ?)
		`, k.TutorID, k.Date, k.StartTime, k.EndTime, k.Source, k.Notes)
		if err != nil {
			return 0, err
		}
		id, _ := res.LastInsertId()
		s.LogAudit("KEBUMEN", id, "CREATE", fmt.Sprintf("Jadwal Kebumen %s %s-%s", k.Date, k.StartTime, k.EndTime))
		return id, nil
	}
	_, err := s.DB.Exec(`
		UPDATE kebumen_schedules SET tutor_id = ?, date = ?, start_time = ?, end_time = ?, source = ?, notes = ?
		WHERE id = ?
	`, k.TutorID, k.Date, k.StartTime, k.EndTime, k.Source, k.Notes, k.ID)
	return k.ID, err
}

func (s *Store) DeleteKebumenSchedule(id int64) error {
	_, err := s.DB.Exec(`DELETE FROM kebumen_schedules WHERE id = ?`, id)
	return err
}

// --- Schedule Sessions ---

func (s *Store) GetSessionsByMonth(monthYear string) ([]models.ScheduleSession, error) {
	return s.querySessions(`WHERE substr(ss.date, 1, 7) = ?`, monthYear)
}

func (s *Store) GetSessionsByDate(date string) ([]models.ScheduleSession, error) {
	return s.querySessions(`WHERE ss.date = ?`, date)
}

func (s *Store) querySessions(whereClause string, arg any) ([]models.ScheduleSession, error) {
	q := `
		SELECT ss.id, ss.class_group_id, cg.name, ss.subject_id, sub.code, sub.name,
		       ss.tutor_id, t.name, t.employment_type, ss.room_id, r.name,
		       ss.date, ss.start_time, ss.end_time, ss.month_status, ss.execution_status, ss.notes
		FROM schedule_sessions ss
		JOIN class_groups cg ON cg.id = ss.class_group_id
		JOIN subjects sub ON sub.id = ss.subject_id
		JOIN tutors t ON t.id = ss.tutor_id
		JOIN rooms r ON r.id = ss.room_id
		` + whereClause + `
		ORDER BY ss.date ASC, ss.start_time ASC, cg.name ASC
	`
	rows, err := s.DB.Query(q, arg)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var sessions []models.ScheduleSession
	for rows.Next() {
		var x models.ScheduleSession
		if err := rows.Scan(
			&x.ID, &x.ClassGroupID, &x.ClassName, &x.SubjectID, &x.SubjectCode, &x.SubjectName,
			&x.TutorID, &x.TutorName, &x.TutorEmploymentType, &x.RoomID, &x.RoomName,
			&x.Date, &x.StartTime, &x.EndTime, &x.MonthStatus, &x.ExecutionStatus, &x.Notes,
		); err != nil {
			return nil, err
		}
		x.KebumenConflictLevel = "NONE"
		sessions = append(sessions, x)
	}
	rows.Close()

	settings, _ := s.GetSettings()
	kebumenAll, _ := s.GetKebumenSchedules("")
	leavesAll, _ := s.getTutorLeavesRaw("")
	for i := range sessions {
		if sessions[i].ExecutionStatus == "CANCELLED" || sessions[i].ExecutionStatus == "RESCHEDULED" {
			continue
		}
		lvl, det := scheduler.CheckKebumenConflict(
			kebumenAll,
			sessions[i].TutorID,
			sessions[i].Date,
			sessions[i].StartTime,
			sessions[i].EndTime,
			settings.TravelBufferMinutes,
		)
		sessions[i].KebumenConflictLevel = lvl
		sessions[i].KebumenConflictDetail = det

		matchedLeaves := scheduler.FindMatchingTutorLeaves(
			leavesAll,
			sessions[i].TutorID,
			sessions[i].Date,
			sessions[i].ID,
			sessions[i].StartTime,
			sessions[i].EndTime,
		)
		if len(matchedLeaves) > 0 {
			lvID, lvSess, lvReason := scheduler.SummarizeTutorLeaves(matchedLeaves)
			sessions[i].TutorOnLeave = true
			sessions[i].TutorLeaveID = lvID
			sessions[i].TutorLeaveSession = lvSess
			sessions[i].TutorLeaveReason = lvReason
		}
	}
	return sessions, nil
}

func (s *Store) getTutorLeavesRaw(monthOrDate string) ([]models.TutorLeave, error) {
	base := `
		SELECT tl.id, tl.tutor_id, t.name, tl.date, tl.session_id,
		       tl.session_label, tl.start_time, tl.end_time, tl.reason, tl.created_at
		FROM tutor_leaves tl
		JOIN tutors t ON t.id = tl.tutor_id
	`
	var (
		rows *sql.Rows
		err  error
	)
	trimmed := strings.TrimSpace(monthOrDate)
	switch len(trimmed) {
	case 0:
		rows, err = s.DB.Query(base + ` ORDER BY tl.date ASC, tl.start_time ASC, tl.id ASC`)
	case 7:
		rows, err = s.DB.Query(base+` WHERE substr(tl.date, 1, 7) = ? ORDER BY tl.date ASC, tl.start_time ASC, tl.id ASC`, trimmed)
	default:
		rows, err = s.DB.Query(base+` WHERE tl.date = ? ORDER BY tl.date ASC, tl.start_time ASC, tl.id ASC`, trimmed)
	}
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []models.TutorLeave
	for rows.Next() {
		var lv models.TutorLeave
		var sessID sql.NullInt64
		if err := rows.Scan(
			&lv.ID, &lv.TutorID, &lv.TutorName, &lv.Date, &sessID,
			&lv.SessionLabel, &lv.StartTime, &lv.EndTime, &lv.Reason, &lv.CreatedAt,
		); err != nil {
			return nil, err
		}
		if sessID.Valid {
			lv.SessionID = sessID.Int64
		}
		out = append(out, lv)
	}
	return out, nil
}

// GetTutorLeaves returns tutor leaves filtered by empty (all), YYYY-MM, or YYYY-MM-DD with active conflict counts.
func (s *Store) GetTutorLeaves(monthOrDate string) ([]models.TutorLeave, error) {
	leaves, err := s.getTutorLeavesRaw(monthOrDate)
	if err != nil {
		return nil, err
	}
	if len(leaves) == 0 {
		return leaves, nil
	}

	type liteSession struct {
		id        int64
		tutorID   int64
		date      string
		startTime string
		endTime   string
	}
	var (
		sRows *sql.Rows
		sErr  error
	)
	trimmed := strings.TrimSpace(monthOrDate)
	sBase := `SELECT id, tutor_id, date, start_time, end_time FROM schedule_sessions WHERE execution_status NOT IN ('CANCELLED', 'RESCHEDULED')`
	switch len(trimmed) {
	case 0:
		sRows, sErr = s.DB.Query(sBase)
	case 7:
		sRows, sErr = s.DB.Query(sBase+` AND substr(date, 1, 7) = ?`, trimmed)
	default:
		sRows, sErr = s.DB.Query(sBase+` AND date = ?`, trimmed)
	}
	if sErr != nil {
		return leaves, nil
	}
	defer sRows.Close()

	var sessions []liteSession
	for sRows.Next() {
		var ls liteSession
		if err := sRows.Scan(&ls.id, &ls.tutorID, &ls.date, &ls.startTime, &ls.endTime); err == nil {
			sessions = append(sessions, ls)
		}
	}

	for i := range leaves {
		count := 0
		for _, ls := range sessions {
			if scheduler.MatchesTutorLeave(leaves[i], ls.tutorID, ls.date, ls.id, ls.startTime, ls.endTime) {
				count++
			}
		}
		leaves[i].ConflictCount = count
	}
	return leaves, nil
}

// SaveTutorLeave inserts or updates a tutor leave record and logs an audit entry.
func (s *Store) SaveTutorLeave(leave models.TutorLeave) (int64, error) {
	if leave.TutorID <= 0 {
		return 0, fmt.Errorf("tentor wajib dipilih")
	}
	leave.Date = strings.TrimSpace(leave.Date)
	if _, err := time.Parse("2006-01-02", leave.Date); err != nil {
		return 0, fmt.Errorf("tanggal izin tidak valid (gunakan format YYYY-MM-DD)")
	}
	leave.Reason = strings.TrimSpace(leave.Reason)
	if leave.Reason == "" {
		return 0, fmt.Errorf("catatan atau alasan izin wajib diisi")
	}

	leave.StartTime = strings.TrimSpace(leave.StartTime)
	leave.EndTime = strings.TrimSpace(leave.EndTime)
	if leave.StartTime != "" || leave.EndTime != "" {
		sMin, err1 := scheduler.ParseMinutes(leave.StartTime)
		eMin, err2 := scheduler.ParseMinutes(leave.EndTime)
		if err1 != nil || err2 != nil {
			return 0, fmt.Errorf("format jam mulai dan jam selesai izin harus HH:MM")
		}
		if eMin <= sMin {
			return 0, fmt.Errorf("jam selesai izin harus lebih besar dari jam mulai")
		}
	}

	leave.SessionLabel = strings.TrimSpace(leave.SessionLabel)
	if leave.SessionLabel == "" {
		if leave.SessionID == 0 && leave.StartTime == "" && leave.EndTime == "" {
			leave.SessionLabel = "Semua Sesi (Seharian)"
		} else if leave.StartTime != "" && leave.EndTime != "" {
			leave.SessionLabel = fmt.Sprintf("Sesi %s-%s", leave.StartTime, leave.EndTime)
		} else {
			leave.SessionLabel = "Sesi Tertentu"
		}
	}

	var sessIDArg any
	if leave.SessionID > 0 {
		sessIDArg = leave.SessionID
	} else {
		sessIDArg = nil
	}

	if leave.ID == 0 {
		createdAt := time.Now().Format("2006-01-02 15:04:05")
		res, err := s.DB.Exec(`
			INSERT INTO tutor_leaves (tutor_id, date, session_id, session_label, start_time, end_time, reason, created_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?)
		`, leave.TutorID, leave.Date, sessIDArg, leave.SessionLabel, leave.StartTime, leave.EndTime, leave.Reason, createdAt)
		if err != nil {
			return 0, err
		}
		id, _ := res.LastInsertId()
		s.LogAudit("TUTOR_LEAVE", id, "CREATE", fmt.Sprintf("Catat izin tentor #%d tanggal %s (%s): %s", leave.TutorID, leave.Date, leave.SessionLabel, leave.Reason))
		return id, nil
	}

	_, err := s.DB.Exec(`
		UPDATE tutor_leaves
		SET tutor_id = ?, date = ?, session_id = ?, session_label = ?, start_time = ?, end_time = ?, reason = ?
		WHERE id = ?
	`, leave.TutorID, leave.Date, sessIDArg, leave.SessionLabel, leave.StartTime, leave.EndTime, leave.Reason, leave.ID)
	if err == nil {
		s.LogAudit("TUTOR_LEAVE", leave.ID, "UPDATE", fmt.Sprintf("Ubah izin tentor #%d tanggal %s (%s): %s", leave.TutorID, leave.Date, leave.SessionLabel, leave.Reason))
	}
	return leave.ID, err
}

// DeleteTutorLeave deletes a tutor leave record by ID.
func (s *Store) DeleteTutorLeave(id int64) error {
	_, err := s.DB.Exec(`DELETE FROM tutor_leaves WHERE id = ?`, id)
	if err == nil {
		s.LogAudit("TUTOR_LEAVE", id, "DELETE", "Hapus catatan izin tentor")
	}
	return err
}

// PreviewTutorLeaveConflicts returns active sessions on the specified date that conflict with a proposed leave.
func (s *Store) PreviewTutorLeaveConflicts(tutorID int64, date string, sessionID int64, startTime, endTime string) ([]models.ScheduleSession, error) {
	trimmedDate := strings.TrimSpace(date)
	if tutorID <= 0 || len(trimmedDate) < 10 {
		return []models.ScheduleSession{}, nil
	}
	sessions, err := s.GetSessionsByDate(trimmedDate)
	if err != nil {
		return nil, err
	}
	probe := models.TutorLeave{
		TutorID:   tutorID,
		Date:      trimmedDate,
		SessionID: sessionID,
		StartTime: strings.TrimSpace(startTime),
		EndTime:   strings.TrimSpace(endTime),
	}
	var conflicts []models.ScheduleSession
	for _, sess := range sessions {
		if sess.ExecutionStatus == "CANCELLED" || sess.ExecutionStatus == "RESCHEDULED" {
			continue
		}
		if scheduler.MatchesTutorLeave(probe, sess.TutorID, sess.Date, sess.ID, sess.StartTime, sess.EndTime) {
			conflicts = append(conflicts, sess)
		}
	}
	return conflicts, nil
}

// ValidateAndSaveSession checks internal conflicts, Kebumen conflicts, and Contract priority before saving.
func (s *Store) ValidateAndSaveSession(sess models.ScheduleSession, confirmWarnings bool) (models.SessionValidationResult, error) {
	if len(sess.Date) < 7 {
		return models.SessionValidationResult{Allowed: false, HardErrors: []string{"Tanggal tidak valid."}}, nil
	}
	monthYear := sess.Date[:7]
	existing, err := s.GetSessionsByMonth(monthYear)
	if err != nil {
		return models.SessionValidationResult{}, err
	}
	kebumen, err := s.GetKebumenSchedules(monthYear)
	if err != nil {
		return models.SessionValidationResult{}, err
	}
	tutors, err := s.GetTutors()
	if err != nil {
		return models.SessionValidationResult{}, err
	}
	settings, err := s.GetSettings()
	if err != nil {
		return models.SessionValidationResult{}, err
	}

	counts := map[int64]int{}
	for _, ex := range existing {
		if ex.ExecutionStatus != "CANCELLED" && ex.ExecutionStatus != "RESCHEDULED" {
			counts[ex.TutorID]++
		}
	}

	val := scheduler.ValidateSession(sess, existing, kebumen, tutors, settings, counts)
	if val.Allowed && sess.ExecutionStatus != "CANCELLED" && sess.ExecutionStatus != "RESCHEDULED" {
		leavesOnDate, _ := s.getTutorLeavesRaw(sess.Date)
		matched := scheduler.FindMatchingTutorLeaves(leavesOnDate, sess.TutorID, sess.Date, sess.ID, sess.StartTime, sess.EndTime)
		if len(matched) > 0 {
			_, lvSess, lvReason := scheduler.SummarizeTutorLeaves(matched)
			tutorName := fmt.Sprintf("Tentor #%d", sess.TutorID)
			for _, t := range tutors {
				if t.ID == sess.TutorID {
					tutorName = t.Name
					break
				}
			}
			val.Warnings = append(val.Warnings, fmt.Sprintf("Tentor %s terdaftar IZIN pada %s (%s): %s. Pertimbangkan mengganti tentor.", tutorName, sess.Date, lvSess, lvReason))
			val.RequiresConfirm = true
		}
	}
	if !val.Allowed {
		return val, nil
	}
	if val.RequiresConfirm && !confirmWarnings {
		return val, nil
	}

	if sess.MonthStatus == "" {
		sess.MonthStatus = "DRAFT"
	}
	if sess.ExecutionStatus == "" {
		sess.ExecutionStatus = "PLANNED"
	}

	if sess.ID == 0 {
		res, err := s.DB.Exec(`
			INSERT INTO schedule_sessions (class_group_id, subject_id, tutor_id, room_id, date, start_time, end_time, month_status, execution_status, notes)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
		`, sess.ClassGroupID, sess.SubjectID, sess.TutorID, sess.RoomID, sess.Date, sess.StartTime, sess.EndTime, sess.MonthStatus, sess.ExecutionStatus, sess.Notes)
		if err != nil {
			return val, err
		}
		id, _ := res.LastInsertId()
		val.SavedSessionID = id
		s.LogAudit("SESSION", id, "CREATE", fmt.Sprintf("Sesi baru tanggal %s %s-%s", sess.Date, sess.StartTime, sess.EndTime))
		return val, nil
	}

	_, err = s.DB.Exec(`
		UPDATE schedule_sessions
		SET class_group_id = ?, subject_id = ?, tutor_id = ?, room_id = ?, date = ?, start_time = ?, end_time = ?,
		    month_status = ?, execution_status = ?, notes = ?
		WHERE id = ?
	`, sess.ClassGroupID, sess.SubjectID, sess.TutorID, sess.RoomID, sess.Date, sess.StartTime, sess.EndTime,
		sess.MonthStatus, sess.ExecutionStatus, sess.Notes, sess.ID)
	val.SavedSessionID = sess.ID
	if err == nil {
		s.LogAudit("SESSION", sess.ID, "UPDATE", fmt.Sprintf("Ubah sesi %s %s-%s (%s)", sess.Date, sess.StartTime, sess.EndTime, sess.ExecutionStatus))
	}
	return val, err
}

func (s *Store) DeleteSession(id int64) error {
	_, err := s.DB.Exec(`DELETE FROM schedule_sessions WHERE id = ?`, id)
	if err == nil {
		s.LogAudit("SESSION", id, "DELETE", "Hapus sesi jadwal")
	}
	return err
}

func (s *Store) PublishMonth(monthYear string) error {
	sessions, err := s.GetSessionsByMonth(monthYear)
	if err != nil {
		return err
	}
	for _, sess := range sessions {
		if sess.KebumenConflictLevel == "HARD_BLOCK" {
			return fmt.Errorf("tidak dapat publish bulan %s: masih ada bentrok Kebumen pada %s (%s)", monthYear, sess.Date, sess.TutorName)
		}
	}
	_, err = s.DB.Exec(`UPDATE schedule_sessions SET month_status = 'PUBLISHED' WHERE substr(date, 1, 7) = ?`, monthYear)
	if err == nil {
		s.LogAudit("MONTH", 0, "PUBLISH", fmt.Sprintf("Publikasikan jadwal bulan %s", monthYear))
	}
	return err
}

// CopyWeekSessions copies sessions from sourceWeekStart (7 days) to targetWeekStart, skipping sessions with hard conflicts.
func (s *Store) CopyWeekSessions(sourceWeekStart, targetWeekStart string) (models.ImportResult, error) {
	srcStart, err := time.Parse("2006-01-02", sourceWeekStart)
	if err != nil {
		return models.ImportResult{}, fmt.Errorf("tanggal minggu asal tidak valid")
	}
	dstStart, err := time.Parse("2006-01-02", targetWeekStart)
	if err != nil {
		return models.ImportResult{}, fmt.Errorf("tanggal minggu tujuan tidak valid")
	}
	srcEnd := srcStart.AddDate(0, 0, 6).Format("2006-01-02")
	dayOffset := int(dstStart.Sub(srcStart).Hours() / 24)

	srcSessions, err := s.querySessions(`WHERE ss.date >= ? AND ss.date <= ?`, sourceWeekStart)
	// querySessions accepts 1 arg, so let's query directly for range
	_ = srcSessions
	rows, err := s.DB.Query(`
		SELECT class_group_id, subject_id, tutor_id, room_id, date, start_time, end_time, notes
		FROM schedule_sessions
		WHERE date >= ? AND date <= ? AND execution_status NOT IN ('CANCELLED', 'RESCHEDULED')
	`, sourceWeekStart, srcEnd)
	if err != nil {
		return models.ImportResult{}, err
	}
	defer rows.Close()

	var toCopy []models.ScheduleSession
	for rows.Next() {
		var item models.ScheduleSession
		if err := rows.Scan(&item.ClassGroupID, &item.SubjectID, &item.TutorID, &item.RoomID, &item.Date, &item.StartTime, &item.EndTime, &item.Notes); err == nil {
			d, err := time.Parse("2006-01-02", item.Date)
			if err == nil {
				item.Date = d.AddDate(0, 0, dayOffset).Format("2006-01-02")
				item.MonthStatus = "DRAFT"
				item.ExecutionStatus = "PLANNED"
				toCopy = append(toCopy, item)
			}
		}
	}
	rows.Close()

	res := models.ImportResult{}
	for _, item := range toCopy {
		val, err := s.ValidateAndSaveSession(item, true)
		if err != nil {
			res.SkippedCount++
			res.Warnings = append(res.Warnings, err.Error())
			continue
		}
		if !val.Allowed {
			res.SkippedCount++
			res.Warnings = append(res.Warnings, fmt.Sprintf("%s %s-%s dilewati: %s", item.Date, item.StartTime, item.EndTime, strings.Join(val.HardErrors, "; ")))
			continue
		}
		res.ImportedCount++
	}
	s.LogAudit("MONTH", 0, "COPY_WEEK", fmt.Sprintf("Salin minggu %s ke %s (%d berhasil, %d dilewati)", sourceWeekStart, targetWeekStart, res.ImportedCount, res.SkippedCount))
	return res, nil
}

// --- Week Exemptions ---

func (s *Store) GetWeekExemptions(monthYear string) ([]models.WeekExemption, error) {
	rows, err := s.DB.Query(`SELECT id, month_year, week_start, reason FROM week_exemptions WHERE month_year = ? ORDER BY week_start ASC`, monthYear)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []models.WeekExemption
	for rows.Next() {
		var x models.WeekExemption
		if err := rows.Scan(&x.ID, &x.MonthYear, &x.WeekStart, &x.Reason); err != nil {
			return nil, err
		}
		out = append(out, x)
	}
	return out, nil
}

func (s *Store) ToggleWeekExemption(monthYear, weekStart, reason string) error {
	var existingID int64
	err := s.DB.QueryRow(`SELECT id FROM week_exemptions WHERE month_year = ? AND week_start = ?`, monthYear, weekStart).Scan(&existingID)
	if err == nil && existingID > 0 {
		_, err = s.DB.Exec(`DELETE FROM week_exemptions WHERE id = ?`, existingID)
		return err
	}
	if strings.TrimSpace(reason) == "" {
		reason = "Libur / Event Khusus"
	}
	_, err = s.DB.Exec(`INSERT INTO week_exemptions (month_year, week_start, reason) VALUES (?, ?, ?)`, monthYear, weekStart, reason)
	return err
}

// --- Student Requests ---

func (s *Store) GetRequests() ([]models.StudentRequest, error) {
	rows, err := s.DB.Query(`
		SELECT r.id, r.class_group_id, cg.name, r.requester_name, r.request_type,
		       COALESCE(r.requested_subject_id, 0), COALESCE(sub.name, ''),
		       COALESCE(r.target_session_id, 0), r.preferred_date, r.preferred_start_time, r.preferred_end_time,
		       r.reason, r.status, r.decision_note, r.created_at
		FROM student_requests r
		JOIN class_groups cg ON cg.id = r.class_group_id
		LEFT JOIN subjects sub ON sub.id = r.requested_subject_id
		ORDER BY CASE WHEN r.status='PENDING' THEN 0 ELSE 1 END, r.id DESC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []models.StudentRequest
	for rows.Next() {
		var x models.StudentRequest
		if err := rows.Scan(
			&x.ID, &x.ClassGroupID, &x.ClassName, &x.RequesterName, &x.RequestType,
			&x.RequestedSubjectID, &x.RequestedSubjectName,
			&x.TargetSessionID, &x.PreferredDate, &x.PreferredStartTime, &x.PreferredEndTime,
			&x.Reason, &x.Status, &x.DecisionNote, &x.CreatedAt,
		); err != nil {
			return nil, err
		}
		out = append(out, x)
	}
	return out, nil
}

func (s *Store) CreateRequest(req models.StudentRequest) (int64, error) {
	if req.ClassGroupID <= 0 {
		return 0, fmt.Errorf("kelas wajib dipilih")
	}
	if req.RequestType != "SUBJECT_REQUEST" && req.RequestType != "RESCHEDULE" {
		req.RequestType = "SUBJECT_REQUEST"
	}
	now := time.Now().Format("2006-01-02 15:04")
	var subPtr, sessPtr any
	if req.RequestedSubjectID > 0 {
		subPtr = req.RequestedSubjectID
	}
	if req.TargetSessionID > 0 {
		sessPtr = req.TargetSessionID
	}
	res, err := s.DB.Exec(`
		INSERT INTO student_requests (class_group_id, requester_name, request_type, requested_subject_id, target_session_id,
		                              preferred_date, preferred_start_time, preferred_end_time, reason, status, decision_note, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', '', ?)
	`, req.ClassGroupID, req.RequesterName, req.RequestType, subPtr, sessPtr,
		req.PreferredDate, req.PreferredStartTime, req.PreferredEndTime, req.Reason, now)
	if err != nil {
		return 0, err
	}
	id, _ := res.LastInsertId()
	s.LogAudit("REQUEST", id, "CREATE", fmt.Sprintf("Request baru dari %s (%s)", req.RequesterName, req.RequestType))
	return id, nil
}

func (s *Store) UpdateRequestStatus(id int64, status, note string) error {
	_, err := s.DB.Exec(`UPDATE student_requests SET status = ?, decision_note = ? WHERE id = ?`, status, note, id)
	if err == nil {
		s.LogAudit("REQUEST", id, status, note)
	}
	return err
}

// --- Share Delivery Logs ---

func (s *Store) GetShareLogsForDate(date string) ([]models.ShareDeliveryLog, error) {
	rows, err := s.DB.Query(`
		SELECT id, target_date, recipient_type, recipient_id, recipient_name, phone_wa, message_body, is_update_notice, status, sent_at
		FROM share_delivery_logs WHERE target_date = ? ORDER BY id DESC
	`, date)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []models.ShareDeliveryLog
	for rows.Next() {
		var x models.ShareDeliveryLog
		var upd int
		if err := rows.Scan(&x.ID, &x.TargetDate, &x.RecipientType, &x.RecipientID, &x.RecipientName, &x.PhoneWa, &x.MessageBody, &upd, &x.Status, &x.SentAt); err != nil {
			return nil, err
		}
		x.IsUpdateNotice = upd == 1
		out = append(out, x)
	}
	return out, nil
}

func (s *Store) UpsertShareLog(logItem models.ShareDeliveryLog) error {
	now := time.Now().Format("2006-01-02 15:04:05")
	upd := 0
	if logItem.IsUpdateNotice {
		upd = 1
	}
	_, err := s.DB.Exec(`DELETE FROM share_delivery_logs WHERE target_date = ? AND recipient_type = ? AND recipient_id = ?`,
		logItem.TargetDate, logItem.RecipientType, logItem.RecipientID)
	if err != nil {
		return err
	}
	_, err = s.DB.Exec(`
		INSERT INTO share_delivery_logs (target_date, recipient_type, recipient_id, recipient_name, phone_wa, message_body, is_update_notice, status, sent_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
	`, logItem.TargetDate, logItem.RecipientType, logItem.RecipientID, logItem.RecipientName, logItem.PhoneWa, logItem.MessageBody, upd, logItem.Status, now)
	return err
}

// --- Central Events ---

func (s *Store) GetEvents() ([]models.CentralEvent, error) {
	rows, err := s.DB.Query(`
		SELECT id, title, event_type, start_date, end_date, blocks_regular, notes, status
		FROM central_events ORDER BY start_date ASC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var events []models.CentralEvent
	for rows.Next() {
		var ev models.CentralEvent
		var blocksInt int
		if err := rows.Scan(&ev.ID, &ev.Title, &ev.EventType, &ev.StartDate, &ev.EndDate, &blocksInt, &ev.Notes, &ev.Status); err != nil {
			return nil, err
		}
		ev.BlocksRegular = blocksInt == 1
		events = append(events, ev)
	}
	rows.Close()

	for i := range events {
		cRows, err := s.DB.Query(`
			SELECT id, event_id, task_name, pic_name, due_date, status
			FROM event_checklist_items WHERE event_id = ? ORDER BY due_date ASC, id ASC
		`, events[i].ID)
		if err == nil {
			for cRows.Next() {
				var item models.EventChecklistItem
				if err := cRows.Scan(&item.ID, &item.EventID, &item.TaskName, &item.PicName, &item.DueDate, &item.Status); err == nil {
					events[i].Checklist = append(events[i].Checklist, item)
				}
			}
			cRows.Close()
		}
		if events[i].BlocksRegular {
			impacted, err := s.querySessions(`WHERE ss.date >= '`+events[i].StartDate+`' AND ss.date <= ? AND ss.execution_status = 'PLANNED'`, events[i].EndDate)
			if err == nil {
				events[i].ImpactedSessions = impacted
			}
		}
	}
	return events, nil
}

func (s *Store) CreateEventWithTemplate(ev models.CentralEvent) (int64, error) {
	if strings.TrimSpace(ev.Title) == "" || ev.StartDate == "" {
		return 0, fmt.Errorf("judul event dan tanggal mulai wajib diisi")
	}
	if ev.EndDate == "" {
		ev.EndDate = ev.StartDate
	}
	if ev.EventType == "" {
		ev.EventType = "OTHER"
	}
	if ev.Status == "" {
		ev.Status = "PLANNED"
	}
	blocks := 0
	if ev.BlocksRegular {
		blocks = 1
	}

	tx, err := s.DB.Begin()
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()

	res, err := tx.Exec(`
		INSERT INTO central_events (title, event_type, start_date, end_date, blocks_regular, notes, status)
		VALUES (?, ?, ?, ?, ?, ?, ?)
	`, ev.Title, ev.EventType, ev.StartDate, ev.EndDate, blocks, ev.Notes, ev.Status)
	if err != nil {
		return 0, err
	}
	eventID, _ := res.LastInsertId()

	type tplTask struct {
		name       string
		daysBefore int
	}
	var tasks []tplTask
	switch ev.EventType {
	case "TRY_OUT":
		tasks = []tplTask{
			{"Konfirmasi kuota peserta cabang ke pusat", 7},
			{"Siapkan dan atur pembagian ruang ujian", 4},
			{"Tugaskan pengawas / tentor pendamping", 3},
			{"Cek soal cetak atau akses aplikasi Try Out pusat", 2},
			{"Kirim pengumuman jadwal Try Out ke siswa (H-3 & H-1)", 1},
			{"Rekap kehadiran dan kirim laporan hasil ke pusat", 0},
		}
	case "SEMESTER_2":
		tasks = []tplTask{
			{"Terima pedoman kurikulum semester 2 dari pusat", 14},
			{"Buka pendataan siswa baru dan lanjutan", 10},
			{"Buat rombel kelas dan kuota mapel bulanan di Master Data", 7},
			{"Petakan kebutuhan tentor kontrak dan freelance", 5},
			{"Susun jadwal perdana dan pastikan bebas bentrok Kebumen", 3},
			{"Publikasikan jadwal kelas baru ke siswa dan orang tua", 1},
		}
	default:
		tasks = []tplTask{
			{"Koordinasi teknis pelaksanaan dengan pusat", 5},
			{"Siapkan kebutuhan ruang, tentor, dan materi", 2},
			{"Informasikan agenda event ke siswa dan tentor", 1},
		}
	}

	startDt, pErr := time.Parse("2006-01-02", ev.StartDate)
	for _, t := range tasks {
		due := ev.StartDate
		if pErr == nil {
			due = startDt.AddDate(0, 0, -t.daysBefore).Format("2006-01-02")
		}
		if _, err := tx.Exec(`
			INSERT INTO event_checklist_items (event_id, task_name, pic_name, due_date, status)
			VALUES (?, ?, 'Admin Cabang', ?, 'TODO')
		`, eventID, t.name, due); err != nil {
			return 0, err
		}
	}

	if err := tx.Commit(); err != nil {
		return 0, err
	}
	s.LogAudit("EVENT", eventID, "CREATE", fmt.Sprintf("Event pusat '%s' (%s)", ev.Title, ev.StartDate))
	return eventID, nil
}

func (s *Store) ToggleChecklistItem(itemID int64, status string) error {
	if status != "TODO" && status != "IN_PROGRESS" && status != "DONE" {
		status = "DONE"
	}
	_, err := s.DB.Exec(`UPDATE event_checklist_items SET status = ? WHERE id = ?`, status, itemID)
	return err
}

func (s *Store) DeleteEvent(id int64) error {
	_, err := s.DB.Exec(`DELETE FROM central_events WHERE id = ?`, id)
	return err
}

// --- Backup & Restore ---

func (s *Store) BackupDatabase(destPath string) error {
	if s.DBPath == ":memory:" {
		return fmt.Errorf("backup file tidak tersedia untuk database in-memory")
	}
	_, _ = s.DB.Exec(`PRAGMA wal_checkpoint(TRUNCATE);`)
	src, err := os.Open(s.DBPath)
	if err != nil {
		return err
	}
	defer src.Close()
	dst, err := os.Create(destPath)
	if err != nil {
		return err
	}
	defer dst.Close()
	if _, err := io.Copy(dst, src); err != nil {
		return err
	}
	s.LogAudit("SYSTEM", 0, "BACKUP", fmt.Sprintf("Backup database ke %s", destPath))
	return nil
}

func (s *Store) RestoreDatabase(srcPath string) error {
	if s.DBPath == ":memory:" {
		return fmt.Errorf("restore file tidak tersedia untuk database in-memory")
	}
	if _, err := os.Stat(srcPath); err != nil {
		return err
	}
	_ = s.DB.Close()

	in, err := os.Open(srcPath)
	if err != nil {
		return err
	}
	defer in.Close()
	out, err := os.Create(s.DBPath)
	if err != nil {
		return err
	}
	_, copyErr := io.Copy(out, in)
	_ = out.Close()
	if copyErr != nil {
		return copyErr
	}

	reopened, err := Open(s.DBPath)
	if err != nil {
		return err
	}
	s.DB = reopened.DB
	s.LogAudit("SYSTEM", 0, "RESTORE", fmt.Sprintf("Restore database dari %s", srcPath))
	return nil
}
