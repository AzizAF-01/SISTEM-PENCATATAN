package main

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/wailsapp/wails/v2/pkg/runtime"

	"sistem-pencatatan/internal/db"
	"sistem-pencatatan/internal/excel"
	"sistem-pencatatan/internal/models"
	"sistem-pencatatan/internal/scheduler"
	"sistem-pencatatan/internal/updater"
	"sistem-pencatatan/internal/whatsapp"
)

// App exposes backend operations to the Wails React desktop UI.
type App struct {
	ctx      context.Context
	store    *db.Store
	updateMu sync.Mutex
	updating bool
}

func NewApp(store *db.Store) *App {
	return &App{store: store}
}

func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
}

func (a *App) shutdown(ctx context.Context) {
	if a.store != nil {
		_ = a.store.Close()
	}
}

func (a *App) defaultToday() string {
	return "2026-12-17"
}

// --- Settings & System ---

func (a *App) GetSettings() (models.AppSettings, error) {
	return a.store.GetSettings()
}

func (a *App) SaveSettings(cfg models.AppSettings) error {
	return a.store.SaveSettings(cfg)
}

func (a *App) SeedDemoData() error {
	return a.store.SeedDemoData()
}

func (a *App) ResetAllData() error {
	return a.store.ResetAllData()
}

func (a *App) GetAuditLogs() ([]models.AuditLog, error) {
	return a.store.GetAuditLogs(100)
}

func (a *App) ChooseBackupDirectoryDialog() (string, error) {
	dir, err := runtime.OpenDirectoryDialog(a.ctx, runtime.OpenDialogOptions{
		Title: "Pilih Folder Auto-Backup (Bisa Folder OneDrive / Google Drive)",
	})
	if err != nil || dir == "" {
		return dir, err
	}
	cfg, err := a.store.GetSettings()
	if err == nil {
		cfg.BackupDir = dir
		_ = a.store.SaveSettings(cfg)
	}
	return dir, nil
}

func (a *App) BackupDatabaseDialog() (string, error) {
	defaultName := fmt.Sprintf("pencatatan-backup-%s.db", time.Now().Format("20060102-1504"))
	cfg, _ := a.store.GetSettings()
	destPath, err := runtime.SaveFileDialog(a.ctx, runtime.SaveDialogOptions{
		Title:            "Simpan Backup Database SQLite",
		DefaultDirectory: cfg.BackupDir,
		DefaultFilename:  defaultName,
		Filters:          []runtime.FileFilter{{DisplayName: "SQLite Database (*.db)", Pattern: "*.db"}},
	})
	if err != nil || destPath == "" {
		return "", err
	}
	if err := a.store.BackupDatabase(destPath); err != nil {
		return "", err
	}
	return destPath, nil
}

func (a *App) RestoreDatabaseDialog() (string, error) {
	srcPath, err := runtime.OpenFileDialog(a.ctx, runtime.OpenDialogOptions{
		Title:   "Pilih File Backup Database SQLite",
		Filters: []runtime.FileFilter{{DisplayName: "SQLite Database (*.db)", Pattern: "*.db"}},
	})
	if err != nil || srcPath == "" {
		return "", err
	}
	if err := a.store.RestoreDatabase(srcPath); err != nil {
		return "", err
	}
	return srcPath, nil
}

func (a *App) GetDBPath() string {
	return a.store.DBPath
}

// GetAppVersion returns the build-injected application version.
func (a *App) GetAppVersion() string {
	return AppVersion
}

// OpenExternalURL opens an HTTPS link in the user's default browser.
func (a *App) OpenExternalURL(url string) {
	trimmed := strings.TrimSpace(url)
	if a.ctx != nil && strings.HasPrefix(trimmed, "https://") {
		runtime.BrowserOpenURL(a.ctx, trimmed)
	}
}

// CheckForUpdates checks the public GitHub repository for a newer release.
func (a *App) CheckForUpdates() (models.AppUpdateInfo, error) {
	exePath, _ := os.Executable()
	ctx := a.ctx
	if ctx == nil {
		ctx = context.Background()
	}
	return updater.NewService(AppVersion).CheckForUpdates(ctx, exePath)
}

// ApplyAppUpdate backs up the SQLite database first, downloads and verifies the latest release,
// spawns the detached updater helper, and schedules a clean shutdown.
func (a *App) ApplyAppUpdate() (models.AppUpdateResult, error) {
	a.updateMu.Lock()
	if a.updating {
		a.updateMu.Unlock()
		return models.AppUpdateResult{}, fmt.Errorf("proses pembaruan sedang berjalan")
	}
	a.updating = true
	a.updateMu.Unlock()

	defer func() {
		a.updateMu.Lock()
		a.updating = false
		a.updateMu.Unlock()
	}()

	emit := func(p models.AppUpdateProgress) {
		if a.ctx != nil {
			runtime.EventsEmit(a.ctx, "update:progress", p)
		}
	}

	info, err := a.CheckForUpdates()
	if err != nil {
		return models.AppUpdateResult{}, err
	}
	if !info.UpdateAvailable {
		return models.AppUpdateResult{}, fmt.Errorf("aplikasi sudah menggunakan versi terbaru (%s)", AppVersion)
	}

	emit(models.AppUpdateProgress{
		Stage:   "backup",
		Message: "Membuat backup otomatis database SQLite sebelum update...",
		Percent: 10,
	})

	cfg, _ := a.store.GetSettings()
	backups, err := updater.CreatePreUpdateBackups(a.store.DBPath, cfg.BackupDir, AppVersion, a.store.BackupDatabase)
	if err != nil {
		return models.AppUpdateResult{}, err
	}

	a.store.LogAudit("SYSTEM", 0, "UPDATE", fmt.Sprintf("Auto-update %s -> %s (backup: %s)", AppVersion, info.LatestVersion, strings.Join(backups, ", ")))

	exePath, err := os.Executable()
	if err != nil {
		return models.AppUpdateResult{}, fmt.Errorf("gagal mendeteksi lokasi file aplikasi saat ini: %w", err)
	}

	ctx := a.ctx
	if ctx == nil {
		ctx = context.Background()
	}

	svc := updater.NewService(AppVersion)
	if err := svc.PrepareAndLaunchUpdate(ctx, info, exePath, os.Getpid(), emit); err != nil {
		return models.AppUpdateResult{}, err
	}

	time.AfterFunc(900*time.Millisecond, func() {
		if a.store != nil {
			_ = a.store.Close()
		}
		if a.ctx != nil {
			runtime.Quit(a.ctx)
		}
	})

	willRestart := info.InstallMode == "portable"
	msg := fmt.Sprintf("Backup berhasil disimpan dan update ke %s sedang dipasang. Aplikasi akan menutup sebentar dan membuka ulang otomatis.", info.LatestVersion)
	if !willRestart {
		msg = fmt.Sprintf("Backup berhasil disimpan. Aplikasi akan menutup sebentar lalu menjalankan installer %s.", info.LatestVersion)
	}

	return models.AppUpdateResult{
		Success:       true,
		TargetVersion: info.LatestVersion,
		InstallMode:   info.InstallMode,
		BackupPaths:   backups,
		Message:       msg,
		WillRestart:   willRestart,
	}, nil
}

