package main

import (
	"testing"

	"github.com/pocketbase/pocketbase/core"
)

func TestMailConfigured(t *testing.T) {
	settings := &core.Settings{}
	settings.SMTP = core.SMTPConfig{Enabled: true, Host: "smtp-relay.brevo.com"}
	if !mailConfigured(settings) {
		t.Fatal("expected mail to be configured when SMTP is enabled with a host")
	}

	settings.SMTP = core.SMTPConfig{Enabled: true, Host: "   "}
	if mailConfigured(settings) {
		t.Fatal("expected a blank host to count as not configured")
	}

	settings.SMTP = core.SMTPConfig{Enabled: false, Host: "smtp-relay.brevo.com"}
	if mailConfigured(settings) {
		t.Fatal("expected disabled SMTP to count as not configured")
	}

	if mailConfigured(nil) {
		t.Fatal("expected nil settings to count as not configured")
	}
}
