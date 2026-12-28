"use client";

// Language system for the Notebook app.
// Default language is English. The Myanmar strings below are the exact
// Burmese copy the app shipped with in V1 — nothing was re-worded, the
// English side is a translation of it. The choice is stored in
// localStorage ("notebook-lang") and applied on load; layout.tsx runs a
// tiny inline script before hydration that sets <html lang> early so a
// saved Myanmar choice does not flash English first.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type Locale = "en" | "my";

export const LOCALE_STORAGE_KEY = "notebook-lang";

const en = {
  // --- auth: login ---
  signInTitle: "Sign in",
  registeredOk: "Account created — now sign in.",
  signInError: "Couldn't sign in — check your email or password.",
  passwordLabel: "Password",
  signInBtn: "Sign in",
  signInBusy: "Signing in…",
  forgotLink: "Forgot password?",
  noAccount: "Don't have an account?",
  createAccountLink: "Create an account",
  // --- auth: register ---
  registerTitle: "Create an account",
  registerSubtitle: "Your notes are visible only to you.",
  nameLabel: "Name",
  passwordMinLabel: "Password (at least 8 characters)",
  passwordShortError: "Password must be at least 8 characters.",
  registerError:
    "Couldn't create the account — check if an account already exists with this email.",
  registerBtn: "Create account",
  registerBusy: "Creating…",
  hasAccount: "Already have an account?",
  signInLink: "Sign in",
  // --- auth: forgot password ---
  forgotTitle: "Forgot password",
  forgotSubtitle: "We'll send a link to your email to reset your password.",
  forgotSent: "Sent — check the inbox of {email}. The link is valid for 1 hour.",
  forgotError: "Couldn't send it — check the email is correct.",
  forgotBtn: "Send reset link",
  forgotBusy: "Sending…",
  backToSignIn: "Back to sign in",
  // --- auth: reset password ---
  resetTitle: "Set a new password",
  resetSubtitle: "Enter a new password (at least 8 characters).",
  resetNoToken: "The reset link is incomplete — click the link in your email again.",
  resetError:
    "Couldn't set it — has the link expired? Request a new one from Forgot password.",
  newPasswordLabel: "New password",
  resetBtn: "Change password",
  resetBusy: "Changing…",
  // --- main app ---
  brandSub: "Text + Checklist • Search by tag",
  searchPlaceholder: "Search everything — title, text, tag, phone number",
  searchAria: "Search notes",
  newNote: "New note",
  signOut: "Sign out",
  dbError:
    "Couldn't load your notes — the server hit an error. Reload the page; if it stays, the database needs a check.",
  saveFailedPrefix: "Couldn't save: ",
  saveFailed: "save failed",
  createFailed: "create failed",
  deleteFailed: "delete failed",
  deleteConfirm: 'Delete "{title}"?',
  untitled: "Untitled",
  allNotes: "All notes",
  all: "All",
  tagsLabel: "Tags — instead of folders",
  allTags: "All tags",
  explainer:
    "Text + checklist notes, organised by tag, for one person only. Images come in Phase 2.",
  foundText: "{count} found · latest edited first",
  partialHint: "no exact match — showing related notes",
  savingSuffix: " · Saving…",
  emptyTitle: "No notes found",
  emptyBody:
    "Try a different search or tag, or press New note to write a new note.",
  progressDone: "{done} / {total} done",
  lastEdited: "Last edited",
  pinAria: "Pin",
  unpinAria: "Unpin",
  titlePlaceholder: "Title…",
  titleAria: "Title",
  textNoteBtn: "Text note",
  bodyPlaceholder: "Write here…",
  bodyAria: "Note text",
  markDoneAria: "Mark as done",
  markNotDoneAria: "Mark as not done",
  deleteItemAria: "Delete item",
  newItemPlaceholder: "New checklist item… press Enter",
  newItemAria: "New checklist item",
  addItem: "+ Add",
  tagsFieldLabel: "Tags — separate with commas",
  tagsPlaceholder: "e.g. study, react, idea",
  colourLabel: "Colour",
  colourAriaPrefix: "Colour ",
  phase2: "Add an image — coming in Phase 2",
  deleteBtn: "Delete",
  doneBtn: "Done",
  editBtn: "Edit",
  closeAria: "Close editor",
  closeNoteAria: "Close note",
  noNoteTitle: "No note selected",
  noNoteBody: 'Click a note on the left, or write a new one with "New note".',
  fabAria: "Write a new note",
  // --- rich text toolbar ---
  tbBold: "Bold",
  tbItalic: "Italic",
  tbUnderline: "Underline",
  tbStrike: "Strikethrough",
  tbHighlight: "Highlight",
  tbTextColor: "Text colour",
  tbBulletList: "Bullet list",
  tbNumberList: "Numbered list",
  tbAlignLeft: "Align left",
  tbAlignCenter: "Align centre",
  tbAlignRight: "Align right",
  tbAlignJustify: "Justify",
  tbClearFormat: "Clear formatting",
  tbNormal: "Normal",
  tbHeading1: "Heading 1",
  tbHeading2: "Heading 2",
  tbHeading3: "Heading 3",
  tbSizeSmall: "Small",
  tbSizeNormal: "Normal size",
  tbSizeLarge: "Large",
  tbSizeXLarge: "Extra large",
  tbNoHighlight: "No highlight",
  // --- dates (see formatNoteDate in notes.ts) ---
  justNow: "Just now",
  todayPrefix: "Today ",
  yesterdayPrefix: "Yesterday ",
  // --- design: marquee / stats / handwritten note ---
  marqueeText: "Quick notes ✦ Checklists ✦ Big ideas ✦ Tag it ✦ Find it fast ✦ ",
  handNote: "jot it down, find it fast",
  statsNotes: "Notes",
  statsPinned: "Pinned",
  statsTodos: "To-dos open",
  // --- colours ---
  colorWhite: "White",
  colorYellow: "Yellow",
  colorMint: "Green",
  colorLav: "Purple",
  colorPeach: "Peach",
  colorSky: "Sky",
  colorLime: "Lime",
};

