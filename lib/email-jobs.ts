import type { EmailType, LeadStatus } from "./constants";
import { describeFailure, sendEmail, type SendEmail } from "./email";
import { prisma } from "./prisma";
import { reminderDelayMs } from "./schedule";

const MINUTE = 60_000;
export const MAX_ATTEMPTS = 5;
export const RETRY_AFTER = [1, 5, 15, 60].map((minutes) => minutes * MINUTE);
/** Longer than any sending attempt can take, so an older lock belongs to a stopped worker. */
export const STALE_AFTER = 5 * MINUTE;

type Options = { now?: Date; send?: SendEmail; limit?: number; leadId?: string; type?: EmailType };
export type RunResult = { sent: number; skipped: number; retrying: number; failed: number };

/** Emails that were being sent when a worker stopped go back in line. */
async function recoverStaleJobs(now: Date) {
  const stale = { deliveryStatus: "PROCESSING", lockedAt: { lt: new Date(now.getTime() - STALE_AFTER) } } as const;
  await prisma.emailLog.updateMany({
    where: { ...stale, attemptCount: { gte: MAX_ATTEMPTS } },
    data: { deliveryStatus: "FAILED", lockedAt: null, errorMessage: "Sending was interrupted too many times." },
  });
  await prisma.emailLog.updateMany({
    where: { ...stale, attemptCount: { lt: MAX_ATTEMPTS } },
    data: { deliveryStatus: "PENDING", lockedAt: null, nextAttemptAt: now, errorMessage: "Sending was interrupted." },
  });
}

/** Things can change between planning an email and sending it. */
async function reasonToSkip({ emailType, slot, leadId, lead }: { emailType: EmailType; slot: string; leadId: string; lead: { status: LeadStatus; unsubscribedAt: Date | null } }, now: Date) {
  if (lead.unsubscribedAt) return "this person unsubscribed";
  if (emailType === "REMINDER") {
    if (lead.status !== "NEW") return "the lead was no longer New";
    if (await prisma.booking.count({ where: { leadId, status: "BOOKED", startsAt: { gt: now } } })) return "a call is already booked";
  }
  if (emailType === "AUTOMATION") {
    const rule = await prisma.automation.findUnique({ where: { id: slot } });
    if (!rule?.active) return "the automation was switched off";
    if (rule.status !== lead.status) return "the lead has another status now";
  }
  if (emailType === "BOOKING") {
    const call = await prisma.booking.findUnique({ where: { id: slot.split(":")[0] } });
    if (call?.status !== "BOOKED") return "the call was cancelled or moved";
    if (call.startsAt <= now) return "the call has already started";
  }
  if (emailType === "QUOTE" && (await prisma.quote.findUnique({ where: { id: slot } }))?.status !== "SENT") return "the quote is no longer open";
  return null;
}

/**
 * Sends everything that is due. The database holds all state, so this can run in several
 * processes, stop at any moment and continue after a restart.
 */
export async function processDueJobs({ now = new Date(), send = sendEmail, limit = 100, leadId, type }: Options = {}): Promise<RunResult> {
  const result: RunResult = { sent: 0, skipped: 0, retrying: 0, failed: 0 };
  if (!leadId) await recoverStaleJobs(now);

  const due = await prisma.emailLog.findMany({
    where: { deliveryStatus: "PENDING", nextAttemptAt: { lte: now }, leadId, emailType: type },
    orderBy: { nextAttemptAt: "asc" },
    take: limit,
    select: { id: true },
  });

  for (const { id } of due) {
    // Claim: only one process can change this row from PENDING to PROCESSING.
    const claimed = await prisma.emailLog.updateMany({
      where: { id, deliveryStatus: "PENDING", nextAttemptAt: { lte: now } },
      data: { deliveryStatus: "PROCESSING", lockedAt: now, attemptCount: { increment: 1 } },
    });
    if (claimed.count !== 1) continue;

    // Read again after the claim, because the team may have changed the status meanwhile.
    const job = await prisma.emailLog.findUnique({ where: { id }, include: { lead: true } });
    if (!job) continue;
    const release = (data: Parameters<typeof prisma.emailLog.updateMany>[0]["data"]) =>
      prisma.emailLog.updateMany({ where: { id, deliveryStatus: "PROCESSING", lockedAt: now }, data: { lockedAt: null, ...data } });

    const reason = await reasonToSkip(job, now);
    if (reason) {
      await release({ deliveryStatus: "SKIPPED", attemptCount: { decrement: 1 }, errorMessage: `Not sent, because ${reason}.` });
      result.skipped++;
      continue;
    }
    if (job.emailType === "REMINDER") {
      const allowedFrom = new Date(job.lead.createdAt.getTime() + reminderDelayMs());
      if (allowedFrom > now) {
        await release({ deliveryStatus: "PENDING", attemptCount: { decrement: 1 }, scheduledAt: allowedFrom, nextAttemptAt: allowedFrom });
        continue;
      }
    }

    try {
      await send(job.emailType, { jobId: job.id, leadId: job.leadId, name: job.lead.name, email: job.lead.email, subject: job.subject, body: job.body, replyTo: job.replyTo });
    } catch (error) {
      const { message, permanent } = describeFailure(error);
      const last = permanent || job.attemptCount >= MAX_ATTEMPTS;
      await release(
        last
          ? { deliveryStatus: "FAILED", errorMessage: message }
          : { deliveryStatus: "PENDING", errorMessage: message, nextAttemptAt: new Date(now.getTime() + RETRY_AFTER[job.attemptCount - 1]) },
      );
      result[last ? "failed" : "retrying"]++;
      continue;
    }
    await release({ deliveryStatus: "SENT", sentAt: now, errorMessage: null });
    result.sent++;
  }
  return result;
}
