/**
 * App-only chess engine for the Animal Bots (the website keeps src/lib/chessEngineAi.ts unchanged).
 *
 * chess.js is far too slow to search with (~1.6k positions/sec), so this file has its own small, fast
 * 0x88 board with alpha-beta search, quiescence, a transposition table, killer/history move ordering,
 * null-move pruning and late-move reductions. Strength per bot comes from search depth/time plus a
 * controlled amount of "human" noise for the lower levels (see BOT_STRENGTH).
 *
 * Pure TypeScript, no DOM: it runs inside a Web Worker (botWorker.ts) so the board never freezes.
 */

// ---------------------------------------------------------------- pieces & board
const EMPTY = 0, P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
const WHITE = 0, BLACK = 8;
const typeOf = (p: number) => p & 7;
const colorOf = (p: number) => p & 8;

const F_CAPTURE = 1, F_EP = 2, F_CASTLE = 4, F_DOUBLE = 8;
const mkMove = (from: number, to: number, promo = 0, flags = 0) => from | (to << 7) | (promo << 14) | (flags << 17);
const mFrom = (m: number) => m & 127;
const mTo = (m: number) => (m >> 7) & 127;
const mPromo = (m: number) => (m >> 14) & 7;
const mFlags = (m: number) => (m >> 17) & 15;

const KNIGHT_D = [33, 31, 18, 14, -33, -31, -18, -14];
const KING_D = [1, -1, 16, -16, 17, 15, -17, -15];
const BISHOP_D = [17, 15, -17, -15];
const ROOK_D = [1, -1, 16, -16];

const sqName = (s: number) => 'abcdefgh'[s & 7] + ((s >> 4) + 1);
const sqFrom = (n: string) => (n.charCodeAt(0) - 97) + (parseInt(n[1], 10) - 1) * 16;

// Castling rights mask: when a piece moves from/to these squares, rights are cleared.
const CASTLE_MASK = new Uint8Array(128).fill(15);
CASTLE_MASK[0x04] = 15 & ~3; // e1: white loses both
CASTLE_MASK[0x00] = 15 & ~2; // a1: white queen-side
CASTLE_MASK[0x07] = 15 & ~1; // h1: white king-side
CASTLE_MASK[0x74] = 15 & ~12; // e8
CASTLE_MASK[0x70] = 15 & ~8; // a8
CASTLE_MASK[0x77] = 15 & ~4; // h8

// ---------------------------------------------------------------- zobrist (two 32-bit halves)
let seed = 0x9e3779b9;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
const Z_PIECE_LO = new Int32Array(16 * 128), Z_PIECE_HI = new Int32Array(16 * 128);
for (let i = 0; i < 16 * 128; i++) { Z_PIECE_LO[i] = rnd(); Z_PIECE_HI[i] = rnd(); }
const Z_CASTLE_LO = new Int32Array(16), Z_CASTLE_HI = new Int32Array(16);
for (let i = 0; i < 16; i++) { Z_CASTLE_LO[i] = rnd(); Z_CASTLE_HI[i] = rnd(); }
const Z_EP_LO = new Int32Array(8), Z_EP_HI = new Int32Array(8);
for (let i = 0; i < 8; i++) { Z_EP_LO[i] = rnd(); Z_EP_HI[i] = rnd(); }
const Z_SIDE_LO = rnd(), Z_SIDE_HI = rnd();

// ---------------------------------------------------------------- evaluation tables (PeSTO-style, white view, a1..h8)
const MG_VAL = [0, 82, 337, 365, 477, 1025, 0];
const EG_VAL = [0, 94, 281, 297, 512, 936, 0];
const PHASE_INC = [0, 0, 1, 1, 2, 4, 0];

