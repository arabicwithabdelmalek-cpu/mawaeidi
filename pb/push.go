package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"os"
	"sort"
	"strconv"
	"strings"
	"time"

	webpush "github.com/SherClockHolmes/webpush-go"
	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

const testPushLessonID = "__push_delivery_test__"

// A lead is any whole number of minutes, from the start of the lesson (0) to one day before it.
const maxReminderLead = 1440
const maxReminderLeads = 5

// A reminder has three minutes to get out. The evening question could retry for hours.
const maxPushAttempts = 6

var defaultReminderLeads = []int{60, 15}

var weekdayArabic = map[time.Weekday]string{
	time.Monday:    "الاثنين",
	time.Tuesday:   "الثلاثاء",
	time.Wednesday: "الأربعاء",
	time.Thursday:  "الخميس",
	time.Friday:    "الجمعة",
	time.Saturday:  "السبت",
	time.Sunday:    "الأحد",
}

func vapidConfig() (pub, priv, sub, appURL string) {
	pub = strings.TrimSpace(os.Getenv("VAPID_PUBLIC_KEY"))
	priv = strings.TrimSpace(os.Getenv("VAPID_PRIVATE_KEY"))
	sub = strings.TrimSpace(os.Getenv("VAPID_SUBJECT"))
	// webpush-go adds "mailto:" itself. A doubled prefix is an invalid contact, and
	// Apple may refuse such a token, which would silence every iPhone.
	sub = strings.TrimSpace(strings.TrimPrefix(sub, "mailto:"))
	if sub == "" {
		sub = "admin@mawaeidi.online"
	}
	appURL = strings.TrimRight(strings.TrimSpace(os.Getenv("MAWAEIDI_APP_URL")), "/")
	if appURL == "" {
		appURL = "https://mawaeidi.online/"
	} else {
		appURL += "/"
	}
	return
}

func permittedPushHost(endpoint string) bool {
	u, err := url.Parse(endpoint)
	if err != nil || u.Scheme != "https" || u.User != nil || u.Port() != "" {
		return false
	}
	host := strings.ToLower(u.Hostname())
	return strings.HasSuffix(host, ".push.apple.com") ||
		host == "fcm.googleapis.com" ||
		host == "updates.push.services.mozilla.com" ||
		strings.HasSuffix(host, ".notify.windows.com")
}

