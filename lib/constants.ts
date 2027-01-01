// Shared by the server and the browser, so nothing secret belongs here.
export const LEAD_STATUSES = ["NEW", "CONTACTED", "PURCHASED", "LOST"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const STATUS_LABELS: Record<LeadStatus, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  PURCHASED: "Purchased",
  LOST: "Lost",
};

export const EMAIL_TYPES = ["WELCOME", "REMINDER", "PERSONAL", "AUTOMATION", "BOOKING", "QUOTE"] as const;
export type EmailType = (typeof EMAIL_TYPES)[number];

export const EMAIL_TYPE_LABELS: Record<EmailType, string> = {
  WELCOME: "Welcome",
  REMINDER: "Reminder",
  PERSONAL: "Personal",
  AUTOMATION: "Automation",
  BOOKING: "Call",
  QUOTE: "Quote",
};

export const DELIVERY_STATUSES = ["PENDING", "PROCESSING", "SENT", "FAILED", "SKIPPED"] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

export const DELIVERY_LABELS: Record<DeliveryStatus, string> = {
  PENDING: "Pending",
  PROCESSING: "Sending",
  SENT: "Sent",
  FAILED: "Failed",
  SKIPPED: "Skipped",
};

export const ROLES = ["ADMIN", "MEMBER"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABELS: Record<Role, string> = { ADMIN: "Admin", MEMBER: "Member" };

export type ActivityType = "CREATED" | "NOTE" | "STATUS" | "OWNER" | "FOLLOW_UP" | "EDITED" | "EMAIL" | "BOOKING" | "QUOTE";

export const QUOTE_STATUSES = ["SENT", "ACCEPTED", "DECLINED", "WITHDRAWN"] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export const TIME_ZONES: Record<string, string> = {
  "America/New_York": "New York, Toronto",
  "America/Chicago": "Chicago, Winnipeg",
  "America/Denver": "Denver, Calgary",
  "America/Los_Angeles": "Los Angeles, Vancouver",
  "America/Halifax": "Halifax",
  "Europe/London": "London",
  "Europe/Berlin": "Berlin, Paris",
  "Asia/Dubai": "Dubai",
  "Asia/Kolkata": "India",
  "Australia/Sydney": "Sydney",
};

export const LOST_REASONS = ["PRICE", "NO_REPLY", "COMPETITOR", "NOT_A_FIT", "OTHER"] as const;
export type LostReason = (typeof LOST_REASONS)[number];
export const LOST_LABELS: Record<LostReason, string> = {
  PRICE: "Too expensive",
  NO_REPLY: "No reply",
  COMPETITOR: "Chose another company",
  NOT_A_FIT: "Not a fit",
  OTHER: "Another reason",
};

export type LeadSource = "WEBSITE" | "MANUAL" | "IMPORT";
export const SOURCE_LABELS: Record<LeadSource, string> = { WEBSITE: "Website", MANUAL: "Added by the team", IMPORT: "Imported" };

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export const money = (value: number) => dollars.format(value);

export const MAX_TAGS = 8;
/** Tags are saved as "|vip|spring sale|". */
export const readTags = (saved: string) => saved.split("|").filter(Boolean);
export const writeTags = (tags: string[]) => (tags.length ? `|${[...new Set(tags)].sort().join("|")}|` : "");

export const MAX_IMPORT = 500;

export const PAGE_SIZE = 10;
export const DAY_MS = 24 * 60 * 60 * 1000;
