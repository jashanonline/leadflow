import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it } from "vitest";
import * as passwordRoute from "@/app/api/account/password/route";
import * as leadRoute from "@/app/api/leads/[id]/route";
import * as notesRoute from "@/app/api/leads/[id]/notes/route";
import * as exportRoute from "@/app/api/leads/export/route";
import * as manualRoute from "@/app/api/leads/manual/route";
import * as leadsRoute from "@/app/api/leads/route";
import * as memberRoute from "@/app/api/team/[id]/route";
import * as teamRoute from "@/app/api/team/route";
import { toCsv } from "@/lib/csv";
import { getBoard, listFollowUps } from "@/lib/leads";
import { prisma } from "@/lib/prisma";
import { addLead, get, logIn, params, person, post } from "./helpers";
import { setSession } from "./setup";

const SECRET = "a long enough password";
const patch = (id: string, body: unknown) => leadRoute.PATCH(post(`/api/leads/${id}`, body, { method: "PATCH" }), params(id));
const remove = (id: string) => leadRoute.DELETE(post(`/api/leads/${id}`, {}, { method: "DELETE" }), params(id));
const note = (id: string, text: string) => notesRoute.POST(post(`/api/leads/${id}/notes`, { text }), params(id));
const patchMember = (id: string, body: unknown) => memberRoute.PATCH(post(`/api/team/${id}`, body, { method: "PATCH" }), params(id));
const removeMember = (id: string) => memberRoute.DELETE(post(`/api/team/${id}`, {}, { method: "DELETE" }), params(id));
const addUser = (name: string, role: "ADMIN" | "MEMBER" = "MEMBER") =>
  prisma.user.create({ data: { name, email: `${name.toLowerCase()}@example.test`, passwordHash: bcrypt.hashSync(SECRET, 4), role } });
const actAs = (id: string) => setSession({ user: { id, sessionVersion: 0 } });
const history = async (id: string) => (await prisma.activity.findMany({ where: { leadId: id }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] })).map((a) => a.text);

it("without a login, every new endpoint answers 401 and changes nothing", async () => {
  const lead = await addLead("Hannah Pierce");
  const user = await addUser("Kim");
  const answers = [
    await note(lead.id, "x"), await remove(lead.id), await manualRoute.POST(post("/api/leads/manual", person), {}), await exportRoute.GET(get("/api/leads/export"), {}),
    await teamRoute.GET(get("/api/team"), {}), await teamRoute.POST(post("/api/team", {}), {}), await patchMember(user.id, { role: "ADMIN" }), await removeMember(user.id),
    await passwordRoute.POST(post("/api/account/password", { current: SECRET, password: "another long password" }), {}),
  ];
  expect(answers.map((a) => a.status)).toEqual(answers.map(() => 401));
  expect(await prisma.lead.count()).toBe(1);
  expect(await prisma.user.findUnique({ where: { id: user.id } })).toMatchObject({ role: "MEMBER", sessionVersion: 0 });
});

