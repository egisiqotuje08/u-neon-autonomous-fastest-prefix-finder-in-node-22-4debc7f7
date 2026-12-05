// Fastest Prefix Finder — sort + LCP + monotonic-stack sweep.
// Plan: split the input on LF bytes (safe: LF never appears inside a
// multi-byte UTF-8 sequence), decode each line to code points with a
// hand-written decoder, keep lines of at least 8 code points, sort
// them in code point order, compute adjacent longest-common-prefix
// lengths, then sweep the LCP array with a monotonic stack so every
// maximal window sharing a prefix is considered exactly once.
// Winner: largest line count, then longest prefix, then smallest in
// code point order. The winning code points are re-encoded to UTF-8
// in chunks to avoid spread-argument stack overflow on long lines.
import fs from "node:fs";

const files = fs.readdirSync("/input");
const name = files[0];
const buf = fs.readFileSync("/input/" + name);
const n = buf.length;

const cps = new Int32Array(n + 1);
const offs: number[] = [];
const lens: number[] = [];
let pos = 0;

// Decode pass: walk line by line, appending code points to the
// shared cps array. Lines shorter than 8 code points are rewound
// (pos reset) so they cost nothing downstream. cps is sized n+1,
// an upper bound on code points (each needs at least one byte).
let s = 0;
while (s < n) {
  let e = buf.indexOf(10, s);
  if (e < 0) e = n;
  const startPos = pos;
  for (let i = s; i < e; i++) {
    const b = buf[i];
    let cp: number;
    if (b < 128) {
      cp = b;
    } else if (b < 0xe0) {
      cp = ((b & 31) << 6) | (buf[i + 1] & 63);
      i += 1;
    } else if (b < 0xf0) {
      cp = ((b & 15) << 12) | ((buf[i + 1] & 63) << 6) | (buf[i + 2] & 63);
      i += 2;
    } else {
      cp =
        ((b & 7) << 18) |
        ((buf[i + 1] & 63) << 12) |
        ((buf[i + 2] & 63) << 6) |
        (buf[i + 3] & 63);
      i += 3;
    }
    cps[pos++] = cp;
  }
  const len = pos - startPos;
  if (len >= 8) {
    offs.push(startPos);
    lens.push(len);
  } else {
    pos = startPos;
  }
  s = e + 1;
}

// best* track the current winner across stack pops. Ties on count
// prefer the longer prefix; remaining ties prefer the smaller prefix
// in code point order, which the sorted order surfaces first.
let bestLine = -1;
let bestLen = 0;
let bestCount = 0;

const m = offs.length;
if (m >= 2) {
  const idx: number[] = new Array(m);
  for (let i = 0; i < m; i++) idx[i] = i;
  idx.sort((a, b) => {
    const oa = offs[a];
    const ob = offs[b];
    const la = lens[a];
    const lb = lens[b];
    const mn = la < lb ? la : lb;
    for (let i = 0; i < mn; i++) {
      const d = cps[oa + i] - cps[ob + i];
      if (d !== 0) return d;
    }
    return la - lb;
  });

  // Adjacent LCPs in sorted order. Any shared prefix of a set of
  // lines is bounded by the minimum LCP inside the set's sorted
  // window, which is exactly what the stack sweep exploits.
  const lcp = new Int32Array(m + 1);
  for (let j = 1; j < m; j++) {
    const a = idx[j - 1];
    const b = idx[j];
    const oa = offs[a];
    const ob = offs[b];
    const la = lens[a];
    const lb = lens[b];
    const mn = la < lb ? la : lb;
    let k = 0;
    while (k < mn && cps[oa + k] === cps[ob + k]) k++;
    lcp[j] = k;
  }
  lcp[m] = 0;

  // Monotonic stack over LCP heights: sh holds heights, ss the
  // window start for each height. Popping a height closes its
  // maximal window [start, j), whose line count is j - start and
  // whose shared prefix length is the popped height.
  const sh = new Int32Array(m + 1);
  const ss = new Int32Array(m + 1);
  let top = 0; // number of items in stack

  for (let j = 1; j <= m; j++) {
    const x = lcp[j];
    let start = j - 1;
    while (top > 0 && sh[top - 1] > x) {
      top--;
      const h = sh[top];
      const st = ss[top];
      const count = j - st;
      if (
        count > bestCount ||
        (count === bestCount &&
          (h > bestLen || (h === bestLen && idx[st] !== bestLine && st < bestStartIdx())))
      ) {
        bestCount = count;
        bestLen = h;
        bestLine = idx[st];
        bestStart = st;
      }
      start = st;
    }
    if (x >= 8 && (top === 0 || sh[top - 1] < x)) {
      sh[top] = x;
      ss[top] = start;
      top++;
    }
  }
}

// bestStart remembers the sorted-window start of the current best
// so equal (count, length) candidates keep the earliest window,
// which is the smaller prefix in code point order.
var bestStart = -1;
function bestStartIdx(): number {
  return bestStart;
}

// No qualifying prefix (fewer than two lines share 8+ code points)
// means the brief's empty answer: just LF, 0, LF.
let prefixBuf: Buffer;
if (bestLine < 0 || bestCount < 2) {
  prefixBuf = Buffer.alloc(0);
  bestCount = 0;
} else {
  const o = offs[bestLine];
  const parts: string[] = [];
  for (let i = 0; i < bestLen; i += 4096) {
    const end = Math.min(bestLen, i + 4096);
    parts.push(String.fromCodePoint.apply(null, cps.subarray(o + i, o + end) as unknown as number[]));
  }
  prefixBuf = Buffer.from(parts.join(""), "utf8");
}

// Output: prefix bytes exactly as they appear in the input (the
// re-encode is byte-identical for valid UTF-8), then LF, the count
// in decimal, and a final LF. Nothing else is written.
const outName = /\.in$/.test(name) ? name.replace(/\.in$/, ".out") : name + ".out";
fs.mkdirSync("/output", { recursive: true });
fs.writeFileSync(
  "/output/" + outName,
  Buffer.concat([prefixBuf, Buffer.from("\n" + bestCount + "\n")])
);