func handlePushTest(e *core.RequestEvent) error {
	if e.Auth == nil {
		return e.JSON(http.StatusUnauthorized, map[string]any{"message": "Sign in first"})
	}

	var body struct {
		Endpoint string `json:"endpoint"`
	}
	if err := e.BindBody(&body); err != nil {
		return e.JSON(http.StatusBadRequest, map[string]any{"message": "Invalid request"})
	}
	endpoint := strings.TrimSpace(body.Endpoint)
	if endpoint == "" || len(endpoint) > 2048 || !permittedPushHost(endpoint) {
		return e.JSON(http.StatusBadRequest, map[string]any{"message": "Invalid push endpoint"})
	}

	subRec, err := e.App.FindFirstRecordByFilter(
		"mawaeidi_push_subscriptions",
		"user_id = {:uid} && endpoint = {:ep}",
		dbx.Params{"uid": e.Auth.Id, "ep": endpoint},
	)
	if err != nil || subRec == nil {
		return e.JSON(http.StatusNotFound, map[string]any{"message": "Enable notifications on this device first"})
	}

	pub, priv, sub, appURL := vapidConfig()
	if pub == "" || priv == "" {
		return e.JSON(http.StatusInternalServerError, map[string]any{"message": "Missing VAPID configuration"})
	}

	occurrenceAt := time.Now().UTC().Truncate(time.Minute).Format(time.RFC3339)
	existingLog, _ := e.App.FindFirstRecordByFilter(
		"mawaeidi_notification_log",
		"subscription_id = {:sid} && lesson_id = {:lid} && occurrence_at = {:occ} && lead_minutes = 5",
		dbx.Params{"sid": subRec.Id, "lid": testPushLessonID, "occ": occurrenceAt},
	)
	if existingLog != nil {
		return e.JSON(http.StatusTooManyRequests, map[string]any{"message": "Wait one minute before testing again"})
	}

	logCol, err := e.App.FindCollectionByNameOrId("mawaeidi_notification_log")
	if err != nil {
		return e.JSON(http.StatusInternalServerError, map[string]any{"message": "Push test temporarily unavailable"})
	}
	claim := core.NewRecord(logCol)
	claim.Set("subscription_id", subRec.Id)
	claim.Set("lesson_id", testPushLessonID)
	claim.Set("occurrence_at", occurrenceAt)
	claim.Set("lead_minutes", 5)
	claim.Set("status", "pending")
	claim.Set("attempt_count", 1)
	claim.Set("claimed_at", nowISO())
	if err := e.App.Save(claim); err != nil {
		return e.JSON(http.StatusTooManyRequests, map[string]any{"message": "Wait one minute before testing again"})
	}

	payload, _ := json.Marshal(map[string]any{
		"title": "اختبار تنبيهات مواعيدي",
		"body":  "وصل إشعار تجريبي من خادم مواعيدي إلى هاتفك.",
		"url":   appURL,
		"tag":   fmt.Sprintf("mawaeidi-push-test-%d", time.Now().UnixMilli()),
	})

	resp, sendErr := webpush.SendNotification(payload, &webpush.Subscription{
		Endpoint: subRec.GetString("endpoint"),
		Keys: webpush.Keys{
			P256dh: subRec.GetString("p256dh"),
			Auth:   subRec.GetString("auth_key"),
		},
	}, &webpush.Options{
		Subscriber:      sub,
		VAPIDPublicKey:  pub,
		VAPIDPrivateKey: priv,
		TTL:             120,
		Urgency:         webpush.UrgencyHigh,
	})
	if resp != nil && resp.Body != nil {
		_ = resp.Body.Close()
	}

	if sendErr != nil || (resp != nil && resp.StatusCode >= 400) {
		statusCode := 0
		errMsg := ""
		if resp != nil {
			statusCode = resp.StatusCode
		}
		if sendErr != nil {
			errMsg = sendErr.Error()
		} else {
			errMsg = fmt.Sprintf("push provider status %d", statusCode)
		}
		if len(errMsg) > 1000 {
			errMsg = errMsg[:1000]
		}
		claim.Set("status", "failed")
		claim.Set("last_error", errMsg)
		_ = e.App.Save(claim)

		if statusCode == http.StatusNotFound || statusCode == http.StatusGone {
			_ = e.App.Delete(subRec)
			return e.JSON(http.StatusGone, map[string]any{"message": "Subscription expired; enable notifications again"})
		}
		return e.JSON(http.StatusBadGateway, map[string]any{"message": "Unable to deliver test notification"})
	}

	claim.Set("status", "sent")
	claim.Set("sent_at", nowISO())
	claim.Set("last_error", "")
	_ = e.App.Save(claim)
	return e.JSON(http.StatusOK, map[string]any{"message": "Push accepted by the provider"})
}

func registerReminderCron(app core.App) {
	app.Cron().MustAdd("mawaeidi-reminders", "* * * * *", func() {
		runReminderTick(app)
	})
}

