import { crc32, deflateSync, inflateSync } from 'zlib';

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const ICON_SIZES = [16, 24, 32, 48, 64, 128, 256];

type Image = { width: number; height: number; rgba: Buffer };

/**
 * Reads the PNG files that are used as icons: 8 bits per channel or a palette,
 * not interlaced. Everything else throws.
 */
export function decodePng(png: Buffer): Image {
  if (!png.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error('Not a PNG file');
  }
  let width = 0;
  let height = 0;
  let depth = 0;
  let colorType = 0;
  let palette = Buffer.alloc(0);
  let transparency = Buffer.alloc(0);
  const data: Buffer[] = [];
  for (let at = 8; at + 8 <= png.length;) {
    const length = png.readUInt32BE(at);
    const type = png.toString('latin1', at + 4, at + 8);
    const body = png.subarray(at + 8, at + 8 + length);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      depth = body[8];
      colorType = body[9];
      if (body[12] !== 0) {
        throw new Error('Interlaced PNG files are not supported');
      }
    } else if (type === 'PLTE') {
      palette = Buffer.from(body);
    } else if (type === 'tRNS') {
      transparency = Buffer.from(body);
    } else if (type === 'IDAT') {
      data.push(body);
    }
    at += length + 12;
  }

  const channels = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as Record<number, number>)[
    colorType
  ];
  if (!channels || depth > 8 || (depth < 8 && colorType !== 3)) {
    throw new Error(
      `PNG with color type ${colorType} and ${depth} bits is not supported`,
    );
  }
  if (!width || !height || width > 8192 || height > 8192) {
    throw new Error(`PNG with ${width}x${height} pixels is not supported`);
  }

  const stride = Math.ceil((width * channels * depth) / 8);
  const raw = inflateSync(Buffer.concat(data));
  if (raw.length < (stride + 1) * height) {
    throw new Error('PNG file is cut off');
  }
  const lines = Buffer.alloc(stride * height);
  const step = depth < 8 ? 1 : channels;
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const left = x >= step ? lines[y * stride + x - step] : 0;
      const up = y > 0 ? lines[(y - 1) * stride + x] : 0;
      const corner =
        x >= step && y > 0 ? lines[(y - 1) * stride + x - step] : 0;
      let add = 0;
      if (filter === 1) {
        add = left;
      } else if (filter === 2) {
        add = up;
      } else if (filter === 3) {
        add = (left + up) >> 1;
      } else if (filter === 4) {
        const p = left + up - corner;
        const a = Math.abs(p - left);
        const b = Math.abs(p - up);
        const c = Math.abs(p - corner);
        add = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      lines[y * stride + x] = raw[y * (stride + 1) + 1 + x] + add;
    }
  }

  const rgba = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const to = (y * width + x) * 4;
      if (colorType === 3) {
        const bit = x * depth;
        const byte = lines[y * stride + (bit >> 3)];
        const index = (byte >> (8 - depth - (bit & 7))) & ((1 << depth) - 1);
        palette.copy(rgba, to, index * 3, index * 3 + 3);
        rgba[to + 3] = transparency[index] ?? 255;
        continue;
      }
      const from = y * stride + x * channels;
      const gray = channels < 3;
      rgba[to] = lines[from];
      rgba[to + 1] = lines[gray ? from : from + 1];
      rgba[to + 2] = lines[gray ? from : from + 2];
      let alpha = 255;
      if (channels === 2 || channels === 4) {
        alpha = lines[from + channels - 1];
      } else if (transparency.length >= channels * 2) {
        // One color of the picture stands for "transparent"
        let same = true;
        for (let c = 0; c < channels; c++) {
          same = same && lines[from + c] === transparency[c * 2 + 1];
        }
        alpha = same ? 0 : 255;
      }
      rgba[to + 3] = alpha;
    }
  }
  return { width, height, rgba };
}

