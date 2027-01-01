import Ably from "ably";

export const dynamic = "force-dynamic";

// Issues a short-lived Ably token. The Ably API key never reaches the browser.
export async function GET() {
  const apiKey = process.env.ABLY_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "Missing ABLY_API_KEY" }, { status: 500 });
  }
  const rest = new Ably.Rest(apiKey);
  const tokenRequest = await rest.auth.createTokenRequest({
    capability: { "game:*": ["publish", "subscribe", "presence"] },
    ttl: 3600000,
  });
  return Response.json(tokenRequest);
}

export async function POST() {
  return GET();
}