// --- Master Data ---

func (a *App) GetSubjects() ([]models.Subject, error) {
	return a.store.GetSubjects()
}

func (a *App) SaveSubject(sub models.Subject) (int64, error) {
	return a.store.SaveSubject(sub)
}

func (a *App) DeleteSubject(id int64) error {
	return a.store.DeleteSubject(id)
}

func (a *App) GetRooms() ([]models.Room, error) {
	return a.store.GetRooms()
}

func (a *App) SaveRoom(r models.Room) (int64, error) {
	return a.store.SaveRoom(r)
}

func (a *App) DeleteRoom(id int64) error {
	return a.store.DeleteRoom(id)
}

func (a *App) GetClasses() ([]models.ClassGroup, error) {
	return a.store.GetClasses()
}

func (a *App) SaveClass(c models.ClassGroup) (int64, error) {
	return a.store.SaveClass(c)
}

func (a *App) DeleteClass(id int64) error {
	return a.store.DeleteClass(id)
}

func (a *App) GetMonthlyQuotas(monthYear string) ([]models.MonthlySubjectQuota, error) {
	return a.store.GetMonthlyQuotas(monthYear)
}

func (a *App) SaveMonthlyQuota(q models.MonthlySubjectQuota) error {
	return a.store.SaveMonthlyQuota(q)
}

func (a *App) DeleteMonthlyQuota(id int64) error {
	return a.store.DeleteMonthlyQuota(id)
}

func (a *App) GetTutors() ([]models.Tutor, error) {
	return a.store.GetTutors()
}

func (a *App) SaveTutor(t models.Tutor) (int64, error) {
	return a.store.SaveTutor(t)
}

func (a *App) DeleteTutor(id int64) error {
	return a.store.DeleteTutor(id)
}

// --- Monthly & Daily Scheduling ---

func (a *App) GetMonthlySummary(monthYear string) (models.MonthlySummary, error) {
	if monthYear == "" {
		monthYear = a.defaultToday()[:7]
	}
	classes, err := a.store.GetClasses()
	if err != nil {
		return models.MonthlySummary{}, err
	}
	tutors, err := a.store.GetTutors()
	if err != nil {
		return models.MonthlySummary{}, err
	}
	quotas, err := a.store.GetMonthlyQuotas(monthYear)
	if err != nil {
		return models.MonthlySummary{}, err
	}
	sessions, err := a.store.GetSessionsByMonth(monthYear)
	if err != nil {
		return models.MonthlySummary{}, err
	}
	exemptions, err := a.store.GetWeekExemptions(monthYear)
	if err != nil {
		return models.MonthlySummary{}, err
	}

	weekly := scheduler.ComputeWeeklyCompliance(monthYear, classes, sessions, exemptions)
	quotaProg := scheduler.ComputeSubjectQuotaProgress(classes, quotas, sessions)
	workloads, cAvg, fAvg, pAlert := scheduler.ComputeTutorWorkloads(tutors, sessions)

	pubStatus := "DRAFT"
	draftCount := 0
	pubCount := 0
	conflicts := 0
	tutorLeaves := 0
	for _, s := range sessions {
		if s.MonthStatus == "PUBLISHED" {
			pubCount++
		} else {
			draftCount++
		}
		if s.KebumenConflictLevel != "NONE" && s.ExecutionStatus != "CANCELLED" && s.ExecutionStatus != "RESCHEDULED" {
			conflicts++
		}
		if s.TutorOnLeave && s.ExecutionStatus != "CANCELLED" && s.ExecutionStatus != "RESCHEDULED" {
			tutorLeaves++
		}
	}
	if len(sessions) > 0 && draftCount == 0 {
		pubStatus = "PUBLISHED"
	} else if pubCount > 0 && draftCount > 0 {
		pubStatus = "MIXED"
	}

	return models.MonthlySummary{
		MonthYear:             monthYear,
		PublishStatus:         pubStatus,
		Sessions:              sessions,
		WeeklyCompliance:      weekly,
		SubjectQuotas:         quotaProg,
		TutorWorkloads:        workloads,
		Exemptions:            exemptions,
		ContractAvgSessions:   cAvg,
		FreelanceAvgSessions:  fAvg,
		ContractPriorityAlert: pAlert,
		TotalConflicts:        conflicts,
		TotalTutorLeaves:      tutorLeaves,
	}, nil
}

func (a *App) SaveSession(sess models.ScheduleSession, confirmWarnings bool) (models.SessionValidationResult, error) {
	return a.store.ValidateAndSaveSession(sess, confirmWarnings)
}