/** Fits the picture into a square, centered, by averaging the covered pixels */
function resize(image: Image, size: number): Image {
  const rgba = Buffer.alloc(size * size * 4);
  const scale = Math.max(image.width, image.height) / size;
  const left = (size - image.width / scale) / 2;
  const top = (size - image.height / scale) / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const x0 = (x - left) * scale;
      const y0 = (y - top) * scale;
      const sum = [0, 0, 0, 0];
      let area = 0;
      for (let sy = Math.floor(y0); sy < y0 + scale; sy++) {
        const h = Math.min(sy + 1, y0 + scale) - Math.max(sy, y0);
        for (let sx = Math.floor(x0); sx < x0 + scale; sx++) {
          const part = h * (Math.min(sx + 1, x0 + scale) - Math.max(sx, x0));
          if (part <= 0) {
            continue;
          }
          area += part;
          if (sx < 0 || sy < 0 || sx >= image.width || sy >= image.height) {
            continue;
          }
          const from = (sy * image.width + sx) * 4;
          const alpha = image.rgba[from + 3] * part;
          sum[0] += image.rgba[from] * alpha;
          sum[1] += image.rgba[from + 1] * alpha;
          sum[2] += image.rgba[from + 2] * alpha;
          sum[3] += alpha;
        }
      }
      const to = (y * size + x) * 4;
      if (sum[3] > 0) {
        rgba[to] = Math.round(sum[0] / sum[3]);
        rgba[to + 1] = Math.round(sum[1] / sum[3]);
        rgba[to + 2] = Math.round(sum[2] / sum[3]);
        rgba[to + 3] = Math.round(sum[3] / area);
      }
    }
  }
  return { width: size, height: size, rgba };
}

export function encodePng({ width, height, rgba }: Image): Buffer {
  const chunk = (type: string, body: Buffer): Buffer => {
    const out = Buffer.alloc(body.length + 12);
    out.writeUInt32BE(body.length, 0);
    out.write(type, 4, 'latin1');
    body.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const lines = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    rgba.copy(
      lines,
      y * (width * 4 + 1) + 1,
      y * width * 4,
      (y + 1) * width * 4,
    );
  }
  return Buffer.concat([
    PNG_SIGNATURE,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(lines)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Small sizes as plain pixels, because some parts of Windows cannot read PNG there */
function encodeBitmap({ width, height, rgba }: Image): Buffer {
  const maskStride = Math.ceil(width / 32) * 4;
  const out = Buffer.alloc(40 + width * height * 4 + maskStride * height);
  out.writeUInt32LE(40, 0);
  out.writeInt32LE(width, 4);
  out.writeInt32LE(height * 2, 8); // the picture and its mask
  out.writeUInt16LE(1, 12);
  out.writeUInt16LE(32, 14);
  for (let y = 0; y < height; y++) {
    const line = height - 1 - y;
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * 4;
      const to = 40 + (line * width + x) * 4;
      out[to] = rgba[from + 2];
      out[to + 1] = rgba[from + 1];
      out[to + 2] = rgba[from];
      out[to + 3] = rgba[from + 3];
      if (rgba[from + 3] === 0) {
        out[40 + width * height * 4 + line * maskStride + (x >> 3)] |=
          0x80 >> (x & 7);
      }
    }
  }
  return out;
}

/** Makes a Windows icon with all usual sizes, without any other program */
export function pngToIco(png: Buffer): Buffer {
  const image = decodePng(png);
  const largest = Math.max(image.width, image.height);
  // Sizes that are much larger than the picture would only be blurry
  const sizes = ICON_SIZES.filter((size) => size <= 48 || size <= largest);
  const pictures = sizes.map((size) =>
    size < 256
      ? encodeBitmap(resize(image, size))
      : encodePng(resize(image, size)),
  );
  const directory = Buffer.alloc(6 + 16 * sizes.length);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(sizes.length, 4);
  let offset = directory.length;
  sizes.forEach((size, i) => {
    const at = 6 + 16 * i;
    directory[at] = size % 256;
    directory[at + 1] = size % 256;
    directory.writeUInt16LE(1, at + 4);
    directory.writeUInt16LE(32, at + 6);
    directory.writeUInt32LE(pictures[i].length, at + 8);
    directory.writeUInt32LE(offset, at + 12);
    offset += pictures[i].length;
  });
  return Buffer.concat([directory, ...pictures]);
}
