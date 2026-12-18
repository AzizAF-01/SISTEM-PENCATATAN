package scheduler

import (
	"fmt"
	"sort"
	"strconv"
	"strings"
	"time"

	"sistem-pencatatan/internal/models"
)

const (
	// MinTravelBufferMinutes is the mandatory minimum travel gap between Kebumen and Gombong.
	MinTravelBufferMinutes = 30
	// MaxEfficientIdleGapMinutes warns when a tutor waits too long between Kebumen and Gombong on the same day.
	MaxEfficientIdleGapMinutes = 120
)

// ParseMinutes converts HH:MM to minutes since midnight.
func ParseMinutes(hhmm string) (int, error) {
	parts := strings.Split(strings.TrimSpace(hhmm), ":")
	if len(parts) != 2 {
		return 0, fmt.Errorf("format jam tidak valid (%s), gunakan HH:MM", hhmm)
	}
	h, err := strconv.Atoi(parts[0])
	if err != nil || h < 0 || h > 23 {
		return 0, fmt.Errorf("jam tidak valid: %s", hhmm)
	}
	m, err := strconv.Atoi(parts[1])
	if err != nil || m < 0 || m > 59 {
		return 0, fmt.Errorf("menit tidak valid: %s", hhmm)
	}
	return h*60 + m, nil
}

// CheckKebumenConflict evaluates whether a proposed session overlaps, violates the >=30m travel buffer,
// or creates an inefficient long idle gap (>120m) with Kebumen schedules.
func CheckKebumenConflict(
	kebumen []models.KebumenSchedule,
	tutorID int64,
	date string,
	startTime string,
	endTime string,
	travelBufferMinutes int,
) (level string, detail string) {
	sMin, err1 := ParseMinutes(startTime)
	eMin, err2 := ParseMinutes(endTime)
	if err1 != nil || err2 != nil || eMin <= sMin {
		return "NONE", ""
	}

	effectiveBuffer := travelBufferMinutes
	if effectiveBuffer < MinTravelBufferMinutes {
		effectiveBuffer = MinTravelBufferMinutes
	}

	worstLevel := "NONE"
	var details []string

	for _, k := range kebumen {
		if k.TutorID != tutorID || k.Date != date {
			continue
		}
		ksMin, kErr1 := ParseMinutes(k.StartTime)
		keMin, kErr2 := ParseMinutes(k.EndTime)
		if kErr1 != nil || kErr2 != nil {
			continue
		}

		// Overlap: startA < endB && startB < endA
		if sMin < keMin && ksMin < eMin {
			worstLevel = "HARD_BLOCK"
			note := k.Notes
			if note == "" {
				note = "Jadwal Kebumen"
			}
			details = append(details, fmt.Sprintf("Tabrakan langsung dengan Cabang Kebumen (%s-%s, %s)", k.StartTime, k.EndTime, note))
			continue
		}

		// Bidirectional gap check against effectiveBuffer (>= 30m) and efficiency ceiling (<= 120m)
		var gap int
		if eMin <= ksMin {
			gap = ksMin - eMin
		} else if keMin <= sMin {
			gap = sMin - keMin
		}
		if gap < effectiveBuffer {
			worstLevel = "HARD_BLOCK"
			details = append(details, fmt.Sprintf("Melanggar buffer perjalanan minimal %d menit antara Kebumen (%s-%s) dan Gombong (jeda hanya %d menit)", effectiveBuffer, k.StartTime, k.EndTime, gap))
		} else if gap > MaxEfficientIdleGapMinutes {
			if worstLevel != "HARD_BLOCK" {
				worstLevel = "BUFFER_WARNING"
			}
			details = append(details, fmt.Sprintf("Jeda kosong antar-cabang Kebumen (%s-%s) dan Gombong terlalu lama (%d menit). Pertimbangkan slot lebih berdekatan agar transisi tentor efisien.", k.StartTime, k.EndTime, gap))
		}
	}

	return worstLevel, strings.Join(details, "; ")
}

