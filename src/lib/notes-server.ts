// Server-side note queries. Every function is scoped by userId —
// a user can only ever see their own notes.
import { and, asc, desc, eq, inArray } from "drizzle-orm";

import { assertDbConfigured, db } from "@/db";
import { checklistItems, notes, type NoteColor, type NoteType } from "@/db/schema";
import { cleanTags, isValidColor, type ChecklistItem, type Note } from "@/lib/notes";
import { sanitizeRichHtml } from "@/lib/rich-text";

function toNote(
  row: typeof notes.$inferSelect,
  items: ChecklistItem[],
): Note {
  return {
    id: row.id,
    title: row.title,
    type: row.type,
    body: row.body,
    color: row.color,
    pinned: row.pinned,
    tags: row.tags ?? [],
    items,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listNotes(userId: string): Promise<Note[]> {
  assertDbConfigured();
  const rows = await db
    .select()
    .from(notes)
    .where(eq(notes.userId, userId))
    .orderBy(desc(notes.pinned), desc(notes.updatedAt));
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  // Items for all notes in a single query. (Do NOT use db.execute()
  // here: with the Neon HTTP driver it returns a { rows } object,
  // not an array — iterating it threw "TypeError: not iterable"
  // on the live site as soon as the first note existed.)
  const itemRows = await db
    .select()
    .from(checklistItems)
    .where(inArray(checklistItems.noteId, ids))
    .orderBy(asc(checklistItems.position), asc(checklistItems.createdAt));
  const byNote = new Map<string, ChecklistItem[]>();
  for (const it of itemRows) {
    const list = byNote.get(it.noteId) ?? [];
    list.push({ id: it.id, text: it.text, done: it.done, position: it.position });
    byNote.set(it.noteId, list);
  }
  return rows.map((r) => toNote(r, byNote.get(r.id) ?? []));
}

export async function getNote(
  userId: string,
  noteId: string,
): Promise<Note | null> {
  assertDbConfigured();
  const rows = await db
    .select()
    .from(notes)
    .where(and(eq(notes.id, noteId), eq(notes.userId, userId)))
    .limit(1);
  if (!rows.length) return null;
  const items = await db
    .select()
    .from(checklistItems)
    .where(eq(checklistItems.noteId, noteId))
    .orderBy(asc(checklistItems.position), asc(checklistItems.createdAt));
  return toNote(
    rows[0],
    items.map((i) => ({ id: i.id, text: i.text, done: i.done, position: i.position })),
  );
}

export type CreateNoteInput = {
  title?: string;
  body?: string;
  tags?: string[];
  type?: NoteType;
  color?: NoteColor;
  pinned?: boolean;
  items?: { text: string; done?: boolean }[];
};

// Creates the note row only when called — the client opens a blank
// editor first and calls this on Done, so tapping "New note" no
// longer creates an empty row in the database.
export async function createNote(
  userId: string,
  input: CreateNoteInput = {},
): Promise<Note> {
  assertDbConfigured();
  const type = input.type === "checklist" ? "checklist" : "text";
  const rows = await db
    .insert(notes)
    .values({
      userId,
      title: (input.title ?? "").slice(0, 200),
      type,
      body: sanitizeRichHtml((input.body ?? "").slice(0, 50000)),
      color:
        input.color !== undefined && isValidColor(input.color)
          ? input.color
          : "",
      pinned: input.pinned ?? false,
      tags: input.tags ? cleanTags(input.tags.join(",")) : [],
    })
    .returning();
  const noteId = rows[0].id;
  let items: ChecklistItem[] = [];
  if (type === "checklist") {
    const clean = (input.items ?? [])
      .map((i) => ({ text: i.text.trim().slice(0, 200), done: !!i.done }))
      .filter((i) => i.text.length > 0);
    const toInsert =
      clean.length > 0
        ? clean.map((i, idx) => ({
            noteId,
            text: i.text,
            done: i.done,
            position: idx,
          }))
        : [{ noteId, text: "New task", done: false, position: 0 }];
    const itemRows = await db
      .insert(checklistItems)
      .values(toInsert)
      .returning();
    items = itemRows.map((r) => ({
      id: r.id,
      text: r.text,
      done: r.done,
      position: r.position,
    }));
  }
  return toNote(rows[0], items);
}

export type NotePatch = {
  title?: string;
  type?: NoteType;
  body?: string;
  color?: NoteColor;
  pinned?: boolean;
  tags?: string[];
};

export async function updateNote(
  userId: string,
  noteId: string,
  patch: NotePatch,
): Promise<Note | null> {
  assertDbConfigured();
  const existing = await getNote(userId, noteId);
  if (!existing) return null;

  const update: Partial<typeof notes.$inferInsert> = { updatedAt: new Date() };
  if (patch.title !== undefined) update.title = patch.title.slice(0, 200);
  if (patch.body !== undefined)
    update.body = sanitizeRichHtml(patch.body.slice(0, 50000));
  if (patch.pinned !== undefined) update.pinned = patch.pinned;
  if (patch.color !== undefined && isValidColor(patch.color)) {
    update.color = patch.color;
  }
  if (patch.tags !== undefined) update.tags = cleanTags(patch.tags.join(","));
  if (patch.type !== undefined && (patch.type === "text" || patch.type === "checklist")) {
    update.type = patch.type;
  }
  await db
    .update(notes)
    .set(update)
    .where(and(eq(notes.id, noteId), eq(notes.userId, userId)));

  // Converting text -> checklist with no items: create one default
  // item, like the demo does.
  if (patch.type === "checklist" && existing.items.length === 0) {
    await db.insert(checklistItems).values({
      noteId,
      text: "New task",
      done: false,
      position: 0,
    });
  }
  return getNote(userId, noteId);
}

export async function deleteNote(userId: string, noteId: string): Promise<boolean> {
  assertDbConfigured();
  const rows = await db
    .delete(notes)
    .where(and(eq(notes.id, noteId), eq(notes.userId, userId)))
    .returning({ id: notes.id });
  return rows.length > 0;
}

export async function addChecklistItem(
  userId: string,
  noteId: string,
  text: string,
): Promise<ChecklistItem | null> {
  const note = await getNote(userId, noteId);
  if (!note) return null;
  const clean = text.trim().slice(0, 200);
  if (!clean) return null;
  const maxPos = note.items.reduce((m, i) => Math.max(m, i.position), -1);
  const rows = await db
    .insert(checklistItems)
    .values({ noteId, text: clean, done: false, position: maxPos + 1 })
    .returning();
  await db
    .update(notes)
    .set({ updatedAt: new Date() })
    .where(eq(notes.id, noteId));
  const r = rows[0];
  return { id: r.id, text: r.text, done: r.done, position: r.position };
}

export async function updateChecklistItem(
  userId: string,
  noteId: string,
  itemId: string,
  patch: { text?: string; done?: boolean },
): Promise<ChecklistItem | null> {
  const note = await getNote(userId, noteId);
  if (!note || !note.items.some((i) => i.id === itemId)) return null;
  const update: Partial<typeof checklistItems.$inferInsert> = {};
  if (patch.text !== undefined) update.text = patch.text.slice(0, 200);
  if (patch.done !== undefined) update.done = patch.done;
  const rows = await db
    .update(checklistItems)
    .set(update)
    .where(eq(checklistItems.id, itemId))
    .returning();
  if (!rows.length) return null;
  await db
    .update(notes)
    .set({ updatedAt: new Date() })
    .where(eq(notes.id, noteId));
  const r = rows[0];
  return { id: r.id, text: r.text, done: r.done, position: r.position };
}

export async function deleteChecklistItem(
  userId: string,
  noteId: string,
  itemId: string,
): Promise<boolean> {
  const note = await getNote(userId, noteId);
  if (!note || !note.items.some((i) => i.id === itemId)) return false;
  const rows = await db
    .delete(checklistItems)
    .where(eq(checklistItems.id, itemId))
    .returning({ id: checklistItems.id });
  return rows.length > 0;
}
