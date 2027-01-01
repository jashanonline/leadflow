import { appUrl, EmailLayout, firstName, textFooter } from "./layout";

export const welcomeSubject = "Welcome to LeadFlow!";

const steps = [
  "Someone from our team looks at your signup.",
  "We contact you on the phone number you gave us.",
  "You see LeadFlow with example leads and decide if it fits.",
];

export function WelcomeEmail({ name, leave, book }: { name: string; leave: string; book?: string }) {
  return (
    <EmailLayout leave={leave} preview="Thank you for signing up. Here is what happens next." heading={`Welcome, ${firstName(name)}`} action={book ? "Choose a time for your call" : "Visit LeadFlow"} href={book}>
      <p style={{ margin: "0 0 16px" }}>Thank you for signing up for early access.</p>
      <p style={{ margin: "0 0 24px" }}>LeadFlow keeps every new lead in one list, shows your team who still needs a call, and sends the follow-up emails for you.</p>
      <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>What happens next</h2>
      <ol style={{ margin: 0, paddingLeft: 22 }}>
        {steps.map((step) => <li key={step} style={{ marginBottom: 6 }}>{step}</li>)}
      </ol>
    </EmailLayout>
  );
}

export const welcomeText = (name: string, leave: string, book?: string) => `Welcome, ${firstName(name)}

Thank you for signing up for early access.

LeadFlow keeps every new lead in one list, shows your team who still needs a call, and sends the follow-up emails for you.

What happens next
${steps.map((step, i) => `${i + 1}. ${step}`).join("\n")}

${book ? `Choose a time for your call: ${book}` : `Visit LeadFlow: ${appUrl()}`}

${textFooter(leave)}
`;