// ValidateSession validates internal conflicts, Kebumen conflicts, and Contract vs Freelance priority.
func ValidateSession(
	candidate models.ScheduleSession,
	existingSessions []models.ScheduleSession,
	kebumenSchedules []models.KebumenSchedule,
	tutors []models.Tutor,
	settings models.AppSettings,
	monthSessionCounts map[int64]int,
) models.SessionValidationResult {
	res := models.SessionValidationResult{
		Allowed:      true,
		KebumenLevel: "NONE",
	}

	if candidate.ClassGroupID <= 0 {
		res.HardErrors = append(res.HardErrors, "Kelas harus dipilih.")
	}
	if candidate.SubjectID <= 0 {
		res.HardErrors = append(res.HardErrors, "Mata pelajaran harus dipilih.")
	}
	if candidate.TutorID <= 0 {
		res.HardErrors = append(res.HardErrors, "Tentor harus dipilih.")
	}
	if candidate.RoomID <= 0 {
		res.HardErrors = append(res.HardErrors, "Ruangan harus dipilih.")
	}
	if _, err := time.Parse("2006-01-02", candidate.Date); err != nil {
		res.HardErrors = append(res.HardErrors, "Tanggal tidak valid (gunakan YYYY-MM-DD).")
	}

	sMin, err1 := ParseMinutes(candidate.StartTime)
	eMin, err2 := ParseMinutes(candidate.EndTime)
	if err1 != nil || err2 != nil {
		res.HardErrors = append(res.HardErrors, "Format jam mulai atau selesai tidak valid.")
	} else if eMin <= sMin {
		res.HardErrors = append(res.HardErrors, "Jam selesai harus lebih besar dari jam mulai.")
	}

	if len(res.HardErrors) > 0 {
		res.Allowed = false
		return res
	}

	// Internal overlap checks (same date, active sessions excluding self)
	for _, s := range existingSessions {
		if s.ID == candidate.ID || s.Date != candidate.Date {
			continue
		}
		if s.ExecutionStatus == "CANCELLED" || s.ExecutionStatus == "RESCHEDULED" {
			continue
		}
		osMin, oErr1 := ParseMinutes(s.StartTime)
		oeMin, oErr2 := ParseMinutes(s.EndTime)
		if oErr1 != nil || oErr2 != nil {
			continue
		}
		if sMin < oeMin && osMin < eMin {
			if s.ClassGroupID == candidate.ClassGroupID {
				res.HardErrors = append(res.HardErrors, fmt.Sprintf("Kelas %s sudah memiliki sesi lain pada %s-%s (%s).", s.ClassName, s.StartTime, s.EndTime, s.SubjectCode))
			}
			if s.RoomID == candidate.RoomID {
				res.HardErrors = append(res.HardErrors, fmt.Sprintf("Ruangan %s sudah dipakai kelas %s pada %s-%s.", s.RoomName, s.ClassName, s.StartTime, s.EndTime))
			}
			if s.TutorID == candidate.TutorID {
				res.HardErrors = append(res.HardErrors, fmt.Sprintf("Tentor %s sudah mengajar kelas %s pada %s-%s.", s.TutorName, s.ClassName, s.StartTime, s.EndTime))
			}
		}
	}

	// Kebumen conflict check
	kLevel, kDetail := CheckKebumenConflict(
		kebumenSchedules,
		candidate.TutorID,
		candidate.Date,
		candidate.StartTime,
		candidate.EndTime,
		settings.TravelBufferMinutes,
	)
	res.KebumenLevel = kLevel
	res.KebumenDetail = kDetail
	if kLevel == "HARD_BLOCK" {
		res.HardErrors = append(res.HardErrors, kDetail)
	} else if kLevel == "BUFFER_WARNING" {
		res.Warnings = append(res.Warnings, kDetail)
	}

	// Contract vs Freelance priority warning
	var selectedTutor *models.Tutor
	for i := range tutors {
		if tutors[i].ID == candidate.TutorID {
			selectedTutor = &tutors[i]
			break
		}
	}
	if selectedTutor != nil && selectedTutor.EmploymentType == "FREELANCE" {
		candidates := RankTutorCandidates(
			candidate.SubjectID,
			candidate.Date,
			candidate.StartTime,
			candidate.EndTime,
			candidate.ID,
			tutors,
			existingSessions,
			kebumenSchedules,
			settings.TravelBufferMinutes,
			monthSessionCounts,
		)
		var availableContracts []string
		for _, c := range candidates {
			if c.EmploymentType == "CONTRACT" && c.Available && c.KebumenLevel == "NONE" {
				availableContracts = append(availableContracts, fmt.Sprintf("%s (%d sesi)", c.TutorName, c.CurrentMonthCount))
			}
		}
		if len(availableContracts) > 0 {
			res.Warnings = append(res.Warnings, fmt.Sprintf("Tentor Kontrak masih tersedia untuk mapel & slot ini: %s. Prioritaskan tentor kontrak sebelum memilih freelance.", strings.Join(availableContracts, ", ")))
		}
	}

	if len(res.HardErrors) > 0 {
		res.Allowed = false
	}
	if res.Allowed && len(res.Warnings) > 0 {
		res.RequiresConfirm = true
	}
	return res
}

