import { createShader, MAX_ALBEDO, MAX_TILT, type Surface } from '../lib/shade';

export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Reads the baked surface: three grey squares stacked as albedo, x tilt and y tilt. */
async function loadSurface(): Promise<Surface> {
  const response = await fetch('/moon/surface.webp');
  if (!response.ok) throw new Error(`Moon surface: ${response.status}`);
  const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none' });
  const size = image.width;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = image.height;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, size, image.height);

  const count = size * size;
  const albedo = new Float32Array(count);
  const nx = new Float32Array(count);
  const ny = new Float32Array(count);
  const radius = size / 2 - 2;
  const tilt = (value: number) => (value / 127.5 - 1) * MAX_TILT;
  for (let i = 0; i < count; i++) {
    albedo[i] = (data[i * 4] / 255) * MAX_ALBEDO;
    nx[i] = ((i % size) + 0.5 - size / 2) / radius + tilt(data[(i + count) * 4]);
    ny[i] = (Math.floor(i / size) + 0.5 - size / 2) / radius + tilt(data[(i + 2 * count) * 4]);
  }
  return { size, albedo, nx, ny };
}

/** Draws a moon into the canvas. `show` jumps to a phase, `turn` moves the light there. */
export async function createMoon(canvas: HTMLCanvasElement) {
  const surface = await loadSurface();
  canvas.width = canvas.height = surface.size;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(surface.size, surface.size);
  const light = createShader(surface, image.data);
  let phase = 1;
  let frame = 0;
  let landing = 0;

  const show = (next: number) => {
    cancelAnimationFrame(frame);
    clearTimeout(landing);
    phase = next;
    light(phase);
    context.putImageData(image, 0, 0);
  };

  const turn = (next: number, duration: number) => {
    if (still()) return show(next);
    const from = phase;
    let start = 0;
    const step = (now: number) => {
      start ||= now;
      const t = Math.min(1, (now - start) / duration);
      show(from + (next - from) * (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2));
      if (t === 1) return;
      frame = requestAnimationFrame(step);
      // Browsers pause frames in background tabs, so make sure the light always arrives.
      landing = window.setTimeout(() => show(next), duration + 400);
    };
    cancelAnimationFrame(frame);
    clearTimeout(landing);
    frame = requestAnimationFrame(step);
    landing = window.setTimeout(() => show(next), duration + 400);
  };

  return { show, turn };
}
