package main

import "testing"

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
