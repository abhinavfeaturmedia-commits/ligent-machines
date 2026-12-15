// Offline Pure-TypeScript ISO/IEC 18004 QR Code Generator (Error Correction Level M, Versions 1–11, Byte Mode)
// Produces crisp vector SVG data URIs locally with zero external API / CDN requests (CSP-safe & offline-first).

interface QrVersionSpec {
  version: number;
  size: number;
  alignments: number[];
  ecPerBlock: number;
  groups: Array<[number, number]>; // [blockCount, dataCodewordsPerBlock]
  remainderBits: number;
}

const QR_VERSIONS_M: QrVersionSpec[] = [
  { version: 1, size: 21, alignments: [], ecPerBlock: 10, groups: [[1, 16]], remainderBits: 0 },
  { version: 2, size: 25, alignments: [6, 18], ecPerBlock: 16, groups: [[1, 28]], remainderBits: 7 },
  { version: 3, size: 29, alignments: [6, 22], ecPerBlock: 26, groups: [[1, 44]], remainderBits: 7 },
  { version: 4, size: 33, alignments: [6, 26], ecPerBlock: 18, groups: [[2, 32]], remainderBits: 7 },
  { version: 5, size: 37, alignments: [6, 30], ecPerBlock: 24, groups: [[2, 43]], remainderBits: 7 },
  { version: 6, size: 41, alignments: [6, 34], ecPerBlock: 16, groups: [[4, 27]], remainderBits: 7 },
  { version: 7, size: 45, alignments: [6, 22, 38], ecPerBlock: 18, groups: [[4, 31]], remainderBits: 0 },
  { version: 8, size: 49, alignments: [6, 24, 42], ecPerBlock: 22, groups: [[2, 38], [2, 39]], remainderBits: 0 },
  { version: 9, size: 53, alignments: [6, 26, 46], ecPerBlock: 22, groups: [[3, 36], [2, 37]], remainderBits: 0 },
  { version: 10, size: 57, alignments: [6, 28, 50], ecPerBlock: 26, groups: [[4, 43], [1, 44]], remainderBits: 0 },
  { version: 11, size: 61, alignments: [6, 30, 54], ecPerBlock: 30, groups: [[1, 50], [4, 51]], remainderBits: 0 }
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEc(data: number[], ecLen: number): number[] {
  const gen = rsGeneratorPoly(ecLen);
  const res = new Array(data.length + ecLen).fill(0);
  for (let i = 0; i < data.length; i++) res[i] = data[i];
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 1; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

function encodeUtf8Bytes(input: string): number[] {
  if (typeof TextEncoder !== 'undefined') {
    return Array.from(new TextEncoder().encode(input));
  }
  const bytes: number[] = [];
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    if (c < 0x80) bytes.push(c);
    else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    else bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
  }
  return bytes;
}

function pickVersionSpec(byteLength: number): { spec: QrVersionSpec; bytesCount: number } {
  for (const spec of QR_VERSIONS_M) {
    const totalDataCodewords = spec.groups.reduce((s, [cnt, len]) => s + cnt * len, 0);
    const countBits = spec.version >= 10 ? 16 : 8;
    const maxDataBytes = Math.floor((totalDataCodewords * 8 - 4 - countBits) / 8);
    if (byteLength <= maxDataBytes) {
      return { spec, bytesCount: byteLength };
    }
  }
  const fallback = QR_VERSIONS_M[QR_VERSIONS_M.length - 1];
  const totalDataCodewords = fallback.groups.reduce((s, [cnt, len]) => s + cnt * len, 0);
  const maxBytes = Math.floor((totalDataCodewords * 8 - 4 - 16) / 8);
  return { spec: fallback, bytesCount: maxBytes };
}

function buildFinalCodewords(bytes: number[], spec: QrVersionSpec): number[] {
  const totalData = spec.groups.reduce((s, [cnt, len]) => s + cnt * len, 0);
  const countBits = spec.version >= 10 ? 16 : 8;

  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  pushBits(0b0100, 4); // Byte mode indicator
  pushBits(bytes.length, countBits);
  for (const b of bytes) pushBits(b, 8);

  const terminator = Math.min(4, totalData * 8 - bits.length);
  pushBits(0, terminator);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCodewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
    dataCodewords.push(val);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (dataCodewords.length < totalData) {
    dataCodewords.push(padBytes[padIdx % 2]);
    padIdx++;
  }

  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  let offset = 0;
  for (const [count, len] of spec.groups) {
    for (let b = 0; b < count; b++) {
      const slice = dataCodewords.slice(offset, offset + len);
      offset += len;
      dataBlocks.push(slice);
      ecBlocks.push(rsComputeEc(slice, spec.ecPerBlock));
    }
  }

  const out: number[] = [];
  const maxDataLen = Math.max(...dataBlocks.map(b => b.length));
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) {
      if (i < blk.length) out.push(blk[i]);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const blk of ecBlocks) {
      out.push(blk[i]);
    }
  }
  return out;
}

