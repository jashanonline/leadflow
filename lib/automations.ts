import { Prisma } from "@/generated/prisma/client";
import type { LeadStatus } from "./constants";
import { fillTemplate } from "./fill-template";
import { linkTo } from "./links";
import { prisma } from "./prisma";

const HOUR = 60 * 60 * 1000;
export class UnknownTemplateError extends Error {}

export async function listAutomations() {
  const [rules, emails] = await Promise.all([
    prisma.automation.findMany({ include: { template: { select: { name: true } } }, orderBy: [{ status: "asc" }, { delayHours: "asc" }] }),
    prisma.emailLog.groupBy({ by: ["slot"], where: { emailType: "AUTOMATION", deliveryStatus: "SENT" }, _count: { _all: true } }),
  ]);
  return rules.map((rule) => ({ ...rule, sent: emails.find((group) => group.slot === rule.id)?._count._all ?? 0 }));
}
export type AutomationRow = Awaited<ReturnType<typeof listAutomations>>[number];

export async function addAutomation(data: { name: string; status: LeadStatus; delayHours: number; templateId: string }, now = new Date()) {
  if (!(await prisma.emailTemplate.count({ where: { id: data.templateId } }))) throw new UnknownTemplateError();
  return prisma.automation.create({ data: { ...data, activeFrom: now } });
}

/** Switching it on again starts fresh, so nobody gets a pile of old emails. */
export const switchAutomation = async (id: string, active: boolean, now = new Date()) =>
  (await prisma.automation.updateMany({ where: { id, active: !active }, data: { active, ...(active ? { activeFrom: now } : {}) } })).count > 0 || (await prisma.automation.count({ where: { id } })) > 0;
export const removeAutomation = async (id: string) => (await prisma.automation.deleteMany({ where: { id } })).count > 0;

/**
 * Puts an email in line for every lead that has waited long enough. Each lead gets each automation once.
 * Only people who got the welcome email are written to, so imported lists are left alone.
 */
export async function planAutomations(now = new Date()) {
  let planned = 0;
  for (const rule of await prisma.automation.findMany({ where: { active: true }, include: { template: true } })) {
    const leads = await prisma.lead.findMany({
      where: {
        status: rule.status,
        statusChangedAt: { gte: rule.activeFrom, lte: new Date(now.getTime() - rule.delayHours * HOUR) },
        unsubscribedAt: null,
        emails: { some: { emailType: "WELCOME" }, none: { emailType: "AUTOMATION", slot: rule.id } },
      },
      select: { id: true, name: true, owner: { select: { name: true, email: true } } },
      take: 200,
    });
    for (const lead of leads) {
      const fill = (text: string) => fillTemplate(text, lead.name, lead.owner?.name ?? "The LeadFlow team").replaceAll("{{booking_link}}", linkTo("book", lead.id));
      try {
        await prisma.lead.update({
          where: { id: lead.id },
          data: {
            emails: {
              create: {
                emailType: "AUTOMATION", slot: rule.id, subject: fill(rule.template.subject), body: fill(rule.template.body), replyTo: lead.owner?.email,
                scheduledAt: now, nextAttemptAt: now, createdAt: now,
              },
            },
            activities: { create: { type: "EMAIL", text: `Planned the email "${rule.template.name}"`, author: `Automation: ${rule.name}`, createdAt: now } },
          },
        });
        planned += 1;
      } catch (error) {
        // Another worker was faster, or the lead was deleted meanwhile.
        if (!(error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2025"].includes(error.code))) throw error;
      }
    }
  }
  return planned;
}
