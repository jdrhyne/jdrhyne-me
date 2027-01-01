import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { discRadius, MAX_ALBEDO, MAX_TILT } from '../../lib/shade';
import { buildSurface } from '../../lib/surface';

const SIZE = 960;

/** The moon's surface for the browser to light: albedo, x tilt and y tilt, stacked as three grey squares. */
export const GET: APIRoute = async () => {
  const { albedo, nx, ny } = buildSurface(SIZE);
  const count = SIZE * SIZE;
  const pixels = new Uint8ClampedArray(count * 3);
  const radius = discRadius(SIZE);
  // Tilts are stored relative to a smooth sphere, which keeps them small and precise.
  const tilt = (value: number) => (value / MAX_TILT + 1) * 127.5;
  for (let i = 0; i < count; i++) {
    const u = ((i % SIZE) + 0.5 - SIZE / 2) / radius;
    const v = (Math.floor(i / SIZE) + 0.5 - SIZE / 2) / radius;
    const inside = u * u + v * v < 1;
    pixels[i] = (albedo[i] / MAX_ALBEDO) * 255;
    pixels[i + count] = inside ? tilt(nx[i] - u) : 127.5;
    pixels[i + 2 * count] = inside ? tilt(ny[i] - v) : 127.5;
  }
  const image = await sharp(Buffer.from(pixels.buffer), { raw: { width: SIZE, height: SIZE * 3, channels: 1 } })
    .webp({ quality: 82 })
    .toBuffer();
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/webp' } });
};
