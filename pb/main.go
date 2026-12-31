package main

import (
	"fmt"
	"log"
	"net/http"
	"os"
	"slices"
	"strconv"
	"strings"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

func main() {
	app := pocketbase.New()

	registerHooks(app)

	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		if err := ensureSchema(e.App); err != nil {
			return err
		}
		if err := ensureSuperuserFromEnv(e.App); err != nil {
			log.Printf("warning: superuser bootstrap failed: %v", err)
		}
		if err := ensureAppMetaFromEnv(e.App); err != nil {
			log.Printf("warning: app settings update failed: %v", err)
		}
		if err := ensureMailerFromEnv(e.App); err != nil {
			log.Printf("warning: mail settings update failed: %v", err)
		}
		if err := ensureBackupsFromEnv(e.App); err != nil {
			log.Printf("warning: backup settings update failed: %v", err)
		}

		// Configure CORS to allow mawaeidi.online and local testing origins.
		e.Router.Bind(apis.CORS(apis.CORSConfig{
			AllowOrigins: allowedOrigins(),
			AllowMethods: []string{http.MethodGet, http.MethodHead, http.MethodPut, http.MethodPatch, http.MethodPost, http.MethodDelete, http.MethodOptions},
			AllowHeaders: []string{"Origin", "Content-Type", "Accept", "Authorization", "apikey", "x-client-info", "x-mawaeidi-cron-secret"},
			MaxAge:       86400,
		}))

		registerRoutes(e)
		registerReminderCron(e.App)

		return e.Next()
	})

	if err := app.Start(); err != nil {
		log.Fatal(err)
	}
}

// nativeAppOrigins is where the Android app (Capacitor) serves its bundled
// pages from. MAWAEIDI_ALLOWED_ORIGINS replaces the website list below, so
// these are always added: without them every sign-in from the app is blocked
// by the browser engine and looks like a wrong password.
var nativeAppOrigins = []string{"https://localhost"}

func withNativeApp(origins []string) []string {
	for _, native := range nativeAppOrigins {
		if !slices.Contains(origins, native) {
			origins = append(origins, native)
		}
	}
	return origins
}

func allowedOrigins() []string {
	raw := strings.TrimSpace(os.Getenv("MAWAEIDI_ALLOWED_ORIGINS"))
	if raw == "" {
		return withNativeApp([]string{
			"https://mawaeidi.online",
			"https://www.mawaeidi.online",
			"https://arabicwithabdelmalek-cpu.github.io",
			"http://localhost:3000",
			"http://127.0.0.1:3000",
			"http://localhost:8080",
			"http://127.0.0.1:8080",
		})
	}
	parts := strings.Split(raw, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		if s := strings.TrimSpace(p); s != "" {
			out = append(out, s)
		}
	}
	return withNativeApp(out)
}

func ensureAppMetaFromEnv(app core.App) error {
	settings := app.Settings()
	changed := false
	appURL := strings.TrimRight(strings.TrimSpace(os.Getenv("MAWAEIDI_APP_URL")), "/")
	if appURL == "" {
		appURL = "https://mawaeidi.online"
	}
	if settings.Meta.AppURL != appURL {
		settings.Meta.AppURL = appURL
		changed = true
	}
	if settings.Meta.AppName != "Mawaeidi" {
		settings.Meta.AppName = "Mawaeidi"
		changed = true
	}
	if !changed {
		return nil
	}
	return app.Save(settings)
}

// ensureMailerFromEnv keeps SMTP configuration in Coolify instead of the
// dashboard, so a fresh container volume is still able to send password resets.
func ensureMailerFromEnv(app core.App) error {
	host := strings.TrimSpace(os.Getenv("MAWAEIDI_SMTP_HOST"))
	if host == "" {
		return nil
	}
	port := 587
	if raw := strings.TrimSpace(os.Getenv("MAWAEIDI_SMTP_PORT")); raw != "" {
		parsed, err := strconv.Atoi(raw)
		if err != nil || parsed <= 0 || parsed > 65535 {
			return fmt.Errorf("invalid MAWAEIDI_SMTP_PORT %q", raw)
		}
		port = parsed
	}
	senderAddress := strings.TrimSpace(os.Getenv("MAWAEIDI_MAIL_FROM"))
	if senderAddress == "" {
		senderAddress = "admin@mawaeidi.online"
	}
	senderName := strings.TrimSpace(os.Getenv("MAWAEIDI_MAIL_FROM_NAME"))
	if senderName == "" {
		senderName = "مواعيدي"
	}
	tls := strings.EqualFold(strings.TrimSpace(os.Getenv("MAWAEIDI_SMTP_TLS")), "true")

	settings := app.Settings()
	settings.SMTP.Enabled = true
	settings.SMTP.Host = host
	settings.SMTP.Port = port
	settings.SMTP.Username = strings.TrimSpace(os.Getenv("MAWAEIDI_SMTP_USERNAME"))
	settings.SMTP.Password = os.Getenv("MAWAEIDI_SMTP_PASSWORD")
	settings.SMTP.TLS = tls
	settings.SMTP.AuthMethod = "PLAIN"
	settings.Meta.SenderAddress = senderAddress
	settings.Meta.SenderName = senderName
	return app.Save(settings)
}

// ensureBackupsFromEnv keeps the snapshot schedule in Coolify so a rebuilt
// container still archives SQLite + uploads nightly and prunes old copies.
// PocketBase re-registers its autobackup cron whenever settings are saved.
func ensureBackupsFromEnv(app core.App) error {
	cron := strings.TrimSpace(os.Getenv("MAWAEIDI_BACKUP_CRON"))
	if cron == "" {
		return nil
	}
	keep := 7
	if raw := strings.TrimSpace(os.Getenv("MAWAEIDI_BACKUP_KEEP")); raw != "" {
		parsed, err := strconv.Atoi(raw)
		if err != nil || parsed <= 0 || parsed > 60 {
			return fmt.Errorf("invalid MAWAEIDI_BACKUP_KEEP %q", raw)
		}
		keep = parsed
	}
	settings := app.Settings()
	settings.Backups.Cron = cron
	settings.Backups.CronMaxKeep = keep
	return app.Save(settings)
}

func ensureSuperuserFromEnv(app core.App) error {
	email := strings.TrimSpace(os.Getenv("PB_SUPERUSER_EMAIL"))
	password := os.Getenv("PB_SUPERUSER_PASSWORD")
	if email == "" || password == "" {
		return nil
	}
	col, err := app.FindCollectionByNameOrId(core.CollectionNameSuperusers)
	if err != nil {
		return err
	}
	existing, err := app.FindAuthRecordByEmail(col, email)
	if err == nil && existing != nil {
		return nil
	}
	record := core.NewRecord(col)
	record.SetEmail(email)
	record.SetPassword(password)
	return app.Save(record)
}
