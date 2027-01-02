package main

import (
	"fmt"

	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/types"
)

const customIdPattern = `^[a-zA-Z0-9_-]+$`

func relaxIdField(col *core.Collection) {
	if f, ok := col.Fields.GetByName(core.FieldNameId).(*core.TextField); ok {
		f.Min = 1
		f.Max = 64
		f.Pattern = customIdPattern
		if f.AutogeneratePattern == "" {
			f.AutogeneratePattern = `[a-z0-9]{15}`
		}
	}
}

func addFieldIfMissing(col *core.Collection, field core.Field) bool {
	if col.Fields.GetByName(field.GetName()) != nil {
		return false
	}
	col.Fields.Add(field)
	return true
}

func addIndexIfMissing(col *core.Collection, idx string) {
	for _, existing := range col.Indexes {
		if existing == idx {
			return
		}
	}
	col.Indexes = append(col.Indexes, idx)
}

func ensureUsersCollection(app core.App) error {
	users, err := app.FindCollectionByNameOrId("users")
	if err != nil {
		return fmt.Errorf("find users collection: %w", err)
	}
	relaxIdField(users)

	addFieldIfMissing(users, &core.TextField{Name: "name", Max: 200})
	addFieldIfMissing(users, &core.TextField{Name: "last_sign_in_at", Max: 64})
	addFieldIfMissing(users, &core.TextField{Name: "created_at", Max: 64})
	addFieldIfMissing(users, &core.BoolField{Name: "is_admin"})

	ownerRule := `@request.auth.id != "" && id = @request.auth.id`
	updateRule := `@request.auth.id != "" && id = @request.auth.id && (@request.body.is_admin:isset = false || @request.body.is_admin = is_admin)`
	users.ListRule = types.Pointer(ownerRule)
	users.ViewRule = types.Pointer(ownerRule)
	users.CreateRule = nil
	users.UpdateRule = types.Pointer(updateRule)
	users.DeleteRule = nil

	users.PasswordAuth.Enabled = true
	users.PasswordAuth.IdentityFields = []string{"email"}
	users.ResetPasswordTemplate.Subject = "استعادة كلمة المرور | مواعيدي"
	users.ResetPasswordTemplate.Body = `<div dir="rtl" style="font-family:system-ui,sans-serif;line-height:1.8"><p>مرحبًا،</p><p>اضغط الزر أدناه لاختيار كلمة مرور جديدة في مواعيدي.</p><p><a class="btn" href="` + core.EmailPlaceholderAppURL + `/?type=recovery&token=` + core.EmailPlaceholderToken + `" target="_blank" rel="noopener">إعادة تعيين كلمة المرور</a></p><p><i>إن لم تطلب ذلك، يمكنك تجاهل هذه الرسالة بأمان.</i></p></div>`
	// A day is friendlier for links the owner forwards over WhatsApp; the token
	// dies on first use because the password (and tokenKey) change.
	users.PasswordResetToken.Duration = 86400

	return app.Save(users)
}

func ensureBaseCollection(
	app core.App,
	name string,
	fields []core.Field,
	indexes []string,
	listRule, viewRule, createRule, updateRule, deleteRule *string,
) error {
	col, err := app.FindCollectionByNameOrId(name)
	if err != nil {
		col = core.NewBaseCollection(name)
	}
	relaxIdField(col)
	for _, f := range fields {
		addFieldIfMissing(col, f)
	}
	for _, idx := range indexes {
		addIndexIfMissing(col, idx)
	}
	col.ListRule = listRule
	col.ViewRule = viewRule
	col.CreateRule = createRule
	col.UpdateRule = updateRule
	col.DeleteRule = deleteRule
	return app.Save(col)
}

