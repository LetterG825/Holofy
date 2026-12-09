/**
 * Zero-Dependency Pure-JS GIF89a Animated Encoder.
 * - Per-frame 256-color Median-Cut quantization on a 5-bit RGB histogram (rich rainbow foil fidelity).
 * - Temporally stable 4x4 Bayer ordered dithering (smooth gradients with zero inter-frame flicker).
 * - Fast hash-table LZW compression with automatic 12-bit dictionary clear codes.
 */

const BAYER_4X4 = new Int8Array([
  -7,  1, -5,  3,
   5, -3,  7, -1,
  -4,  4, -6,  2,
   8,  0,  6, -2
]);

class ByteWriter {
  constructor(initialCap = 65536) {
    this.buf = new Uint8Array(initialCap);
    this.pos = 0;
  }
  ensure(extra) {
    if (this.pos + extra <= this.buf.length) return;
    let nextLen = this.buf.length * 2;
    while (nextLen < this.pos + extra) nextLen *= 2;
    const next = new Uint8Array(nextLen);
    next.set(this.buf.subarray(0, this.pos));
    this.buf = next;
  }
  u8(v) {
    this.ensure(1);
    this.buf[this.pos++] = v & 0xff;
  }
  u16(v) {
    this.ensure(2);
    this.buf[this.pos++] = v & 0xff;
    this.buf[this.pos++] = (v >> 8) & 0xff;
  }
  bytes(arr) {
    this.ensure(arr.length);
    this.buf.set(arr, this.pos);
    this.pos += arr.length;
  }
  ascii(str) {
    this.ensure(str.length);
    for (let i = 0; i < str.length; i++) {
      this.buf[this.pos++] = str.charCodeAt(i) & 0xff;
    }
  }
  toUint8Array() {
    return this.buf.subarray(0, this.pos);
  }
}

function quantizeFrameMedianCut(rgba, width, height) {
  const hist = new Uint32Array(32768);
  const pixelCount = width * height;
  for (let i = 0, o = 0; i < pixelCount; i++, o += 4) {
    const key = ((rgba[o] >> 3) << 10) | ((rgba[o + 1] >> 3) << 5) | (rgba[o + 2] >> 3);
    hist[key]++;
  }

  const colors = [];
  for (let k = 0; k < 32768; k++) {
    const cnt = hist[k];
    if (cnt > 0) {
      colors.push({
        r: (k >> 10) & 31,
        g: (k >> 5) & 31,
        b: k & 31,
        cnt
      });
    }
  }

  if (colors.length === 0) {
    colors.push({ r: 0, g: 0, b: 0, cnt: 1 });
  }

  const makeBox = (list) => {
    let rMin = 31, rMax = 0, gMin = 31, gMax = 0, bMin = 31, bMax = 0, total = 0;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.r < rMin) rMin = c.r;
      if (c.r > rMax) rMax = c.r;
      if (c.g < gMin) gMin = c.g;
      if (c.g > gMax) gMax = c.g;
      if (c.b < bMin) bMin = c.b;
      if (c.b > bMax) bMax = c.b;
      total += c.cnt;
    }
    const dr = rMax - rMin;
    const dg = gMax - gMin;
    const db = bMax - bMin;
    const axis = dg >= dr && dg >= db ? 'g' : dr >= db ? 'r' : 'b';
    const span = axis === 'g' ? dg : axis === 'r' ? dr : db;
    return { list, total, axis, span, score: span * Math.sqrt(total) };
  };

  const boxes = [makeBox(colors)];
  while (boxes.length < 256) {
    let bestIdx = -1;
    let bestScore = 0;
    for (let i = 0; i < boxes.length; i++) {
      if (boxes[i].list.length > 1 && boxes[i].score > bestScore) {
        bestScore = boxes[i].score;
        bestIdx = i;
      }
    }
    if (bestIdx === -1) break;
    const box = boxes[bestIdx];
    const axis = box.axis;
    box.list.sort((a, b) => a[axis] - b[axis]);
    const half = box.total * 0.5;
    let acc = 0;
    let split = 1;
    for (let i = 0; i < box.list.length - 1; i++) {
      acc += box.list[i].cnt;
      if (acc >= half) {
        split = i + 1;
        break;
      }
    }
    const left = box.list.slice(0, split);
    const right = box.list.slice(split);
    boxes.splice(bestIdx, 1, makeBox(left), makeBox(right));
  }

  const palette = new Uint8Array(768);
  const palLen = boxes.length;
  for (let i = 0; i < palLen; i++) {
    const list = boxes[i].list;
    let rSum = 0, gSum = 0, bSum = 0, wSum = 0;
    for (let j = 0; j < list.length; j++) {
      const c = list[j];
      const w = c.cnt;
      rSum += (c.r * 255 / 31) * w;
      gSum += (c.g * 255 / 31) * w;
      bSum += (c.b * 255 / 31) * w;
      wSum += w;
    }
    palette[i * 3] = Math.round(rSum / wSum);
    palette[i * 3 + 1] = Math.round(gSum / wSum);
    palette[i * 3 + 2] = Math.round(bSum / wSum);
  }

  const cache = new Int16Array(32768);
  cache.fill(-1);
  const indices = new Uint8Array(pixelCount);

  for (let y = 0, idx = 0, o = 0; y < height; y++) {
    const rowOff = (y & 3) << 2;
    for (let x = 0; x < width; x++, idx++, o += 4) {
      const d = BAYER_4X4[rowOff | (x & 3)] >> 1;
      const r = Math.max(0, Math.min(255, rgba[o] + d));
      const g = Math.max(0, Math.min(255, rgba[o + 1] + d));
      const b = Math.max(0, Math.min(255, rgba[o + 2] + d));
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      let mapped = cache[key];
      if (mapped === -1) {
        let best = 0;
        let bestDist = Infinity;
        const cr = (r >> 3) * (255 / 31);
        const cg = (g >> 3) * (255 / 31);
        const cb = (b >> 3) * (255 / 31);
        for (let p = 0, po = 0; p < palLen; p++, po += 3) {
          const dr = cr - palette[po];
          const dg = cg - palette[po + 1];
          const db = cb - palette[po + 2];
          // Perceptual luminance-weighted squared RGB distance
          const dist = dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114;
          if (dist < bestDist) {
            bestDist = dist;
            best = p;
            if (dist < 1) break;
          }
        }
        mapped = best;
        cache[key] = best;
      }
      indices[idx] = mapped;
    }
  }

  return { palette, indices };
}

