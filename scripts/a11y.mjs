import { chromium } from "playwright-core";
import AxeBuilder from "@axe-core/playwright";

const base = process.env.A11Y_BASE || "http://127.0.0.1:3000";
const pages = ["/", "/pricing", "/privacy", "/terms", "/sms-terms", "/faq", "/support", "/app"];

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/local/bin/google-chrome",
  args: ["--no-sandbox"],
});

let failed = false;
for (const path of pages) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(base + path, { waitUntil: "networkidle" });
  if (path === "/app") {
    await page.getByRole("button", { name: "Explore the demo account" }).click();
    await page.getByRole("heading", { name: /Good / }).waitFor();
  }
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  console.log(`${path}: ${results.violations.length} violations, ${serious.length} serious/critical`);
  for (const violation of serious) {
    failed = true;
    console.log(`  ${violation.id}: ${violation.help}`);
    for (const node of violation.nodes.slice(0, 3)) console.log(`    ${node.target.join(" ")}`);
  }
  await context.close();
}

await browser.close();
if (failed) process.exit(1);