// Tables written rank 8 first (as you'd read a board) - flipped into a1-first order below.
const T = {
  mgP: [0,0,0,0,0,0,0,0, 98,134,61,95,68,126,34,-11, -6,7,26,31,65,56,25,-20, -14,13,6,21,23,12,17,-23, -27,-2,-5,12,17,6,10,-25, -26,-4,-4,-10,3,3,33,-12, -35,-1,-20,-23,-15,24,38,-22, 0,0,0,0,0,0,0,0],
  egP: [0,0,0,0,0,0,0,0, 178,173,158,134,147,132,165,187, 94,100,85,67,56,53,82,84, 32,24,13,5,-2,4,17,17, 13,9,-3,-7,-7,-8,3,-1, 4,7,-6,1,0,-5,-1,-8, 13,8,8,10,13,0,2,-7, 0,0,0,0,0,0,0,0],
  mgN: [-167,-89,-34,-49,61,-97,-15,-107, -73,-41,72,36,23,62,7,-17, -47,60,37,65,84,129,73,44, -9,17,19,53,37,69,18,22, -13,4,16,13,28,19,21,-8, -23,-9,12,10,19,17,25,-16, -29,-53,-12,-3,-1,18,-14,-19, -105,-21,-58,-33,-17,-28,-19,-23],
  egN: [-58,-38,-13,-28,-31,-27,-63,-99, -25,-8,-25,-2,-9,-25,-24,-52, -24,-20,10,9,-1,-9,-19,-41, -17,3,22,22,22,11,8,-18, -18,-6,16,25,16,17,4,-18, -23,-3,-1,15,10,-3,-20,-22, -42,-20,-10,-5,-2,-20,-23,-44, -29,-51,-23,-15,-22,-18,-50,-64],
  mgB: [-29,4,-82,-37,-25,-42,7,-8, -26,16,-18,-13,30,59,18,-47, -16,37,43,40,35,50,37,-2, -4,5,19,50,37,37,7,-2, -6,13,13,26,34,12,10,4, 0,15,15,15,14,27,18,10, 4,15,16,0,7,21,33,1, -33,-3,-14,-21,-13,-12,-39,-21],
  egB: [-14,-21,-11,-8,-7,-9,-17,-24, -8,-4,7,-12,-3,-13,-4,-14, 2,-8,0,-1,-2,6,0,4, -3,9,12,9,14,10,3,2, -6,3,13,19,7,10,-3,-9, -12,-3,8,10,13,3,-7,-15, -14,-18,-7,-1,4,-9,-15,-27, -23,-9,-23,-5,-9,-16,-5,-17],
  mgR: [32,42,32,51,63,9,31,43, 27,32,58,62,80,67,26,44, -5,19,26,36,17,45,61,16, -24,-11,7,26,24,35,-8,-20, -36,-26,-12,-1,9,-7,6,-23, -45,-25,-16,-17,3,0,-5,-33, -44,-16,-20,-9,-1,11,-6,-71, -19,-13,1,17,16,7,-37,-26],
  egR: [13,10,18,15,12,12,8,5, 11,13,13,11,-3,3,8,3, 7,7,7,5,4,-3,-5,-3, 4,3,13,1,2,1,-1,2, 3,5,8,4,-5,-6,-8,-11, -4,0,-5,-1,-7,-12,-8,-16, -6,-6,0,2,-9,-9,-11,-3, -9,2,3,-1,-5,-13,4,-20],
  mgQ: [-28,0,29,12,59,44,43,45, -24,-39,-5,1,-16,57,28,54, -13,-17,7,8,29,56,47,57, -27,-27,-16,-16,-1,17,-2,1, -9,-26,-9,-10,-2,-4,3,-3, -14,2,-11,-2,-5,2,14,5, -35,-8,11,2,8,15,-3,1, -1,-18,-9,10,-15,-25,-31,-50],
  egQ: [-9,22,22,27,27,19,10,20, -17,20,32,41,58,25,30,0, -20,6,9,49,47,35,19,9, 3,22,24,45,57,40,57,36, -18,28,19,47,31,34,39,23, -16,-27,15,6,9,17,10,5, -22,-23,-30,-16,-16,-23,-36,-32, -33,-28,-22,-43,-5,-32,-20,-41],
  mgK: [-65,23,16,-15,-56,-34,2,13, 29,-1,-20,-7,-8,-4,-38,-29, -9,24,2,-16,-20,6,22,-22, -17,-20,-12,-27,-30,-25,-14,-36, -49,-1,-27,-39,-46,-44,-33,-51, -14,-14,-22,-46,-44,-30,-15,-27, 1,7,-8,-64,-43,-16,9,8, -15,36,12,-54,8,-28,24,14],
  egK: [-74,-35,-18,-18,-11,15,4,-17, -12,17,14,17,17,38,23,11, 10,17,23,15,20,45,44,13, -8,22,24,27,26,33,26,3, -18,-4,21,24,27,23,9,-11, -19,-3,11,21,23,16,7,-9, -27,-11,4,13,14,4,-5,-17, -53,-34,-21,-11,-28,-14,-24,-43],
};
// PST[color][piece][sq0x88] for mg / eg, including piece value.
const MG = [new Int16Array(7 * 128), new Int16Array(7 * 128)];
const EG = [new Int16Array(7 * 128), new Int16Array(7 * 128)];
(() => {
  const mgT = [null, T.mgP, T.mgN, T.mgB, T.mgR, T.mgQ, T.mgK];
  const egT = [null, T.egP, T.egN, T.egB, T.egR, T.egQ, T.egK];
  for (let pt = 1; pt <= 6; pt++) {
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const idxWhite = (7 - r) * 8 + f; // table row 0 = rank 8
      const idxBlack = r * 8 + f; // mirrored for black
      const sq = r * 16 + f;
      MG[0][pt * 128 + sq] = MG_VAL[pt] + mgT[pt]![idxWhite];
      EG[0][pt * 128 + sq] = EG_VAL[pt] + egT[pt]![idxWhite];
      MG[1][pt * 128 + sq] = MG_VAL[pt] + mgT[pt]![idxBlack];
      EG[1][pt * 128 + sq] = EG_VAL[pt] + egT[pt]![idxBlack];
    }
  }
})();

// Scratch arrays for evaluate() (reused so the search does not allocate at every position).
const EV = {
  pawnFiles0: new Int8Array(8), pawnFiles1: new Int8Array(8),
  minRank0: new Int8Array(8), maxRank0: new Int8Array(8), minRank1: new Int8Array(8), maxRank1: new Int8Array(8),
};

// ---------------------------------------------------------------- position
export class Position {
  board = new Uint8Array(128);
  side = WHITE;
  castle = 0;
  ep = -1;
  halfmove = 0;
  kings = [0, 0];
  hashLo = 0;
  hashHi = 0;
  // undo stack
  private stack: number[] = [];
  /** Hashes of every position in the game so far (for repetition detection). */
  history: number[] = [];

  constructor(fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1') { this.load(fen); }

  load(fen: string) {
    this.board.fill(0);
    const [placement, side, castle, ep, half] = fen.trim().split(/\s+/);
    let r = 7, f = 0;
    for (const ch of placement) {
      if (ch === '/') { r--; f = 0; continue; }
      if (/\d/.test(ch)) { f += +ch; continue; }
      const lower = ch.toLowerCase();
      const pt = ' pnbrqk'.indexOf(lower);
      const col = ch === lower ? BLACK : WHITE;
      const sq = r * 16 + f;
      this.board[sq] = pt | col;
      if (pt === K) this.kings[col >> 3] = sq;
      f++;
    }
    this.side = side === 'b' ? BLACK : WHITE;
    this.castle = (castle?.includes('K') ? 1 : 0) | (castle?.includes('Q') ? 2 : 0) | (castle?.includes('k') ? 4 : 0) | (castle?.includes('q') ? 8 : 0);
    this.ep = ep && ep !== '-' ? sqFrom(ep) : -1;
    this.halfmove = half ? parseInt(half, 10) || 0 : 0;
    this.computeHash();
    this.stack = [];
    this.history = [this.hashLo];
  }

  private computeHash() {
    let lo = 0, hi = 0;
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = this.board[sq];
      if (p) { lo ^= Z_PIECE_LO[p * 128 + sq]; hi ^= Z_PIECE_HI[p * 128 + sq]; }
    }
    lo ^= Z_CASTLE_LO[this.castle]; hi ^= Z_CASTLE_HI[this.castle];
    if (this.ep >= 0) { lo ^= Z_EP_LO[this.ep & 7]; hi ^= Z_EP_HI[this.ep & 7]; }
    if (this.side === BLACK) { lo ^= Z_SIDE_LO; hi ^= Z_SIDE_HI; }
    this.hashLo = lo; this.hashHi = hi;
  }