describe("as a member", () => {
  let userId = "";
  beforeEach(async () => {
    const user = await addUser("Kim");
    userId = user.id;
    actAs(userId);
  });

  it("writes every change into the history, with the author", async () => {
    const lead = await addLead("Mei Tanaka");
    await patch(lead.id, { status: "CONTACTED" });
    await patch(lead.id, { ownerId: userId });
    await patch(lead.id, { followUpOn: "2027-01-31" });
    await patch(lead.id, { phone: "555-555-0199", name: "Mei T." });
    const body = await (await note(lead.id, "  Called, wants a demo.  ")).json();
    expect(body).toMatchObject({ name: "Mei T.", status: "CONTACTED", followUpOn: "2027-01-31", owner: { name: "Kim" } });
    expect(body.activities[0]).toMatchObject({ type: "NOTE", text: "Called, wants a demo.", author: "Kim" });
    expect((await history(lead.id)).sort()).toEqual([
      "Assigned the lead to Kim", "Called, wants a demo.", "Changed the name and phone", "Changed the status from New to Contacted", "Planned a follow-up for Jan 31, 2027", "Signed up on the website",
    ]);
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } })).phoneDigits).toBe("5555550199");
  });

  it("does not write history when nothing changed", async () => {
    const lead = await addLead("Mei Tanaka");
    expect((await patch(lead.id, { status: "NEW", followUpOn: null, ownerId: null, name: "Mei Tanaka" })).status).toBe(200);
    expect(await history(lead.id)).toHaveLength(1);
  });

  it("refuses wrong changes and saves none of them", async () => {
    const lead = await addLead("Mei Tanaka");
    await addLead("Marcus Lee");
    expect((await patch(lead.id, {})).status).toBe(422);
    expect((await patch(lead.id, { followUpOn: "2027-02-30" })).status).toBe(422);
    expect((await patch(lead.id, { status: "LOST", ownerId: "nobody" })).status).toBe(422);
    expect((await patch(lead.id, { email: "marcus.lee@example.test" })).status).toBe(409);
    expect((await note(lead.id, "   ")).status).toBe(422);
    expect((await note("missing", "Hello")).status).toBe(404);
    expect(await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } })).toMatchObject({ status: "NEW", email: "mei.tanaka@example.test", ownerId: null });
    expect(await history(lead.id)).toHaveLength(1);
  });

  it("adds a lead by hand, with emails only when asked", async () => {
    const add = (body: unknown) => manualRoute.POST(post("/api/leads/manual", body), {});
    const { id } = await (await add(person)).json();
    expect(await prisma.lead.findUniqueOrThrow({ where: { id }, include: { emails: true, activities: true } })).toMatchObject({ source: "MANUAL", emails: [], activities: [{ author: "Kim", text: "Added the lead" }] });
    expect((await add(person)).status).toBe(409);
    const second = await (await add({ ...person, email: "second@example.test", sendEmails: true })).json();
    expect(await prisma.emailLog.count({ where: { leadId: second.id } })).toBe(2);
  });

  it("filters by owner, in the list and on the board", async () => {
    const mine = await addLead("Ann Mine");
    await addLead("Bob Free", "CONTACTED");
    await patch(mine.id, { ownerId: userId });
    const names = async (owner: string) => (await (await leadsRoute.GET(get(`/api/leads?owner=${owner}`), {})).json()).leads.map((l: { name: string }) => l.name);
    expect(await names("me")).toEqual(["Ann Mine"]);
    expect(await names(userId)).toEqual(["Ann Mine"]);
    expect(await names("none")).toEqual(["Bob Free"]);
    expect((await getBoard({ q: "" }, userId)).map((c) => [c.status, c.total])).toEqual([["NEW", 1], ["CONTACTED", 1], ["PURCHASED", 0], ["LOST", 0]]);
    expect((await getBoard({ q: "", owner: "me" }, userId)).map((c) => c.total)).toEqual([1, 0, 0, 0]);
  });

  it("lists due follow-ups of open leads, oldest first", async () => {
    const now = Date.parse("2027-01-10T12:00:00Z");
    for (const [name, status, day] of [["Today", "NEW", "2027-01-10"], ["Late", "CONTACTED", "2027-01-02"], ["Later", "NEW", "2027-01-20"], ["Bought", "PURCHASED", "2027-01-05"]] as const) {
      const lead = await addLead(name, status);
      await prisma.lead.update({ where: { id: lead.id }, data: { followUpOn: day } });
    }
    expect((await listFollowUps(now)).map((l) => l.name)).toEqual(["Late", "Today"]);
  });

  it("exports the filtered leads as CSV and keeps formulas harmless", async () => {
    await addLead("Ann One", "PURCHASED");
    await addLead("Bob Two");
    const response = await exportRoute.GET(get("/api/leads/export?status=PURCHASED"), {});
    expect(response.headers.get("content-disposition")).toMatch(/leads-\d{4}-\d\d-\d\d\.csv/);
    const text = await response.text();
    expect(text).toContain("Ann One,ann.one@example.test");
    expect(text).not.toContain("Bob");
    expect(toCsv([["=1+1", '+44 "x"', "a,b", null]])).toBe(`\uFEFF'=1+1,"'+44 ""x""","a,b",\r\n`);
  });

  it("can not delete leads or manage the team", async () => {
    const lead = await addLead("Mei Tanaka");
    const other = await addUser("Lee", "ADMIN");
    const answers = [await remove(lead.id), await teamRoute.GET(get("/api/team"), {}), await teamRoute.POST(post("/api/team", {}), {}), await patchMember(other.id, { role: "MEMBER" }), await removeMember(other.id), await patchMember(userId, { role: "ADMIN" })];
    expect(answers.map((a) => a.status)).toEqual(answers.map(() => 403));
    expect(await prisma.lead.count()).toBe(1);
    expect(await prisma.user.count()).toBe(2);
  });

  it("changes the own password only with the current one, and ends open sessions", async () => {
    const change = (body: unknown) => passwordRoute.POST(post("/api/account/password", body), {});
    expect((await change({ current: "wrong", password: "another long password" })).status).toBe(422);
    expect((await change({ current: SECRET, password: "short" })).status).toBe(422);
    expect((await change({ current: SECRET, password: "another long password" })).status).toBe(200);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    expect(await bcrypt.compare("another long password", user.passwordHash)).toBe(true);
    expect((await leadsRoute.GET(get("/api/leads"), {})).status).toBe(401);
  });

  it("limits tries with a wrong current password", async () => {
    await prisma.rateLimit.create({ data: { key: `password:${userId}`, count: 10, resetAt: BigInt(Date.now() + 60_000) } });
    expect((await passwordRoute.POST(post("/api/account/password", { current: SECRET, password: "another long password" }), {})).status).toBe(429);
  });
});