func runReminderTick(app core.App) {
	pub, priv, sub, appURL := vapidConfig()
	if pub == "" || priv == "" {
		return
	}

	subs, err := app.FindAllRecords("mawaeidi_push_subscriptions")
	if err != nil || len(subs) == 0 {
		return
	}

	userSet := make(map[string]struct{})
	for _, s := range subs {
		userSet[s.GetString("user_id")] = struct{}{}
	}
	lessonsByUser := make(map[string][]map[string]any)
	for uid := range userSet {
		rec, err := app.FindFirstRecordByFilter("mawaeidi_data", "user_id = {:uid}", dbx.Params{"uid": uid})
		if err != nil || rec == nil {
			continue
		}
		arr, _, err := parseJSONArray(rec.Get("lessons"))
		if err == nil {
			lessonsByUser[uid] = arr
		}
	}

	baseMinute := time.Now().UTC().Truncate(time.Minute)
	retryStart := baseMinute.Add(-2 * time.Minute)
	windowEnd := time.Now().UTC()

	allEvents, _ := app.FindAllRecords("mawaeidi_events")
	eventsByUser := make(map[string][]eventReminderItem)
	cairoLoc, err := time.LoadLocation("Africa/Cairo")
	if err != nil {
		cairoLoc = time.FixedZone("Cairo", 2*3600)
	}
	for _, ev := range allEvents {
		startsAtStr := strings.TrimSpace(ev.GetString("starts_at"))
		startsAt, err := time.Parse(time.RFC3339Nano, startsAtStr)
		if err != nil {
			startsAt, err = time.Parse(time.RFC3339, startsAtStr)
		}
		if err != nil {
			continue
		}
		var leads []int
		_ = ev.UnmarshalJSONField("reminder_leads", &leads)
		if len(leads) == 0 {
			continue
		}
		for _, lead := range []int{1440, 60, 0} {
			if !containsInt(leads, lead) {
				continue
			}
			minStart := retryStart.Add(time.Duration(lead) * time.Minute)
			maxStart := windowEnd.Add(time.Duration(lead) * time.Minute)
			if !startsAt.Before(minStart) && !startsAt.After(maxStart) {
				uid := ev.GetString("user_id")
				eventsByUser[uid] = append(eventsByUser[uid], eventReminderItem{
					ID:       ev.Id,
					Title:    ev.GetString("title"),
					StartsAt: startsAt,
					Lead:     lead,
				})
			}
		}
	}

	for _, subRec := range subs {
		uid := subRec.GetString("user_id")
		subLost := false

		// 1. One-time events
		for _, ev := range eventsByUser[uid] {
			eventKey := "event:" + ev.ID
			claim := claimReminder(app, subRec.Id, eventKey, ev.StartsAt, ev.Lead)
			if claim == nil {
				continue
			}
			local := timePartsForZone(ev.StartsAt, cairoLoc)
			title := "حان وقت الموعد"
			if ev.Lead == 1440 {
				title = "موعد بعد يوم"
			} else if ev.Lead == 60 {
				title = "موعد بعد ساعة"
			}
			ttl := ev.Lead * 60
			if ttl < 120 {
				ttl = 120
			}
			payload, _ := json.Marshal(map[string]any{
				"title":     title,
				"body":      fmt.Sprintf("%s · %s", ev.Title, displayArabicTime(local.timeStr)),
				"url":       appURL,
				"timestamp": ev.StartsAt.UnixMilli(),
				"tag":       fmt.Sprintf("mawaeidi-%s-%s-%d", eventKey, ev.StartsAt.UTC().Format(time.RFC3339), ev.Lead),
			})
			statusCode, sendErr := deliverWebPush(subRec, payload, ttl, pub, priv, sub)
			if sendErr == nil {
				markClaimSent(app, claim)
			} else if statusCode == 404 || statusCode == 410 {
				_ = app.Delete(subRec)
				subLost = true
				break
			} else {
				markClaimFailed(app, claim, sendErr)
			}
		}
		if subLost {
			continue
		}

		// 2. Recurring, one-off and rescheduled lessons
		var listLeads []int
		_ = subRec.UnmarshalJSONField("lead_minutes_list", &listLeads)
		var singleLead []int
		// An empty number column reads as 0, which would otherwise look like a real "at the start" lead.
		if lead := subRec.GetInt("lead_minutes"); lead > 0 {
			singleLead = []int{lead}
		}
		defaultLeads := normalizeLeads(listLeads, singleLead)
		userLessons := lessonsByUser[uid]
		tzName := strings.TrimSpace(subRec.GetString("timezone"))
		if tzName == "" {
			tzName = "UTC"
		}
		loc, err := time.LoadLocation(tzName)
		if err != nil {
			loc = time.UTC
		}

		for _, leadMinutes := range leadsInUse(userLessons, defaultLeads) {
			if subLost {
				break
			}
			for delay := 0; delay <= 2; delay++ {
				if subLost {
					break
				}
				occurrenceAt := baseMinute.Add(time.Duration(leadMinutes-delay) * time.Minute)
				local := timePartsForZone(occurrenceAt, loc)
				if local.day == "" || local.date == "" || local.timeStr == "" {
					continue
				}
				matches := matchingLessonsForReminder(userLessons, local.day, local.timeStr, local.date)
				for _, lesson := range matches {
					if !containsInt(lessonReminderLeadsForLesson(lesson, defaultLeads), leadMinutes) {
						continue
					}
					lessonID, _ := lesson["id"].(string)
					if lessonID == "" {
						lessonID = "unknown"
					}
					claim := claimReminder(app, subRec.Id, lessonID, occurrenceAt, leadMinutes)
					if claim == nil {
						continue
					}
					name, _ := lesson["name"].(string)
					name = strings.TrimSpace(name)
					if name == "" {
						name = "حصة"
					}
					platform, _ := lesson["platform"].(string)
					platform = strings.TrimSpace(platform)
					platformSuffix := ""
					if platform != "" {
						platformSuffix = " · " + platform
					}
					remaining := int(occurrenceAt.Sub(baseMinute).Minutes())
					if remaining < 0 {
						remaining = 0
					}
					title := lessonReminderTitle(remaining)
					ttl := remaining * 60
					if ttl < 120 {
						ttl = 120
					}
					payload, _ := json.Marshal(map[string]any{
						"title":     title,
						"body":      fmt.Sprintf("%s%s · %s%s", name, lessonDetailsSuffix(lesson, local.day, local.timeStr, local.date), displayArabicTime(local.timeStr), platformSuffix),
						"url":       appURL,
						"timestamp": occurrenceAt.UnixMilli(),
						"tag":       fmt.Sprintf("mawaeidi-%s-%s-%d", lessonID, occurrenceAt.UTC().Format(time.RFC3339), leadMinutes),
					})
					statusCode, sendErr := deliverWebPush(subRec, payload, ttl, pub, priv, sub)
					if sendErr == nil {
						markClaimSent(app, claim)
					} else if statusCode == 404 || statusCode == 410 {
						_ = app.Delete(subRec)
						subLost = true
						break
					} else {
						markClaimFailed(app, claim, sendErr)
					}
				}
			}
		}

		// 3. «الحصة دي اتاخدت؟» after each lesson, and in the evening for the ones left
		if !subLost && subRec.GetString("ask_mode") == askModeOn {
			sendQuestions(app, subRec, userLessons, windowEnd, loc, appURL, func(payload []byte, ttl int) (int, error) {
				return deliverWebPush(subRec, payload, ttl, pub, priv, sub)
			})
		}
	}

	cutoff := baseMinute.Add(-40 * 24 * time.Hour).Format(time.RFC3339)
	_, _ = app.DB().NewQuery("DELETE FROM mawaeidi_notification_log WHERE claimed_at < {:cutoff}").
		Bind(dbx.Params{"cutoff": cutoff}).Execute()
}

