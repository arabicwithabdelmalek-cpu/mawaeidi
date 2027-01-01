package main

import (
	"errors"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

// The manager's own arrangement of the accounts list: a hand-made order and the
// favourites. One row per admin; only ids are kept, never account data.

const maxBoardIDs = 2000

var boardSorts = map[string]bool{"manual": true, "recent": true, "visits": true, "name": true, "new": true}

func cleanBoardIDs(value any) []string {
	out := []string{}
	seen := map[string]bool{}
	for _, id := range stringSlice(value) {
		if id == "" || len(id) > 64 || seen[id] {
			continue
		}
		seen[id] = true
		out = append(out, id)
		if len(out) >= maxBoardIDs {
			break
		}
	}
	return out
}

func adminBoard(app core.App, actorID string, args map[string]any) (any, error) {
	if !isUsageAdmin(app, actorID) {
		return nil, errors.New("admin_only")
	}
	rec, _ := app.FindFirstRecordByFilter("mawaeidi_admin_board", "owner_user_id = {:uid}", dbx.Params{"uid": actorID})

	switch argString(args, "p_action") {
	case "get":
	case "save":
		sortBy := argString(args, "p_sort")
		if !boardSorts[sortBy] {
			return nil, errors.New("invalid_sort")
		}
		if rec == nil {
			col, err := app.FindCollectionByNameOrId("mawaeidi_admin_board")
			if err != nil {
				return nil, errors.New("internal_error")
			}
			rec = core.NewRecord(col)
			rec.Set("owner_user_id", actorID)
		}
		rec.Set("order_ids", cleanBoardIDs(args["p_order"]))
		rec.Set("favorite_ids", cleanBoardIDs(args["p_favorites"]))
		rec.Set("sort_by", sortBy)
		rec.Set("updated_at", nowISO())
		if err := app.Save(rec); err != nil {
			return nil, errors.New("internal_error")
		}
	default:
		return nil, errors.New("unsupported_action")
	}

	order, favorites, sortBy, updated := []string{}, []string{}, "recent", ""
	if rec != nil {
		_ = rec.UnmarshalJSONField("order_ids", &order)
		_ = rec.UnmarshalJSONField("favorite_ids", &favorites)
		sortBy, updated = rec.GetString("sort_by"), rec.GetString("updated_at")
	}
	return map[string]any{"order": order, "favorites": favorites, "sort": sortBy, "updated_at": updated}, nil
}
