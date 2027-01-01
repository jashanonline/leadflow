import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test as base, type Page } from "@playwright/test";
import Database from "better-sqlite3";

const INBOX = `http://127.0.0.1:${process.env.E2E_INBOX_PORT}/api/v1`;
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
  const db = new Database(`${process.env.E2E_FOLDER}/e2e.db`);
  const lead = db.prepare('SELECT id, createdAt FROM "Lead" WHERE email = ?').get(email) as { id: string; createdAt: string };
  const past = (from: string, h: number) => new Date(new Date(from).getTime() + h * 3_600_000).toISOString().replace("Z", "+00:00");
  db.prepare('UPDATE "Lead" SET createdAt = ? WHERE id = ?').run(past(lead.createdAt, -hours), lead.id);
  db.prepare(`UPDATE "EmailLog" SET scheduledAt = ?, nextAttemptAt = ? WHERE leadId = ? AND emailType = 'REMINDER'`).run(past(lead.createdAt, 24 - hours), past(lead.createdAt, 24 - hours), lead.id);
  db.close();
}
const runWorkerOnce = () =>
  execFileSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "workers/email-worker.ts", "--once"], {
    env: { ...process.env, SMTP_HOST: "127.0.0.1", SMTP_PORT: process.env.E2E_SMTP_PORT, REMINDER_TEST_MODE: "false" },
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
  for (const path of ["/dashboard", "/dashboard/leads", "/dashboard/emails", "/dashboard/pipeline", "/dashboard/team", "/dashboard/account"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/login");
  }
  for (const path of ["/api/leads", "/api/leads/x", "/api/stats", "/api/emails", "/api/leads/export", "/api/team"]) expect((await request.get(path)).status(), path).toBe(401);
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

test("pipeline: dragging a card changes the status and a failed save puts it back", async ({ page }) => {
  await logIn(page);
  await page.getByRole("link", { name: "Pipeline" }).click();
  const column = (name: string) => page.getByRole("region", { name, exact: true });
  const card = (name: string) => page.getByRole("listitem").filter({ hasText: name });
  // The middle of a card can be its status control, which opens a menu instead.
  const corner = { x: 8, y: 8 };
  await card("Priya Nair").dragTo(column("Contacted"), { sourcePosition: corner });
  await expect(page.getByText("Priya Nair is now Contacted.")).toBeVisible();
  await expect(column("Contacted").getByText("Priya Nair")).toBeVisible();
  await page.reload();
  await expect(column("Contacted").getByText("Priya Nair")).toBeVisible();

  await page.route("**/api/leads/*", (route) => (route.request().method() === "PATCH" ? route.fulfill({ status: 422, json: { error: "Please try again." } }) : route.continue()));
  await card("Priya Nair").dragTo(column("Lost"), { sourcePosition: corner });
  await expect(page.getByText("The status of Priya Nair was not changed.")).toBeVisible();
  await expect(column("Contacted").getByText("Priya Nair")).toBeVisible();
});

test("a lead from start to end: add, note, owner, follow-up, edit, export, delete", async ({ page }) => {
  await logIn(page);
  await page.goto("/dashboard/leads");
  await page.getByRole("button", { name: "Add lead" }).click();
  const form = page.getByRole("dialog", { name: "Add a lead" });
  await form.getByRole("button", { name: "Add lead" }).click();
  await expect(form.getByText("Enter your full name.")).toBeVisible();
  await form.getByLabel("Full Name").fill("Walter Inn");
  await form.getByLabel("Email Address").fill("walter@example.test");
  await form.getByLabel("Phone Number").fill("(555) 555-0188");
  await form.getByRole("button", { name: "Add lead" }).click();
  await expect(page.getByText("Walter Inn is added.")).toBeVisible();

  await page.getByRole("button", { name: "View details of Walter Inn" }).click();
  const panel = page.getByRole("dialog", { name: "Walter Inn" });
  await expect(panel.getByText("No emails for this lead.")).toBeVisible();
  await panel.getByLabel("New note").fill("Came by the shop.");
  await panel.getByRole("button", { name: "Add note" }).click();
  await expect(panel.getByLabel("History").getByText("Came by the shop.")).toBeVisible();
  await panel.getByRole("combobox", { name: "Owner" }).click();
  await page.getByRole("option", { name: "Demo Team" }).click();
  await expect(panel.getByText("Assigned the lead to Demo Team")).toBeVisible();
  const today = await page.evaluate(() => new Date().toLocaleDateString("en-CA"));
  await panel.getByLabel("Follow up on").fill(today);
  await panel.getByRole("button", { name: "Save" }).click();
  await expect(panel.getByText(/Planned a follow-up for/)).toBeVisible();
  await panel.getByRole("button", { name: "Edit details" }).click();
  const edit = page.getByRole("dialog", { name: "Edit contact details" });
  await edit.getByLabel("Full Name").fill("Walter Innes");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(edit).toBeHidden();
  await expect(page.getByRole("dialog", { name: "Walter Innes" }).getByText("Changed the name")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.getByRole("combobox", { name: "Filter by owner" }).click();
  await page.getByRole("option", { name: "My leads" }).click();
  await expect(page).toHaveURL(/owner=me/);
  await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(1);
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Export CSV" }).click();
  const text = readFileSync(await (await download).path(), "utf8");
  expect(text.trim().split("\r\n")).toHaveLength(2);
  expect(text).toContain("Walter Innes,walter@example.test");

  // The owner's name stays inside the card, also when the columns are narrow.
  await page.getByRole("link", { name: "Pipeline" }).click();
  const owned = page.getByRole("listitem").filter({ hasText: "Walter Innes" });
  await expect(owned.getByText("Demo Team")).toBeVisible();
  expect(await owned.evaluate((card) => card.scrollWidth - card.clientWidth)).toBe(0);

  await page.getByRole("link", { name: "Overview" }).click();
  await page.getByRole("region", { name: /Follow up today/ }).getByRole("link", { name: "Walter Innes" }).click();
  const again = page.getByRole("dialog", { name: "Walter Innes" });
  await again.getByRole("button", { name: "Delete lead" }).click();
  await page.getByRole("dialog", { name: "Delete Walter Innes?" }).getByRole("button", { name: "Delete lead" }).click();
  await expect(page.getByText("Walter Innes is deleted.")).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("team: an admin adds a member, who has fewer rights and can change the password", async ({ page, browser }) => {
  const first = PASSWORD + "-member";
  await logIn(page);
  await page.getByRole("link", { name: "Team", exact: true }).click();
  await page.getByRole("button", { name: "Add team member" }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Name").fill("Kim Park");
  await form.getByLabel("Email").fill("kim@example.test");
  await form.getByLabel(/Password/).fill(first);
  await form.getByRole("button", { name: "Add member" }).click();
  await expect(page.getByText("Kim Park can log in now.")).toBeVisible();

  const context = await browser.newContext();
  const kim = await context.newPage();
  await kim.goto("/login");
  await kim.getByLabel("Email").fill("kim@example.test");
  await kim.getByLabel("Password", { exact: true }).fill(first);
  await kim.getByRole("button", { name: "Log in" }).click();
  await expect(kim).toHaveURL("/dashboard");
  await expect(kim.getByRole("link", { name: "Team", exact: true })).toHaveCount(0);
  await kim.goto("/dashboard/team");
  await expect(kim).toHaveURL("/dashboard");
  await kim.getByRole("link", { name: "My Account" }).click();
  await kim.getByLabel("Current password").fill("not the password");
  await kim.getByLabel("New password (at least 12 characters)").fill(first + "2");
  await kim.getByLabel("New password again").fill(first + "2");
  await kim.getByRole("button", { name: "Change password" }).click();
  await expect(kim.getByText("The current password is not correct.")).toBeVisible();
  await kim.getByLabel("Current password").fill(first);
  await kim.getByRole("button", { name: "Change password" }).click();
  await expect(kim.getByText("Your password is changed.")).toBeVisible();
  await kim.goto("/dashboard/leads");
  await expect(kim).toHaveURL("/dashboard/leads");

  await page.getByRole("button", { name: "Remove Kim Park" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove account" }).click();
  await expect(page.getByText("Kim Park is removed.")).toBeVisible();
  await kim.goto("/dashboard/leads");
  await expect(kim).toHaveURL("/login");
  await context.close();
});

test("sales: campaign link, value, tag, templated email, and unsubscribing from it", async ({ page }) => {
  await page.goto("/?utm_source=google&utm_campaign=spring");
  await page.getByLabel("Full Name").fill("Gina Link");
  await page.getByLabel("Email Address").fill("gina@example.test");
  await page.getByLabel("Phone Number").fill("(555) 555-0166");
  await page.getByRole("button", { name: "Get Early Access" }).click();
  await expect(page.getByText("You are on the list, Gina")).toBeVisible();

  await logIn(page);
  await page.goto("/dashboard/leads?q=gina");
  await page.getByRole("button", { name: "View details of Gina Link" }).first().click();
  const panel = page.getByRole("dialog", { name: "Gina Link" });
  await expect(panel.getByText("google, spring")).toBeVisible();
  await panel.getByLabel("Value").fill("2500");
  await panel.getByRole("button", { name: "Save" }).click();
  await expect(panel.getByText("Set the value to $2,500")).toBeVisible();
  await panel.getByLabel("New tag").fill("VIP");
  await panel.getByRole("button", { name: "Add", exact: true }).click();
  await expect(panel.getByRole("button", { name: "Remove the tag vip" })).toBeVisible();

  await panel.getByRole("button", { name: "Write email" }).click();
  const mail = page.getByRole("dialog", { name: "Email to Gina Link" });
  await mail.getByLabel("Template").click();
  await page.getByRole("option", { name: "After a call" }).click();
  await expect(mail.getByLabel("Subject")).toHaveValue("Good to talk to you, Gina");
  await mail.getByRole("button", { name: "Send email" }).click();
  await expect(panel.getByText('Wrote the email "Good to talk to you, Gina"')).toBeVisible();
  await expect.poll(() => subjects("gina@example.test")).toContain("Good to talk to you, Gina");

  // The link as it arrived in the inbox.
  const found = await (await fetch(`${INBOX}/search?query=${encodeURIComponent('to:"gina@example.test"')}`)).json();
  const { Text } = await (await fetch(`${INBOX}/message/${found.messages[0].ID}`)).json();
  await page.goto(/Unsubscribe: (\S+)/.exec(Text)![1]);
  await page.getByRole("button", { name: "Unsubscribe" }).click();
  await expect(page.getByText("You are unsubscribed.")).toBeVisible();
  await page.goto("/dashboard/leads?q=gina");
  await page.getByRole("button", { name: "View details of Gina Link" }).first().click();
  await expect(panel.getByRole("button", { name: "Write email" })).toBeDisabled();
});

test("sales: import a file, change many leads, filter by tag and read the report", async ({ page }) => {
  await logIn(page);
  await page.goto("/dashboard/leads");
  await page.getByRole("button", { name: "Import" }).click();
  const dialog = page.getByRole("dialog", { name: "Import leads" });
  const csv = "Name,Email,Phone,Value,Tags\nIda Import,ida@example.test,555 555 0161,700,old list\nIvo Import,ivo@example.test,555 555 0162,300,old list\nNo Mail,wrong,555 555 0163,,\n";
  await dialog.getByLabel("CSV file").setInputFiles({ name: "leads.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await dialog.getByRole("button", { name: "Import 3 leads" }).click();
  await expect(dialog.getByText("2 leads added.")).toBeVisible();
  await expect(dialog.getByText("No Mail:")).toBeVisible();
  await dialog.getByRole("button", { name: "Done" }).click();

  await page.getByLabel("Filter by tag").click();
  await page.getByRole("option", { name: "old list" }).click();
  await expect(page.getByText("1 to 2 of 2 leads")).toBeVisible();
  await page.getByLabel("Select all leads on this page").check();
  await page.getByRole("group", { name: "Selected leads" }).getByLabel("Change status").click();
  await page.getByRole("option", { name: "Purchased" }).click();
  await expect(page.getByText("2 leads changed.")).toBeVisible();
  await expect(page.getByRole("table").getByLabel("Status of Ida Import")).toHaveText("Purchased");

  await page.getByRole("link", { name: "Reports" }).click();
  await expect(page.getByRole("row", { name: /^Imported 2 2 \$1,000/ })).toBeVisible();
});

test("templates: add, edit and delete", async ({ page }) => {
  await logIn(page);
  await page.getByRole("link", { name: "Templates" }).click();
  await page.getByRole("button", { name: "New template" }).click();
  const form = page.getByRole("form", { name: "New template" });
  await form.getByRole("button", { name: "Save template" }).click();
  await expect(form.getByText("Give the template a name.")).toBeVisible();
  await form.getByLabel("Template name").fill("Thank you");
  await form.getByLabel("Subject").fill("Thank you, {{first_name}}");
  await form.getByLabel("Message").fill("See you soon.");
  await form.getByRole("button", { name: "Save template" }).click();
  await page.getByRole("button", { name: "Edit Thank you" }).click();
  await page.getByLabel("Message").fill("See you next week.");
  await page.getByRole("button", { name: "Save template" }).click();
  await expect(page.getByText("See you next week.")).toBeVisible();
  await page.getByRole("button", { name: "Delete Thank you" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete template" }).click();
  await expect(page.getByText("See you next week.")).toBeHidden();
});

test("engage: a signup books a call, moves it, and the team sees it", async ({ page }) => {
  await signUp(page, "Bella Call", "bella@example.test");
  await page.getByRole("link", { name: "Choose a time for your call" }).click();
  await expect(page.getByRole("heading", { name: "Book a call with LeadFlow" })).toBeVisible();
  const pick = async (n: number) => {
    await page.getByRole("group", { name: "Time" }).getByRole("button").nth(n).click();
    await page.getByRole("button", { name: /^Book / }).click();
    await expect(page.getByText("Your call is booked.")).toBeVisible();
  };
  await page.getByRole("group", { name: "Day" }).getByRole("button").nth(1).click();
  await pick(0);
  await page.getByRole("button", { name: "Choose another time" }).click();
  await page.getByRole("group", { name: "Day" }).getByRole("button").nth(2).click();
  await pick(1);
  await expect.poll(() => subjects("bella@example.test")).toContain("Your call is booked");

  await logIn(page);
  await page.getByRole("button", { name: /^Notifications, \d+ new/ }).click();
  await page.getByRole("link", { name: /^Bella Call moved the call to/ }).click();
  const panel = page.getByRole("dialog", { name: "Bella Call" });
  await expect(panel.getByText(/Booked a call \(\+35\)/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Notifications", exact: true, includeHidden: true })).toBeAttached();
  await panel.getByRole("button", { name: "Cancel call" }).click();
  await page.getByRole("button", { name: "Cancel the call" }).click();
  await expect(panel.getByText("No call is booked.")).toBeVisible();
  await panel.getByRole("button", { name: "Book a call" }).click();
  await page.getByRole("group", { name: "Time" }).getByRole("button").first().click();
  await page.getByRole("button", { name: "Book call" }).click();
  await expect(panel.getByRole("button", { name: "Move call" })).toBeVisible();
});

test("engage: a quote is sent, accepted online, and the lead becomes Purchased", async ({ page }) => {
  await signUp(page, "Quinn Offer", "quinn@example.test");
  await expect(page.getByText("You are on the list, Quinn")).toBeVisible();
  await logIn(page);
  await page.goto("/dashboard/leads?q=quinn");
  await page.getByRole("button", { name: "View details of Quinn Offer" }).first().click();
  const panel = page.getByRole("dialog", { name: "Quinn Offer" });
  await panel.getByRole("button", { name: "New quote" }).click();
  const form = page.getByRole("form", { name: "New quote" });
  await form.getByRole("button", { name: "Send quote" }).click();
  await expect(form.getByRole("alert")).toBeVisible();
  await form.getByLabel("Description").fill("Team plan");
  await form.getByLabel("Quantity").fill("3");
  await form.getByLabel("Price in dollars").fill("400");
  await form.getByRole("button", { name: "Add line" }).click();
  await form.getByRole("group", { name: "Line 2" }).getByLabel("Description").fill("Setup");
  await form.getByRole("group", { name: "Line 2" }).getByLabel("Price in dollars").fill("150");
  await expect(form.getByText("Total $1,350")).toBeVisible();
  await form.getByRole("button", { name: "Send quote" }).click();
  await expect(panel.getByText("$1,350", { exact: true })).toBeVisible();

  await expect.poll(async () => (await subjects("quinn@example.test")).some((s) => s.startsWith("Your quote"))).toBe(true);
  const found = await (await fetch(`${INBOX}/search?query=${encodeURIComponent('to:"quinn@example.test" subject:"Your quote"')}`)).json();
  const { Text } = await (await fetch(`${INBOX}/message/${found.messages[0].ID}`)).json();
  await page.goto(/(http\S+\/quote\/\S+)/.exec(Text)![1]);
  await page.getByRole("button", { name: "Accept for $1,350" }).click();
  await expect(page.getByText("Write your full name to accept.")).toBeVisible();
  await page.getByLabel("Your full name").fill("Quinn Offer");
  await page.getByRole("button", { name: "Accept for $1,350" }).click();
  await expect(page.getByText(/^Accepted by Quinn Offer/)).toBeVisible();

  await page.goto("/dashboard/quotes");
  await expect(page.getByRole("listitem").filter({ hasText: "Quinn Offer" })).toContainText("Accepted");
  await page.goto("/dashboard/leads?q=quinn");
  await expect(page.getByRole("table").getByLabel("Status of Quinn Offer")).toHaveText("Purchased");
});

test("engage: an automation is added, switched off and deleted, and booking hours are saved", async ({ page }) => {
  await logIn(page);
  await page.getByRole("link", { name: "Automations" }).click();
  await page.getByRole("button", { name: "New automation" }).click();
  const form = page.getByRole("form", { name: "New automation" });
  await form.getByRole("button", { name: "Switch on" }).click();
  await expect(form.getByText("Give the automation a name.")).toBeVisible();
  await form.getByLabel("Name").fill("Send prices");
  await form.getByLabel("Send this template").click();
  await page.getByRole("option", { name: "Price list" }).click();
  await form.getByRole("button", { name: "Switch on" }).click();
  const toggle = page.getByRole("switch", { name: "Send prices is on" });
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await page.getByRole("button", { name: "Delete Send prices" }).click();
  await page.getByRole("button", { name: "Delete automation" }).click();
  await expect(toggle).toBeHidden();

  await page.getByRole("link", { name: "Calendar" }).click();
  await page.getByRole("button", { name: "Booking hours" }).click();
  const hours = page.getByRole("form", { name: "Booking hours" });
  await hours.getByLabel("Sat").check();
  await hours.getByRole("button", { name: "Save hours" }).click();
  await expect(page.getByText("The booking hours are saved.")).toBeVisible();
  await page.getByRole("link", { name: "Next week" }).click();
  await expect(page.getByRole("link", { name: "This week" })).toBeVisible();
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
    await check("/unsubscribe/wrong");
    await check("/book/wrong");
    await check("/quote/wrong");
    await logIn(page);
    for (const path of ["/dashboard", "/dashboard/pipeline", "/dashboard/leads", "/dashboard/calendar", "/dashboard/quotes", "/dashboard/automations", "/dashboard/reports", "/dashboard/emails", "/dashboard/templates", "/dashboard/team", "/dashboard/account"]) await check(path);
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