function buildQrMatrix(text: string): boolean[][] {
  const rawBytes = encodeUtf8Bytes(text);
  const { spec, bytesCount } = pickVersionSpec(rawBytes.length);
  const payloadBytes = rawBytes.slice(0, bytesCount);
  const codewords = buildFinalCodewords(payloadBytes, spec);
  const n = spec.size;

  const mod: number[][] = Array.from({ length: n }, () => new Array(n).fill(-1));
  const reserved: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false));

  const setFn = (r: number, c: number, dark: boolean) => {
    if (r >= 0 && r < n && c >= 0 && c < n) {
      mod[r][c] = dark ? 1 : 0;
      reserved[r][c] = true;
    }
  };

  const placeFinder = (topR: number, leftC: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = topR + dr;
        const c = leftC + dc;
        if (r < 0 || r >= n || c < 0 || c >= n) continue;
        const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isDark =
          inBox &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFn(r, c, isDark);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, n - 7);
  placeFinder(n - 7, 0);

  for (let i = 8; i < n - 8; i++) {
    if (!reserved[6][i]) setFn(6, i, i % 2 === 0);
    if (!reserved[i][6]) setFn(i, 6, i % 2 === 0);
  }

  for (const rCenter of spec.alignments) {
    for (const cCenter of spec.alignments) {
      if (reserved[rCenter][cCenter]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const isDark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
          setFn(rCenter + dr, cCenter + dc, isDark);
        }
      }
    }
  }

  // Reserve format info + dark module
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = n - 8; i < n; i++) {
    reserved[8][i] = true;
    reserved[i][8] = true;
  }
  setFn(n - 8, 8, true);

  // Version info for >= 7 (BCH 18 bits)
  if (spec.version >= 7) {
    let rem = spec.version << 12;
    const gen = 0x1f25;
    for (let i = 17; i >= 12; i--) {
      if ((rem >> i) & 1) rem ^= gen << (i - 12);
    }
    const verBits = (spec.version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const bit = ((verBits >> i) & 1) === 1;
      const r = Math.floor(i / 3);
      const c = n - 11 + (i % 3);
      setFn(r, c, bit);
      setFn(c, r, bit);
    }
  }

  // Place data + EC bits in zig-zag columns, applying mask pattern 0: (r + c) % 2 === 0
  const bitStream: number[] = [];
  for (const cw of codewords) {
    for (let b = 7; b >= 0; b--) bitStream.push((cw >> b) & 1);
  }
  for (let r = 0; r < spec.remainderBits; r++) bitStream.push(0);

  let bitIdx = 0;
  let up = true;
  for (let col = n - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < n; step++) {
      const row = up ? n - 1 - step : step;
      for (let offset = 0; offset < 2; offset++) {
        const c = col - offset;
        if (!reserved[row][c]) {
          const bit = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
          const masked = ((row + c) % 2 === 0) ? bit ^ 1 : bit;
          mod[row][c] = masked;
        }
      }
    }
    up = !up;
  }

  // Format information for EC Level M (00) + Mask 0 (000) -> 5-bit data 00000 -> BCH XOR 0x5412 = 0x5412
  //Wait: ISO 18004 Format bits for (EC=M -> 00, Mask=0 -> 000) is 00000 XOR 101010000010010 = 101010000010010 (0x5412)
  const formatBits = 0x5412;
  for (let i = 0; i < 15; i++) {
    const dark = ((formatBits >> i) & 1) === 1;
    // Top-left & bottom-left / top-right placement
    if (i < 6) mod[8][i] = dark ? 1 : 0;
    else if (i < 8) mod[8][i + 1] = dark ? 1 : 0;
    else mod[n - 15 + i][8] = dark ? 1 : 0;

    if (i < 8) mod[8][n - 1 - i] = dark ? 1 : 0;
    else if (i === 8) mod[7][8] = dark ? 1 : 0;
    else mod[14 - i][8] = dark ? 1 : 0;
  }

  return mod.map(row => row.map(v => v === 1));
}

export function generateQrSvgString(text: string): string {
  const matrix = buildQrMatrix(text || 'LIGENT-MACHINES-QR');
  const size = matrix.length;
  const quiet = 4;
  const total = size + quiet * 2;
  const rects: string[] = [];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (matrix[r][c]) {
        rects.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff"/><path d="${rects.join('')}" fill="#0f172a"/></svg>`;
}

export function generateQrSvgDataUri(text: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(generateQrSvgString(text))}`;
}
