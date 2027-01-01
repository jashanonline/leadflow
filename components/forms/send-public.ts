/** For the pages that a customer opens from an email. Returns the problem, or null when it worked. */
export async function sendPublic(method: "POST" | "DELETE", url: string, body: unknown): Promise<string | null> {
  try {
    const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (response.ok) return null;
    return (await response.json().catch(() => null))?.error ?? "Something went wrong. Please try again.";
  } catch {
    return "We could not reach the server. Check your connection and try again.";
  }
}
