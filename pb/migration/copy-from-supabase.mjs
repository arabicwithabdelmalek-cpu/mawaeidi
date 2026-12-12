#!/usr/bin/env node
/**
 * Copies the Mawaeidi Supabase Cloud project into the self-hosted PocketBase
 * instance.
 *
 * Usage (from the repository root):
 *
 *   SUPABASE_URL=https://<project>.supabase.co \
 *   SUPABASE_SERVICE_ROLE_KEY=<service role / secret key> \
 *   PB_URL=https://api.mawaeidi.online \
 *   PB_SUPERUSER_EMAIL=admin@mawaeidi.online \
 *   PB_SUPERUSER_PASSWORD=<superuser password> \
 *   node pb/migration/copy-from-supabase.mjs [--only=users,tables,storage] [--dry-run]
 *
 * Notes
 * - User ids are preserved, so every user-scoped row keeps its owner.
 * - Supabase hashes are bcrypt, like PocketBase. Run
 *   `select id, email, encrypted_password from auth.users;` in the Supabase SQL
 *   editor, save the result as CSV and point SUPABASE_USERS_CSV at it to keep
 *   the existing passwords. Without it, accounts need a reset.
 * - The script is idempotent: existing PocketBase records are patched instead
 *   of duplicated.
 */

import { randomBytes } from "node:crypto";

const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const SUPABASE_HEADERS = { apikey: SUPABASE_KEY };
if (!SUPABASE_KEY.startsWith("sb_secret_")) {
  SUPABASE_HEADERS.Authorization = "Bearer " + SUPABASE_KEY;
}
const PB_URL = (process.env.PB_URL || "").replace(/\/+$/, "");
const PB_EMAIL = process.env.PB_SUPERUSER_EMAIL || "";
const PB_PASSWORD = process.env.PB_SUPERUSER_PASSWORD || "";

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");
const onlyArg = process.argv.find(value => value.startsWith("--only="));
const only = new Set(onlyArg ? onlyArg.slice("--only=".length).split(",").map(v => v.trim()).filter(Boolean) : ["users", "tables", "storage"]);

// PocketBase-only collections are rebuilt by the server, never copied.
// Push subscriptions are skipped on purpose: the self-hosted VAPID key is new,
// so old endpoints would be rejected by the push services. Clients re-register
// when the user enables notifications again.
const SKIP_TABLES = new Set(["mawaeidi_storage_files", "mawaeidi_push_subscriptions"]);

const BUCKETS = ["mawaeidi-avatars", "mawaeidi-student-photos"];

function assertEnv() {
  const missing = Object.entries({
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: SUPABASE_KEY,
    PB_URL,
    PB_SUPERUSER_EMAIL: PB_EMAIL,
    PB_SUPERUSER_PASSWORD: PB_PASSWORD
  }).filter(([, value]) => !value).map(([key]) => key);
  if (missing.length) {
    console.error("Missing environment variables: " + missing.join(", "));
    process.exit(1);
  }
}

async function supabase(path) {
  const response = await fetch(SUPABASE_URL + path, {
    headers: SUPABASE_HEADERS
  });
  if (!response.ok) {
    throw new Error(`Supabase ${path} -> ${response.status} ${(await response.text()).slice(0, 200)}`);
  }
  return response;
}

async function supabaseRows(table, offset, limit) {
  const path = `/rest/v1/${table}?select=*&limit=${limit}&offset=${offset}`;
  const response = await supabase(path);
  return response.json();
}

let pbToken = "";

