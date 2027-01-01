import { prisma } from "./prisma";

/** For use inside a change of a lead: what a customer did, for the bell in the top bar. */
export const notify = (text: string, now = new Date()) => ({ create: { text, createdAt: now } });

/** The newest 20, and how many this person has not seen. A new account starts with none. */
export async function listNotifications(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true, notificationsSeenAt: true } });
  const since = user?.notificationsSeenAt ?? user?.createdAt ?? new Date();
  const [items, unseen] = await Promise.all([
    prisma.notification.findMany({ select: { id: true, leadId: true, text: true, createdAt: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 20 }),
    prisma.notification.count({ where: { createdAt: { gt: since } } }),
  ]);
  return { items, unseen };
}
export type Notifications = Awaited<ReturnType<typeof listNotifications>>;

export const markSeen = (userId: string, now = new Date()) => prisma.user.updateMany({ where: { id: userId }, data: { notificationsSeenAt: now } });
