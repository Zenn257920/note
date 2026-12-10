import { requireUserId, unauthorized } from "@/lib/session";
import { deleteChecklistItem, updateChecklistItem } from "@/lib/notes-server";

type Params = { params: Promise<{ id: string; itemId: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();
  const { id, itemId } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }
  const patch: { text?: string; done?: boolean } = {};
  if (typeof body === "object" && body !== null) {
    const b = body as Record<string, unknown>;
    if (typeof b.text === "string") patch.text = b.text;
    if (typeof b.done === "boolean") patch.done = b.done;
  }
  try {
    const item = await updateChecklistItem(userId, id, itemId, patch);
    if (!item) return Response.json({ error: "not_found" }, { status: 404 });
    return Response.json({ item });
  } catch (error) {
    console.error("[PATCH /api/notes/:id/items/:itemId]", error);
    return Response.json({ error: "db_error" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();
  const { id, itemId } = await params;
  try {
    const ok = await deleteChecklistItem(userId, id, itemId);
    if (!ok) return Response.json({ error: "not_found" }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("[DELETE /api/notes/:id/items/:itemId]", error);
    return Response.json({ error: "db_error" }, { status: 500 });
  }
}
