/** One table as CSV. The first characters tell Excel that the text is UTF-8. */
export const toCsv = (rows: (string | null | undefined)[][]) => `\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;

function cell(value: string | null | undefined) {
  let text = value ?? "";
  // A spreadsheet would run text that starts like this as a formula.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
