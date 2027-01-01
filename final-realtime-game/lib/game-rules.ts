// Onitama game rules. Pure logic only: no React, no Ably, no network.

export type Player = "red" | "blue";

export interface Piece {
  player: Player;
  isMaster: boolean;
}

export type Cell = Piece | null;
export type Board = Cell[][]; // 5x5 grid, [row][col]. Row 0 is the top of the screen.

export interface MoveCard {
  name: string;
  // Relative pattern. [row, col] from the moving player's view.
  // Row positive = forward (toward the opponent). Col positive = the player's right.
  moves: [number, number][];
}

export interface Move {
  player: Player;
  cardName: string;
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
}

// The 10 canonical Onitama cards used by this demo.
export const CARD_POOL: MoveCard[] = [
  { name: "Tiger", moves: [[2, 0], [-1, 0]] },
  { name: "Dragon", moves: [[2, -1], [2, 1], [-1, 0]] },
  { name: "Crab", moves: [[0, -2], [0, 2], [-2, 0]] },
  { name: "Crane", moves: [[1, 0], [-1, -1], [-1, 1]] },
  { name: "Monkey", moves: [[-1, -1], [-1, 1], [1, -1], [1, 1]] },
  { name: "Mantis", moves: [[1, -1], [1, 1], [-1, 0]] },
  { name: "Horse", moves: [[1, 0], [0, -1], [-1, 0]] },
  { name: "Boar", moves: [[1, 0], [0, -1], [0, 1]] },
  { name: "Goose", moves: [[1, -1], [-1, -1], [0, 1]] },
  { name: "Frog", moves: [[1, -1], [-1, -1], [0, -2]] },
];

// Each player's temple is the square their master starts on.
// You win by moving YOUR master onto the OPPONENT's temple.
export const TEMPLE: Record<Player, [number, number]> = {
  red: [4, 2],
  blue: [0, 2],
};

export function initialBoard(): Board {
  const board: Board = [];
  for (let r = 0; r < 5; r++) {
    board.push([null, null, null, null, null]);
  }
  // Blue starts on row 0 (top), Red starts on row 4 (bottom).
  for (const [player, row] of [["blue", 0], ["red", 4]] as [Player, number][]) {
    for (const col of [0, 1, 3, 4]) {
      board[row][col] = { player, isMaster: false };
    }
    board[row][2] = { player, isMaster: true };
  }
  return board;
}

export function cardByName(name: string): MoveCard | undefined {
  return CARD_POOL.find((c) => c.name === name);
}

// Turn a card pattern into real board deltas for a player.
// Red faces up (forward = row - 1). Blue faces down (forward = row + 1).
// Each player reads the card from their own side, so the pattern rotates 180 degrees between them.
export function patternDeltas(card: MoveCard, player: Player): [number, number][] {
  return card.moves.map(([r, c]) => {
    if (player === "red") return [-r, c] as [number, number];
    return [r, -c] as [number, number];
  });
}

// Deterministic deal from the roomId, so both browsers see the same five cards.
export interface Deal {
  red: MoveCard[];
  blue: MoveCard[];
  side: MoveCard;
}

export function dealCards(roomId: string): Deal {
  // Simple deterministic string hash.
  let h = 2166136261;
  for (let i = 0; i < roomId.length; i++) {
    h ^= roomId.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  // mulberry32 seeded generator.
  let s = h >>> 0;
  const rand = () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pool = CARD_POOL.slice();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return {
    red: [pool[0], pool[1]],
    blue: [pool[2], pool[3]],
    side: pool[4],
  };
}

export function legalMoves(
  board: Board,
  card: MoveCard,
  player: Player
): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  const deltas = patternDeltas(card, player);
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const piece = board[r][c];
      if (!piece || piece.player !== player) continue;
      for (const [dr, dc] of deltas) {
        const tr = r + dr;
        const tc = c + dc;
        if (tr < 0 || tr > 4 || tc < 0 || tc > 4) continue;
        const target = board[tr][tc];
        if (target && target.player === player) continue;
        out.push([r, c, tr, tc]);
      }
    }
  }
  return out;
}

export function applyMove(board: Board, move: Move): Board {
  const next = board.map((row) => row.slice());
  const piece = next[move.fromRow][move.fromCol];
  next[move.fromRow][move.fromCol] = null;
  next[move.toRow][move.toCol] = piece;
  return next;
}

// "red" | "blue" winner, or null while nobody has won.
export function checkWinner(board: Board): Player | null {
  let redMaster: Cell = null;
  let blueMaster: Cell = null;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const p = board[r][c];
      if (p && p.isMaster) {
        if (p.player === "red") redMaster = p;
        else blueMaster = p;
      }
    }
  }
  if (!blueMaster) return "red"; // captured
  if (!redMaster) return "blue"; // captured
  const [rr, rc] = TEMPLE.blue; // red wins by reaching the blue temple
  const redAtGoal = board[rr][rc];
  if (redAtGoal && redAtGoal.isMaster && redAtGoal.player === "red") return "red";
  const [br, bc] = TEMPLE.red;
  const blueAtGoal = board[br][bc];
  if (blueAtGoal && blueAtGoal.isMaster && blueAtGoal.player === "blue") return "blue";
  return null;
}

// After a move, the used card swaps with the side card.
export function swapCard(
  deal: Deal,
  player: Player,
  usedCardName: string
): Deal {
  const used = cardByName(usedCardName);
  if (!used) return deal;
  const mine = player === "red" ? deal.red : deal.blue;
  const other = player === "red" ? deal.blue : deal.red;
  if (player === "red") {
    return { red: [...mine.filter((c) => c.name !== usedCardName), deal.side], blue: other, side: used };
  }
  return { red: other, blue: [...mine.filter((c) => c.name !== usedCardName), deal.side], side: used };
}
