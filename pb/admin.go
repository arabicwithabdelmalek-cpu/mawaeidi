package main

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/sha1"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	"github.com/spf13/cast"
)

// ---------------------------------------------------------------------------
// Usage reporting
// ---------------------------------------------------------------------------

func userName(rec *core.Record) string {
	name := strings.TrimSpace(rec.GetString("name"))
	if name != "" {
		return name
	}
	email := rec.Email()
	if at := strings.Index(email, "@"); at > 0 {
		return email[:at]
	}
	return email
}

func userCreatedISO(rec *core.Record) string {
	if value := strings.TrimSpace(rec.GetString("created_at")); value != "" {
		return value
	}
	return rec.GetDateTime("created").Time().UTC().Format(time.RFC3339Nano)
}

func adminUsage(app core.App, actorID string, days int) (any, error) {
	if !isUsageAdmin(app, actorID) {
		return nil, errors.New("admin_only")
	}
	if days < 1 {
		days = 1
	}
	if days > 90 {
		days = 90
	}
	cutoff := time.Now().UTC().Add(-time.Duration(days) * 24 * time.Hour)

	users, err := app.FindAllRecords("users")
	if err != nil {
		return nil, errors.New("internal_error")
	}
	sort.Slice(users, func(i, j int) bool {
		return users[i].GetDateTime("created").Time().Before(users[j].GetDateTime("created").Time())
	})
	userPayload := make([]map[string]any, 0, len(users))
	for _, rec := range users {
		lastSignIn := any(nil)
		if value := strings.TrimSpace(rec.GetString("last_sign_in_at")); value != "" {
			lastSignIn = value
		}
		userPayload = append(userPayload, map[string]any{
			"id":              rec.Id,
			"name":            userName(rec),
			"email":           rec.Email(),
			"created_at":      userCreatedISO(rec),
			"last_sign_in_at": lastSignIn,
			"email_confirmed": rec.Verified(),
		})
	}

	sessions, err := app.FindAllRecords(
		"mawaeidi_usage_sessions",
		dbx.NewExp("started_at >= {:cutoff}", dbx.Params{"cutoff": cutoff.Format(time.RFC3339Nano)}),
	)
	if err != nil {
		sessions = nil
	}
	sort.Slice(sessions, func(i, j int) bool {
		return sessions[i].GetString("started_at") > sessions[j].GetString("started_at")
	})
	if len(sessions) > 8000 {
		sessions = sessions[:8000]
	}
	sessionPayload := make([]map[string]any, 0, len(sessions))
	for _, rec := range sessions {
		sessionPayload = append(sessionPayload, map[string]any{
			"user_id":        rec.GetString("user_id"),
			"started_at":     rec.GetString("started_at"),
			"last_seen_at":   rec.GetString("last_seen_at"),
			"active_seconds": rec.GetInt("active_seconds"),
			"client_type":    rec.GetString("client_type"),
			"app_version":    rec.GetString("app_version"),
		})
	}

	return map[string]any{
		"generated_at": nowISO(),
		"days":         days,
		"users":        userPayload,
		"sessions":     sessionPayload,
	}, nil
}

func adminUsageVersions(app core.App, actorID string) (any, error) {
	if !isUsageAdmin(app, actorID) {
		return nil, errors.New("admin_only")
	}
	cutoff := time.Now().UTC().Add(-90 * 24 * time.Hour).Format(time.RFC3339Nano)
	rows, err := app.FindAllRecords(
		"mawaeidi_usage_sessions",
		dbx.NewExp("last_seen_at >= {:cutoff}", dbx.Params{"cutoff": cutoff}),
	)
	if err != nil {
		return []any{}, nil
	}
	sort.Slice(rows, func(i, j int) bool {
		return rows[i].GetString("last_seen_at") > rows[j].GetString("last_seen_at")
	})
	seen := map[string]bool{}
	out := make([]map[string]any, 0, 64)
	for _, rec := range rows {
		key := rec.GetString("user_id") + "|" + rec.GetString("client_type")
		if seen[key] {
			continue
		}
		seen[key] = true
		out = append(out, map[string]any{
			"user_id":      rec.GetString("user_id"),
			"client_type":  rec.GetString("client_type"),
			"last_seen_at": rec.GetString("last_seen_at"),
			"app_version":  rec.GetString("app_version"),
		})
		if len(out) >= 2000 {
			break
		}
	}
	return out, nil
}

