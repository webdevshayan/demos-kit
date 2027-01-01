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
  const [joinCode, setJoinCode] = useState("");

  const createGame = () => {
    router.push(`/game/${newRoomCode()}`);
  };

  const joinGame = () => {
    const code = joinCode.trim().toUpperCase();
    if (code.length < 3) return;
    router.push(`/game/${code}`);
  };

  return (
    <main>
      <h1>Onitama</h1>
      <p className="subtitle">A thinking game for two players</p>

      <div className="rules">
        <p>Two players. One board. Play together from two browsers.</p>
        <ul>
          <li>Pick a move card (a card shows where you may go).</li>
          <li>Move one piece, then swap the card.</li>
          <li>Catch the other master. Or reach the far temple.</li>
        </ul>
      </div>

      <div className="row">
        <button className="big" onClick={createGame}>
          Create game
        </button>
      </div>

      <div className="row">
        <input
          className="code-input"
          value={joinCode}
          maxLength={5}
          placeholder="CODE"
          onChange={(e) => setJoinCode(e.target.value)}
        />
        <button className="big secondary" onClick={joinGame}>
          Join game
        </button>
      </div>

      <p className="status">Create a game. Then share the code (the room letters). (Yeh code dost ko bhejo)</p>
    </main>
  );
}
