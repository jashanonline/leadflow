import { z } from "zod";
import { DELIVERY_STATUSES, EMAIL_TYPES, LEAD_STATUSES, LOST_REASONS, MAX_IMPORT, MAX_TAGS, PAGE_SIZE, ROLES, TIME_ZONES } from "./constants";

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

// Part of a link that anyone can change, so an odd value is left out and never blocks a signup.
const campaign = z.string().trim().min(1).max(60).regex(/^[\p{L}\p{N} ._+-]+$/u).optional().catch(undefined);
export const signupSchema = leadSchema.extend({ utmSource: campaign, utmCampaign: campaign });

const id = z.string().min(1).max(40);
const value = z.number("Enter an amount in dollars.").int("Use whole dollars.").min(0, "Enter 0 or more.").max(100_000_000, "This amount is too large.");
const tag = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Write a tag first.")
  .max(24, "Use 24 characters or fewer for a tag.")
  .regex(/^[\p{L}\p{N}][\p{L}\p{N} &+-]*$/u, "Use letters, digits and spaces for a tag.");
const tags = z.array(tag).max(MAX_TAGS, `Use ${MAX_TAGS} tags or fewer.`);
const day = z.iso.date("Choose a valid date.");

/** What the team may change on a lead. Only the given fields change. */
export const leadChangesSchema = leadSchema
  .extend({
    status: z.enum(LEAD_STATUSES, "Choose a valid status."),
    ownerId: id.nullable(),
    followUpOn: day.nullable(),
    value: value.nullable(),
    tags,
    lostReason: z.enum(LOST_REASONS, "Choose a reason.").nullable(),
  })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, "Nothing was changed.");
export type LeadChanges = z.infer<typeof leadChangesSchema>;

export const manualLeadSchema = leadSchema.extend({ sendEmails: z.boolean().default(false) });

const leadIds = z.array(id).min(1, "Choose at least one lead.").max(100, "Choose 100 leads or fewer.");
export const bulkSchema = z
  .object({ ids: leadIds, status: z.enum(LEAD_STATUSES).optional(), ownerId: id.nullable().optional(), addTag: tag.optional() })
  .refine(({ status, ownerId, addTag }) => status !== undefined || ownerId !== undefined || addTag !== undefined, "Nothing was changed.");
export type BulkChanges = z.infer<typeof bulkSchema>;
export const bulkDeleteSchema = z.object({ ids: leadIds });

/** One line of an imported file. The lines are checked one by one, so a wrong one does not stop the others. */
export const importRowSchema = leadSchema.extend({ value: value.optional(), tags: tags.default([]) });
export const importSchema = z.object({ rows: z.array(z.unknown()).min(1, "The file has no leads.").max(MAX_IMPORT, `Import ${MAX_IMPORT} leads or fewer at a time.`) });

const subject = z.string("Write a subject.").trim().min(1, "Write a subject.").max(150, "Use 150 characters or fewer.").refine((v) => !/\p{Cc}/u.test(v), "Use one line only.");
const text = z.string("Write the email first.").trim().min(1, "Write the email first.").max(5000, "Use 5,000 characters or fewer.");
export const personalEmailSchema = z.object({ subject, body: text });
export const templateSchema = z.object({ name: z.string("Give the template a name.").trim().min(1, "Give the template a name.").max(60, "Use 60 characters or fewer."), subject, body: text });

const token = z.string().max(200);
const startsAt = z.iso.datetime("Choose a time.");
const timeZone = z.string().max(60).refine((zone) => {
  try {
    return Boolean(new Intl.DateTimeFormat("en-US", { timeZone: zone }));
  } catch {
    return false;
  }
}, "Choose a time zone.");
export const publicBookingSchema = z.object({ token, startsAt, timeZone });
export const tokenSchema = z.object({ token });
export const teamBookingSchema = z.object({ startsAt });
export const bookingSettingsSchema = z
  .object({
    enabled: z.boolean(),
    days: z.array(z.number().int().min(0).max(6)).max(7),
    fromHour: z.number().int().min(0).max(23),
    toHour: z.number().int().min(1).max(24),
    minutes: z.union([z.literal(15), z.literal(30), z.literal(45), z.literal(60)], "Choose a length."),
    timeZone: z.string().refine((zone) => zone in TIME_ZONES, "Choose a time zone."),
  })
  .refine((s) => s.toHour > s.fromHour, { message: "The end must be after the start.", path: ["toHour"] })
  .refine((s) => !s.enabled || s.days.length > 0, { message: "Choose at least one day.", path: ["days"] });
export type BookingSettingsInput = z.infer<typeof bookingSettingsSchema>;

export const quoteSchema = z.object({
  items: z
    .array(
      z.object({
        text: z.string().trim().min(1, "Describe every line.").max(120, "Use 120 characters or fewer for a line."),
        count: z.number("Enter a quantity.").int("Use whole numbers.").min(1, "The quantity is at least 1.").max(10_000, "This quantity is too large."),
        price: z.number("Enter a price.").int("Use whole dollars.").min(0, "Enter 0 or more.").max(1_000_000, "This price is too large."),
      }),
    )
    .min(1, "Add at least one line.")
    .max(20, "Use 20 lines or fewer."),
  note: z.string().trim().max(1000, "Use 1,000 characters or fewer.").default(""),
  validUntil: day,
});
export type QuoteInput = z.infer<typeof quoteSchema>;
export const quoteAnswerSchema = z
  .object({ token, accept: z.boolean(), name: z.string().trim().max(80).default("") })
  .refine((answer) => !answer.accept || answer.name.length >= 2, { message: "Write your full name to accept.", path: ["name"] });

export const automationSchema = z.object({
  name: z.string("Give the automation a name.").trim().min(1, "Give the automation a name.").max(60, "Use 60 characters or fewer."),
  status: z.enum(LEAD_STATUSES, "Choose a status."),
  delayHours: z.number("Enter the days.").int().min(1, "Wait at least 1 hour.").max(24 * 365, "Use a year or less."),
  templateId: z.string("Choose a template.").min(1, "Choose a template.").max(40),
});
export const automationChangesSchema = z.object({ active: z.boolean() });

export const noteSchema = z.object({
  text: z.string("Write a note first.").trim().min(1, "Write a note first.").max(2000, "Use 2,000 characters or fewer."),
});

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

export const newMemberSchema = newUserSchema.extend({ role: z.enum(ROLES, "Choose a role.") });
export const memberChangesSchema = z
  .object({ role: z.enum(ROLES, "Choose a role."), password: newUserSchema.shape.password })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, "Nothing was changed.");

export const passwordChangeSchema = z.object({
  current: z.string("Enter your current password.").min(1, "Enter your current password.").max(200),
  password: newUserSchema.shape.password,
});

// Address bar values: anything invalid falls back to the default instead of failing.
const page = z.coerce.number().int().min(1).max(100_000).catch(1);
const q = z.string().trim().max(100).catch("");

export const leadQuerySchema = z.object({
  q,
  status: z.enum(LEAD_STATUSES).optional().catch(undefined),
  // "me", "none" or the ID of a team member
  owner: id.optional().catch(undefined),
  tag: tag.optional().catch(undefined),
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

/** The period of the reports. 0 means all time. */
export const periodSchema = z.union([z.literal(30), z.literal(90), z.literal(365), z.literal(0)]).catch(90);

/** The first message for each field. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const result: FieldErrors = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");
    result[field] ??= issue.message;
  }
  return result;
}