// ---------------------------------------------------------------------------
// Owner-only support preview (read-only, audited)
// ---------------------------------------------------------------------------

func adminSupportPreview(app core.App, actorID, targetID, reason string) (any, error) {
	if !isUsageAdmin(app, actorID) {
		return nil, errors.New("admin_only")
	}
	trimmed := strings.TrimSpace(reason)
	if length := len([]rune(trimmed)); length < 8 || length > 240 {
		return nil, errors.New("reason_required")
	}
	if targetID == "" {
		return nil, errors.New("reason_required")
	}
	if targetID != actorID && isUsageAdmin(app, targetID) {
		return nil, errors.New("other_admin_protected")
	}

	target, err := app.FindRecordById("users", targetID)
	if err != nil || target == nil {
		return nil, errors.New("user_not_found")
	}

	auditCol, colErr := app.FindCollectionByNameOrId("mawaeidi_admin_support_audit")
	if colErr != nil {
		return nil, errors.New("internal_error")
	}
	audit := core.NewRecord(auditCol)
	audit.Set("actor_user_id", actorID)
	audit.Set("target_user_id", targetID)
	audit.Set("reason", trimmed)
	audit.Set("event_type", "readonly_preview")
	audit.Set("created_at", nowISO())
	if err := app.Save(audit); err != nil {
		return nil, errors.New("internal_error")
	}

	lessons := []map[string]any{}
	lessonsCount := 0
	if data, derr := app.FindFirstRecordByFilter(
		"mawaeidi_data",
		"user_id = {:uid}",
		dbx.Params{"uid": targetID},
	); derr == nil && data != nil {
		arr, _, perr := parseJSONArray(data.Get("lessons"))
		if perr == nil {
			lessonsCount = len(arr)
			for index, lesson := range arr {
				if index >= 100 {
					break
				}
				schedules := []map[string]any{}
				if raw, ok := lesson["schedules"].([]any); ok {
					for _, item := range raw {
						if entry, ok := item.(map[string]any); ok {
							schedules = append(schedules, map[string]any{
								"day":      cast.ToString(entry["day"]),
								"time":     cast.ToString(entry["time"]),
								"duration": cast.ToString(entry["duration"]),
							})
						}
					}
				}
				lessons = append(lessons, map[string]any{
					"name":      cast.ToString(lesson["name"]),
					"subject":   cast.ToString(lesson["subject"]),
					"type":      cast.ToString(lesson["type"]),
					"duration":  cast.ToString(lesson["duration"]),
					"platform":  cast.ToString(lesson["platform"]),
					"schedules": schedules,
				})
			}
		}
	}

	studentsCount := 0
	students := []map[string]any{}
	if rows, serr := app.FindAllRecords(
		"mawaeidi_students",
		dbx.NewExp("user_id = {:uid} && deleted_at = ''", dbx.Params{"uid": targetID}),
	); serr == nil {
		studentsCount = len(rows)
		sort.Slice(rows, func(i, j int) bool {
			return rows[i].GetString("first_name")+" "+rows[i].GetString("last_name") <
				rows[j].GetString("first_name")+" "+rows[j].GetString("last_name")
		})
		for index, rec := range rows {
			if index >= 50 {
				break
			}
			name := strings.TrimSpace(rec.GetString("first_name") + " " + rec.GetString("last_name"))
			students = append(students, map[string]any{
				"name":    name,
				"status":  rec.GetString("status"),
				"level":   rec.GetString("current_level"),
				"country": rec.GetString("country"),
			})
		}
	}

	var clock any
	if rec, cerr := app.FindFirstRecordByFilter(
		"mawaeidi_world_clock_settings",
		"user_id = {:uid}",
		dbx.Params{"uid": targetID},
	); cerr == nil && rec != nil {
		zones := []string{}
		_ = rec.UnmarshalJSONField("zones", &zones)
		if zones == nil {
			zones = []string{}
		}
		clock = map[string]any{
			"base_zone":  rec.GetString("base_zone"),
			"zones":      zones,
			"updated_at": rec.GetString("updated_at"),
		}
	}

	return map[string]any{
		"audit_id":       audit.Id,
		"viewed_at":      nowISO(),
		"readonly":       true,
		"user":           map[string]any{"id": target.Id, "name": userName(target), "email": target.Email()},
		"lessons_count":  lessonsCount,
		"lessons":        lessons,
		"students_count": studentsCount,
		"students":       students,
		"clock":          clock,
	}, nil
}

