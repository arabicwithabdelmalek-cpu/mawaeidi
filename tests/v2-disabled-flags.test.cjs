// Every button that binds disabled="{{key}}" must get a real true/false,
// because the template runtime treats the string "false" as disabled.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const dir = path.join(__dirname, "..", "v2");
const bridge = fs.readFileSync(path.join(dir, "bridge.js"), "utf8");

const keysMatch = bridge.match(/const FLAG_KEYS=\[([^\]]*)\]/);
assert.ok(keysMatch, "bridge.js lists FLAG_KEYS");
const keys = new Set(JSON.parse("[" + keysMatch[1] + "]"));

// The adapter result must pass through V2Flags before it reaches the template.
assert.match(bridge, /return c\.__v2last=window\.V2Flags\(Object\.assign\(\{\},d,chrome,o\)\)/);

// Every top-level disabled binding in the screens is covered.
for (const file of fs.readdirSync(dir).filter((f) => /^D-.*\.dc\.html$/.test(f))) {
  const html = fs.readFileSync(path.join(dir, file), "utf8");
  for (const m of html.matchAll(/\sdisabled="\{\{\s*([A-Za-z_$][\w$]*)\s*\}\}"/g)) {
    assert.ok(keys.has(m[1]), `${file}: disabled="{{${m[1]}}}" is not in FLAG_KEYS`);
  }
}

// The converter turns the strings into booleans and leaves other values alone.
const fnSrc = bridge.match(/window\.V2Flags=(function\(o\)\{[\s\S]*?return o;\s*\});/);
assert.ok(fnSrc, "V2Flags source found");
const V2Flags = new Function("FLAG_KEYS", "return " + fnSrc[1])([...keys]);
const out = V2Flags({ saveOff: "false", nextOff: "true", disabled: false, busy: "false", label: "false", sel: "true" });
assert.equal(out.saveOff, false);
assert.equal(out.nextOff, true);
assert.equal(out.disabled, false);
assert.equal(out.busy, false);
assert.equal(out.label, "false", "unrelated keys keep their text");
assert.equal(out.sel, "true", "unrelated keys keep their text");
assert.equal(V2Flags(null), null);

console.log("v2 disabled flags ok");
