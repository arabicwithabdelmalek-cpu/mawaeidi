package main

import (
	"net/http"
	"testing"
	"time"

	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tests"
)

type viewFixture struct {
	app                        *tests.TestApp
	adminToken, memberToken    string
	adminID, memberID, otherID string
	secondAdminID              string
}

func adminViewTestApp(t testing.TB) viewFixture {
	app, err := tests.NewTestApp()
	if err != nil {
		t.Fatal(err)
	}
	if err := ensureSchema(app); err != nil {
		t.Fatal(err)
	}
	users, err := app.FindCollectionByNameOrId("users")
	if err != nil {
		t.Fatal(err)
	}
	users.MFA.Enabled = false
	if err := app.Save(users); err != nil {
		t.Fatal(err)
	}
	mk := func(email string) *core.Record {
		rec := core.NewRecord(users)
		rec.SetEmail(email)
		rec.SetPassword("view-test-password-1")
		rec.SetVerified(true)
		rec.Set("name", email[:4])
		if err := app.Save(rec); err != nil {
			t.Fatal(err)
		}
		return rec
	}
	admin, member, other, admin2 := mk("boss@example.com"), mk("sara@example.com"), mk("omar@example.com"), mk("boss2@example.com")
	save := func(table string, values map[string]any) {
		col, err := app.FindCollectionByNameOrId(table)
		if err != nil {
			t.Fatal(err)
		}
		rec := core.NewRecord(col)
		for k, v := range values {
			rec.Set(k, v)
		}
		if err := app.Save(rec); err != nil {
			t.Fatal(table, err)
		}
	}
	save("mawaeidi_usage_admins", map[string]any{"user_id": admin.Id})
	save("mawaeidi_usage_admins", map[string]any{"user_id": admin2.Id})
	save("mawaeidi_data", map[string]any{"user_id": member.Id, "lessons": `[{"id":"l1","name":"ليلى"}]`})
	save("mawaeidi_data", map[string]any{"user_id": other.Id, "lessons": `[{"id":"l2","name":"عمر"}]`})
	at, _ := token(t, admin)
	mt, _ := token(t, member)
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		registerRoutes(e)
		return e.Next()
	})
	return viewFixture{app: app, adminToken: at, memberToken: mt, adminID: admin.Id, memberID: member.Id, otherID: other.Id, secondAdminID: admin2.Id}
}

func token(t testing.TB, rec *core.Record) (string, error) {
	tok, err := rec.NewAuthToken()
	if err != nil {
		t.Fatal(err)
	}
	return tok, nil
}

func audit(t testing.TB, app core.App, actor, target string, at time.Time) {
	col, err := app.FindCollectionByNameOrId("mawaeidi_admin_support_audit")
	if err != nil {
		t.Fatal(err)
	}
	rec := core.NewRecord(col)
	rec.Set("actor_user_id", actor)
	rec.Set("target_user_id", target)
	rec.Set("reason", "معاينة إدارية للاختبار")
	rec.Set("event_type", "readonly_preview")
	rec.Set("created_at", at.UTC().Format(time.RFC3339Nano))
	if err := app.Save(rec); err != nil {
		t.Fatal(err)
	}
}

func TestAdminViewReadsOnlyTheTargetsRows(t *testing.T) {
	f := adminViewTestApp(t)
	defer f.app.Cleanup()
	run := func(s tests.ApiScenario) {
		s.Method = http.MethodGet
		s.TestAppFactory = func(testing.TB) *tests.TestApp { return f.app }
		s.DisableTestAppCleanup = true
		s.Test(t)
	}
	recordsURL := "/api/mawaeidi/admin/view/" + f.memberID + "/records/mawaeidi_data"

	run(tests.ApiScenario{
		Name: "no audited preview yet", URL: recordsURL,
		Headers:         map[string]string{"Authorization": f.adminToken},
		ExpectedStatus:  403,
		ExpectedContent: []string{`"code":"preview_expired"`},
	})
	audit(t, f.app, f.adminID, f.memberID, time.Now().Add(-13*time.Hour))
	run(tests.ApiScenario{
		Name: "an old preview does not count", URL: recordsURL,
		Headers:         map[string]string{"Authorization": f.adminToken},
		ExpectedStatus:  403,
		ExpectedContent: []string{`"code":"preview_expired"`},
	})
	audit(t, f.app, f.adminID, f.memberID, time.Now().Add(-time.Minute))
	run(tests.ApiScenario{
		Name: "member cannot use it", URL: recordsURL,
		Headers:         map[string]string{"Authorization": f.memberToken},
		ExpectedStatus:  403,
		ExpectedContent: []string{`"code":"admin_only"`},
	})
	run(tests.ApiScenario{
		Name: "admin reads the member's lessons", URL: recordsURL,
		Headers:            map[string]string{"Authorization": f.adminToken},
		ExpectedStatus:     200,
		ExpectedContent:    []string{"ليلى"},
		NotExpectedContent: []string{"عمر"},
	})
	run(tests.ApiScenario{
		Name: "a filter cannot reach another account", URL: recordsURL + "?filter=" + "user_id%20%3D%20%22" + f.otherID + "%22%20%7C%7C%20user_id%20!%3D%20%22%22",
		Headers:            map[string]string{"Authorization": f.adminToken},
		ExpectedStatus:     200,
		NotExpectedContent: []string{"عمر"},
	})
	run(tests.ApiScenario{
		Name: "tables outside the app's data answer empty", URL: "/api/mawaeidi/admin/view/" + f.memberID + "/records/mawaeidi_usage_admins",
		Headers:         map[string]string{"Authorization": f.adminToken},
		ExpectedStatus:  200,
		ExpectedContent: []string{`"items":[]`},
	})
	run(tests.ApiScenario{
		Name: "the target's profile", URL: "/api/mawaeidi/admin/view/" + f.memberID,
		Headers:         map[string]string{"Authorization": f.adminToken},
		ExpectedStatus:  200,
		ExpectedContent: []string{`"email":"sara@example.com"`},
	})
	run(tests.ApiScenario{
		Name: "other administrators stay closed", URL: "/api/mawaeidi/admin/view/" + f.secondAdminID + "/records/mawaeidi_data",
		Headers:         map[string]string{"Authorization": f.adminToken},
		ExpectedStatus:  403,
		ExpectedContent: []string{`"code":"other_admin_protected"`},
	})
}
