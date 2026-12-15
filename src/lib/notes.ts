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
// `label` is the English name, `labelMy` the Myanmar name — the
// language switch picks between them (see src/lib/i18n.tsx).
export const NOTE_COLORS: {
  id: NoteColor;
  label: string;
  labelMy: string;
  swatch: string;
}[] = [
  { id: "", label: "White", labelMy: "အဖြူ", swatch: "#ffffff" },
  { id: "yellow", label: "Yellow", labelMy: "အဝါ", swatch: "#FFF3A3" },
  { id: "mint", label: "Green", labelMy: "စိမ်း", swatch: "#BFE8CC" },
  { id: "lav", label: "Purple", labelMy: "ခရမ်း", swatch: "#D6D0FF" },
  { id: "peach", label: "Peach", labelMy: "မက်မွန်", swatch: "#FFD2B8" },
  { id: "sky", label: "Sky", labelMy: "ကောင်းကင်", swatch: "#BFD9FF" },
  { id: "lime", label: "Lime", labelMy: "စိမ်းနု", swatch: "#C4E727" },
];

// Card background tint per colour (light theme). Applied via
// [data-color] rules in globals.css (mirrored there), not inline
// styles, so dark mode can swap tints. "" = default/white note.
export const COLOR_TINTS: Record<NoteColor, string> = {
  "": "#fffefa",
  yellow: "#FFF8D6",
  mint: "#E6F4EA",
  lav: "#ECE9FF",
  peach: "#FFEFE6",
  sky: "#E6F0FF",
  lime: "#F2F9D8",
};

// Dark-theme card tints: deep muted versions of each colour, paired
// with light text (#f5f3ea title / #cfcdc0 muted) in globals.css.
// Contrast vs title text is ≥ 9.6:1 and vs muted ≥ 6.7:1 for every
// colour (the old always-light pastels + forced dark ink made the
// default-colour card dark-on-dark and unreadable in dark mode).
export const COLOR_TINTS_DARK: Record<NoteColor, string> = {
  "": "#262622",
  yellow: "#453a10",
  mint: "#1e3a2a",
  lav: "#332e52",
  peach: "#4a2c1c",
  sky: "#24344d",
  lime: "#37420f",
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
  return (
    v === "" || ["yellow", "mint", "lav", "peach", "sky", "lime"].includes(v)
  );
}

// Demo-style date label, in the current language:
// "Just now" / "Today 1:20 PM" / "Yesterday 9:40 PM" / "Dec 8 8:12 PM".
export function formatNoteDate(
  iso: string,
  locale: "en" | "my" = "en",
): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMin = Math.floor((now.getTime() - d.getTime()) / 60000);
  const time = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  const justNow = locale === "my" ? "အခုပဲ" : "Just now";
  const today = locale === "my" ? "ဒီနေ့ " : "Today ";
  const yesterday = locale === "my" ? "မနေ့က " : "Yesterday ";
  if (diffMin < 1) return justNow;
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return `${today}${time}`;
  const yesterdayDate = new Date(now);
  yesterdayDate.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterdayDate.toDateString())
    return `${yesterday}${time}`;
  const date = d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
  return `${date} ${time}`;
}
