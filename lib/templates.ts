import { Prisma } from "@/generated/prisma/client";
import { prisma } from "./prisma";

export class DuplicateTemplateError extends Error {}
export class TemplateInUseError extends Error {}

const fields = { id: true, name: true, subject: true, body: true } satisfies Prisma.EmailTemplateSelect;
type Input = { name: string; subject: string; body: string };

export const listTemplates = () => prisma.emailTemplate.findMany({ select: fields, orderBy: { name: "asc" } });
export type Template = Awaited<ReturnType<typeof listTemplates>>[number];

async function unique<T>(work: Promise<T>) {
  try {
    return await work;
  } catch (error) {
    throw error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" ? new DuplicateTemplateError() : error;
  }
}
export const addTemplate = (data: Input) => unique(prisma.emailTemplate.create({ data, select: fields }));
export const updateTemplate = async (id: string, data: Input) => (await unique(prisma.emailTemplate.updateMany({ where: { id }, data }))).count > 0;
export async function removeTemplate(id: string) {
  if (await prisma.automation.count({ where: { templateId: id } })) throw new TemplateInUseError();
  return (await prisma.emailTemplate.deleteMany({ where: { id } })).count > 0;
}
