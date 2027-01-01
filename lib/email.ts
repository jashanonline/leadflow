import { createElement } from "react";
import nodemailer, { type Transporter } from "nodemailer";
import { PersonalEmail, personalText } from "@/emails/personal";
import { ReminderEmail, reminderSubject, reminderText } from "@/emails/reminder";
import { WelcomeEmail, welcomeSubject, welcomeText } from "@/emails/welcome";
import type { EmailType } from "./constants";
import { getBookingSettings } from "./booking-settings";
import { linkTo } from "./links";

type Written = { subject?: string | null; body?: string | null };
export type Recipient = Written & { jobId: string; leadId: string; name: string; email: string; replyTo?: string | null };
export type SendEmail = (type: EmailType, to: Recipient) => Promise<void>;

const LOCAL_HOSTS = ["127.0.0.1", "localhost", "::1", "mailpit"];

/** A problem that another attempt cannot solve. */
export class PermanentEmailError extends Error {}

let transport: { key: string; mailer: Transporter } | undefined;

function getMailer() {
  const { SMTP_HOST: host = "127.0.0.1", SMTP_PORT: port = "1025", SMTP_USER: user, SMTP_PASS: pass } = process.env;
  if (!LOCAL_HOSTS.includes(host) && process.env.ALLOW_EXTERNAL_SMTP !== "true") {
    throw new PermanentEmailError("Blocked: SMTP_HOST is not a local test inbox.");
  }
  const key = `${host}:${port}:${user}`;
  if (transport?.key !== key) {
    transport?.mailer.close();
    const mailer = nodemailer.createTransport({
      host,
      port: Number(port),
      secure: Number(port) === 465,
      auth: user ? { user, pass } : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
    transport = { key, mailer };
  }
  return transport.mailer;
}

export async function renderEmail(type: EmailType, name: string, { leave = "", subject: written = "", body = "", book }: Written & { leave?: string; book?: string } = {}) {
  // Next.js does not allow a normal import of this module in server code.
  const { renderToStaticMarkup } = await import("react-dom/server");
  const [subject, element, text] =
    type === "WELCOME"
      ? [welcomeSubject, createElement(WelcomeEmail, { name, leave, book }), welcomeText(name, leave, book)]
      : type === "REMINDER"
        ? [reminderSubject, createElement(ReminderEmail, { name, leave }), reminderText(name, leave)]
        : [written ?? "", createElement(PersonalEmail, { subject: written ?? "", body: body ?? "", leave }), personalText(body ?? "", leave)];
  // React escapes the name, so HTML typed into the form stays plain text.
  return { subject, html: `<!DOCTYPE html>${renderToStaticMarkup(element)}`, text };
}

export const sendEmail: SendEmail = async (type, to) => {
  const mailer = getMailer();
  const leave = linkTo("unsubscribe", to.leadId);
  const book = type === "WELCOME" && (await getBookingSettings()).enabled ? linkTo("book", to.leadId) : undefined;
  await mailer.sendMail({
    from: process.env.EMAIL_FROM ?? "LeadFlow <hello@leadflow.test>",
    to: { name: to.name, address: to.email },
    // The same job always has the same ID, so a repeated message can be recognised.
    messageId: `<${to.jobId}@leadflow.test>`,
    replyTo: to.replyTo ?? undefined,
    // Mail programs show this as their own "Unsubscribe" button.
    list: { unsubscribe: leave },
    ...(await renderEmail(type, to.name, { leave, book, subject: to.subject, body: to.body })),
  });
};

/** What the team may see about a failure. Server replies can contain private details, so they are not repeated. */
export function describeFailure(error: unknown): { message: string; permanent: boolean } {
  if (error instanceof PermanentEmailError) return { message: error.message, permanent: true };
  const { code, responseCode } = (error ?? {}) as { code?: string; responseCode?: number };
  if (code === "EAUTH") return { message: "The mail server refused the login.", permanent: false };
  if (responseCode && responseCode >= 500) return { message: `The mail server refused the email (code ${responseCode}).`, permanent: true };
  if (responseCode) return { message: `The mail server asked to try later (code ${responseCode}).`, permanent: false };
  if (code && ["ESOCKET", "ECONNECTION", "ETIMEDOUT", "EDNS", "ECONNREFUSED", "ECONNRESET", "ENOTFOUND"].includes(code)) {
    return { message: "The mail server could not be reached.", permanent: false };
  }
  return { message: "The email could not be sent.", permanent: false };
}
