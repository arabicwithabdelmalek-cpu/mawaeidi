package main

import (
	"testing"

	"github.com/pocketbase/pocketbase/tests"
)

func TestAttendancePolicy(t *testing.T) {
	app, err := tests.NewTestApp()
	if err != nil {
		t.Fatal(err)
	}
	defer app.Cleanup()
	if err = ensureSchema(app); err != nil {
		t.Fatal(err)
	}
	if _, err = saveSchedule(app, "owner", nil, []any{}); err != nil {
		t.Fatal(err)
	}
	change := func(owner string, manual bool, revision int) (any, error) {
		return setAttendancePolicy(app, owner, map[string]any{"manual": manual, "revision": revision, "user_id": "owner"})
	}
	if _, err = change("other", true, 0); err == nil {
		t.Fatal("other account modified policy")
	}
	for _, tt := range []struct {
		manual bool
		rev    int
		want   string
		n      int
	}{{true, 0, "saved", 1}, {false, 0, "changed", 1}, {true, 1, "saved", 1}, {false, 1, "saved", 2}} {
		out, err := change("owner", tt.manual, tt.rev)
		if err != nil {
			t.Fatal(err)
		}
		got := out.(map[string]any)
		policy := got["policy"].([]policyChange)
		if got["status"] != tt.want || len(policy) != tt.n || !policy[0].Manual || (tt.n == 2 && (policy[1].Manual || policy[1].At <= policy[0].At)) {
			t.Fatal(got)
		}
	}
}