func (a *App) DeleteSession(id int64) error {
	return a.store.DeleteSession(id)
}

func (a *App) PublishMonth(monthYear string) error {
	return a.store.PublishMonth(monthYear)
}

func (a *App) CopyWeekSessions(sourceWeekStart, targetWeekStart string) (models.ImportResult, error) {
	return a.store.CopyWeekSessions(sourceWeekStart, targetWeekStart)
}

func (a *App) ToggleWeekExemption(monthYear, weekStart, reason string) error {
	return a.store.ToggleWeekExemption(monthYear, weekStart, reason)
}

func (a *App) GetDailySessions(date string) ([]models.ScheduleSession, error) {
	if date == "" {
		date = a.defaultToday()
	}
	return a.store.GetSessionsByDate(date)
}

func (a *App) RankTutorsForSlot(subjectID int64, date, startTime, endTime string, excludeSessionID int64) ([]models.TutorCandidate, error) {
	if len(date) < 7 {
		return nil, fmt.Errorf("tanggal tidak valid")
	}
	monthYear := date[:7]
	tutors, err := a.store.GetTutors()
	if err != nil {
		return nil, err
	}
	existing, err := a.store.GetSessionsByMonth(monthYear)
	if err != nil {
		return nil, err
	}
	kebumen, err := a.store.GetKebumenSchedules(monthYear)
	if err != nil {
		return nil, err
	}
	settings, err := a.store.GetSettings()
	if err != nil {
		return nil, err
	}
	counts := map[int64]int{}
	for _, s := range existing {
		if s.ExecutionStatus != "CANCELLED" && s.ExecutionStatus != "RESCHEDULED" {
			counts[s.TutorID]++
		}
	}
	candidates := scheduler.RankTutorCandidates(subjectID, date, startTime, endTime, excludeSessionID, tutors, existing, kebumen, settings.TravelBufferMinutes, counts)
	leaves, _ := a.store.GetTutorLeaves(date)
	if len(leaves) > 0 {
		for i := range candidates {
			matched := scheduler.FindMatchingTutorLeaves(leaves, candidates[i].TutorID, date, excludeSessionID, startTime, endTime)
			if len(matched) > 0 {
				_, _, reasonText := scheduler.SummarizeTutorLeaves(matched)
				candidates[i].OnLeave = true
				candidates[i].LeaveReason = reasonText
			}
		}
		sort.SliceStable(candidates, func(i, j int) bool {
			// Keep available non-leave tutors ahead of available on-leave tutors.
			if candidates[i].Available && candidates[j].Available && candidates[i].OnLeave != candidates[j].OnLeave {
				return !candidates[i].OnLeave
			}
			return false
		})
	}
	return candidates, nil
}

// --- Tutor Leaves (Tentor Izin) ---

func (a *App) GetTutorLeaves(monthOrDate string) ([]models.TutorLeave, error) {
	return a.store.GetTutorLeaves(monthOrDate)
}

func (a *App) SaveTutorLeave(leave models.TutorLeave) (int64, error) {
	return a.store.SaveTutorLeave(leave)
}

func (a *App) DeleteTutorLeave(id int64) error {
	return a.store.DeleteTutorLeave(id)
}

func (a *App) PreviewTutorLeaveConflicts(tutorID int64, date string, sessionID int64, startTime, endTime string) ([]models.ScheduleSession, error) {
	return a.store.PreviewTutorLeaveConflicts(tutorID, date, sessionID, startTime, endTime)
}

// --- Daily Share (WhatsApp Desktop & Clipboard) ---

func (a *App) GetDailyShareItems(date string, isUpdate bool) ([]models.DailyShareItem, error) {
	if date == "" {
		date = a.defaultToday()
	}
	sessions, err := a.store.GetSessionsByDate(date)
	if err != nil {
		return nil, err
	}
	tutors, err := a.store.GetTutors()
	if err != nil {
		return nil, err
	}
	classes, err := a.store.GetClasses()
	if err != nil {
		return nil, err
	}
	settings, err := a.store.GetSettings()
	if err != nil {
		return nil, err
	}
	logs, err := a.store.GetShareLogsForDate(date)
	if err != nil {
		return nil, err
	}

	logMap := map[string]models.ShareDeliveryLog{}
	for _, l := range logs {
		key := fmt.Sprintf("%s:%d", l.RecipientType, l.RecipientID)
		logMap[key] = l
	}

	tutorByID := map[int64]models.Tutor{}
	for _, t := range tutors {
		tutorByID[t.ID] = t
	}
	classByID := map[int64]models.ClassGroup{}
	for _, c := range classes {
		classByID[c.ID] = c
	}

	byTutor := map[int64][]models.ScheduleSession{}
	byClass := map[int64][]models.ScheduleSession{}
	for _, s := range sessions {
		if s.ExecutionStatus == "CANCELLED" || s.ExecutionStatus == "RESCHEDULED" {
			continue
		}
		byTutor[s.TutorID] = append(byTutor[s.TutorID], s)
		byClass[s.ClassGroupID] = append(byClass[s.ClassGroupID], s)
	}

	var items []models.DailyShareItem
	for tid, list := range byTutor {
		t := tutorByID[tid]
		msg := whatsapp.BuildTutorMessage(t, date, list, settings.WaTutorTemplate, isUpdate)
		status := "PENDING"
		sentAt := ""
		if l, ok := logMap[fmt.Sprintf("TUTOR:%d", tid)]; ok {
			status = l.Status
			sentAt = l.SentAt
		}
		items = append(items, models.DailyShareItem{
			RecipientType:  "TUTOR",
			RecipientID:    tid,
			RecipientName:  t.Name,
			PhoneWa:        t.PhoneWa,
			SessionCount:   len(list),
			MessageBody:    msg,
			WhatsAppURL:    whatsapp.BuildWhatsAppURL(t.PhoneWa, msg),
			IsUpdateNotice: isUpdate,
			Status:         status,
			SentAt:         sentAt,
		})
	}

	for cid, list := range byClass {
		c := classByID[cid]
		msg := whatsapp.BuildClassMessage(c, date, list, settings.WaClassTemplate, isUpdate)
		status := "PENDING"
		sentAt := ""
		if l, ok := logMap[fmt.Sprintf("CLASS:%d", cid)]; ok {
			status = l.Status
			sentAt = l.SentAt
		}
		items = append(items, models.DailyShareItem{
			RecipientType:  "CLASS",
			RecipientID:    cid,
			RecipientName:  c.Name,
			PhoneWa:        c.ClassRepWa,
			SessionCount:   len(list),
			MessageBody:    msg,
			WhatsAppURL:    whatsapp.BuildWhatsAppURL(c.ClassRepWa, msg),
			IsUpdateNotice: isUpdate,
			Status:         status,
			SentAt:         sentAt,
		})
	}

	return items, nil
}

