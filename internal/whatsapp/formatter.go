package whatsapp

import (
	"fmt"
	"net/url"
	"sort"
	"strings"
	"time"

	"sistem-pencatatan/internal/models"
)

// NormalizePhone converts Indonesian phone inputs (08..., +62...) into 628... format for WhatsApp links.
func NormalizePhone(raw string) string {
	var b strings.Builder
	for _, r := range raw {
		if r >= '0' && r <= '9' {
			b.WriteRune(r)
		}
	}
	digits := b.String()
	if strings.HasPrefix(digits, "0") {
		return "62" + digits[1:]
	}
	if strings.HasPrefix(digits, "8") {
		return "62" + digits
	}
	return digits
}

// BuildWhatsAppURL builds a whatsapp://send URI that launches WhatsApp Desktop directly on Windows 11.
func BuildWhatsAppURL(phoneRaw, message string) string {
	phone := NormalizePhone(phoneRaw)
	q := url.QueryEscape(message)
	if phone == "" {
		return "whatsapp://send?text=" + q
	}
	return fmt.Sprintf("whatsapp://send?phone=%s&text=%s", phone, q)
}

var dayNamesID = map[time.Weekday]string{
	time.Sunday:    "Minggu",
	time.Monday:    "Senin",
	time.Tuesday:   "Selasa",
	time.Wednesday: "Rabu",
	time.Thursday:  "Kamis",
	time.Friday:    "Jumat",
	time.Saturday:  "Sabtu",
}

var monthNamesID = map[time.Month]string{
	time.January:   "Januari",
	time.February:  "Februari",
	time.March:     "Maret",
	time.April:     "April",
	time.May:       "Mei",
	time.June:      "Juni",
	time.July:      "Juli",
	time.August:    "Agustus",
	time.September: "September",
	time.October:   "Oktober",
	time.November:  "November",
	time.December:  "Desember",
}

// FormatDateID formats YYYY-MM-DD into readable Indonesian date e.g. "Kamis, 17 Desember 2026".
func FormatDateID(dateStr string) string {
	t, err := time.Parse("2006-01-02", dateStr)
	if err != nil {
		return dateStr
	}
	return fmt.Sprintf("%s, %d %s %d", dayNamesID[t.Weekday()], t.Day(), monthNamesID[t.Month()], t.Year())
}

// BuildTutorMessage creates a personalized schedule message containing only the tutor's sessions.
func BuildTutorMessage(tutor models.Tutor, date string, sessions []models.ScheduleSession, template string, isUpdate bool) string {
	sort.Slice(sessions, func(i, j int) bool {
		return sessions[i].StartTime < sessions[j].StartTime
	})

	var lines []string
	for idx, s := range sessions {
		notePart := ""
		if strings.TrimSpace(s.Notes) != "" {
			notePart = fmt.Sprintf(" (%s)", s.Notes)
		}
		lines = append(lines, fmt.Sprintf("%d. %s - %s | Kelas %s | Mapel %s (%s) | Ruang %s%s",
			idx+1, s.StartTime, s.EndTime, s.ClassName, s.SubjectName, s.SubjectCode, s.RoomName, notePart))
	}

	if template == "" {
		template = "Yth. {nama_tentor},\nBerikut jadwal mengajar Anda untuk {tanggal}:\n\n{daftar_sesi}\n\nMohon konfirmasi bila ada kendala. Terima kasih."
	}

	msg := strings.ReplaceAll(template, "{nama_tentor}", tutor.Name)
	msg = strings.ReplaceAll(msg, "{tanggal}", FormatDateID(date))
	msg = strings.ReplaceAll(msg, "{daftar_sesi}", strings.Join(lines, "\n"))

	if isUpdate {
		msg = "[UPDATE JADWAL]\n" + msg
	}
	return msg
}

// BuildClassMessage creates a personalized schedule message containing only the class's sessions.
func BuildClassMessage(cls models.ClassGroup, date string, sessions []models.ScheduleSession, template string, isUpdate bool) string {
	sort.Slice(sessions, func(i, j int) bool {
		return sessions[i].StartTime < sessions[j].StartTime
	})

	var lines []string
	for idx, s := range sessions {
		notePart := ""
		if strings.TrimSpace(s.Notes) != "" {
			notePart = fmt.Sprintf(" (%s)", s.Notes)
		}
		lines = append(lines, fmt.Sprintf("%d. %s - %s | %s (%s) | Tentor: %s | Ruang %s%s",
			idx+1, s.StartTime, s.EndTime, s.SubjectName, s.SubjectCode, s.TutorName, s.RoomName, notePart))
	}

	if template == "" {
		template = "Halo teman-teman kelas {nama_kelas},\nBerikut jadwal belajar untuk {tanggal}:\n\n{daftar_sesi}\n\nJika ada request mapel atau usulan ganti jam untuk pertemuan berikutnya, silakan kabari admin."
	}

	msg := strings.ReplaceAll(template, "{nama_kelas}", cls.Name)
	msg = strings.ReplaceAll(msg, "{tanggal}", FormatDateID(date))
	msg = strings.ReplaceAll(msg, "{daftar_sesi}", strings.Join(lines, "\n"))

	if isUpdate {
		msg = "[UPDATE JADWAL]\n" + msg
	}
	return msg
}

// BuildAskRequestMessage builds a message prompting students/class reps for subject or time change requests.
func BuildAskRequestMessage(cls models.ClassGroup, template string) string {
	if template == "" {
		template = "Halo {nama_perwakilan} (Kelas {nama_kelas}),\nUntuk jadwal belajar minggu depan, apakah teman-teman ada request pendalaman mapel tertentu atau usulan ganti jam?\nSilakan balas pesan ini dengan format:\n- Jenis: Request Mapel / Ganti Jam\n- Mapel / Jam yang diinginkan:\n- Alasan singkat:"
	}
	repName := cls.ClassRepName
	if strings.TrimSpace(repName) == "" {
		repName = "perwakilan kelas"
	}
	msg := strings.ReplaceAll(template, "{nama_perwakilan}", repName)
	msg = strings.ReplaceAll(msg, "{nama_kelas}", cls.Name)
	return msg
}
