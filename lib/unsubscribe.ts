import { createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "./prisma";

/** Signed, so nobody can unsubscribe other people by guessing an address. */
function sign(leadId: string) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET is missing.");
  return createHmac("sha256", secret).update(`unsubscribe:${leadId}`).digest("base64url");
}

export const unsubscribeUrl = (leadId: string) => `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/unsubscribe/${leadId}.${sign(leadId)}`;

export function readToken(token: string) {
  const [leadId, signature = ""] = token.split(".");
  const given = Buffer.from(signature);
  const right = Buffer.from(sign(leadId));
  return given.length === right.length && timingSafeEqual(given, right) ? leadId : null;
}

/** Waiting emails stay in the list, and the worker skips them. */
export async function unsubscribe(leadId: string, now = new Date()) {
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.lead.updateMany({ where: { id: leadId, unsubscribedAt: null }, data: { unsubscribedAt: now } });
    if (!count) return;
    const { name } = await tx.lead.findUniqueOrThrow({ where: { id: leadId }, select: { name: true } });
    await tx.activity.create({ data: { leadId, type: "EMAIL", text: "Unsubscribed from all emails", author: name, createdAt: now } });
  });
}