func adminSupportHistory(app core.App, actorID string, limit int) (any, error) {
	if !isUsageAdmin(app, actorID) {
		return nil, errors.New("admin_only")
	}
	if limit < 1 {
		limit = 20
	}
	if limit > 100 {
		limit = 100
	}
	rows, err := app.FindAllRecords(
		"mawaeidi_admin_support_audit",
		dbx.NewExp("actor_user_id = {:uid}", dbx.Params{"uid": actorID}),
	)
	if err != nil {
		return []any{}, nil
	}
	sort.Slice(rows, func(i, j int) bool {
		return rows[i].GetString("created_at") > rows[j].GetString("created_at")
	})
	out := make([]map[string]any, 0, limit)
	for _, rec := range rows {
		if len(out) >= limit {
			break
		}
		targetName, targetEmail := "", ""
		if target, terr := app.FindRecordById("users", rec.GetString("target_user_id")); terr == nil && target != nil {
			targetName = userName(target)
			targetEmail = target.Email()
		}
		out = append(out, map[string]any{
			"target_name":  targetName,
			"target_email": targetEmail,
			"reason":       rec.GetString("reason"),
			"created_at":   rec.GetString("created_at"),
		})
	}
	return out, nil
}

// ---------------------------------------------------------------------------
// Administrator-saved credentials (encrypted at rest with AES-256-GCM)
// ---------------------------------------------------------------------------

func vaultKey(app core.App) ([]byte, error) {
	if raw := strings.TrimSpace(os.Getenv("MAWAEIDI_VAULT_KEY")); raw != "" {
		decoded, err := base64.StdEncoding.DecodeString(raw)
		if err == nil && len(decoded) >= 32 {
			return decoded[:32], nil
		}
		if len(raw) >= 32 {
			return []byte(raw[:32]), nil
		}
	}
	keyPath := filepath.Join(app.DataDir(), "mawaeidi_vault.key")
	if data, err := os.ReadFile(keyPath); err == nil && len(data) >= 32 {
		return data[:32], nil
	}
	key := make([]byte, 32)
	if _, err := rand.Read(key); err != nil {
		return nil, err
	}
	if err := os.MkdirAll(filepath.Dir(keyPath), 0o755); err != nil {
		return nil, err
	}
	if err := os.WriteFile(keyPath, key, 0o600); err != nil {
		return nil, err
	}
	return key, nil
}

func encryptSecret(app core.App, plain string) (string, error) {
	key, err := vaultKey(app)
	if err != nil {
		return "", err
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}
	nonce := make([]byte, gcm.NonceSize())
	if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
		return "", err
	}
	sealed := gcm.Seal(nonce, nonce, []byte(plain), nil)
	return base64.StdEncoding.EncodeToString(sealed), nil
}

func decryptSecret(app core.App, encoded string) (string, error) {
	key, err := vaultKey(app)
	if err != nil {
		return "", err
	}
	raw, err := base64.StdEncoding.DecodeString(encoded)
	if err != nil {
		return "", err
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}
	if len(raw) < gcm.NonceSize() {
		return "", errors.New("invalid_ciphertext")
	}
	plain, err := gcm.Open(nil, raw[:gcm.NonceSize()], raw[gcm.NonceSize():], nil)
	if err != nil {
		return "", err
	}
	return string(plain), nil
}

