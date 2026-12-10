// يولّد ملف تجاوز للألوان: يقرأ ملفات CSS الحالية للتطبيق كما هي، ويكتب قواعد بنفس المحددات
// بألوان الهوية الجديدة (أخضر غامق، ورق دافئ، ذهبي). لا يغيّر الملفات الأصلية.
const fs = require("fs"), path = require("path"), postcss = require("postcss");
const root = process.argv[2], out = process.argv[3];
const files = process.argv.slice(4);

const EXACT = {
  "#2f5d7c": "#1e4d45", "#1b3d54": "#143832", "#1c4158": "#163e37", "#234b66": "#1e4d45", "#264e68": "#1e4d45",
  "#edf3f6": "#f6f2ea", "#eef3f6": "#f4efe5", "#a98558": "#b7862f", "#986331": "#7a5715", "#94612f": "#7a5715",
  "#2f766f": "#2e7d5b", "#3d6f96": "#2f6a5e"
};
function hex2rgb(h) { h = h.replace("#", ""); if (h.length === 3) h = h.split("").map(c => c + c).join(""); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); }
function rgb2hex([r, g, b]) { return "#" + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join(""); }
function rgb2hsl([r, g, b]) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; }
function hsl2rgb([h, s, l]) { h /= 360; if (!s) return [l * 255, l * 255, l * 255];
  const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t < 0 && (t += 1); t > 1 && (t -= 1); return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255]; }
function mapRgb(rgb, prop) {
  const hex = rgb2hex(rgb), ex = EXACT[hex];
  if (ex) return hex2rgb(ex);
  const [h, s, l] = rgb2hsl(rgb);
  if (hex === "#ffffff") return /background|^fill$/.test(prop) ? hex2rgb("#fffdf8") : rgb;
  const cool = h >= 185 && h <= 245;
  if (!cool || s < 0.04) return rgb;
  if (l >= 0.9) return hsl2rgb([40, Math.min(0.45, s * 1.6 + 0.12), Math.min(l, 0.975)]); // فاتح بارد → ورقي دافئ
  return hsl2rgb([168 + (h - 205) * 0.25, Math.min(1, s * 0.95), l]); // أزرق → أخضر بنفس الدرجة
}
const COLOR_TEST = /#[0-9a-fA-F]{3,6}\b|rgba?\(/;
const COLOR = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(,\s*[\d.]+\s*)?\)/g;
function mapValue(v, prop) {
  return v.replace(COLOR, (m, r, g, b, a) => {
    if (m[0] === "#") { const n = rgb2hex(mapRgb(hex2rgb(m), prop)); return n === rgb2hex(hex2rgb(m)) ? m : n; }
    const n = mapRgb([+r, +g, +b], prop).map(Math.round);
    return (a ? "rgba(" : "rgb(") + n.join(",") + (a || "") + ")";
  });
}
const outRoot = postcss.root();
outRoot.append(postcss.comment({ text: " مولَّد تلقائيًا من ألوان الملفات الأصلية — هوية «المدمج»: أخضر غامق وورق دافئ وذهبي. لا تعدّله يدويًا. " }));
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
