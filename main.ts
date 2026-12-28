// Last-Line Deduper: keep each distinct line at its last occurrence.
//
// The file is walked backwards line by line, so the first time a line is
// met from the end is its last occurrence and is the copy to keep.
// Lines of up to three bytes are recognised through direct-indexed
// tables; longer lines go through an open-addressing hash table whose
// slots hold the position of the kept copy. Kept lines are copied to
// the tail of the same buffer, in reverse order of discovery, which
// leaves them in input order with no second buffer and no list to
// reverse. A kept copy is never overwritten afterwards: later copies
// are written below it, and the table points at the copy, not at the
// original position (which the compaction may overwrite).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const name = readdirSync(inDir)[0];
const b = readFileSync(inDir + "/" + name);
const n = b.length;

// Size the hash table from the line density in a few sample windows
// spread over the file; the table grows if the estimate was too low.
let sampledLines = 0;
let sampledBytes = 0;
for (let w = 0; w < 8; w++) {
  const s = Math.floor((n * w) / 8);
  const e = Math.min(n, s + 8192);
  for (let i = s; i < e; i++) if (b[i] === 10) sampledLines++;
  sampledBytes += e - s;
}
const estimatedLines = sampledBytes > 0 ? (sampledLines * n) / sampledBytes : 0;
let cap = 1024;
// Only lines of four bytes or more reach the table, and repeats are
// common, so a table near the line count would mostly sit empty;
// a smaller one stays in cache. grow() covers an underestimate.
while (cap < estimatedLines * 0.7 || cap < n / 16) cap <<= 1;
let mask = cap - 1;
let starts = new Int32Array(cap).fill(-1);
let inserted = 0;

// Direct tables for the shortest lines: one byte per 1- and 2-byte
// line, one bit per 3-byte line.
const seenShort = new Uint8Array(256 + 65536);
const seenThree = new Uint8Array(1 << 21);
let seenEmpty = false;

function hashLine(start: number, len: number): number {
  // Must match the hash built during the backward scan: lines up to
  // 48 bytes are hashed over every byte from the end; longer lines
  // over their first and last 24 bytes. Only used when the table
  // grows, to rehash the copies already kept.
  let h = 5381;
  if (len <= 48) {
    for (let i = start + len - 1; i >= start; i--) h = (Math.imul(h, 131) + b[i]) | 0;
  } else {
    for (let k = 0; k < 24; k++) h = (Math.imul(h, 131) + b[start + k]) | 0;
    for (let k = 0; k < 24; k++) h = (Math.imul(h, 131) + b[start + len - 1 - k]) | 0;
  }
  h ^= (len * 0x9e3779b1) | 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h ^= h >>> 13;
  return h;
}

function grow() {
  const old = starts;
  cap <<= 1;
  mask = cap - 1;
  starts = new Int32Array(cap).fill(-1);
  for (let i = 0; i < old.length; i++) {
    const s = old[i];
    if (s < 0) continue;
    const len = b.indexOf(10, s) - s;
    let slot = (hashLine(s, len) >>> 0) & mask;
    while (starts[slot] >= 0) slot = (slot + 1) & mask;
    starts[slot] = s;
  }
}

let dest = n;
let end = n; // one past the LF ending the current line
while (end > 0) {
  let i = end - 2;
  let h = 5381;
  let steps = 0;
  while (i >= 0 && b[i] !== 10 && steps < 48) {
    h = (Math.imul(h, 131) + b[i]) | 0;
    i--;
    steps++;
  }
  let start: number;
  if (i >= 0 && b[i] !== 10) {
    // A long line: let the native search find its start, and hash
    // only its head and tail. Collisions are settled by comparing
    // every byte, so a sampled hash stays correct.
    start = b.lastIndexOf(10, i) + 1;
    h = 5381;
    for (let k = 0; k < 24; k++) h = (Math.imul(h, 131) + b[start + k]) | 0;
    for (let k = 0; k < 24; k++) h = (Math.imul(h, 131) + b[end - 2 - k]) | 0;
  } else {
    start = i + 1;
  }
  const len = end - 1 - start;

  let keep: boolean;
  let slot = -1;
  if (len === 0) {
    // The brief promises no empty line; keep at most one anyway.
    keep = !seenEmpty;
    seenEmpty = true;
  } else if (len === 1 || len === 2) {
    const idx = len === 1 ? b[start] : 256 + (b[start] << 8) + b[start + 1];
    keep = seenShort[idx] === 0;
    seenShort[idx] = 1;
  } else if (len === 3) {
    const idx = (b[start] << 16) + (b[start + 1] << 8) + b[start + 2];
    const bit = 1 << (idx & 7);
    keep = (seenThree[idx >> 3] & bit) === 0;
    seenThree[idx >> 3] |= bit;
  } else {
    h ^= (len * 0x9e3779b1) | 0;
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    h ^= h >>> 13;
    slot = (h >>> 0) & mask;
    keep = true;
    for (;;) {
      const s = starts[slot];
      if (s < 0) break;
      if (
        b[s + len] === 10 &&
        b[s] === b[start] &&
        b[s + len - 1] === b[end - 2]
      ) {
        let eq = true;
        for (let k = 1; k < len - 1; k++) {
          if (b[s + k] !== b[start + k]) {
            eq = false;
            break;
          }
        }
        if (eq) {
          keep = false;
          break;
        }
      }
      slot = (slot + 1) & mask;
    }
  }

  if (keep) {
    dest -= len + 1;
    if (len < 32) {
      // dest >= start always (the kept bytes fit in the scanned
      // suffix), so copying backwards is the safe direction.
      for (let k = len; k >= 0; k--) b[dest + k] = b[start + k];
    } else {
      b.copyWithin(dest, start, end);
    }
    if (slot >= 0) {
      starts[slot] = dest;
      if (++inserted > cap * 0.75) grow();
    }
  }
  end = start;
}

writeFileSync(outDir + "/" + name.replace(/\.in$/, ".out"), b.subarray(dest));
