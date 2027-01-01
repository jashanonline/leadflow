import bcrypt from "bcryptjs";
import { Prisma } from "@/generated/prisma/client";
import type { Role } from "./constants";
import { prisma } from "./prisma";

export class DuplicateMemberError extends Error {}

const fields = { id: true, name: true, email: true, role: true, createdAt: true, _count: { select: { leads: true } } } satisfies Prisma.UserSelect;

export const listTeam = () => prisma.user.findMany({ select: fields, orderBy: [{ name: "asc" }, { id: "asc" }] });
export type Member = Awaited<ReturnType<typeof listTeam>>[number];

/** Only names, for choosing an owner. */
export const listOwners = () => prisma.user.findMany({ select: { id: true, name: true }, orderBy: [{ name: "asc" }, { id: "asc" }] });
export type Owner = Awaited<ReturnType<typeof listOwners>>[number];

export async function addMember({ password, ...member }: { name: string; email: string; role: Role; password: string }) {
  try {
    return await prisma.user.create({ data: { ...member, passwordHash: await bcrypt.hash(password, 12) }, select: fields });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new DuplicateMemberError();
    throw error;
  }
}

/** A new password also ends the person's open sessions. */
export async function updateMember(id: string, { role, password }: { role?: Role; password?: string }) {
  const { count } = await prisma.user.updateMany({
    where: { id },
    data: { role, ...(password ? { passwordHash: await bcrypt.hash(password, 12), sessionVersion: { increment: 1 } } : {}) },
  });
  return count > 0;
}

/** The person's leads stay, without an owner. */
export const removeMember = async (id: string) => (await prisma.user.deleteMany({ where: { id } })).count > 0;

export async function changeOwnPassword(id: string, current: string, password: string) {
  const user = await prisma.user.findUnique({ where: { id }, select: { passwordHash: true } });
  if (!user || !(await bcrypt.compare(current, user.passwordHash))) return false;
  return updateMember(id, { password });
}