  attacked(sq: number, by: number): boolean {
    const b = this.board;
    // pawns
    if (by === WHITE) {
      let s = sq - 15; if (!(s & 0x88) && b[s] === (P | WHITE)) return true;
      s = sq - 17; if (!(s & 0x88) && b[s] === (P | WHITE)) return true;
    } else {
      let s = sq + 15; if (!(s & 0x88) && b[s] === (P | BLACK)) return true;
      s = sq + 17; if (!(s & 0x88) && b[s] === (P | BLACK)) return true;
    }
    for (let i = 0; i < 8; i++) {
      let s = sq + KNIGHT_D[i]; if (!(s & 0x88) && b[s] === (N | by)) return true;
      s = sq + KING_D[i]; if (!(s & 0x88) && b[s] === (K | by)) return true;
    }
    for (let i = 0; i < 4; i++) {
      const d = BISHOP_D[i];
      for (let s = sq + d; !(s & 0x88); s += d) {
        const p = b[s];
        if (p) { if (colorOf(p) === by && (typeOf(p) === B || typeOf(p) === Q)) return true; break; }
      }
      const d2 = ROOK_D[i];
      for (let s = sq + d2; !(s & 0x88); s += d2) {
        const p = b[s];
        if (p) { if (colorOf(p) === by && (typeOf(p) === R || typeOf(p) === Q)) return true; break; }
      }
    }
    return false;
  }

  inCheck(): boolean { return this.attacked(this.kings[this.side >> 3], this.side ^ 8); }

