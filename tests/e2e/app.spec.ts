import { execFileSync } from "node:child_process";
import { expect, test as base, type Page } from "@playwright/test";
import Database from "better-sqlite3";

const INBOX = "http://127.0.0.1:8126/api/v1";
const PASSWORD = process.env.E2E_PASSWORD!;

/** Every test also fails on an error in the browser console. */
const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
      await use(errors);
      // The browser itself reports refused requests, which some tests cause on purpose.
      expect(errors.filter((text) => !/status of (401|404|409|422)/.test(text))).toEqual([]);
    },
    { auto: true },
  ],
});

async function signUp(page: Page, name: string, email: string) {
  await page.goto("/");
  await page.getByLabel("Full Name").fill(name);
  await page.getByLabel("Email Address").fill(email);
  await page.getByLabel("Phone Number").fill("(555) 555-0177");
  await page.getByRole("button", { name: "Get Early Access" }).click();
}
async function logIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("team@example.test");
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL("/dashboard");
}
const subjects = async (email: string): Promise<string[]> => {
  const response = await fetch(`${INBOX}/search?query=${encodeURIComponent(`to:"${email}"`)}`);
  return (await response.json()).messages.map((message: { Subject: string }) => message.Subject);
};
/** Moves a signup into the past, so that 24 hours are over. */
function age(email: string, hours: number) {
  const db = new Database(".tmp/e2e/e2e.db");
  const lead = db.prepare('SELECT id, createdAt FROM "Lead" WHERE email = ?').get(email) as { id: string; createdAt: string };
  const past = (from: string, h: number) => new Date(new Date(from).getTime() + h * 3_600_000).toISOString().replace("Z", "+00:00");
  db.prepare('UPDATE "Lead" SET createdAt = ? WHERE id = ?').run(past(lead.createdAt, -hours), lead.id);
  db.prepare(`UPDATE "EmailLog" SET scheduledAt = ?, nextAttemptAt = ? WHERE leadId = ? AND emailType = 'REMINDER'`).run(past(lead.createdAt, 24 - hours), past(lead.createdAt, 24 - hours), lead.id);
  db.close();
}
const runWorkerOnce = () =>
  execFileSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "workers/email-worker.ts", "--once"], {
    env: { ...process.env, SMTP_HOST: "127.0.0.1", SMTP_PORT: "1126", REMINDER_TEST_MODE: "false" },
  });

// The inbox keeps its emails between runs, so start with an empty one.
test.beforeAll(async () => {
  expect((await fetch(INBOX + "/messages", { method: "DELETE" })).ok).toBe(true);
});

test("signup: errors, success, welcome email and duplicate", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Get Early Access" }).click();
  await expect(page.getByText("Enter your full name.")).toBeVisible();
  await expect(page.getByText("Enter your phone number.")).toBeVisible();
  await expect(page.getByLabel("Full Name")).toBeFocused();

  await signUp(page, "Robin Vale", "robin@example.test");
  await expect(page.getByRole("heading", { name: "You are on the list, Robin" })).toBeVisible();
  await expect.poll(() => subjects("robin@example.test")).toEqual(["Welcome to LeadFlow!"]);

  await signUp(page, "Robin Again", "ROBIN@example.test");
  await expect(page.getByText("This email address is already signed up.")).toBeVisible();
});

