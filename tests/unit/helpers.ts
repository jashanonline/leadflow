import { registerLead } from "@/lib/leads";
import { prisma } from "@/lib/prisma";
import type { LeadStatus } from "@/lib/constants";
import { setSession } from "./setup";

export const person = { name: "Alex Morgan", email: "alex@example.test", phone: "+1 (555) 555-0142" };

export function post(path: string, body: unknown, { method = "POST", headers = {} as Record<string, string> } = {}) {
  return new Request(`http://localhost:3000${path}`, {
    method,
    headers: { host: "localhost:3000", origin: "http://localhost:3000", "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}
export const get = (path: string) => new Request(`http://localhost:3000${path}`);
export const params = (id: string) => ({ params: Promise.resolve({ id }) });

export async function addLead(name: string, status: LeadStatus = "NEW", at = new Date(), phone = "555-555-0100") {
  const input = { name, email: `${name.toLowerCase().replaceAll(" ", ".")}@example.test`, phone };
  const lead = await registerLead(input, at);
  return status === "NEW" ? lead : prisma.lead.update({ where: { id: lead.id }, data: { status } });
}

export async function logIn() {
  const user = await prisma.user.create({ data: { name: "Team Member", email: "team@example.test", passwordHash: "unused" } });
  setSession({ user: { id: user.id, sessionVersion: 0 } });
  return user;
}
