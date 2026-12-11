import { requireUserId, unauthorized } from "@/lib/session";
import { createNote, listNotes } from "@/lib/notes-server";

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return unauthorized();
  try {
    const notes = await listNotes(userId);
    return Response.json({ notes });
  } catch (error) {
    console.error("[GET /api/notes]", error);
    return Response.json({ error: "db_error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();
  try {
    const body = (await req.json().catch(() => ({}))) as Parameters<
      typeof createNote
    >[1];
    const note = await createNote(userId, body ?? {});
    return Response.json({ note }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/notes]", error);
    return Response.json({ error: "db_error" }, { status: 500 });
  }
}
