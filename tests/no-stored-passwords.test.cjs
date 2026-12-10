"use strict";
// Users' passwords must never be stored where the administrator (or anyone) can read
// them back. The admin page may show a password once, right after the admin sets it,
// and must not offer to save it, load saved ones, or call the old credentials RPC.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.join(__dirname,"..");
const read=name=>fs.readFileSync(path.join(root,name),"utf8");

for(const removed of ["admin-credentials.js","admin-vault.js","supabase/managed_account_credentials.sql","supabase/admin_password_vault.sql"])
  assert.ok(!fs.existsSync(path.join(root,removed)),removed+" must stay removed");

const html=read("admin.html"),accounts=read("admin-accounts.js");
const clientCode=fs.readdirSync(root).filter(name=>/^admin.*\.js$/.test(name)).map(read).join("\n");
assert.doesNotMatch(html,/admin-credentials\.js|admin-vault\.js|credentialsEditForm|saveOneTimeWithAccount/);
assert.doesNotMatch(clientCode,/mawaeidi_admin_credentials|mawaeidiCredentials|mawaeidi_admin_vault|decrypted_secret/);
assert.match(accounts,/غير محفوظة لدى الإدارة/,"the password column states that nothing is stored");

const migration=read("supabase/remove_stored_passwords.sql");
assert.match(migration,/drop function public\.mawaeidi_admin_credentials/);
assert.match(migration,/to_regprocedure\('public\.mawaeidi_admin_credentials/,"part 1 is safe to re-run");
for(const sql of fs.readdirSync(path.join(root,"supabase")).filter(name=>name.endsWith(".sql")&&name!=="remove_stored_passwords.sql"))
  assert.doesNotMatch(read("supabase/"+sql),/decrypted_secret.*password|'password',\s*ds\./i,sql+" must not return stored passwords");
console.log("No stored passwords: admin UI, client code and SQL checks passed.");
