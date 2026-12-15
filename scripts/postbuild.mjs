// Runs after `ng build`:
//   1. fails the build when the output grows past the size budget (standards: performance.md). Firebase
//      Spark allows 10 GB of storage and 360 MB of transfer a day; a planner with no media stays far below 5 MB;
//   2. makes every page start the app after its first paint (public/boot.js) and rebuilds ngsw.json;
//   3. checks that every inline script of every prerendered page is allowed by its SHA-256 hash in the CSP;
//   4. writes serve.json next to the build with the same headers and rewrite as firebase.json, so the e2e
//      tests (`pnpm preview`) run under the real Content-Security-Policy and catch a violation before a deploy.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const OUT = "dist/wealthlab/browser";
const BUDGET = 5 * 1024 * 1024;

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    return statSync(file).isDirectory() ? walk(file) : [statSync(file).size];
  });

const total = walk(OUT).reduce((a, b) => a + b, 0);
const mb = (n) => `${(n / 1024 / 1024).toFixed(2)} MB`;
if (total > BUDGET) {
  console.error(`- Size budget: ${mb(total)} is over ${mb(BUDGET)}`);
  process.exit(1);
}
console.log(`- Size budget: ${mb(total)} of ${mb(BUDGET)}`);

const { hosting } = JSON.parse(readFileSync("firebase.json", "utf8"));
const global = hosting.headers.find((h) => h.source === "**").headers;

const csp = global.find((h) => h.key === "Content-Security-Policy").value;
// Every page is prerendered: each HTML file may only carry scripts the CSP allows (JSON state is data).
const pages = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) return pages(file);
    return name.endsWith(".html") ? [file] : [];
  });
const htmlFiles = pages(OUT);

// The app starts after the first paint (public/boot.js) instead of from a module script that runs
// before it; the service worker's manifest is then rebuilt, since it holds the hashes of the pages.
const MAIN_SCRIPT = /<script src="(main-[A-Za-z0-9]+\.js)" type="module"><\/script>/;
for (const file of htmlFiles) {
  const html = readFileSync(file, "utf8");
  if (!MAIN_SCRIPT.test(html)) {
    console.error(`- boot: no main script in ${path.relative(OUT, file)}`);
    process.exit(1);
  }
  writeFileSync(
    file,
    html.replace(MAIN_SCRIPT, '<script src="boot.js" data-main="$1" defer></script>'),
  );
}
const ngsw = spawnSync("ngsw-config", [OUT, "ngsw-config.json", "/"], {
  stdio: "inherit",
  shell: true,
});
if (ngsw.status !== 0) process.exit(ngsw.status ?? 1);
console.log(
  `- boot: ${htmlFiles.length} pages start the app after the first paint; ngsw.json rebuilt`,
);

for (const file of htmlFiles) {
  const html = readFileSync(file, "utf8");
  for (const [, attrs, body] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/\bsrc=|type="application\/json"/.test(attrs)) continue;
    const hash = `'sha256-${createHash("sha256").update(body).digest("base64")}'`;
    if (!csp.includes(hash)) {
      console.error(
        `- CSP: an inline script of ${path.relative(OUT, file)} needs ${hash} in firebase.json`,
      );
      process.exit(1);
    }
  }
}
console.log(`- CSP: the inline scripts of ${htmlFiles.length} pages match their hashes`);
writeFileSync(
  path.join(OUT, "serve.json"),
  JSON.stringify(
    {
      cleanUrls: true,
      // Firebase serves an existing file before any rewrite. `serve` rewrites first and then applies the
      // remaining rules to the result, so every prerendered page gets its own rule and the fallback
      // skips paths that already end in index.html.
      rewrites: [
        ...htmlFiles
          .map((file) => path.relative(OUT, file).split(path.sep).join("/"))
          .filter((page) => page.endsWith("index.html"))
          .map((page) => ({
            source: `/${page.slice(0, -"index.html".length)}`.replace(/(.)\/$/, "$1"),
            destination: `/${page}`,
          })),
        ...hosting.rewrites.map((r) => ({ ...r, source: "**/!(index.html)" })),
      ],
      // `upgrade-insecure-requests` would send the local http server to https.
      headers: [
        {
          source: "**",
          headers: global.map((h) => ({
            key: h.key,
            value: h.value.replace("; upgrade-insecure-requests", ""),
          })),
        },
      ],
    },
    null,
    2,
  ),
);
console.log("- serve.json: firebase.json headers for the local preview");
