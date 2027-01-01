// Build-time images: the moon on a date, and the share images that carry it.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import opentype from 'opentype.js';
import sharp from 'sharp';
import { litSide } from './phase';
import { createShader } from './shade';
import { buildSurface } from './surface';

const SIZE = 1400;
let shader: { pixels: Uint8ClampedArray; light: (phase: number) => void } | undefined;

/** The whole disc on black, 1400 pixels square. */
function moon(phase: number) {
  if (!shader) {
    const pixels = new Uint8ClampedArray(SIZE * SIZE * 4);
    shader = { pixels, light: createShader(buildSurface(SIZE), pixels) };
  }
  shader.light(phase);
  // Copy: sharp reads the buffer later, when another moon may already have been drawn into it.
  return sharp(Buffer.from(shader.pixels), { raw: { width: SIZE, height: SIZE, channels: 4 } }).removeAlpha();
}

export const moonImage = (phase: number, size: number) =>
  moon(phase).resize(size).grayscale().webp({ quality: 80 }).toBuffer();

const require = createRequire(import.meta.url);
const font = (weight: number) => {
  const file = readFileSync(require.resolve(`@fontsource/jost/files/jost-latin-${weight}-normal.woff`));
  return opentype.parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
};
const regular = font(400);
const medium = font(500);

/** Breaks a title into the fewest lines that fit, as even in length as possible. */
function balance(text: string, fits: number, measure: (line: string) => number): string[] {
  const words = text.split(' ');
  // best[i] holds the best way to set the words from i onwards. Each line costs far more than any unevenness.
  const best: { lines: string[]; cost: number }[] = [];
  best[words.length] = { lines: [], cost: 0 };
  for (let i = words.length - 1; i >= 0; i--) {
    best[i] = { lines: [], cost: Infinity };
    for (let end = i + 1; end <= words.length; end++) {
      const line = words.slice(i, end).join(' ');
      const width = measure(line);
      if (width > fits && end > i + 1) break;
      const cost = best[end].cost + 1e9 + (fits - width) ** 2;
      if (cost < best[i].cost) best[i] = { lines: [line, ...best[end].lines], cost };
    }
  }
  return best[0].lines;
}

export async function shareImage(title: string, phase: number): Promise<Buffer> {
  const side = litSide(phase);
  const disc = side === 'full' ? 552 : 888;
  const left = { left: 636, right: 348, full: 612 }[side];
  const top = Math.round(315 - disc / 2);

  const size = title.length < 50 ? 70 : title.length < 72 ? 61 : 50;
  const options = { letterSpacing: -0.028 };
  const lines = balance(title, side === 'right' ? 744 : 528, (line) => regular.getAdvanceWidth(line, size, options));
  const text = lines
    .map((line, i) => {
      const baseline = 630 - 64 - (lines.length - 1 - i) * size * 1.04;
      return regular.getPath(line, 54, baseline, size, options).toPathData(2);
    })
    .join('');
  const name = medium.getPath('Jonathan D. Rhyne', 54, 74, 32).toPathData(2);

  // Tilted like the moon on the site, then trimmed to the part of the disc that lands on the card.
  const tilted = await moon(phase).rotate(-16, { background: '#000' }).toBuffer({ resolveWithObject: true });
  const inset = Math.round((tilted.info.width - SIZE) / 2);
  const square = await sharp(tilted.data, { raw: { ...tilted.info, channels: 3 } })
    .extract({ left: inset, top: inset, width: SIZE, height: SIZE })
    .toBuffer();
  const placed = await sharp(square, { raw: { width: SIZE, height: SIZE, channels: 3 } })
    .resize(disc)
    .extract({
      left: 0,
      top: Math.max(0, -top),
      width: Math.min(disc, 1200 - left),
      height: Math.min(disc, 630),
    })
    .png()
    .toBuffer();

  return sharp({ create: { width: 1200, height: 630, channels: 3, background: '#000' } })
    .composite([
      { input: placed, left, top: Math.max(0, top) },
      {
        input: Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" fill="#fff"><path d="${text}"/><path d="${name}"/></svg>`,
        ),
      },
    ])
    .grayscale()
    .png({ compressionLevel: 9 })
    .toBuffer();
}