  /** Pseudo-legal moves (captures only when capturesOnly). */
  gen(out: number[], capturesOnly = false): number {
    out.length = 0;
    const b = this.board, us = this.side, them = us ^ 8;
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = b[sq];
      if (!p || colorOf(p) !== us) continue;
      const pt = typeOf(p);
      if (pt === P) {
        const fwd = us === WHITE ? 16 : -16;
        const startRank = us === WHITE ? 1 : 6;
        const promoRank = us === WHITE ? 6 : 1;
        const rank = sq >> 4;
        const to = sq + fwd;
        if (!capturesOnly || rank === promoRank) {
          if (!(to & 0x88) && !b[to]) {
            if (rank === promoRank) { for (const pr of [Q, R, B, N]) out.push(mkMove(sq, to, pr)); }
            else if (!capturesOnly) {
              out.push(mkMove(sq, to));
              const to2 = to + fwd;
              if (rank === startRank && !b[to2]) out.push(mkMove(sq, to2, 0, F_DOUBLE));
            }
          }
        }
        for (const d of [fwd - 1, fwd + 1]) {
          const t = sq + d;
          if (t & 0x88) continue;
          if (b[t] && colorOf(b[t]) === them) {
            if (rank === promoRank) { for (const pr of [Q, R, B, N]) out.push(mkMove(sq, t, pr, F_CAPTURE)); }
            else out.push(mkMove(sq, t, 0, F_CAPTURE));
          } else if (t === this.ep) out.push(mkMove(sq, t, 0, F_CAPTURE | F_EP));
        }
      } else if (pt === N || pt === K) {
        const ds = pt === N ? KNIGHT_D : KING_D;
        for (let i = 0; i < 8; i++) {
          const t = sq + ds[i];
          if (t & 0x88) continue;
          const q = b[t];
          if (!q) { if (!capturesOnly) out.push(mkMove(sq, t)); }
          else if (colorOf(q) === them) out.push(mkMove(sq, t, 0, F_CAPTURE));
        }
        if (pt === K && !capturesOnly) this.genCastles(out, sq);
      } else {
        const ds = pt === B ? BISHOP_D : pt === R ? ROOK_D : KING_D;
        for (let i = 0; i < ds.length; i++) {
          const d = ds[i];
          for (let t = sq + d; !(t & 0x88); t += d) {
            const q = b[t];
            if (!q) { if (!capturesOnly) out.push(mkMove(sq, t)); continue; }
            if (colorOf(q) === them) out.push(mkMove(sq, t, 0, F_CAPTURE));
            break;
          }
        }
      }
    }
    return out.length;
  }

  private genCastles(out: number[], ksq: number) {
    const b = this.board, us = this.side, them = us ^ 8;
    if (us === WHITE && ksq === 0x04) {
      if (this.castle & 1 && !b[0x05] && !b[0x06] && b[0x07] === (R | WHITE) && !this.attacked(0x04, them) && !this.attacked(0x05, them) && !this.attacked(0x06, them)) out.push(mkMove(0x04, 0x06, 0, F_CASTLE));
      if (this.castle & 2 && !b[0x03] && !b[0x02] && !b[0x01] && b[0x00] === (R | WHITE) && !this.attacked(0x04, them) && !this.attacked(0x03, them) && !this.attacked(0x02, them)) out.push(mkMove(0x04, 0x02, 0, F_CASTLE));
    } else if (us === BLACK && ksq === 0x74) {
      if (this.castle & 4 && !b[0x75] && !b[0x76] && b[0x77] === (R | BLACK) && !this.attacked(0x74, them) && !this.attacked(0x75, them) && !this.attacked(0x76, them)) out.push(mkMove(0x74, 0x76, 0, F_CASTLE));
      if (this.castle & 8 && !b[0x73] && !b[0x72] && !b[0x71] && b[0x70] === (R | BLACK) && !this.attacked(0x74, them) && !this.attacked(0x73, them) && !this.attacked(0x72, them)) out.push(mkMove(0x74, 0x72, 0, F_CASTLE));
    }
  }

  private xorPiece(p: number, sq: number) { this.hashLo ^= Z_PIECE_LO[p * 128 + sq]; this.hashHi ^= Z_PIECE_HI[p * 128 + sq]; }

  /** Makes a pseudo-legal move. Returns false (and undoes it) if it leaves our king in check. */
  make(m: number): boolean {
    const b = this.board, from = mFrom(m), to = mTo(m), flags = mFlags(m), promo = mPromo(m);
    const p = b[from], us = this.side, them = us ^ 8;
    let captured = b[to];
    let capSq = to;
    if (flags & F_EP) { capSq = us === WHITE ? to - 16 : to + 16; captured = b[capSq]; }
    // save: captured | castle<<4 | (ep+1)<<8 | halfmove<<16 ; plus hashes
    this.stack.push(captured | (this.castle << 4) | ((this.ep + 1) << 8) | (this.halfmove << 16), this.hashLo, this.hashHi);

    if (this.ep >= 0) { this.hashLo ^= Z_EP_LO[this.ep & 7]; this.hashHi ^= Z_EP_HI[this.ep & 7]; }
    this.hashLo ^= Z_CASTLE_LO[this.castle]; this.hashHi ^= Z_CASTLE_HI[this.castle];

    if (captured) { b[capSq] = 0; this.xorPiece(captured, capSq); }
    b[from] = 0; this.xorPiece(p, from);
    const placed = promo ? (promo | us) : p;
    b[to] = placed; this.xorPiece(placed, to);

    if (typeOf(p) === K) {
      this.kings[us >> 3] = to;
      if (flags & F_CASTLE) {
        let rf = 0, rt = 0;
        if (to === 0x06) { rf = 0x07; rt = 0x05; } else if (to === 0x02) { rf = 0x00; rt = 0x03; }
        else if (to === 0x76) { rf = 0x77; rt = 0x75; } else { rf = 0x70; rt = 0x73; }
        const rook = b[rf]; b[rf] = 0; b[rt] = rook; this.xorPiece(rook, rf); this.xorPiece(rook, rt);
      }
    }
    this.castle &= CASTLE_MASK[from] & CASTLE_MASK[to];
    this.ep = flags & F_DOUBLE ? (us === WHITE ? from + 16 : from - 16) : -1;
    this.halfmove = typeOf(p) === P || captured ? 0 : this.halfmove + 1;

    this.hashLo ^= Z_CASTLE_LO[this.castle]; this.hashHi ^= Z_CASTLE_HI[this.castle];
    if (this.ep >= 0) { this.hashLo ^= Z_EP_LO[this.ep & 7]; this.hashHi ^= Z_EP_HI[this.ep & 7]; }
    this.side = them; this.hashLo ^= Z_SIDE_LO; this.hashHi ^= Z_SIDE_HI;
    this.history.push(this.hashLo);

    if (this.attacked(this.kings[us >> 3], them)) { this.unmake(m); return false; }
    return true;
  }

  unmake(m: number) {
    const b = this.board, from = mFrom(m), to = mTo(m), flags = mFlags(m), promo = mPromo(m);
    this.history.pop();
    this.hashHi = this.stack.pop()!; this.hashLo = this.stack.pop()!;
    const info = this.stack.pop()!;
    const captured = info & 15;
    this.castle = (info >> 4) & 15;
    this.ep = ((info >> 8) & 255) - 1;
    this.halfmove = info >>> 16;
    this.side ^= 8;
    const us = this.side;
    const moved = promo ? (P | us) : b[to];
    b[from] = moved;
    b[to] = 0;
    if (flags & F_EP) b[us === WHITE ? to - 16 : to + 16] = captured;
    else if (captured) b[to] = captured;
    if (typeOf(moved) === K) {
      this.kings[us >> 3] = from;
      if (flags & F_CASTLE) {
        let rf = 0, rt = 0;
        if (to === 0x06) { rf = 0x07; rt = 0x05; } else if (to === 0x02) { rf = 0x00; rt = 0x03; }
        else if (to === 0x76) { rf = 0x77; rt = 0x75; } else { rf = 0x70; rt = 0x73; }
        b[rf] = b[rt]; b[rt] = 0;
      }
    }
  }

  makeNull() {
    this.stack.push((this.ep + 1) << 8 | (this.halfmove << 16), this.hashLo, this.hashHi);
    if (this.ep >= 0) { this.hashLo ^= Z_EP_LO[this.ep & 7]; this.hashHi ^= Z_EP_HI[this.ep & 7]; }
    this.ep = -1; this.side ^= 8; this.hashLo ^= Z_SIDE_LO; this.hashHi ^= Z_SIDE_HI;
    this.history.push(this.hashLo);
  }

  unmakeNull() {
    this.history.pop();
    this.hashHi = this.stack.pop()!; this.hashLo = this.stack.pop()!;
    const info = this.stack.pop()!;
    this.ep = ((info >> 8) & 255) - 1; this.halfmove = info >>> 16; this.side ^= 8;
  }

  isRepetition(): boolean {
    const h = this.history, n = h.length - 1, key = h[n];
    const stop = Math.max(0, n - this.halfmove);
    for (let i = n - 2; i >= stop; i -= 2) if (h[i] === key) return true;
    return false;
  }

  /** Legal moves (for the root and for tests). */
  legal(): number[] {
    const out: number[] = [];
    this.gen(out);
    return out.filter((m) => { if (!this.make(m)) return false; this.unmake(m); return true; });
  }

  /** Applies a move given as from/to/promotion letters (as from chess.js). */
  playUci(from: string, to: string, promotion?: string): boolean {
    const f = sqFrom(from), t = sqFrom(to), pr = promotion ? ' pnbrqk'.indexOf(promotion.toLowerCase()) : 0;
    const m = this.legal().find((x) => mFrom(x) === f && mTo(x) === t && (mPromo(x) === pr || (!pr && mPromo(x) === Q)));
    if (m === undefined) return false;
    this.make(m);
    // the played game's history is permanent: drop its undo info so the stack stays small
    this.stack.length = 0;
    return true;
  }

  /** Static evaluation from the side to move's point of view (centipawns). */
  evaluate(): number {
    const b = this.board;
    let mg0 = 0, mg1 = 0, eg0 = 0, eg1 = 0, phase = 0;
    let bishops0 = 0, bishops1 = 0;
    const { pawnFiles0, pawnFiles1, minRank0, maxRank0, minRank1, maxRank1 } = EV;
    pawnFiles0.fill(0); pawnFiles1.fill(0); minRank0.fill(8); minRank1.fill(8); maxRank0.fill(-1); maxRank1.fill(-1);
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = b[sq];
      if (!p) continue;
      const pt = typeOf(p), c = colorOf(p) >> 3, idx = pt * 128 + sq;
      phase += PHASE_INC[pt];
      if (c === 0) { mg0 += MG[0][idx]; eg0 += EG[0][idx]; } else { mg1 += MG[1][idx]; eg1 += EG[1][idx]; }
      if (pt === B) { if (c === 0) bishops0++; else bishops1++; }
      if (pt === P) {
        const f = sq & 7, r = sq >> 4;
        if (c === 0) { pawnFiles0[f]++; if (r < minRank0[f]) minRank0[f] = r; if (r > maxRank0[f]) maxRank0[f] = r; }
        else { pawnFiles1[f]++; if (r > maxRank1[f]) maxRank1[f] = r; if (r < minRank1[f]) minRank1[f] = r; }
      }
    }
    // Pawn structure: doubled, isolated, passed.
    for (let f = 0; f < 8; f++) {
      const l = f > 0 ? f - 1 : f, rr = f < 7 ? f + 1 : f;
      if (pawnFiles0[f]) {
        if (pawnFiles0[f] > 1) { mg0 -= 10; eg0 -= 20; }
        if (!(f > 0 && pawnFiles0[f - 1]) && !(f < 7 && pawnFiles0[f + 1])) { mg0 -= 12; eg0 -= 15; }
        // passed: no black pawn ahead on same/adjacent files
        const r = maxRank0[f];
        let passed = true;
        for (let g = l; g <= rr; g++) if (pawnFiles1[g] && maxRank1[g] > r) { passed = false; break; }
        if (passed) { const bonus = [0, 5, 10, 18, 32, 55, 90, 0][r]; mg0 += bonus; eg0 += bonus * 2; }
      }
      if (pawnFiles1[f]) {
        if (pawnFiles1[f] > 1) { mg1 -= 10; eg1 -= 20; }
        if (!(f > 0 && pawnFiles1[f - 1]) && !(f < 7 && pawnFiles1[f + 1])) { mg1 -= 12; eg1 -= 15; }
        const r = minRank1[f];
        let passed = true;
        for (let g = l; g <= rr; g++) if (pawnFiles0[g] && minRank0[g] < r) { passed = false; break; }
        if (passed) { const bonus = [0, 5, 10, 18, 32, 55, 90, 0][7 - r]; mg1 += bonus; eg1 += bonus * 2; }
      }
    }
    if (bishops0 >= 2) { mg0 += 30; eg0 += 50; }
    if (bishops1 >= 2) { mg1 += 30; eg1 += 50; }
    const ph = Math.min(phase, 24);
    let score = (((mg0 - mg1) * ph) + ((eg0 - eg1) * (24 - ph))) / 24;
    return (this.side === WHITE ? score : -score) + 12; // small bonus for having the move
  }

  toFenBoardOnly(): string { // debug helper
    let s = '';
    for (let r = 7; r >= 0; r--) {
      let e = 0;
      for (let f = 0; f < 8; f++) {
        const p = this.board[r * 16 + f];
        if (!p) { e++; continue; }
        if (e) { s += e; e = 0; }
        const ch = ' pnbrqk'[typeOf(p)];
        s += colorOf(p) === WHITE ? ch.toUpperCase() : ch;
      }
      if (e) s += e;
      if (r) s += '/';
    }
    return s;
  }
}