type eventReminderItem struct {
	ID       string
	Title    string
	StartsAt time.Time
	Lead     int
}

type localParts struct {
	day     string
	date    string
	timeStr string
}

func timePartsForZone(t time.Time, loc *time.Location) localParts {
	lt := t.In(loc)
	return localParts{
		day:     weekdayArabic[lt.Weekday()],
		date:    lt.Format("2006-01-02"),
		timeStr: lt.Format("15:04"),
	}
}

func displayArabicTime(hhmm string) string {
	parts := strings.Split(hhmm, ":")
	if len(parts) != 2 {
		return hhmm
	}
	h, _ := strconv.Atoi(parts[0])
	m, _ := strconv.Atoi(parts[1])
	suffix := "ص"
	if h >= 12 {
		suffix = "م"
	}
	h12 := h % 12
	if h12 == 0 {
		h12 = 12
	}
	return fmt.Sprintf("%d:%02d %s", h12, m, suffix)
}

func normalizeLeads(values []int, fallback []int) []int {
	if len(values) == 0 {
		values = fallback
	}
	if len(values) == 0 {
		values = defaultReminderLeads
	}
	seen := make(map[int]struct{})
	var out []int
	for _, v := range values {
		if v < 0 || v > maxReminderLead {
			continue
		}
		if _, ok := seen[v]; !ok {
			seen[v] = struct{}{}
			out = append(out, v)
		}
	}
	if len(out) == 0 && len(fallback) > 0 {
		return normalizeLeads(fallback, defaultReminderLeads)
	}
	if len(out) == 0 {
		out = append([]int{}, defaultReminderLeads...)
	}
	sort.Sort(sort.Reverse(sort.IntSlice(out)))
	if len(out) > maxReminderLeads {
		out = out[:maxReminderLeads]
	}
	return out
}