export type Strings = typeof en;

const my: Strings = {
  signInTitle: "အကောင့်ဝင်ရန်",
  registeredOk: "အကောင့် ဖွင့်ပြီးပြီ — အခု အကောင့်ဝင်လိုက်ပါ။",
  signInError: "အကောင့်ဝင်လို့မရဘူး — email ဒါမှမဟုတ် စကားဝှက် မှားနေတယ်။",
  passwordLabel: "စကားဝှက်",
  signInBtn: "ဝင်မယ်",
  signInBusy: "ဝင်နေတယ်…",
  forgotLink: "စကားဝှက်မေ့သွားလား?",
  noAccount: "အကောင့် မရှိသေးဘူးလား?",
  createAccountLink: "အကောင့်အသစ်ဖွင့်ရန်",
  registerTitle: "အကောင့်အသစ်ဖွင့်ရန်",
  registerSubtitle: "Notebook — ကိုယ့်မှတ်စုတွေကို ကိုယ်ပဲ မြင်ရမယ်။",
  nameLabel: "နာမည်",
  passwordMinLabel: "စကားဝှက် (အနည်းဆုံး ၈ လုံး)",
  passwordShortError: "စကားဝှက်က အနည်းဆုံး ၈ လုံး ရှိရမယ်။",
  registerError:
    "အကောင့် ဖွင့်လို့မရဘူး — ဒီ email နဲ့ အကောင့် ရှိနေပြီလား စစ်ကြည့်ပါ။",
  registerBtn: "အကောင့်ဖွင့်မယ်",
  registerBusy: "ဖွင့်နေတယ်…",
  hasAccount: "အကောင့် ရှိနေပြီလား?",
  signInLink: "အကောင့်ဝင်ရန်",
  forgotTitle: "စကားဝှက်မေ့သွားလား",
  forgotSubtitle: "email ထဲကို စကားဝှက် ပြန်သတ်မှတ်ဖို့ link ပို့ပေးမယ်။",
  forgotSent: "ပို့ပြီးပြီ — {email} inbox ကို စစ်ပါ။ Link က ၁ နာရီပဲ သက်တမ်းရှိတယ်။",
  forgotError: "ပို့လို့မရဘူး — email မှန်လား ပြန်စစ်ပါ။",
  forgotBtn: "Reset link ပို့မယ်",
  forgotBusy: "ပို့နေတယ်…",
  backToSignIn: "အကောင့်ဝင်ရန် ပြန်သွားမယ်",
  resetTitle: "စကားဝှက်အသစ်သတ်မှတ်ရန်",
  resetSubtitle: "အသစ်စကားဝှက် ရိုက်ထည့်ပါ (အနည်းဆုံး ၈ လုံး)။",
  resetNoToken: "Reset link မပြည့်စုံဘူး — email ထဲက link ကို အစကနေ နှိပ်ပါ။",
  resetError:
    "သတ်မှတ်လို့မရဘူး — link သက်တမ်း ကုန်သွားပြီလား။ Forgot password ကနေ အသစ်တစ်ခု ထပ်တောင်းပါ။",
  newPasswordLabel: "စကားဝှက်အသစ်",
  resetBtn: "စကားဝှက် ပြောင်းမယ်",
  resetBusy: "သတ်မှတ်နေတယ်…",
  brandSub: "စာ + Checklist • Tag နဲ့ရှာ",
  searchPlaceholder: "အကုန်ရှာပါ — title, စာ, tag, ဖုန်းနံပါတ်",
  searchAria: "မှတ်စု ရှာရန်",
  newNote: "အသစ်ရေး",
  signOut: "ထွက်ရန်",
  dbError:
    "မှတ်စုတွေ ဖတ်လို့မရဘူး — server မှာ error တက်နေတယ်။ Page ကို ပြန်ဖွင့်ကြည့်ပါ၊ မရသေးရင် database ကို စစ်ရမယ်။",
  saveFailedPrefix: "သိမ်းလို့မရဘူး: ",
  saveFailed: "သိမ်းလို့မရဘူး",
  createFailed: "ဖန်တီးလို့မရဘူး",
  deleteFailed: "ဖျက်လို့မရဘူး",
  deleteConfirm: '"{title}" ကို ဖျက်မလား?',
  untitled: "ခေါင်းစဉ်မရှိ",
  allNotes: "မှတ်စု အားလုံး",
  all: "အားလုံး",
  tagsLabel: "Tags — Folder အစား",
  allTags: "Tag အားလုံး",
  explainer:
    "စာ + Checklist မှတ်စု၊ Tag နဲ့ ခွဲမယ်၊ တစ်ယောက်တည်း သုံးမယ်။ ပုံထည့်တာက Phase 2 မှ လာမယ်။",
  foundText: "{count} ခု တွေ့တယ် · နောက်ဆုံး ပြင်ထားတာ အရင်ပြ",
  partialHint: "တိုက်ရိုက်မတွေ့လို့ ဆက်စပ်မှတ်စုတွေ ပြထားတယ်",
  savingSuffix: " · သိမ်းနေတယ်…",
  emptyTitle: "မှတ်စု မတွေ့ဘူး",
  emptyBody:
    "ရှာတာ / tag ပြောင်းကြည့်ပါ၊ ဒါမှမဟုတ် အသစ်ရေး နှိပ်ပြီး မှတ်စု အသစ်တစ်ခု ရေးပါ။",
  progressDone: "{done} / {total} ပြီးပြီ",
  lastEdited: "နောက်ဆုံး ပြင်",
  pinAria: "Pin ရန်",
  unpinAria: "Pin ဖြုတ်ရန်",
  titlePlaceholder: "ခေါင်းစဉ်…",
  titleAria: "ခေါင်းစဉ်",
  textNoteBtn: "စာသား Note",
  bodyPlaceholder: "ဒီမှာ ရေးပါ…",
  bodyAria: "မှတ်စု စာသား",
  markDoneAria: "ပြီးပြီဟု သတ်မှတ်ရန်",
  markNotDoneAria: "မပြီးသေးဟု သတ်မှတ်ရန်",
  deleteItemAria: "Item ဖျက်ရန်",
  newItemPlaceholder: "Checklist item အသစ်… Enter နှိပ်",
  newItemAria: "Checklist item အသစ်",
  addItem: "+ ထည့်",
  tagsFieldLabel: "Tags — comma နဲ့ ခွဲရေး",
  tagsPlaceholder: "ဥပမာ: study, react, idea",
  colourLabel: "အရောင်",
  colourAriaPrefix: "အရောင် ",
  phase2: "ပုံ ထည့်ရန် — Phase 2 မှ လာမယ်",
  deleteBtn: "ဖျက်မယ်",
  doneBtn: "ပြီးပြီ",
  editBtn: "ပြင်မယ်",
  closeAria: "Editor ပိတ်ရန်",
  closeNoteAria: "မှတ်စု ပိတ်ရန်",
  noNoteTitle: "မှတ်စု မရွေးရသေးဘူး",
  noNoteBody: "ဘယ်ဘက်က မှတ်စုတစ်ခုကို နှိပ်ပါ၊ ဒါမှမဟုတ် “အသစ်ရေး” နဲ့ အသစ်တစ်ခု ရေးပါ။",
  fabAria: "မှတ်စု အသစ်ရေး",
  tbBold: "အထူ",
  tbItalic: "စာလုံးစောင်း",
  tbUnderline: "အောက်မျဉ်း",
  tbStrike: "မျဉ်းဖြတ်",
  tbHighlight: "Highlight",
  tbTextColor: "စာလုံးအရောင်",
  tbBulletList: "အစက်စာရင်း",
  tbNumberList: "နံပါတ်စာရင်း",
  tbAlignLeft: "ဘယ်ညှိ",
  tbAlignCenter: "အလယ်ညှိ",
  tbAlignRight: "ညာညှိ",
  tbAlignJustify: "နှစ်ဖက်ညှိ",
  tbClearFormat: "Format ဖြုတ်",
  tbNormal: "ပုံမှန်",
  tbHeading1: "ခေါင်းစဉ် ၁",
  tbHeading2: "ခေါင်းစဉ် ၂",
  tbHeading3: "ခေါင်းစဉ် ၃",
  tbSizeSmall: "အသေး",
  tbSizeNormal: "ပုံမှန်အရွယ်",
  tbSizeLarge: "အကြီး",
  tbSizeXLarge: "အကြီးဆုံး",
  tbNoHighlight: "Highlight မရှိ",
  justNow: "အခုပဲ",
  todayPrefix: "ဒီနေ့ ",
  yesterdayPrefix: "မနေ့က ",
  marqueeText: "မြန်မြန်မှတ်စု ✦ Checklist ✦ အကြံဥာဏ်တွေ ✦ Tag နဲ့ခွဲ ✦ မြန်မြန်ရှာ ✦ ",
  handNote: "ချရေးထား၊ မြန်မြန်ပြန်ရှာ",
  statsNotes: "မှတ်စု",
  statsPinned: "Pin ထားတာ",
  statsTodos: "မပြီးသေးတဲ့ To-do",
  colorWhite: "အဖြူ",
  colorYellow: "အဝါ",
  colorMint: "စိမ်း",
  colorLav: "ခရမ်း",
  colorPeach: "မက်မွန်",
  colorSky: "ကောင်းကင်",
  colorLime: "စိမ်းနု",
};