// RankTutorCandidates returns competent tutors sorted by availability, Contract priority, and lowest monthly workload.
func RankTutorCandidates(
	subjectID int64,
	date string,
	startTime string,
	endTime string,
	excludeSessionID int64,
	tutors []models.Tutor,
	existingSessions []models.ScheduleSession,
	kebumenSchedules []models.KebumenSchedule,
	travelBufferMinutes int,
	monthSessionCounts map[int64]int,
) []models.TutorCandidate {
	sMin, sErr := ParseMinutes(startTime)
	eMin, eErr := ParseMinutes(endTime)

	var out []models.TutorCandidate
	for _, t := range tutors {
		teachesSubject := subjectID == 0
		for _, sid := range t.SubjectIDs {
			if sid == subjectID {
				teachesSubject = true
				break
			}
		}
		if !teachesSubject {
			continue
		}

		localConflict := ""
		if sErr == nil && eErr == nil && eMin > sMin {
			for _, s := range existingSessions {
				if s.ID == excludeSessionID || s.TutorID != t.ID || s.Date != date {
					continue
				}
				if s.ExecutionStatus == "CANCELLED" || s.ExecutionStatus == "RESCHEDULED" {
					continue
				}
				osMin, oe1 := ParseMinutes(s.StartTime)
				oeMin, oe2 := ParseMinutes(s.EndTime)
				if oe1 == nil && oe2 == nil && sMin < oeMin && osMin < eMin {
					localConflict = fmt.Sprintf("Mengajar %s (%s-%s)", s.ClassName, s.StartTime, s.EndTime)
					break
				}
			}
		}

		kLevel, kDetail := CheckKebumenConflict(kebumenSchedules, t.ID, date, startTime, endTime, travelBufferMinutes)
		available := localConflict == "" && kLevel != "HARD_BLOCK"

		out = append(out, models.TutorCandidate{
			TutorID:           t.ID,
			TutorName:         t.Name,
			EmploymentType:    t.EmploymentType,
			CurrentMonthCount: monthSessionCounts[t.ID],
			LocalConflict:     localConflict,
			KebumenLevel:      kLevel,
			KebumenDetail:     kDetail,
			Available:         available,
		})
	}

	sort.SliceStable(out, func(i, j int) bool {
		// 1. Available first
		if out[i].Available != out[j].Available {
			return out[i].Available
		}
		// 2. No Kebumen warning before buffer warning
		if (out[i].KebumenLevel == "NONE") != (out[j].KebumenLevel == "NONE") {
			return out[i].KebumenLevel == "NONE"
		}
		// 3. CONTRACT before FREELANCE
		if out[i].EmploymentType != out[j].EmploymentType {
			return out[i].EmploymentType == "CONTRACT"
		}
		// 4. Fewer sessions this month first
		if out[i].CurrentMonthCount != out[j].CurrentMonthCount {
			return out[i].CurrentMonthCount < out[j].CurrentMonthCount
		}
		return out[i].TutorName < out[j].TutorName
	})

	for idx := range out {
		out[idx].RecommendedPriority = idx + 1
	}
	return out
}

