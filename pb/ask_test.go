package main

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tests"
)

func cairo(t *testing.T) *time.Location {
	t.Helper()
	loc, err := time.LoadLocation("Africa/Cairo")
	if err != nil {
		t.Fatal(err)
	}
	return loc
}

func askLessons(t *testing.T, raw string) []map[string]any {
	t.Helper()
	var out []map[string]any
	if err := json.Unmarshal([]byte(raw), &out); err != nil {
		t.Fatal(err)
	}
	return out
}

func spoken(list []askSession) string {
	var out []string
	for _, s := range list {
		out = append(out, s.LessonID+"@"+s.Date+" "+s.Time+"-"+s.EndsAt.Format("15:04"))
	}
	return strings.Join(out, ", ")
}

// السبت 2 يناير 2027
const askDay = `[
 {"id":"sara","type":"teach","studentType":"individual","name":"سارة يلماز","duration":60,"schedules":[{"day":"السبت","time":"18:00"}]},
 {"id":"g11","type":"teach","studentType":"group","name":"مجموعة 11","duration":60,"schedules":[{"day":"السبت","time":"19:30","duration":90}]},
 {"id":"learn","type":"learn","studentType":"individual","name":"أنا","duration":60,"schedules":[{"day":"السبت","time":"18:00"}]},
 {"id":"quiet","type":"teach","studentType":"individual","attendance":"off","name":"هادي","duration":60,"schedules":[{"day":"السبت","time":"18:00"}]},
 {"id":"stopped","type":"teach","studentType":"individual","name":"واقف","duration":60,"pauses":[{"from":"2026-12-20","to":""}],"schedules":[{"day":"السبت","time":"18:00"}]},
 {"id":"done","type":"teach","studentType":"individual","name":"اتسجلت","duration":60,"schedules":[{"day":"السبت","time":"18:00"}],"sessionRecords":[{"kind":"base","date":"2027-01-02","time":"18:00","status":"completed"}]},
 {"id":"off","type":"teach","studentType":"individual","name":"اتلغت","duration":60,"schedules":[{"day":"السبت","time":"22:00"}],"sessionRecords":[{"kind":"base","date":"2027-01-02","time":"22:00","status":"cancelled_unpaid"}]},
 {"id":"moved","type":"teach","studentType":"individual","name":"اتنقلت","duration":60,"schedules":[{"day":"الجمعة","time":"10:00","duration":30}],"sessionRecords":[{"kind":"base","date":"2027-01-01","time":"10:00","status":"rescheduled","replacementId":"r1"},{"id":"r1","kind":"replacement","date":"2027-01-02","time":"17:30","status":"default","sourceDate":"2027-01-01","sourceTime":"10:00"}]},
 {"id":"once","type":"teach","studentType":"individual","name":"مرة","duration":45,"schedules":[],"singleSession":{"date":"2027-01-02","time":"12:00"}},
 {"id":"late","type":"teach","studentType":"individual","name":"سهرة","duration":60,"schedules":[{"day":"الجمعة","time":"23:30"}]}
]`

func TestQuestionComesWhenALessonEnds(t *testing.T) {
	loc := cairo(t)
	lessons := askLessons(t, askDay)
	at := func(value string) time.Time {
		v, err := time.ParseInLocation("2006-01-02 15:04", value, loc)
		if err != nil {
			t.Fatal(err)
		}
		return v
	}
	for _, tc := range []struct{ now, want string }{
		{"2027-01-02 18:59", ""},
		{"2027-01-02 19:00", "sara@2027-01-02 18:00-19:00"},
		{"2027-01-02 19:09", "sara@2027-01-02 18:00-19:00"},
		{"2027-01-02 19:10", ""},
		// مدة الميعاد نفسه قبل مدة الحصة
		{"2027-01-02 20:30", ""},
		{"2027-01-02 21:00", "g11@2027-01-02 19:30-21:00"},
		// المنقولة بمدة ميعادها الأصلي، وفي يومها الجديد بس
		{"2027-01-02 18:00", "moved@2027-01-02 17:30-18:00"},
		{"2027-01-01 10:30", ""},
		{"2027-01-02 12:45", "once@2027-01-02 12:00-12:45"},
		// بدأت امبارح وخلصت بعد نص الليل
		{"2027-01-02 00:30", "late@2027-01-01 23:30-00:30"},
		{"2027-01-02 23:00", ""},
	} {
		if got := spoken(justEnded(lessons, at(tc.now), loc)); got != tc.want {
			t.Fatalf("%s: %q, want %q", tc.now, got, tc.want)
		}
	}
	// الحصة في نفس الساعة بتوقيت بلد تاني ما خلصتش
	if got := justEnded(lessons, at("2027-01-02 19:00"), time.UTC); len(got) != 0 {
		t.Fatalf("the teacher's own clock decides: %v", spoken(got))
	}
}

