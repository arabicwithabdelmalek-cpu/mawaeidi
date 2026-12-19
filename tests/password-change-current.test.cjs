const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=p=>fs.readFileSync(require("node:path").join(__dirname,"..",p),"utf8");

// Server refuses a change without the right current password and counts wrong guesses.
const routes=read("pb/routes.go");
assert.match(routes,/current_password_required/);
assert.match(routes,/wrong_current_password/);
assert.match(routes,/signInLimiter\.failed\(rec\.Email\(\)\)/);

// The browser sends it; the reset-link flow (token) stays unchanged.
const compat=read("pb-compat.js");
assert.match(compat,/current_password: String\(attributes\.current_password \|\| ""\)/);
assert.match(compat,/confirm-password-reset/);

// Old account page and both new-design pages ask for it.
assert.match(read("account-page.js"),/accountCurrentPassword/);
assert.match(read("account.js"),/current_password:current/);
for(const p of ["v2/D-account-security.dc.html","v2/D-desk-account-security.dc.html"]){
  const s=read(p);
  assert.match(s,/كلمة المرور الحالية<input type="password" value="\{\{pw0\}\}" onInput="\{\{pw0Set\}\}" autocomplete="current-password"/,p);
}
assert.match(read("v2/rest.js"),/H\.changePassword\(pw0,pw1\)/);
const host=read("v2/host.js");
assert.match(host,/async function changePassword\(current,pass\)/);
assert.match(host,/updateUser\(\{password:pass,current_password:current\}\)/);
console.log("password change asks for the current password: ok");
