// Optional demo seed: inserts the 6 sample notes from the UI demo
// for one user. Run AFTER creating your account (sign-up) and AFTER
// applying drizzle/0001_init.sql:
//
//   DATABASE_URL='...' node scripts/seed-demo-notes.mjs you@example.com
//
// The notes are clearly demo content — delete them from the UI
// whenever you like. Never paste DATABASE_URL in chat; type it in
// the command on your own machine, or put it in .env.local and run
// with `node --env-file=.env.local scripts/seed-demo-notes.mjs ...`.
import { neon } from "@neondatabase/serverless";

const email = process.argv[2];
if (!email) {
  console.error("Usage: node scripts/seed-demo-notes.mjs <your-email>");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);

const users = await sql`SELECT id FROM "user" WHERE email = ${email} LIMIT 1`;
if (!users.length) {
  console.error(`No user with email ${email} — sign up first, then seed.`);
  process.exit(1);
}
const userId = users[0].id;

const existing = await sql`SELECT count(*) AS n FROM notes WHERE user_id = ${userId}`;
if (Number(existing[0].n) > 0) {
  console.error("This user already has notes — seed skipped (won't duplicate).");
  process.exit(0);
}

const demoNotes = [
  {
    title: "React Interview — ပြင်ဆင်ရန်",
    type: "checklist",
    body: "",
    color: "sky",
    pinned: true,
    tags: ["study", "react"],
    items: [
      { text: "useEffect cleanup ပြန်ကြည့်", done: true },
      { text: "Custom hook တစ်ခု ရေး", done: true },
      { text: "React 19 features ဖတ်", done: false },
      { text: "Mock interview တစ်ခု လုပ်", done: false },
      { text: "Portfolio link စစ်", done: false },
    ],
  },
  {
    title: ".NET Week 1 — Generics",
    type: "text",
    body: "Generics က type ကို နောက်မှ ဆုံးဖြတ်တာ။ List<T> လို — T က ဘာဖြစ်မလဲ ဆိုတာ သုံးတဲ့အချိန်မှ သိတယ်။\n\nဥပမာ: void Swap<T>(ref T a, ref T b) — int လည်း ရတယ်, string လည်း ရတယ်။",
    color: "lav",
    pinned: true,
    tags: ["study", "dotnet"],
    items: [],
  },
  {
    title: "Shoppie ideas",
    type: "text",
    body: "— Admin dashboard ကို mobile မှာ ပိုလှအောင် ပြင်\n— Order status ကို customer ကို Telegram နဲ့ အကြောင်းကြား\n— Kids Blue / Red variant ပုံတွေ ရိုက်ဖို့",
    color: "peach",
    pinned: false,
    tags: ["project", "shop", "idea"],
    items: [],
  },
  {
    title: "Portfolio Update Checklist",
    type: "checklist",
    body: "",
    color: "mint",
    pinned: false,
    tags: ["project", "portfolio"],
    items: [
      { text: "Services GIF တွေ mobile မှာ ပေါ်လား စစ်", done: true },
      { text: "CV PDF အသစ်တင်", done: false },
      { text: "Shoppie project card ထည့်", done: false },
      { text: "Contact email စစ်", done: false },
    ],
  },
  {
    title: "Daily note",
    type: "text",
    body: "ဒီနေ့ လုပ်စရာတွေ မှတ်ထားတာ။ မနက်ဖြန် Innovix မှာ demo ရှိတယ်။",
    color: "yellow",
    pinned: false,
    tags: ["personal"],
    items: [],
  },
  {
    title: "App Idea — ဈေးကွက်မှတ်စု",
    type: "text",
    body: "ဆိုင်သေးသေးလေးတွေအတွက် ရိုးရိုးစျေးနှုန်းစာရင်း app — ဈေးနှုန်း + လက်ကျန်ပဲ။",
    color: "",
    pinned: false,
    tags: ["idea", "personal"],
    items: [],
  },
];

for (const n of demoNotes) {
  const rows = await sql`
    INSERT INTO notes (user_id, title, type, body, color, pinned, tags)
    VALUES (${userId}, ${n.title}, ${n.type}, ${n.body}, ${n.color}, ${n.pinned}, ${n.tags})
    RETURNING id
  `;
  const noteId = rows[0].id;
  for (let i = 0; i < n.items.length; i++) {
    const item = n.items[i];
    await sql`
      INSERT INTO checklist_items (note_id, text, done, position)
      VALUES (${noteId}, ${item.text}, ${item.done}, ${i})
    `;
  }
}

console.log(`Seeded ${demoNotes.length} demo notes for ${email}.`);