func ensureSchema(app core.App) error {
	if err := ensureUsersCollection(app); err != nil {
		return err
	}

	own := types.Pointer(`@request.auth.id != "" && user_id = @request.auth.id`)
	ownCreate := types.Pointer(`@request.auth.id != "" && @request.body.user_id = @request.auth.id`)
	ownUpdate := types.Pointer(`@request.auth.id != "" && user_id = @request.auth.id && (@request.body.user_id:isset = false || @request.body.user_id = user_id)`)

	adminOwn := types.Pointer(`@request.auth.id != "" && owner_user_id = @request.auth.id && @collection.mawaeidi_usage_admins.user_id ?= @request.auth.id`)
	adminOwnCreate := types.Pointer(`@request.auth.id != "" && @request.body.owner_user_id = @request.auth.id && @collection.mawaeidi_usage_admins.user_id ?= @request.auth.id`)

	// 1. mawaeidi_data
	if err := ensureBaseCollection(app, "mawaeidi_data", []core.Field{
		&core.TextField{Name: "user_id", Required: true, Max: 64},
		&core.JSONField{Name: "lessons", MaxSize: 6 * 1024 * 1024},
		&core.JSONField{Name: "finance", MaxSize: 2 * 1024 * 1024},
		&core.TextField{Name: "updated_at", Max: 64},
	}, []string{
		"CREATE UNIQUE INDEX idx_mawaeidi_data_user_id ON mawaeidi_data (user_id)",
	}, own, own, ownCreate, ownUpdate, own); err != nil {
		return err
	}

	// 2. mawaeidi_history (server-written only; readable by owner)
	if err := ensureBaseCollection(app, "mawaeidi_history", []core.Field{
		&core.TextField{Name: "user_id", Required: true, Max: 64},
		&core.JSONField{Name: "before_lessons", MaxSize: 6 * 1024 * 1024},
		&core.JSONField{Name: "after_lessons", MaxSize: 6 * 1024 * 1024},
		&core.JSONField{Name: "before_finance", MaxSize: 2 * 1024 * 1024},
		&core.JSONField{Name: "after_finance", MaxSize: 2 * 1024 * 1024},
		&core.TextField{Name: "created_at", Max: 64},
	}, []string{
		"CREATE INDEX idx_mawaeidi_history_user_created ON mawaeidi_history (user_id, created_at)",
	}, own, own, nil, nil, nil); err != nil {
		return err
	}

	// 3. mawaeidi_trash
	if err := ensureBaseCollection(app, "mawaeidi_trash", []core.Field{
		&core.TextField{Name: "user_id", Required: true, Max: 64},
		&core.TextField{Name: "entity_kind", Required: true, Max: 32},
		&core.TextField{Name: "item_key", Required: true, Max: 240},
		&core.TextField{Name: "label", Max: 300},
		&core.JSONField{Name: "payload", MaxSize: 2 * 1024 * 1024},
		&core.TextField{Name: "deleted_at", Max: 64},
	}, []string{
		"CREATE INDEX idx_mawaeidi_trash_owner_deleted ON mawaeidi_trash (user_id, deleted_at)",
	}, own, own, ownCreate, nil, own); err != nil {
		return err
	}

	// 4. mawaeidi_students
	if err := ensureBaseCollection(app, "mawaeidi_students", []core.Field{
		&core.TextField{Name: "user_id", Required: true, Max: 64},
		&core.TextField{Name: "username", Required: true, Max: 120},
		&core.TextField{Name: "first_name", Required: true, Max: 120},
		&core.TextField{Name: "last_name", Max: 120},
		&core.TextField{Name: "login_password", Max: 240},
		&core.TextField{Name: "country", Max: 120},
		&core.TextField{Name: "status", Max: 40},
		&core.TextField{Name: "institute", Max: 160},
		&core.TextField{Name: "study_group", Max: 160},
		&core.TextField{Name: "distinguishing_mark", Max: 160},
		&core.TextField{Name: "email", Max: 254},
		&core.TextField{Name: "whatsapp", Max: 80},
		&core.TextField{Name: "telegram", Max: 120},
		&core.TextField{Name: "current_level", Max: 40},
		&core.TextField{Name: "study_type", Max: 40},
		&core.TextField{Name: "course_book", Max: 240},
		&core.TextField{Name: "communication_language", Max: 120},
		&core.TextField{Name: "joined_on", Max: 32},
		&core.TextField{Name: "educational_notes", Max: 20000},
		&core.TextField{Name: "student_account_url", Max: 2048},
		&core.TextField{Name: "photo_path", Max: 512},
		&core.TextField{Name: "deleted_at", Max: 64},
		&core.TextField{Name: "created_at", Max: 64},
		&core.TextField{Name: "updated_at", Max: 64},
	}, []string{
		"CREATE UNIQUE INDEX idx_mawaeidi_students_username_owner ON mawaeidi_students (user_id, lower(trim(username)))",
		"CREATE INDEX idx_mawaeidi_students_owner_deleted ON mawaeidi_students (user_id, deleted_at)",
	}, own, own, ownCreate, ownUpdate, types.Pointer(`@request.auth.id != "" && user_id = @request.auth.id && deleted_at != ""`)); err != nil {
		return err
	}

	// 5. mawaeidi_student_history (server-written only)
	if err := ensureBaseCollection(app, "mawaeidi_student_history", []core.Field{
		&core.TextField{Name: "user_id", Required: true, Max: 64},
		&core.TextField{Name: "student_id", Required: true, Max: 64},
		&core.TextField{Name: "student_name", Max: 300},
		&core.TextField{Name: "action", Required: true, Max: 32},
		&core.JSONField{Name: "changes", MaxSize: 1 * 1024 * 1024},
		&core.TextField{Name: "changed_at", Max: 64},
	}, []string{
		"CREATE INDEX idx_mawaeidi_student_history_owner_date ON mawaeidi_student_history (user_id, changed_at)",
		"CREATE INDEX idx_mawaeidi_student_history_student_date ON mawaeidi_student_history (user_id, student_id, changed_at)",
	}, own, own, nil, nil, nil); err != nil {
		return err
	}

	// 6. mawaeidi_student_photo_cleanup
	if err := ensureBaseCollection(app, "mawaeidi_student_photo_cleanup", []core.Field{
		&core.TextField{Name: "user_id", Required: true, Max: 64},
		&core.TextField{Name: "photo_path", Required: true, Max: 512},
		&core.TextField{Name: "created_at", Max: 64},
	}, []string{
		"CREATE UNIQUE INDEX idx_mawaeidi_photo_cleanup_owner_path ON mawaeidi_student_photo_cleanup (user_id, photo_path)",
	}, own, own, nil, nil, own); err != nil {
		return err
	}

	// 7. mawaeidi_student_followups
	if err := ensureBaseCollection(app, "mawaeidi_student_followups", []core.Field{
		&core.TextField{Name: "user_id", Required: true, Max: 64},
		&core.TextField{Name: "student_id", Required: true, Max: 64},
		&core.TextField{Name: "kind", Max: 32},
		&core.TextField{Name: "body", Required: true, Max: 2000},
		&core.TextField{Name: "due_on", Max: 32},
		&core.TextField{Name: "done_at", Max: 64},
		&core.TextField{Name: "created_at", Max: 64},
	}, []string{
		"CREATE INDEX idx_mawaeidi_followups_owner_student ON mawaeidi_student_followups (user_id, student_id, created_at)",
	}, own, own, ownCreate, ownUpdate, own); err != nil {
		return err
	}

	// Teacher-only lesson notes stay out of schedule exports and support previews.
	// A replacement and its original slot share a single recap.
	if err := ensureBaseCollection(app, "mawaeidi_lesson_recaps", []core.Field{
		&core.TextField{Name: "user_id", Required: true, Max: 64},
		&core.TextField{Name: "lesson_id", Required: true, Max: 120},
		&core.TextField{Name: "student_id", Max: 64},
		&core.TextField{Name: "source_slot", Required: true, Max: 16},
		&core.TextField{Name: "session_slot", Required: true, Max: 16},
		&core.TextField{Name: "topic", Required: true, Max: 180},
		&core.TextField{Name: "homework", Max: 600},
		&core.TextField{Name: "next_step", Max: 1000},
		&core.NumberField{Name: "revision", OnlyInt: true},
	}, []string{
		"CREATE UNIQUE INDEX idx_recap_source ON mawaeidi_lesson_recaps (user_id, lesson_id, source_slot)",
		"CREATE INDEX idx_recap_student ON mawaeidi_lesson_recaps (user_id, student_id, session_slot)",
	}, own, own, nil, nil, nil); err != nil {
		return err
	}

	// What the teacher charges and what came in. Kept apart from the lesson: an
	// older app rewrites lessons without fields it does not know, and deleting a
	// lesson must not change the income of a past month.
	if err := ensureBaseCollection(app, "mawaeidi_money", []core.Field{
		&core.TextField{Name: "user_id", Required: true, Max: 64},
		&core.TextField{Name: "lesson_id", Required: true, Max: 120},
		&core.SelectField{Name: "kind", Required: true, MaxSelect: 1, Values: []string{"price", "payment"}},
		&core.TextField{Name: "per", Max: 16},
		&core.TextField{Name: "on_date", Required: true, Max: 10, Pattern: `^\d{4}-\d{2}-\d{2}$`},
		&core.NumberField{Name: "amount", Min: types.Pointer(0.0), Max: types.Pointer(1e9)},
		&core.TextField{Name: "currency", Required: true, Max: 8},
		&core.TextField{Name: "title", Max: 300},
		&core.TextField{Name: "detail", Max: 200},
		&core.TextField{Name: "note", Max: 500},
		&core.TextField{Name: "created_at", Max: 64},
	}, []string{
		"CREATE INDEX idx_mawaeidi_money_owner ON mawaeidi_money (user_id, lesson_id, on_date)",
	}, own, own, ownCreate, ownUpdate, own); err != nil {
		return err
	}

	// 8. mawaeidi_world_clock_settings
	if err := ensureBaseCollection(app, "mawaeidi_world_clock_settings", []core.Field{
		&core.TextField{Name: "user_id", Required: true, Max: 64},
		&core.TextField{Name: "base_zone", Max: 120},
		&core.JSONField{Name: "zones", MaxSize: 65536},
		&core.NumberField{Name: "version"},
		&core.TextField{Name: "updated_at", Max: 64},
	}, []string{
		"CREATE UNIQUE INDEX idx_mawaeidi_world_clock_user ON mawaeidi_world_clock_settings (user_id)",
	}, own, own, ownCreate, ownUpdate, own); err != nil {
		return err
	}

	// 9. mawaeidi_attendance_groups
	if err := ensureBaseCollection(app, "mawaeidi_attendance_groups", []core.Field{
		&core.TextField{Name: "user_id", Required: true, Max: 64},
		&core.TextField{Name: "lesson_id", Required: true, Max: 120},
		&core.TextField{Name: "name", Max: 300},
		&core.TextField{Name: "active_since", Max: 32},
	}, []string{
		"CREATE UNIQUE INDEX idx_mawaeidi_att_groups_owner_lesson ON mawaeidi_attendance_groups (user_id, lesson_id)",
	}, own, own, ownCreate, ownUpdate, own); err != nil {
		return err
	}

	// 10. mawaeidi_attendance_sessions
	if err := ensureBaseCollection(app, "mawaeidi_attendance_sessions", []core.Field{
		&core.TextField{Name: "user_id", Required: true, Max: 64},
		&core.TextField{Name: "lesson_id", Required: true, Max: 120},
		&core.TextField{Name: "source_date", Required: true, Max: 32},
		&core.TextField{Name: "source_time", Required: true, Max: 32},
		&core.TextField{Name: "session_date", Required: true, Max: 32},
		&core.TextField{Name: "session_time", Required: true, Max: 32},
		&core.TextField{Name: "topic", Max: 2000},
		&core.JSONField{Name: "students", MaxSize: 512 * 1024},
		&core.NumberField{Name: "revision"},
	}, []string{
		"CREATE UNIQUE INDEX idx_mawaeidi_att_sessions_pk ON mawaeidi_attendance_sessions (user_id, lesson_id, source_date, source_time)",
		"CREATE INDEX idx_mawaeidi_att_sessions_date ON mawaeidi_attendance_sessions (user_id, lesson_id, session_date)",
	}, own, own, ownCreate, ownUpdate, own); err != nil {
		return err
	}

	// 11. mawaeidi_events
	if err := ensureBaseCollection(app, "mawaeidi_events", []core.Field{
		&core.TextField{Name: "user_id", Required: true, Max: 64},
		&core.TextField{Name: "title", Required: true, Max: 140},
		&core.TextField{Name: "starts_at", Required: true, Max: 64},
		&core.TextField{Name: "meeting_url", Max: 1000},
		&core.TextField{Name: "location", Max: 180},
		&core.TextField{Name: "notes", Max: 1200},
		&core.JSONField{Name: "reminder_leads", MaxSize: 4096},
		&core.NumberField{Name: "revision"},
		&core.TextField{Name: "updated_at", Max: 64},
	}, []string{
		"CREATE INDEX idx_mawaeidi_events_owner_start ON mawaeidi_events (user_id, starts_at)",
	}, own, own, ownCreate, ownUpdate, own); err != nil {
		return err
	}

	// 12. mawaeidi_push_subscriptions
	if err := ensureBaseCollection(app, "mawaeidi_push_subscriptions", []core.Field{
		&core.TextField{Name: "user_id", Required: true, Max: 64},
		&core.TextField{Name: "endpoint", Required: true, Max: 2048},
		&core.TextField{Name: "p256dh", Required: true, Max: 512},
		&core.TextField{Name: "auth_key", Required: true, Max: 512},
		&core.TextField{Name: "timezone", Max: 100},
		&core.NumberField{Name: "lead_minutes"},
		&core.JSONField{Name: "lead_minutes_list", MaxSize: 4096},
		// «الحصة دي اتاخدت؟» after each lesson: "on", "off", or empty for devices that never asked for it
		&core.TextField{Name: "ask_mode", Max: 8},
		&core.TextField{Name: "created_at", Max: 64},
		&core.TextField{Name: "updated_at", Max: 64},
	}, []string{
		"CREATE UNIQUE INDEX idx_mawaeidi_push_endpoint ON mawaeidi_push_subscriptions (endpoint)",
		"CREATE INDEX idx_mawaeidi_push_user ON mawaeidi_push_subscriptions (user_id)",
	}, own, own, ownCreate, ownUpdate, own); err != nil {
		return err
	}

	// 13. mawaeidi_notification_log (server-only)
	if err := ensureBaseCollection(app, "mawaeidi_notification_log", []core.Field{
		&core.TextField{Name: "subscription_id", Required: true, Max: 64},
		&core.TextField{Name: "lesson_id", Required: true, Max: 120},
		&core.TextField{Name: "occurrence_at", Required: true, Max: 64},
		&core.NumberField{Name: "lead_minutes"},
		&core.TextField{Name: "status", Max: 32},
		&core.NumberField{Name: "attempt_count"},
		&core.TextField{Name: "claimed_at", Max: 64},
		&core.TextField{Name: "sent_at", Max: 64},
		&core.TextField{Name: "last_error", Max: 1000},
	}, []string{
		"CREATE UNIQUE INDEX idx_mawaeidi_notif_dedup ON mawaeidi_notification_log (subscription_id, lesson_id, occurrence_at, lead_minutes)",
		"CREATE INDEX idx_mawaeidi_notif_claimed ON mawaeidi_notification_log (status, claimed_at)",
	}, nil, nil, nil, nil, nil); err != nil {
		return err
	}

	// 14. mawaeidi_usage_admins
	if err := ensureBaseCollection(app, "mawaeidi_usage_admins", []core.Field{
		&core.TextField{Name: "user_id", Required: true, Max: 64},
		&core.TextField{Name: "created_at", Max: 64},
	}, []string{
		"CREATE UNIQUE INDEX idx_mawaeidi_usage_admins_user ON mawaeidi_usage_admins (user_id)",
	}, own, own, nil, nil, nil); err != nil {
		return err
	}

	// 15. mawaeidi_usage_sessions
	if err := ensureBaseCollection(app, "mawaeidi_usage_sessions", []core.Field{
		&core.TextField{Name: "user_id", Required: true, Max: 64},
		&core.TextField{Name: "session_key", Required: true, Max: 64},
		&core.TextField{Name: "started_at", Max: 64},
		&core.TextField{Name: "last_seen_at", Max: 64},
		&core.NumberField{Name: "active_seconds"},
		&core.TextField{Name: "client_type", Max: 32},
		&core.TextField{Name: "app_version", Max: 64},
	}, []string{
		"CREATE UNIQUE INDEX idx_mawaeidi_usage_sessions_pk ON mawaeidi_usage_sessions (user_id, session_key)",
		"CREATE INDEX idx_mawaeidi_usage_sessions_started ON mawaeidi_usage_sessions (started_at)",
	}, own, own, ownCreate, ownUpdate, own); err != nil {
		return err
	}

	// 16. mawaeidi_password_change_events
	pceRead := types.Pointer(`@request.auth.id != "" && (user_id = @request.auth.id || @collection.mawaeidi_usage_admins.user_id ?= @request.auth.id)`)
	if err := ensureBaseCollection(app, "mawaeidi_password_change_events", []core.Field{
		&core.TextField{Name: "user_id", Required: true, Max: 64},
		&core.TextField{Name: "changed_at", Max: 64},
	}, []string{
		"CREATE UNIQUE INDEX idx_mawaeidi_pwd_change_user ON mawaeidi_password_change_events (user_id)",
	}, pceRead, pceRead, ownCreate, ownUpdate, nil); err != nil {
		return err
	}

	// 17. mawaeidi_admin_vault_config
	if err := ensureBaseCollection(app, "mawaeidi_admin_vault_config", []core.Field{
		&core.TextField{Name: "owner_user_id", Required: true, Max: 64},
		&core.TextField{Name: "kdf_salt", Required: true, Max: 120},
		&core.TextField{Name: "check_iv", Required: true, Max: 120},
		&core.TextField{Name: "check_ciphertext", Required: true, Max: 900},
		&core.TextField{Name: "created_at", Max: 64},
	}, []string{
		"CREATE UNIQUE INDEX idx_mawaeidi_vault_cfg_owner ON mawaeidi_admin_vault_config (owner_user_id)",
	}, adminOwn, adminOwn, adminOwnCreate, nil, nil); err != nil {
		return err
	}

	// 18. mawaeidi_admin_vault_entries
	if err := ensureBaseCollection(app, "mawaeidi_admin_vault_entries", []core.Field{
		&core.TextField{Name: "owner_user_id", Required: true, Max: 64},
		&core.TextField{Name: "target_user_id", Required: true, Max: 64},
		&core.TextField{Name: "iv", Required: true, Max: 120},
		&core.TextField{Name: "ciphertext", Required: true, Max: 16500},
		&core.TextField{Name: "updated_at", Max: 64},
	}, []string{
		"CREATE UNIQUE INDEX idx_mawaeidi_vault_entries_pk ON mawaeidi_admin_vault_entries (owner_user_id, target_user_id)",
	}, adminOwn, adminOwn, adminOwnCreate, adminOwn, adminOwn); err != nil {
		return err
	}

	// 19. mawaeidi_admin_support_audit (server-only)
	if err := ensureBaseCollection(app, "mawaeidi_admin_support_audit", []core.Field{
		&core.TextField{Name: "actor_user_id", Required: true, Max: 64},
		&core.TextField{Name: "target_user_id", Required: true, Max: 64},
		&core.TextField{Name: "reason", Required: true, Max: 240},
		&core.TextField{Name: "event_type", Max: 64},
		&core.TextField{Name: "created_at", Max: 64},
	}, []string{
		"CREATE INDEX idx_mawaeidi_support_audit_actor ON mawaeidi_admin_support_audit (actor_user_id, created_at)",
	}, nil, nil, nil, nil, nil); err != nil {
		return err
	}

	// 20. mawaeidi_admin_password_entries (server-only)
	if err := ensureBaseCollection(app, "mawaeidi_admin_password_entries", []core.Field{
		&core.TextField{Name: "user_id", Required: true, Max: 64},
		&core.TextField{Name: "encrypted_password", Required: true, Max: 2048},
		&core.TextField{Name: "website", Max: 300},
		&core.TextField{Name: "note", Max: 500},
		&core.TextField{Name: "updated_at", Max: 64},
	}, []string{
		"CREATE UNIQUE INDEX idx_mawaeidi_admin_pwd_user ON mawaeidi_admin_password_entries (user_id)",
	}, nil, nil, nil, nil, nil); err != nil {
		return err
	}

	// 20b. mawaeidi_admin_board (server-only): each admin's own order and favourites
	if err := ensureBaseCollection(app, "mawaeidi_admin_board", []core.Field{
		&core.TextField{Name: "owner_user_id", Required: true, Max: 64},
		&core.JSONField{Name: "order_ids", MaxSize: 256 * 1024},
		&core.JSONField{Name: "favorite_ids", MaxSize: 256 * 1024},
		&core.TextField{Name: "sort_by", Max: 16},
		&core.TextField{Name: "updated_at", Max: 64},
	}, []string{
		"CREATE UNIQUE INDEX idx_mawaeidi_admin_board_owner ON mawaeidi_admin_board (owner_user_id)",
	}, nil, nil, nil, nil, nil); err != nil {
		return err
	}

	// 21. mawaeidi_storage_files (replaces private Storage buckets: mawaeidi-student-photos & mawaeidi-avatars)
	if err := ensureBaseCollection(app, "mawaeidi_storage_files", []core.Field{
		&core.TextField{Name: "user_id", Required: true, Max: 64},
		&core.TextField{Name: "bucket", Required: true, Max: 120},
		&core.TextField{Name: "path", Required: true, Max: 512},
		&core.FileField{
			Name:      "file",
			MaxSelect: 1,
			MaxSize:   10 << 20,
			MimeTypes: []string{"image/jpeg", "image/png", "image/webp"},
			Protected: true,
		},
		&core.TextField{Name: "updated_at", Max: 64},
	}, []string{
		"CREATE UNIQUE INDEX idx_mawaeidi_storage_bucket_path ON mawaeidi_storage_files (bucket, path)",
		"CREATE INDEX idx_mawaeidi_storage_user ON mawaeidi_storage_files (user_id)",
	}, own, own, ownCreate, ownUpdate, own); err != nil {
		return err
	}

	return nil
}
