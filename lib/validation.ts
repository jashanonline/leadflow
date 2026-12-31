import { z } from "zod";
import { DELIVERY_STATUSES, EMAIL_TYPES, LEAD_STATUSES, PAGE_SIZE } from "./constants";

const digits = (value: string) => value.replace(/\D/g, "");

export const leadSchema = z.object({
  name: z
    .string("Enter your full name.")
    .trim()
    .min(2, "Enter your full name.")
    .max(80, "Use 80 characters or fewer.")
    .refine((v) => !/\p{Cc}/u.test(v), "Use letters, spaces and punctuation only."),
  email: z
    .string("Enter your email address.")
    .trim()
    .toLowerCase()
    .min(1, "Enter your email address.")
    .max(254, "Use 254 characters or fewer.")
    .pipe(z.email("Enter an email address like alex@example.test.")),
  phone: z
    .string("Enter your phone number.")
    .trim()
    .min(1, "Enter your phone number.")
    .max(30, "Use 30 characters or fewer.")
    .regex(/^\+?[\d\s().-]*$/, "Use digits, spaces and + ( ) . - only.")
    .refine((v) => digits(v).length >= 7 && digits(v).length <= 15, "Enter 7 to 15 digits."),
});
export type LeadInput = z.infer<typeof leadSchema>;
export type FieldErrors = Partial<Record<string, string>>;

export const statusSchema = z.object({ status: z.enum(LEAD_STATUSES, "Choose a valid status.") });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1).max(254),
  // bcrypt reads 72 bytes, so a longer password would be cut without notice.
  password: z.string().min(1).refine((v) => new TextEncoder().encode(v).length <= 72),
});

export const newUserSchema = z.object({
  name: z.string().trim().min(2, "The name needs at least 2 characters.").max(80),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.")),
  password: z
    .string()
    .min(12, "The password needs at least 12 characters.")
    .refine((v) => new TextEncoder().encode(v).length <= 72, "The password is too long (72 bytes at most)."),
});

// Address bar values: anything invalid falls back to the default instead of failing.
const page = z.coerce.number().int().min(1).max(100_000).catch(1);
const q = z.string().trim().max(100).catch("");

export const leadQuerySchema = z.object({
  q,
  status: z.enum(LEAD_STATUSES).optional().catch(undefined),
  sort: z.enum(["newest", "oldest"]).catch("newest"),
  page,
  pageSize: z.coerce.number().int().min(1).max(100).catch(PAGE_SIZE),
});
export type LeadQuery = z.infer<typeof leadQuerySchema>;

export const emailQuerySchema = z.object({
  q,
  type: z.enum(EMAIL_TYPES).optional().catch(undefined),
  status: z.enum(DELIVERY_STATUSES).optional().catch(undefined),
  page,
  pageSize: z.coerce.number().int().min(1).max(100).catch(PAGE_SIZE),
});
export type EmailQuery = z.infer<typeof emailQuerySchema>;

export const daysSchema = z.union([z.literal(7), z.literal(30)]).catch(30);

/** The first message for each field. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const result: FieldErrors = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");
    result[field] ??= issue.message;
  }
  return result;
}