test("private pages and APIs are closed without a login", async ({ page, request }) => {
  for (const path of ["/dashboard", "/dashboard/leads", "/dashboard/emails"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/login");
  }
  for (const path of ["/api/leads", "/api/leads/x", "/api/stats", "/api/emails"]) expect((await request.get(path)).status(), path).toBe(401);
  expect((await request.patch("/api/leads/x", { data: { status: "LOST" } })).status()).toBe(401);
});

test("login: wrong password, show password, success, redirect and logout", async ({ page, request }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("team@example.test");
  await page.getByLabel("Password", { exact: true }).fill("not the password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("The email or password is not correct.")).toBeVisible();

  await logIn(page);
  const cookies = await page.context().cookies();
  expect(cookies.find((c) => c.name.includes("session-token"))).toMatchObject({ httpOnly: true, sameSite: "Lax" });
  await page.goto("/login");
  await expect(page).toHaveURL("/dashboard");

  await page.getByRole("button", { name: "Logout" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/dashboard");
  await expect(page).toHaveURL("/login");
  expect((await request.get("/api/leads")).status()).toBe(401);
});

test("leads: search, filter, sort, pages, status, details and statistics", async ({ page }) => {
  await logIn(page);
  const card = (name: string) => page.getByLabel("Lead statistics").getByText(name, { exact: true }).locator("xpath=following-sibling::p");
  const purchased = Number(await card("Purchased").textContent());

  await page.getByLabel("Search leads").fill("tanaka");
  await page.getByLabel("Search leads").press("Enter");
  await expect(page).toHaveURL(/leads\?q=tanaka/);
  const rows = page.getByRole("table").locator("tbody tr");
  await expect(rows).toHaveCount(1);

  await page.getByRole("combobox", { name: "Status of Mei Tanaka" }).click();
  await page.getByRole("option", { name: "Purchased" }).click();
  await expect(page.getByText("Mei Tanaka is now Purchased.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Status of Mei Tanaka" })).toHaveText("Purchased");

  await page.getByRole("button", { name: "View details of Mei Tanaka" }).click();
  const panel = page.getByRole("dialog");
  await expect(panel.getByText("Welcome email")).toBeVisible();
  await expect(panel.getByText("This will be skipped")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();

  await page.getByRole("searchbox").fill("");
  await expect(rows).toHaveCount(10);
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Page 2 of 3")).toBeVisible();
  await page.getByRole("button", { name: "Signup Date" }).click();
  await expect(page).toHaveURL(/sort=oldest/);
  await expect(page.getByText("Page 1 of 3")).toBeVisible();
  await page.getByRole("combobox", { name: "Filter by status" }).click();
  await page.getByRole("option", { name: "Lost" }).click();
  await expect(page).toHaveURL(/status=LOST/);
  await expect(rows).toHaveCount(4);
  await page.getByRole("searchbox").fill("nobody at all");
  await expect(page.getByText("No leads match")).toBeVisible();
  await page.getByRole("button", { name: "Show all leads" }).click();
  await expect(rows).toHaveCount(10);

  await page.getByRole("link", { name: "Overview" }).click();
  await expect(card("Purchased")).toHaveText(String(purchased + 1));
  await page.getByRole("link", { name: "7 days" }).click();
  await expect(page.getByText(/in the last 7 days/)).toBeVisible();
});

test("search keeps every letter when someone types slowly on a slow connection", async ({ page }) => {
  await logIn(page);
  await page.goto("/dashboard/leads");
  await page.route("**/dashboard/leads?*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.continue();
  });
  const box = page.getByRole("searchbox");
  await box.pressSequentially("hannah pierce", { delay: 420 });
  await expect(page).toHaveURL(/q=hannah\+pierce/);
  await expect(box).toHaveValue("hannah pierce");
  await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(1);
});

test("a failed save says so and keeps the old status", async ({ page }) => {
  await logIn(page);
  await page.goto("/dashboard/leads?q=okafor");
  await page.route("**/api/leads/*", (route) => (route.request().method() === "PATCH" ? route.fulfill({ status: 422, json: { error: "Please try again." } }) : route.continue()));
  await page.getByRole("combobox", { name: "Status of Daniel Okafor" }).click();
  await page.getByRole("option", { name: "Lost" }).click();
  await expect(page.getByText("The status of Daniel Okafor was not changed. Please try again.")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Status of Daniel Okafor" })).toHaveText("New");
});

test("reminder: only after 24 hours, only for New leads, only once, by a separate worker process", async ({ page }) => {
  for (const [name, email] of [["Early Bird", "early@example.test"], ["Still New", "still@example.test"], ["Was Called", "called@example.test"]]) {
    await signUp(page, name, email);
    await expect(page.getByRole("heading", { name: /You are on the list/ })).toBeVisible();
    await expect.poll(() => subjects(email)).toHaveLength(1);
  }
  age("early@example.test", 23);
  age("still@example.test", 24);
  age("called@example.test", 24);
  await logIn(page);
  await page.goto("/dashboard/leads?q=called");
  await page.getByRole("combobox", { name: "Status of Was Called" }).click();
  await page.getByRole("option", { name: "Contacted" }).click();
  await expect(page.getByText("Was Called is now Contacted.")).toBeVisible();

  runWorkerOnce();
  runWorkerOnce();
  expect((await subjects("still@example.test")).sort()).toEqual(["Still interested in LeadFlow?", "Welcome to LeadFlow!"]);
  expect(await subjects("early@example.test")).toEqual(["Welcome to LeadFlow!"]);
  expect(await subjects("called@example.test")).toEqual(["Welcome to LeadFlow!"]);

  await page.goto("/dashboard/emails?q=called&type=REMINDER");
  await expect(page.getByRole("table").getByText("Skipped")).toBeVisible();
  await expect(page.getByRole("table").getByText("no longer New")).toBeVisible();
});

for (const [name, width] of [["phone", 375], ["tablet", 820], ["desktop", 1440]] as const) {
  test(`layout on a ${name}: nothing is wider than the screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    const check = async (path: string) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0);
    };
    await check("/");
    await check("/login");
    await check("/no-such-page");
    await logIn(page);
    for (const path of ["/dashboard", "/dashboard/leads", "/dashboard/emails"]) await check(path);
  });
}

test("phone: both menus work", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("link", { name: "How it works" }).first().click();
  await expect(page.getByRole("heading", { name: "How it works" })).toBeInViewport();
  await logIn(page);
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Email Activity" }).click();
  await expect(page).toHaveURL("/dashboard/emails");
  await expect(page.getByRole("dialog")).toBeHidden();
});
