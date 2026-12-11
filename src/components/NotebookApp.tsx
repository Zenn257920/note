"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Check,
  CheckSquare,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  List,
  ListChecks,
  LogOut,
  NotebookPen,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";

import { authClient } from "@/lib/auth-client";
import { LanguageSwitch, useLanguage } from "@/lib/i18n";
import {
  COLOR_TINTS,
  NOTE_COLORS,
  cleanTags,
  formatNoteDate,
  tagColor,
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
  const [selectedId, setSelectedId] = useState<string | null>(
    initialNotes[0]?.id ?? null,
  );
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
  }, [focusTitle, selectedId]);

  // --- derived data (demo rules) ---
  const tagCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const n of notes) {
      for (const t of n.tags) map.set(t, (map.get(t) ?? 0) + 1);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [notes]);

  const counts = useMemo(
    () => ({
      all: notes.length,
      pinned: notes.filter((n) => n.pinned).length,
      checklist: notes.filter((n) => n.type === "checklist").length,
      openTodos: notes.reduce(
        (sum, n) => sum + n.items.filter((i) => !i.done).length,
        0,
      ),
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
      const body = searchCompact(n.body);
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
      // Update the list immediately (demo: edits show at once).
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

  const createNote = useCallback(async () => {
    setError(null);
    try {
      const { note } = await api<{ note: Note }>("/api/notes", {
        method: "POST",
      });
      setNotes((prev) => [note, ...prev]);
      setSelectedId(note.id);
      setNav("all");
      setActiveTag(null);
      setSearch("");
      setFocusTitle(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : t.createFailed);
    }
  }, [t]);

  const selectNote = useCallback((id: string) => {
    setSelectedId(id);
    if (window.innerWidth <= 1020) {
      setTimeout(
        () => editorRef.current?.scrollIntoView({ behavior: "smooth" }),
        50,
      );
    }
  }, []);

  const deleteNote = useCallback(async () => {
    if (!selected) return;
    if (!window.confirm(t.deleteConfirm.replace("{title}", selected.title || t.untitled))) return;
    try {
      await api(`/api/notes/${selected.id}`, { method: "DELETE" });
      setNotes((prev) => {
        const rest = prev.filter((n) => n.id !== selected.id);
        setSelectedId(rest[0]?.id ?? null);
        return rest;
      });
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

  // Done / Close: flush any pending autosave, then CLOSE the editor
  // (deselect the note) and scroll back to the list. An empty note
  // (nothing typed at all) is discarded instead of left behind as an
  // "Untitled" card — otherwise closing feels like it did nothing.
  const doneEditing = useCallback(() => {
    if (!selected) return;
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    const empty =
      !draftTitle.trim() &&
      !draftBody.trim() &&
      cleanTags(draftTags).length === 0 &&
      selected.items.length === 0;
    const id = selected.id;
    setSelectedId(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (empty) {
      void api(`/api/notes/${id}`, { method: "DELETE" })
        .catch(() => {})
        .finally(() =>
          setNotes((prev) => prev.filter((n) => n.id !== id)),
        );
      return;
    }
    void patchNote(id, {
      title: draftTitle,
      body: draftBody,
      tags: cleanTags(draftTags),
    });
  }, [selected, draftTitle, draftBody, draftTags, patchNote]);

  // Escape closes the editor too.
  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") doneEditing();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, doneEditing]);

  const toggleChecklistItem = async (itemId: string, done: boolean) => {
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
    if (!selected || !newItemText.trim()) return;
    const text = newItemText.trim();
    setNewItemText("");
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
    if (!selected || selected.type === type) return;
    const note = await patchNote(selected.id, { type });
    if (note) {
      // Server creates a default item when converting to checklist;
      // the PATCH response already carries it.
      setSelectedId(note.id);
    }
  };

  const heading = activeTag ? `#${activeTag}` : t.allNotes;

  return (
    <>
      <header className="topbar">
        <div className="brand-mark">
          <NotebookPen size={22} />
        </div>
        <div>
          <div className="brand-title">Notebook</div>
          <div className="brand-sub">{t.brandSub}</div>
        </div>
        <span className="domain-pill">notes.kaunghtetzanthar.com</span>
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
          onClick={() => void createNote()}
          type="button"
        >
          <Plus size={16} /> {t.newNote}
        </button>
        <button
          className="btn-ghost"
          onClick={() => void signOut()}
          type="button"
          title={userName}
        >
          <LogOut size={15} /> {t.signOut}
        </button>
        <LanguageSwitch />
      </header>

      {dbError && (
        <div
          className="auth-error"
          style={{ margin: "16px 20px 0", maxWidth: 1400 }}
        >
{t.dbError}
        </div>
      )}
      {error && (
        <div
          className="auth-error"
          style={{ margin: "16px 20px 0", maxWidth: 1400 }}
        >
          {t.saveFailedPrefix}
          {error}
        </div>
      )}

      <div className="shell">
        <aside className="sidebar">
          <p className="section-label">Library</p>
          <nav>
            <button
              type="button"
              className={`nav-row ${nav === "all" && !activeTag ? "active" : ""}`}
              onClick={() => {
                setNav("all");
                setActiveTag(null);
              }}
            >
              <BookOpen size={16} /> {t.all}
              <span className="nav-count">{counts.all}</span>
            </button>
            <button
              type="button"
              className={`nav-row ${nav === "pinned" ? "active" : ""}`}
              onClick={() => {
                setNav("pinned");
                setActiveTag(null);
              }}
            >
              <Pin size={16} /> Pinned
              <span className="nav-count">{counts.pinned}</span>
            </button>
            <button
              type="button"
              className={`nav-row ${nav === "checklist" ? "active" : ""}`}
              onClick={() => {
                setNav("checklist");
                setActiveTag(null);
              }}
            >
              <ListChecks size={16} /> Checklist
              <span className="nav-count">{counts.checklist}</span>
            </button>
          </nav>

          <p className="section-label" style={{ marginTop: 22 }}>
            {t.tagsLabel}
          </p>
          <div className="tag-list">
            <button
              type="button"
              className={`tag-row ${!activeTag ? "active" : ""}`}
              onClick={() => setActiveTag(null)}
            >
              {t.allTags}
              <span className="tag-count">{notes.length}</span>
            </button>
            {tagCounts.map(([tag, count]) => (
              <button
                type="button"
                key={tag}
                className={`tag-row ${activeTag === tag ? "active" : ""}`}
                onClick={() =>
                  setActiveTag(activeTag === tag ? null : tag)
                }
              >
                <span
                  className="tag-dot"
                  style={{ background: tagColor(tag) }}
                />
                #{tag}
                <span className="tag-count">{count}</span>
              </button>
            ))}
          </div>

          <div className="explainer-card">
            <strong>Notebook V1</strong>
            {t.explainer}
          </div>
        </aside>

        <section className="list-pane">
          <div className="list-head-row">
            <div>
              <h1 className="list-heading">
                {heading}
                <span className="hand-note">{t.handNote}</span>
              </h1>
              <p className="list-sub">
                {t.foundText.replace("{count}", String(filtered.length))}
                {saving ? t.savingSuffix : ""}
                {partialResults ? ` · ${t.partialHint}` : ""}
              </p>
            </div>
            <div className="segmented" role="group" aria-label="View">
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

          {/* Creatiie teal + lime marquee — decorative, sits above the
              notes grid and never blocks the editor. Duplicated text
              makes the loop seamless. */}
          <div className="marquee-band" aria-hidden="true">
            <div className="marquee-track">
              <span>{t.marqueeText}</span>
              <span>{t.marqueeText}</span>
            </div>
          </div>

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
                    style={{ background: COLOR_TINTS[note.color] }}
                    onClick={() => selectNote(note.id)}
                  >
                    <span className="card-type">
                      {note.type === "checklist" ? (
                        <>
                          <CheckSquare size={14} /> Checklist
                        </>
                      ) : (
                        <>
                          <FileText size={14} /> Note
                        </>
                      )}
                      {note.pinned && (
                        <span className="pinned-pill">
                          <Pin size={11} /> Pinned
                        </span>
                      )}
                    </span>
                    <span className="card-title">
                      {note.title || t.untitled}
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
                        {note.body || "…"}
                      </span>
                    )}
                    {note.tags.length > 0 && (
                      <span className="card-tags">
                        {note.tags.map((t) => (
                          <span key={t} className="tag-chip">
                            #{t}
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

          {/* Live stats band — bottom of the notes view. */}
          <div className="stats-band" aria-label="Note stats">
            <div className="stat-item">
              <div className="stat-num">{counts.all}</div>
              <div className="stat-label">{t.statsNotes}</div>
            </div>
            <div className="stat-item">
              <div className="stat-num">{counts.pinned}</div>
              <div className="stat-label">{t.statsPinned}</div>
            </div>
            <div className="stat-item">
              <div className="stat-num lime">{counts.openTodos}</div>
              <div className="stat-label">{t.statsTodos}</div>
            </div>
          </div>
        </section>

        <section className="editor-pane" ref={editorRef}>
          {selected ? (
            <>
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
                  aria-label={t.closeAria}
                  title={t.closeAria}
                  onClick={() => doneEditing()}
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
                  scheduleSave(selected.id, { title: e.target.value });
                }}
              />

              <div className="type-toggle">
                <button
                  type="button"
                  className={selected.type === "text" ? "active" : ""}
                  onClick={() => void switchType("text")}
                >
                  <FileText size={15} /> {t.textNoteBtn}
                </button>
                <button
                  type="button"
                  className={selected.type === "checklist" ? "active" : ""}
                  onClick={() => void switchType("checklist")}
                >
                  <ListChecks size={15} /> Checklist
                </button>
              </div>

              {selected.type === "text" ? (
                <textarea
                  className="editor-body"
                  value={draftBody}
                  placeholder={t.bodyPlaceholder}
                  aria-label={t.bodyAria}
                  onChange={(e) => {
                    setDraftBody(e.target.value);
                    scheduleSave(selected.id, { body: e.target.value });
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
                  {selected.items.map((item) => (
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
                    scheduleSave(selected.id, {
                      tags: cleanTags(e.target.value),
                    });
                  }}
                />
                {cleanTags(draftTags).length > 0 && (
                  <div className="tag-preview">
                    {cleanTags(draftTags).map((t) => (
                      <span key={t} className="tag-chip">
                        #{t}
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
                      className={`swatch ${selected.color === c.id ? "selected" : ""}`}
                      style={{ background: c.swatch }}
                      aria-label={`${t.colourAriaPrefix}${locale === "my" ? c.labelMy : c.label}`}
                      title={locale === "my" ? c.labelMy : c.label}
                      onClick={() =>
                        void patchNote(selected.id, {
                          color: c.id as NoteColor,
                        })
                      }
                    />
                  ))}
                </div>
              </div>

              <div className="phase2-box">
                <ImageIcon
                  size={16}
                  style={{ verticalAlign: "-3px", marginRight: 6 }}
                />
                {t.phase2}
              </div>

              <div className="editor-footer">
                <button
                  type="button"
                  className="btn-delete"
                  onClick={() => void deleteNote()}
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
            </>
          ) : (
            <div className="empty-state">
              <strong>{t.noNoteTitle}</strong>
              {t.noNoteBody}
            </div>
          )}
        </section>
      </div>

      <button
        type="button"
        className="fab"
        aria-label={t.fabAria}
        onClick={() => void createNote()}
      >
        <Plus size={24} />
      </button>
    </>
  );
}
