package main

import (
	"encoding/json"
	"io"
	"net/http"
	"strings"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

// handleImportPasswords copies bcrypt hashes exported from the old Supabase
// project straight into the users table. PocketBase hashes passwords with
// bcrypt too, so an imported hash keeps working without forcing a reset.
//
// Only superusers may call it, and only bcrypt-looking hashes are accepted.
func handleImportPasswords(e *core.RequestEvent) error {
	if e.Auth == nil || e.Auth.Collection() == nil || e.Auth.Collection().Name != core.CollectionNameSuperusers {
		return jsonError(e, http.StatusForbidden, "superuser_only", nil)
	}

	body, err := io.ReadAll(io.LimitReader(e.Request.Body, 8<<20))
	if err != nil {
		return jsonError(e, http.StatusBadRequest, "invalid_body", err)
	}
	var payload struct {
		DryRun bool `json:"dry_run"`
		Users  []struct {
			ID    string `json:"id"`
			Email string `json:"email"`
			Hash  string `json:"hash"`
		} `json:"users"`
	}
	if err := json.Unmarshal(body, &payload); err != nil {
		return jsonError(e, http.StatusBadRequest, "invalid_body", err)
	}

	collection, colErr := e.App.FindCollectionByNameOrId("users")
	if colErr != nil {
		return jsonError(e, http.StatusInternalServerError, "collection_missing", colErr)
	}
	column := "password"
	if field := collection.Fields.GetByName(column); field == nil {
		return jsonError(e, http.StatusInternalServerError, "password_field_missing", nil)
	}

	result := map[string]any{
		"updated": 0,
		"missing": []string{},
		"invalid": []string{},
		"dry_run": payload.DryRun,
	}
	missing := make([]string, 0)
	invalid := make([]string, 0)

	for _, entry := range payload.Users {
		id := strings.TrimSpace(entry.ID)
		hash := strings.TrimSpace(entry.Hash)
		if id == "" || !strings.HasPrefix(hash, "$2") || len(hash) < 55 {
			invalid = append(invalid, id+":"+entry.Email)
			continue
		}
		record, findErr := e.App.FindRecordById("users", id)
		if findErr != nil || record == nil {
			missing = append(missing, id+":"+entry.Email)
			continue
		}
		if payload.DryRun {
			result["updated"] = result["updated"].(int) + 1
			continue
		}
		_, execErr := e.App.DB().NewQuery("UPDATE users SET password = {:hash} WHERE id = {:id}").
			Bind(dbx.Params{"hash": hash, "id": id}).
			Execute()
		if execErr != nil {
			return jsonError(e, http.StatusInternalServerError, "update_failed", execErr)
		}
		result["updated"] = result["updated"].(int) + 1
	}

	result["missing"] = missing
	result["invalid"] = invalid
	return e.JSON(http.StatusOK, result)
}
