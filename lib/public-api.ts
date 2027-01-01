import { fail, refuseOtherSites, safely } from "./api";
import { clientAddress, takeTry } from "./rate-limit";

/** For addresses that work with a signed link instead of a login: same website only, and not too often. */
export const publicChange = (handler: (request: Request) => Promise<Response>) =>
  safely(async (request) => {
    const refused = refuseOtherSites(request);
    if (refused) return refused;
    const limit = process.env.TRUST_PROXY === "true" ? 20 : 120;
    const tries = await takeTry(`link:${clientAddress(request.headers)}`, limit, 10 * 60 * 1000);
    return tries.allowed ? handler(request) : fail(429, "Too many tries. Please wait a few minutes.", { retryAfter: tries.retryAfter });
  });

export const brokenLink = () => fail(422, "This link is not complete. Please open it from the email again.");
