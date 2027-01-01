import { appUrl, EmailLayout, firstName, textFooter } from "./layout";

export const reminderSubject = "Still interested in LeadFlow?";

export function ReminderEmail({ name, leave }: { name: string; leave: string }) {
  return (
    <EmailLayout leave={leave} preview="You signed up recently, and we have not spoken yet." heading={`Hi ${firstName(name)}, are you still interested?`} action="Take another look">
      <p style={{ margin: "0 0 16px" }}>You signed up for LeadFlow recently, and we have not spoken yet.</p>
      <p style={{ margin: 0 }}>If you would still like to see how it keeps track of your leads, you do not need to do anything. We have your details and will contact you.</p>
    </EmailLayout>
  );
}

export const reminderText = (name: string, leave: string) => `Hi ${firstName(name)}, are you still interested?

You signed up for LeadFlow recently, and we have not spoken yet.

If you would still like to see how it keeps track of your leads, you do not need to do anything. We have your details and will contact you.

Take another look: ${appUrl()}

${textFooter(leave)}
`;
