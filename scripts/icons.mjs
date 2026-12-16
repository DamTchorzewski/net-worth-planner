// Renders public/icon.svg into the PNG icons of the web app manifest (run by hand after the logo changes):
//   node scripts/icons.mjs
// Uses the Chromium of Playwright, already a dev dependency, so no image library is needed.

import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const svg = readFileSync("public/icon.svg", "utf8");
const BG = "#111829";
const icons = [
  { file: "public/icons/icon-192.png", size: 192, padding: 0 },
  { file: "public/icons/icon-512.png", size: 512, padding: 0 },
  { file: "public/icons/apple-touch-icon.png", size: 180, padding: 0 },
  // maskable: the safe zone is the inner 80 %, so the logo sits on a full-bleed background
  { file: "public/icons/icon-maskable-512.png", size: 512, padding: 0.12 },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const { file, size, padding } of icons) {
  const inset = Math.round(size * padding);
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<body style="margin:0;background:${BG};display:grid;place-items:center;width:${size}px;height:${size}px">` +
      `<div style="width:${size - 2 * inset}px;height:${size - 2 * inset}px">${svg.replace("<svg", '<svg width="100%" height="100%"')}</div></body>`,
  );
  await page.screenshot({ path: file });
  console.log(`- ${file}`);
}
await browser.close();