describe("as an admin", () => {
  let adminId = "";
  beforeEach(async () => {
    adminId = (await logIn()).id;
    await prisma.user.update({ where: { id: adminId }, data: { role: "ADMIN" } });
  });

  it("deletes a lead with its notes and emails", async () => {
    const lead = await addLead("Mei Tanaka");
    await note(lead.id, "Hello");
    expect((await remove(lead.id)).status).toBe(200);
    expect([await prisma.lead.count(), await prisma.activity.count(), await prisma.emailLog.count()]).toEqual([0, 0, 0]);
    expect((await remove(lead.id)).status).toBe(404);
  });

  it("adds, changes and removes members, and never returns a password hash", async () => {
    const add = (body: unknown) => teamRoute.POST(post("/api/team", body), {});
    const member = { name: "Kim Park", email: "KIM@example.test", role: "MEMBER", password: SECRET };
    expect((await add({ ...member, password: "short" })).status).toBe(422);
    const answer = await add(member);
    expect(answer.status).toBe(201);
    const text = await answer.text();
    expect(text).not.toMatch(/hash|\$2/i);
    const { id, email } = JSON.parse(text);
    expect(email).toBe("kim@example.test");
    expect((await add(member)).status).toBe(409);
    expect(await (await teamRoute.GET(get("/api/team"), {})).text()).not.toMatch(/passwordHash/);

    await patchMember(id, { password: "another long password" });
    expect(await prisma.user.findUniqueOrThrow({ where: { id } })).toMatchObject({ role: "MEMBER", sessionVersion: 1 });
    await patchMember(id, { role: "ADMIN" });
    expect(await prisma.user.findUniqueOrThrow({ where: { id } })).toMatchObject({ role: "ADMIN", sessionVersion: 1 });

    const lead = await addLead("Mei Tanaka");
    await patch(lead.id, { ownerId: id });
    expect((await removeMember(id)).status).toBe(200);
    expect(await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } })).toMatchObject({ ownerId: null });
    expect(await history(lead.id)).toContain("Assigned the lead to Kim Park");
  });

  it("can not change or remove the own account here", async () => {
    expect((await patchMember(adminId, { role: "MEMBER" })).status).toBe(409);
    expect((await removeMember(adminId)).status).toBe(409);
  });
});
