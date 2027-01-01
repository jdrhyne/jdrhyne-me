import { discRadius, type Surface } from './shade';

// The near side's real seas: longitude, latitude and radius in degrees, east to the right.
const SEAS = [
  [-16, 34, 18], [18, 28, 11], [31, 8, 12], [24, 2, 8], [59, 17, 8], [51, -6, 10], [53, -15, 6], [35, -15, 6],
  [-17, -20, 11], [-39, -24, 7], [-57, 20, 17], [-55, 4, 15], [-44, 38, 10], [-42, -4, 9], [-23, -10, 7],
  [-30, 6, 9], [4, 13, 5], [-28, 57, 5], [-10, 59, 5], [8, 57, 5], [26, 55, 5], [-68, -5, 4],
];
// Tycho, Copernicus, Kepler and Aristarchus: longitude, latitude, ray length, brightness.
const RAYS = [[-11, -43, 1.15, 0.3], [-20, 10, 0.42, 0.26], [-38, 8, 0.26, 0.22], [-47, 24, 0.16, 0.34]];

const RAD = Math.PI / 180;
const onSphere = (lon: number, lat: number) => [
  Math.cos(lat * RAD) * Math.sin(lon * RAD),
  -Math.sin(lat * RAD),
  Math.cos(lat * RAD) * Math.cos(lon * RAD),
];
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Builds the surface. Takes about a second, so it only runs at build time. The same size always gives the same moon. */
export function buildSurface(size: number): Surface {
  let seed = 1969;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  const R = discRadius(size);
  const c = size / 2;
  const count = size * size;
  const px = new Float32Array(count);
  const py = new Float32Array(count);
  const pz = new Float32Array(count);
  const height = new Float32Array(count);
  const albedo = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    px[i] = ((i % size) + 0.5 - c) / R;
    py[i] = (Math.floor(i / size) + 0.5 - c) / R;
    const q = 1 - px[i] * px[i] - py[i] * py[i];
    pz[i] = q > 0 ? Math.sqrt(q) : -1;
  }

  const lattice = new Float32Array(32 ** 3).map(random);
  const at = (x: number, y: number, z: number) => lattice[((x & 31) * 32 + (y & 31)) * 32 + (z & 31)];
  const mix = (p: number, q: number, t: number) => p + (q - p) * t;
  const noise = (x: number, y: number, z: number) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    const a = smooth(x - X), b = smooth(y - Y), d = smooth(z - Z);
    return mix(
      mix(mix(at(X, Y, Z), at(X + 1, Y, Z), a), mix(at(X, Y + 1, Z), at(X + 1, Y + 1, Z), a), b),
      mix(mix(at(X, Y, Z + 1), at(X + 1, Y, Z + 1), a), mix(at(X, Y + 1, Z + 1), at(X + 1, Y + 1, Z + 1), a), b),
      d,
    );
  };

  const seas = SEAS.map(([lon, lat, r]) => [...onSphere(lon, lat), r * RAD]);
  const rays = RAYS.map(([lon, lat, r, v]) => [...onSphere(lon, lat), r, v]);
  const seaAt = (x: number, y: number, z: number, jitter: number) => {
    let m = 0;
    for (const [sx, sy, sz, r] of seas) {
      const t = ((x - sx) ** 2 + (y - sy) ** 2 + (z - sz) ** 2) / (r * r);
      if (t < 6) m += Math.exp(-0.8 * t * Math.sqrt(t));
    }
    return smooth(Math.min(1, Math.max(0, (m + jitter - 0.2) / 0.62)));
  };

  for (let i = 0; i < count; i++) {
    if (pz[i] < 0) continue;
    const x = px[i] + 7.3, y = py[i] + 3.1, z = pz[i] + 5.7;
    const mid = noise(x * 6, y * 6, z * 6) * 0.6 + noise(x * 14, y * 14, z * 14) * 0.4;
    const fine = noise(x * 26, y * 26, z * 26) * 0.55 + noise(x * 58, y * 58, z * 58) * 0.45;
    const wide = noise(x * 2.6, y * 2.6, z * 2.6);
    // Irregular coastlines: push the sample point around before asking how deep into a sea it is.
    const warp = (k: number) =>
      (noise(x * 4.5 + k, y * 4.5, z * 4.5 + k) - 0.5) * 0.2 +
      (noise(x * 11 + k, y * 11 + k, z * 11) - 0.5) * 0.13 +
      (noise(x * 27, y * 27 + k, z * 27 + k) - 0.5) * 0.06;
    const sea = seaAt(px[i] + warp(3.7), py[i] + warp(11.3), pz[i], (mid - 0.5) * 0.8 + (fine - 0.5) * 0.5);

    let v =
      0.86 + (mid - 0.5) * 0.26 + (wide - 0.5) * 0.16 + (fine - 0.5) * 0.16 -
      sea * (0.4 + (mid - 0.5) * 0.2 + (wide - 0.5) * 0.28);
    for (const [rx, ry, rz, length, brightness] of rays) {
      const a = px[i] - rx, b = py[i] - ry;
      const t = Math.sqrt(a * a + b * b + (pz[i] - rz) ** 2);
      if (t > length) continue;
      const o = 1 / (Math.sqrt(a * a + b * b) + 1e-4);
      const streak =
        noise(a * o * 3.5 + 9, b * o * 3.5 + 9, length * 30) * noise(a * o * 9 + 15, b * o * 9 + 15, length * 50);
      v +=
        brightness * (1 - t / length) *
        (Math.min(1, streak * streak * 7) * (0.6 + fine * 0.6) + Math.max(0, 1 - t / (length * 0.16)) * 0.8);
    }
    albedo[i] = v;
    height[i] = (fine - 0.5) * 0.0075 * (1 - sea * 0.8) + (mid - 0.5) * 0.016 * (1 - sea * 0.85) - sea * 0.004;
  }

  // Craters, mostly on the highlands.
  for (let k = 0; k < 5200; k++) {
    const r = Math.min(0.1, 0.0052 * Math.pow(1 - random() * 0.9992, -0.47));
    const a = random() * 2 * Math.PI;
    const cz = random();
    const cx = Math.sqrt(1 - cz * cz) * Math.cos(a);
    const cy = Math.sqrt(1 - cz * cz) * Math.sin(a);
    if (random() < 0.86 * seaAt(cx, cy, cz, 0)) continue;
    const fresh = random() < 0.05 ? 0.22 : 0;
    const depth = r * (0.07 + 0.09 * random());
    const clamp = (v: number) => Math.min(size - 1, Math.max(0, Math.round(v)));
    const reach = r * 1.7;
    for (let y = clamp((cy - reach) * R + c); y <= clamp((cy + reach) * R + c); y++) {
      for (let x = clamp((cx - reach) * R + c); x <= clamp((cx + reach) * R + c); x++) {
        const i = y * size + x;
        if (pz[i] < 0) continue;
        const t = Math.sqrt((px[i] - cx) ** 2 + (py[i] - cy) ** 2 + (pz[i] - cz) ** 2) / r;
        if (t > 1.7) continue;
        height[i] += t < 1 ? depth * Math.max(-0.75, 1.25 * t * t - 1) : depth * 0.25 * ((1.7 - t) / 0.7) ** 2;
        albedo[i] += fresh * Math.max(0, 1 - t / 1.7);
      }
    }
  }

  const nx = new Float32Array(count);
  const ny = new Float32Array(count);
  for (let i = size; i < count - size; i++) {
    if (pz[i] < 0) continue;
    const inside = pz[i - 1] > 0 && pz[i + 1] > 0 && pz[i - size] > 0 && pz[i + size] > 0;
    const k = inside ? R * 0.5 * Math.min(1, pz[i] * 2.2) : 0;
    const a = px[i] - (height[i + 1] - height[i - 1]) * k;
    const b = py[i] - (height[i + size] - height[i - size]) * k;
    const m = 1 / Math.sqrt(a * a + b * b + pz[i] * pz[i]);
    nx[i] = a * m;
    ny[i] = b * m;
  }
  return { size, albedo, nx, ny };
}
