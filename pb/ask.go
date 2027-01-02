package main

import (
	"encoding/json"
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

// «الحصة دي اتاخدت؟»: sent when a lesson ends and nobody recorded it, and once more in the
// evening for the lessons of the day that are still waiting. Only devices of the new look ask
// for it (ask_mode = "on"), because only there can the notification carry the answer.

const askModeOn = "on"

// Claims live beside the reminders, whose leads are never below zero.
const askLessonLead = -1
const askDayLead = -2
const askDayLessonID = "__day__"

// How long after its end a lesson can still be asked about, so a restart of the server loses nothing.
const askWindow = 10 * time.Minute

// The evening question: half past nine, or half an hour after the last lesson if that is later.
const askDayMinute = 21*60 + 30
const askDayLatest = 23*60 + 45
const askAfterLast = 30 * time.Minute

const askNamesShown = 5

type askSession struct {
	LessonID string
	Title    string
	Group    bool
	Date     string
	Time     string
	Waiting  bool
	StartsAt time.Time
	EndsAt   time.Time
}

// lessonTitle is the name the screens show: a group says that it is one.
func lessonTitle(lesson map[string]any) string {
	name, _ := lesson["name"].(string)
	name = strings.TrimSpace(name)
	if lesson["studentType"] != "group" || strings.HasPrefix(name, "مجموع") || strings.HasPrefix(name, "المجموع") {
		return name
	}
	if strings.ContainsAny(name, "\"«»“”") {
		return "مجموعة " + name
	}
	return "مجموعة «" + name + "»"
}

func askDuration(lesson, slot map[string]any) time.Duration {
	for _, from := range []map[string]any{slot, lesson} {
		if n, ok := from["duration"].(float64); ok && n >= 15 && n <= 720 {
			return time.Duration(n * float64(time.Minute))
		}
	}
	return time.Hour
}

// taughtSessionsOn lists the lessons the teacher gives on a date, the same way the schedule
// does: weekly times, one-off and moved lessons, without paused or cancelled ones.
func taughtSessionsOn(lessons []map[string]any, date string, loc *time.Location) []askSession {
	slotsOn := func(lesson map[string]any, date string) []map[string]any {
		at, err := time.Parse("2006-01-02", date)
		if err != nil {
			return nil
		}
		day := weekdayArabic[at.Weekday()]
		weekly, _ := lesson["schedules"].([]any)
		previous, _ := lesson["pastSchedules"].([]any)
		var out []map[string]any
		for _, s := range append(append([]any{}, weekly...), previous...) {
			sm, ok := s.(map[string]any)
			if !ok || sm["day"] != day {
				continue
			}
			from, _ := sm["from"].(string)
			until, _ := sm["until"].(string)
			if (from == "" || from <= date) && (until == "" || date < until) {
				out = append(out, sm)
			}
		}
		return out
	}
	var out []askSession
	for _, lesson := range lessons {
		id, _ := lesson["id"].(string)
		if id == "" || lesson["type"] == "learn" || lesson["attendance"] == "off" && lesson["studentType"] != "group" {
			continue
		}
		records, _ := lesson["sessionRecords"].([]any)
		add := func(hhmm string, slot, record map[string]any) {
			status, _ := record["status"].(string)
			waiting := status == "" || status == "default"
			if !waiting && status != "completed" && status != "free" || waiting && lessonPausedOn(lesson, date, hhmm) {
				return
			}
			starts, err := time.ParseInLocation("2006-01-02 15:04", date+" "+hhmm, loc)
			if err != nil {
				return
			}
			out = append(out, askSession{
				LessonID: id, Title: lessonTitle(lesson), Group: lesson["studentType"] == "group",
				Date: date, Time: hhmm, Waiting: waiting, StartsAt: starts, EndsAt: starts.Add(askDuration(lesson, slot)),
			})
		}
		var slots []map[string]any
		if single, ok := lesson["singleSession"].(map[string]any); ok {
			if single["date"] == date {
				slots = []map[string]any{single}
			}
		} else {
			slots = slotsOn(lesson, date)
		}
		seen := map[string]bool{}
		for _, slot := range slots {
			hhmm, _ := slot["time"].(string)
			if hhmm == "" || seen[hhmm] {
				continue
			}
			seen[hhmm] = true
			var record map[string]any
			for _, r := range records {
				if rm, ok := r.(map[string]any); ok && rm["kind"] != "replacement" && rm["date"] == date && rm["time"] == hhmm {
					record = rm
					break
				}
			}
			add(hhmm, slot, record)
		}
		for _, r := range records {
			rm, ok := r.(map[string]any)
			if !ok || rm["kind"] != "replacement" || rm["date"] != date {
				continue
			}
			hhmm, _ := rm["time"].(string)
			sourceDate, _ := rm["sourceDate"].(string)
			var slot map[string]any
			for _, s := range slotsOn(lesson, sourceDate) {
				if s["time"] == rm["sourceTime"] {
					slot = s
					break
				}
			}
			add(hhmm, slot, rm)
		}
	}
	sort.SliceStable(out, func(a, b int) bool { return out[a].StartsAt.Before(out[b].StartsAt) })
	return out
}

// justEnded: lessons waiting for an answer whose end is inside the asking window. One that
// began yesterday and ended after midnight belongs here too.
func justEnded(lessons []map[string]any, now time.Time, loc *time.Location) []askSession {
	var out []askSession
	for _, back := range []int{1, 0} {
		for _, s := range taughtSessionsOn(lessons, now.In(loc).AddDate(0, 0, -back).Format("2006-01-02"), loc) {
			if s.Waiting && !s.EndsAt.After(now) && now.Sub(s.EndsAt) < askWindow {
				out = append(out, s)
			}
		}
	}
	return out
}

// eveningRound: today's lessons still waiting, once the evening hour has come.
func eveningRound(lessons []map[string]any, now time.Time, loc *time.Location) []askSession {
	local := now.In(loc)
	at := func(minute int) time.Time {
		return time.Date(local.Year(), local.Month(), local.Day(), minute/60, minute%60, 0, 0, loc)
	}
	due := at(askDayMinute)
	sessions := taughtSessionsOn(lessons, local.Format("2006-01-02"), loc)
	for _, s := range sessions {
		if after := s.EndsAt.Add(askAfterLast); after.After(due) {
			due = after
		}
	}
	if latest := at(askDayLatest); due.After(latest) {
		due = latest
	}
	if now.Before(due) {
		return nil
	}
	var out []askSession
	for _, s := range sessions {
		if s.Waiting && !s.EndsAt.After(now) {
			out = append(out, s)
		}
	}
	return out
}

func askAction(action, title string) map[string]any {
	return map[string]any{"action": action, "title": title}
}

// lessonQuestion asks about one lesson. In the evening it says that it is still not recorded.
func lessonQuestion(s askSession, userID, appURL string, evening bool) map[string]any {
	title := "الحصة"
	if s.Title != "" {
		title = "حصة " + s.Title
	}
	body := "اتاخدت؟"
	if evening {
		title += " لسه ما اتسجلتش"
		body += " · " + displayArabicTime(s.Time)
	} else {
		title += " خلصت"
	}
	return map[string]any{
		"title":     title,
		"body":      body,
		"url":       appURL,
		"timestamp": s.EndsAt.UnixMilli(),
		"tag":       fmt.Sprintf("mawaeidi-ask-%s-%s", s.LessonID, s.StartsAt.UTC().Format(time.RFC3339)),
		"ask":       map[string]any{"k": "one", "u": userID, "l": s.LessonID, "d": s.Date, "t": s.Time},
		"actions":   []any{askAction("yes", "أيوه، اتدرست"), askAction("no", "لأ")},
	}
}

// dayQuestion asks about everything still waiting today. The screens work out the same list
// from the day and the time it was sent.
func dayQuestion(list []askSession, userID, appURL string, now time.Time, loc *time.Location) map[string]any {
	if len(list) == 1 {
		return lessonQuestion(list[0], userID, appURL, true)
	}
	count := "حصتين"
	if len(list) > 10 {
		count = fmt.Sprintf("%d حصة", len(list))
	} else if len(list) > 2 {
		count = fmt.Sprintf("%d حصص", len(list))
	}
	var names []string
	for i, s := range list {
		if i == askNamesShown && len(list) > askNamesShown {
			names = append(names, fmt.Sprintf("و%d كمان", len(list)-askNamesShown))
			break
		}
		names = append(names, strings.TrimSpace(s.Title+" "+displayArabicTime(s.Time)))
	}
	local := now.In(loc)
	date := local.Format("2006-01-02")
	return map[string]any{
		"title":     count + " لسه ما اتسجلوش النهارده",
		"body":      strings.Join(names, " · "),
		"url":       appURL,
		"timestamp": now.UnixMilli(),
		"tag":       "mawaeidi-ask-day-" + date,
		"ask":       map[string]any{"k": "day", "u": userID, "d": date, "t": local.Format("15:04")},
		"actions":   []any{askAction("all", "كلهم اتدرسوا"), askAction("list", "أفتحهم")},
	}
}

// rollComplete: a group whose roll is already full needs no question, even if the lesson itself
// was never marked (rolls saved by older versions).
func rollComplete(app core.App, userID string, s askSession) bool {
	rec, err := app.FindFirstRecordByFilter("mawaeidi_attendance_sessions",
		"user_id = {:uid} && lesson_id = {:lid} && session_date = {:date} && session_time = {:time}",
		dbx.Params{"uid": userID, "lid": s.LessonID, "date": s.Date, "time": s.Time})
	if err != nil || rec == nil {
		return false
	}
	students, _, err := parseJSONArray(rec.Get("students"))
	if err != nil || len(students) == 0 {
		return false
	}
	for _, student := range students {
		if status, _ := student["status"].(string); status == "" {
			return false
		}
	}
	return true
}

// sendQuestions returns false when the device is gone and its subscription was removed.
func sendQuestions(app core.App, subRec *core.Record, lessons []map[string]any, now time.Time, loc *time.Location, appURL string,
	deliver func(payload []byte, ttl int) (int, error)) bool {
	userID := subRec.GetString("user_id")
	unrecorded := func(list []askSession) []askSession {
		var out []askSession
		for _, s := range list {
			if !s.Group || !rollComplete(app, userID, s) {
				out = append(out, s)
			}
		}
		return out
	}
	send := func(lessonID string, occ time.Time, lead, ttl int, message map[string]any) bool {
		claim := claimReminder(app, subRec.Id, lessonID, occ, lead)
		if claim == nil {
			return true
		}
		payload, _ := json.Marshal(message)
		statusCode, err := deliver(payload, ttl)
		switch {
		case err == nil:
			markClaimSent(app, claim)
		case statusCode == 404 || statusCode == 410:
			_ = app.Delete(subRec)
			return false
		default:
			markClaimFailed(app, claim, err)
		}
		return true
	}
	for _, s := range unrecorded(justEnded(lessons, now, loc)) {
		if !send(s.LessonID, s.StartsAt, askLessonLead, 3*3600, lessonQuestion(s, userID, appURL, false)) {
			return false
		}
	}
	if list := unrecorded(eveningRound(lessons, now, loc)); len(list) > 0 {
		day, _ := time.Parse("2006-01-02", list[0].Date)
		return send(askDayLessonID, day, askDayLead, 8*3600, dayQuestion(list, userID, appURL, now, loc))
	}
	return true
}
