package main

import (
	"reflect"
	"testing"
)

func TestAdminBoardSavesOrderPerAdmin(t *testing.T) {
	f := adminViewTestApp(t)
	defer f.app.Cleanup()

	if _, err := adminBoard(f.app, f.memberID, map[string]any{"p_action": "get"}); err == nil || err.Error() != "admin_only" {
		t.Fatal("a member must not read the board", err)
	}
	if _, err := adminBoard(f.app, f.memberID, map[string]any{"p_action": "save", "p_sort": "manual"}); err == nil {
		t.Fatal("a member must not save the board")
	}
	first, err := adminBoard(f.app, f.adminID, map[string]any{"p_action": "get"})
	if err != nil || first.(map[string]any)["sort"] != "recent" {
		t.Fatal("empty board", first, err)
	}
	for _, order := range [][]any{{f.memberID, f.otherID}, {f.otherID, f.memberID, f.otherID, "", 7}} {
		if _, err := adminBoard(f.app, f.adminID, map[string]any{"p_action": "save", "p_sort": "manual", "p_order": order, "p_favorites": []any{f.memberID}}); err != nil {
			t.Fatal(err)
		}
	}
	got, err := adminBoard(f.app, f.adminID, map[string]any{"p_action": "get"})
	if err != nil {
		t.Fatal(err)
	}
	board := got.(map[string]any)
	if !reflect.DeepEqual(board["order"], []string{f.otherID, f.memberID}) || !reflect.DeepEqual(board["favorites"], []string{f.memberID}) || board["sort"] != "manual" {
		t.Fatal("saved board", board)
	}
	other, _ := adminBoard(f.app, f.secondAdminID, map[string]any{"p_action": "get"})
	if len(other.(map[string]any)["order"].([]string)) != 0 {
		t.Fatal("another admin must have a separate board")
	}
	if _, err := adminBoard(f.app, f.adminID, map[string]any{"p_action": "save", "p_sort": "x"}); err == nil {
		t.Fatal("unknown sort accepted")
	}
}
