import { requireUserId, unauthorized } from "@/lib/session";
import { deleteNote, getNote, updateNote, type NotePatch } from "@/lib/notes-server";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();
  const { id } = await params;
  try {
    const note = await getNote(userId, id);
    if (!note) return Response.json({ error: "not_found" }, { status: 404 });
    return Response.json({ note });
  } catch (error) {
    console.error("[GET /api/notes/:id]", error);
    return Response.json({ error: "db_error" }, { status: 500 });
  }
}

export async function PATCH(req: Request, { params }: Params) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();
  const { id } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }
  const patch: NotePatch = {};
  if (typeof body === "object" && body !== null) {
    const b = body as Record<string, unknown>;
    if (typeof b.title === "string") patch.title = b.title;
    if (typeof b.body === "string") patch.body = b.body;
    if (typeof b.pinned === "boolean") patch.pinned = b.pinned;
    if (typeof b.color === "string") patch.color = b.color as NotePatch["color"];
    if (b.type === "text" || b.type === "checklist") patch.type = b.type;
    if (Array.isArray(b.tags)) {
      patch.tags = b.tags.filter((t): t is string => typeof t === "string");
    }
  }
  try {
    const note = await updateNote(userId, id, patch);
    if (!note) return Response.json({ error: "not_found" }, { status: 404 });
    return Response.json({ note });
  } catch (error) {
    console.error("[PATCH /api/notes/:id]", error);
    return Response.json({ error: "db_error" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();
  const { id } = await params;
  try {
    const ok = await deleteNote(userId, id);
    if (!ok) return Response.json({ error: "not_found" }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("[DELETE /api/notes/:id]", error);
    return Response.json({ error: "db_error" }, { status: 500 });
  }
}
