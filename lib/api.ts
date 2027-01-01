import { NextResponse } from "next/server";
import { currentUser } from "./auth";
import type { z } from "zod";
import { fieldErrors, type FieldErrors } from "./validation";

const noStore = { "Cache-Control": "no-store" };

export const ok = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: noStore });

export const fail = (status: number, error: string, extra: { fields?: FieldErrors; retryAfter?: number } = {}) =>
  NextResponse.json(
    { error, ...(extra.fields ? { fields: extra.fields } : {}) },
    { status, headers: { ...noStore, ...(extra.retryAfter ? { "Retry-After": String(extra.retryAfter) } : {}) } },
  );

/** Refuses changes that another website sends through a visitor's browser (CSRF). */
export function refuseOtherSites(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  const allowed = [request.headers.get("host"), hostOf(process.env.NEXTAUTH_URL)];
  if ((site && site !== "same-origin" && site !== "none") || (origin && !allowed.includes(hostOf(origin)))) {
    return fail(403, "This request came from another website.");
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return fail(415, "Send the data as JSON.");
  }
  return null;
}

function hostOf(url?: string | null) {
  try {
    return url ? new URL(url).host : null;
  } catch {
    return null;
  }
}

/** The JSON body, or undefined when it is too large or not JSON. */
export async function readJson(request: Request, limit = 30_000): Promise<unknown> {
  const text = await request.text();
  if (text.length > limit) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

type Handler<C> = (request: Request, context: C) => Promise<Response>;
export type TeamUser = NonNullable<Awaited<ReturnType<typeof currentUser>>>;
type TeamHandler<C> = (request: Request, context: C, user: TeamUser) => Promise<Response>;

/** Logs the real error on the server and shows the visitor a general message. */
export function safely<C = unknown>(handler: Handler<C>): Handler<C> {
  return async (request, context) => {
    try {
      return await handler(request, context);
    } catch (error) {
      console.error(`${request.method} ${new URL(request.url).pathname} failed:`, error);
      return fail(500, "Something went wrong. Please try again.");
    }
  };
}

/** For every private endpoint: the login is checked before anything else runs. */
export const teamOnly = <C = unknown>(handler: TeamHandler<C>) =>
  safely<C>(async (request, context) => {
    const user = await currentUser();
    if (!user) return fail(401, "Log in to continue.");
    // Everything except reading must come from this website.
    const refused = request.method === "GET" ? null : refuseOtherSites(request);
    return refused ?? handler(request, context, user);
  });

export const adminOnly = <C = unknown>(handler: TeamHandler<C>) =>
  teamOnly<C>(async (request, context, user) => (user.role === "ADMIN" ? handler(request, context, user) : fail(403, "Only an admin can do this.")));

/** Checks the body of a request. The answer is either the clean data or the refusal. */
export async function readBody<T>(request: Request, schema: z.ZodType<T>, limit?: number): Promise<{ data: T } | { refused: Response }> {
  const parsed = schema.safeParse(await readJson(request, limit));
  if (parsed.success) return { data: parsed.data };
  const fields = fieldErrors(parsed.error);
  return { refused: fail(422, Object.values(fields)[0] ?? "Please check the form.", { fields }) };
}
