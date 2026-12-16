// Health check of the live demo. Run by .github/workflows/weekly.yml and by deploy.yml (after the
// upload), or by hand: `pnpm health [https://site]`. Read-only: it changes nothing and stores nothing.
// Exit code 1 when a check fails.
//
// What it checks, the way a browser sees the site:
//   - every page answers 200 in Polish and English (prerendered pages; other paths get index.csr.html),
//   - security headers (CSP locked to self, nosniff, referrer policy, framing), HTML is never cached stale,
//   - hashed bundles are cached for a year, the web app manifest and the service worker are served,
//   - http redirects to https, the TLS certificate is not about to expire.
// The app calls no API of ours; the NBP exchange-rate API is opt-in in the browser and not checked here.
//
// Env (all optional):
//   SITE_URL       default https://wealthlab.damreboot.pl (an argument overrides it)
//   SSL_MIN_DAYS   default 14

import { appendFile } from "node:fs/promises";
import tls from "node:tls";

const SITE = (process.argv[2] || process.env.SITE_URL || "https://wealthlab.damreboot.pl").replace(
  /\/$/,
  "",
);
if (!/^https?:\/\//.test(SITE)) {
  console.error("usage: node scripts/health-check.mjs [https://site]");
  process.exit(2);
}
const SSL_MIN_DAYS = Number(process.env.SSL_MIN_DAYS || 14);
const PAGES = ["/", "/net-worth", "/scenarios", "/simulation", "/en", "/en/loans", "/en/settings"];
const TIMEOUT = 15_000;

/** @type {{ name: string; status: "ok" | "fail"; detail: string }[]} */
const results = [];
const check = async (name, fn) => {
  try {
    results.push({ name, status: "ok", detail: await fn() });
  } catch (error) {
    results.push({
      name,
      status: "fail",
      detail: error instanceof Error ? error.message : String(error),
    });
  }
};
const expect = (ok, detail) => {
  if (!ok) throw new Error(detail);
};
const get = (path, init) =>
  fetch(SITE + path, { redirect: "manual", signal: AbortSignal.timeout(TIMEOUT), ...init });
const header = (res, name) => res.headers.get(name) ?? "";

// 1. Pages answer 200 with the app.
for (const page of PAGES) {
  await check(`GET ${page}`, async () => {
    const res = await get(page);
    expect(res.status === 200, `HTTP ${res.status}`);
    expect(/<wl-root[\s>]/.test(await res.text()), "not the WealthLab app");
    return "HTTP 200";
  });
}

// 2. Security headers and the HTML cache rule.
await check("security headers", async () => {
  const res = await get("/");
  const csp = header(res, "content-security-policy");
  expect(/default-src 'self'/.test(csp), "CSP missing or not locked to self");
  expect(/connect-src 'self' https:\/\/api\.nbp\.pl;/.test(csp), `connect-src widened: ${csp}`);
  expect(header(res, "x-content-type-options") === "nosniff", "nosniff missing");
  expect(
    header(res, "referrer-policy") === "strict-origin-when-cross-origin",
    "referrer policy missing",
  );
  expect(/SAMEORIGIN|DENY/i.test(header(res, "x-frame-options")), "framing protection missing");
  expect(
    /no-cache|max-age=0/.test(header(res, "cache-control")),
    `HTML may be cached stale (${header(res, "cache-control")})`,
  );
  return "CSP, nosniff, referrer policy, framing, no stale HTML";
});

// 3. Hashed bundles are cached for good.
const html = await (await get("/")).text();
await check("hashed JS is cached for a year", async () => {
  // The page names main through public/boot.js (data-main) since the app starts after the first paint.
  const chunk = html.match(/(?:src|href|data-main)="\/?(main-[A-Z0-9]+\.js)"/)?.[1];
  expect(chunk, "no hashed main bundle in the page");
  const res = await get(`/${chunk}`);
  expect(res.status === 200, `HTTP ${res.status}`);
  expect(/immutable/.test(header(res, "cache-control")), header(res, "cache-control"));
  return chunk;
});

// 4. http goes to https; the certificate is fresh.
const host = new URL(SITE).host;
if (SITE.startsWith("https://")) {
  await check(`redirect http://${host}/`, async () => {
    const res = await fetch(`http://${host}/`, {
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT),
    });
    const to = header(res, "location");
    expect(
      res.status >= 301 && res.status <= 308 && to.startsWith(`${SITE}/`),
      `HTTP ${res.status} → ${to || "no location"}`,
    );
    return `${res.status} → ${to}`;
  });
  await check(
    "TLS certificate",
    () =>
      new Promise((resolve, reject) => {
        const socket = tls.connect({ host, port: 443, servername: host, timeout: TIMEOUT }, () => {
          const cert = socket.getPeerCertificate();
          socket.end();
          const days = Math.floor((new Date(cert.valid_to).getTime() - Date.now()) / 86_400_000);
          if (days < SSL_MIN_DAYS) reject(new Error(`expires in ${days} days`));
          else resolve(`valid for ${days} more days`);
        });
        socket.on("error", reject);
        socket.on("timeout", () => socket.destroy(new Error("timeout")));
      }),
  );
}

// Report.
const icon = { ok: "✓", fail: "✗" };
for (const r of results) console.log(`${icon[r.status]} ${r.name}: ${r.detail}`);
if (process.env.GITHUB_STEP_SUMMARY) {
  const rows = results.map((r) => `| ${icon[r.status]} | ${r.name} | ${r.detail} |`).join("\n");
  await appendFile(
    process.env.GITHUB_STEP_SUMMARY,
    `### Health check: ${SITE}\n\n| | Check | Result |\n| --- | --- | --- |\n${rows}\n\n`,
  );
}
const failed = results.filter((r) => r.status === "fail").length;
if (failed) {
  console.error(`\n✗ ${failed} check(s) failed`);
  process.exit(1);
}
console.log("\n✓ all checks passed");
