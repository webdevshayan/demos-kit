"use strict";

// This script makes the database tables and the teacher user.
// Run it with: npm run seed

import { createClient } from "@libsql/client";
import bcrypt from "bcryptjs";
import fs from "node:fs";

// npm run seed does not read .env.local by itself.
// This small helper loads the file, so the script can find your settings.
function loadEnvFile() {
  try {
    const text = fs.readFileSync(".env.local", "utf8");
    for (const line of text.split("\n")) {
      const cleanLine = line.trim();
      if (cleanLine === "" || cleanLine.startsWith("#")) {
        continue;
      }
      const equalSign = cleanLine.indexOf("=");
      if (equalSign === -1) {
        continue;
      }
      const key = cleanLine.slice(0, equalSign).trim();
      let value = cleanLine.slice(equalSign + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  } catch {
    // There is no .env.local file. Nothing to load.
  }
}

loadEnvFile();

const url = process.env.TURSO_DATABASE_URL || process.env.TURSO_DB_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;

if (!url) {
  console.log("No database URL found. Check your .env.local file.");
  process.exit(1);
}

const db = createClient({ url: url, authToken: authToken });

async function main() {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE,
      password TEXT
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT,
      body TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  const email = "teacher@roshni.school";
  const existingUser = await db.execute({
    sql: "SELECT id FROM users WHERE email = ?",
    args: [email],
  });

  if (existingUser.rows.length === 0) {
    const passwordHash = bcrypt.hashSync("Roshni@2026", 10);
    await db.execute({
      sql: "INSERT INTO users (email, password) VALUES (?, ?)",
      args: [email, passwordHash],
    });
  }

  console.log("Database ready.");
  console.log("Teacher user: teacher@roshni.school / Roshni@2026");
}

main().catch((error) => {
  console.log("The seed failed. Error:", error.message);
  process.exit(1);
});