func TestEveningRoundWaitsForTheLastLesson(t *testing.T) {
	loc := cairo(t)
	at := func(value string) time.Time {
		v, _ := time.ParseInLocation("2006-01-02 15:04", value, loc)
		return v
	}
	lessons := askLessons(t, askDay)
	all := "once@2027-01-02 12:00-12:45, moved@2027-01-02 17:30-18:00, sara@2027-01-02 18:00-19:00, g11@2027-01-02 19:30-21:00"
	for _, tc := range []struct{ now, want string }{
		{"2027-01-02 21:29", ""}, {"2027-01-02 21:30", all}, {"2027-01-02 23:59", all}, {"2027-01-03 00:00", ""},
	} {
		if got := spoken(eveningRound(lessons, at(tc.now), loc)); got != tc.want {
			t.Fatalf("%s: %q, want %q", tc.now, got, tc.want)
		}
	}
	// آخر حصة بتخلص 11: السؤال بعدها بنص ساعة، حتى لو اتسجلت
	later := askLessons(t, `[{"id":"a","type":"teach","name":"أ","duration":60,"schedules":[{"day":"السبت","time":"16:00"}]},
	 {"id":"b","type":"teach","name":"ب","duration":60,"schedules":[{"day":"السبت","time":"22:00"}],"sessionRecords":[{"kind":"base","date":"2027-01-02","time":"22:00","status":"completed"}]}]`)
	if got := eveningRound(later, at("2027-01-02 23:29"), loc); len(got) != 0 {
		t.Fatalf("too early: %v", spoken(got))
	}
	if got := spoken(eveningRound(later, at("2027-01-02 23:30"), loc)); got != "a@2027-01-02 16:00-17:00" {
		t.Fatalf("after the last lesson: %q", got)
	}
	// وآخر ميعاد ربع ساعة قبل نص الليل، من غير الحصة اللي لسه شغالة
	late := askLessons(t, `[{"id":"a","type":"teach","name":"أ","duration":60,"schedules":[{"day":"السبت","time":"16:00"},{"day":"السبت","time":"23:30"}]}]`)
	if got := spoken(eveningRound(late, at("2027-01-02 23:45"), loc)); got != "a@2027-01-02 16:00-17:00" {
		t.Fatalf("latest hour: %q", got)
	}
}

func TestQuestionTexts(t *testing.T) {
	loc := cairo(t)
	now, _ := time.ParseInLocation("2006-01-02 15:04", "2027-01-02 21:30", loc)
	sessions := eveningRound(askLessons(t, askDay), now, loc)
	one := lessonQuestion(sessions[2], "u1", "https://mawaeidi.online/", false)
	if one["title"] != "حصة سارة يلماز خلصت" || one["body"] != "اتاخدت؟" {
		t.Fatalf("one lesson: %v", one)
	}
	payload, _ := json.Marshal(one)
	if !strings.Contains(string(payload), `"ask":{"d":"2027-01-02","k":"one","l":"sara","t":"18:00","u":"u1"}`) ||
		!strings.Contains(string(payload), `"actions":[{"action":"yes","title":"أيوه، اتدرست"},{"action":"no","title":"لأ"}]`) {
		t.Fatalf("payload: %s", payload)
	}
	two := dayQuestion(sessions[2:4], "u1", "https://mawaeidi.online/", now, loc)
	if two["title"] != "حصتين لسه ما اتسجلوش النهارده" || two["body"] != "سارة يلماز 6:00 م · مجموعة 11 7:30 م" {
		t.Fatalf("two lessons: %v", two)
	}
	if left := dayQuestion(sessions[2:3], "u1", "", now, loc); left["title"] != "حصة سارة يلماز لسه ما اتسجلتش" || left["body"] != "اتاخدت؟ · 6:00 م" {
		t.Fatalf("one left: %v", left)
	}
	if four := dayQuestion(sessions, "u1", "", now, loc); four["title"] != "4 حصص لسه ما اتسجلوش النهارده" {
		t.Fatalf("four lessons: %v", four)
	}
	var many []askSession
	for len(many) < 12 {
		many = append(many, sessions[2])
	}
	crowd := dayQuestion(many, "u1", "", now, loc)
	if crowd["title"] != "12 حصة لسه ما اتسجلوش النهارده" || !strings.HasSuffix(crowd["body"].(string), " · و7 كمان") || strings.Count(crowd["body"].(string), "سارة") != 5 {
		t.Fatalf("a crowded day: %v", crowd)
	}
	for name, want := range map[string]string{"النحو": "مجموعة «النحو»", "«النور»": "مجموعة «النور»", "مجموعة 11": "مجموعة 11", "المجموعة الأولى": "المجموعة الأولى"} {
		if got := lessonTitle(map[string]any{"name": name, "studentType": "group"}); got != want {
			t.Fatalf("%s: %q, want %q", name, got, want)
		}
	}
}