/** Move-count test ("perft") used to prove the move generator is correct. */
export function perft(pos: Position, depth: number): number {
  if (depth === 0) return 1;
  const moves: number[] = [];
  pos.gen(moves);
  let n = 0;
  for (const m of moves.slice()) {
    if (!pos.make(m)) continue;
    n += perft(pos, depth - 1);
    pos.unmake(m);
  }
  return n;
}

// ---------------------------------------------------------------- search
const INF = 1_000_000, MATE = 100_000;
const TT_SIZE = 1 << 18; // ~262k entries
const ttKey = new Int32Array(TT_SIZE), ttMove = new Int32Array(TT_SIZE), ttScore = new Int32Array(TT_SIZE);
const ttDepth = new Int8Array(TT_SIZE), ttFlag = new Int8Array(TT_SIZE); // 1 exact, 2 lower, 3 upper
const MVV = [0, 100, 300, 310, 500, 900, 0];

class Searcher {
  nodes = 0;
  stop = false;
  deadline = 0;
  killers: Int32Array = new Int32Array(128 * 2);
  hist: Int32Array = new Int32Array(16 * 128);
  moveBufs: number[][] = Array.from({ length: 128 }, () => []);
  scoreBufs: number[][] = Array.from({ length: 128 }, () => []);

  constructor(private pos: Position) { ttKey.fill(0); ttDepth.fill(0); }

