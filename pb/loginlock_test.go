package main

import (
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tests"
)

func TestLoginLimiterLocksAfterFiveFailures(t *testing.T) {
	now := time.Date(2026, 12, 17, 10, 0, 0, 0, time.UTC)
	l := newLoginLimiter()
	l.now = func() time.Time { return now }

	for i := 1; i < loginMaxFailures; i++ {
		if wait := l.failed("Teacher@Example.com "); wait != 0 {
			t.Fatalf("failure %d locked too early", i)
		}
	}
	if l.lockedFor("teacher@example.com") != 0 {
		t.Fatal("should not be locked before the fifth failure")
	}
	if wait := l.failed("teacher@example.com"); wait != loginLockDuration {
		t.Fatalf("fifth failure should lock for %v, got %v", loginLockDuration, wait)
	}
	if l.lockedFor("TEACHER@example.com") == 0 {
		t.Fatal("identity should be locked, case-insensitively")
	}
	if l.lockedFor("other@example.com") != 0 {
		t.Fatal("other accounts must not be affected")
	}

	now = now.Add(loginLockDuration + time.Second)
	if l.lockedFor("teacher@example.com") != 0 {
		t.Fatal("lock should end after 15 minutes")
	}
	if wait := l.failed("teacher@example.com"); wait != 0 {
		t.Fatal("count should restart after the lock ends")
	}
}

func TestLoginLimiterOldFailuresExpireAndClearWorks(t *testing.T) {
	now := time.Date(2026, 12, 17, 10, 0, 0, 0, time.UTC)
	l := newLoginLimiter()
	l.now = func() time.Time { return now }
	for i := 0; i < loginMaxFailures-1; i++ {
		l.failed("a@example.com")
	}
	now = now.Add(loginFailureWindow + time.Minute)
	if wait := l.failed("a@example.com"); wait != 0 {
		t.Fatal("failures older than the window should not count")
	}
	for i := 0; i < loginMaxFailures; i++ {
		l.failed("b@example.com")
	}
	l.clear("B@example.com")
	if l.lockedFor("b@example.com") != 0 {
		t.Fatal("clear should remove the lock")
	}
}

func loginLockTestApp(t testing.TB) *tests.TestApp {
	app, err := tests.NewTestApp()
	if err != nil {
		t.Fatal(err)
	}
	if err := ensureUsersCollection(app); err != nil {
		t.Fatal(err)
	}
	col, err := app.FindCollectionByNameOrId("users")
	if err != nil {
		t.Fatal(err)
	}
	// The bundled test data turns MFA on for "users"; the live server does not.
	col.MFA.Enabled = false
	if err := app.Save(col); err != nil {
		t.Fatal(err)
	}
	rec := core.NewRecord(col)
	rec.SetEmail("lock@example.com")
	rec.SetPassword("correct-password-1")
	rec.SetVerified(true)
	if err := app.Save(rec); err != nil {
		t.Fatal(err)
	}
	registerLoginLock(app)
	return app
}

func TestSignInLockOverHTTP(t *testing.T) {
	signInLimiter = newLoginLimiter()
	t.Cleanup(func() { signInLimiter = newLoginLimiter() })

	body := func(pw string) *strings.Reader {
		return strings.NewReader(`{"identity":"lock@example.com","password":"` + pw + `"}`)
	}
	var scenarios []tests.ApiScenario
	for i := 1; i < loginMaxFailures; i++ {
		scenarios = append(scenarios, tests.ApiScenario{
			Name:            "wrong password " + string(rune('0'+i)),
			Method:          http.MethodPost,
			URL:             "/api/collections/users/auth-with-password",
			Body:            body("wrong-password"),
			ExpectedStatus:  400,
			ExpectedContent: []string{`"data":{}`},
		})
	}
	scenarios = append(scenarios,
		tests.ApiScenario{
			Name:            "fifth wrong password locks",
			Method:          http.MethodPost,
			URL:             "/api/collections/users/auth-with-password",
			Body:            body("wrong-password"),
			ExpectedStatus:  429,
			ExpectedContent: []string{`"code":"too_many_attempts"`, `"retry_minutes":15`},
		},
		tests.ApiScenario{
			Name:            "correct password still refused while locked",
			Method:          http.MethodPost,
			URL:             "/api/collections/users/auth-with-password",
			Body:            body("correct-password-1"),
			ExpectedStatus:  429,
			ExpectedContent: []string{`"code":"too_many_attempts"`},
		},
	)
	// All scenarios share one limiter and one app so the count carries over.
	shared := loginLockTestApp(t)
	defer shared.Cleanup()
	for _, s := range scenarios {
		s.TestAppFactory = func(testing.TB) *tests.TestApp { return shared }
		s.DisableTestAppCleanup = true
		s.Test(t)
	}

	signInLimiter.clear("lock@example.com")
	ok := tests.ApiScenario{
		Name:                  "after reset the correct password works",
		Method:                http.MethodPost,
		URL:                   "/api/collections/users/auth-with-password",
		Body:                  body("correct-password-1"),
		ExpectedStatus:        200,
		ExpectedContent:       []string{`"token":`},
		TestAppFactory:        func(testing.TB) *tests.TestApp { return shared },
		DisableTestAppCleanup: true,
	}
	ok.Test(t)
}

