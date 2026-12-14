// Packs the production build into release/wealthlab-<tag>.zip and writes release/SHA256SUMS.txt.
// Used by .github/workflows/release.yml: `pnpm release:package v1.0.0` after `pnpm build`.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const tag = process.argv[2];
if (!tag || !/^v\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(tag)) {
  console.error("usage: pnpm release:package v1.2.3");
  process.exit(2);
}
rmSync("release", { recursive: true, force: true });
mkdirSync("release");
const zip = path.resolve("release", `wealthlab-${tag}.zip`);
const result = spawnSync("zip", ["-qr", zip, ".", "-x", "serve.json"], {
  cwd: "dist/wealthlab/browser",
  stdio: "inherit",
});
if (result.status !== 0) process.exit(result.status ?? 1);
const sums = readdirSync("release")
  .map(
    (f) =>
      `${createHash("sha256")
        .update(readFileSync(path.join("release", f)))
        .digest("hex")}  ${f}`,
  )
  .join("\n");
writeFileSync("release/SHA256SUMS.txt", `${sums}\n`);
console.log(sums);
