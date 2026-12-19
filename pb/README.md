# Mawaeidi PocketBase backend

Self-hosted replacement for the Supabase project the Mawaeidi app used to run on.
It is a normal PocketBase application (Go) with a small compatibility layer on top:

- `pb-compat.js` (repo root) re-implements the subset of `supabase-js` the frontend
  uses, so the app keeps calling `cloud.from(...)`, `cloud.auth`, `cloud.storage`
  and `cloud.channel(...)` unchanged.
- `pb/` (this folder) holds the Go server: schema, rules, RPCs, auth helpers,
  storage endpoints, admin endpoints and web-push delivery.

## Local development

```bash
cd pb
PB_SUPERUSER_EMAIL=admin@local.test \
PB_SUPERUSER_PASSWORD=local-test-password-1 \
go run . serve --http=127.0.0.1:8090 --dir=./pb_data
```

On first start the server creates every collection, index and access rule
(`schema.go`), then the superuser from `PB_SUPERUSER_*`.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `PB_SUPERUSER_EMAIL` / `PB_SUPERUSER_PASSWORD` | Superuser created on first boot. |
| `MAWAEIDI_APP_URL` | Public frontend URL, used in password-reset emails (default `https://mawaeidi.online`). |
| `MAWAEIDI_ALLOWED_ORIGINS` | Comma separated CORS origins (defaults cover the production domains, the Android app origin `https://localhost` and localhost). If you set it in Coolify, include `https://localhost` so the Android app can connect. |
| `MAWAEIDI_VAULT_KEY` | Base64 (or 32+ char) key for AES-256-GCM encryption of admin-managed credentials. Generated into `<data dir>/mawaeidi_vault.key` when missing — keep the volume to keep it. |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` | Web-push credentials for reminder notifications. |
| `MAWAEIDI_SMTP_HOST` / `_PORT` / `_USERNAME` / `_PASSWORD` / `_TLS` | SMTP relay used for password-reset emails. Setting the host enables mail; port defaults to 587. |
| `MAWAEIDI_MAIL_FROM` / `MAWAEIDI_MAIL_FROM_NAME` | Sender address and display name (defaults `admin@mawaeidi.online` / `مواعيدي`). |
| `MAWAEIDI_BACKUP_CRON` / `MAWAEIDI_BACKUP_KEEP` | Nightly autobackup schedule (cron) and how many snapshots to keep (default 7). Setting the cron turns it on. |

Sign-in lock: after 5 wrong passwords for the same e-mail within 15 minutes, sign-in
for that e-mail answers `429 too_many_attempts` for 15 minutes (`pb/loginlock.go`). A
correct sign-in clears the count, and a completed password reset or password change
clears the lock. The counts are also saved in a private SQLite table
(`_mawaeidi_login_locks`, not reachable through the API), so a lock survives a
server restart.

Backups are ZIP snapshots of the SQLite database plus uploaded files, written to
`<data dir>/backups` and downloadable from `api.mawaeidi.online/_/` → **Settings →
Backups**. They live on the same volume, so download one occasionally for an
off-server copy.

SMTP can be configured either from the PocketBase admin UI (Settings → Mail
settings) or through the `MAWAEIDI_SMTP_*` variables above; the reset template is
Arabic and links to `{APP_URL}/?type=recovery&token={TOKEN}`.

## Migrating the Supabase Cloud data

`pb/migration/copy-from-supabase.mjs` copies users, every `mawaeidi_*` table and
both storage buckets. Users keep their Supabase ids, so all owner-scoped rows
stay attached.

```bash
SUPABASE_URL=https://<project>.supabase.co \
SUPABASE_SERVICE_ROLE_KEY=<service role key> \
PB_URL=https://api.mawaeidi.online \
PB_SUPERUSER_EMAIL=... PB_SUPERUSER_PASSWORD=... \
node pb/migration/copy-from-supabase.mjs --dry-run
```

Passwords survive too: run `select id, email, encrypted_password from auth.users;`
in the Supabase SQL editor, export the result as CSV and set
`SUPABASE_USERS_CSV=/path/to/users.csv`. Supabase and PocketBase both store
bcrypt, so `POST /api/mawaeidi/import/passwords` (superuser only) copies the
hashes and accounts sign in with their existing passwords. Without the CSV each
migrated account gets a random password and has to use "forgot password".

## HTTP surface

Native PocketBase REST (`/api/collections/...`) is used by `pb-compat.js`.
The following custom routes exist on top of it, grouped under `/api/mawaeidi`:

| Route | Replaces |
| --- | --- |
| `POST /rpc/{name}` | Supabase RPC functions (schedule CAS, attendance, trash, world clock, …). |
| `POST /auth/recovery` | Recovery-link metadata lookup. |
| `GET /meta` | Capability flags; `mail_ready` tells the auth screens whether a reset email can be sent. |
| `POST /auth/change-password`, `/auth/change-email` | Supabase `updateUser`. |
| `POST /storage/{bucket}` | `storage.upload` |
| `POST /storage-sign/{bucket}` | `storage.createSignedUrl(s)` |
| `DELETE /storage/{bucket}` | `storage.remove` |
| `GET /files/{id}?exp=&sig=` | Short-lived signed download (HMAC, 1 h). |
| `POST /functions/v1/mawaeidi-push-test` | Edge function of the same name. |
| `POST /functions/v1/mawaeidi-admin-accounts` | Edge function of the same name. |

## Collections

`mawaeidi_data`, `mawaeidi_students`, `mawaeidi_attendance_*`, `mawaeidi_trash`,
`mawaeidi_history`, `mawaeidi_admin_*`, `mawaeidi_push_*`, `mawaeidi_storage_files`,
… (see `schema.go`). Every user-scoped collection uses owner rules
(`user_id = @request.auth.id`); record ids are migrated UUIDs, so the id pattern
is relaxed to `^[a-zA-Z0-9_-]+$`.

## Deploying with Coolify

- Build pack: **Dockerfile**, base directory `/pb`.
- Domain: `api.mawaeidi.online` (TLS through Coolify/Traefik).
- Persistent volume: `/pb/pb_data` (database, uploads, vault key).
- Health check: `GET /api/health`.

Deployments are triggered by the GitHub webhook on this repository; pushing to
`main` rebuilds the image.
