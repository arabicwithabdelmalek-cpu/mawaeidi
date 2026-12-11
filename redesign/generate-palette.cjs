// يولّد ملف تجاوز للألوان: يقرأ ملفات CSS الحالية للتطبيق كما هي، ويكتب قواعد بنفس المحددات
// بمتغيّرات المظهر (--rd-*) عشان الشكل الجديد يتلوّن بأي لون من ألوان المظهر وفاتح أو داكن. لا يغيّر الملفات الأصلية.
const fs = require("fs"), path = require("path"), postcss = require("postcss");
const root = process.argv[2], out = process.argv[3];
const files = process.argv.slice(4);

// كل لون قديم بيتحوّل لمتغيّر من متغيّرات المظهر (rd.js بيحطّ قيمها حسب اللون والوضع المختار)
const INK = new Set(["#2f5d7c", "#1b3d54", "#1c4158", "#234b66", "#264e68", "#3d6f96", "#2f766f"]);
const GOLD = new Set(["#a98558", "#986331", "#94612f"]);
function hex2rgb(h) { h = h.replace("#", ""); if (h.length === 3) h = h.split("").map(c => c + c).join(""); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); }
function rgb2hex([r, g, b]) { return "#" + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join(""); }
function rgb2hsl([r, g, b]) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; }
const pct = x => Math.round(Math.max(0, Math.min(1, x)) * 100);
// يرجّع تعبير CSS، أو null لو اللون يفضل زي ما هو
function mapColor(rgb, prop) {
  const hex = rgb2hex(rgb), [h, s, l] = rgb2hsl(rgb);
  const isText = /^(color|fill|stroke|-webkit-text-fill-color|caret-color)$/.test(prop) || /^--.*(text|ink|fg|muted)/i.test(prop);
  const isBg = /background/.test(prop) || /^--.*(bg|surface|paper|card|panel)/i.test(prop);
  if (INK.has(hex)) return isBg ? "var(--rd-ink)" : "var(--rd-brand)";
  if (GOLD.has(hex)) return isText ? "var(--rd-learn)" : "var(--rd-gold)";
  const cool = h >= 185 && h <= 245 && s >= 0.04;
  const neutral = s < 0.08 || cool;
  if (hex === "#ffffff") return isText ? null : "var(--rd-card)";
  if (!neutral) return null; // أخضر/أحمر/برتقالي للحالات: يفضلوا
  if (isText) return l < 0.32 ? (cool ? "var(--rd-brand)" : "var(--rd-text)") : l < 0.72 ? "var(--rd-muted)" : "var(--rd-line)";
  if (l >= 0.955) return "var(--rd-paper)";
  if (l >= 0.86) return cool && s > 0.2 ? "var(--rd-soft)" : (/border|outline/.test(prop) ? "var(--rd-line)" : "var(--rd-line2)");
  if (l >= 0.6) return "var(--rd-line)";
  if (cool) return l < 0.3 ? "var(--rd-ink)" : `color-mix(in srgb,var(--rd-ink) ${pct((1 - l) / 0.73)}%,var(--rd-card))`;
  return l < 0.3 ? "var(--rd-text)" : "var(--rd-muted)";
}
const COLOR_TEST = /#[0-9a-fA-F]{3,6}\b|rgba?\(/;
const COLOR = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(,\s*[\d.]+\s*)?\)/g;
function mapValue(v, prop) {
  return v.replace(COLOR, (m, r, g, b, a) => {
    const rgb = m[0] === "#" ? hex2rgb(m) : [+r, +g, +b];
    const out = mapColor(rgb, prop);
    if (!out) return m;
    if (a) { const al = parseFloat(a.replace(",", "")); return `color-mix(in srgb,${out} ${Math.round(al * 100)}%,transparent)`; }
    return out;
  });
}
const outRoot = postcss.root();
outRoot.append(postcss.comment({ text: " مولَّد تلقائيًا من ألوان الملفات الأصلية — كل لون بقى متغيّر من متغيّرات المظهر. لا تعدّله يدويًا. " }));
for (const f of files) {
  const css = postcss.parse(fs.readFileSync(path.join(root, f), "utf8"));
  let count = 0;
  css.walkRules(rule => {
    if (rule.parent.type === "atrule" && /keyframes/i.test(rule.parent.name)) return;
    const decls = [];
    rule.each(d => { if (d.type !== "decl") return; const colorish = /color|background|border|shadow|fill|stroke|outline/.test(d.prop) && COLOR_TEST.test(d.value);
      const varColor = d.prop.startsWith("--") && COLOR_TEST.test(d.value);
      const font = /^font(-family)?$/.test(d.prop) || d.prop === "--font";
      if (!colorish && !varColor && !font) return;
      let nv = mapValue(d.value, d.prop);
      if (font || d.prop.startsWith("--")) nv = nv.replace(/"?Cairo"?/g, '"IBM Plex Sans Arabic"').replace(/"?Noto Kufi Arabic"?/g, '"Reem Kufi"');
      decls.push(postcss.decl({ prop: d.prop, value: nv, important: d.important })); });
    if (!decls.length) return;
    let target = outRoot; const chain = [];
    for (let p = rule.parent; p && p.type === "atrule"; p = p.parent) chain.unshift(p);
    for (const at of chain) { const a = postcss.atRule({ name: at.name, params: at.params }); target.append(a); target = a; }
    const scope = process.env.SCOPE || "";
    const sel = scope ? rule.selectors.map(x => { x = x.trim(); if (/^:root\b/.test(x)) return x.replace(/^:root/, "html" + scope); if (/^html\b/.test(x)) return x.replace(/^html/, "html" + scope); return "html" + scope + " " + x; }).join(",") : rule.selector;
    const r = postcss.rule({ selector: sel }); decls.forEach(d => r.append(d)); target.append(r); count++;
  });
  console.error(f, count);
}
fs.writeFileSync(out, outRoot.toString() + "\n");
