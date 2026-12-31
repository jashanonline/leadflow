import { beforeEach, describe, expect, it } from "vitest";
import * as emailsRoute from "@/app/api/emails/route";
import * as leadRoute from "@/app/api/leads/[id]/route";
import * as leadsRoute from "@/app/api/leads/route";
import * as statsRoute from "@/app/api/stats/route";
import { DAY_MS, LEAD_STATUSES } from "@/lib/constants";
import { getStats } from "@/lib/leads";
import { prisma } from "@/lib/prisma";
import { addLead, get, logIn, params, post } from "./helpers";
import { setSession } from "./setup";

const list = async (query = "") => (await leadsRoute.GET(get(`/api/leads${query}`), {})).json();
const names = async (query: string) => (await list(query)).leads.map((l: { name: string }) => l.name);
const patch = (id: string, body: unknown, headers = {}) => leadRoute.PATCH(post(`/api/leads/${id}`, body, { method: "PATCH", headers }), params(id));

describe("without a login", () => {
  it("every private endpoint answers 401 and no data", async () => {
    const lead = await addLead("Hannah Pierce");
    const responses = [
      await leadsRoute.GET(get("/api/leads"), {}), await leadRoute.GET(get(`/api/leads/${lead.id}`), params(lead.id)),
      await patch(lead.id, { status: "LOST" }), await statsRoute.GET(get("/api/stats"), {}), await emailsRoute.GET(get("/api/emails"), {}),
    ];
    for (const response of responses) {
      expect(response.status).toBe(401);
      expect(await response.text()).not.toContain("Hannah");
    }
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } })).status).toBe("NEW");
  });

  it("a removed account or an older password no longer counts", async () => {
    const user = await logIn();
    expect((await leadsRoute.GET(get("/api/leads"), {})).status).toBe(200);
    await prisma.user.update({ where: { id: user.id }, data: { sessionVersion: 1 } });
    expect((await leadsRoute.GET(get("/api/leads"), {})).status).toBe(401);
    setSession({ user: { id: user.id, sessionVersion: 1 } });
    expect((await leadsRoute.GET(get("/api/leads"), {})).status).toBe(200);
    await prisma.user.delete({ where: { id: user.id } });
    expect((await leadsRoute.GET(get("/api/leads"), {})).status).toBe(401);
  });
});

describe("with a login", () => {
  beforeEach(async () => {
    await logIn();
  });

  it("searches by name, email and phone", async () => {
    await addLead("Hannah Pierce", "NEW", new Date(), "(555) 555-0110");
    await addLead("Marcus Lee", "NEW", new Date(), "+44 20 7946 0958");
    expect(await names("?q=hANNah")).toEqual(["Hannah Pierce"]);
    expect(await names("?q=marcus.lee@")).toEqual(["Marcus Lee"]);
    expect(await names("?q=5555550110")).toEqual(["Hannah Pierce"]);
    expect(await names("?q=7946-0958")).toEqual(["Marcus Lee"]);
    expect(await names("?q=nobody")).toEqual([]);
  });

  it("filters by status, alone and together with a search", async () => {
    await addLead("Ann One");
    await addLead("Ann Two", "PURCHASED");
    await addLead("Bob Three", "PURCHASED");
    expect((await names("?status=PURCHASED")).sort()).toEqual(["Ann Two", "Bob Three"]);
    expect(await names("?status=PURCHASED&q=ann")).toEqual(["Ann Two"]);
    expect((await list("?status=nonsense")).total).toBe(3);
  });

  it("sorts by signup date and splits into pages", async () => {
    for (let i = 1; i <= 12; i++) await addLead(`Lead ${String(i).padStart(2, "0")}`, "NEW", new Date(Date.now() - i * DAY_MS));
    const first = await list();
    expect(first).toMatchObject({ total: 12, pages: 2, page: 1 });
    expect(first.leads).toHaveLength(10);
    expect(first.leads[0].name).toBe("Lead 01");
    expect(await names("?page=2")).toEqual(["Lead 11", "Lead 12"]);
    expect((await names("?sort=oldest"))[0]).toBe("Lead 12");
    expect((await list("?page=99")).page).toBe(2);
  });

  it("changes a lead between all four statuses and keeps the change", async () => {
    const lead = await addLead("Mei Tanaka");
    for (const status of [...LEAD_STATUSES].reverse()) {
      const response = await patch(lead.id, { status });
      expect((await response.json()).status).toBe(status);
      expect((await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } })).status).toBe(status);
    }
  });

  it("refuses unknown statuses, unknown leads and other websites", async () => {
    const lead = await addLead("Mei Tanaka");
    expect((await patch(lead.id, { status: "WON" })).status).toBe(422);
    expect((await patch("missing", { status: "LOST" })).status).toBe(404);
    expect((await patch(lead.id, { status: "LOST" }, { origin: "https://evil.example" })).status).toBe(403);
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } })).status).toBe("NEW");
  });

  it("counts the statistics from the saved leads", async () => {
    const now = new Date("2026-06-15T12:00:00Z");
    await addLead("A", "NEW", new Date("2026-06-15T01:00:00Z"));
    await addLead("B", "PURCHASED", new Date("2026-06-15T02:00:00Z"));
    await addLead("C", "CONTACTED", new Date("2026-06-09T00:00:00Z"));
    await addLead("D", "LOST", new Date("2026-06-08T23:59:59Z"));
    const stats = await getStats(7, now);
    expect(stats).toMatchObject({ total: 4, conversionRate: 25, byStatus: { NEW: 1, CONTACTED: 1, PURCHASED: 1, LOST: 1 } });
    expect(stats.acquisition).toHaveLength(7);
    expect(stats.acquisition[0]).toEqual({ date: "2026-06-09", leads: 1 });
    expect(stats.acquisition[6]).toEqual({ date: "2026-06-15", leads: 2 });
    expect((await getStats(30, now)).acquisition.reduce((sum, d) => sum + d.leads, 0)).toBe(4);
  });

  it("shows zeros instead of an error when there are no leads", async () => {
    expect(await (await statsRoute.GET(get("/api/stats?days=7"), {})).json()).toMatchObject({ total: 0, conversionRate: 0, days: 7 });
  });

  it("lists email activity with search and filters", async () => {
    await addLead("Hannah Pierce");
    await addLead("Marcus Lee");
    const read = async (query: string) => (await emailsRoute.GET(get(`/api/emails${query}`), {})).json();
    expect((await read("")).total).toBe(4);
    expect((await read("?q=hannah&type=REMINDER")).emails).toMatchObject([{ emailType: "REMINDER", lead: { name: "Hannah Pierce" } }]);
    expect((await read("?status=SENT")).total).toBe(0);
  });
});
