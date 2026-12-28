import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const base = process.env.A11Y_BASE || "http://127.0.0.1:3001";
const out = "/opt/cursor/artifacts";
await mkdir(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: "/usr/local/bin/google-chrome",
  args: ["--no-sandbox"],
});

async function shot(page, name, { top = true } = {}) {
  if (top) await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: false });
}

async function run(viewport, label) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.on("dialog", (dialog) => dialog.accept());

  await page.goto(base + "/", { waitUntil: "networkidle" });
  await shot(page, `pass3_${label}_marketing_home`);

  await page.goto(base + "/app?start=signup", { waitUntil: "networkidle" });
  if (await page.getByRole("heading", { name: "Welcome back." }).count()) {
    await page.getByRole("button", { name: "Create an account" }).click();
  }
  await page.locator('input[name="firstName"]').fill("Riley");
  await page.locator('input[name="lastName"]').fill("Ng");
  await page.locator('input[name="email"]').fill(`riley.${label}.${Date.now()}@example.com`);
  await page.locator('input[name="password"]').fill("SafeHome1!");
  await page.locator('input[name="confirm"]').fill("SafeHome1!");
  await page.locator('input[name="acceptTerms"]').check();
  await page.locator('input[name="smsOptIn"]').scrollIntoViewIfNeeded();
  await shot(page, `pass3_${label}_signup_consent`, { top: false });
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("heading", { name: "SafeCircl starts with you." }).waitFor();
  await shot(page, `pass3_${label}_onboarding`);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Standard Mode" }).click();
  await page.locator('input[name="firstName"]').fill("Jordan");
  await page.locator('input[name="lastName"]').fill("Ellis");
  await page.locator('input[name="phone"]').fill("2025550148");
  await page.locator('input[name="email"]').fill("jordan.ellis.demo@example.com");
  await page.getByRole("button", { name: "Save contact" }).click();
  await page.getByRole("heading", { name: "When should we expect you?" }).waitFor();
  await page.getByRole("button", { name: "Save check-in" }).click();
  await page.getByRole("heading", { name: /Good / }).waitFor();
  await shot(page, `pass3_${label}_home_checkin`);
  await page.getByRole("button", { name: "Hold for Emergency Help" }).scrollIntoViewIfNeeded();
  await shot(page, `pass3_${label}_home_help`, { top: false });
  await page.evaluate(() => window.scrollTo(0, 0));

  await page.locator(".checkin-btn").click();
  await page.getByRole("status").filter({ hasText: "Checked in." }).waitFor({ timeout: 8000 });
  await shot(page, `pass3_${label}_checkin_recorded`);

  await context.close();
}

async function demoFlow(viewport, label) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto(base + "/app", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Explore the demo account" }).click();
  await page.getByRole("heading", { name: /Good / }).waitFor();
  await shot(page, `pass3_${label}_demo_home`);
  await page.getByRole("button", { name: "Hold for Emergency Help" }).scrollIntoViewIfNeeded();
  await shot(page, `pass3_${label}_demo_help`, { top: false });

  if (viewport.width < 800) await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: "If I miss" }).click();
  await page.getByRole("button", { name: "Preview a missed check-in" }).click();
  await page.getByText("An escalation is open.").waitFor();
  await page.getByRole("button", { name: "Advance demo clock 5 hours" }).click();
  await page.getByText("The safety page was released.").waitFor({ timeout: 8000 });
  await page.getByText("Demo clock advanced.").waitFor({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(4500);
  await shot(page, `pass3_${label}_escalation_released`);

  if (viewport.width < 800) await page.getByRole("navigation", { name: "Primary" }).getByRole("button", { name: "Circle" }).click();
  else await page.getByRole("button", { name: "My Circle" }).click();
  await shot(page, `pass3_${label}_circle`);
  const consent = await page.getByRole("link", { name: "Open consent form" }).nth(1).getAttribute("href");
  await page.goto(new URL(consent, base).href, { waitUntil: "networkidle" });
  await shot(page, `pass3_${label}_consent_form`);
  await page.getByRole("checkbox", { name: /I agree to receive SafeCircl texts/ }).check();
  await page.getByRole("button", { name: /Agree to texts|Save my choices/ }).click();
  await page.getByRole("heading", { name: "You are opted in." }).waitFor();
  await shot(page, `pass3_${label}_consent_confirmed`);

  await page.goto(base + "/app", { waitUntil: "networkidle" });
  if (viewport.width < 800) await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: "Safety page" }).click();
  const safetyLink = page.getByRole("link", { name: "Open released page" });
  await safetyLink.waitFor();
  const href = await safetyLink.getAttribute("href");
  await page.goto(new URL(href, base).href, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Sunday dinner" }).waitFor();
  await shot(page, `pass3_${label}_safety_page`);

  await page.goto(base + "/app", { waitUntil: "networkidle" });
  if (viewport.width < 800) await page.getByRole("button", { name: "Settings", exact: true }).last().click();
  else await page.getByRole("button", { name: "Settings", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download my data" }).click();
  await download;
  await page.getByRole("heading", { name: "Your data" }).scrollIntoViewIfNeeded();
  await shot(page, `pass3_${label}_export_ready`, { top: false });
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.waitForURL((url) => /\/(?:safecircl\/)?$/.test(url.pathname) || url.pathname.endsWith("/safecircl/"));
  await page.goto(base.replace(/\/?$/, "/") + "app", { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Welcome back." }).waitFor();
  await shot(page, `pass3_${label}_deleted_login`);
  await context.close();
}

await run({ width: 1280, height: 800 }, "desk");
await run({ width: 390, height: 844 }, "phone");
await demoFlow({ width: 1280, height: 800 }, "desk");
await demoFlow({ width: 390, height: 844 }, "phone");

const marketing = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await marketing.newPage();
await page.goto(base + "/pricing", { waitUntil: "networkidle" });
await shot(page, "pass3_desk_pricing");
await page.goto(base + "/privacy", { waitUntil: "networkidle" });
await shot(page, "pass3_desk_privacy");
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(base + "/pricing", { waitUntil: "networkidle" });
await shot(page, "pass3_phone_pricing");
await marketing.close();

await browser.close();
console.log("walkthrough complete");