func TestQuestionsAreSentOncePerDevice(t *testing.T) {
	app, err := tests.NewTestApp()
	if err != nil {
		t.Fatal(err)
	}
	defer app.Cleanup()
	if err := ensureSchema(app); err != nil {
		t.Fatal(err)
	}
	loc := cairo(t)
	at := func(value string) time.Time {
		v, _ := time.ParseInLocation("2006-01-02 15:04", value, loc)
		return v
	}
	subs, err := app.FindCollectionByNameOrId("mawaeidi_push_subscriptions")
	if err != nil {
		t.Fatal(err)
	}
	device := func(endpoint string) *core.Record {
		rec := core.NewRecord(subs)
		for key, value := range map[string]any{"user_id": "u1", "endpoint": endpoint, "p256dh": "k", "auth_key": "a", "timezone": "Africa/Cairo", "ask_mode": "on"} {
			rec.Set(key, value)
		}
		if err := app.Save(rec); err != nil {
			t.Fatal(err)
		}
		return rec
	}
	phone, laptop := device("https://fcm.googleapis.com/1"), device("https://fcm.googleapis.com/2")
	lessons := askLessons(t, askDay)
	var sent []string
	fail := error(nil)
	status := 201
	ask := func(rec *core.Record, now string) bool {
		return sendQuestions(app, rec, lessons, at(now), loc, "https://mawaeidi.online/", func(payload []byte, ttl int) (int, error) {
			var message map[string]any
			_ = json.Unmarshal(payload, &message)
			if fail == nil {
				sent = append(sent, message["title"].(string))
			}
			return status, fail
		})
	}
	want := func(label string, titles ...string) {
		t.Helper()
		if got := strings.Join(sent, " | "); got != strings.Join(titles, " | ") {
			t.Fatalf("%s: %q", label, got)
		}
		sent = nil
	}
	ask(phone, "2027-01-02 19:00")
	ask(phone, "2027-01-02 19:01")
	want("once for the phone", "حصة سارة يلماز خلصت")
	// الإرسال فشل: بيتعاد في الدقيقة اللي بعدها
	status, fail = 503, errors.New("busy")
	ask(laptop, "2027-01-02 19:01")
	status, fail = 201, nil
	ask(laptop, "2027-01-02 19:02")
	want("the laptop after a failure", "حصة سارة يلماز خلصت")
	// كشف المجموعة كامل من قبل كده: مفيش سؤال عليها
	rolls, _ := app.FindCollectionByNameOrId("mawaeidi_attendance_sessions")
	roll := core.NewRecord(rolls)
	for key, value := range map[string]any{"user_id": "u1", "lesson_id": "g11", "source_date": "2027-01-02", "source_time": "19:30", "session_date": "2027-01-02", "session_time": "19:30",
		"students": []map[string]any{{"name": "كريم", "status": "present"}, {"name": "هالة", "status": ""}}, "revision": 1} {
		roll.Set(key, value)
	}
	if err := app.Save(roll); err != nil {
		t.Fatal(err)
	}
	ask(laptop, "2027-01-02 21:00")
	want("half a roll still needs an answer", "حصة مجموعة 11 خلصت")
	roll.Set("students", []map[string]any{{"name": "كريم", "status": "present"}, {"name": "هالة", "status": "absent"}})
	if err := app.Save(roll); err != nil {
		t.Fatal(err)
	}
	ask(phone, "2027-01-02 21:00")
	want("a full roll does not")
	ask(phone, "2027-01-02 21:30")
	ask(phone, "2027-01-02 22:10")
	want("the evening once", "3 حصص لسه ما اتسجلوش النهارده")
	// فشل طول الليل: مش بيفضل يحاول كل دقيقة
	status, fail = 500, errors.New("down")
	tries := 0
	for minute := 0; minute < 30; minute++ {
		sendQuestions(app, laptop, lessons, at("2027-01-02 21:30").Add(time.Duration(minute)*time.Minute), loc, "", func([]byte, int) (int, error) { tries++; return status, fail })
	}
	if tries != maxPushAttempts {
		t.Fatalf("%d tries, want %d", tries, maxPushAttempts)
	}
	// الجهاز لغى الاشتراك
	status, fail = 410, errors.New("gone")
	lessons = askLessons(t, `[{"id":"x","type":"teach","name":"س","duration":60,"schedules":[{"day":"الأحد","time":"10:00"}]}]`)
	if ask(phone, "2027-01-03 11:00") {
		t.Fatal("a dead device must be reported")
	}
	if _, err := app.FindRecordById("mawaeidi_push_subscriptions", phone.Id); err == nil {
		t.Fatal("a dead device must be removed")
	}
}
