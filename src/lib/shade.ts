/** The moon's surface, one value per pixel of a size × size square. Normals point right (x) and down (y). */
export interface Surface {
  size: number;
  albedo: Float32Array;
  nx: Float32Array;
  ny: Float32Array;
}

/** Range of each channel in the baked texture (see pages/moon/surface.webp.ts). */
export const MAX_ALBEDO = 1.7;
export const MAX_TILT = 0.7;

export const discRadius = (size: number) => size / 2 - 2;

/** Returns a function that lights the surface for a phase and writes opaque grey RGBA pixels into `out`. */
export function createShader({ size, albedo, nx, ny }: Surface, out: Uint8ClampedArray) {
  const R = discRadius(size);
  const pixels: number[] = [];
  for (let i = 0; i < size * size; i++) {
    out[i * 4 + 3] = 255;
    const u = ((i % size) + 0.5 - size / 2) / R;
    const v = (Math.floor(i / size) + 0.5 - size / 2) / R;
    if (u * u + v * v < 1) pixels.push(i);
  }
  const index = Uint32Array.from(pixels);
  const X = new Float32Array(index.length);
  const Z = new Float32Array(index.length);
  const NZ = new Float32Array(index.length);
  const edge = new Float32Array(index.length);
  const grain = new Float32Array(index.length);
  index.forEach((i, k) => {
    const u = ((i % size) + 0.5 - size / 2) / R;
    const v = (Math.floor(i / size) + 0.5 - size / 2) / R;
    X[k] = u;
    Z[k] = Math.sqrt(1 - u * u - v * v);
    NZ[k] = Math.sqrt(Math.max(0, 1 - nx[i] * nx[i] - ny[i] * ny[i]));
    edge[k] = Math.min(1, (1 - Math.sqrt(u * u + v * v)) * R);
    grain[k] = (Math.random() + Math.random() + Math.random() - 1.5) * 15;
  });

  return (phase: number) => {
    const lx = Math.sin(phase * 2 * Math.PI);
    const lz = -Math.cos(phase * 2 * Math.PI);
    const dark = (1 - lz) / 2;
    const earthshine = 15 * dark * dark;
    for (let k = 0; k < index.length; k++) {
      const i = index[k];
      const sun = X[k] * lx + Z[k] * lz;
      const facing = nx[i] * lx + NZ[k] * lz;
      let v = 0;
      if (facing > 0 && sun > -0.06) {
        const fade = sun > 0.06 ? 1 : (sun + 0.06) / 0.12;
        const light = albedo[i] * ((1.15 * facing) / (facing + Z[k] * 0.8 + 0.12) + 0.42 * facing) * fade;
        v = 255 * (1 - Math.exp(-1.75 * light));
        v *= (0.55 + (0.45 * v) / 255) * 1.12;
        v += grain[k] * Math.min(1, v / 60);
      }
      // Earthshine: the faint glow on the dark side of a thin moon.
      v = Math.max(v, 0) + earthshine * albedo[i] * (0.55 + 0.45 * Z[k]) + grain[k] * 0.09 * dark;
      out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = v * edge[k];
    }
  };
}
