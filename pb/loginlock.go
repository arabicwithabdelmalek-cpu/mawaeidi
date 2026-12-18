package main

import (
	"log"
	"math"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

// Wrong-password lock: after loginMaxFailures wrong passwords for the same
// e-mail, sign-in for that e-mail is refused for loginLockDuration. A correct
// sign-in clears the count; a completed password reset or a password change
// also clears the lock, so «نسيت كلمة المرور» always gets the owner back in.
const (
	loginMaxFailures  = 5
	loginLockDuration = 15 * time.Minute
	// Failures older than this window no longer count toward the lock.
	loginFailureWindow = 15 * time.Minute
)

type loginAttempt struct {
	failures    int
	firstFailed time.Time
	lockedUntil time.Time
}

// loginStore keeps the counts on disk so a server restart doesn't wipe an
// active lock. The in-memory map stays the source of truth while running.
type loginStore interface {
	save(key string, a loginAttempt)
	remove(key string)
}

type loginLimiter struct {
	mu       sync.Mutex
	attempts map[string]*loginAttempt
	now      func() time.Time
	max      int
	lockFor  time.Duration
	window   time.Duration
	store    loginStore
}

func newLoginLimiter() *loginLimiter {
	return &loginLimiter{
		attempts: map[string]*loginAttempt{},
		now:      time.Now,
		max:      loginMaxFailures,
		lockFor:  loginLockDuration,
		window:   loginFailureWindow,
	}
}

func loginKey(identity string) string {
	return strings.ToLower(strings.TrimSpace(identity))
}

// lockedFor reports how long the identity is still locked (0 when it is not).
func (l *loginLimiter) lockedFor(identity string) time.Duration {
	key := loginKey(identity)
	if key == "" {
		return 0
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	a := l.attempts[key]
	if a == nil {
		return 0
	}
	now := l.now()
	if now.Before(a.lockedUntil) {
		return a.lockedUntil.Sub(now)
	}
	return 0
}

// failed records one wrong password and returns the lock duration it started
// (0 when the identity is not locked yet).
func (l *loginLimiter) failed(identity string) time.Duration {
	key := loginKey(identity)
	if key == "" {
		return 0
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	now := l.now()
	l.pruneLocked(now)
	a := l.attempts[key]
	if a == nil || (a.lockedUntil.IsZero() && now.Sub(a.firstFailed) > l.window) || (!a.lockedUntil.IsZero() && !now.Before(a.lockedUntil)) {
		a = &loginAttempt{firstFailed: now}
		l.attempts[key] = a
	}
	a.failures++
	var wait time.Duration
	if a.failures >= l.max {
		a.lockedUntil = now.Add(l.lockFor)
		wait = l.lockFor
	}
	if l.store != nil {
		l.store.save(key, *a)
	}
	return wait
}

func (l *loginLimiter) clear(identity string) {
	key := loginKey(identity)
	if key == "" {
		return
	}
	l.mu.Lock()
	_, had := l.attempts[key]
	delete(l.attempts, key)
	l.mu.Unlock()
	if had && l.store != nil {
		l.store.remove(key)
	}
}

// restore puts back an attempt read from disk, skipping ones that no longer matter.
func (l *loginLimiter) restore(key string, a loginAttempt) {
	key = loginKey(key)
	if key == "" {
		return
	}
	now := l.now()
	if now.After(a.lockedUntil) && now.Sub(a.firstFailed) > l.window {
		return
	}
	l.mu.Lock()
	cp := a
	l.attempts[key] = &cp
	l.mu.Unlock()
}

// pruneLocked drops entries that no longer matter; caller holds l.mu.
func (l *loginLimiter) pruneLocked(now time.Time) {
	if len(l.attempts) < 1000 {
		return
	}
	for k, a := range l.attempts {
		if now.After(a.lockedUntil) && now.Sub(a.firstFailed) > l.window {
			delete(l.attempts, k)
			if l.store != nil {
				l.store.remove(k)
			}
		}
	}
}

var signInLimiter = newLoginLimiter()

func tooManyAttempts(e *core.RequestEvent, wait time.Duration) error {
	minutes := int(math.Ceil(wait.Minutes()))
	if minutes < 1 {
		minutes = 1
	}
	e.Response.Header().Set("Retry-After", strconv.Itoa(int(math.Ceil(wait.Seconds()))))
	return e.JSON(http.StatusTooManyRequests, map[string]any{
		"code":          "too_many_attempts",
		"message":       "too_many_attempts",
		"retry_minutes": minutes,
	})
}

// loginLockTable is a plain SQLite table, not a PocketBase collection, so it
// is never reachable through the REST API.
const loginLockTable = "_mawaeidi_login_locks"

type dbLoginStore struct{ app core.App }

func (s dbLoginStore) save(key string, a loginAttempt) {
	var locked int64
	if !a.lockedUntil.IsZero() {
		locked = a.lockedUntil.UnixMilli()
	}
	_, err := s.app.DB().NewQuery(
		"INSERT INTO " + loginLockTable + " (identity, failures, first_failed, locked_until) VALUES ({:k}, {:f}, {:ff}, {:lu}) " +
			"ON CONFLICT(identity) DO UPDATE SET failures=excluded.failures, first_failed=excluded.first_failed, locked_until=excluded.locked_until",
	).Bind(dbx.Params{"k": key, "f": a.failures, "ff": a.firstFailed.UnixMilli(), "lu": locked}).Execute()
	if err != nil {
		log.Printf("login lock: save failed: %v", err)
	}
}

func (s dbLoginStore) remove(key string) {
	if _, err := s.app.DB().NewQuery("DELETE FROM " + loginLockTable + " WHERE identity={:k}").Bind(dbx.Params{"k": key}).Execute(); err != nil {
		log.Printf("login lock: remove failed: %v", err)
	}
}

// attachLoginStore creates the table if needed, loads saved counts into the
// limiter and makes the limiter write new ones to disk.
func attachLoginStore(app core.App, l *loginLimiter) error {
	if _, err := app.DB().NewQuery(
		"CREATE TABLE IF NOT EXISTS " + loginLockTable + " (identity TEXT PRIMARY KEY NOT NULL, failures INTEGER NOT NULL DEFAULT 0, first_failed INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0)",
	).Execute(); err != nil {
		return err
	}
	var rows []struct {
		Identity    string `db:"identity"`
		Failures    int    `db:"failures"`
		FirstFailed int64  `db:"first_failed"`
		LockedUntil int64  `db:"locked_until"`
	}
	if err := app.DB().NewQuery("SELECT identity, failures, first_failed, locked_until FROM " + loginLockTable).All(&rows); err != nil {
		return err
	}
	store := dbLoginStore{app: app}
	for _, r := range rows {
		a := loginAttempt{failures: r.Failures, firstFailed: time.UnixMilli(r.FirstFailed)}
		if r.LockedUntil > 0 {
			a.lockedUntil = time.UnixMilli(r.LockedUntil)
		}
		before := len(l.attempts)
		l.restore(r.Identity, a)
		if len(l.attempts) == before {
			store.remove(r.Identity) // expired: tidy the table
		}
	}
	l.store = store
	return nil
}

func registerLoginLock(app core.App) {
	if app.IsBootstrapped() {
		if err := attachLoginStore(app, signInLimiter); err != nil {
			log.Printf("login lock: kept in memory only: %v", err)
		}
	} else {
		app.OnBootstrap().BindFunc(func(e *core.BootstrapEvent) error {
			if err := e.Next(); err != nil {
				return err
			}
			if err := attachLoginStore(e.App, signInLimiter); err != nil {
				log.Printf("login lock: kept in memory only: %v", err)
			}
			return nil
		})
	}
	app.OnRecordAuthWithPasswordRequest("users").BindFunc(func(e *core.RecordAuthWithPasswordRequestEvent) error {
		identity := e.Identity
		if wait := signInLimiter.lockedFor(identity); wait > 0 {
			return tooManyAttempts(e.RequestEvent, wait)
		}
		if err := e.Next(); err != nil {
			if wait := signInLimiter.failed(identity); wait > 0 {
				return tooManyAttempts(e.RequestEvent, wait)
			}
			return err
		}
		signInLimiter.clear(identity)
		return nil
	})

	app.OnRecordConfirmPasswordResetRequest("users").BindFunc(func(e *core.RecordConfirmPasswordResetRequestEvent) error {
		if err := e.Next(); err != nil {
			return err
		}
		if e.Record != nil {
			signInLimiter.clear(e.Record.Email())
		}
		return nil
	})
}