function writeLzwImageData(writer, indices) {
  const minCodeSize = 8;
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  writer.u8(minCodeSize);

  const HASH_SIZE = 5003;
  const hashKey = new Int32Array(HASH_SIZE);
  const hashVal = new Int32Array(HASH_SIZE);
  hashKey.fill(-1);

  const block = new Uint8Array(256);
  let blockPos = 0;
  let bitBuf = 0;
  let bitCount = 0;

  const flushBlock = () => {
    if (blockPos > 0) {
      writer.u8(blockPos);
      writer.bytes(block.subarray(0, blockPos));
      blockPos = 0;
    }
  };

  const emitCode = (code, size) => {
    bitBuf |= code << bitCount;
    bitCount += size;
    while (bitCount >= 8) {
      block[blockPos++] = bitBuf & 0xff;
      if (blockPos === 255) flushBlock();
      bitBuf >>= 8;
      bitCount -= 8;
    }
  };

  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  let maxCode = (1 << codeSize) - 1;

  emitCode(clearCode, codeSize);

  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const combined = (prefix << 8) | k;
    let h = ((k << 4) ^ prefix) % HASH_SIZE;
    if (h < 0) h += HASH_SIZE;
    const step = h === 0 ? 1 : HASH_SIZE - h;

    let found = -1;
    while (hashKey[h] !== -1) {
      if (hashKey[h] === combined) {
        found = hashVal[h];
        break;
      }
      h -= step;
      if (h < 0) h += HASH_SIZE;
    }

    if (found !== -1) {
      prefix = found;
    } else {
      emitCode(prefix, codeSize);
      if (nextCode < 4096) {
        hashKey[h] = combined;
        hashVal[h] = nextCode++;
        if (nextCode > maxCode + 1 && codeSize < 12) {
          codeSize++;
          maxCode = (1 << codeSize) - 1;
        }
      } else {
        emitCode(clearCode, codeSize);
        hashKey.fill(-1);
        codeSize = minCodeSize + 1;
        nextCode = eoiCode + 1;
        maxCode = (1 << codeSize) - 1;
      }
      prefix = k;
    }
  }

  emitCode(prefix, codeSize);
  emitCode(eoiCode, codeSize);
  if (bitCount > 0) {
    block[blockPos++] = bitBuf & 0xff;
    bitBuf = 0;
    bitCount = 0;
  }
  flushBlock();
  writer.u8(0x00); // Block terminator
}

export class Gif89aEncoder {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.writer = new ByteWriter(width * height * 4);

    // Header
    this.writer.ascii('GIF89a');
    // Logical Screen Descriptor (no global color table; each frame writes a crisp 256-color local table)
    this.writer.u16(width);
    this.writer.u16(height);
    this.writer.u8(0x70);
    this.writer.u8(0x00);
    this.writer.u8(0x00);

    // NETSCAPE2.0 Infinite Loop Application Extension
    this.writer.bytes(new Uint8Array([
      0x21, 0xff, 0x0b,
      0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30,
      0x03, 0x01, 0x00, 0x00, 0x00
    ]));
  }

  addFrameRGBA(rgba, delayCs = 6) {
    const { palette, indices } = quantizeFrameMedianCut(rgba, this.width, this.height);

    // Graphic Control Extension
    this.writer.u8(0x21);
    this.writer.u8(0xf9);
    this.writer.u8(0x04);
    this.writer.u8(0x04); // Disposal: do not dispose
    this.writer.u16(Math.max(2, Math.round(delayCs)));
    this.writer.u8(0x00);
    this.writer.u8(0x00);

    // Image Descriptor + 256-color Local Color Table
    this.writer.u8(0x2c);
    this.writer.u16(0);
    this.writer.u16(0);
    this.writer.u16(this.width);
    this.writer.u16(this.height);
    this.writer.u8(0x87); // Local Color Table flag (1) + size 2^(7+1)=256
    this.writer.bytes(palette);

    writeLzwImageData(this.writer, indices);
  }

  finishBlob() {
    this.writer.u8(0x3b); // GIF Trailer
    return new Blob([this.writer.toUint8Array()], { type: 'image/gif' });
  }
}