// MonthWeeks computes Monday-Sunday week buckets overlapping the given YYYY-MM month.
type MonthWeek struct {
	WeekIndex int
	WeekStart string
	WeekEnd   string
}

func MonthWeeks(monthYear string) ([]MonthWeek, error) {
	firstDay, err := time.Parse("2006-01", monthYear)
	if err != nil {
		return nil, err
	}
	lastDay := firstDay.AddDate(0, 1, -1)

	// Find Monday of firstDay's week
	wd := int(firstDay.Weekday())
	if wd == 0 {
		wd = 7 // Sunday -> 7
	}
	curStart := firstDay.AddDate(0, 0, -(wd - 1))

	var weeks []MonthWeek
	idx := 1
	for !curStart.After(lastDay) {
		curEnd := curStart.AddDate(0, 0, 6)
		// Clip display range within month for clarity while using Monday as canonical WeekStart key
		dispStart := curStart
		if dispStart.Before(firstDay) {
			dispStart = firstDay
		}
		dispEnd := curEnd
		if dispEnd.After(lastDay) {
			dispEnd = lastDay
		}
		weeks = append(weeks, MonthWeek{
			WeekIndex: idx,
			WeekStart: dispStart.Format("2006-01-02"),
			WeekEnd:   dispEnd.Format("2006-01-02"),
		})
		curStart = curStart.AddDate(0, 0, 7)
		idx++
	}
	return weeks, nil
}

// ComputeWeeklyCompliance checks each class against its weekly target (default 3x/week) per week in the month.
func ComputeWeeklyCompliance(
	monthYear string,
	classes []models.ClassGroup,
	sessions []models.ScheduleSession,
	exemptions []models.WeekExemption,
) []models.WeeklyComplianceItem {
	weeks, err := MonthWeeks(monthYear)
	if err != nil {
		return nil
	}

	exemptMap := map[string]string{}
	for _, ex := range exemptions {
		if ex.MonthYear == monthYear {
			exemptMap[ex.WeekStart] = ex.Reason
		}
	}

	var result []models.WeeklyComplianceItem
	for _, w := range weeks {
		exemptReason, isExempt := exemptMap[w.WeekStart]
		for _, c := range classes {
			count := 0
			for _, s := range sessions {
				if s.ClassGroupID != c.ID {
					continue
				}
				if s.ExecutionStatus == "CANCELLED" || s.ExecutionStatus == "RESCHEDULED" {
					continue
				}
				if s.Date >= w.WeekStart && s.Date <= w.WeekEnd {
					count++
				}
			}

			target := c.TargetWeeklySessions
			if target <= 0 {
				target = 3
			}

			status := "PAS"
			if isExempt {
				if count < target {
					status = "PERLU_RESCHEDULE"
				} else if count > target {
					status = "LEBIH"
				}
			} else if count < target {
				status = "KURANG"
			} else if count > target {
				status = "LEBIH"
			}

			result = append(result, models.WeeklyComplianceItem{
				ClassGroupID:   c.ID,
				ClassName:      c.Name,
				WeekIndex:      w.WeekIndex,
				WeekStart:      w.WeekStart,
				WeekEnd:        w.WeekEnd,
				ScheduledCount: count,
				TargetCount:    target,
				Status:         status,
				IsExempt:       isExempt,
				ExemptReason:   exemptReason,
			})
		}
	}
	return result
}

