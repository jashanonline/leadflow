import { beforeEach, describe, expect, it } from "vitest";
import { POST as writeTo } from "@/app/api/leads/[id]/emails/route";
import { PATCH as change } from "@/app/api/leads/[id]/route";
import { DELETE as bulkDelete, PATCH as bulk } from "@/app/api/leads/bulk/route";
import { GET as exportCsv } from "@/app/api/leads/export/route";
import { POST as importFile } from "@/app/api/leads/import/route";
import { POST as signUp } from "@/app/api/leads/route";
import { DELETE as dropTemplate, PATCH as editTemplate } from "@/app/api/templates/[id]/route";
import { GET as templates, POST as addTemplate } from "@/app/api/templates/route";
import { POST as leave } from "@/app/api/unsubscribe/route";
import { DAY_MS, readTags } from "@/lib/constants";
import { parseCsv, readLeadFile } from "@/lib/csv";
import { renderEmail, type Recipient } from "@/lib/email";
import { processDueJobs } from "@/lib/email-jobs";
import { fillTemplate } from "@/lib/fill-template";
import { getBoard, listTags } from "@/lib/leads";
import { prisma } from "@/lib/prisma";
import { getReport } from "@/lib/reports";
import { unsubscribeUrl } from "@/lib/unsubscribe";
import { addLead, get, logIn, params, person, post } from "./helpers";
import { setSession } from "./setup";

const patch = (id: string, body: unknown) => change(post(`/api/leads/${id}`, body, { method: "PATCH" }), params(id));
const read = (id: string) => prisma.lead.findUniqueOrThrow({ where: { id } });
const history = async (leadId: string) => (await prisma.activity.findMany({ where: { leadId }, orderBy: { createdAt: "asc" } })).map((a) => a.text);
const makeAdmin = (id: string) => prisma.user.update({ where: { id }, data: { role: "ADMIN" } });
const token = (id: string) => unsubscribeUrl(id).split("/").at(-1)!;

it("keeps every new private address closed without a login", async () => {
  const c = params("x");
  const answers = await Promise.all([
    bulk(post("/", {}, { method: "PATCH" }), {}), bulkDelete(post("/", {}, { method: "DELETE" }), {}), importFile(post("/", {}), {}), writeTo(post("/", {}), c),
    templates(get("/"), {}), addTemplate(post("/", {}), {}), editTemplate(post("/", {}, { method: "PATCH" }), c), dropTemplate(post("/", {}, { method: "DELETE" }), c),
  ]);
  expect(answers.map((a) => a.status)).toEqual(answers.map(() => 401));
});

describe("value, tags and reason", () => {
  beforeEach(logIn);

  it("saves them, writes the history and cleans up the tags", async () => {
    const lead = await addLead("Ann Value");
    expect((await patch(lead.id, { value: 1200, tags: [" VIP ", "vip", "spring sale"] })).status).toBe(200);
    expect(await read(lead.id)).toMatchObject({ value: 1200, tags: "|spring sale|vip|" });
    expect(await history(lead.id)).toEqual(expect.arrayContaining(["Set the value to $1,200", "Changed the tags to spring sale, vip"]));
  });

  it("refuses wrong amounts and tags", async () => {
    const lead = await addLead("Ann Wrong");
    for (const body of [{ value: -1 }, { value: 1.5 }, { value: "12" }, { tags: ["a|b"] }, { tags: [""] }, { tags: Array.from({ length: 9 }, (_, i) => `t${i}`) }]) {
      expect((await patch(lead.id, body)).status, JSON.stringify(body)).toBe(422);
    }
  });

  it("allows a reason only for a lost lead and removes it when the lead is open again", async () => {
    const lead = await addLead("Ann Lost");
    expect((await patch(lead.id, { lostReason: "PRICE" })).status).toBe(422);
    expect((await patch(lead.id, { status: "LOST", lostReason: "PRICE" })).status).toBe(200);
    expect((await read(lead.id)).lostReason).toBe("PRICE");
    await patch(lead.id, { status: "CONTACTED" });
    expect((await read(lead.id)).lostReason).toBeNull();
  });

  it("finds a whole tag only, adds up the board and exports the new columns", async () => {
    const [a, b] = [await addLead("Ann Tag"), await addLead("Bob Tag")];
    await patch(a.id, { value: 100, tags: ["vip"] });
    await patch(b.id, { value: 50, tags: ["vip plus"] });
    expect(await listTags()).toEqual(["vip", "vip plus"]);
    expect((await getBoard({ q: "", tag: "vip" }, "")).map((c) => [c.total, c.value])[0]).toEqual([1, 100]);
    expect((await getBoard({ q: "" }, ""))[0]).toMatchObject({ total: 2, value: 150 });
    const text = await (await exportCsv(get("/?tag=vip"), {})).text();
    expect(text).toContain("Value (USD)");
    expect(text).toContain("Ann Tag");
    expect(text).not.toContain("Bob Tag");
  });
});

