/** One table as CSV. The first characters tell Excel that the text is UTF-8. */
export const toCsv = (rows: (string | null | undefined)[][]) => `\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;

function cell(value: string | null | undefined) {
  let text = value ?? "";
  // A spreadsheet would run text that starts like this as a formula.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Reads CSV with quotes, and with commas, semicolons or tabs between the columns. */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const head = source.split(/\r?\n/, 1)[0];
  const count = (sign: string) => head.split(sign).length;
  const separator = [",", ";", "\t"].reduce((best, sign) => (count(sign) > count(best) ? sign : best));
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  const endRow = () => {
    row.push(value);
    if (row.some((v) => v.trim())) rows.push(row);
    row = [];
    value = "";
  };
  for (let i = 0; i < source.length; i++) {
    const sign = source[i];
    if (quoted) {
      if (sign !== '"') value += sign;
      else if (source[i + 1] === '"') value += source[++i];
      else quoted = false;
    } else if (sign === '"' && !value) quoted = true;
    else if (sign === separator) {
      row.push(value);
      value = "";
    } else if (sign === "\n") endRow();
    else if (sign !== "\r") value += sign;
  }
  endRow();
  return rows;
}

const NAMES = {
  name: ["name", "full name", "lead name", "contact"],
  first: ["first name", "firstname"],
  last: ["last name", "lastname", "surname"],
  email: ["email", "email address", "e-mail"],
  phone: ["phone", "phone number", "mobile", "telephone"],
  value: ["value", "value (usd)", "amount", "deal value"],
  tags: ["tags", "tag", "labels"],
};
type Column = keyof typeof NAMES;
export type ImportRow = { name: string; email: string; phone: string; value?: number; tags: string[] };

/** Finds the columns by their titles in the first line. */
export function readLeadFile(text: string): { rows: ImportRow[] } | { problem: string } {
  const [head = [], ...lines] = parseCsv(text);
  const titles = head.map((title) => title.trim().toLowerCase());
  const at = Object.fromEntries(Object.entries(NAMES).map(([column, names]) => [column, titles.findIndex((title) => names.includes(title))])) as Record<Column, number>;
  const missing = [at.name < 0 && at.first < 0 && "Name", at.email < 0 && "Email", at.phone < 0 && "Phone"].filter(Boolean);
  if (missing.length) return { problem: `The first line needs these column titles: ${missing.join(", ")}.` };
  if (!lines.length) return { problem: "The file has no leads under the column titles." };
  return {
    rows: lines.map((line) => {
      // Our own export puts ' in front of text that a spreadsheet would run as a formula.
      const cell = (column: Column) => (at[column] < 0 ? "" : (line[at[column]] ?? "").trim().replace(/^'(?=[=+\-@])/, ""));
      const amount = cell("value").replace(/[$,\s]/g, "");
      return {
        name: cell("name") || `${cell("first")} ${cell("last")}`.trim(),
        email: cell("email"),
        phone: cell("phone"),
        ...(amount ? { value: Math.round(Number(amount)) } : {}),
        tags: cell("tags").split(/[;,]/).map((tag) => tag.trim()).filter(Boolean),
      };
    }),
  };
}
