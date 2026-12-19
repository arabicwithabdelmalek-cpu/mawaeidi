package main

import (
	"net/http"
	"strings"
	"testing"

	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tests"
)

func changePasswordTestApp(t testing.TB) (*tests.TestApp, string) {
	app := loginLockTestApp(t)
	rec, err := app.FindAuthRecordByEmail("users", "lock@example.com")
	if err != nil {
		t.Fatal(err)
	}
	token, err := rec.NewAuthToken()
	if err != nil {
		t.Fatal(err)
	}
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		registerRoutes(e)
		return e.Next()
	})
	return app, token
}

func TestChangePasswordNeedsCurrentPassword(t *testing.T) {
	signInLimiter = newLoginLimiter()
	t.Cleanup(func() { signInLimiter = newLoginLimiter() })

	shared, token := changePasswordTestApp(t)
	defer shared.Cleanup()
	run := func(s tests.ApiScenario) {
		s.Method = http.MethodPost
		s.URL = "/api/mawaeidi/auth/change-password"
		s.Headers = map[string]string{"Authorization": token}
		s.TestAppFactory = func(testing.TB) *tests.TestApp { return shared }
		s.DisableTestAppCleanup = true
		s.Test(t)
	}
	run(tests.ApiScenario{
		Name:            "missing current password is refused",
		Body:            strings.NewReader(`{"password":"brand-new-pass-1"}`),
		ExpectedStatus:  400,
		ExpectedContent: []string{`"code":"current_password_required"`},
	})
	run(tests.ApiScenario{
		Name:            "wrong current password is refused",
		Body:            strings.NewReader(`{"current_password":"nope-nope-nope","password":"brand-new-pass-1"}`),
		ExpectedStatus:  400,
		ExpectedContent: []string{`"code":"wrong_current_password"`},
	})
	run(tests.ApiScenario{
		Name:            "right current password changes it",
		Body:            strings.NewReader(`{"current_password":"correct-password-1","password":"brand-new-pass-1"}`),
		ExpectedStatus:  200,
		ExpectedContent: []string{`"ok":true`},
	})
	rec, err := shared.FindAuthRecordByEmail("users", "lock@example.com")
	if err != nil {
		t.Fatal(err)
	}
	if !rec.ValidatePassword("brand-new-pass-1") || rec.ValidatePassword("correct-password-1") {
		t.Fatal("password should now be the new one only")
	}
	if signInLimiter.lockedFor("lock@example.com") != 0 {
		t.Fatal("a successful change should leave no lock")
	}
}

func TestChangePasswordWrongGuessesLock(t *testing.T) {
	signInLimiter = newLoginLimiter()
	t.Cleanup(func() { signInLimiter = newLoginLimiter() })

	shared, token := changePasswordTestApp(t)
	defer shared.Cleanup()
	for i := 1; i <= loginMaxFailures; i++ {
		want := 400
		content := `"code":"wrong_current_password"`
		if i == loginMaxFailures {
			want = 429
			content = `"code":"too_many_attempts"`
		}
		s := tests.ApiScenario{
			Name:                  "guess " + string(rune('0'+i)),
			Method:                http.MethodPost,
			URL:                   "/api/mawaeidi/auth/change-password",
			Headers:               map[string]string{"Authorization": token},
			Body:                  strings.NewReader(`{"current_password":"guess-guess-guess","password":"brand-new-pass-1"}`),
			ExpectedStatus:        want,
			ExpectedContent:       []string{content},
			TestAppFactory:        func(testing.TB) *tests.TestApp { return shared },
			DisableTestAppCleanup: true,
		}
		s.Test(t)
	}
	locked := tests.ApiScenario{
		Name:                  "right password still refused while locked",
		Method:                http.MethodPost,
		URL:                   "/api/mawaeidi/auth/change-password",
		Headers:               map[string]string{"Authorization": token},
		Body:                  strings.NewReader(`{"current_password":"correct-password-1","password":"brand-new-pass-1"}`),
		ExpectedStatus:        429,
		ExpectedContent:       []string{`"code":"too_many_attempts"`},
		TestAppFactory:        func(testing.TB) *tests.TestApp { return shared },
		DisableTestAppCleanup: true,
	}
	locked.Test(t)
}