func adminCredentials(app core.App, actorID string, args map[string]any) (any, error) {
	if !isUsageAdmin(app, actorID) {
		return nil, errors.New("admin_only")
	}
	action := argString(args, "p_action")
	userID := argString(args, "p_user_id")
	password := ""
	if raw, ok := args["p_password"]; ok && raw != nil {
		password = cast.ToString(raw)
	}
	website := argString(args, "p_website")
	note := ""
	if raw, ok := args["p_note"]; ok && raw != nil {
		note = cast.ToString(raw)
	}

	switch action {
	case "list":
		rows, err := app.FindAllRecords("mawaeidi_admin_password_entries")
		if err != nil {
			return []any{}, nil
		}
		sort.Slice(rows, func(i, j int) bool {
			return rows[i].GetString("updated_at") > rows[j].GetString("updated_at")
		})
		out := make([]map[string]any, 0, len(rows))
		for _, rec := range rows {
			plain, derr := decryptSecret(app, rec.GetString("encrypted_password"))
			if derr != nil {
				continue
			}
			out = append(out, map[string]any{
				"user_id":    rec.GetString("user_id"),
				"password":   plain,
				"website":    rec.GetString("website"),
				"note":       rec.GetString("note"),
				"updated_at": rec.GetString("updated_at"),
			})
		}
		return out, nil

	case "save":
		if userID == "" || password == "" || len([]rune(password)) > 256 ||
			len([]rune(website)) > 300 || len([]rune(note)) > 500 {
			return nil, errors.New("invalid_fields")
		}
		if _, err := app.FindRecordById("users", userID); err != nil {
			return nil, errors.New("user_not_found")
		}
		encrypted, eerr := encryptSecret(app, password)
		if eerr != nil {
			return nil, errors.New("internal_error")
		}
		if strings.TrimSpace(website) == "" {
			website = "مواعيدي"
		}
		existing, _ := app.FindFirstRecordByFilter(
			"mawaeidi_admin_password_entries",
			"user_id = {:uid}",
			dbx.Params{"uid": userID},
		)
		if existing != nil {
			existing.Set("encrypted_password", encrypted)
			existing.Set("website", website)
			existing.Set("note", note)
			existing.Set("updated_at", nowISO())
			if err := app.Save(existing); err != nil {
				return nil, errors.New("internal_error")
			}
			return map[string]any{"saved": true}, nil
		}
		col, colErr := app.FindCollectionByNameOrId("mawaeidi_admin_password_entries")
		if colErr != nil {
			return nil, errors.New("internal_error")
		}
		rec := core.NewRecord(col)
		rec.Set("user_id", userID)
		rec.Set("encrypted_password", encrypted)
		rec.Set("website", website)
		rec.Set("note", note)
		rec.Set("updated_at", nowISO())
		if err := app.Save(rec); err != nil {
			return nil, errors.New("internal_error")
		}
		return map[string]any{"saved": true}, nil

	case "delete":
		if userID == "" {
			return nil, errors.New("invalid_user")
		}
		rec, err := app.FindFirstRecordByFilter(
			"mawaeidi_admin_password_entries",
			"user_id = {:uid}",
			dbx.Params{"uid": userID},
		)
		if err == nil && rec != nil {
			if derr := app.Delete(rec); derr != nil {
				return nil, errors.New("internal_error")
			}
		}
		return map[string]any{"deleted": true}, nil
	}

	return nil, errors.New("unsupported_action")
}

// ---------------------------------------------------------------------------
// Password exposure check (HIBP k-anonymity: only a 5-char SHA-1 prefix leaves)
// ---------------------------------------------------------------------------