const STRINGS: Record<Locale, Strings> = { en, my };

type LanguageContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: Strings;
};

const LanguageContext = createContext<LanguageContextValue>({
  locale: "en",
  setLocale: () => {},
  t: en,
});

function readStoredLocale(): Locale {
  try {
    return window.localStorage.getItem(LOCALE_STORAGE_KEY) === "my"
      ? "my"
      : "en";
  } catch {
    return "en";
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  // Lazy init reads the <html lang> the layout's inline script set
  // before hydration, so a saved Myanmar choice applies immediately.
  const [locale, setLocaleState] = useState<Locale>(() => {
    if (typeof document === "undefined") return "en";
    return document.documentElement.getAttribute("lang") === "my"
      ? "my"
      : "en";
  });

  useEffect(() => {
    // Sync once on mount in case storage and <html lang> disagree.
    setLocaleState(readStoredLocale());
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Private mode etc. — language still switches for this session.
    }
    document.documentElement.setAttribute("lang", next);
  }, []);

  return (
    <LanguageContext.Provider
      value={{ locale, setLocale, t: STRINGS[locale] }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

// EN / မြန်မာ switch. Plain text labels only — NO icon inside the
// buttons, so the Myanmar label can never be overlapped. The
// .lang-switch CSS gives the မြန်မာ button a min-width so the full
// word fits at desktop and mobile widths.
export function LanguageSwitch() {
  const { locale, setLocale } = useLanguage();
  return (
    <div className="segmented lang-switch" role="group" aria-label="Language">
      <button
        type="button"
        className={locale === "en" ? "active" : ""}
        aria-pressed={locale === "en"}
        onClick={() => setLocale("en")}
      >
        EN
      </button>
      <button
        type="button"
        className={locale === "my" ? "active" : ""}
        aria-pressed={locale === "my"}
        onClick={() => setLocale("my")}
      >
        မြန်မာ
      </button>
    </div>
  );
}
