"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function newRoomCode(): string {
  let code = "";
  for (let i = 0; i < 5; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export default function Lobby() {
  const router = useRouter();
  const [invite, setInvite] = useState("");
  const [error, setError] = useState("");

  const createGame = () => {
    router.push(`/game/${newRoomCode()}?role=host`);
  };

  const joinGame = () => {
    setError("");
    let text = invite.replace(/\s+/g, "");
    if (!text) return;
    let data: any;
    try {
      data = JSON.parse(atob(text));
    } catch {
      setError("That code does not look right. Paste it again.");
      return;
    }
    if (!data.code || !data.sdp) {
      setError("That code does not look right. Paste it again.");
      return;
    }
    try {
      sessionStorage.setItem("onitama-invite", text);
    } catch {}
    router.push(`/game/${String(data.code).toUpperCase()}?role=guest`);
  };

  return (
    <main>
      <h1>Onitama</h1>
      <p className="subtitle">A thinking game for two players</p>

      <div className="rules">
        <p>Two players. One board. The browsers connect directly.</p>
        <p>No account. No sign up. Nothing to install.</p>
        <ul>
          <li>Player 1 creates a game and sends an invite code.</li>
          <li>Player 2 pastes it and sends back a reply code.</li>
          <li>Player 1 pastes that. The game starts.</li>
        </ul>
      </div>

      <div className="row">
        <button className="big" onClick={createGame}>
          Create game
        </button>
      </div>

      <div className="rules join-box">
        <p>Join game: paste the invite code (the long text) here.</p>
        <textarea
          className="code-area"
          rows={4}
          value={invite}
          onChange={(e) => setInvite(e.target.value)}
          placeholder="Paste the invite code here"
        />
        {error && <p className="error-line">{error}</p>}
        <div className="row">
          <button className="big secondary" onClick={joinGame}>
            Join game
          </button>
        </div>
      </div>

      <p className="status">Send codes with any chat app. (Yeh code dost ko bhejo)</p>
    </main>
  );
}
