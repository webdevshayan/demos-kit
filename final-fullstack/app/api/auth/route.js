import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "../../../lib/turso";

export async function POST(request) {
  const data = await request.json();
  const email = data.email;
  const password = data.password;

  const result = await db.execute({
    sql: "SELECT id, email, password FROM users WHERE email = ?",
    args: [email],
  });

  const user = result.rows[0];

  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Wrong email or password" },
      { status: 401 }
    );
  }

  const passwordIsCorrect = await bcrypt.compare(password, user.password);

  if (!passwordIsCorrect) {
    return NextResponse.json(
      { ok: false, error: "Wrong email or password" },
      { status: 401 }
    );
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set("session", "teacher", {
    path: "/",
    httpOnly: true,
  });
  return response;
}
