import { NextResponse } from "next/server";
import { db } from "../../../lib/turso";

export async function GET() {
  const result = await db.execute(
    "SELECT * FROM announcements ORDER BY created_at DESC"
  );

  // BUG-B2: API returns 'heading' but the page reads 'title'
  const announcements = result.rows.map((row) => ({
    heading: row.title,
    body: row.body,
    created_at: row.created_at,
  }));

  return NextResponse.json({ announcements: announcements });
}

export async function POST(request) {
  const data = await request.json();
  const sql = "INSERT INTO announcements (title, body) VALUES (?, ?)";
  const args = [data.title, data.body];

  // BUG-B6: db.execute is not awaited before returning
  db.execute(sql, args);

  return NextResponse.json({ ok: true });
}
