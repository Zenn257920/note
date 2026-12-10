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
    }),
    [notes],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (nav === "pinned" && !n.pinned) return false;
        if (nav === "checklist" && n.type !== "checklist") return false;
        if (activeTag && !n.tags.includes(activeTag)) return false;
        if (!q) return true;
        const haystack = [
          n.title,
          n.body,
          n.tags.join(" "),
          ...n.items.map((i) => i.text),
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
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
        setError(e instanceof Error ? e.message : "save failed");
        return null;
      } finally {
        setSaving(false);
      }
    },
    [],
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
      setError(e instanceof Error ? e.message : "create failed");
    }
  }, []);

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
    if (!window.confirm(`"${selected.title || "ခေါင်းစဉ်မရှိ"}" ကို ဖျက်မလား?`)) return;
    try {
      await api(`/api/notes/${selected.id}`, { method: "DELETE" });
      setNotes((prev) => {
        const rest = prev.filter((n) => n.id !== selected.id);
        setSelectedId(rest[0]?.id ?? null);
        return rest;
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "delete failed");
    }
  }, [selected]);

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
        setError(e instanceof Error ? e.message : "save failed"),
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

  const heading = activeTag ? `#${activeTag}` : "မှတ်စု အားလုံး";

  return (
    <>
      <header className="topbar">
        <div className="brand-mark">
          <NotebookPen size={22} />
        </div>
        <div>
          <div className="brand-title">Notebook</div>
          <div className="brand-sub">စာ + Checklist • Tag နဲ့ရှာ</div>
        </div>
        <span className="domain-pill">notes.kaunghtetzanthar.com</span>
        <label className="search-wrap">
          <Search size={16} color="var(--muted)" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="မှတ်စု ရှာရန်… title, စာ, tag"
            aria-label="မှတ်စု ရှာရန်"
          />
        </label>
        <button
          className="btn-primary"
          onClick={() => void createNote()}
          type="button"
        >
          <Plus size={16} /> အသစ်ရေး
        </button>
        <button
          className="btn-ghost"
          onClick={() => void signOut()}
          type="button"
          title={userName}
        >
          <LogOut size={15} /> ထွက်ရန်
        </button>
      </header>

      {dbError && (
        <div
          className="auth-error"
          style={{ margin: "16px 20px 0", maxWidth: 1400 }}
        >
          DATABASE_URL မချိတ်ရသေးပါ — မှတ်စု သိမ်းလို့မရသေးဘူး။ README.md
          က Setup အဆင့်အတိုင်း Neon project လုပ်ပြီး DATABASE_URL ထည့်ပါ။
        </div>
      )}
      {error && (
        <div
          className="auth-error"
          style={{ margin: "16px 20px 0", maxWidth: 1400 }}
        >
          သိမ်းလို့မရဘူး: {error}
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
              <BookOpen size={16} /> အားလုံး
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
            Tags — Folder အစား
          </p>
          <div className="tag-list">
            <button
              type="button"
              className={`tag-row ${!activeTag ? "active" : ""}`}
              onClick={() => setActiveTag(null)}
            >
              Tag အားလုံး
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
            စာ + Checklist မှတ်စု၊ Tag နဲ့ ခွဲမယ်၊ တစ်ယောက်တည်း သုံးမယ်။
            ပုံထည့်တာက Phase 2 မှ လာမယ်။
          </div>
        </aside>

        <section className="list-pane">
          <div className="list-head-row">
            <div>
              <h1 className="list-heading">{heading}</h1>
              <p className="list-sub">
                {filtered.length} ခု တွေ့တယ် · နောက်ဆုံး ပြင်ထားတာ အရင်ပြ
                {saving ? " · သိမ်းနေတယ်…" : ""}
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

          {filtered.length === 0 ? (
            <div className="empty-state">
              <strong>မှတ်စု မတွေ့ဘူး</strong>
              ရှာတာ / tag ပြောင်းကြည့်ပါ၊ ဒါမှမဟုတ် အသစ်ရေး နှိပ်ပြီး
              မှတ်စု အသစ်တစ်ခု ရေးပါ။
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
                      {note.title || "ခေါင်းစဉ်မရှိ"}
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
                          {doneCount} / {note.items.length} ပြီးပြီ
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
                      {formatNoteDate(note.updatedAt)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="editor-pane" ref={editorRef}>
          {selected ? (
            <>
              <div className="editor-meta">
                <span>
                  နောက်ဆုံး ပြင် · {formatNoteDate(selected.updatedAt)} •{" "}
                  {selected.type === "checklist" ? "Checklist" : "Text"} note
                </span>
                <button
                  type="button"
                  className={`pin-btn ${selected.pinned ? "active" : ""}`}
                  aria-label={selected.pinned ? "Pin ဖြုတ်ရန်" : "Pin ရန်"}
                  onClick={() =>
                    void patchNote(selected.id, { pinned: !selected.pinned })
                  }
                >
                  <Pin size={16} />
                </button>
              </div>

              <textarea
                ref={titleRef}
                className="editor-title"
                rows={1}
                value={draftTitle}
                placeholder="ခေါင်းစဉ်…"
                aria-label="ခေါင်းစဉ်"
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
                  <FileText size={15} /> စာသား Note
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
                  placeholder="ဒီမှာ ရေးပါ…"
                  aria-label="မှတ်စု စာသား"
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
                        aria-label={item.done ? "မပြီးသေးဟု သတ်မှတ်ရန်" : "ပြီးပြီဟု သတ်မှတ်ရန်"}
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
                        aria-label="Item ဖျက်ရန်"
                        onClick={() => void deleteChecklistItem(item.id)}
                      >
                        <X size={15} />
                      </button>
                    </div>
                  ))}
                  <div className="check-add-row">
                    <input
                      value={newItemText}
                      placeholder="Checklist item အသစ်… Enter နှိပ်"
                      aria-label="Checklist item အသစ်"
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
                      + ထည့်
                    </button>
                  </div>
                </div>
              )}

              <div>
                <p className="field-label">Tags — comma နဲ့ ခွဲရေး</p>
                <input
                  className="tag-input"
                  style={{ marginTop: 8 }}
                  value={draftTags}
                  placeholder="ဥပမာ: study, react, idea"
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
                <p className="field-label">အရောင်</p>
                <div className="swatch-row" style={{ marginTop: 8 }}>
                  {NOTE_COLORS.map((c) => (
                    <button
                      type="button"
                      key={c.id || "white"}
                      className={`swatch ${selected.color === c.id ? "selected" : ""}`}
                      style={{ background: c.swatch }}
                      aria-label={`အရောင် ${c.label}`}
                      title={c.label}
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
                ပုံ ထည့်ရန် — Phase 2 မှ လာမယ်
              </div>

              <div className="editor-footer">
                <button
                  type="button"
                  className="btn-delete"
                  onClick={() => void deleteNote()}
                >
                  <Trash2 size={15} /> ဖျက်မယ်
                </button>
                <button
                  type="button"
                  className="btn-done"
                  onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                >
                  <Check size={15} /> ပြီးပြီ
                </button>
              </div>
            </>
          ) : (
            <div className="empty-state">
              <strong>မှတ်စု မရွေးရသေးဘူး</strong>
              ဘယ်ဘက်က မှတ်စုတစ်ခုကို နှိပ်ပါ၊ ဒါမှမဟုတ် “အသစ်ရေး” နဲ့
              အသစ်တစ်ခု ရေးပါ။
            </div>
          )}
        </section>
      </div>

      <button
        type="button"
        className="fab"
        aria-label="မှတ်စု အသစ်ရေး"
        onClick={() => void createNote()}
      >
        <Plus size={24} />
      </button>
    </>
  );
}