  private timeUp() {
    if ((this.nodes & 1023) === 0 && Date.now() > this.deadline) this.stop = true;
    return this.stop;
  }

  private order(moves: number[], scores: number[], ttm: number, ply: number) {
    const b = this.pos.board;
    scores.length = moves.length;
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      let s: number;
      if (m === ttm) s = 1e9;
      else if (mFlags(m) & F_CAPTURE) {
        const victim = mFlags(m) & F_EP ? P : typeOf(b[mTo(m)]);
        s = 1e8 + MVV[victim] * 10 - typeOf(b[mFrom(m)]);
      } else if (mPromo(m)) s = 9e7 + mPromo(m);
      else if (m === this.killers[ply * 2]) s = 8e7;
      else if (m === this.killers[ply * 2 + 1]) s = 7e7;
      else s = this.hist[b[mFrom(m)] * 128 + mTo(m)];
      scores[i] = s;
    }
  }

  private pick(moves: number[], scores: number[], i: number) {
    let best = i;
    for (let j = i + 1; j < moves.length; j++) if (scores[j] > scores[best]) best = j;
    if (best !== i) {
      const tm = moves[i]; moves[i] = moves[best]; moves[best] = tm;
      const ts = scores[i]; scores[i] = scores[best]; scores[best] = ts;
    }
    return moves[i];
  }

  quiesce(alpha: number, beta: number, ply: number): number {
    this.nodes++;
    if (this.timeUp()) return 0;
    const standPat = this.pos.evaluate();
    if (standPat >= beta) return standPat;
    if (standPat > alpha) alpha = standPat;
    if (ply >= 120) return standPat;
    const moves = this.moveBufs[ply], scores = this.scoreBufs[ply];
    this.pos.gen(moves, true);
    this.order(moves, scores, 0, ply);
    for (let i = 0; i < moves.length; i++) {
      const m = this.pick(moves, scores, i);
      // delta pruning: even winning this piece can't raise alpha
      const victim = mFlags(m) & F_EP ? P : typeOf(this.pos.board[mTo(m)]);
      if (!mPromo(m) && standPat + MVV[victim] + 200 < alpha) continue;
      if (!this.pos.make(m)) continue;
      const score = -this.quiesce(-beta, -alpha, ply + 1);
      this.pos.unmake(m);
      if (this.stop) return 0;
      if (score >= beta) return score;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  search(depth: number, alpha: number, beta: number, ply: number, allowNull: boolean): number {
    const pos = this.pos;
    if (ply > 0 && (pos.halfmove >= 100 || pos.isRepetition())) return 0;
    const inCheck = pos.inCheck();
    if (inCheck) depth++;
    if (depth <= 0) return this.quiesce(alpha, beta, ply);
    this.nodes++;
    if (this.timeUp()) return 0;
    if (ply >= 120) return pos.evaluate();

    // transposition table
    const idx = pos.hashLo & (TT_SIZE - 1);
    let ttm = 0;
    if (ttKey[idx] === pos.hashHi) {
      ttm = ttMove[idx];
      if (ply > 0 && ttDepth[idx] >= depth) {
        let s = ttScore[idx];
        if (s > MATE - 200) s -= ply; else if (s < -MATE + 200) s += ply;
        const fl = ttFlag[idx];
        if (fl === 1 || (fl === 2 && s >= beta) || (fl === 3 && s <= alpha)) return s;
      }
    }

    const pvNode = beta - alpha > 1;
    // null move pruning
    if (allowNull && !inCheck && !pvNode && depth >= 3 && this.hasPieces()) {
      const staticEval = pos.evaluate();
      if (staticEval >= beta) {
        pos.makeNull();
        const score = -this.search(depth - 3, -beta, -beta + 1, ply + 1, false);
        pos.unmakeNull();
        if (this.stop) return 0;
        if (score >= beta) return beta;
      }
    }

    const moves = this.moveBufs[ply], scores = this.scoreBufs[ply];
    pos.gen(moves);
    this.order(moves, scores, ttm, ply);
    const origAlpha = alpha;
    let best = -INF, bestMove = 0, legalCount = 0;
    for (let i = 0; i < moves.length; i++) {
      const m = this.pick(moves, scores, i);
      if (!pos.make(m)) continue;
      legalCount++;
      const quiet = !(mFlags(m) & F_CAPTURE) && !mPromo(m);
      let score: number;
      if (legalCount === 1) {
        score = -this.search(depth - 1, -beta, -alpha, ply + 1, true);
      } else {
        // late move reductions for quiet moves searched late
        let r = 0;
        if (depth >= 3 && legalCount > 3 && quiet && !inCheck && !pos.inCheck()) r = legalCount > 8 ? 2 : 1;
        score = -this.search(depth - 1 - r, -alpha - 1, -alpha, ply + 1, true);
        if (score > alpha && (r > 0 || score < beta)) score = -this.search(depth - 1, -beta, -alpha, ply + 1, true);
      }
      pos.unmake(m);
      if (this.stop) return 0;
      if (score > best) { best = score; bestMove = m; }
      if (score > alpha) alpha = score;
      if (alpha >= beta) {
        if (quiet) {
          if (this.killers[ply * 2] !== m) { this.killers[ply * 2 + 1] = this.killers[ply * 2]; this.killers[ply * 2] = m; }
          this.hist[pos.board[mFrom(m)] * 128 + mTo(m)] += depth * depth;
        }
        break;
      }
    }
    if (legalCount === 0) return inCheck ? -MATE + ply : 0;

    let stored = best;
    if (stored > MATE - 200) stored += ply; else if (stored < -MATE + 200) stored -= ply;
    ttKey[idx] = pos.hashHi; ttMove[idx] = bestMove; ttScore[idx] = stored; ttDepth[idx] = depth;
    ttFlag[idx] = best >= beta ? 2 : best <= origAlpha ? 3 : 1;
    return best;
  }

  private hasPieces(): boolean {
    const b = this.pos.board, us = this.pos.side;
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = b[sq];
      if (p && colorOf(p) === us && typeOf(p) !== P && typeOf(p) !== K) return true;
    }
    return false;
  }

  /** Scores every root move at `depth` (used for the "human" bots that pick among good moves). */
  scoreRoot(depth: number): { move: number; score: number }[] {
    const pos = this.pos;
    const out: { move: number; score: number }[] = [];
    for (const m of pos.legal()) {
      pos.make(m);
      const s = -this.search(depth - 1, -INF, INF, 1, true);
      pos.unmake(m);
      if (this.stop) break;
      out.push({ move: m, score: s });
    }
    return out;
  }

  /** Iterative deepening; returns the best move found before time/depth runs out. */
  iterate(maxDepth: number): { move: number; score: number; depth: number } {
    const pos = this.pos;
    const legal = pos.legal();
    let best = { move: legal[0], score: 0, depth: 0 };
    const started = Date.now();
    for (let d = 1; d <= maxDepth; d++) {
      const s = this.search(d, -INF, INF, 0, false);
      if (this.stop && d > 1) break;
      const idx = pos.hashLo & (TT_SIZE - 1);
      const m = ttKey[idx] === pos.hashHi ? ttMove[idx] : 0;
      if (m && legal.includes(m)) best = { move: m, score: s, depth: d };
      if (Math.abs(s) > MATE - 200) break; // found a mate
      // The next depth takes several times longer: do not start it if we have used over 45% of the time.
      if (Date.now() - started > (this.deadline - started) * 0.45) break;
    }
    return best;
  }
}

