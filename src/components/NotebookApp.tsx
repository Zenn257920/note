"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckSquare,
  FileText,
  LayoutGrid,
  List,
  ListChecks,
  LogOut,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";

import BrandMark from "@/components/BrandMark";
import RichTextEditor from "@/components/RichTextEditor";
import {
  bodyToHtml,
  isEmptyBody,
  plainTextFromBody,
} from "@/lib/rich-text";
import { authClient } from "@/lib/auth-client";
import { LanguageSwitch, useLanguage } from "@/lib/i18n";
import { ThemeToggle } from "@/lib/theme";
import {
  NOTE_COLORS,
  cleanTags,
  formatNoteDate,
  type Note,
  type NoteColor,
} from "@/lib/notes";

type NavFilter = "all" | "pinned" | "checklist";

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error ?? `request failed: ${res.status}`);
  }
  return (await res.json()) as T;
}

export default function NotebookApp({
  initialNotes,
  userName,
  dbError,
}: {
  initialNotes: Note[];
  userName: string;
  dbError: boolean;
}) {
  const router = useRouter();
  const { locale, t } = useLanguage();
  const [notes, setNotes] = useState<Note[]>(initialNotes);
  // Clean single-pane layout: start on the list; opening a note
  // shows its DETAIL (read) view first — the edit form only opens
  // from the Edit button. Drafts (new notes) go straight to editor.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<"detail" | "edit">("detail");
  // Draft mode: "New note" opens a blank editor WITHOUT creating a
  // database row. The note is only created when Done is pressed.
  // selected stays null while drafting; these hold the draft.
  const [drafting, setDrafting] = useState(false);
  const [draftType, setDraftType] = useState<"text" | "checklist">("text");
  const [draftItems, setDraftItems] = useState<Note["items"]>([]);
  const [draftPinned, setDraftPinned] = useState(false);
  const [draftColor, setDraftColor] = useState<NoteColor>("");
  const [search, setSearch] = useState("");
  const [nav, setNav] = useState<NavFilter>("all");
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [focusTitle, setFocusTitle] = useState(false);

  const selected = notes.find((n) => n.id === selectedId) ?? null;
  const editorRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (focusTitle && titleRef.current) {
      titleRef.current.focus();
      setFocusTitle(false);
    }
  }, [focusTitle, selectedId, mode]);

  // --- derived data ---
  const counts = useMemo(
    () => ({
      all: notes.length,
      pinned: notes.filter((n) => n.pinned).length,
      checklist: notes.filter((n) => n.type === "checklist").length,
    }),
    [notes],
  );

  // --- search helpers ---
  // Burmese words have no spaces, and a note's title / body / number are
  // often written apart ("အဖေ" in the title, the number in the body), so
  // a plain phrase search misses. Search is therefore:
  //  1. space-insensitive — "အဖေ့ဖုန်း နံပါတ်" finds "အဖေ့ဖုန်းနံပါတ်"
  //  2. token-AND — every word of a multi-word query must appear
  //     somewhere in the note (title, body, tag or checklist item)
  //  3. digit-insensitive — "091234" finds "09-123-4…"
  //  4. fallback — when nothing matches exactly, show related notes
  //     (longest shared text of 3+ chars) instead of an empty list.
  const searchNorm = (s: string) => s.toLowerCase().normalize("NFC");
  const searchCompact = (s: string) =>
    searchNorm(s).replace(/[\s\u200b-\u200d]+/g, "");
  const searchDigits = (s: string) => searchNorm(s).replace(/\D/g, "");

  function longestShared(a: string, b: string): number {
    let best = 0;
    let prev = new Array<number>(b.length + 1).fill(0);
    for (let i = 1; i <= a.length; i++) {
      const cur = new Array<number>(b.length + 1).fill(0);
      for (let j = 1; j <= b.length; j++) {
        if (a[i - 1] === b[j - 1]) {
          cur[j] = prev[j - 1] + 1;
          if (cur[j] > best) best = cur[j];
        }
      }
      prev = cur;
    }
    return best;
  }

  const sortNotes = (list: Note[]) =>
    [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });

  const { list: filtered, partial: partialResults } = useMemo(() => {
    const qRaw = search.trim();
    const base = notes.filter((n) => {
      if (nav === "pinned" && !n.pinned) return false;
      if (nav === "checklist" && n.type !== "checklist") return false;
      if (activeTag && !n.tags.includes(activeTag)) return false;
      return true;
    });
    if (!qRaw) return { list: sortNotes(base), partial: false };
    const q = searchCompact(qRaw);
    const tokens = qRaw
      .split(/\s+/)
      .map((w) => searchCompact(w))
      .filter(Boolean);
    const qDigits = searchDigits(qRaw);
    const scored = base.map((n) => {
      const title = searchCompact(n.title);
      const body = searchCompact(plainTextFromBody(n.body));
      const tags = searchCompact(n.tags.join(" "));
      const items = searchCompact(n.items.map((i) => i.text).join(" "));
      const hay = [title, body, tags, items].join(" ");
      const hayDigits = searchDigits(hay);
      let score = 0;
      if (q && hay.includes(q)) score = 1000;
      else if (tokens.length > 1 && tokens.every((tok) => hay.includes(tok)))
        score = 500;
      else if (qDigits.length >= 4 && hayDigits.includes(qDigits))
        score = 400;
      if (score > 0) {
        if (title.includes(q)) score += 200;
        if (tags.includes(q)) score += 100;
      } else if (q.length >= 3) {
        // Related-note fallback: longest shared text, 3+ chars.
        const shared = longestShared(q, hay);
        if (shared >= 3) score = shared;
      }
      return { note: n, score };
    });
    const exact = scored
      .filter((s) => s.score >= 400)
      .sort((a, b) => b.score - a.score);
    if (exact.length > 0)
      return {
        list: sortNotes(exact.map((s) => s.note)),
        partial: false,
      };
    const partial = scored
      .filter((s) => s.score >= 3)
      .sort(
        (a, b) =>
          b.score - a.score ||
          b.note.updatedAt.localeCompare(a.note.updatedAt),
      );
    return { list: partial.map((s) => s.note), partial: true };
  }, [notes, nav, activeTag, search]);

  // --- mutations ---
  const patchNote = useCallback(
    async (id: string, patch: Partial<Note> & { tags?: string[] }) => {
      setSaving(true);
      setError(null);
      try {
        const { note } = await api<{ note: Note }>(`/api/notes/${id}`, {
          method: "PATCH",
          body: JSON.stringify(patch),
        });
        setNotes((prev) => prev.map((n) => (n.id === id ? note : n)));
        return note;
      } catch (e) {
        setError(e instanceof Error ? e.message : t.saveFailed);
        return null;
      } finally {
        setSaving(false);
      }
    },
    [t],
  );

  // Debounced autosave for title/body/tags.
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleSave = useCallback(
    (id: string, patch: Partial<Note> & { tags?: string[] }) => {
      // Update the list immediately (edits show at once).
      setNotes((prev) =>
        prev.map((n) =>
          n.id === id
            ? { ...n, ...patch, updatedAt: new Date().toISOString() }
            : n,
        ),
      );
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => void patchNote(id, patch), 600);
    },
    [patchNote],
  );

  // "New note": open a blank editor only — nothing is created in
  // the database until Done is pressed.
  const startDraft = useCallback(() => {
    setError(null);
    setDraftTitle("");
    setDraftBody("");
    setDraftTags("");
    setDraftType("text");
    setDraftItems([]);
    setDraftPinned(false);
    setDraftColor("");
    setNewItemText("");
    setSelectedId(null);
    setDrafting(true);
    setNav("all");
    setActiveTag(null);
    setSearch("");
    setFocusTitle(true);
  }, []);

  // Throw the draft away — nothing was ever saved, so there is no
  // row to delete. Used by X / Escape while drafting.
  const cancelDraft = useCallback(() => {
    setDrafting(false);
    setDraftTitle("");
    setDraftBody("");
    setDraftTags("");
    setDraftType("text");
    setDraftItems([]);
    setDraftPinned(false);
    setDraftColor("");
    setNewItemText("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  // Clicking a note opens the detail (read) view, not the editor.
  const selectNote = useCallback((id: string) => {
    setSelectedId(id);
    setMode("detail");
    setDrafting(false);
    setTimeout(
      () => editorRef.current?.scrollIntoView({ behavior: "smooth" }),
      50,
    );
  }, []);

  // Close the detail view and go back to the list.
  const closeDetail = useCallback(() => {
    setSelectedId(null);
    setMode("detail");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const deleteNote = useCallback(async () => {
    if (!selected) return;
    if (!window.confirm(t.deleteConfirm.replace("{title}", selected.title || t.untitled))) return;
    try {
      await api(`/api/notes/${selected.id}`, { method: "DELETE" });
      setNotes((prev) => prev.filter((n) => n.id !== selected.id));
      setSelectedId(null);
      setMode("detail");
      setDrafting(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : t.deleteFailed);
    }
  }, [selected, t]);

  const signOut = useCallback(async () => {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }, [router]);

  // --- editor draft (title / body / tags input) ---
  const [draftTitle, setDraftTitle] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [draftTags, setDraftTags] = useState("");
  const [newItemText, setNewItemText] = useState("");

  useEffect(() => {
    setDraftTitle(selected?.title ?? "");
    setDraftBody(selected?.body ?? "");
    setDraftTags(selected?.tags.join(", ") ?? "");
    setNewItemText("");
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Close the editor: flush any pending autosave, then return to
  // the note's DETAIL view (updated). An empty note (nothing typed
  // at all) is discarded instead of left behind as an "Untitled"
  // card, and closing goes back to the list. Used by the X button,
  // Escape and Done while editing an existing note. While drafting
  // there is no row yet, so closing just throws the draft away.
  const closeEditor = useCallback(() => {
    if (drafting) {
      cancelDraft();
      return;
    }
    if (!selected) return;
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    const empty =
      !draftTitle.trim() &&
      isEmptyBody(draftBody) &&
      cleanTags(draftTags).length === 0 &&
      selected.items.length === 0;
    const id = selected.id;
    setDrafting(false);
    if (empty) {
      setSelectedId(null);
      setMode("detail");
      window.scrollTo({ top: 0, behavior: "smooth" });
      void api(`/api/notes/${id}`, { method: "DELETE" })
        .catch(() => {})
        .finally(() =>
          setNotes((prev) => prev.filter((n) => n.id !== id)),
        );
      return;
    }
    // Optimistic update so the detail view shows the edits at once.
    setNotes((prev) =>
      prev.map((n) =>
        n.id === id
          ? {
              ...n,
              title: draftTitle,
              body: draftBody,
              tags: cleanTags(draftTags),
              updatedAt: new Date().toISOString(),
            }
          : n,
      ),
    );
    setMode("detail");
    void patchNote(id, {
      title: draftTitle,
      body: draftBody,
      tags: cleanTags(draftTags),
    });
  }, [drafting, cancelDraft, selected, draftTitle, draftBody, draftTags, patchNote]);

  // Done: while drafting this is the moment the note is CREATED —
  // POST the whole draft, then close back to the list. An empty
  // draft creates nothing. Editing an old note saves and also
  // closes back to the list.
  const doneEditing = useCallback(() => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    if (drafting) {
      const empty =
        !draftTitle.trim() &&
        isEmptyBody(draftBody) &&
        cleanTags(draftTags).length === 0 &&
        draftItems.length === 0;
      if (empty) {
        cancelDraft();
        return;
      }
      setSaving(true);
      setError(null);
      void api<{ note: Note }>("/api/notes", {
        method: "POST",
        body: JSON.stringify({
          title: draftTitle,
          body: draftBody,
          tags: cleanTags(draftTags),
          type: draftType,
          color: draftColor,
          pinned: draftPinned,
          items: draftItems.map((i) => ({ text: i.text, done: i.done })),
        }),
      })
        .then(({ note }) => {
          // Done closes the editor and returns to the list.
          setNotes((prev) => [note, ...prev]);
          setDrafting(false);
          setSelectedId(null);
          setMode("detail");
          setDraftTitle("");
          setDraftBody("");
          setDraftTags("");
          setDraftType("text");
          setDraftItems([]);
          setDraftPinned(false);
          setDraftColor("");
          setNewItemText("");
          window.scrollTo({ top: 0, behavior: "smooth" });
        })
        .catch((e: unknown) =>
          setError(e instanceof Error ? e.message : t.createFailed),
        )
        .finally(() => setSaving(false));
      return;
    }
    // Done on an existing note: save, then back to the list.
    if (selected) {
      const id = selected.id;
      const empty =
        !draftTitle.trim() &&
        isEmptyBody(draftBody) &&
        cleanTags(draftTags).length === 0 &&
        selected.items.length === 0;
      setSelectedId(null);
      setMode("detail");
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (empty) {
        void api(`/api/notes/${id}`, { method: "DELETE" })
          .catch(() => {})
          .finally(() =>
            setNotes((prev) => prev.filter((n) => n.id !== id)),
          );
      } else {
        setNotes((prev) =>
          prev.map((n) =>
            n.id === id
              ? {
                  ...n,
                  title: draftTitle,
                  body: draftBody,
                  tags: cleanTags(draftTags),
                  updatedAt: new Date().toISOString(),
                }
              : n,
          ),
        );
        void patchNote(id, {
          title: draftTitle,
          body: draftBody,
          tags: cleanTags(draftTags),
        });
      }
    }
  }, [
    drafting,
    cancelDraft,
    draftTitle,
    draftBody,
    draftTags,
    draftType,
    draftColor,
    draftPinned,
    draftItems,
    selected,
    patchNote,
    t,
  ]);

  // Escape: editor → detail view, detail view → list, draft → discard.
  useEffect(() => {
    if (!selected && !drafting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (drafting || mode === "edit") closeEditor();
      else closeDetail();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, drafting, mode, closeEditor, closeDetail]);

  const toggleChecklistItem = async (itemId: string, done: boolean) => {
    if (drafting) {
      setDraftItems((prev) =>
        prev.map((i) => (i.id === itemId ? { ...i, done } : i)),
      );
      return;
    }
    if (!selected) return;
    const { item } = await api<{ item: Note["items"][number] }>(
      `/api/notes/${selected.id}/items/${itemId}`,
      { method: "PATCH", body: JSON.stringify({ done }) },
    );
    setNotes((prev) =>
      prev.map((n) =>
        n.id === selected.id
          ? {
              ...n,
              items: n.items.map((i) => (i.id === itemId ? item : i)),
              updatedAt: new Date().toISOString(),
            }
          : n,
      ),
    );
  };

  const renameChecklistItem = (itemId: string, text: string) => {
    if (drafting) {
      setDraftItems((prev) =>
        prev.map((i) => (i.id === itemId ? { ...i, text } : i)),
      );
      return;
    }
    if (!selected) return;
    setNotes((prev) =>
      prev.map((n) =>
        n.id === selected.id
          ? {
              ...n,
              items: n.items.map((i) =>
                i.id === itemId ? { ...i, text } : i,
              ),
            }
          : n,
      ),
    );
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void api(`/api/notes/${selected.id}/items/${itemId}`, {
        method: "PATCH",
        body: JSON.stringify({ text }),
      }).catch((e: unknown) =>
        setError(e instanceof Error ? e.message : t.saveFailed),
      );
    }, 600);
  };

  const addChecklistItem = async () => {
    if (!newItemText.trim()) return;
    const text = newItemText.trim();
    setNewItemText("");
    if (drafting) {
      setDraftItems((prev) => [
        ...prev,
        {
          id: `draft-${Date.now()}-${prev.length}`,
          text,
          done: false,
          position: prev.length,
        },
      ]);
      return;
    }
    if (!selected) return;
    const { item } = await api<{ item: Note["items"][number] }>(
      `/api/notes/${selected.id}/items`,
      { method: "POST", body: JSON.stringify({ text }) },
    );
    setNotes((prev) =>
      prev.map((n) =>
        n.id === selected.id
          ? { ...n, items: [...n.items, item], updatedAt: new Date().toISOString() }
          : n,
      ),
    );
  };

  const deleteChecklistItem = async (itemId: string) => {
    if (drafting) {
      setDraftItems((prev) => prev.filter((i) => i.id !== itemId));
      return;
    }
    if (!selected) return;
    await api(`/api/notes/${selected.id}/items/${itemId}`, {
      method: "DELETE",
    });
    setNotes((prev) =>
      prev.map((n) =>
        n.id === selected.id
          ? {
              ...n,
              items: n.items.filter((i) => i.id !== itemId),
              updatedAt: new Date().toISOString(),
            }
          : n,
      ),
    );
  };

  const switchType = async (type: "text" | "checklist") => {
    if (drafting) {
      if (draftType === type) return;
      setDraftType(type);
      if (type === "checklist" && draftItems.length === 0) {
        setDraftItems([
          {
            id: `draft-${Date.now()}`,
            text: "New task",
            done: false,
            position: 0,
          },
        ]);
      }
      return;
    }
    if (!selected || selected.type === type) return;
    const note = await patchNote(selected.id, { type });
    if (note) {
      // Server creates a default item when converting to checklist;
      // the PATCH response already carries it.
      setSelectedId(note.id);
    }
  };

  // The note the editor shows: the selected saved note, or the
  // unsaved draft (built live from the draft fields).
  const editing: Note | null = useMemo(() => {
    if (selected) return selected;
    if (!drafting) return null;
    const now = new Date().toISOString();
    return {
      id: "draft",
      title: draftTitle,
      type: draftType,
      body: draftBody,
      color: draftColor,
      pinned: draftPinned,
      tags: cleanTags(draftTags),
      items: draftItems,
      createdAt: now,
      updatedAt: now,
    };
  }, [
    selected,
    drafting,
    draftTitle,
    draftType,
    draftBody,
    draftColor,
    draftPinned,
    draftTags,
    draftItems,
  ]);

  const filterChip = (key: NavFilter, label: string, count: number) => (
    <button
      type="button"
      key={key}
      className={`chip ${nav === key && !activeTag ? "active" : ""}`}
      onClick={() => {
        setNav(key);
        setActiveTag(null);
      }}
    >
      {label}
      <span className="chip-count">{count}</span>
    </button>
  );

  return (
    <>
      <header className="topbar">
        <BrandMark />
        <div className="brand-title">Notebook</div>
        <label className="search-wrap">
          <Search size={16} color="var(--muted)" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchAria}
          />
        </label>
        <button
          className="btn-primary"
          onClick={() => startDraft()}
          type="button"
        >
          <Plus size={16} /> {t.newNote}
        </button>
        <button
          className="icon-btn"
          onClick={() => void signOut()}
          type="button"
          title={userName}
          aria-label={t.signOut}
        >
          <LogOut size={17} />
        </button>
        <ThemeToggle />
        <LanguageSwitch />
      </header>

      {dbError && (
        <div
          className="auth-error"
          style={{ margin: "16px 20px 0", maxWidth: 960 }}
        >
          {t.dbError}
        </div>
      )}
      {error && (
        <div
          className="auth-error"
          style={{ margin: "16px 20px 0", maxWidth: 960 }}
        >
          {t.saveFailedPrefix}
          {error}
        </div>
      )}

      <div className="shell">
        {editing && (drafting || mode === "edit") ? (
          <section className="editor-pane" ref={editorRef}>
            <div className="editor-meta">
              <span>
                {drafting ? (
                  <>{t.newNote} •{" "}</>
                ) : (
                  <>{t.lastEdited} · {formatNoteDate(editing.updatedAt, locale)} •{" "}</>
                )}
                {editing.type === "checklist" ? "Checklist" : "Text"} note
              </span>
              <button
                type="button"
                className={`pin-btn ${editing.pinned ? "active" : ""}`}
                aria-label={editing.pinned ? t.unpinAria : t.pinAria}
                onClick={() =>
                  drafting
                    ? setDraftPinned(!draftPinned)
                    : void patchNote(editing.id, { pinned: !editing.pinned })
                }
              >
                <Pin size={16} />
              </button>
              <button
                type="button"
                className="pin-btn"
                aria-label={t.closeAria}
                title={t.closeAria}
                onClick={() => closeEditor()}
              >
                <X size={16} />
              </button>
            </div>

            <textarea
              ref={titleRef}
              className="editor-title"
              rows={1}
              value={draftTitle}
              placeholder={t.titlePlaceholder}
              aria-label={t.titleAria}
              onChange={(e) => {
                setDraftTitle(e.target.value);
                if (!drafting) scheduleSave(editing.id, { title: e.target.value });
              }}
            />

            <div className="type-toggle">
              <button
                type="button"
                className={editing.type === "text" ? "active" : ""}
                onClick={() => void switchType("text")}
              >
                <FileText size={15} /> {t.textNoteBtn}
              </button>
              <button
                type="button"
                className={editing.type === "checklist" ? "active" : ""}
                onClick={() => void switchType("checklist")}
              >
                <ListChecks size={15} /> Checklist
              </button>
            </div>

            {editing.type === "text" ? (
              <RichTextEditor
                key={drafting ? "draft" : editing.id}
                initialBody={draftBody}
                placeholder={t.bodyPlaceholder}
                ariaLabel={t.bodyAria}
                onChange={(html) => {
                  setDraftBody(html);
                  if (!drafting) scheduleSave(editing.id, { body: html });
                }}
              />
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                {editing.items.map((item) => (
                  <div key={item.id} className="check-row">
                    <button
                      type="button"
                      className={`check-toggle ${item.done ? "done" : ""}`}
                      aria-label={item.done ? t.markNotDoneAria : t.markDoneAria}
                      onClick={() =>
                        void toggleChecklistItem(item.id, !item.done)
                      }
                    >
                      {item.done && <Check size={15} />}
                    </button>
                    <input
                      type="text"
                      className={item.done ? "done" : ""}
                      value={item.text}
                      aria-label="Checklist item"
                      onChange={(e) =>
                        renameChecklistItem(item.id, e.target.value)
                      }
                    />
                    <button
                      type="button"
                      className="check-delete"
                      aria-label={t.deleteItemAria}
                      onClick={() => void deleteChecklistItem(item.id)}
                    >
                      <X size={15} />
                    </button>
                  </div>
                ))}
                <div className="check-add-row">
                  <input
                    value={newItemText}
                    placeholder={t.newItemPlaceholder}
                    aria-label={t.newItemAria}
                    onChange={(e) => setNewItemText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void addChecklistItem();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn-add-item"
                    onClick={() => void addChecklistItem()}
                  >
                    {t.addItem}
                  </button>
                </div>
              </div>
            )}

            <div>
              <p className="field-label">{t.tagsFieldLabel}</p>
              <input
                className="tag-input"
                style={{ marginTop: 8 }}
                value={draftTags}
                placeholder={t.tagsPlaceholder}
                aria-label="Tags"
                onChange={(e) => {
                  setDraftTags(e.target.value);
                  if (!drafting)
                    scheduleSave(editing.id, {
                      tags: cleanTags(e.target.value),
                    });
                }}
              />
              {cleanTags(draftTags).length > 0 && (
                <div className="tag-preview">
                  {cleanTags(draftTags).map((tag) => (
                    <span key={tag} className="tag-chip">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p className="field-label">{t.colourLabel}</p>
              <div className="swatch-row" style={{ marginTop: 8 }}>
                {NOTE_COLORS.map((c) => (
                  <button
                    type="button"
                    key={c.id || "white"}
                    className={`swatch ${editing.color === c.id ? "selected" : ""}`}
                    style={{ background: c.swatch }}
                    aria-label={`${t.colourAriaPrefix}${locale === "my" ? c.labelMy : c.label}`}
                    title={locale === "my" ? c.labelMy : c.label}
                    onClick={() =>
                      drafting
                        ? setDraftColor(c.id as NoteColor)
                        : void patchNote(editing.id, {
                            color: c.id as NoteColor,
                          })
                    }
                  />
                ))}
              </div>
            </div>

            <div className="editor-footer">
              <button
                type="button"
                className="btn-delete"
                onClick={() => (drafting ? cancelDraft() : void deleteNote())}
              >
                <Trash2 size={15} /> {t.deleteBtn}
              </button>
              <button
                type="button"
                className="btn-done"
                onClick={() => doneEditing()}
              >
                <Check size={15} /> {t.doneBtn}
              </button>
            </div>
          </section>
        ) : selected ? (
          <section
            className="detail-pane"
            data-color={selected.color}
            ref={editorRef}
          >
            <div className="editor-meta">
              <span>
                {t.lastEdited} · {formatNoteDate(selected.updatedAt, locale)} •{" "}
                {selected.type === "checklist" ? "Checklist" : "Text"} note
              </span>
              <button
                type="button"
                className={`pin-btn ${selected.pinned ? "active" : ""}`}
                aria-label={selected.pinned ? t.unpinAria : t.pinAria}
                onClick={() =>
                  void patchNote(selected.id, { pinned: !selected.pinned })
                }
              >
                <Pin size={16} />
              </button>
              <button
                type="button"
                className="pin-btn"
                aria-label={t.closeNoteAria}
                title={t.closeNoteAria}
                onClick={() => closeDetail()}
              >
                <X size={16} />
              </button>
            </div>

            <h1 className="detail-title">{selected.title || t.untitled}</h1>

            {selected.type === "checklist" ? (
              <>
                <div className="detail-checks">
                  {selected.items.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      className={`detail-check-row ${item.done ? "done" : ""}`}
                      aria-label={
                        item.done ? t.markNotDoneAria : t.markDoneAria
                      }
                      onClick={() =>
                        void toggleChecklistItem(item.id, !item.done)
                      }
                    >
                      <span className={`check-box ${item.done ? "done" : ""}`}>
                        {item.done && <Check size={13} />}
                      </span>
                      <span className="detail-check-text">{item.text}</span>
                    </button>
                  ))}
                </div>
                <span className="progress-label" style={{ color: "var(--card-muted)" }}>
                  {t.progressDone
                    .replace(
                      "{done}",
                      String(selected.items.filter((i) => i.done).length),
                    )
                    .replace("{total}", String(selected.items.length))}
                </span>
              </>
            ) : (
              isEmptyBody(selected.body) ? (
                <p className="detail-body">…</p>
              ) : (
                <div
                  className="detail-body rich-content"
                  dangerouslySetInnerHTML={{
                    __html: bodyToHtml(selected.body),
                  }}
                />
              )
            )}

            {selected.tags.length > 0 && (
              <div className="detail-tags">
                {selected.tags.map((tag) => (
                  <button
                    type="button"
                    key={tag}
                    className="tag-chip tag-chip-btn"
                    onClick={() => {
                      setActiveTag(tag);
                      setNav("all");
                      closeDetail();
                    }}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}

            <div className="detail-footer">
              <button
                type="button"
                className="btn-delete"
                onClick={() => void deleteNote()}
              >
                <Trash2 size={15} /> {t.deleteBtn}
              </button>
              <button
                type="button"
                className="btn-edit"
                onClick={() => {
                  setMode("edit");
                  setFocusTitle(true);
                }}
              >
                <Pencil size={15} /> {t.editBtn}
              </button>
            </div>
          </section>
        ) : (
          <section className="list-pane">
            <div className="filter-row">
              {filterChip("all", t.all, counts.all)}
              {filterChip("pinned", "Pinned", counts.pinned)}
              {filterChip("checklist", "Checklist", counts.checklist)}
              {activeTag && (
                <button
                  type="button"
                  className="chip active-tag"
                  onClick={() => setActiveTag(null)}
                  aria-label={`${t.allTags}: #${activeTag}`}
                >
                  #{activeTag} <X size={14} />
                </button>
              )}
              <div
                className="segmented view-toggle"
                role="group"
                aria-label="View"
              >
                <button
                  type="button"
                  className={view === "grid" ? "active" : ""}
                  onClick={() => setView("grid")}
                >
                  <LayoutGrid size={14} /> Grid
                </button>
                <button
                  type="button"
                  className={view === "list" ? "active" : ""}
                  onClick={() => setView("list")}
                >
                  <List size={14} /> List
                </button>
              </div>
            </div>

            <p className="list-sub">
              {t.foundText.replace("{count}", String(filtered.length))}
              {saving ? t.savingSuffix : ""}
              {partialResults ? ` · ${t.partialHint}` : ""}
            </p>

            {filtered.length === 0 ? (
              <div className="empty-state">
                <strong>{t.emptyTitle}</strong>
                {t.emptyBody}
              </div>
            ) : (
              <div className={`notes-grid ${view === "list" ? "list-mode" : ""}`}>
                {filtered.map((note) => {
                  const doneCount = note.items.filter((i) => i.done).length;
                  return (
                    <button
                      type="button"
                      key={note.id}
                      className={`note-card ${selectedId === note.id ? "selected" : ""}`}
                      data-color={note.color}
                      onClick={() => selectNote(note.id)}
                    >
                      <span className="card-title">
                        {note.title || t.untitled}
                        {note.pinned && (
                          <Pin size={15} className="card-pin" />
                        )}
                      </span>
                      {note.type === "checklist" ? (
                        <>
                          <span className="check-preview">
                            {note.items.slice(0, 4).map((item) => (
                              <span
                                key={item.id}
                                className={`check-preview-row ${item.done ? "done" : ""}`}
                              >
                                <span
                                  className={`check-box ${item.done ? "done" : ""}`}
                                >
                                  {item.done && <Check size={12} />}
                                </span>
                                {item.text}
                              </span>
                            ))}
                          </span>
                          <span className="progress-track">
                            <span
                              className="progress-fill"
                              style={{
                                width: `${
                                  note.items.length
                                    ? (doneCount / note.items.length) * 100
                                    : 0
                                }%`,
                              }}
                            />
                          </span>
                          <span className="progress-label">
                            {t.progressDone
                              .replace("{done}", String(doneCount))
                              .replace("{total}", String(note.items.length))}
                          </span>
                        </>
                      ) : (
                        <span className="card-excerpt">
                          {plainTextFromBody(note.body) || "…"}
                        </span>
                      )}
                      {note.tags.length > 0 && (
                        <span className="card-tags">
                          {note.tags.map((tag) => (
                            <span
                              key={tag}
                              className="tag-chip tag-chip-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveTag(tag);
                                setNav("all");
                              }}
                            >
                              #{tag}
                            </span>
                          ))}
                        </span>
                      )}
                      <span className="card-date">
                        {formatNoteDate(note.updatedAt, locale)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      <button
        type="button"
        className="fab"
        aria-label={t.fabAria}
        onClick={() => startDraft()}
      >
        <Plus size={24} />
      </button>
    </>
  );
}