func (a *App) MarkShareStatus(item models.DailyShareItem, date string, status string) error {
	if status == "" {
		status = "SENT"
	}
	return a.store.UpsertShareLog(models.ShareDeliveryLog{
		TargetDate:     date,
		RecipientType:  item.RecipientType,
		RecipientID:    item.RecipientID,
		RecipientName:  item.RecipientName,
		PhoneWa:        item.PhoneWa,
		MessageBody:    item.MessageBody,
		IsUpdateNotice: item.IsUpdateNotice,
		Status:         status,
	})
}

func (a *App) OpenWhatsAppURL(url string) {
	if a.ctx != nil && strings.TrimSpace(url) != "" {
		runtime.BrowserOpenURL(a.ctx, url)
	}
}

// --- Kebumen Schedules & Imports ---

func (a *App) GetKebumenSchedules(monthOrDate string) ([]models.KebumenSchedule, error) {
	return a.store.GetKebumenSchedules(monthOrDate)
}

func (a *App) SaveKebumenSchedule(k models.KebumenSchedule) (int64, error) {
	return a.store.SaveKebumenSchedule(k)
}

func (a *App) DeleteKebumenSchedule(id int64) error {
	return a.store.DeleteKebumenSchedule(id)
}

func (a *App) DownloadKebumenTemplateDialog() (string, error) {
	destPath, err := runtime.SaveFileDialog(a.ctx, runtime.SaveDialogOptions{
		Title:           "Simpan Template Excel Jadwal Kebumen",
		DefaultFilename: "template-jadwal-kebumen.xlsx",
		Filters:         []runtime.FileFilter{{DisplayName: "Excel Workbook (*.xlsx)", Pattern: "*.xlsx"}},
	})
	if err != nil || destPath == "" {
		return "", err
	}
	if err := excel.CreateKebumenTemplate(destPath); err != nil {
		return "", err
	}
	return destPath, nil
}

func (a *App) ImportKebumenFileDialog() (models.ImportResult, error) {
	srcPath, err := runtime.OpenFileDialog(a.ctx, runtime.OpenDialogOptions{
		Title: "Pilih File Jadwal Cabang Kebumen (.xlsx atau .csv)",
		Filters: []runtime.FileFilter{
			{DisplayName: "Excel / CSV (*.xlsx;*.csv)", Pattern: "*.xlsx;*.csv"},
		},
	})
	if err != nil || srcPath == "" {
		return models.ImportResult{}, err
	}
	rows, err := excel.ImportKebumenFile(srcPath)
	if err != nil {
		return models.ImportResult{}, err
	}
	return a.saveParsedKebumenRows(rows, "IMPORT")
}

func (a *App) QuickPasteKebumen(text string) (models.ImportResult, error) {
	rows := excel.ParseKebumenQuickPaste(text)
	if len(rows) == 0 {
		return models.ImportResult{}, fmt.Errorf("tidak ada baris valid ditemukan. Gunakan format: YYYY-MM-DD | Nama Tentor | HH:MM-HH:MM | Keterangan")
	}
	return a.saveParsedKebumenRows(rows, "PASTE")
}

func (a *App) saveParsedKebumenRows(rows []excel.ParsedKebumenRow, source string) (models.ImportResult, error) {
	tutors, err := a.store.GetTutors()
	if err != nil {
		return models.ImportResult{}, err
	}

	findTutor := func(name string) int64 {
		q := strings.ToLower(strings.TrimSpace(name))
		for _, t := range tutors {
			tLower := strings.ToLower(t.Name)
			if tLower == q || strings.Contains(tLower, q) || strings.Contains(q, strings.TrimSuffix(tLower, " (contoh)")) {
				return t.ID
			}
		}
		return 0
	}

	res := models.ImportResult{}
	for _, r := range rows {
		tid := findTutor(r.TutorName)
		if tid == 0 {
			res.SkippedCount++
			res.Warnings = append(res.Warnings, fmt.Sprintf("Tentor tidak ditemukan di Master Data: %s", r.TutorName))
			continue
		}
		_, err := a.store.SaveKebumenSchedule(models.KebumenSchedule{
			TutorID:   tid,
			Date:      r.Date,
			StartTime: r.StartTime,
			EndTime:   r.EndTime,
			Source:    source,
			Notes:     r.Notes,
		})
		if err != nil {
			res.SkippedCount++
			res.Warnings = append(res.Warnings, fmt.Sprintf("%s (%s): %v", r.TutorName, r.Date, err))
			continue
		}
		res.ImportedCount++
	}
	return res, nil
}

// --- Student Requests ---

func (a *App) GetRequests() ([]models.StudentRequest, error) {
	return a.store.GetRequests()
}

func (a *App) CreateRequest(req models.StudentRequest) (int64, error) {
	return a.store.CreateRequest(req)
}

