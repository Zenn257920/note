import { requireUserId, unauthorized } from "@/lib/session";
import { addChecklistItem } from "@/lib/notes-server";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();
  const { id } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }
  const text =
    typeof body === "object" && body !== null && typeof (body as Record<string, unknown>).text === "string"
      ? ((body as Record<string, unknown>).text as string)
      : "";
  try {
    const item = await addChecklistItem(userId, id, text);
    if (!item) return Response.json({ error: "not_found" }, { status: 404 });
    return Response.json({ item }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/notes/:id/items]", error);
    return Response.json({ error: "db_error" }, { status: 500 });
  }
}
