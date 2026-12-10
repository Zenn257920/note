import { headers } from "next/headers";

import { auth } from "@/lib/auth";

// Returns the signed-in user's id, or null when there is no session.
export async function requireUserId(): Promise<string | null> {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    return session?.user?.id ?? null;
  } catch {
    return null;
  }
}

export function unauthorized() {
  return Response.json({ error: "unauthorized" }, { status: 401 });
}