// ---------------------------------------------------------------- bots
export interface BotStrength {
  /** Max search depth (plies, plus quiescence). */
  depth: number;
  /** Thinking time budget in ms (before clock scaling). */
  timeMs: number;
  /** Random noise added to root scores (centipawns) - lower = more accurate. */
  noise: number;
  /** Chance (0-1) of choosing a weaker-but-plausible move, and how much worse it may be (cp). */
  slipChance: number;
  slipMargin: number;
  /** On a slip, pick ANY move within slipMargin at random (real beginner blunders, e.g. hanging a piece),
   *  instead of the best-looking one in that range. Only the three easiest bots use it. */
  slipRandom?: boolean;
  /** How many opening-book plies to use. */
  bookPlies: number;
}

/**
 * Playing strength of each animal. Bunny and Fox were made easier on 26 Nov 2026 (owner's request) - the
 * rating shown in the app is NOT changed, only how well they play:
 *  - Bunny plays like a ~200 first-timer (7 Dec 2026, owner's request; was ~400-500): most moves are
 *    random, it hangs pieces, even the queen, and misses captures. The app still shows the old rating.
 *  - 7 Dec 2026 (owner's request): Fox, Bear, Eagle and Lion each play ~600 below their shown rating
 *    (Fox ~500, Bear ~800, Eagle ~1150, Lion ~1550). The shown ratings (CHESS_AI_LEVELS) are NOT changed.
 */
export const BOT_STRENGTH: Record<1 | 2 | 3 | 4 | 5 | 6, BotStrength> = {
  1: { depth: 1, timeMs: 200, noise: 250, slipChance: 0.75, slipMargin: 1000, slipRandom: true, bookPlies: 0 }, // Bunny plays ~200
  2: { depth: 1, timeMs: 250, noise: 110, slipChance: 0.35, slipMargin: 400, slipRandom: true, bookPlies: 2 }, // Fox plays ~500 (shown 1100)
  3: { depth: 2, timeMs: 450, noise: 60, slipChance: 0.15, slipMargin: 250, slipRandom: true, bookPlies: 4 }, // Bear plays ~800 (shown 1400)
  4: { depth: 3, timeMs: 700, noise: 35, slipChance: 0.08, slipMargin: 150, bookPlies: 6 }, // Eagle plays ~1150 (shown 1750)
  5: { depth: 5, timeMs: 1200, noise: 10, slipChance: 0.02, slipMargin: 50, bookPlies: 8 }, // Lion plays ~1550 (shown 2150)
  6: { depth: 3, timeMs: 600, noise: 50, slipChance: 0.12, slipMargin: 200, bookPlies: 6 }, // 🎅 Santa plays ~900-950 (shown 1500)
};

const BOOK: string[][] = [
  ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'c2c3', 'g8f6', 'd2d3', 'e8g8'],
  ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4', 'g8f6', 'e1g1', 'f8e7'],
  ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'd2d4', 'e5d4', 'f3d4', 'g8f6', 'b1c3', 'f8b4'],
  ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'a7a6'],
  ['e2e4', 'c7c5', 'g1f3', 'b8c6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'e7e5'],
  ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'b1c3', 'g8f6', 'e4e5', 'f6d7', 'f2f4', 'c7c5'],
  ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'b1c3', 'd5e4', 'c3e4', 'c8f5', 'e4g3', 'f5g6'],
  ['d2d4', 'd7d5', 'c2c4', 'e7e6', 'b1c3', 'g8f6', 'g1f3', 'f8e7', 'c1f4', 'e8g8'],
  ['d2d4', 'd7d5', 'c2c4', 'c7c6', 'g1f3', 'g8f6', 'b1c3', 'e7e6', 'e2e3', 'b8d7'],
  ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'f8g7', 'e2e4', 'd7d6', 'g1f3', 'e8g8'],
  ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'g1f3', 'd7d5', 'b1c3', 'f8e7', 'c1g5', 'e8g8'],
  ['c2c4', 'e7e5', 'b1c3', 'g8f6', 'g2g3', 'd7d5', 'c4d5', 'f6d5', 'f1g2', 'd5b6'],
  ['g1f3', 'd7d5', 'd2d4', 'g8f6', 'c2c4', 'e7e6', 'b1c3', 'f8e7', 'c1f4', 'e8g8'],
];