describe("many leads at once", () => {
  it("changes them all, ignores missing ones and keeps deleting for admins", async () => {
    const user = await logIn();
    const ids = [(await addLead("Ann One")).id, (await addLead("Bob Two")).id];
    const send = (body: object) => bulk(post("/", body, { method: "PATCH" }), {});
    expect(await (await send({ ids: [...ids, "gone"], status: "CONTACTED", addTag: "VIP" })).json()).toEqual({ changed: 2 });
    for (const id of ids) expect(await read(id)).toMatchObject({ status: "CONTACTED", tags: "|vip|" });
    expect((await send({ ids })).status).toBe(422);
    expect((await send({ ids, ownerId: "nobody" })).status).toBe(422);
    const remove = () => bulkDelete(post("/", { ids: [ids[0]] }, { method: "DELETE" }), {});
    expect((await remove()).status).toBe(403);
    await makeAdmin(user.id);
    expect((await remove()).status).toBe(200);
    expect(await prisma.lead.count()).toBe(1);
  });
});

describe("import", () => {
  it("reads quotes, semicolons, line breaks and our own export", () => {
    expect(parseCsv('\uFEFFa,b\r\n"x, ""y""","1\n2"\r\n\r\n')).toEqual([["a", "b"], ['x, "y"', "1\n2"]]);
    expect(parseCsv("a;b\n1,5;2")).toEqual([["a", "b"], ["1,5", "2"]]);
    expect(readLeadFile("First Name,Last Name,E-mail,Mobile,Amount\nAnn,Lee,a@example.test,'+1 555 555 0100,\"$1,200.00\"")).toEqual({
      rows: [{ name: "Ann Lee", email: "a@example.test", phone: "+1 555 555 0100", value: 1200, tags: [] }],
    });
    expect(readLeadFile("Name,City\nAnn,Rome")).toEqual({ problem: "The first line needs these column titles: Email, Phone." });
  });

  it("adds good lines without emails, skips known people and explains the rest", async () => {
    await logIn();
    await addLead("Ann Known");
    const rows = [
      { name: "New Person", email: "NEW@example.test", phone: "555 555 0101", value: 300, tags: ["Old List"] },
      { name: "Ann Known", email: "ann.known@example.test", phone: "555 555 0102" },
      { name: "New Again", email: "new@example.test", phone: "555 555 0103" },
      { name: "No Mail", email: "nothing", phone: "555 555 0104" },
      "nonsense",
    ];
    const answer = await (await importFile(post("/", { rows }), {})).json();
    expect(answer).toMatchObject({ added: 1, duplicates: 2, problems: [{ line: 4 }, { line: 5 }] });
    const lead = await prisma.lead.findUniqueOrThrow({ where: { email: "new@example.test" }, include: { emails: true } });
    expect(lead).toMatchObject({ source: "IMPORT", value: 300, tags: "|old list|", emails: [] });
  });

  it("takes a full file of 500 and refuses more", async () => {
    await logIn();
    const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `Person ${i}`, email: `p${i}@example.test`, phone: "555 555 0100" }));
    expect(await (await importFile(post("/", { rows: rows(500) }), {})).json()).toMatchObject({ added: 500 });
    expect((await importFile(post("/", { rows: rows(501) }), {})).status).toBe(422);
  }, 30_000);
});

describe("written emails", () => {
  it("sends each one once, with the reply address of the writer", async () => {
    const user = await logIn();
    const lead = await addLead("Ann Mail", "CONTACTED");
    const write = (body: object) => writeTo(post("/", body), params(lead.id));
    expect((await write({ subject: "Hello", body: "First" })).status).toBe(201);
    expect((await write({ subject: "Hello", body: "Second" })).status).toBe(201);
    expect((await write({ subject: "Two\nlines", body: "x" })).status).toBe(422);
    const sent: Recipient[] = [];
    const run = () => processDueJobs({ type: "PERSONAL", send: async (_type, to) => void sent.push(to) });
    await run();
    await run();
    expect(sent.map((to) => to.body)).toEqual(["First", "Second"]);
    expect(sent[0]).toMatchObject({ email: "ann.mail@example.test", replyTo: user.email });
    expect(await history(lead.id)).toContain('Wrote the email "Hello"');
  });

  it("escapes the text, keeps its lines and adds the way out", async () => {
    const mail = await renderEmail("PERSONAL", "Ann", { subject: "Hi", body: "<b>One</b>\nTwo\n\nThree", leave: "http://x.test/u" });
    expect(mail.subject).toBe("Hi");
    expect(mail.html).toContain("&lt;b&gt;One&lt;/b&gt;<br/>Two");
    expect(mail.html).toContain('href="http://x.test/u"');
    expect(mail.text).toContain("Unsubscribe: http://x.test/u");
  });

  it("fills templates and keeps their names unique", async () => {
    expect(fillTemplate("Hi {{first_name}}, {{my_name}} {{first_name}}", "Ann $& Lee", "Kim")).toBe("Hi Ann, Kim Ann");
    await logIn();
    const body = { name: "Call", subject: "S", body: "B" };
    const made = await (await addTemplate(post("/", body), {})).json();
    expect((await addTemplate(post("/", body), {})).status).toBe(409);
    expect((await editTemplate(post("/", { ...body, subject: "New" }, { method: "PATCH" }), params(made.id))).status).toBe(200);
    expect((await (await templates(get("/"), {})).json()).templates).toMatchObject([{ name: "Call", subject: "New" }]);
    expect((await dropTemplate(post("/", {}, { method: "DELETE" }), params(made.id))).status).toBe(200);
    expect((await dropTemplate(post("/", {}, { method: "DELETE" }), params(made.id))).status).toBe(404);
  });
});

