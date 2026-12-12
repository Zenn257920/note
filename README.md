# Notebook

A clean, fast notes app for everyday writing — text notes and checklists,
organised with tags instead of folders, with search, pinning, colours, and
dark mode. Notes are private to your account and available anywhere.

**Live:** [notes.kaunghtetzanthar.com](https://notes.kaunghtetzanthar.com)

## Features

- **Text notes** for longer writing and **checklist notes** for to-do
  lists, with tick-off items and progress (for example, 2/5 done)
- **Draft-first editing** — pressing *New note* opens a blank editor and
  creates nothing; the note is saved only when you press **Done**, which
  then opens a fresh blank draft for the next note. Closing a draft
  discards it with nothing to clean up.
- **Autosave** while editing existing notes
- **Tags** (multiple per note) with tap-to-filter, plus All / Pinned /
  Checklist filters
- **Search** that ignores spacing and digits, with related-note fallback
- **Pin** important notes and colour-code cards from six colours
- **Dark mode** with a theme toggle, remembered per browser
- **English / မြန်မာ** interface switch
- **Email + password accounts** with forgot-password reset by email

## Tech Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15 + TypeScript |
| Styling | Tailwind CSS |
| Database | Neon Postgres + Drizzle ORM |
| Authentication | Better Auth (email + password) |
| Email | Gmail SMTP (password reset) |
| Hosting | Vercel (Singapore region, next to the database) |

## Getting Started

```bash
npm install
cp .env.example .env.local   # fill in the values below
npm run dev                  # http://localhost:3000
```

### Environment variables

| Name | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon Postgres connection string |
| `BETTER_AUTH_SECRET` | Session signing secret |
| `BETTER_AUTH_URL` | Canonical app URL |
| `GMAIL_USER` / `GMAIL_APP_PASSWORD` | Password-reset email (Gmail SMTP) |

Never commit real values — `.env.local` is gitignored.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Production build |
| `npm run lint` | Lint the codebase |

## Design Notes

- **No empty notes, ever:** the draft model means the database only ever
  holds notes the user actually finished.
- **Tags, not folders:** one note can belong to many topics, and filtering
  is a single tap on a tag.
- **Latency matters:** the app functions run in Singapore, in the same
  region as the database, so saving and searching feel instant.
