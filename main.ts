// Fastest Top-10 Word Frequency Sprint in Node.
//
// Words of up to 11 letters are encoded as a base-27 number (digits 1..26,
// left-aligned in 11 slots), which is exact in a double and whose numeric
// order is exactly lexicographic byte order (a prefix word sorts first
// because its next digit is 0). Counting uses a custom open-addressing
// table over typed arrays keyed by that number, so no string is allocated
// or hashed per word. Words of up to 3 letters go to a direct-indexed
// counter array. Longer words (rare outside the long-word test) are
// counted in a Map keyed by the full word, so hash-collision pairs and
// long shared prefixes are always compared in full.
const fs = require('fs');

const POW27 = [1, 27, 729, 19683, 531441, 14348907, 387420489, 10460353203,
  282429536481, 7625597484987, 205891132094649, 5559060566555523];

function decodeKey(key, slots) {
  let w = '';
  let k = key;
  for (let i = slots - 1; i >= 0; i--) {
    const p = POW27[i];
    const d = Math.floor(k / p);
    if (d === 0) break;
    k -= d * p;
    w += String.fromCharCode(96 + d);
  }
  return w;
}

function top10FromMap(m) {
  const tw = [], tc = [];
  for (const [w, c] of m) {
    if (tc.length === 10) {
      const lc = tc[9];
      if (c < lc || (c === lc && w > tw[9])) continue;
    }
    let i = tw.length < 10 ? tw.length : 9;
    while (i > 0 && (tc[i - 1] < c || (tc[i - 1] === c && tw[i - 1] > w))) {
      tw[i] = tw[i - 1]; tc[i] = tc[i - 1]; i--;
    }
    tw[i] = w; tc[i] = c;
  }
  return tw.map((w, i) => [w, tc[i]]);
}

