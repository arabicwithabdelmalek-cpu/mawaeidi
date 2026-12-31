import { access, copyFile, cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const output = join(root, "mobile-dist");

const rootFiles = [
  "account-page.js",
  "account.js",
  "activity-tracker.js",
  "admin-device-report.js",
  "attendance-model.js",
  "attendance.css",
  "attendance.js",
  "backup-manager.js",
  "day-order.js",
  "events.css",
  "events.js",
  "header-refinement.css",
  "ipad-pwa.css",
  "ipad-pwa.js",
  "iphone-pwa.css",
  "iphone-pwa.js",
  "lesson-model.js",
  "lesson-recap.js",
  "manifest.webmanifest",
  "mobile-app.css",
  "native-bridge.js",
  "package-model.js",
  "pb-compat.js",
  "schedule-concurrency.js",
  "schedule-time.js",
  "session-state.js",
  "sw.js",
  "world-clock-model.js"
];
const folders = ["app", "icons", "styles", "v2"];

// Start clean so files removed from the app never linger in the bundle.
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

for (const file of rootFiles) {
  await copyFile(join(root, file), join(output, file));
}

for (const folder of folders) {
  await cp(join(root, folder), join(output, folder), { recursive: true });
}
await cp(join(root, "students"), join(output, "students"), {
  recursive: true,
  filter: source => !source.includes(`${join("students", "tests")}`)
});

// The app talks to the self-hosted Mawaeidi server (api.mawaeidi.online) through
// pb-compat.js, which is bundled above; no third-party script is downloaded.
const sourceHtml = await readFile(join(root, "index.html"), "utf8");
if (!sourceHtml.includes('src="./pb-compat.js')) {
  throw new Error("index.html must load ./pb-compat.js");
}
if (sourceHtml.includes("supabase-js")) {
  throw new Error("index.html must not load the Supabase browser bundle");
}

// Every local script and stylesheet the page loads must be inside the bundle.
for (const [, file] of sourceHtml.matchAll(/(?:src|href)="\.\/([^"?#]+\.(?:js|css))/g)) {
  await access(join(output, file)).catch(() => {
    throw new Error(`index.html loads ./${file}, but it is not bundled`);
  });
}

await writeFile(join(output, "index.html"), sourceHtml, "utf8");

console.log("Prepared the bundled Mawaeidi mobile web app in mobile-dist/.");
