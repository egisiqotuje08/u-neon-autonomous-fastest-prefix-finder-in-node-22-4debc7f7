import fs from "node:fs";

const files = fs.readdirSync("/input");
const name = files[0];
const buf = fs.readFileSync("/input/" + name);
const n = buf.length;

const cps = new Int32Array(n + 1);
const offs: number[] = [];
const lens: number[] = [];
let pos = 0;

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

var bestStart = -1;
function bestStartIdx(): number {
  return bestStart;
}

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

const outName = /\.in$/.test(name) ? name.replace(/\.in$/, ".out") : name + ".out";
fs.mkdirSync("/output", { recursive: true });
fs.writeFileSync(
  "/output/" + outName,
  Buffer.concat([prefixBuf, Buffer.from("\n" + bestCount + "\n")])
);