func checkPasswordExposure(password string) string {
	sum := sha1.Sum([]byte(password))
	full := strings.ToUpper(hex.EncodeToString(sum[:]))
	prefix, suffix := full[:5], full[5:]

	client := &http.Client{Timeout: 8 * time.Second}
	req, err := http.NewRequest(http.MethodGet, "https://api.pwnedpasswords.com/range/"+prefix, nil)
	if err != nil {
		return "unavailable"
	}
	req.Header.Set("User-Agent", "Mawaeidi-Password-Security/1.0")
	req.Header.Set("Add-Padding", "true")
	resp, err := client.Do(req)
	if err != nil {
		return "unavailable"
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return "unavailable"
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, 200000))
	if err != nil {
		return "unavailable"
	}
	for _, line := range strings.Split(string(body), "\n") {
		line = strings.TrimRight(line, "\r")
		sep := strings.Index(line, ":")
		if sep <= 0 {
			continue
		}
		if strings.EqualFold(line[:sep], suffix) && strings.TrimSpace(line[sep+1:]) != "0" {
			return "compromised"
		}
	}
	return "clean"
}

func passwordRiskCode(risk string) (int, string) {
	switch risk {
	case "compromised":
		return http.StatusUnprocessableEntity, "compromised_password"
	case "unavailable":
		return http.StatusServiceUnavailable, "password_check_unavailable"
	}
	return 0, ""
}

// ---------------------------------------------------------------------------
// Admin account console (replaces the mawaeidi-admin-accounts Edge Function)
// ---------------------------------------------------------------------------

func adminAccountsError(e *core.RequestEvent, status int, code string) error {
	return e.JSON(status, map[string]any{"error": code})
}

func validAccountEmail(email string) bool {
	if email == "" || len(email) > 254 {
		return false
	}
	at := strings.Index(email, "@")
	if at <= 0 || at != strings.LastIndex(email, "@") {
		return false
	}
	domain := email[at+1:]
	return strings.Contains(domain, ".") && !strings.ContainsAny(email, " \t\n")
}

func validAccountPassword(password string) bool {
	if len(password) < 10 || len(password) > 128 {
		return false
	}
	return !strings.ContainsAny(password, " \t\n\r\v\f")
}