// ComputeSubjectQuotaProgress compares planned/completed sessions against monthly subject quotas.
func ComputeSubjectQuotaProgress(
	classes []models.ClassGroup,
	quotas []models.MonthlySubjectQuota,
	sessions []models.ScheduleSession,
) []models.SubjectQuotaProgress {
	classNames := map[int64]string{}
	for _, c := range classes {
		classNames[c.ID] = c.Name
	}

	type key struct {
		classID   int64
		subjectID int64
	}
	scheduled := map[key]int{}
	completed := map[key]int{}

	for _, s := range sessions {
		if s.ExecutionStatus == "CANCELLED" || s.ExecutionStatus == "RESCHEDULED" {
			continue
		}
		k := key{s.ClassGroupID, s.SubjectID}
		scheduled[k]++
		if s.ExecutionStatus == "COMPLETED" {
			completed[k]++
		}
	}

	var out []models.SubjectQuotaProgress
	for _, q := range quotas {
		k := key{q.ClassGroupID, q.SubjectID}
		sc := scheduled[k]
		cc := completed[k]
		status := "PAS"
		if sc < q.TargetCount {
			status = "KURANG"
		} else if sc > q.TargetCount {
			status = "LEBIH"
		}
		out = append(out, models.SubjectQuotaProgress{
			ClassGroupID:   q.ClassGroupID,
			ClassName:      classNames[q.ClassGroupID],
			SubjectID:      q.SubjectID,
			SubjectCode:    q.SubjectCode,
			SubjectName:    q.SubjectName,
			TargetCount:    q.TargetCount,
			ScheduledCount: sc,
			CompletedCount: cc,
			Status:         status,
		})
	}

	sort.Slice(out, func(i, j int) bool {
		if out[i].ClassName != out[j].ClassName {
			return out[i].ClassName < out[j].ClassName
		}
		return out[i].SubjectCode < out[j].SubjectCode
	})
	return out
}

// ComputeTutorWorkloads aggregates monthly sessions and hours and flags Contract vs Freelance imbalances.
func ComputeTutorWorkloads(
	tutors []models.Tutor,
	sessions []models.ScheduleSession,
) (items []models.TutorWorkloadItem, contractAvg float64, freelanceAvg float64, priorityAlert string) {
	counts := map[int64]int{}
	minutes := map[int64]int{}
	for _, s := range sessions {
		if s.ExecutionStatus == "CANCELLED" || s.ExecutionStatus == "RESCHEDULED" {
			continue
		}
		counts[s.TutorID]++
		sMin, e1 := ParseMinutes(s.StartTime)
		eMin, e2 := ParseMinutes(s.EndTime)
		if e1 == nil && e2 == nil && eMin > sMin {
			minutes[s.TutorID] += (eMin - sMin)
		}
	}

	var contractSum, contractN int
	var freelanceSum, freelanceN int
	for _, t := range tutors {
		c := counts[t.ID]
		if t.EmploymentType == "CONTRACT" {
			contractSum += c
			contractN++
		} else {
			freelanceSum += c
			freelanceN++
		}
	}
	if contractN > 0 {
		contractAvg = float64(contractSum) / float64(contractN)
	}
	if freelanceN > 0 {
		freelanceAvg = float64(freelanceSum) / float64(freelanceN)
	}

	for _, t := range tutors {
		c := counts[t.ID]
		hrs := float64(minutes[t.ID]) / 60.0
		belowMin := t.EmploymentType == "CONTRACT" && t.MinMonthlySessions > 0 && c < t.MinMonthlySessions
		freelanceAlert := false
		alertDetail := ""

		if t.EmploymentType == "FREELANCE" && contractN > 0 && contractAvg > 0 {
			if float64(c) > contractAvg {
				freelanceAlert = true
				alertDetail = fmt.Sprintf("Sesi freelance (%d) melebihi rata-rata tentor kontrak (%.1f)", c, contractAvg)
			} else if float64(c) >= 0.8*contractAvg && c > 0 {
				freelanceAlert = true
				alertDetail = fmt.Sprintf("Sesi freelance (%d) mendekati rata-rata tentor kontrak (%.1f)", c, contractAvg)
			}
		} else if belowMin {
			alertDetail = fmt.Sprintf("Di bawah target minimal kontrak (%d/%d sesi)", c, t.MinMonthlySessions)
		}

		items = append(items, models.TutorWorkloadItem{
			TutorID:            t.ID,
			TutorName:          t.Name,
			EmploymentType:     t.EmploymentType,
			IsSharedKebumen:    t.IsSharedKebumen,
			SessionCount:       c,
			TotalHours:         hrs,
			MinMonthlySessions: t.MinMonthlySessions,
			BelowMinTarget:     belowMin,
			FreelanceAlert:     freelanceAlert,
			AlertDetail:        alertDetail,
		})
	}

	sort.Slice(items, func(i, j int) bool {
		if items[i].EmploymentType != items[j].EmploymentType {
			return items[i].EmploymentType == "CONTRACT"
		}
		if items[i].SessionCount != items[j].SessionCount {
			return items[i].SessionCount > items[j].SessionCount
		}
		return items[i].TutorName < items[j].TutorName
	})

	if contractN > 0 && freelanceN > 0 {
		if freelanceAvg > contractAvg {
			priorityAlert = fmt.Sprintf("Peringatan: Rata-rata beban tentor freelance (%.1f sesi) melebihi tentor kontrak (%.1f sesi).", freelanceAvg, contractAvg)
		} else if freelanceAvg >= 0.8*contractAvg && freelanceAvg > 0 {
			priorityAlert = fmt.Sprintf("Perhatian: Rata-rata beban freelance (%.1f sesi) mendekati tentor kontrak (%.1f sesi).", freelanceAvg, contractAvg)
		}
	}

	return items, contractAvg, freelanceAvg, priorityAlert
}

