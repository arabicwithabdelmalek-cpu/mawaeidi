package main

import (
	"net/http"
	"strings"
	"testing"

	"github.com/pocketbase/pocketbase/tests"
)

func TestMoneyRowsBelongToTheirTeacher(t *testing.T) {
	f := adminViewTestApp(t)
	defer f.app.Cleanup()
	if viewTables["mawaeidi_money"] {
		t.Fatal("a teacher's income must stay out of admin previews")
	}
	run := func(name, method, url, token, body string, status int, want, unwanted []string) {
		t.Helper()
		s := tests.ApiScenario{Name: name, Method: method, URL: url, Headers: map[string]string{"Authorization": token},
			ExpectedStatus: status, ExpectedContent: want, NotExpectedContent: unwanted,
			TestAppFactory: func(testing.TB) *tests.TestApp { return f.app }, DisableTestAppCleanup: true}
		if body != "" {
			s.Body = strings.NewReader(body)
		}
		s.Test(t)
	}
	records := "/api/collections/mawaeidi_money/records"
	row := func(id, owner, rest string) string {
		return `{"id":"` + id + `","user_id":"` + owner + `","lesson_id":"l1","kind":"payment","per":"package","on_date":"2027-01-01","amount":1200.5,"currency":"EGP"` + rest + `}`
	}
	run("the teacher saves a payment", http.MethodPost, records, f.memberToken, row("pay-1", f.memberID, `,"title":"رسول"`), 200, []string{`"amount":1200.5`, "رسول"}, nil)
	run("a repeated save does not add it twice", http.MethodPost, records, f.memberToken, row("pay-1", f.memberID, ""), 400, []string{"id"}, nil)
	run("not in another teacher's name", http.MethodPost, records, f.memberToken, row("pay-2", f.otherID, ""), 400, []string{"Failed"}, nil)
	run("no negative amount", http.MethodPost, records, f.memberToken, strings.Replace(row("pay-3", f.memberID, ""), "1200.5", "-5", 1), 400, []string{"amount"}, nil)
	run("no broken date", http.MethodPost, records, f.memberToken, strings.Replace(row("pay-4", f.memberID, ""), "2027-01-01", "1 يناير", 1), 400, []string{"on_date"}, nil)
	run("no unknown kind", http.MethodPost, records, f.memberToken, strings.Replace(row("pay-5", f.memberID, ""), `"payment"`, `"gift"`, 1), 400, []string{"kind"}, nil)
	run("the teacher reads it", http.MethodGet, records, f.memberToken, "", 200, []string{"pay-1", "created_at"}, nil)
	run("another account does not", http.MethodGet, records, f.adminToken, "", 200, []string{`"items":[]`}, []string{"pay-1"})
	run("and cannot change it", http.MethodPatch, records+"/pay-1", f.adminToken, `{"amount":1}`, 404, []string{"wasn't found"}, nil)
	run("the owner stays the same", http.MethodPatch, records+"/pay-1", f.memberToken, `{"user_id":"`+f.otherID+`"}`, 404, []string{"wasn't found"}, nil)
	run("the teacher corrects it", http.MethodPatch, records+"/pay-1", f.memberToken, `{"amount":0}`, 200, []string{`"amount":0`}, nil)
	purgeUserData(f.app, f.memberID)
	if rows, err := f.app.FindAllRecords("mawaeidi_money"); err != nil || len(rows) != 0 {
		t.Fatal("money rows remain after account deletion", err)
	}
}
