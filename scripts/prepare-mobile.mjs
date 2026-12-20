import { copyFile, cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const output = join(root, "mobile-dist");

const rootFiles = [
  "account-page.js",
  "activity-tracker.js",
  "account.js",
  "app-main.js",
  "app-boot.js",
  "backup-manager.js",
  "day-order.js",
  "events.js",
  "attendance-model.js",
  "attendance.js",
  "attendance.css",
  "events.css",
  "manifest.webmanifest",
  "mobile-app.css",
  "native-bridge.js",
  "pb-compat.js",
  "schedule-concurrency.js",
  "schedule-time.js",
  "lesson-model.js",
  "session-state.js",
  "package-model.js",
  "world-clock-model.js",
  "sw.js"
];

await mkdir(output, { recursive: true });

for (const file of rootFiles) {
  await copyFile(join(root, file), join(output, file));
}

await cp(join(root, "icons"), join(output, "icons"), { recursive: true });
await cp(join(root, "v2"), join(output, "v2"), { recursive: true });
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

await writeFile(join(output, "index.html"), sourceHtml, "utf8");

console.log("Prepared the bundled Mawaeidi mobile web app in mobile-dist/.");