func (a *App) RejectRequest(id int64, reason string) error {
	return a.store.UpdateRequestStatus(id, "REJECTED", reason)
}

func (a *App) GetAskRequestMessage(classGroupID int64) (models.DailyShareItem, error) {
	classes, err := a.store.GetClasses()
	if err != nil {
		return models.DailyShareItem{}, err
	}
	settings, err := a.store.GetSettings()
	if err != nil {
		return models.DailyShareItem{}, err
	}
	for _, c := range classes {
		if c.ID == classGroupID {
			msg := whatsapp.BuildAskRequestMessage(c, settings.WaAskRequestTemplate)
			return models.DailyShareItem{
				RecipientType: "CLASS",
				RecipientID:   c.ID,
				RecipientName: c.Name,
				PhoneWa:       c.ClassRepWa,
				MessageBody:   msg,
				WhatsAppURL:   whatsapp.BuildWhatsAppURL(c.ClassRepWa, msg),
			}, nil
		}
	}
	return models.DailyShareItem{}, fmt.Errorf("kelas tidak ditemukan")
}

func (a *App) ImportRequestsCSVDialog() (models.ImportResult, error) {
	srcPath, err := runtime.OpenFileDialog(a.ctx, runtime.OpenDialogOptions{
		Title:   "Impor Request Siswa dari CSV (Google Form)",
		Filters: []runtime.FileFilter{{DisplayName: "CSV (*.csv)", Pattern: "*.csv"}},
	})
	if err != nil || srcPath == "" {
		return models.ImportResult{}, err
	}
	rows, err := excel.ImportRequestsCSV(srcPath)
	if err != nil {
		return models.ImportResult{}, err
	}
	classes, _ := a.store.GetClasses()
	subjects, _ := a.store.GetSubjects()

	findClass := func(name string) int64 {
		q := strings.ToLower(strings.TrimSpace(name))
		for _, c := range classes {
			cl := strings.ToLower(c.Name)
			if cl == q || strings.Contains(cl, q) {
				return c.ID
			}
		}
		return 0
	}
	findSub := func(code string) int64 {
		q := strings.ToUpper(strings.TrimSpace(code))
		for _, sub := range subjects {
			if sub.Code == q || strings.EqualFold(sub.Name, q) {
				return sub.ID
			}
		}
		return 0
	}

	res := models.ImportResult{}
	for _, r := range rows {
		cid := findClass(r.ClassName)
		if cid == 0 {
			res.SkippedCount++
			res.Warnings = append(res.Warnings, fmt.Sprintf("Kelas tidak cocok: %s", r.ClassName))
			continue
		}
		_, err := a.store.CreateRequest(models.StudentRequest{
			ClassGroupID:       cid,
			RequesterName:      r.RequesterName,
			RequestType:        r.RequestType,
			RequestedSubjectID: findSub(r.SubjectCode),
			PreferredDate:      r.PreferredDate,
			PreferredStartTime: r.PreferredStart,
			PreferredEndTime:   r.PreferredEnd,
			Reason:             r.Reason,
		})
		if err != nil {
			res.SkippedCount++
			res.Warnings = append(res.Warnings, err.Error())
			continue
		}
		res.ImportedCount++
	}
	return res, nil
}

func (a *App) PreviewRequestImpact(reqID int64) (models.RequestImpactPreview, error) {
	reqs, err := a.store.GetRequests()
	if err != nil {
		return models.RequestImpactPreview{}, err
	}
	var req *models.StudentRequest
	for i := range reqs {
		if reqs[i].ID == reqID {
			req = &reqs[i]
			break
		}
	}
	if req == nil {
		return models.RequestImpactPreview{}, fmt.Errorf("request tidak ditemukan")
	}

	date := req.PreferredDate
	if date == "" {
		date = a.defaultToday()
	}
	start := req.PreferredStartTime
	if start == "" {
		start = "16:00"
	}
	end := req.PreferredEndTime
	if end == "" {
		end = "17:30"
	}
	monthYear := date[:7]

	subID := req.RequestedSubjectID
	var existingTarget *models.ScheduleSession
	monthSessions, _ := a.store.GetSessionsByMonth(monthYear)
	if req.TargetSessionID > 0 {
		for i := range monthSessions {
			if monthSessions[i].ID == req.TargetSessionID {
				existingTarget = &monthSessions[i]
				if subID == 0 {
					subID = existingTarget.SubjectID
				}
				break
			}
		}
	}

	cands, _ := a.RankTutorsForSlot(subID, date, start, end, req.TargetSessionID)

	preview := models.RequestImpactPreview{
		RequestID:       reqID,
		CanApply:        true,
		SuggestedTutors: cands,
		WeeklyImpact:    "Frekuensi minggu berjalan tetap terjaga.",
		QuotaImpact:     "Tidak mengubah kuota mapel jika sekadar pindah jam.",
		KebumenCheck:    "Belum ada tentor dipilih.",
	}

	if req.RequestType == "SUBJECT_REQUEST" && req.RequestedSubjectID > 0 {
		quotas, _ := a.store.GetMonthlyQuotas(monthYear)
		classes, _ := a.store.GetClasses()
		prog := scheduler.ComputeSubjectQuotaProgress(classes, quotas, monthSessions)
		for _, q := range prog {
			if q.ClassGroupID == req.ClassGroupID && q.SubjectID == req.RequestedSubjectID {
				preview.QuotaImpact = fmt.Sprintf("Kuota %s kelas %s saat ini: %d/%d sesi (menjadi %d/%d jika ditambah sesi baru).",
					q.SubjectCode, q.ClassName, q.ScheduledCount, q.TargetCount, q.ScheduledCount+1, q.TargetCount)
				if q.ScheduledCount >= q.TargetCount {
					preview.Warnings = append(preview.Warnings, fmt.Sprintf("Penambahan mapel %s akan melebihi kuota bulanan (%d/%d).", q.SubjectCode, q.ScheduledCount+1, q.TargetCount))
				}
			}
		}
		preview.WeeklyImpact = fmt.Sprintf("Menambah 1 sesi pada %s.", date)
	}

	hasAvailableTutor := false
	for _, c := range cands {
		if c.Available {
			hasAvailableTutor = true
			if c.KebumenLevel == "NONE" {
				preview.KebumenCheck = fmt.Sprintf("Tentor %s (%s) bebas bentrok Kebumen.", c.TutorName, c.EmploymentType)
			} else {
				preview.KebumenCheck = c.KebumenDetail
			}
			break
		}
	}
	if !hasAvailableTutor {
		preview.CanApply = false
		preview.HardBlocks = append(preview.HardBlocks, "Tidak ada tentor kompeten yang bebas bentrok lokal & Kebumen pada slot tersebut.")
		preview.KebumenCheck = "Semua tentor kompeten bentrok pada jam yang diminta."
	}

	return preview, nil
}

