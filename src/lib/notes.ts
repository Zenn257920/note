// Shared note types + design tokens copied verbatim from the UI demo
// (artifact notebook-ui-demo). Colours, tag colours and Burmese copy
// here must stay in sync with the demo.
import type { NoteColor, NoteType } from "@/db/schema";

export type { NoteColor, NoteType };

export type ChecklistItem = {
  id: string;
  text: string;
  done: boolean;
  position: number;
};

export type Note = {
  id: string;
  title: string;
  type: NoteType;
  body: string;
  color: NoteColor;
  pinned: boolean;
  tags: string[];
  items: ChecklistItem[];
  createdAt: string;
  updatedAt: string;
};

// Colour picker swatches (hexes differ from the card tints below).
export const NOTE_COLORS: { id: NoteColor; label: string; swatch: string }[] =
  [
    { id: "", label: "အဖြူ", swatch: "#ffffff" },
    { id: "yellow", label: "အဝါ", swatch: "#FFF3A3" },
    { id: "mint", label: "စိမ်း", swatch: "#BFE8CC" },
    { id: "lav", label: "ခရမ်း", swatch: "#D6D0FF" },
    { id: "peach", label: "မက်မွန်", swatch: "#FFD2B8" },
    { id: "sky", label: "ကောင်းကင်", swatch: "#BFD9FF" },
  ];

// Card background tint per colour (light theme).
export const COLOR_TINTS: Record<NoteColor, string> = {
  "": "var(--surface)",
  yellow: "#FFF8D6",
  mint: "#E6F4EA",
  lav: "#ECE9FF",
  peach: "#FFEFE6",
  sky: "#E6F0FF",
};

// Tag dot colours from the demo.
export const TAG_COLORS: Record<string, string> = {
  study: "#7C6FF0",
  react: "#0EA5A4",
  dotnet: "#512BD4",
  project: "#E86A2C",
  personal: "#DB2777",
  idea: "#D97706",
  portfolio: "#0E6B4F",
  shop: "#2563EB",
};

export function tagColor(tag: string): string {
  return TAG_COLORS[tag.toLowerCase()] ?? "#64748B";
}

export function cleanTags(raw: string): string[] {
  return [
    ...new Set(
      raw
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 20),
    ),
  ];
}

export function isValidColor(v: string): v is NoteColor {
  return v === "" || ["yellow", "mint", "lav", "peach", "sky"].includes(v);
}

// Demo-style date label: "အခုပဲ" / "ဒီနေ့ 1:20 PM" /
// "မနေ့က 9:40 PM" / "Dec 8 8:12 PM".
export function formatNoteDate(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMin = Math.floor((now.getTime() - d.getTime()) / 60000);
  const time = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  if (diffMin < 1) return "အခုပဲ";
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return `ဒီနေ့ ${time}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return `မနေ့က ${time}`;
  const date = d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
  return `${date} ${time}`;
}
