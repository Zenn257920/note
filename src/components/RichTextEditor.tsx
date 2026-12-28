"use client";

// Word/PowerPoint-style rich text editor for text notes.
// contentEditable + document.execCommand (no extra dependency);
// emitted HTML is allowlist-sanitized before storage/rendering
// (see src/lib/rich-text.ts). Paste is sanitized too.
import { useEffect, useRef, useState } from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Baseline,
  Bold,
  Eraser,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Strikethrough,
  Underline,
} from "lucide-react";

import { useLanguage } from "@/lib/i18n";
import { bodyToHtml, sanitizeRichHtml } from "@/lib/rich-text";

const HIGHLIGHTS = [
  "#f9db64", "#c4e727", "#bfe8cc", "#bfd9ff",
  "#d6d0ff", "#ffd2b8", "#ffc7d6", "#e8e6da",
];
const TEXT_COLORS = [
  "#20201e", "#b3261e", "#e86a2c", "#b58900",
  "#0e6b4f", "#2563eb", "#7c3aed", "#db2777",
];

type Panel = "highlight" | "color" | null;

export default function RichTextEditor({
  initialBody,
  placeholder,
  ariaLabel,
  onChange,
}: {
  initialBody: string;
  placeholder: string;
  ariaLabel: string;
  onChange: (html: string) => void;
}) {
  const { t } = useLanguage();
  const ref = useRef<HTMLDivElement>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [active, setActive] = useState<Record<string, boolean>>({});

  // Set content once on mount (parent remounts per note/draft via
  // key), so typing never fights React re-renders / cursor jumps.
  useEffect(() => {
    if (ref.current) ref.current.innerHTML = bodyToHtml(initialBody);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const emit = () => {
    if (ref.current) onChange(ref.current.innerHTML);
    refreshActive();
  };

  const refreshActive = () => {
    const cmds = [
      "bold", "italic", "underline", "strikeThrough",
      "insertUnorderedList", "insertOrderedList",
      "justifyLeft", "justifyCenter", "justifyRight", "justifyFull",
    ];
    const next: Record<string, boolean> = {};
    for (const c of cmds) {
      try {
        next[c] = document.queryCommandState(c);
      } catch {
        next[c] = false;
      }
    }
    setActive(next);
  };

  useEffect(() => {
    document.addEventListener("selectionchange", refreshActive);
    return () => document.removeEventListener("selectionchange", refreshActive);
  }, []);

  const exec = (command: string, value?: string) => {
    ref.current?.focus();
    try {
      document.execCommand("styleWithCSS", false, "true");
    } catch {
      /* older engines: tags still work */
    }
    document.execCommand(command, false, value);
    emit();
  };

  const btn = (
    command: string,
    label: string,
    icon: React.ReactNode,
    value?: string,
  ) => (
    <button
      type="button"
      className={`tb-btn ${active[command] ? "active" : ""}`}
      title={label}
      aria-label={label}
      aria-pressed={!!active[command]}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => exec(command, value)}
    >
      {icon}
    </button>
  );

  return (
    <div className="rich-editor">
      <div className="rich-toolbar" role="toolbar" aria-label="Formatting">
        <select
          className="tb-select"
          aria-label={t.tbNormal}
          defaultValue="p"
          onMouseDown={(e) => e.stopPropagation()}
          onChange={(e) => exec("formatBlock", e.target.value)}
        >
          <option value="p">{t.tbNormal}</option>
          <option value="h1">{t.tbHeading1}</option>
          <option value="h2">{t.tbHeading2}</option>
          <option value="h3">{t.tbHeading3}</option>
        </select>
        <select
          className="tb-select"
          aria-label={t.tbSizeNormal}
          defaultValue="3"
          onChange={(e) => exec("fontSize", e.target.value)}
        >
          <option value="2">{t.tbSizeSmall}</option>
          <option value="3">{t.tbSizeNormal}</option>
          <option value="5">{t.tbSizeLarge}</option>
          <option value="6">{t.tbSizeXLarge}</option>
        </select>
        <span className="tb-sep" />
        {btn("bold", t.tbBold, <Bold size={16} />)}
        {btn("italic", t.tbItalic, <Italic size={16} />)}
        {btn("underline", t.tbUnderline, <Underline size={16} />)}
        {btn("strikeThrough", t.tbStrike, <Strikethrough size={16} />)}
        <span className="tb-sep" />
        <button
          type="button"
          className={`tb-btn ${panel === "highlight" ? "active" : ""}`}
          title={t.tbHighlight}
          aria-label={t.tbHighlight}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setPanel(panel === "highlight" ? null : "highlight")}
        >
          <Highlighter size={16} />
        </button>
        <button
          type="button"
          className={`tb-btn ${panel === "color" ? "active" : ""}`}
          title={t.tbTextColor}
          aria-label={t.tbTextColor}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setPanel(panel === "color" ? null : "color")}
        >
          <Baseline size={16} />
        </button>
        <span className="tb-sep" />
        {btn("insertUnorderedList", t.tbBulletList, <List size={16} />)}
        {btn("insertOrderedList", t.tbNumberList, <ListOrdered size={16} />)}
        <span className="tb-sep" />
        {btn("justifyLeft", t.tbAlignLeft, <AlignLeft size={16} />)}
        {btn("justifyCenter", t.tbAlignCenter, <AlignCenter size={16} />)}
        {btn("justifyRight", t.tbAlignRight, <AlignRight size={16} />)}
        {btn("justifyFull", t.tbAlignJustify, <AlignJustify size={16} />)}
        <span className="tb-sep" />
        {btn("removeFormat", t.tbClearFormat, <Eraser size={16} />)}
      </div>

      {panel && (
        <div className="tb-panel">
          {(panel === "highlight" ? HIGHLIGHTS : TEXT_COLORS).map((c) => (
            <button
              key={c}
              type="button"
              className="tb-swatch"
              style={{ background: c }}
              aria-label={c}
              title={c}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                if (panel === "highlight") {
                  // hiliteColor is the standard; backColor fallback.
                  ref.current?.focus();
                  try {
                    document.execCommand("styleWithCSS", false, "true");
                  } catch { /* noop */ }
                  if (!document.execCommand("hiliteColor", false, c))
                    document.execCommand("backColor", false, c);
                  emit();
                } else {
                  exec("foreColor", c);
                }
                setPanel(null);
              }}
            />
          ))}
          {panel === "highlight" && (
            <button
              type="button"
              className="tb-none"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                ref.current?.focus();
                if (!document.execCommand("hiliteColor", false, "transparent"))
                  document.execCommand("backColor", false, "transparent");
                emit();
                setPanel(null);
              }}
            >
              {t.tbNoHighlight}
            </button>
          )}
        </div>
      )}

      <div
        ref={ref}
        className="editor-body rich-body"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={ariaLabel}
        data-placeholder={placeholder}
        onInput={emit}
        onBlur={() => setPanel(null)}
        onPaste={(e) => {
          e.preventDefault();
          const html = e.clipboardData.getData("text/html");
          if (html) {
            document.execCommand("insertHTML", false, sanitizeRichHtml(html));
          } else {
            document.execCommand(
              "insertText",
              false,
              e.clipboardData.getData("text/plain"),
            );
          }
          emit();
        }}
      />
    </div>
  );
}