// ComputeBranchComparison compares Gombong (local) vs Kebumen (parent) monthly schedules per tutor and date.
func ComputeBranchComparison(
	monthYear string,
	tutors []models.Tutor,
	gombongSessions []models.ScheduleSession,
	kebumenSchedules []models.KebumenSchedule,
	travelBufferMinutes int,
) models.BranchComparisonSummary {
	effectiveBuffer := travelBufferMinutes
	if effectiveBuffer < MinTravelBufferMinutes {
		effectiveBuffer = MinTravelBufferMinutes
	}

	tutorByID := map[int64]models.Tutor{}
	for _, t := range tutors {
		tutorByID[t.ID] = t
	}

	type dtKey struct {
		date    string
		tutorID int64
	}

	gByKey := map[dtKey][]models.ScheduleSession{}
	kByKey := map[dtKey][]models.KebumenSchedule{}
	allKeys := map[dtKey]bool{}

	totalGombong := 0
	for _, s := range gombongSessions {
		if s.ExecutionStatus == "CANCELLED" || s.ExecutionStatus == "RESCHEDULED" {
			continue
		}
		totalGombong++
		k := dtKey{date: s.Date, tutorID: s.TutorID}
		gByKey[k] = append(gByKey[k], s)
		allKeys[k] = true
	}

	for _, kb := range kebumenSchedules {
		k := dtKey{date: kb.Date, tutorID: kb.TutorID}
		kByKey[k] = append(kByKey[k], kb)
		allKeys[k] = true
	}

	summary := models.BranchComparisonSummary{
		MonthYear:            monthYear,
		TravelBufferMinutes:  effectiveBuffer,
		TotalGombongSessions: totalGombong,
		TotalKebumenSessions: len(kebumenSchedules),
	}

	for key := range allKeys {
		gs := gByKey[key]
		ks := kByKey[key]

		tName := ""
		tEmp := ""
		if t, ok := tutorByID[key.tutorID]; ok {
			tName = t.Name
			tEmp = t.EmploymentType
		} else if len(gs) > 0 {
			tName = gs[0].TutorName
			tEmp = gs[0].TutorEmploymentType
		} else if len(ks) > 0 {
			tName = ks[0].TutorName
		}

		if len(gs) > 0 && len(ks) > 0 {
			summary.CrossBranchDays++
			for _, g := range gs {
				gStart, gErr1 := ParseMinutes(g.StartTime)
				gEnd, gErr2 := ParseMinutes(g.EndTime)
				gDetail := fmt.Sprintf("%s (%s) - %s", g.ClassName, g.SubjectCode, g.RoomName)

				for _, kb := range ks {
					kStart, kErr1 := ParseMinutes(kb.StartTime)
					kEnd, kErr2 := ParseMinutes(kb.EndTime)
					kDetail := kb.Notes
					if kDetail == "" {
						kDetail = "Jadwal Kebumen"
					}

					gap := -1
					status := "SAFE_TRANSITION"
					detail := ""

					if gErr1 == nil && gErr2 == nil && kErr1 == nil && kErr2 == nil {
						if gStart < kEnd && kStart < gEnd {
							status = "HARD_BLOCK"
							detail = "Bentrok langsung antara Kebumen dan Gombong"
							summary.ConflictCount++
						} else {
							if gEnd <= kStart {
								gap = kStart - gEnd
							} else {
								gap = gStart - kEnd
							}
							if gap < effectiveBuffer {
								status = "HARD_BLOCK"
								detail = fmt.Sprintf("Jeda hanya %d menit (< buffer minimal %d menit)", gap, effectiveBuffer)
								summary.ConflictCount++
							} else if gap > MaxEfficientIdleGapMinutes {
								status = "BUFFER_WARNING"
								detail = fmt.Sprintf("Jeda kosong %d menit (> %d menit, kurang efisien)", gap, MaxEfficientIdleGapMinutes)
								summary.LongGapCount++
							} else {
								status = "SAFE_TRANSITION"
								detail = fmt.Sprintf("Transisi aman dan efisien (jeda %d menit)", gap)
								summary.SafeTransitionCount++
							}
						}
					}

					summary.Rows = append(summary.Rows, models.BranchComparisonRow{
						Date:           key.date,
						TutorID:        key.tutorID,
						TutorName:      tName,
						EmploymentType: tEmp,
						GombongTime:    fmt.Sprintf("%s-%s", g.StartTime, g.EndTime),
						GombongDetail:  gDetail,
						KebumenTime:    fmt.Sprintf("%s-%s", kb.StartTime, kb.EndTime),
						KebumenDetail:  kDetail,
						GapMinutes:     gap,
						Status:         status,
						StatusDetail:   detail,
					})
				}
			}
			continue
		}

		for _, g := range gs {
			summary.Rows = append(summary.Rows, models.BranchComparisonRow{
				Date:           key.date,
				TutorID:        key.tutorID,
				TutorName:      tName,
				EmploymentType: tEmp,
				GombongTime:    fmt.Sprintf("%s-%s", g.StartTime, g.EndTime),
				GombongDetail:  fmt.Sprintf("%s (%s) - %s", g.ClassName, g.SubjectCode, g.RoomName),
				KebumenTime:    "-",
				KebumenDetail:  "Tidak ada sesi Kebumen",
				GapMinutes:     -1,
				Status:         "GOMBONG_ONLY",
				StatusDetail:   "Hanya mengajar di Gombong",
			})
		}

		for _, kb := range ks {
			kDetail := kb.Notes
			if kDetail == "" {
				kDetail = "Jadwal Kebumen"
			}
			summary.Rows = append(summary.Rows, models.BranchComparisonRow{
				Date:           key.date,
				TutorID:        key.tutorID,
				TutorName:      tName,
				EmploymentType: tEmp,
				GombongTime:    "-",
				GombongDetail:  "Tidak ada sesi Gombong",
				KebumenTime:    fmt.Sprintf("%s-%s", kb.StartTime, kb.EndTime),
				KebumenDetail:  kDetail,
				GapMinutes:     -1,
				Status:         "KEBUMEN_ONLY",
				StatusDetail:   "Hanya mengajar di Kebumen",
			})
		}
	}

	severityRank := func(st string) int {
		switch st {
		case "HARD_BLOCK":
			return 0
		case "BUFFER_WARNING":
			return 1
		case "SAFE_TRANSITION":
			return 2
		case "GOMBONG_ONLY":
			return 3
		default:
			return 4
		}
	}

	sort.Slice(summary.Rows, func(i, j int) bool {
		if summary.Rows[i].Date != summary.Rows[j].Date {
			return summary.Rows[i].Date < summary.Rows[j].Date
		}
		ri, rj := severityRank(summary.Rows[i].Status), severityRank(summary.Rows[j].Status)
		if ri != rj {
			return ri < rj
		}
		if summary.Rows[i].TutorName != summary.Rows[j].TutorName {
			return summary.Rows[i].TutorName < summary.Rows[j].TutorName
		}
		return summary.Rows[i].GombongTime < summary.Rows[j].GombongTime
	})

	return summary
}