func handleAdminAccounts(e *core.RequestEvent) error {
	user, err := currentUser(e)
	if err != nil {
		return adminAccountsError(e, http.StatusUnauthorized, "sign_in_required")
	}

	var body map[string]any
	if berr := e.BindBody(&body); berr != nil || body == nil {
		return adminAccountsError(e, http.StatusBadRequest, "invalid_request")
	}
	action := strings.TrimSpace(cast.ToString(body["action"]))

	if action == "check_password" {
		password := cast.ToString(body["password"])
		if !validAccountPassword(password) {
			return adminAccountsError(e, http.StatusBadRequest, "weak_password")
		}
		status, code := passwordRiskCode(checkPasswordExposure(password))
		if status != 0 {
			return adminAccountsError(e, status, code)
		}
		return e.JSON(http.StatusOK, map[string]any{"ok": true})
	}

	if !isUsageAdmin(e.App, user.Id) {
		return adminAccountsError(e, http.StatusForbidden, "admin_only")
	}

	switch action {
	case "list":
		return handleAdminAccountsList(e, user)

	case "create":
		email := strings.ToLower(strings.TrimSpace(cast.ToString(body["email"])))
		password := cast.ToString(body["password"])
		name := strings.TrimSpace(cast.ToString(body["name"]))
		if !validAccountEmail(email) {
			return adminAccountsError(e, http.StatusBadRequest, "invalid_email")
		}
		if !validAccountPassword(password) {
			return adminAccountsError(e, http.StatusBadRequest, "weak_password")
		}
		if len([]rune(name)) > 100 {
			return adminAccountsError(e, http.StatusBadRequest, "name_too_long")
		}
		if status, code := passwordRiskCode(checkPasswordExposure(password)); status != 0 {
			return adminAccountsError(e, status, code)
		}
		col, colErr := e.App.FindCollectionByNameOrId("users")
		if colErr != nil {
			return adminAccountsError(e, http.StatusServiceUnavailable, "service_unavailable")
		}
		if existing, _ := e.App.FindAuthRecordByEmail(col, email); existing != nil {
			return adminAccountsError(e, http.StatusConflict, "email_exists")
		}
		rec := core.NewRecord(col)
		rec.SetEmail(email)
		rec.SetPassword(password)
		rec.SetVerified(true)
		if name != "" {
			rec.Set("name", name)
		}
		rec.Set("created_at", nowISO())
		if err := e.App.Save(rec); err != nil {
			return adminAccountsError(e, http.StatusBadRequest, "create_failed")
		}
		return e.JSON(http.StatusOK, map[string]any{"ok": true, "user": map[string]any{
			"id":         rec.Id,
			"email":      email,
			"name":       name,
			"created_at": rec.GetString("created_at"),
		}})

	case "set_password":
		targetID := strings.TrimSpace(cast.ToString(body["user_id"]))
		password := cast.ToString(body["password"])
		if targetID == "" {
			return adminAccountsError(e, http.StatusBadRequest, "invalid_user")
		}
		if !validAccountPassword(password) {
			return adminAccountsError(e, http.StatusBadRequest, "weak_password")
		}
		if targetID != user.Id && isUsageAdmin(e.App, targetID) {
			return adminAccountsError(e, http.StatusForbidden, "cannot_change_admin")
		}
		target, terr := e.App.FindRecordById("users", targetID)
		if terr != nil || target == nil {
			return adminAccountsError(e, http.StatusNotFound, "user_not_found")
		}
		if status, code := passwordRiskCode(checkPasswordExposure(password)); status != 0 {
			return adminAccountsError(e, status, code)
		}
		target.SetPassword(password)
		if err := e.App.Save(target); err != nil {
			return adminAccountsError(e, http.StatusBadRequest, "password_change_failed")
		}
		return e.JSON(http.StatusOK, map[string]any{"ok": true})

	case "reset_link":
		// Self-service recovery without email: the admin mints a one-time link
		// and sends it over WhatsApp, so the owner never learns the password.
		targetID := strings.TrimSpace(cast.ToString(body["user_id"]))
		if targetID == "" {
			return adminAccountsError(e, http.StatusBadRequest, "invalid_user")
		}
		target, terr := e.App.FindRecordById("users", targetID)
		if terr != nil || target == nil {
			return adminAccountsError(e, http.StatusNotFound, "user_not_found")
		}
		token, terr := target.NewPasswordResetToken()
		if terr != nil || token == "" {
			return adminAccountsError(e, http.StatusServiceUnavailable, "link_failed")
		}
		base := strings.TrimRight(strings.TrimSpace(e.App.Settings().Meta.AppURL), "/")
		if base == "" {
			base = "https://mawaeidi.online"
		}
		return e.JSON(http.StatusOK, map[string]any{
			"ok":         true,
			"link":       base + "/?type=recovery&token=" + token,
			"email":      target.Email(),
			"expires_in": target.Collection().PasswordResetToken.Duration,
		})

	case "delete":
		return handleAdminAccountsDelete(e, user, body)
	}

	return adminAccountsError(e, http.StatusBadRequest, "unsupported_action")
}

func handleAdminAccountsList(e *core.RequestEvent, actor *core.Record) error {
	adminRows, _ := e.App.FindAllRecords("mawaeidi_usage_admins")
	protected := map[string]bool{}
	for _, rec := range adminRows {
		protected[rec.GetString("user_id")] = true
	}

	users, err := e.App.FindAllRecords("users")
	if err != nil {
		return adminAccountsError(e, http.StatusBadGateway, "users_unavailable")
	}
	sort.Slice(users, func(i, j int) bool {
		return users[i].GetDateTime("created").Time().After(users[j].GetDateTime("created").Time())
	})
	if len(users) > 1000 {
		users = users[:1000]
	}

	result := make([]map[string]any, 0, len(users))
	for _, rec := range users {
		lastSignIn := any(nil)
		if value := strings.TrimSpace(rec.GetString("last_sign_in_at")); value != "" {
			lastSignIn = value
		}
		entry := map[string]any{
			"id":                 rec.Id,
			"email":              rec.Email(),
			"name":               strings.TrimSpace(rec.GetString("name")),
			"created_at":         userCreatedISO(rec),
			"last_sign_in_at":    lastSignIn,
			"email_confirmed_at": nil,
			"is_owner":           rec.Id == actor.Id,
			"is_admin":           protected[rec.Id],
		}
		if rec.Verified() {
			entry["email_confirmed_at"] = userCreatedISO(rec)
		}
		if url := avatarURL(e.App, rec.Id); url != "" {
			entry["avatar_url"] = url
		}
		result = append(result, entry)
	}
	return e.JSON(http.StatusOK, map[string]any{"users": result})
}