async function pb(path, options = {}) {
  const headers = Object.assign({}, options.headers || {});
  if (pbToken) headers.Authorization = pbToken;
  let body = options.body;
  if (body !== undefined && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  const response = await fetch(PB_URL + path, { method: options.method || "GET", headers, body });
  const text = await response.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = text; }
  }
  if (!response.ok) {
    const error = new Error(`PocketBase ${path} -> ${response.status} ${JSON.stringify(data).slice(0, 300)}`);
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

async function authenticate() {
  const data = await pb("/api/collections/_superusers/auth-with-password", {
    method: "POST",
    body: { identity: PB_EMAIL, password: PB_PASSWORD }
  });
  pbToken = data.token;
}

const schemaCache = new Map();

async function collectionSchema(name) {
  if (!schemaCache.has(name)) {
    const data = await pb(`/api/collections/${encodeURIComponent(name)}`);
    schemaCache.set(name, data);
  }
  return schemaCache.get(name);
}

function convertValue(fieldType, value) {
  if (value === null || value === undefined) {
    if (fieldType === "text" || fieldType === "email" || fieldType === "url") return "";
    if (fieldType === "number") return 0;
    if (fieldType === "bool") return false;
    return null;
  }
  return value;
}

function shapeRow(schema, row) {
  const out = {};
  for (const field of schema.fields) {
    if (!(field.name in row)) continue;
    out[field.name] = convertValue(field.type, row[field.name]);
  }
  return out;
}

async function recordExists(collection, id) {
  try {
    await pb(`/api/collections/${encodeURIComponent(collection)}/records/${encodeURIComponent(id)}`);
    return true;
  } catch (error) {
    if (error.status === 404) return false;
    throw error;
  }
}

function randomPassword() {
  return randomBytes(24).toString("base64url");
}

async function migrateUsers() {
  console.log("\n== users ==");
  let page = 1;
  let created = 0;
  let updated = 0;
  for (;;) {
    const data = await (await supabase(`/auth/v1/admin/users?page=${page}&per_page=1000`)).json();
    const users = data.users || [];
    if (!users.length) break;
    for (const user of users) {
      if (!user.email) continue;
      const meta = user.user_metadata || {};
      const payload = {
        id: user.id,
        email: user.email,
        verified: Boolean(user.email_confirmed_at || user.confirmed_at),
        name: typeof meta.full_name === "string" ? meta.full_name.slice(0, 200) : ""
      };
      try {
        if (dryRun) { created += 1; continue; }
        const exists = await recordExists("users", user.id);
        if (exists) {
          const patch = { email: payload.email, name: payload.name, verified: payload.verified };
          await pb(`/api/collections/users/records/${encodeURIComponent(user.id)}`, { method: "PATCH", body: patch });
          updated += 1;
        } else {
          const password = randomPassword();
          await pb("/api/collections/users/records", {
            method: "POST",
            body: Object.assign({}, payload, { password, passwordConfirm: password })
          });
          created += 1;
        }
      } catch (error) {
        console.warn(`  ! user ${user.email}: ${error.message}`);
      }
    }
    if (users.length < 1000) break;
    page += 1;
  }
  console.log(`  created ${created}, refreshed ${updated}`);
}

async function migrateTables() {
  console.log("\n== tables ==");
  const list = await pb("/api/collections?perPage=200");
  const names = (list.items || []).map(item => item.name).filter(name => name.startsWith("mawaeidi_"));
  const tables = names.filter(name => !SKIP_TABLES.has(name) && !name.startsWith("mawaeidi_admin_vault"));
  for (const table of tables) {
    const schema = await collectionSchema(table);
    let offset = 0;
    let total = 0;
    let written = 0;
    for (;;) {
      let rows;
      try {
        rows = await supabaseRows(table, offset, 1000);
      } catch (error) {
        // Table may not exist in the Supabase project (added later in PB only).
        console.log(`  - ${table}: skipped (${error.message})`);
        rows = [];
        break;
      }
      if (!rows.length) break;
      total += rows.length;
      for (const row of rows) {
        if (!row.id) continue;
        try {
          if (dryRun) { written += 1; continue; }
          const body = shapeRow(schema, row);
          const exists = await recordExists(table, row.id);
          if (exists) {
            await pb(`/api/collections/${encodeURIComponent(table)}/records/${encodeURIComponent(row.id)}`, { method: "PATCH", body });
          } else {
            await pb(`/api/collections/${encodeURIComponent(table)}/records`, { method: "POST", body });
          }
          written += 1;
        } catch (error) {
          console.warn(`  ! ${table} ${row.id}: ${error.message}`);
        }
      }
      offset += rows.length;
      if (rows.length < 1000) break;
    }
    console.log(`  ${table}: ${written}/${total} rows`);
  }
}

// Supabase hashes are bcrypt as well, so the exported hashes can be copied
// straight in and every account keeps its password.
async function importPasswordHashes(csvPath) {
  const fs = await import("node:fs/promises");
  let text;
  try {
    text = await fs.readFile(csvPath, "utf8");
  } catch (error) {
    console.warn(`  ! passwords: cannot read ${csvPath}: ${error.message}`);
    return;
  }
  const rows = parseCsv(text);
  if (!rows.length) {
    console.log("  passwords: empty csv");
    return;
  }
  const header = rows[0].map(value => value.trim().toLowerCase());
  const idIndex = header.indexOf("id");
  const emailIndex = header.indexOf("email");
  const hashIndex = header.findIndex(value => value === "encrypted_password" || value === "password_hash" || value === "hash");
  if (idIndex < 0 || hashIndex < 0) {
    console.warn("  ! passwords: csv needs id and encrypted_password columns");
    return;
  }
  const users = [];
  for (const row of rows.slice(1)) {
    const id = (row[idIndex] || "").trim();
    const hash = (row[hashIndex] || "").trim();
    if (!id || !hash) continue;
    users.push({ id, email: emailIndex >= 0 ? (row[emailIndex] || "").trim() : "", hash });
  }
  let updated = 0;
  let missing = 0;
  let invalid = 0;
  for (let index = 0; index < users.length; index += 200) {
    const chunk = users.slice(index, index + 200);
    if (dryRun) {
      updated += chunk.length;
      continue;
    }
    const reply = await pb("/api/mawaeidi/import/passwords", { method: "POST", body: { users: chunk } });
    updated += reply.updated || 0;
    missing += (reply.missing || []).length;
    invalid += (reply.invalid || []).length;
  }
  console.log(`  passwords: ${updated}/${users.length} hashes applied, ${missing} without a matching user, ${invalid} malformed`);
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 1; } else { quoted = false; }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') { quoted = true; continue; }
    if (char === ",") { row.push(field); field = ""; continue; }
    if (char === "\n") { row.push(field); rows.push(row); row = []; field = ""; continue; }
    if (char === "\r") continue;
    field += char;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter(entry => entry.some(value => value !== ""));
}