func (a *App) ApproveRequest(reqID int64, tutorID int64, roomID int64, date string, startTime string, endTime string, note string) (models.SessionValidationResult, error) {
	reqs, err := a.store.GetRequests()
	if err != nil {
		return models.SessionValidationResult{}, err
	}
	var req *models.StudentRequest
	for i := range reqs {
		if reqs[i].ID == reqID {
			req = &reqs[i]
			break
		}
	}
	if req == nil {
		return models.SessionValidationResult{}, fmt.Errorf("request tidak ditemukan")
	}

	if date == "" {
		date = req.PreferredDate
	}
	if startTime == "" {
		startTime = req.PreferredStartTime
	}
	if endTime == "" {
		endTime = req.PreferredEndTime
	}

	var sess models.ScheduleSession
	if req.RequestType == "RESCHEDULE" && req.TargetSessionID > 0 {
		all, _ := a.store.GetSessionsByMonth(date[:7])
		for _, ex := range all {
			if ex.ID == req.TargetSessionID {
				sess = ex
				break
			}
		}
		if sess.ID == 0 {
			// Also check across current month if date moved across month
			cur, _ := a.store.GetSessionsByMonth(a.defaultToday()[:7])
			for _, ex := range cur {
				if ex.ID == req.TargetSessionID {
					sess = ex
					break
				}
			}
		}
		sess.Date = date
		sess.StartTime = startTime
		sess.EndTime = endTime
		if tutorID > 0 {
			sess.TutorID = tutorID
		}
		if roomID > 0 {
			sess.RoomID = roomID
		}
		sess.Notes = strings.TrimSpace(sess.Notes + " [Reschedule disetujui]")
	} else {
		sess = models.ScheduleSession{
			ClassGroupID:    req.ClassGroupID,
			SubjectID:       req.RequestedSubjectID,
			TutorID:         tutorID,
			RoomID:          roomID,
			Date:            date,
			StartTime:       startTime,
			EndTime:         endTime,
			MonthStatus:     "DRAFT",
			ExecutionStatus: "PLANNED",
			Notes:           "Request siswa: " + req.RequesterName,
		}
	}

	val, err := a.store.ValidateAndSaveSession(sess, true)
	if err != nil {
		return val, err
	}
	if !val.Allowed {
		return val, nil
	}
	_ = a.store.UpdateRequestStatus(reqID, "APPROVED", note)
	return val, nil
}

// --- Central Events ---

func (a *App) GetEvents() ([]models.CentralEvent, error) {
	return a.store.GetEvents()
}

func (a *App) CreateEventWithTemplate(ev models.CentralEvent) (int64, error) {
	return a.store.CreateEventWithTemplate(ev)
}

func (a *App) ToggleChecklistItem(itemID int64, status string) error {
	return a.store.ToggleChecklistItem(itemID, status)
}

func (a *App) DeleteEvent(id int64) error {
	return a.store.DeleteEvent(id)
}

// --- Dashboard & Export ---

func (a *App) GetDashboardSummary(todayDate string) (models.DashboardSummary, error) {
	if todayDate == "" {
		todayDate = a.defaultToday()
	}
	monthYear := todayDate[:7]

	classes, err := a.store.GetClasses()
	if err != nil {
		return models.DashboardSummary{}, err
	}
	tutors, err := a.store.GetTutors()
	if err != nil {
		return models.DashboardSummary{}, err
	}
	hasData := len(classes) > 0 || len(tutors) > 0

	todaySessions, _ := a.store.GetSessionsByDate(todayDate)
	var todayConflicts []models.ScheduleSession
	for _, s := range todaySessions {
		if s.KebumenConflictLevel != "NONE" && s.ExecutionStatus != "CANCELLED" && s.ExecutionStatus != "RESCHEDULED" {
			todayConflicts = append(todayConflicts, s)
		}
	}

	monthly, err := a.GetMonthlySummary(monthYear)
	if err != nil {
		return models.DashboardSummary{}, err
	}

	var underWeekly []models.WeeklyComplianceItem
	for _, w := range monthly.WeeklyCompliance {
		if w.Status == "PERLU_RESCHEDULE" || (w.Status == "KURANG" && todayDate >= w.WeekStart && todayDate <= w.WeekEnd) {
			underWeekly = append(underWeekly, w)
		}
	}

	reqs, _ := a.store.GetRequests()
	var pendingReqs []models.StudentRequest
	for _, r := range reqs {
		if r.Status == "PENDING" {
			pendingReqs = append(pendingReqs, r)
		}
	}

	events, _ := a.store.GetEvents()
	shareItems, _ := a.GetDailyShareItems(todayDate, false)
	sharePending := 0
	for _, item := range shareItems {
		if item.Status == "PENDING" {
			sharePending++
		}
	}

	return models.DashboardSummary{
		HasData:               hasData,
		TodayDate:             todayDate,
		CurrentMonth:          monthYear,
		TodaySessions:         todaySessions,
		TodayConflicts:        todayConflicts,
		ClassesUnderWeekly:    underWeekly,
		SubjectQuotas:         monthly.SubjectQuotas,
		TutorWorkloads:        monthly.TutorWorkloads,
		ContractAvgSessions:   monthly.ContractAvgSessions,
		FreelanceAvgSessions:  monthly.FreelanceAvgSessions,
		ContractPriorityAlert: monthly.ContractPriorityAlert,
		PendingRequestsCount:  len(pendingReqs),
		PendingRequests:       pendingReqs,
		UpcomingEvents:        events,
		TodaySharePending:     sharePending,
		TodayShareTotal:       len(shareItems),
	}, nil
}

