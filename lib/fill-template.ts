// Shared by the browser and the tests.
export const PLACEHOLDERS = { "{{first_name}}": "First name of the lead", "{{my_name}}": "Your name", "{{booking_link}}": "Link to book a call" } as const;

export const fillTemplate = (text: string, lead: string, me: string) =>
  text.replaceAll("{{first_name}}", () => lead.trim().split(/\s+/)[0]).replaceAll("{{my_name}}", () => me);
