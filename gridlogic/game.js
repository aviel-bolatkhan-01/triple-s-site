/* GridLogic Daily — Zero-dependency 6x6 Binary Logic Puzzle Engine (UMD: Browser + Node) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GridLogic = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SIZE = 6;
  const HALF = SIZE / 2;
  const EMPTY = 0;
  const EMERALD = 1;
  const GOLD = 2;

  function getUtcDateKey(date) {
    const d = date ? new Date(date) : new Date();
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function cloneBoard(board) {
    return board.map((row) => row.slice());
  }

  function isLineValidPartial(line) {
    let c1 = 0;
    let c2 = 0;
    for (let i = 0; i < SIZE; i++) {
      const v = line[i];
      if (v === EMERALD) c1++;
      else if (v === GOLD) c2++;
      if (i >= 2 && v !== EMPTY && v === line[i - 1] && v === line[i - 2]) {
        return false;
      }
    }
    return c1 <= HALF && c2 <= HALF;
  }

  function getCol(board, c) {
    const col = new Array(SIZE);
    for (let r = 0; r < SIZE; r++) col[r] = board[r][c];
    return col;
  }

  function isLineFull(line) {
    for (let i = 0; i < SIZE; i++) if (line[i] === EMPTY) return false;
    return true;
  }

  function linesEqual(a, b) {
    for (let i = 0; i < SIZE; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  function isPlacementValid(board, r, c) {
    const row = board[r];
    if (!isLineValidPartial(row)) return false;
    const col = getCol(board, c);
    if (!isLineValidPartial(col)) return false;

    if (isLineFull(row)) {
      for (let rr = 0; rr < SIZE; rr++) {
        if (rr !== r && isLineFull(board[rr]) && linesEqual(row, board[rr])) return false;
      }
    }
    if (isLineFull(col)) {
      for (let cc = 0; cc < SIZE; cc++) {
        if (cc !== c) {
          const other = getCol(board, cc);
          if (isLineFull(other) && linesEqual(col, other)) return false;
        }
      }
    }
    return true;
  }

  function generateSolvedBoard(rng) {
    const board = Array.from({ length: SIZE }, () => Array(SIZE).fill(EMPTY));

    function backtrack(idx) {
      if (idx === SIZE * SIZE) return true;
      const r = Math.floor(idx / SIZE);
      const c = idx % SIZE;
      const order = rng() < 0.5 ? [EMERALD, GOLD] : [GOLD, EMERALD];
      for (let i = 0; i < 2; i++) {
        board[r][c] = order[i];
        if (isPlacementValid(board, r, c) && backtrack(idx + 1)) {
          return true;
        }
      }
      board[r][c] = EMPTY;
      return false;
    }

    backtrack(0);
    return board;
  }

  function countSolutions(board, limit) {
    const maxCount = limit || 2;
    const work = cloneBoard(board);
    let solutions = 0;

    function findBestEmpty() {
      let best = null;
      let bestOpts = 3;
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          if (work[r][c] !== EMPTY) continue;
          const opts = [];
          for (let v = 1; v <= 2; v++) {
            work[r][c] = v;
            if (isPlacementValid(work, r, c)) opts.push(v);
          }
          work[r][c] = EMPTY;
          if (opts.length === 0) return { r, c, opts };
          if (opts.length < bestOpts) {
            bestOpts = opts.length;
            best = { r, c, opts };
            if (bestOpts === 1) return best;
          }
        }
      }
      return best;
    }

    function solve() {
      if (solutions >= maxCount) return;
      const next = findBestEmpty();
      if (!next) {
        solutions++;
        return;
      }
      if (next.opts.length === 0) return;
      for (let i = 0; i < next.opts.length; i++) {
        work[next.r][next.c] = next.opts[i];
        solve();
        if (solutions >= maxCount) break;
      }
      work[next.r][next.c] = EMPTY;
    }

    solve();
    return solutions;
  }

  function generatePuzzle(seedStr, targetClues) {
    const cluesGoal = typeof targetClues === 'number' ? targetClues : 14;
    const rng = mulberry32(hashSeed('GridLogic:' + seedStr));
    const solution = generateSolvedBoard(rng);
    const puzzle = cloneBoard(solution);

    const coords = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) coords.push([r, c]);
    }
    for (let i = coords.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = coords[i];
      coords[i] = coords[j];
      coords[j] = tmp;
    }

    let remaining = SIZE * SIZE;
    for (let i = 0; i < coords.length && remaining > cluesGoal; i++) {
      const [r, c] = coords[i];
      const saved = puzzle[r][c];
      puzzle[r][c] = EMPTY;
      if (countSolutions(puzzle, 2) === 1) {
        remaining--;
      } else {
        puzzle[r][c] = saved;
      }
    }

    const locked = puzzle.map((row) => row.map((v) => v !== EMPTY));
    return {
      seed: String(seedStr),
      size: SIZE,
      clues: remaining,
      solution: solution,
      givens: cloneBoard(puzzle),
      board: cloneBoard(puzzle),
      locked: locked,
    };
  }

  function validateBoard(board) {
    const violations = [];
    const badCells = new Set();
    let filled = 0;

    // Row checks
    for (let r = 0; r < SIZE; r++) {
      let c1 = 0;
      let c2 = 0;
      for (let c = 0; c < SIZE; c++) {
        const v = board[r][c];
        if (v !== EMPTY) filled++;
        if (v === EMERALD) c1++;
        if (v === GOLD) c2++;
        if (c >= 2 && v !== EMPTY && v === board[r][c - 1] && v === board[r][c - 2]) {
          violations.push('Row ' + (r + 1) + ': three identical symbols in a row.');
          badCells.add(r + ',' + (c - 2));
          badCells.add(r + ',' + (c - 1));
          badCells.add(r + ',' + c);
        }
      }
      if (c1 > HALF || c2 > HALF) {
        violations.push('Row ' + (r + 1) + ': more than 3 of one symbol.');
        for (let c = 0; c < SIZE; c++) badCells.add(r + ',' + c);
      }
    }

    // Col checks
    for (let c = 0; c < SIZE; c++) {
      let c1 = 0;
      let c2 = 0;
      for (let r = 0; r < SIZE; r++) {
        const v = board[r][c];
        if (v === EMERALD) c1++;
        if (v === GOLD) c2++;
        if (r >= 2 && v !== EMPTY && v === board[r - 1][c] && v === board[r - 2][c]) {
          violations.push('Column ' + (c + 1) + ': three identical symbols in a column.');
          badCells.add(r - 2 + ',' + c);
          badCells.add(r - 1 + ',' + c);
          badCells.add(r + ',' + c);
        }
      }
      if (c1 > HALF || c2 > HALF) {
        violations.push('Column ' + (c + 1) + ': more than 3 of one symbol.');
        for (let r = 0; r < SIZE; r++) badCells.add(r + ',' + c);
      }
    }

    // Duplicate full row checks
    for (let r1 = 0; r1 < SIZE; r1++) {
      if (!isLineFull(board[r1])) continue;
      for (let r2 = r1 + 1; r2 < SIZE; r2++) {
        if (isLineFull(board[r2]) && linesEqual(board[r1], board[r2])) {
          violations.push('Rows ' + (r1 + 1) + ' and ' + (r2 + 1) + ' are identical.');
          for (let c = 0; c < SIZE; c++) {
            badCells.add(r1 + ',' + c);
            badCells.add(r2 + ',' + c);
          }
        }
      }
    }

    // Duplicate full column checks
    for (let c1 = 0; c1 < SIZE; c1++) {
      const col1 = getCol(board, c1);
      if (!isLineFull(col1)) continue;
      for (let c2 = c1 + 1; c2 < SIZE; c2++) {
        const col2 = getCol(board, c2);
        if (isLineFull(col2) && linesEqual(col1, col2)) {
          violations.push('Columns ' + (c1 + 1) + ' and ' + (c2 + 1) + ' are identical.');
          for (let r = 0; r < SIZE; r++) {
            badCells.add(r + ',' + c1);
            badCells.add(r + ',' + c2);
          }
        }
      }
    }

    const complete = filled === SIZE * SIZE;
    const valid = violations.length === 0;
    return {
      valid: valid,
      complete: complete,
      won: complete && valid,
      filled: filled,
      total: SIZE * SIZE,
      violations: violations,
      badCells: Array.from(badCells),
    };
  }

  function applyMove(puzzle, r, c, value) {
    if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) {
      return { ok: false, reason: 'Out of bounds' };
    }
    if (puzzle.locked[r][c]) {
      return { ok: false, reason: 'Cell is a locked starting clue' };
    }
    if (value !== EMPTY && value !== EMERALD && value !== GOLD) {
      return { ok: false, reason: 'Invalid cell value' };
    }
    const prev = puzzle.board[r][c];
    puzzle.board[r][c] = value;
    return { ok: true, prev: prev, next: value, status: validateBoard(puzzle.board) };
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return mm + ':' + ss;
  }

  function formatShareText(opts) {
    const label = opts.mode === 'practice' ? 'GridLogic Practice' : 'GridLogic Daily #' + opts.dateKey;
    const gridLines = opts.board.map((row) =>
      row.map((v) => (v === EMERALD ? '🟩' : v === GOLD ? '🟨' : '⬛')).join('')
    );
    return [
      label,
      '⏱ ' + formatTime(opts.elapsedSec) + ' · 💡 ' + (opts.hintsUsed || 0) + ' hints · 🔥 ' + (opts.streak || 0) + ' streak',
      '',
      ...gridLines,
    ].join('\n');
  }

  function createSafeStorage(storageObj) {
    const mem = Object.create(null);
    return {
      get: function (key, fallback) {
        try {
          if (storageObj && typeof storageObj.getItem === 'function') {
            const raw = storageObj.getItem(key);
            return raw === null ? fallback : JSON.parse(raw);
          }
        } catch (_) {}
        return Object.prototype.hasOwnProperty.call(mem, key) ? mem[key] : fallback;
      },
      set: function (key, val) {
        mem[key] = val;
        try {
          if (storageObj && typeof storageObj.setItem === 'function') {
            storageObj.setItem(key, JSON.stringify(val));
          }
        } catch (_) {}
      },
    };
  }

  return {
    SIZE: SIZE,
    EMPTY: EMPTY,
    EMERALD: EMERALD,
    GOLD: GOLD,
    getUtcDateKey: getUtcDateKey,
    hashSeed: hashSeed,
    mulberry32: mulberry32,
    generateSolvedBoard: generateSolvedBoard,
    countSolutions: countSolutions,
    generatePuzzle: generatePuzzle,
    validateBoard: validateBoard,
    applyMove: applyMove,
    formatTime: formatTime,
    formatShareText: formatShareText,
    createSafeStorage: createSafeStorage,
  };
});
