import { Fragment } from "react";
import { EmailLayout, textFooter } from "./layout";

/** Web addresses become links. React escapes everything else. */
const withLinks = (line: string) =>
  line.split(/(https?:\/\/[^\s<>"]+)/).map((part, i) => (i % 2 ? <a key={i} href={part} style={{ color: "#4f46e5" }}>{part}</a> : part));

/** An email that a team member wrote. Empty lines separate paragraphs. */
export function PersonalEmail({ subject, body, leave }: { subject: string; body: string; leave: string }) {
  const paragraphs = body.split(/\n\s*\n/);
  return (
    <EmailLayout leave={leave} title={subject} preview={paragraphs[0].slice(0, 120)}>
      {paragraphs.map((paragraph, i) => (
        <p key={i} style={{ margin: i === paragraphs.length - 1 ? 0 : "0 0 16px" }}>
          {paragraph.split("\n").map((line, n) => <Fragment key={n}>{n > 0 && <br />}{withLinks(line)}</Fragment>)}
        </p>
      ))}
    </EmailLayout>
  );
}

export const personalText = (body: string, leave: string) => `${body}\n\n${textFooter(leave)}\n`;