func (a *App) ExportMonthlyReportDialog(monthYear string) (string, error) {
	if monthYear == "" {
		monthYear = a.defaultToday()[:7]
	}
	summary, err := a.GetMonthlySummary(monthYear)
	if err != nil {
		return "", err
	}
	destPath, err := runtime.SaveFileDialog(a.ctx, runtime.SaveDialogOptions{
		Title:           "Ekspor Laporan Jadwal & Komposisi Bulanan (.xlsx)",
		DefaultFilename: fmt.Sprintf("laporan-jadwal-%s.xlsx", monthYear),
		Filters:         []runtime.FileFilter{{DisplayName: "Excel Workbook (*.xlsx)", Pattern: "*.xlsx"}},
	})
	if err != nil || destPath == "" {
		return "", err
	}
	if err := excel.ExportMonthlyReportXLSX(destPath, summary); err != nil {
		return "", err
	}
	return destPath, nil
}

// --- Standard Schedule Upload & Gombong vs Kebumen Branch Comparison ---

func (a *App) DownloadStandardScheduleTemplateDialog() (string, error) {
	destPath, err := runtime.SaveFileDialog(a.ctx, runtime.SaveDialogOptions{
		Title:           "Simpan Template Spreadsheet Jadwal Baku",
		DefaultFilename: "template-jadwal-baku.xlsx",
		Filters:         []runtime.FileFilter{{DisplayName: "Excel Workbook (*.xlsx)", Pattern: "*.xlsx"}},
	})
	if err != nil || destPath == "" {
		return "", err
	}
	if err := excel.CreateStandardScheduleTemplate(destPath); err != nil {
		return "", err
	}
	return destPath, nil
}

