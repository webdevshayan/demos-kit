import { createClient } from "@libsql/client";

// BUG-B4: this file reads TURSO_DATABASE_URL but the README and Vercel steps use TURSO_DB_URL (name mismatch)
// The fallback URL only keeps the build from crashing when no env var is set. Queries will fail until the right URL is provided.
export const db = createClient({
  url: process.env.TURSO_DATABASE_URL || "http://127.0.0.1:8080",
  authToken: process.env.TURSO_AUTH_TOKEN,
});
