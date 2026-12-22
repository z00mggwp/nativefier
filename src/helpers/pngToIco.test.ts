import { deflateSync } from 'zlib';

import { decodePng, encodePng, pngToIco } from './pngToIco';

function picture(width: number, height: number): Buffer {
  const rgba = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    rgba.set([(i * 7) % 256, (i * 3) % 256, i % 256, i % 5 ? 255 : 0], i * 4);
  }
  return rgba;
}

describe('pngToIco', () => {
  test('what is written can be read again', () => {
    const rgba = picture(37, 21);
    const image = decodePng(encodePng({ width: 37, height: 21, rgba }));
    expect(image.width).toBe(37);
    expect(image.height).toBe(21);
    expect(image.rgba.equals(rgba)).toBe(true);
  });

  test('all filters and a palette are understood', () => {
    // 2 colors with 1 bit per pixel, the second one is half transparent
    const chunk = (type: string, body: number[] | Buffer): Buffer => {
      const out = Buffer.alloc(body.length + 12);
      out.writeUInt32BE(body.length, 0);
      out.write(type, 4, 'latin1');
      out.set(body, 8);
      return out;
    };
    const png = (
      type: number,
      depth: number,
      w: number,
      lines: number[][],
    ): Buffer =>
      Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        chunk('IHDR', [
          0,
          0,
          0,
          w,
          0,
          0,
          0,
          lines.length,
          depth,
          type,
          0,
          0,
          0,
        ]),
        chunk('PLTE', [255, 0, 0, 0, 0, 255]),
        type === 3 ? chunk('tRNS', [255, 128]) : Buffer.alloc(0),
        chunk('IDAT', deflateSync(Buffer.from(lines.flat()))),
        chunk('IEND', []),
      ]);
    const small = decodePng(png(3, 1, 2, [[0, 0b01000000]]));
    expect([...small.rgba]).toEqual([255, 0, 0, 255, 0, 0, 255, 128]);

    // Gray lines: 10 20 / +5 of the line above / average / Paeth
    const gray = decodePng(
      png(0, 8, 2, [
        [1, 10, 10],
        [2, 5, 5],
        [3, 8, 6],
        [4, 1, 1],
      ]),
    );
    const first = [...gray.rgba].filter((_, i) => i % 4 === 0);
    expect(first).toEqual([10, 20, 15, 25, 15, 26, 16, 27]);
  });

  test('the icon has the usual sizes, and nothing blown up', () => {
    const count = (size: number): number =>
      pngToIco(
        encodePng({ width: size, height: size, rgba: picture(size, size) }),
      ).readUInt16LE(4);
    expect(count(512)).toBe(7);
    expect(count(64)).toBe(5);
    expect(count(16)).toBe(4);
  });

  test('every entry points to a picture in the file', () => {
    const ico = pngToIco(
      encodePng({ width: 300, height: 200, rgba: picture(300, 200) }),
    );
    for (let i = 0; i < ico.readUInt16LE(4); i++) {
      const at = 6 + 16 * i;
      const size = ico[at] || 256;
      const from = ico.readUInt32LE(at + 12);
      expect(from + ico.readUInt32LE(at + 8)).toBeLessThanOrEqual(ico.length);
      if (size === 256) {
        const image = decodePng(ico.subarray(from));
        expect(image.width).toBe(256);
        expect(image.rgba[3]).toBe(0); // not square, so there is an empty border
      } else {
        expect(ico.readInt32LE(from + 4)).toBe(size);
        expect(ico.readInt32LE(from + 8)).toBe(size * 2);
      }
    }
  });

  test('other files are refused', () => {
    expect(() => pngToIco(Buffer.from('GIF89a'))).toThrow('Not a PNG file');
  });
});
