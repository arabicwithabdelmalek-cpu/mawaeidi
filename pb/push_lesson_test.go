package main

import (
	"reflect"
	"testing"
)

func TestReminderSelectionForDatedLessons(t *testing.T) {
	const day = "الأحد"
	const date = "2026-12-13"
	const next = "2026-12-20"
	const start = "09:00"
	weekly := map[string]any{"schedules": []any{map[string]any{"day": day, "time": start}}}
	single := map[string]any{"schedules": []any{}, "singleSession": map[string]any{"date": date, "time": start}}
	check := func(label string, lesson map[string]any, on, at string, want int) {
		t.Helper()
		got := matchingLessonsForReminder([]map[string]any{lesson}, day, at, on)
		if len(got) != want {
			t.Fatalf("%s: %d matches, want %d", label, len(got), want)
		}
	}
	check("weekly", weekly, date, start, 1)
	check("next week", weekly, next, start, 1)
	check("one-off", single, date, start, 1)
	check("same weekday next week", single, next, start, 0)
	check("different time", single, date, "10:00", 0)
	check("no date", single, "", start, 0)
	for _, status := range []string{"completed", "cancelled_unpaid", "cancelled_counted", "rescheduled"} {
		single["sessionRecords"] = []any{map[string]any{"kind": "base", "date": date, "time": start, "status": status}}
		check(status, single, date, start, 0)
	}
	single["sessionRecords"] = append(single["sessionRecords"].([]any), map[string]any{"kind": "replacement", "date": next, "time": "10:00", "status": "default"})
	check("original after move", single, date, start, 0)
	check("new date", single, next, "10:00", 1)
	check("new date does not recur", single, "2026-12-27", "10:00", 0)
}

func TestReminderSkipsPausedLessons(t *testing.T) {
	const day = "الأحد"
	lesson := map[string]any{
		"schedules": []any{map[string]any{"day": day, "time": "09:00"}},
		"pauses":    []any{map[string]any{"from": "2026-12-01", "to": "2026-12-14"}, map[string]any{"from": "2026-12-27", "to": ""}},
	}
	for date, want := range map[string]int{"2026-11-29": 1, "2026-12-13": 0, "2026-12-20": 1, "2026-12-27": 0, "2027-01-03": 0} {
		if got := len(matchingLessonsForReminder([]map[string]any{lesson}, day, "09:00", date)); got != want {
			t.Fatalf("%s: %d matches, want %d", date, got, want)
		}
	}
}

func TestReminderUsesScheduleAndPauseBoundaries(t *testing.T) {
	const day = "الأحد"
	const date = "2026-12-20"
	lesson := map[string]any{
		"schedules":     []any{map[string]any{"day": day, "time": "10:00", "from": date}, map[string]any{"day": day, "time": "11:00", "from": date}, map[string]any{"day": day, "time": "12:00", "from": date}},
		"pastSchedules": []any{map[string]any{"day": day, "time": "09:00", "until": date}},
		"pauses":        []any{map[string]any{"from": date, "fromTime": "11:00", "to": date, "toTime": "12:00"}},
	}
	for _, tc := range []struct {
		date, at string
		want     int
	}{
		{"2026-12-13", "09:00", 1}, {"2026-12-13", "10:00", 0}, {date, "09:00", 0}, {date, "10:00", 1}, {date, "11:00", 0}, {date, "12:00", 1},
	} {
		if got := len(matchingLessonsForReminder([]map[string]any{lesson}, day, tc.at, tc.date)); got != tc.want {
			t.Fatalf("%s %s: got %d, want %d", tc.date, tc.at, got, tc.want)
		}
	}
}

