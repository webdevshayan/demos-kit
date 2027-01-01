"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

// Load the Ably browser library from its CDN at runtime.
// (The npm build breaks some bundlers, and this game needs the internet anyway.)
declare global {
  interface Window {
    Ably?: any;
  }
}

function loadAblyLibrary(): Promise<any> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.Ably) return Promise.resolve(window.Ably);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.ably.com/lib/ably.min-2.js";
    script.onload = () => resolve(window.Ably);
    script.onerror = () => reject(new Error("Could not load the Ably library"));
    document.head.appendChild(script);
  });
}
import {
  Board,
  Deal,
  Move,
  Player,
  TEMPLE,
  applyMove,
  cardByName,
  checkWinner,
  dealCards,
  initialBoard,
  legalMoves,
  swapCard,
} from "@/lib/game-rules";

type Seat = "red" | "blue" | "spectator" | null;

export default function GamePage() {
  const params = useParams();
  const roomId = typeof params.roomId === "string" ? params.roomId.toUpperCase() : "";

  const ablyRef = useRef<any>(null);
  const channelRef = useRef<any>(null);
  const myIdRef = useRef<string>("");
  const seatRef = useRef<Seat>(null);
  const stateRef = useRef<{ board: Board; deal: Deal; turn: Player; winner: Player | null }>({
    board: initialBoard(),
    deal: dealCards(roomId || "DEMO"),
    turn: "red",
    winner: null,
  });

  const [seat, setSeat] = useState<Seat>(null);
  const [board, setBoard] = useState<Board>(initialBoard());
  const [deal, setDeal] = useState<Deal>(() => dealCards(roomId || "DEMO"));
  const [turn, setTurn] = useState<Player>("red");
  const [winner, setWinner] = useState<Player | null>(null);
  const [otherPresent, setOtherPresent] = useState(false);
  const [selectedCardName, setSelectedCardName] = useState<string | null>(null);
  const [selectedPiece, setSelectedPiece] = useState<[number, number] | null>(null);
  const [status, setStatus] = useState("Connecting...");

  // One shared move handler. Both browsers run the same code, so both stay in sync.
  const handleMove = useCallback((move: Move) => {
    const s = stateRef.current;
    if (s.winner) return;
    if (move.player !== s.turn) return;
    const card = cardByName(move.cardName);
    if (!card) return;
    const piece = s.board[move.fromRow][move.fromCol];
    if (!piece || piece.player !== move.player) return;
    const nextBoard = applyMove(s.board, move);
    const nextDeal = swapCard(s.deal, move.player, move.cardName);
    const nextTurn: Player = move.player === "red" ? "blue" : "red";
    const nextWinner = checkWinner(nextBoard);
    stateRef.current = { board: nextBoard, deal: nextDeal, turn: nextTurn, winner: nextWinner };
    setBoard(nextBoard);
    setDeal(nextDeal);
    setTurn(nextTurn);
    setWinner(nextWinner);
    setSelectedCardName(null);
    setSelectedPiece(null);
  }, []);

  useEffect(() => {
    let cleanup = () => {};
    if (!roomId) return cleanup;

    const setup = async () => {
    stateRef.current = { board: initialBoard(), deal: dealCards(roomId), turn: "red", winner: null };
    setBoard(stateRef.current.board);
    setDeal(stateRef.current.deal);

    let myId = "";
    try {
      myId = localStorage.getItem("onitama-client-id") || "";
    } catch {}
    if (!myId) {
      myId = "p_" + Math.random().toString(36).slice(2, 10);
      try {
        localStorage.setItem("onitama-client-id", myId);
      } catch {}
    }
    myIdRef.current = myId;

    let AblyLib: any;
    try {
      AblyLib = await loadAblyLibrary();
    } catch {
      setStatus("Could not load the game library. Check your internet.");
      return;
    }
    const ably = new AblyLib.Realtime({ authUrl: "/api/token", clientId: myId });
    ablyRef.current = ably;
    const channel = ably.channels.get(`game:${roomId}`);
    channelRef.current = channel;

    const recomputeSeats = async () => {
      try {
        const members = await channel.presence.get();
        const sorted = members.slice().sort((a, b) => (a.connectionTime || 0) - (b.connectionTime || 0));
        const ids = sorted.map((m) => m.clientId as string);
        const idx = ids.indexOf(myId);
        if (idx === 0) {
          if (!seatRef.current) seatRef.current = "red";
        } else if (idx === 1) {
          if (!seatRef.current) seatRef.current = "blue";
        } else if (idx > 1) {
          seatRef.current = "spectator";
        }
        setSeat(seatRef.current);
        setOtherPresent(ids.length >= 2);
      } catch {
        setStatus("Connection problem. Refresh the page.");
      }
    };

    const onPresence = () => {
      recomputeSeats();
    };

    const onMoveMsg = (msg: any) => {
      const d = msg.data as Move;
      if (!d || typeof d.fromRow !== "number") return;
      handleMove(d);
    };

    channel.presence.subscribe(onPresence);
    channel.presence.enter();
    channel.subscribe("move", onMoveMsg);

    ably.connection.on("connected", () => {
      setStatus("Connected.");
      recomputeSeats();
    });
    ably.connection.on("failed", () => {
      setStatus("Could not connect. Is the ABLY_API_KEY set? Ask your teacher.");
    });

    cleanup = () => {
      try {
        channel.presence.unsubscribe(onPresence);
        channel.unsubscribe("move", onMoveMsg);
        channel.presence.leave();
        ably.close();
      } catch {}
    };
    };

    setup();
    return () => cleanup();
  }, [roomId, handleMove]);

  useEffect(() => {
    if (winner) {
      setStatus("");
      return;
    }
    if (seat === "spectator") {
      setStatus("Room is full. You are watching.");
    } else if (!otherPresent) {
      setStatus("Waiting for the other player...");
    } else if (turn === seat) {
      setStatus("Your turn. Pick a card, then a piece, then a square.");
    } else {
      setStatus("The other player is thinking...");
    }
  }, [winner, seat, otherPresent, turn]);

  const myCards = seat === "blue" ? deal.blue : seat === "red" ? deal.red : [];
  const selectedCard = selectedCardName ? cardByName(selectedCardName) : null;
  const targets =
    selectedCard && selectedPiece && seat && !winner && turn === seat
      ? legalMoves(board, selectedCard, seat)
          .filter(([fr, fc]) => fr === selectedPiece[0] && fc === selectedPiece[1])
          .map(([fr, fc, tr, tc]) => `${tr}-${tc}`)
      : [];

  const pickCard = (name: string) => {
    if (winner || seat === "spectator" || !seat || turn !== seat) return;
    setSelectedCardName(name);
    setSelectedPiece(null);
  };

  const clickSquare = (r: number, c: number) => {
    if (winner || seat === "spectator" || !seat || turn !== seat) return;
    if (!selectedCardName) {
      setStatus("Pick a card first.");
      return;
    }
    const piece = board[r][c];
    if (piece && piece.player === seat) {
      const hasMove = legalMoves(board, selectedCard!, seat).some(
        ([fr, fc]) => fr === r && fc === c
      );
      if (hasMove) {
        setSelectedPiece([r, c]);
        setStatus("Now tap a green square.");
        return;
      }
      setStatus("That piece cannot move with this card.");
      return;
    }
    if (selectedPiece && targets.includes(`${r}-${c}`)) {
      const move: Move = {
        player: seat,
        cardName: selectedCardName,
        fromRow: selectedPiece[0],
        fromCol: selectedPiece[1],
        toRow: r,
        toCol: c,
      };
      channelRef.current?.publish("move", move);
      handleMove(move);
    }
  };

  const miniPattern = (moves: [number, number][]) => {
    const cells: React.ReactNode[] = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const isOn = moves.some(([mr, mc]) => 2 - mr === r && 2 + mc === c);
        const isCenter = r === 2 && c === 2;
        cells.push(
          <span key={`${r}-${c}`} className={isOn ? "on" : isCenter ? "center" : ""}></span>
        );
      }
    }
    return cells;
  };

  const seatLabel =
    seat === "red" ? "Red player" : seat === "blue" ? "Blue player" : seat === "spectator" ? "Watcher" : "...";

  return (
    <main>
      <h1>Onitama</h1>
      <p className="room-line">
        Room: <b>{roomId}</b> — You are: <b>{seatLabel}</b>
      </p>
      <p className="status">{status}</p>

      {winner && (
        <div className={`winner ${winner}`}>
          {winner === "red" ? "Red player wins!" : "Blue player wins!"}
        </div>
      )}

      <div className="board">
        {board.map((row, r) =>
          row.map((cell, c) => {
            const isTemple =
              (r === TEMPLE.red[0] && c === TEMPLE.red[1]) ||
              (r === TEMPLE.blue[0] && c === TEMPLE.blue[1]);
            const isTarget = targets.includes(`${r}-${c}`);
            const isSelected =
              selectedPiece && selectedPiece[0] === r && selectedPiece[1] === c;
            return (
              <button
                key={`${r}-${c}`}
                className={`square${isTemple ? " temple" : ""}${isTarget ? " target" : ""}${
                  isSelected ? " selected" : ""
                }`}
                onClick={() => clickSquare(r, c)}
              >
                {cell && (
                  <div className={`piece ${cell.player} ${cell.isMaster ? "master" : ""}`}>
                    {cell.isMaster ? "♛" : "●"}
                  </div>
                )}
                {isTemple && <span className="temple-dot">temple</span>}
              </button>
            );
          })
        )}
      </div>

      <div className="card-area">
        <div className="card-label">Your cards</div>
        <div className="cards">
          {myCards.map((card) => (
            <div
              key={card.name}
              className={`mcard${selectedCardName === card.name ? " selected" : ""}`}
              onClick={() => pickCard(card.name)}
            >
              <div className="cname">{card.name}</div>
              <div className="pat">{miniPattern(card.moves)}</div>
            </div>
          ))}
          {seat === "spectator" && <div className="mcard facedown"><div className="cname">WATCHING</div></div>}
        </div>

        <div className="card-label">Other player's cards</div>
        <div className="cards">
          {(seat === "red" ? deal.blue : deal.red).map((card) => (
            <div key={card.name} className="mcard facedown">
              <div className="cname">ONITAMA</div>
            </div>
          ))}
        </div>

        <div className="card-label">Side card</div>
        <div className="cards">
          <div className="mcard">
            <div className="cname">{deal.side.name}</div>
            <div className="pat">{miniPattern(deal.side.moves)}</div>
          </div>
        </div>
      </div>

      <Link className="back-link" href="/">
        Back to the lobby
      </Link>
    </main>
  );
}
