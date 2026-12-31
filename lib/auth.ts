import bcrypt from "bcryptjs";
import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "./prisma";
import { clearTries, clientAddress, takeTry } from "./rate-limit";
import { loginSchema } from "./validation";

const WINDOW = 15 * 60 * 1000;
const PER_EMAIL = 10;
const PER_ADDRESS = 50;

// Compared when the email is unknown, so both cases take about the same time.
const UNUSED_HASH = bcrypt.hashSync("no account uses this", 12);

export async function checkLogin(credentials: unknown, address: string) {
  const parsed = loginSchema.safeParse(credentials);
  if (!parsed.success) return null;
  const { email, password } = parsed.data;
  const byAddress = await takeTry(`login:address:${address}`, PER_ADDRESS, WINDOW);
  const byEmail = await takeTry(`login:email:${email}`, PER_EMAIL, WINDOW);
  if (!byAddress.allowed || !byEmail.allowed) throw new Error("TOO_MANY_TRIES");

  const user = await prisma.user.findUnique({ where: { email } });
  const matches = await bcrypt.compare(password, user?.passwordHash ?? UNUSED_HASH);
  if (!user || !matches) return null;
  await clearTries(`login:email:${email}`);
  return { id: user.id, name: user.name, email: user.email, role: user.role, sessionVersion: user.sessionVersion };
}

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  pages: { signIn: "/login", error: "/login" },
  providers: [
    CredentialsProvider({
      name: "Team login",
      credentials: { email: { type: "email" }, password: { type: "password" } },
      authorize: (credentials, request) => {
        const headers = (request.headers ?? {}) as Record<string, string | undefined>;
        return checkLogin(credentials, clientAddress({ get: (name) => headers[name] ?? null }));
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.sessionVersion = user.sessionVersion;
      }
      return token;
    },
    session({ session, token }) {
      session.user = { ...session.user, id: token.id, sessionVersion: token.sessionVersion };
      return session;
    },
  },
};

/** The logged-in team member. The account is read again, so a removed account loses access at once. */
export async function currentUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, role: true, sessionVersion: true },
  });
  return user && user.sessionVersion === session.user.sessionVersion ? user : null;
}
