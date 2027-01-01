import { createHmac, timingSafeEqual } from "node:crypto";

// Links that work without a login. Each is signed for one purpose, so nobody can guess one or use it for something else.
type Purpose = "unsubscribe" | "book" | "quote";

function sign(purpose: Purpose, id: string) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET is missing.");
  return createHmac("sha256", secret).update(`${purpose}:${id}`).digest("base64url");
}

export const tokenFor = (purpose: Purpose, id: string) => `${id}.${sign(purpose, id)}`;
export const linkTo = (purpose: Purpose, id: string) => `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/${purpose}/${tokenFor(purpose, id)}`;

/** The ID in the link, or null when the link was changed. */
export function readToken(purpose: Purpose, token: string) {
  const [id, signature = ""] = token.split(".");
  const given = Buffer.from(signature);
  const right = Buffer.from(sign(purpose, id));
  return given.length === right.length && timingSafeEqual(given, right) ? id : null;
}