func handleAdminAccountsDelete(e *core.RequestEvent, actor *core.Record, body map[string]any) error {
	targetID := strings.TrimSpace(cast.ToString(body["user_id"]))
	confirmEmail := strings.ToLower(strings.TrimSpace(cast.ToString(body["confirm_email"])))
	phrase := strings.TrimSpace(cast.ToString(body["confirm_phrase"]))

	if targetID == "" {
		return adminAccountsError(e, http.StatusBadRequest, "invalid_user")
	}
	if targetID == actor.Id {
		return adminAccountsError(e, http.StatusForbidden, "cannot_delete_self")
	}
	if phrase != "حذف نهائي" {
		return adminAccountsError(e, http.StatusBadRequest, "confirmation_required")
	}
	if isUsageAdmin(e.App, targetID) {
		return adminAccountsError(e, http.StatusForbidden, "cannot_delete_admin")
	}
	target, err := e.App.FindRecordById("users", targetID)
	if err != nil || target == nil {
		return adminAccountsError(e, http.StatusNotFound, "user_not_found")
	}
	actualEmail := strings.ToLower(strings.TrimSpace(target.Email()))
	if actualEmail == "" || confirmEmail != actualEmail {
		return adminAccountsError(e, http.StatusBadRequest, "confirmation_mismatch")
	}

	removedFiles := deleteUserStorage(e.App, targetID)
	purgeUserData(e.App, targetID)
	if err := e.App.Delete(target); err != nil {
		return adminAccountsError(e, http.StatusConflict, "delete_failed")
	}
	return e.JSON(http.StatusOK, map[string]any{
		"ok":              true,
		"deleted_user_id": targetID,
		"removed_files":   removedFiles,
	})
}

// purgeUserData removes the user's rows from every owner-scoped collection so
// the PocketBase deletion behaves like Supabase's ON DELETE CASCADE.
func purgeUserData(app core.App, userID string) {
	ownerCollections := []string{
		"mawaeidi_student_history",
		"mawaeidi_student_followups",
		"mawaeidi_lesson_recaps",
		"mawaeidi_money",
		"mawaeidi_student_photo_cleanup",
		"mawaeidi_students",
		"mawaeidi_attendance_sessions",
		"mawaeidi_attendance_groups",
		"mawaeidi_events",
		"mawaeidi_world_clock_settings",
		"mawaeidi_trash",
		"mawaeidi_history",
		"mawaeidi_data",
		"mawaeidi_usage_sessions",
		"mawaeidi_password_change_events",
		"mawaeidi_usage_admins",
		"mawaeidi_admin_password_entries",
		"mawaeidi_admin_vault_config",
		"mawaeidi_admin_vault_entries",
	}
	for _, name := range ownerCollections {
		column := "user_id"
		if strings.HasPrefix(name, "mawaeidi_admin_vault") {
			column = "owner_user_id"
		}
		rows, err := app.FindAllRecords(name, dbx.NewExp(column+" = {:uid}", dbx.Params{"uid": userID}))
		if err != nil {
			continue
		}
		for _, rec := range rows {
			_ = app.Delete(rec)
		}
	}

	// Push subscriptions plus their delivery log.
	subs, err := app.FindAllRecords(
		"mawaeidi_push_subscriptions",
		dbx.NewExp("user_id = {:uid}", dbx.Params{"uid": userID}),
	)
	if err == nil {
		for _, sub := range subs {
			logs, lerr := app.FindAllRecords(
				"mawaeidi_notification_log",
				dbx.NewExp("subscription_id = {:sid}", dbx.Params{"sid": sub.Id}),
			)
			if lerr == nil {
				for _, entry := range logs {
					_ = app.Delete(entry)
				}
			}
			_ = app.Delete(sub)
		}
	}
}
