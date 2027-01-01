import { fail, ok, readBody } from "@/lib/api";
import { readToken } from "@/lib/links";
import { brokenLink, publicChange } from "@/lib/public-api";
import { answerQuote } from "@/lib/quotes";
import { quoteAnswerSchema } from "@/lib/validation";

/** Public: the customer accepts or declines through a signed link. */
export const POST = publicChange(async (request) => {
  const body = await readBody(request, quoteAnswerSchema);
  if ("refused" in body) return body.refused;
  const id = readToken("quote", body.data.token);
  if (!id) return brokenLink();
  return (await answerQuote(id, body.data.accept, body.data.name)) ? ok({ saved: true }) : fail(409, "This quote is no longer open.");
});
