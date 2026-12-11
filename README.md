# Notebook — notes.kaunghtetzanthar.com

စာ + Checklist မှတ်စု app။ Solo သုံးဖို့ V1 — login (email + password),
Tag နဲ့ ခွဲတာ (Folder မရှိ), Pin, အရောင်, Search။ ပုံထည့်တာ Phase 2 မှ။

- **Stack:** Next.js 15 + TypeScript + Tailwind 4, Drizzle ORM + Neon Postgres
  (HTTP driver), Better Auth, Gmail SMTP (forgot-password)
- **Live:** https://notes.kaunghtetzanthar.com (Vercel, $0)
- **UI:** `notebook-ui-demo` artifact ပုံစံအတိုင်း — 3-pane desktop
  (sidebar 232px / list / editor 380px), mobile မှာ stacked + FAB

## V1 scope

- [x] Email + password login / register (Better Auth)
- [x] Forgot password — Gmail SMTP link (1 နာရီ သက်တမ်း)
- [x] Text notes + Checklist notes (checkable items, progress bar)
- [x] Pin, 6-colour picker, created/updated time
- [x] Tags (တစ်မှတ်စုမှာ အများကြီး), search + tag filter
- [x] Grid / List view, responsive (≤1020px stacked, ≤640px FAB)
- [x] Language: English by default, EN / မြန်မာ switch on login/register
      pages and in the app header (choice saved in localStorage)
- [ ] Images — Phase 2 (Blob storage လိုမယ်)
- [ ] Sharing with ကလေးလေး — Phase 2

## Setup — Kaung ကိုယ်တိုင် လုပ်ရမယ့်အဆင့်များ

### 1. Neon project လုပ်ရန် (Kaung ကိုယ်တိုင်)

Neon console မှာ project အသစ် လုပ် — နာမည် `notebook` လို့ ပေးလို့
ရတယ်, region Singapore, Postgres 17+။ ပြီးရင်:

1. SQL Editor ဖွင့်
2. `drizzle/0001_init.sql` ထဲက SQL အကုန် copy ကူးပြီး Run နှိပ်
   (user/session/account/verification + notes + checklist_items
   tables ၆ ခု တည်ဆောက်မယ်)
3. Dashboard က **pooled connection string** ကို ကူးထား —
   `.env.local` ထဲက `DATABASE_URL` မှာ ထည့်ဖို့ (chat ထဲ လုံးဝ မကူးနဲ့)

### 2. GitHub repo လုပ်ရန် (Kaung ကိုယ်တိုင်)

GitHub မှာ repo အသစ် လုပ် — နာမည် `notebook-app` လို့ ပေးလို့ ရတယ်
(public / private ကြိုက်တာ)။ ပြီးရင် laptop မှာ:

```bash
git init
git add .
git commit -m "Notebook V1"
git branch -M main
git remote add origin https://github.com/Zenn257920/notebook-app.git
git push -u origin main
```

(VM ကနေ GitHub push က 403 နဲ့ ပိတ်ထားတာ ရှိတယ် — အဲဒါကြောင့်
Kaung ကိုယ်တိုင် laptop ကနေ push လုပ်ရတာ။ Push မရရင် error message
အတိုင်း ပြောပြ — push မလုပ်ရသေးဘူးလို့ အတည်ပြုပေးမယ်။)

### 3. Vercel project + env vars

1. Vercel → Add New → Project → `notebook-app` repo ကို Import
2. Framework: Next.js (auto-detect)
3. Environment Variables (Production) — တန်ဖိုးတွေကို Vercel ထဲမှာ
   တိုက်ရိုက် ရိုက်ထည့်ပါ, chat ထဲ မကူးပါနဲ့:
   - `DATABASE_URL` — Neon pooled connection string
   - `BETTER_AUTH_SECRET` — အက္ခရာ 32 လုံးအထက် random (fresh တစ်ခု)
   - `BETTER_AUTH_URL` — `https://notes.kaunghtetzanthar.com`
   - `GMAIL_USER` — Gmail address (ဥပမာ kkaunghtetzanthar@gmail.com)
   - `GMAIL_APP_PASSWORD` — 16 လုံး App Password
4. Deploy နှိပ်

### 4. Subdomain ချိတ်ရန်

1. Vercel → project → Settings → Domains →
   `notes.kaunghtetzanthar.com` ထည့်
2. Cloudflare → kaunghtetzanthar.com → DNS → CNAME ထည့်:
   Name `notes`, Target Vercel က ပြတဲ့ `*.vercel-dns-*.com`,
   Proxy status **DNS only** (grey cloud)
3. Vercel Domains မှာ Valid ဖြစ်သွားရင်
   https://notes.kaunghtetzanthar.com ကို ဖွင့်ကြည့်

### 5. Local dev (လက်တော့မှာ စမ်းချင်ရင်)

```bash
cp .env.example .env.local   # တန်ဖိုးတွေ ဖြည့်ပါ
npm install
npm run dev                  # http://localhost:3000
```

Local `BETTER_AUTH_SECRET` က production နဲ့ တူစရာ မလိုဘူး — fresh
random တစ်ခု သုံးလို့ ရတယ်။ `vercel env pull` က Sensitive vars တွေကို
`...` လို့ ရေးပေးတတ်လို့ အဲဒီနည်းနဲ့ `.env.local` ပြန်ယူလို့မရဘူး —
အပေါ်က ၅ ခုကို မူရင်းနေရာတွေကနေ ပြန်ဖြည့်ပါ။

### 6. Demo notes (ရွေးချယ်စရာ)

အကောင့် sign-up လုပ်ပြီးရင် UI demo ထဲက နမူနာ မှတ်စု ၆ ခု ထည့်ချင်ရင်:

```bash
node --env-file=.env.local scripts/seed-demo-notes.mjs <your-email>
```

## API routes

- `GET /api/notes` — ကိုယ့်မှတ်စုတွေ (pinned အရင်, ပြင်ထားတာ နောက်ဆုံး)
- `POST /api/notes` — မှတ်စုအသစ်
- `PATCH /api/notes/:id` — title / body / type / color / pinned / tags
- `DELETE /api/notes/:id`
- `POST /api/notes/:id/items` — checklist item အသစ်
- `PATCH / DELETE /api/notes/:id/items/:itemId`

မှတ်စု API တိုင်းက session ကို စစ်တယ် — ကိုယ့်မှတ်စုပဲ မြင်ရမယ်။