func TestReminderLeadsAcceptAnyMinuteUpToADay(t *testing.T) {
	custom := func(leads ...any) map[string]any {
		return map[string]any{"reminderMode": "custom", "reminderLeads": leads}
	}
	for _, tc := range []struct {
		label  string
		lesson map[string]any
		want   []int
	}{
		{"any minute", custom(float64(80), float64(7), float64(0), float64(1440)), []int{1440, 80, 7, 0}},
		{"out of range", custom(float64(-5), float64(1441), float64(20)), []int{20}},
		{"nothing valid", custom(float64(9999)), []int{15}},
		{"five at most", custom(float64(1), float64(2), float64(3), float64(4), float64(5), float64(6)), []int{6, 5, 4, 3, 2}},
		{"device defaults", map[string]any{}, []int{45, 10}},
		{"off", map[string]any{"reminderMode": "off"}, nil},
	} {
		if got := lessonReminderLeadsForLesson(tc.lesson, []int{45, 10}); !reflect.DeepEqual(got, tc.want) {
			t.Fatalf("%s: %v, want %v", tc.label, got, tc.want)
		}
	}
	lessons := []map[string]any{custom(float64(80), float64(10)), {"reminderMode": "off", "reminderLeads": []any{float64(33)}}, {}}
	if got := leadsInUse(lessons, []int{45, 10}); !reflect.DeepEqual(got, []int{10, 45, 80}) {
		t.Fatalf("leads in use: %v", got)
	}
	if got := normalizeLeads(nil, nil); !reflect.DeepEqual(got, []int{60, 15}) {
		t.Fatalf("device without leads: %v", got)
	}
}

func TestReminderTitles(t *testing.T) {
	for remaining, want := range map[int]string{0: "موعد الحصة الآن", 2: "حصة بعد دقيقتين", 10: "حصة بعد 10 دقائق", 60: "حصة بعد ساعة", 80: "حصة بعد ساعة و20 دقيقة", 120: "حصة بعد ساعتين", 180: "حصة بعد 3 ساعات", 1440: "حصة بعد يوم", 1438: "حصة بعد يوم"} {
		if got := lessonReminderTitle(remaining); got != want {
			t.Fatalf("%d: %q, want %q", remaining, got, want)
		}
	}
}

func TestReminderNamesTheSubjectOfTheDay(t *testing.T) {
	lesson := map[string]any{
		"subject": "نحو، صرف",
		"schedules": []any{
			map[string]any{"day": "الأحد", "time": "09:00", "subject": "نحو", "teacher": "الشيخ أحمد"},
			map[string]any{"day": "الاثنين", "time": "09:00", "subject": "صرف"},
			map[string]any{"day": "الثلاثاء", "time": "09:00"},
		},
		"sessionRecords": []any{map[string]any{"kind": "replacement", "date": "2026-12-16", "time": "11:00", "sourceDate": "2026-12-14", "sourceTime": "09:00"}},
	}
	for _, tc := range []struct{ day, at, date, want string }{
		{"الأحد", "09:00", "2026-12-13", " · نحو · مع الشيخ أحمد"},
		{"الاثنين", "09:00", "2026-12-14", " · صرف"},
		{"الثلاثاء", "09:00", "2026-12-15", ""},
		{"الأربعاء", "11:00", "2026-12-16", " · صرف"},
	} {
		if got := lessonDetailsSuffix(lesson, tc.day, tc.at, tc.date); got != tc.want {
			t.Fatalf("%s: %q, want %q", tc.day, got, tc.want)
		}
	}
	plain := map[string]any{"subject": "تجويد", "schedules": []any{map[string]any{"day": "الأحد", "time": "09:00"}}}
	if got := lessonDetailsSuffix(plain, "الأحد", "09:00", "2026-12-13"); got != " · تجويد" {
		t.Fatalf("one subject for all days: %q", got)
	}
}

func TestVapidContactHasOnePrefix(t *testing.T) {
	// webpush-go adds "mailto:" itself, so the contact must reach it bare.
	for set, want := range map[string]string{"": "admin@mawaeidi.online", "mailto:a@b.co": "a@b.co", "a@b.co": "a@b.co", "https://b.co": "https://b.co"} {
		t.Setenv("VAPID_SUBJECT", set)
		if _, _, sub, _ := vapidConfig(); sub != want {
			t.Fatalf("%q: %q, want %q", set, sub, want)
		}
	}
}
