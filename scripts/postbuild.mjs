// Runs after `ng build`:
//   1. fails the build when the output grows past the size budget (standards: performance.md). Firebase
//      Spark allows 10 GB of storage and 360 MB of transfer a day; a planner with no media stays far below 5 MB;
//   2. checks that every inline script of index.html is allowed by its SHA-256 hash in the CSP;
//   3. writes serve.json next to the build with the same headers and rewrite as firebase.json, so the e2e
//      tests (`pnpm preview`) run under the real Content-Security-Policy and catch a violation before a deploy.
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
const html = readFileSync(path.join(OUT, "index.html"), "utf8");
for (const [, body] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
  const hash = `'sha256-${createHash("sha256").update(body).digest("base64")}'`;
  if (!csp.includes(hash)) {
    console.error(`- CSP: an inline script of index.html needs ${hash} in firebase.json`);
    process.exit(1);
  }
}
console.log("- CSP: inline scripts match their hashes");
writeFileSync(
  path.join(OUT, "serve.json"),
  JSON.stringify(
    {
      cleanUrls: true,
      rewrites: [{ source: "**", destination: "/index.html" }],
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
