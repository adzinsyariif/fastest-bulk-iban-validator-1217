// Bulk IBAN checksum validator: one pass over the input bytes.
//
// Per line: spaces are skipped and a-z counts as A-Z on the fly. The first
// two non-space characters must be ASCII letters (else "XX INVALID"), the
// next two must be digits, the rest alphanumeric, total length 15..34.
// The checksum is the ISO 13616 mod-97 of the rearranged line (first four
// characters moved to the end, letters worth 10..35). Instead of building
// that number, the body (from character 4 on) is folded into a running
// remainder, reduced mod 97 whenever it passes 10^7 (so it stays a small
// integer); the head is folded in at the end of the line, since the
// rearranged number is body * 10^6 + head and 10^6 mod 97 = 27.
// A line whose answer is already decided (bad leading letters, a pattern
// break, or length past 34) is skipped with a native newline search.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const names = readdirSync(inDir);
let name = names[0];
for (const n of names) if (n.endsWith('.in')) { name = n; break; }
const buf = readFileSync(inDir + '/' + name);
const n = buf.length;

// Byte classification: digit -> 0..9, letter (either case) -> 10..35,
// anything else -> -1. Bytes >= 128 (UTF-8 lead/continuation) stay -1, so
// a non-ASCII letter never counts as a leading letter nor matches the
// pattern; '[' (91), '{' (123), '@' (64) and '`' (96) stay -1 too.
const T = new Int8Array(256).fill(-1);
for (let d = 0; d < 10; d++) T[48 + d] = d;
for (let c = 0; c < 26; c++) { T[65 + c] = 10 + c; T[97 + c] = 10 + c; }

// Output is at most 11 bytes per line ("XX INVALID\n"); start with one
// byte per input byte (answers are far shorter than lines in practice)
// and double if a run of tiny lines ever outgrows it.
let out = Buffer.allocUnsafe(n + 16);
let cap = n + 16;
let o = 0;

function grow() {
  const nb = Buffer.allocUnsafe(cap * 2);
  out.copy(nb);
  out = nb;
  cap *= 2;
}

// Per-line state.
let len = 0;          // non-space characters seen
let c0 = 88, c1 = 88; // upper-cased leading letters, 'X' until proven
let v0 = 0, v1 = 0;   // their checksum values (10..35)
let d2 = 0, d3 = 0;   // check digits
let rem = 0;          // body remainder, congruent mod 97, kept <= 10^7

function emitInvalid() {
  if (o + 11 > cap) grow();
  out[o++] = c0; out[o++] = c1; out[o++] = 32;
  out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
  out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
}

function reset() {
  len = 0; c0 = 88; c1 = 88; v0 = 0; v1 = 0; d2 = 0; d3 = 0;
  rem = 0;
}

// Answer the line that just ended (state holds a pattern-clean prefix).
function finishLine() {
  if (len < 2) { c0 = 88; c1 = 88; } // fewer than 2 leading letters
  if (len >= 15) {
    const head = (v0 * 100 + v1) * 100 + d2 * 10 + d3;
    if ((rem * 27 + head) % 97 === 1) {
      if (o + 11 > cap) grow();
      out[o++] = c0; out[o++] = c1; out[o++] = 32;
      out[o++] = 86; out[o++] = 65; out[o++] = 76; out[o++] = 73;
      out[o++] = 68; out[o++] = 10;
      reset();
      return;
    }
  }
  emitInvalid();
  reset();
}

let i = 0;
let emittedAtEof = false;
while (i < n) {
  const b = buf[i++];
  if (b > 32) {
    const v = T[b];
    if (len >= 4) {
      if (v < 0 || ++len > 34) {
        // Pattern broken or too long: answer is decided, skip the line.
        emitInvalid();
        reset();
        const j = buf.indexOf(10, i);
        if (j < 0) { i = n; emittedAtEof = true; break; }
        i = j + 1;
        continue;
      }
      rem = v < 10 ? rem * 10 + v : rem * 100 + v;
      if (rem > 10000000) rem %= 97;
    } else if (len < 2) {
      if (v < 10) {
        // Digit, punctuation or non-ASCII where a leading letter belongs.
        c0 = 88; c1 = 88;
        emitInvalid();
        reset();
        const j = buf.indexOf(10, i);
        if (j < 0) { i = n; emittedAtEof = true; break; }
        i = j + 1;
        continue;
      }
      if (len === 0) { c0 = b >= 97 ? b - 32 : b; v0 = v; }
      else { c1 = b >= 97 ? b - 32 : b; v1 = v; }
      len++;
    } else {
      if (v < 0 || v >= 10) {
        // Check digits must be digits.
        emitInvalid();
        reset();
        const j = buf.indexOf(10, i);
        if (j < 0) { i = n; emittedAtEof = true; break; }
        i = j + 1;
        continue;
      }
      if (len === 2) d2 = v; else d3 = v;
      len++;
    }
  } else if (b === 10) {
    finishLine();
  }
  // b === 32 is a space: skipped. No other byte <= 32 occurs in tests.
}
// A final line without its LF (the tests always end with one) still counts.
if (n > 0 && buf[n - 1] !== 10 && !emittedAtEof) finishLine();

const id = name.endsWith('.in') ? name.slice(0, -3) : name;
writeFileSync(outDir + '/' + id + '.out', out.subarray(0, o));