func lessonReminderLeadsForLesson(lesson map[string]any, deviceDefaults []int) []int {
	mode, _ := lesson["reminderMode"].(string)
	if mode == "off" {
		return nil
	}
	if mode == "custom" {
		raw, _ := lesson["reminderLeads"].([]any)
		var custom []int
		for _, item := range raw {
			switch n := item.(type) {
			case float64:
				custom = append(custom, int(n))
			case int:
				custom = append(custom, n)
			}
		}
		return normalizeLeads(custom, []int{15})
	}
	return normalizeLeads(deviceDefaults, defaultReminderLeads)
}

// leadsInUse lists every lead this device can need: its own defaults plus the ones set on single lessons.
func leadsInUse(lessons []map[string]any, deviceDefaults []int) []int {
	out := append([]int{}, deviceDefaults...)
	for _, lesson := range lessons {
		for _, lead := range lessonReminderLeadsForLesson(lesson, deviceDefaults) {
			if !containsInt(out, lead) {
				out = append(out, lead)
			}
		}
	}
	sort.Ints(out)
	return out
}

func lessonReminderTitle(remaining int) string {
	if remaining <= 0 {
		return "موعد الحصة الآن"
	}
	// Late retries of the one-day reminder still read as "a day".
	if remaining >= maxReminderLead-2 {
		return "حصة بعد يوم"
	}
	hours, minutes := remaining/60, remaining%60
	var parts []string
	switch {
	case hours == 1:
		parts = append(parts, "ساعة")
	case hours == 2:
		parts = append(parts, "ساعتين")
	case hours >= 3 && hours <= 10:
		parts = append(parts, fmt.Sprintf("%d ساعات", hours))
	case hours > 10:
		parts = append(parts, fmt.Sprintf("%d ساعة", hours))
	}
	switch {
	case minutes == 1:
		parts = append(parts, "دقيقة")
	case minutes == 2:
		parts = append(parts, "دقيقتين")
	case minutes >= 3 && minutes <= 10:
		parts = append(parts, fmt.Sprintf("%d دقائق", minutes))
	case minutes > 10:
		parts = append(parts, fmt.Sprintf("%d دقيقة", minutes))
	}
	return "حصة بعد " + strings.Join(parts, " و")
}

