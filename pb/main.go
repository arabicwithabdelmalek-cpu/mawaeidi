package main

import (
	"log"
	"net/http"
	"os"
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

func allowedOrigins() []string {
	raw := strings.TrimSpace(os.Getenv("MAWAEIDI_ALLOWED_ORIGINS"))
	if raw == "" {
		return []string{
			"https://mawaeidi.online",
			"https://www.mawaeidi.online",
			"https://arabicwithabdelmalek-cpu.github.io",
			"http://localhost:3000",
			"http://127.0.0.1:3000",
			"http://localhost:8080",
			"http://127.0.0.1:8080",
		}
	}
	parts := strings.Split(raw, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		if s := strings.TrimSpace(p); s != "" {
			out = append(out, s)
		}
	}
	return out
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
