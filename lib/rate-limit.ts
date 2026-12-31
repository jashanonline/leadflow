import { prisma } from "./prisma";

/** Counts one try. The counter lives in the database, so a restart does not clear it. */
export async function takeTry(key: string, limit: number, windowMs: number, now = Date.now()) {
  const reset = now + windowMs;
  const [row] = await prisma.$queryRaw<{ count: number | bigint; resetAt: number | bigint }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt") VALUES (${key}, 1, ${reset})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "resetAt" <= ${now} THEN 1 ELSE "count" + 1 END,
      "resetAt" = CASE WHEN "resetAt" <= ${now} THEN ${reset} ELSE "resetAt" END
    RETURNING "count", "resetAt"`;
  return { allowed: Number(row.count) <= limit, retryAfter: Math.max(1, Math.ceil((Number(row.resetAt) - now) / 1000)) };
}

export const clearTries = (key: string) => prisma.rateLimit.deleteMany({ where: { key } });

export const clearExpiredTries = (now = Date.now()) => prisma.rateLimit.deleteMany({ where: { resetAt: { lte: now } } });

/** Visitors can write X-Forwarded-For themselves, so it only counts behind a trusted proxy. */
export function clientAddress(headers: { get(name: string): string | null }): string {
  if (process.env.TRUST_PROXY !== "true") return "direct";
  return headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
}