async function listObjects(bucket, prefix) {
  const response = await fetch(SUPABASE_URL + `/storage/v1/object/list/${encodeURIComponent(bucket)}`, {
    method: "POST",
    headers: {
      ...SUPABASE_HEADERS,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ prefix, limit: 1000, offset: 0, sortBy: { column: "name", order: "asc" } })
  });
  if (!response.ok) {
    throw new Error(`list ${bucket}/${prefix} -> ${response.status}`);
  }
  const items = await response.json();
  const files = [];
  for (const item of items) {
    const path = prefix ? prefix + "/" + item.name : item.name;
    if (item.id === null || item.id === undefined) {
      files.push(...await listObjects(bucket, path));
    } else {
      files.push(path);
    }
  }
  return files;
}

async function migrateStorage() {
  console.log("\n== storage ==");
  for (const bucket of BUCKETS) {
    let files;
    try {
      files = await listObjects(bucket, "");
    } catch (error) {
      console.log(`  - ${bucket}: skipped (${error.message})`);
      continue;
    }
    let uploaded = 0;
    for (const path of files) {
      const owner = path.split("/")[0];
      try {
        const exists = await recordExists("users", owner);
        if (!exists) {
          console.warn(`  ! ${bucket}/${path}: owner ${owner} is not a migrated user`);
          continue;
        }
        if (dryRun) { uploaded += 1; continue; }
        const response = await supabase(`/storage/v1/object/${encodeURIComponent(bucket)}/${path.split("/").map(encodeURIComponent).join("/")}`);
        const buffer = Buffer.from(await response.arrayBuffer());
        const form = new FormData();
        form.append("path", path);
        form.append("upsert", "true");
        form.append("file", new Blob([buffer]), path.split("/").pop());
        await fetch(PB_URL + `/api/mawaeidi/storage/${encodeURIComponent(bucket)}`, {
          method: "POST",
          headers: { Authorization: pbToken },
          body: form
        }).then(async reply => {
          if (!reply.ok) throw new Error(await reply.text());
        });
        uploaded += 1;
      } catch (error) {
        console.warn(`  ! ${bucket}/${path}: ${error.message}`);
      }
    }
    console.log(`  ${bucket}: ${uploaded}/${files.length} files`);
  }
}

async function main() {
  assertEnv();
  console.log(dryRun ? "DRY RUN — nothing is written" : "Migrating Supabase -> PocketBase");
  await authenticate();
  if (only.has("users")) await migrateUsers();
  if (only.has("tables")) await migrateTables();
  if (only.has("storage")) await migrateStorage();
  const csvPath = process.env.SUPABASE_USERS_CSV || "";
  if (csvPath && only.has("users")) await importPasswordHashes(csvPath);
  console.log("\nDone.");
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