// lessonDetailsSuffix adds the subject and teacher of this very session: a weekly slot can carry
// its own, and a moved session keeps the ones of the slot it came from.
func lessonDetailsSuffix(lesson map[string]any, day, hhmm, date string) string {
	records, _ := lesson["sessionRecords"].([]any)
	schedules, _ := lesson["schedules"].([]any)
	previous, _ := lesson["pastSchedules"].([]any)
	slots := append(append([]any{}, schedules...), previous...)
	find := func(day, hhmm, date string) map[string]any {
		for _, s := range slots {
			sm, ok := s.(map[string]any)
			if !ok || sm["day"] != day || sm["time"] != hhmm {
				continue
			}
			from, _ := sm["from"].(string)
			until, _ := sm["until"].(string)
			if (from == "" || from <= date) && (until == "" || date < until) {
				return sm
			}
		}
		return nil
	}
	slot := find(day, hhmm, date)
	if slot == nil {
		for _, r := range records {
			rm, ok := r.(map[string]any)
			if !ok || rm["kind"] != "replacement" || rm["date"] != date || rm["time"] != hhmm {
				continue
			}
			sourceDate, _ := rm["sourceDate"].(string)
			sourceTime, _ := rm["sourceTime"].(string)
			if at, err := time.Parse("2006-01-02", sourceDate); err == nil {
				slot = find(weekdayArabic[at.Weekday()], sourceTime, sourceDate)
			}
			break
		}
	}
	suffix := ""
	for _, key := range []string{"subject", "teacher"} {
		perSlot := false
		for _, s := range slots {
			if sm, ok := s.(map[string]any); ok {
				if v, _ := sm[key].(string); strings.TrimSpace(v) != "" {
					perSlot = true
				}
			}
		}
		value, _ := slot[key].(string)
		if !perSlot {
			value, _ = lesson[key].(string)
		}
		value = strings.TrimSpace(value)
		if value == "" {
			continue
		}
		if key == "teacher" {
			value = "مع " + value
		}
		suffix += " · " + value
	}
	return suffix
}

func reminderStatusIsActive(status any) bool {
	s, _ := status.(string)
	return s != "completed" && s != "cancelled_unpaid" && s != "cancelled_counted" && s != "rescheduled"
}

// lessonPausedOn: the lesson is paused (its student is «واقف») on this date.
// pauses = [{from, to}], an empty "to" means still paused.
func lessonPausedOn(lesson map[string]any, date, hhmm string) bool {
	if date == "" {
		return false
	}
	pauses, _ := lesson["pauses"].([]any)
	for _, p := range pauses {
		pm, ok := p.(map[string]any)
		if !ok {
			continue
		}
		from, _ := pm["from"].(string)
		to, _ := pm["to"].(string)
		start, _ := pm["fromTime"].(string)
		end, _ := pm["toTime"].(string)
		if from != "" && (from < date || from == date && hhmm >= start) && (to == "" || date < to || date == to && (end == "" || hhmm < end)) {
			return true
		}
	}
	return false
}

func matchingLessonsForReminder(lessons []map[string]any, day, hhmm, date string) []map[string]any {
	var out []map[string]any
	for _, lesson := range lessons {
		if lessonPausedOn(lesson, date, hhmm) {
			continue
		}
		schedules, _ := lesson["schedules"].([]any)
		previous, _ := lesson["pastSchedules"].([]any)
		schedules = append(schedules, previous...)
		records, _ := lesson["sessionRecords"].([]any)

		scheduled := false
		if single, ok := lesson["singleSession"].(map[string]any); ok {
			scheduled = date != "" && single["date"] == date && single["time"] == hhmm
		} else {
			for _, s := range schedules {
				sm, ok := s.(map[string]any)
				from, _ := sm["from"].(string)
				until, _ := sm["until"].(string)
				if ok && sm["day"] == day && sm["time"] == hhmm && (from == "" || from <= date) && (until == "" || date < until) {
					scheduled = true
					break
				}
			}
		}

		baseActive := scheduled
		if scheduled && date != "" {
			for _, r := range records {
				rm, ok := r.(map[string]any)
				if !ok {
					continue
				}
				if rm["kind"] != "replacement" && rm["date"] == date && rm["time"] == hhmm {
					baseActive = reminderStatusIsActive(rm["status"])
					break
				}
			}
		}

		replacementActive := false
		if date != "" {
			for _, r := range records {
				rm, ok := r.(map[string]any)
				if !ok {
					continue
				}
				if rm["kind"] == "replacement" && rm["date"] == date && rm["time"] == hhmm && reminderStatusIsActive(rm["status"]) {
					replacementActive = true
					break
				}
			}
		}

		if baseActive || replacementActive {
			out = append(out, lesson)
		}
	}
	return out
}

