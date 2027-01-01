// Shared by the server and the browser, so nothing secret belongs here.
export const LEAD_STATUSES = ["NEW", "CONTACTED", "PURCHASED", "LOST"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const STATUS_LABELS: Record<LeadStatus, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  PURCHASED: "Purchased",
  LOST: "Lost",
};

export const EMAIL_TYPES = ["WELCOME", "REMINDER"] as const;
export type EmailType = (typeof EMAIL_TYPES)[number];

export const EMAIL_TYPE_LABELS: Record<EmailType, string> = {
  WELCOME: "Welcome",
  REMINDER: "Reminder",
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

export type ActivityType = "CREATED" | "NOTE" | "STATUS" | "OWNER" | "FOLLOW_UP" | "EDITED";

export const PAGE_SIZE = 10;
export const DAY_MS = 24 * 60 * 60 * 1000;