func TestPasswordResetClearsSignInLock(t *testing.T) {
	signInLimiter = newLoginLimiter()
	t.Cleanup(func() { signInLimiter = newLoginLimiter() })
	app := loginLockTestApp(t)
	defer app.Cleanup()

	for i := 0; i < loginMaxFailures; i++ {
		signInLimiter.failed("lock@example.com")
	}
	rec, err := app.FindAuthRecordByEmail("users", "lock@example.com")
	if err != nil {
		t.Fatal(err)
	}
	token, err := rec.NewPasswordResetToken()
	if err != nil {
		t.Fatal(err)
	}
	s := tests.ApiScenario{
		Name:                  "reset with «نسيت كلمة المرور»",
		Method:                http.MethodPost,
		URL:                   "/api/collections/users/confirm-password-reset",
		Body:                  strings.NewReader(`{"token":"` + token + `","password":"brand-new-pass-2","passwordConfirm":"brand-new-pass-2"}`),
		ExpectedStatus:        204,
		TestAppFactory:        func(testing.TB) *tests.TestApp { return app },
		DisableTestAppCleanup: true,
	}
	s.Test(t)
	if signInLimiter.lockedFor("lock@example.com") != 0 {
		t.Fatal("a completed password reset should clear the lock")
	}
}

func TestSignInLockSurvivesRestart(t *testing.T) {
	signInLimiter = newLoginLimiter()
	t.Cleanup(func() { signInLimiter = newLoginLimiter() })
	app := loginLockTestApp(t)
	defer app.Cleanup()

	for i := 0; i < loginMaxFailures; i++ {
		signInLimiter.failed("Lock@Example.com")
	}
	if signInLimiter.lockedFor("lock@example.com") == 0 {
		t.Fatal("should be locked before the restart")
	}

	// A fresh limiter is what the server has after a restart.
	restarted := newLoginLimiter()
	if err := attachLoginStore(app, restarted); err != nil {
		t.Fatal(err)
	}
	if restarted.lockedFor("lock@example.com") == 0 {
		t.Fatal("the lock should come back after a restart")
	}

	restarted.clear("lock@example.com")
	again := newLoginLimiter()
	if err := attachLoginStore(app, again); err != nil {
		t.Fatal(err)
	}
	if again.lockedFor("lock@example.com") != 0 {
		t.Fatal("a cleared lock must stay cleared after a restart")
	}
}

func TestExpiredSavedLocksAreDropped(t *testing.T) {
	signInLimiter = newLoginLimiter()
	t.Cleanup(func() { signInLimiter = newLoginLimiter() })
	app := loginLockTestApp(t)
	defer app.Cleanup()

	past := time.Now().Add(-2 * loginLockDuration)
	signInLimiter.now = func() time.Time { return past }
	for i := 0; i < loginMaxFailures; i++ {
		signInLimiter.failed("old@example.com")
	}
	restarted := newLoginLimiter()
	if err := attachLoginStore(app, restarted); err != nil {
		t.Fatal(err)
	}
	if restarted.lockedFor("old@example.com") != 0 {
		t.Fatal("a lock that already ended should not come back")
	}
	var n int
	if err := app.DB().NewQuery("SELECT COUNT(*) FROM " + loginLockTable).Row(&n); err != nil {
		t.Fatal(err)
	}
	if n != 0 {
		t.Fatalf("expired rows should be removed, found %d", n)
	}
}