func containsInt(slice []int, target int) bool {
	for _, v := range slice {
		if v == target {
			return true
		}
	}
	return false
}

func claimReminder(app core.App, subID, lessonID string, occ time.Time, lead int) *core.Record {
	occStr := occ.UTC().Format(time.RFC3339)
	existing, _ := app.FindFirstRecordByFilter(
		"mawaeidi_notification_log",
		"subscription_id = {:sid} && lesson_id = {:lid} && occurrence_at = {:occ} && lead_minutes = {:lead}",
		dbx.Params{"sid": subID, "lid": lessonID, "occ": occStr, "lead": lead},
	)
	if existing != nil {
		status := existing.GetString("status")
		canRetry := status == "failed" && existing.GetInt("attempt_count") < maxPushAttempts
		if status == "pending" {
			if claimed, err := time.Parse(time.RFC3339Nano, existing.GetString("claimed_at")); err == nil && time.Since(claimed) > 3*time.Minute {
				canRetry = true
			}
		}
		if !canRetry {
			return nil
		}
		existing.Set("status", "pending")
		existing.Set("attempt_count", existing.GetInt("attempt_count")+1)
		existing.Set("claimed_at", nowISO())
		existing.Set("sent_at", "")
		existing.Set("last_error", "")
		if err := app.Save(existing); err != nil {
			return nil
		}
		return existing
	}

	col, err := app.FindCollectionByNameOrId("mawaeidi_notification_log")
	if err != nil {
		return nil
	}
	rec := core.NewRecord(col)
	rec.Set("subscription_id", subID)
	rec.Set("lesson_id", lessonID)
	rec.Set("occurrence_at", occStr)
	rec.Set("lead_minutes", lead)
	rec.Set("status", "pending")
	rec.Set("attempt_count", 1)
	rec.Set("claimed_at", nowISO())
	if err := app.Save(rec); err != nil {
		return nil
	}
	return rec
}

func deliverWebPush(subRec *core.Record, payload []byte, ttl int, pub, priv, sub string) (int, error) {
	resp, err := webpush.SendNotification(payload, &webpush.Subscription{
		Endpoint: subRec.GetString("endpoint"),
		Keys: webpush.Keys{
			P256dh: subRec.GetString("p256dh"),
			Auth:   subRec.GetString("auth_key"),
		},
	}, &webpush.Options{
		Subscriber:      sub,
		VAPIDPublicKey:  pub,
		VAPIDPrivateKey: priv,
		TTL:             ttl,
		Urgency:         webpush.UrgencyHigh,
	})
	statusCode := 0
	if resp != nil {
		statusCode = resp.StatusCode
		if resp.Body != nil {
			_ = resp.Body.Close()
		}
	}
	if err != nil {
		log.Printf("webpush error (status=%d): %v", statusCode, err)
		return statusCode, err
	}
	if statusCode >= 400 {
		return statusCode, fmt.Errorf("push provider returned status %d", statusCode)
	}
	return statusCode, nil
}

func markClaimSent(app core.App, claim *core.Record) {
	claim.Set("status", "sent")
	claim.Set("sent_at", nowISO())
	claim.Set("last_error", "")
	_ = app.Save(claim)
}

func markClaimFailed(app core.App, claim *core.Record, err error) {
	msg := err.Error()
	if len(msg) > 1000 {
		msg = msg[:1000]
	}
	claim.Set("status", "failed")
	claim.Set("last_error", msg)
	_ = app.Save(claim)
}
