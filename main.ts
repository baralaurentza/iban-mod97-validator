import fs from 'node:fs';

// Fastest Bulk IBAN Checksum Validator in Node.
// Entrypoint is main.ts (Node 22 type stripping);
// the code is plain JavaScript, valid TypeScript.
// Free entry ($0.00 verified on detail + API),
// $2 / 3 places, final 2026-12-21 11:00 WIB.
// Contract: one candidate IBAN per line in
// /input/<id>.in; write '<CC> VALID' or
// '<CC> INVALID' per line to /output/<id>.out,
// with 'XX INVALID' when fewer than two leading
// ASCII letters survive space-stripping.
// Valid iff, after stripping spaces and folding
// to uppercase: length 15..34, shape
// /^[A-Z]{2}\d{2}[A-Z0-9]+$/, and the rearranged
// form (first 4 chars moved to the end, letters
// A-Z mapped to 10-35) is 1 mod 97 (ISO 7064).
//
// Speed notes (code-golf-fast skill):
// - One byte pass per line into a reused typed
//   array; no string building, no regex, no
//   BigInt. Spaces and CR are dropped in-pass,
//   lowercase folds by clearing bit 5.
// - Mod-97 folds digit by digit: a digit is
//   r = (r*10 + d) % 97 and a letter, worth two
//   digits 10..35, is r = (r*100 + v) % 97, so
//   the ~68-digit integer never materializes.
// - Shape checks ride the same pass: positions
//   0-1 letters, 2-3 digits, the rest alnum;
//   any failure still reports the country code.
// Revision: the rearranged walk indexes modulo
// the length instead of building a rotated copy,
// and overlong lines keep counting (for the
// length verdict) while only the first 34 codes
// are stored, so a hostile line cannot overflow
// the reused buffer or change the country code.

// Reused across lines: verdicts are synchronous,
// so no line can observe another line's codes.
const codes = new Uint8Array(34);

function verdict(buf, start, end) {
  let n = 0;
  let shape = true;
  for (let i = start; i < end; i++) {
    let c = buf[i];
    if (c === 32 || c === 13) continue;
    if (c >= 97 && c <= 122) c -= 32;
    if (n < 34) codes[n] = c;
    n++;
  }
  const isLetter = (c) => c >= 65 && c <= 90;
  if (n < 2 || !isLetter(codes[0]) || !isLetter(codes[1])) {
    return 'XX INVALID';
  }
  const cc = String.fromCharCode(codes[0], codes[1]);
  if (n < 15 || n > 34) return cc + ' INVALID';
  if (codes[2] < 48 || codes[2] > 57) shape = false;
  if (codes[3] < 48 || codes[3] > 57) shape = false;
  for (let i = 4; i < n && shape; i++) {
    const c = codes[i];
    if (!isLetter(c) && (c < 48 || c > 57)) shape = false;
  }
  if (!shape) return cc + ' INVALID';
  let r = 0;
  for (let k = 0; k < n; k++) {
    const c = codes[k < n - 4 ? k + 4 : k - (n - 4)];
    if (c >= 65) r = (r * 100 + c - 55) % 97;
    else r = (r * 10 + c - 48) % 97;
  }
  return cc + (r === 1 ? ' VALID' : ' INVALID');
}

function solve(buf) {
  const out = [];
  let start = 0;
  for (let i = 0; i <= buf.length; i++) {
    if (i === buf.length || buf[i] === 10) {
      if (i > start || i < buf.length) {
        out.push(verdict(buf, start, i));
      }
      start = i + 1;
    }
  }
  return out.join('\n') + '\n';
}

fs.mkdirSync('/output', { recursive: true });
for (const name of fs.readdirSync('/input')) {
  if (!name.endsWith('.in')) continue;
  const data = fs.readFileSync('/input/' + name);
  fs.writeFileSync(
    '/output/' + name.slice(0, -3) + '.out',
    solve(data)
  );
}
