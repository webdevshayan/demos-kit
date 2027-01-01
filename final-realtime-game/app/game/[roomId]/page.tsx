"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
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

type Role = "host" | "guest" | null;

// A free public STUN helper (a server that helps two phones find each other).
// It needs no account and no key. On the same Wi-Fi the game also works without it.
const ICE_SERVERS: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];

const encodeCode = (obj: unknown) => btoa(JSON.stringify(obj));

function decodeCode(text: string): any {
  const clean = text.replace(/\s+/g, "");
  return JSON.parse(atob(clean));
}

// Collect network paths (ICE candidates) up front, so the whole handshake
// fits in one copied code and no server is needed.
function gatherIce(pc: RTCPeerConnection): Promise<RTCIceCandidateInit[]> {
  return new Promise((resolve) => {
    const found: RTCIceCandidateInit[] = [];
    let finished = false;
    const done = () => {
      if (!finished) {
        finished = true;
        resolve(found);
      }
    };
    pc.addEventListener("icecandidate", (e) => {
      if (e.candidate) found.push(e.candidate.toJSON());
      else done();
    });
    setTimeout(done, 3500);
    if (pc.iceGatheringState === "complete") done();
  });
}

export default function GamePage() {
  const params = useParams();
  const roomId = typeof params.roomId === "string" ? params.roomId.toUpperCase() : "";

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const chRef = useRef<RTCDataChannel | null>(null);
  const setupDoneRef = useRef(false);
  const stateRef = useRef<{ board: Board; deal: Deal; turn: Player; winner: Player | null }>({
    board: initialBoard(),
    deal: dealCards(roomId || "DEMO"),
    turn: "red",
    winner: null,
  });

  const [role, setRole] = useState<Role>(null);
  const [connected, setConnected] = useState(false);
  const [connLost, setConnLost] = useState(false);
  const [invite, setInvite] = useState("");
  const [reply, setReply] = useState("");
  const [pasteReply, setPasteReply] = useState("");
  const [pasteInvite, setPasteInvite] = useState("");
  const [copied, setCopied] = useState<"" | "invite" | "reply">("");
  const [board, setBoard] = useState<Board>(initialBoard());
  const [deal, setDeal] = useState<Deal>(() => dealCards(roomId || "DEMO"));
  const [turn, setTurn] = useState<Player>("red");
  const [winner, setWinner] = useState<Player | null>(null);
  const [selectedCardName, setSelectedCardName] = useState<string | null>(null);
  const [selectedPiece, setSelectedPiece] = useState<[number, number] | null>(null);
  const [status, setStatus] = useState("Getting ready...");

  const seat: Player | null = role === "host" ? "red" : role === "guest" ? "blue" : null;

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

  const wireChannel = useCallback(
    (ch: RTCDataChannel) => {
      ch.onopen = () => {
        setConnected(true);
        setConnLost(false);
      };
      ch.onclose = () => {
        setConnected(false);
        setConnLost(true);
      };
      ch.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data as string);
          if (msg && msg.type === "move") handleMove(msg as Move);
        } catch {}
      };
    },
    [handleMove]
  );

  // Read the role from the page address.
  useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    const r = search.get("role");
    setRole(r === "host" ? "host" : r === "guest" ? "guest" : null);
    try {
      const stored = sessionStorage.getItem("onitama-invite");
      if (stored) setPasteInvite(stored);
    } catch {}
  }, []);

  // HOST: build the invite code.
  useEffect(() => {
    if (role !== "host" || setupDoneRef.current || !roomId) return;
    setupDoneRef.current = true;
    const setup = async () => {
      try {
        const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
        pcRef.current = pc;
        const ch = pc.createDataChannel("game");
        chRef.current = ch;
        wireChannel(ch);
        const icePromise = gatherIce(pc);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        const ice = await icePromise;
        setInvite(encodeCode({ v: 1, kind: "invite", code: roomId, sdp: offer.sdp, ice }));
        setStatus("Send the invite code to your friend.");
      } catch {
        setStatus("Something went wrong. Please refresh the page.");
      }
    };
    setup();
  }, [role, roomId, wireChannel]);

  // HOST: accept the friend's reply code.
  const acceptReply = async () => {
    const pc = pcRef.current;
    if (!pc || connected) return;
    try {
      const data = decodeCode(pasteReply);
      await pc.setRemoteDescription({ type: "answer", sdp: data.sdp });
      for (const c of data.ice || []) {
        try {
          await pc.addIceCandidate(c);
        } catch {}
      }
      setStatus("Connecting...");
    } catch {
      setStatus("That reply code does not look right. Paste it again.");
    }
  };

  // GUEST: open the friend's invite code and build a reply code.
  const openInvite = async (inviteText: string) => {
    if (!inviteText.trim()) return;
    try {
      const data = decodeCode(inviteText);
      if (!data.sdp) {
        setStatus("That invite code does not look right. Paste it again.");
        return;
      }
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pcRef.current = pc;
      pc.ondatachannel = (e) => {
        chRef.current = e.channel;
        wireChannel(e.channel);
      };
      const icePromise = gatherIce(pc);
      await pc.setRemoteDescription({ type: "offer", sdp: data.sdp });
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      const ice = await icePromise;
      setReply(encodeCode({ v: 1, kind: "reply", sdp: answer.sdp, ice }));
      setStatus("Send the reply code back to your friend. Then wait.");
      try {
        sessionStorage.removeItem("onitama-invite");
      } catch {}
    } catch {
      setStatus("That invite code does not look right. Paste it again.");
    }
  };

  // GUEST: run automatically when the invite came from the lobby.
  useEffect(() => {
    if (role !== "guest" || setupDoneRef.current || !pasteInvite) return;
    setupDoneRef.current = true;
    openInvite(pasteInvite);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, pasteInvite]);

  const sendMove = (move: Move) => {
    const ch = chRef.current;
    if (!ch || ch.readyState !== "open") return;
    ch.send(JSON.stringify({ type: "move", ...move }));
    handleMove(move);
  };

  const copyText = async (text: string, which: "invite" | "reply") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
      setTimeout(() => setCopied(""), 2000);
    } catch {}
  };

  useEffect(() => {
    if (connLost) {
      setStatus("The connection ended. Refresh both pages to play again.");
      return;
    }
    if (!connected) return;
    if (winner) {
      setStatus("");
      return;
    }
    if (turn === seat) {
      setStatus("Your turn. Pick a card, then a piece, then a square.");
    } else {
      setStatus("The other player is thinking...");
    }
  }, [winner, connected, connLost, turn, seat]);

  const myCards = seat === "blue" ? deal.blue : seat === "red" ? deal.red : [];
  const selectedCard = selectedCardName ? cardByName(selectedCardName) : null;
  const targets =
    selectedCard && selectedPiece && seat && connected && !winner && turn === seat
      ? legalMoves(board, selectedCard, seat)
          .filter(([fr, fc]) => fr === selectedPiece[0] && fc === selectedPiece[1])
          .map(([fr, fc, tr, tc]) => `${tr}-${tc}`)
      : [];

  const pickCard = (name: string) => {
    if (winner || !connected || !seat || turn !== seat) return;
    setSelectedCardName(name);
    setSelectedPiece(null);
  };

  const clickSquare = (r: number, c: number) => {
    if (winner || !connected || !seat || turn !== seat) return;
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
      sendMove(move);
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
    role === "host" ? "Red player" : role === "guest" ? "Blue player" : "Watcher";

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

      {!role && (
        <div className="rules">
          <p>Open this game from the lobby page.</p>
          <p>Create a game there, or join with a code.</p>
        </div>
      )}

      {!connected && role === "host" && (
        <div className="rules">
          <p>Step 1. Send this invite code to your friend.</p>
          <textarea className="code-area" readOnly rows={5} value={invite} onClick={(e) => (e.target as HTMLTextAreaElement).select()} />
          <div className="row">
            <button className="big" onClick={() => copyText(invite, "invite")}>
              {copied === "invite" ? "Copied!" : "Copy invite code"}
            </button>
          </div>
          <p>Step 2. Your friend sends you a reply code. Paste it here.</p>
          <textarea className="code-area" rows={5} value={pasteReply} onChange={(e) => setPasteReply(e.target.value)} placeholder="Paste the reply code here" />
          <div className="row">
            <button className="big secondary" onClick={acceptReply}>
              Start game
            </button>
          </div>
        </div>
      )}

      {!connected && role === "guest" && !reply && (
        <div className="rules">
          {pasteInvite ? null : (
            <>
              <p>Step 1. Paste the invite code from your friend.</p>
              <textarea className="code-area" rows={5} value={pasteInvite} onChange={(e) => setPasteInvite(e.target.value)} placeholder="Paste the invite code here" />
              <div className="row">
                <button className="big secondary" onClick={() => openInvite(pasteInvite)}>
                  Open game
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {!connected && role === "guest" && reply && (
        <div className="rules">
          <p>Send this reply code back to your friend.</p>
          <textarea className="code-area" readOnly rows={5} value={reply} onClick={(e) => (e.target as HTMLTextAreaElement).select()} />
          <div className="row">
            <button className="big" onClick={() => copyText(reply, "reply")}>
              {copied === "reply" ? "Copied!" : "Copy reply code"}
            </button>
          </div>
          <p>Then wait. The game starts when your friend pastes it.</p>
        </div>
      )}

      {connected && (
        <>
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
            </div>

            <div className="card-label">Other player's cards</div>
            <div className="cards">
              {(seat === "red" ? deal.blue : seat === "blue" ? deal.red : deal.blue).map((card) => (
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
        </>
      )}

      <Link className="back-link" href="/">
        Back to the lobby
      </Link>
    </main>
  );
}