// ImportStandardScheduleDialog uploads a daily or monthly standardized spreadsheet for Gombong and/or Kebumen.
// scope: "DAILY" (filterValue = YYYY-MM-DD), "MONTHLY" (filterValue = YYYY-MM), or "" (all rows).
func (a *App) ImportStandardScheduleDialog(scope string, filterValue string) (models.ImportResult, error) {
	srcPath, err := runtime.OpenFileDialog(a.ctx, runtime.OpenDialogOptions{
		Title: "Upload Jadwal Baku Harian / Bulanan (.xlsx atau .csv)",
		Filters: []runtime.FileFilter{
			{DisplayName: "Excel / CSV (*.xlsx;*.csv)", Pattern: "*.xlsx;*.csv"},
		},
	})
	if err != nil || srcPath == "" {
		return models.ImportResult{}, err
	}
	rows, err := excel.ImportStandardScheduleFile(srcPath)
	if err != nil {
		return models.ImportResult{}, err
	}

	tutors, err := a.store.GetTutors()
	if err != nil {
		return models.ImportResult{}, err
	}
	classes, err := a.store.GetClasses()
	if err != nil {
		return models.ImportResult{}, err
	}
	subjects, err := a.store.GetSubjects()
	if err != nil {
		return models.ImportResult{}, err
	}
	rooms, err := a.store.GetRooms()
	if err != nil {
		return models.ImportResult{}, err
	}

	findTutor := func(ref string) int64 {
		if id, ok := excel.ParseTutorIDRef(ref); ok {
			for _, t := range tutors {
				if t.ID == id {
					return t.ID
				}
			}
		}
		q := strings.ToLower(strings.TrimSpace(ref))
		if q == "" {
			return 0
		}
		for _, t := range tutors {
			tLower := strings.ToLower(t.Name)
			tClean := strings.TrimSuffix(tLower, " (contoh)")
			if tLower == q || tClean == q || strings.Contains(tLower, q) || strings.Contains(q, tClean) {
				return t.ID
			}
		}
		return 0
	}

	findClass := func(name string) int64 {
		q := strings.ToLower(strings.TrimSpace(name))
		if q == "" {
			return 0
		}
		for _, c := range classes {
			cLower := strings.ToLower(c.Name)
			cClean := strings.TrimSuffix(cLower, " (contoh)")
			if cLower == q || cClean == q || strings.Contains(cLower, q) {
				return c.ID
			}
		}
		return 0
	}

	findSubject := func(code string) int64 {
		q := strings.ToUpper(strings.TrimSpace(code))
		if q == "" {
			return 0
		}
		for _, s := range subjects {
			if strings.EqualFold(s.Code, q) || strings.EqualFold(s.Name, q) {
				return s.ID
			}
		}
		return 0
	}

	findRoom := func(name string) int64 {
		q := strings.ToLower(strings.TrimSpace(name))
		if q == "" {
			if len(rooms) > 0 {
				return rooms[0].ID
			}
			return 0
		}
		for _, r := range rooms {
			if strings.ToLower(r.Name) == q || strings.Contains(strings.ToLower(r.Name), q) {
				return r.ID
			}
		}
		if len(rooms) > 0 {
			return rooms[0].ID
		}
		return 0
	}

	// Filter rows to requested scope (DAILY / MONTHLY) and process Kebumen first so cross-branch validation catches same-file conflicts.
	var kebumenRows []excel.ParsedStandardScheduleRow
	var gombongRows []excel.ParsedStandardScheduleRow
	res := models.ImportResult{}

	for _, r := range rows {
		if scope == "DAILY" && filterValue != "" && r.Date != filterValue {
			res.SkippedCount++
			continue
		}
		if scope == "MONTHLY" && filterValue != "" && !strings.HasPrefix(r.Date, filterValue) {
			res.SkippedCount++
			continue
		}
		if r.Branch == "KEBUMEN" {
			kebumenRows = append(kebumenRows, r)
		} else {
			gombongRows = append(gombongRows, r)
		}
	}

	existingKebumen, _ := a.store.GetKebumenSchedules("")
	kebumenDup := map[string]bool{}
	for _, k := range existingKebumen {
		kebumenDup[fmt.Sprintf("%d|%s|%s|%s", k.TutorID, k.Date, k.StartTime, k.EndTime)] = true
	}

	for _, r := range kebumenRows {
		tid := findTutor(r.TutorRef)
		if tid == 0 {
			res.SkippedCount++
			res.Warnings = append(res.Warnings, fmt.Sprintf("Kebumen %s: tentor tidak ditemukan (%s)", r.Date, r.TutorRef))
			continue
		}
		dupKey := fmt.Sprintf("%d|%s|%s|%s", tid, r.Date, r.StartTime, r.EndTime)
		if kebumenDup[dupKey] {
			res.SkippedCount++
			continue
		}
		notes := strings.TrimSpace(strings.Join([]string{r.ClassSubjectRaw, r.Notes}, " - "))
		notes = strings.Trim(notes, " -")
		if _, err := a.store.SaveKebumenSchedule(models.KebumenSchedule{
			TutorID:   tid,
			Date:      r.Date,
			StartTime: r.StartTime,
			EndTime:   r.EndTime,
			Source:    "IMPORT",
			Notes:     notes,
		}); err != nil {
			res.SkippedCount++
			res.Warnings = append(res.Warnings, fmt.Sprintf("Kebumen %s (%s): %v", r.Date, r.TutorRef, err))
			continue
		}
		kebumenDup[dupKey] = true
		res.ImportedCount++
	}

	for _, r := range gombongRows {
		tid := findTutor(r.TutorRef)
		cid := findClass(r.ClassName)
		sid := findSubject(r.SubjectCode)
		rid := findRoom(r.RoomName)
		if tid == 0 || cid == 0 || sid == 0 || rid == 0 {
			res.SkippedCount++
			res.Warnings = append(res.Warnings, fmt.Sprintf("Gombong %s %s-%s (%s / %s): master kelas, mapel, ruang, atau tentor tidak cocok", r.Date, r.StartTime, r.EndTime, r.ClassSubjectRaw, r.TutorRef))
			continue
		}
		val, err := a.store.ValidateAndSaveSession(models.ScheduleSession{
			ClassGroupID:    cid,
			SubjectID:       sid,
			TutorID:         tid,
			RoomID:          rid,
			Date:            r.Date,
			StartTime:       r.StartTime,
			EndTime:         r.EndTime,
			MonthStatus:     "DRAFT",
			ExecutionStatus: "PLANNED",
			Notes:           r.Notes,
		}, true)
		if err != nil {
			res.SkippedCount++
			res.Warnings = append(res.Warnings, fmt.Sprintf("Gombong %s (%s): %v", r.Date, r.ClassName, err))
			continue
		}
		if !val.Allowed {
			res.SkippedCount++
			res.Warnings = append(res.Warnings, fmt.Sprintf("Gombong %s %s-%s (%s): %s", r.Date, r.StartTime, r.EndTime, r.ClassName, strings.Join(val.HardErrors, "; ")))
			continue
		}
		if len(val.Warnings) > 0 {
			res.Warnings = append(res.Warnings, fmt.Sprintf("Gombong %s %s-%s (%s): %s", r.Date, r.StartTime, r.EndTime, r.ClassName, strings.Join(val.Warnings, "; ")))
		}
		res.ImportedCount++
	}

	return res, nil
}

func (a *App) GetBranchComparison(monthYear string) (models.BranchComparisonSummary, error) {
	if monthYear == "" {
		monthYear = a.defaultToday()[:7]
	}
	tutors, err := a.store.GetTutors()
	if err != nil {
		return models.BranchComparisonSummary{}, err
	}
	sessions, err := a.store.GetSessionsByMonth(monthYear)
	if err != nil {
		return models.BranchComparisonSummary{}, err
	}
	kebumen, err := a.store.GetKebumenSchedules(monthYear)
	if err != nil {
		return models.BranchComparisonSummary{}, err
	}
	settings, err := a.store.GetSettings()
	if err != nil {
		return models.BranchComparisonSummary{}, err
	}
	return scheduler.ComputeBranchComparison(monthYear, tutors, sessions, kebumen, settings.TravelBufferMinutes), nil
}

func (a *App) ExportBranchComparisonDialog(monthYear string) (string, error) {
	if monthYear == "" {
		monthYear = a.defaultToday()[:7]
	}
	comp, err := a.GetBranchComparison(monthYear)
	if err != nil {
		return "", err
	}
	destPath, err := runtime.SaveFileDialog(a.ctx, runtime.SaveDialogOptions{
		Title:           "Ekspor Perbandingan Jadwal Gombong vs Kebumen (.xlsx)",
		DefaultFilename: fmt.Sprintf("perbandingan-gombong-kebumen-%s.xlsx", monthYear),
		Filters:         []runtime.FileFilter{{DisplayName: "Excel Workbook (*.xlsx)", Pattern: "*.xlsx"}},
	})
	if err != nil || destPath == "" {
		return "", err
	}
	if err := excel.ExportBranchComparisonXLSX(destPath, comp); err != nil {
		return "", err
	}
	return destPath, nil
}

// Ensure os/filepath unused warning never happens if expanded
var _ = os.PathSeparator
var _ = filepath.Join
