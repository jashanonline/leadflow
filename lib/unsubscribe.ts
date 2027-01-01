import { notify } from "./notifications";
import { prisma } from "./prisma";

/** Waiting emails stay in the list, and the worker skips them. */
export async function unsubscribe(leadId: string, now = new Date()) {
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.lead.updateMany({ where: { id: leadId, unsubscribedAt: null }, data: { unsubscribedAt: now } });
    if (!count) return;
    const { name } = await tx.lead.findUniqueOrThrow({ where: { id: leadId }, select: { name: true } });
    await tx.lead.update({
      where: { id: leadId },
      data: {
        activities: { create: { type: "EMAIL", text: "Unsubscribed from all emails", author: name, createdAt: now } },
        notifications: notify(`${name} unsubscribed from emails`, now),
      },
    });
  });
}