export interface BotRequest {
  /** FEN the game started from (normally the standard start). */
  startFen?: string;
  /** Moves played so far, e.g. [{from:'e2',to:'e4'}]. */
  moves: { from: string; to: string; promotion?: string }[];
  level: 1 | 2 | 3 | 4 | 5 | 6;
  /** Bot's remaining clock in seconds (0 = no clock) and increment, to avoid flagging in fast games. */
  clockSecs?: number;
  incrementSecs?: number;
}

export interface BotReply { from: string; to: string; promotion?: string; depth: number; nodes: number }

const toReply = (m: number, depth: number, nodes: number): BotReply => {
  const pr = mPromo(m);
  return { from: sqName(mFrom(m)), to: sqName(mTo(m)), ...(pr ? { promotion: ' pnbrqk'[pr] } : {}), depth, nodes };
};

export function chooseBotMove(req: BotRequest, rand: () => number = Math.random): BotReply | null {
  const pos = new Position(req.startFen);
  const played: string[] = [];
  for (const mv of req.moves) {
    if (!pos.playUci(mv.from, mv.to, mv.promotion)) return null;
    played.push(mv.from + mv.to + (mv.promotion && mv.promotion !== 'q' ? mv.promotion : ''));
  }
  const legal = pos.legal();
  if (legal.length === 0) return null;
  if (legal.length === 1) return toReply(legal[0], 0, 0);

  const cfg = BOT_STRENGTH[req.level] || BOT_STRENGTH[1];

  // Opening book (only from the normal start position) - gives every game some variety.
  if (!req.startFen && played.length < cfg.bookPlies) {
    const lines = BOOK.filter((l) => l.length > played.length && played.every((u, i) => l[i] === u));
    if (lines.length) {
      const u = lines[Math.floor(rand() * lines.length)][played.length];
      const m = legal.find((x) => sqName(mFrom(x)) + sqName(mTo(x)) === u);
      if (m) return toReply(m, 0, 0);
    }
  }

  // Thinking time: the level's budget, but never more than a safe slice of the clock.
  let budget = cfg.timeMs;
  if (req.clockSecs && req.clockSecs > 0) {
    const slice = (req.clockSecs * 1000) / 30 + (req.incrementSecs || 0) * 700;
    budget = Math.max(150, Math.min(budget, slice));
  }

  const s = new Searcher(pos);
  s.deadline = Date.now() + budget;

  if (cfg.noise === 0 && cfg.slipChance === 0) {
    const r = s.iterate(cfg.depth);
    return toReply(r.move, r.depth, s.nodes);
  }

  // "Human" levels: score every root move with iterative deepening up to the level's depth,
  // then add noise and sometimes pick a slightly worse (but never suicidal) move.
  let scored: { move: number; score: number }[] = [];
  let reached = 0;
  for (let d = 1; d <= cfg.depth; d++) {
    const r = s.scoreRoot(d);
    if (s.stop && r.length < legal.length) break;
    scored = r; reached = d;
    if (s.stop) break;
  }
  if (!scored.length) return toReply(legal[0], 0, s.nodes);
  scored.sort((a, b) => b.score - a.score);
  const top = scored[0].score;
  // Always take a forced mate.
  if (top > MATE - 200) return toReply(scored[0].move, reached, s.nodes);

  let pool = scored;
  if (rand() < cfg.slipChance) {
    pool = scored.filter((x) => x.score >= top - cfg.slipMargin);
    if (cfg.slipRandom) return toReply(pool[Math.floor(rand() * pool.length)].move, reached, s.nodes);
  } else {
    pool = scored.filter((x) => x.score >= top - Math.max(cfg.noise * 2, 1));
  }
  let pick = pool[0];
  let pickScore = -INF;
  for (const x of pool) {
    const noisy = x.score + (rand() * 2 - 1) * cfg.noise;
    if (noisy > pickScore) { pickScore = noisy; pick = x; }
  }
  return toReply(pick.move, reached, s.nodes);
}

/**
 * Quick evaluation for the animals' reactions (not used to choose moves): a short search (depth 3, ~120 ms)
 * of the position after `moves`, in centipawns from WHITE's point of view. Because it searches captures,
 * a piece left hanging already counts as lost. Mates are clamped to +/-2000. Null if the moves are illegal.
 */
export function evaluateForReactions(req: { startFen?: string; moves: BotRequest['moves'] }): number | null {
  const pos = new Position(req.startFen);
  for (const mv of req.moves) if (!pos.playUci(mv.from, mv.to, mv.promotion)) return null;
  const legal = pos.legal();
  let score: number;
  if (legal.length === 0) score = pos.inCheck() ? -MATE : 0;
  else {
    const s = new Searcher(pos);
    s.deadline = Date.now() + 120;
    score = s.iterate(3).score;
  }
  score = Math.max(-2000, Math.min(2000, score));
  return pos.side === 0 ? score : -score; // side 0 = white to move
}

/**
 * Analysis helper (used by the puzzle checker script, not by the app UI): scores every legal move of a
 * position with a full-window search to `depth`, best first. Scores are from the side to move's view;
 * mate scores are near +/-100000.
 */
export function analysePosition(fen: string, depth: number, timeMs = 20000): { uci: string; score: number }[] {
  const pos = new Position(fen);
  const s = new Searcher(pos);
  s.deadline = Date.now() + timeMs;
  let res: { move: number; score: number }[] = [];
  for (let d = 1; d <= depth; d++) {
    const r = s.scoreRoot(d);
    if (s.stop) break;
    res = r;
  }
  return res
    .sort((a, b) => b.score - a.score)
    .map((x) => ({ uci: sqName(mFrom(x.move)) + sqName(mTo(x.move)) + (mPromo(x.move) ? ' pnbrqk'[mPromo(x.move)] : ''), score: x.score }));
}
export const MATE_SCORE = MATE;
