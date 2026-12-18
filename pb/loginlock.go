package main

import (
	"math"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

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

type loginLimiter struct {
	mu       sync.Mutex
	attempts map[string]*loginAttempt
	now      func() time.Time
	max      int
	lockFor  time.Duration
	window   time.Duration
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
	if a.failures >= l.max {
		a.lockedUntil = now.Add(l.lockFor)
		return l.lockFor
	}
	return 0
}

func (l *loginLimiter) clear(identity string) {
	key := loginKey(identity)
	if key == "" {
		return
	}
	l.mu.Lock()
	delete(l.attempts, key)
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

func registerLoginLock(app core.App) {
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
