import { redirect } from "next/navigation";
import { cache } from "react";
import { currentUser } from "./auth";

export const getUser = cache(currentUser);

/** For every dashboard page: continues only with a logged-in team member. */
export async function requireUser() {
  return (await getUser()) ?? redirect("/login");
}
