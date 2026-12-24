package scheduler

import (
	"strings"

	"sistem-pencatatan/internal/models"
)

// MatchesTutorLeave reports whether a tutor leave entry conflicts with the specified tutor/date/session/time slot.
func MatchesTutorLeave(leave models.TutorLeave, tutorID int64, date string, sessionID int64, startTime, endTime string) bool {
	if leave.TutorID != tutorID || leave.Date != date {
		return false
	}

	lStart := strings.TrimSpace(leave.StartTime)
	lEnd := strings.TrimSpace(leave.EndTime)

	if leave.SessionID > 0 {
		if sessionID > 0 && leave.SessionID == sessionID {
			return true
		}
		if sessionID == 0 && lStart != "" && lEnd != "" {
			return timeRangesOverlap(startTime, endTime, lStart, lEnd)
		}
		return false
	}

	if lStart == "" && lEnd == "" {
		// Full-day leave matches every session of that tutor on that date.
		return true
	}

	return timeRangesOverlap(startTime, endTime, lStart, lEnd)
}

func timeRangesOverlap(startA, endA, startB, endB string) bool {
	aS, err1 := ParseMinutes(startA)
	aE, err2 := ParseMinutes(endA)
	bS, err3 := ParseMinutes(startB)
	bE, err4 := ParseMinutes(endB)
	if err1 != nil || err2 != nil || err3 != nil || err4 != nil {
		return false
	}
	if aE <= aS || bE <= bS {
		return false
	}
	return aS < bE && bS < aE
}

// FindMatchingTutorLeaves returns all leaves that apply to the given tutor/date/session/time slot.
func FindMatchingTutorLeaves(
	leaves []models.TutorLeave,
	tutorID int64,
	date string,
	sessionID int64,
	startTime, endTime string,
) []models.TutorLeave {
	var matched []models.TutorLeave
	for _, lv := range leaves {
		if MatchesTutorLeave(lv, tutorID, date, sessionID, startTime, endTime) {
			matched = append(matched, lv)
		}
	}
	return matched
}

// SummarizeTutorLeaves aggregates distinct session labels and reasons from matched leaves.
func SummarizeTutorLeaves(matched []models.TutorLeave) (leaveID int64, sessionText string, reasonText string) {
	if len(matched) == 0 {
		return 0, "", ""
	}
	leaveID = matched[0].ID

	seenSessions := make(map[string]bool)
	var sessions []string
	seenReasons := make(map[string]bool)
	var reasons []string

	for _, lv := range matched {
		sl := strings.TrimSpace(lv.SessionLabel)
		if sl == "" {
			if strings.TrimSpace(lv.StartTime) != "" && strings.TrimSpace(lv.EndTime) != "" {
				sl = "Sesi " + strings.TrimSpace(lv.StartTime) + "-" + strings.TrimSpace(lv.EndTime)
			} else {
				sl = "Semua Sesi (Seharian)"
			}
		}
		if !seenSessions[sl] {
			seenSessions[sl] = true
			sessions = append(sessions, sl)
		}

		rs := strings.TrimSpace(lv.Reason)
		if rs != "" && !seenReasons[rs] {
			seenReasons[rs] = true
			reasons = append(reasons, rs)
		}
	}

	return leaveID, strings.Join(sessions, "; "), strings.Join(reasons, "; ")
}
