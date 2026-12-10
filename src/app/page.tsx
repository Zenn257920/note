import { headers } from "next/headers";
import { redirect } from "next/navigation";

import NotebookApp from "@/components/NotebookApp";
import { auth } from "@/lib/auth";
import { listNotes } from "@/lib/notes-server";
import type { Note } from "@/lib/notes";

export const dynamic = "force-dynamic";

export default async function Home() {
  // No session (or no DB configured yet) -> login. A DB error here
  // must redirect, not 500: before Kaung creates the Neon project
  // there is no database at all.
  let session: Awaited<ReturnType<typeof auth.api.getSession>> | null = null;
  try {
    session = await auth.api.getSession({ headers: await headers() });
  } catch (error) {
    console.error("[home getSession]", error);
  }
  if (!session?.user) redirect("/login");

  let notes: Note[] = [];
  let dbError = false;
  try {
    notes = await listNotes(session.user.id);
  } catch (error) {
    console.error("[home listNotes]", error);
    dbError = true;
  }

  return (
    <NotebookApp
      initialNotes={notes}
      userName={session.user.name || session.user.email}
      dbError={dbError}
    />
  );
}
