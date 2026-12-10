// Neon HTTP driver (drizzle-orm/neon-http). The pg Pool TCP driver is
// blocked from this VM, and the HTTP driver is also what Vercel
// serverless wants — no persistent connections.
//
// The client is created at import time but never connects until a
// query runs, so a missing DATABASE_URL must NOT crash `next build`.
// We therefore fall back to a dummy URL at build time; any real
// request without DATABASE_URL fails loudly in getDb() instead.
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

import * as schema from "./schema";

const url =
  process.env.DATABASE_URL ??
  "postgresql://user:pass@localhost:5432/notebook";

const sql = neon(url);

export const db = drizzle(sql, { schema });

export function assertDbConfigured() {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL is not set. Set it in .env.local (local) or Vercel env vars (production).",
    );
  }
}