function solve(buf0) {
  const n = buf0.length;
  // If the text is made of long words, tokenising and hashing in native
  // code (match + Map) beats scanning every byte in JS; a small sample
  // of the head decides. Either path is exact, this only picks speed.
  {
    const m = Math.min(n, 16384);
    let letters = 0, seps = 0;
    for (let i = 0; i < m; i++) {
      const c = buf0[i];
      if (c >= 97 && c <= 122) letters++; else seps++;
    }
    if (seps > 10 && letters > 20 * seps) {
      const parts = buf0.toString('latin1').match(/[a-z]+/g) || [];
      const map = new Map();
      for (let i = 0; i < parts.length; i++) {
        const w = parts[i];
        map.set(w, (map.get(w) || 0) + 1);
      }
      return top10FromMap(map).map((x) => x[0] + ' ' + x[1]).join('\n');
    }
  }
  // Sentinel-terminated copy so the inner scan needs no bounds check:
  // ((c - 97) >>> 0) <= 25 is true exactly for a-z, false for the 0 byte.
  const buf = new Uint8Array(n + 1);
  buf.set(buf0);
  let CAP = 262144, MASK = CAP - 1;
  let keys = new Float64Array(CAP), counts = new Int32Array(CAP);
  let slots = new Int32Array(CAP >> 1), nslots = 0;
  const dCounts = new Int32Array(19683), dList = new Int32Array(19683);
  let nd = 0;
  let longMap = null;
  let i = 0;
  while (i < n) {
    let c = buf[i];
    if (c < 97 || c > 122) { i++; continue; }
    const st = i;
    let val = 0, len = 0;
    while (len < 11) {
      c = buf[i];
      if (((c - 97) >>> 0) > 25) break;
      val = val * 27 + (c - 96);
      len++; i++;
    }
    while (((buf[i] - 97) >>> 0) <= 25) { len++; i++; }
    if (len <= 3) {
      const idx = val * POW27[3 - len];
      if (dCounts[idx] === 0) dList[nd++] = idx;
      dCounts[idx]++;
    } else if (len <= 11) {
      const key = val * POW27[11 - len];
      let h = Math.imul((key | 0) ^ Math.imul((key / 4294967296) | 0, 0x9e3779b1),
        2654435761) & MASK;
      for (;;) {
        const k = keys[h];
        if (k === key) { counts[h]++; break; }
        if (k === 0) {
          if (nslots >= (CAP * 0.7 | 0)) {
            const oKeys = keys, oCounts = counts, oSlots = slots, oN = nslots;
            CAP *= 2; MASK = CAP - 1;
            keys = new Float64Array(CAP); counts = new Int32Array(CAP);
            slots = new Int32Array(CAP >> 1); nslots = 0;
            for (let j = 0; j < oN; j++) {
              const oh = oSlots[j], ok = oKeys[oh];
              let hh = Math.imul((ok | 0) ^
                Math.imul((ok / 4294967296) | 0, 0x9e3779b1), 2654435761) & MASK;
              while (keys[hh] !== 0) hh = (hh + 1) & MASK;
              keys[hh] = ok; counts[hh] = oCounts[oh]; slots[nslots++] = hh;
            }
            h = Math.imul((key | 0) ^ Math.imul((key / 4294967296) | 0, 0x9e3779b1),
              2654435761) & MASK;
            while (keys[h] !== 0 && keys[h] !== key) h = (h + 1) & MASK;
            if (keys[h] === key) { counts[h]++; break; }
          }
          keys[h] = key; counts[h] = 1;
          if (nslots === slots.length) {
            const ns = new Int32Array(slots.length * 2);
            ns.set(slots); slots = ns;
          }
          slots[nslots++] = h;
          break;
        }
        h = (h + 1) & MASK;
      }
    } else {
      if (!longMap) longMap = new Map();
      const w = buf0.toString('latin1', st, st + len);
      longMap.set(w, (longMap.get(w) || 0) + 1);
    }
  }

  const cand = [];
  {
    const tk = [], tc = [];
    for (let j = 0; j < nslots; j++) {
      const h = slots[j], c = counts[h], key = keys[h];
      if (tc.length === 10) {
        const lc = tc[9];
        if (c < lc || (c === lc && key > tk[9])) continue;
      }
      let x = tc.length < 10 ? tc.length : 9;
      while (x > 0 && (tc[x - 1] < c || (tc[x - 1] === c && tk[x - 1] > key))) {
        tk[x] = tk[x - 1]; tc[x] = tc[x - 1]; x--;
      }
      tk[x] = key; tc[x] = c;
    }
    for (let j = 0; j < tc.length; j++) cand.push([decodeKey(tk[j], 11), tc[j]]);
  }
  {
    const tk = [], tc = [];
    for (let j = 0; j < nd; j++) {
      const idx = dList[j], c = dCounts[idx];
      if (tc.length === 10) {
        const lc = tc[9];
        if (c < lc || (c === lc && idx > tk[9])) continue;
      }
      let x = tc.length < 10 ? tc.length : 9;
      while (x > 0 && (tc[x - 1] < c || (tc[x - 1] === c && tk[x - 1] > idx))) {
        tk[x] = tk[x - 1]; tc[x] = tc[x - 1]; x--;
      }
      tk[x] = idx; tc[x] = c;
    }
    for (let j = 0; j < tc.length; j++) cand.push([decodeKey(tk[j], 3), tc[j]]);
  }
  if (longMap) for (const p of top10FromMap(longMap)) cand.push(p);

  cand.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  return cand.slice(0, 10).map((x) => x[0] + ' ' + x[1]).join('\n');
}

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = fs.readdirSync(inDir)[0];
const buf = fs.readFileSync(inDir + '/' + name);
const out = solve(buf);
const outName = name.endsWith('.in') ? name.slice(0, -3) + '.out' : name + '.out';
try {
  fs.writeFileSync(outDir + '/' + outName, out ? out + '\n' : '');
} catch (e) {
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(outDir + '/' + outName, out ? out + '\n' : '');
}