describe("unsubscribe", () => {
  const send = (value: string) => leave(post("/api/unsubscribe", { token: value }), {});

  it("works once with the signed link, without a login, and stops every email", async () => {
    await logIn();
    const lead = await addLead("Ann Leaves");
    await writeTo(post("/", { subject: "Hello", body: "Waiting" }), params(lead.id));
    setSession(null);
    expect((await send(token(lead.id))).status).toBe(200);
    expect((await send(token(lead.id))).status).toBe(200);
    expect((await history(lead.id)).filter((text) => text.startsWith("Unsubscribed"))).toHaveLength(1);
    const result = await processDueJobs({ now: new Date(Date.now() + 2 * DAY_MS), send: async () => { throw new Error("must not send"); } });
    expect(result).toMatchObject({ sent: 0, skipped: 3 });
    await prisma.user.deleteMany();
    await logIn();
    expect((await writeTo(post("/", { subject: "Again", body: "x" }), params(lead.id))).status).toBe(422);
  });

  it("refuses a changed link", async () => {
    const [a, b] = [await addLead("Ann Safe"), await addLead("Bob Safe")];
    for (const wrong of [`${a.id}.${token(b.id).split(".")[1]}`, a.id, `${a.id}.`, "", "é.é"]) expect((await send(wrong)).status, wrong).toBe(422);
    expect((await read(a.id)).unsubscribedAt).toBeNull();
  });
});

describe("campaign links and reports", () => {
  it("saves the campaign, and an odd one never blocks a signup", async () => {
    expect((await signUp(post("/api/leads", { ...person, utmSource: "google", utmCampaign: "spring" }), {})).status).toBe(201);
    expect((await signUp(post("/api/leads", { ...person, email: "b@example.test", utmSource: "<script>", utmCampaign: 5 }), {})).status).toBe(201);
    expect(await prisma.lead.findUniqueOrThrow({ where: { email: person.email } })).toMatchObject({ utmSource: "google", utmCampaign: "spring" });
    expect(await prisma.lead.findUniqueOrThrow({ where: { email: "b@example.test" } })).toMatchObject({ utmSource: null, utmCampaign: null });
  });

  it("adds up sales, win rate, waiting time and reasons for the period", async () => {
    const user = await logIn();
    const now = new Date();
    const at = (days: number) => new Date(now.getTime() - days * DAY_MS);
    const set = (id: string, data: object) => prisma.lead.update({ where: { id }, data });
    await set((await addLead("Won Google", "PURCHASED", at(5))).id, { value: 1000, utmSource: "google", ownerId: user.id });
    await set((await addLead("Won Direct", "PURCHASED", at(6))).id, { value: 400 });
    await set((await addLead("Lost One", "LOST", at(7))).id, { value: 900, lostReason: "PRICE" });
    const open = await addLead("Open One", "CONTACTED", at(8));
    await prisma.activity.create({ data: { leadId: open.id, type: "STATUS", text: "x", author: "x", createdAt: new Date(at(8).getTime() + 3 * 3_600_000) } });
    await set((await addLead("Old Sale", "PURCHASED", at(60))).id, { value: 5000 });

    const month = await getReport(30, now);
    expect(month).toMatchObject({ leads: 4, won: 2, wonValue: 1400, open: 1, openValue: 0, withoutValue: 1, winRate: 67, firstContactHours: 3, lost: [{ label: "Too expensive", leads: 1 }] });
    expect(month.sources).toEqual([{ label: "google", leads: 1, won: 1, value: 1000 }, { label: "Website", leads: 3, won: 1, value: 400 }]);
    expect(month.owners[0]).toMatchObject({ label: "Team Member", value: 1000 });
    expect((await getReport(0, now)).wonValue).toBe(6400);
    await prisma.lead.deleteMany();
    expect(await getReport(30, now)).toMatchObject({ leads: 0, winRate: null, firstContactHours: null, sources: [] });
  });
});

it("reads saved tags", () => expect(readTags("")).toEqual([]));
