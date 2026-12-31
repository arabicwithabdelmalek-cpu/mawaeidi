package main

import (
	"slices"
	"testing"
)

// The live server sets MAWAEIDI_ALLOWED_ORIGINS to the website only. The
// Android app must still be able to sign in.
func TestAndroidAppOriginIsAlwaysAllowed(t *testing.T) {
	for name, env := range map[string]string{
		"unset":            "",
		"website only":     "https://mawaeidi.online, https://www.mawaeidi.online",
		"already included": "https://mawaeidi.online,https://localhost",
	} {
		t.Run(name, func(t *testing.T) {
			t.Setenv("MAWAEIDI_ALLOWED_ORIGINS", env)
			origins := allowedOrigins()
			if !slices.Contains(origins, "https://mawaeidi.online") {
				t.Fatalf("the website is missing from %v", origins)
			}
			count := 0
			for _, origin := range origins {
				if origin == "https://localhost" {
					count++
				}
			}
			if count != 1 {
				t.Fatalf("expected the app origin exactly once, got %v", origins)
			}
		})
	}
}

func TestAllowedOriginsStaysAClosedList(t *testing.T) {
	t.Setenv("MAWAEIDI_ALLOWED_ORIGINS", "https://mawaeidi.online")
	if got := allowedOrigins(); !slices.Equal(got, []string{"https://mawaeidi.online", "https://localhost"}) {
		t.Fatalf("unexpected origins %v", got)
	}
}
