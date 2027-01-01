const PHASES: [number, string][] = [
  [0.017, 'New moon'],
  [0.233, 'Waxing crescent'],
  [0.267, 'First quarter'],
  [0.483, 'Waxing gibbous'],
  [0.517, 'Full moon'],
  [0.733, 'Waning gibbous'],
  [0.767, 'Last quarter'],
  [0.983, 'Waning crescent'],
];

/** Position in the lunar cycle at a moment: 0 is new, 0.5 is full, 1 is new again. After Meeus, ch. 48. */
export function phaseAt(date: Date): number {
  const T = (date.getTime() / 86400000 + 2440587.5 - 2451545) / 36525;
  const sin = (deg: number) => Math.sin((deg * Math.PI) / 180);
  const D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T * T;
  const M = 357.5291092 + 35999.0502909 * T;
  const m = 134.9633964 + 477198.8675055 * T + 0.0087414 * T * T;
  const angle =
    D + 6.289 * sin(m) - 2.1 * sin(M) + 1.274 * sin(2 * D - m) + 0.658 * sin(2 * D) + 0.214 * sin(2 * m) + 0.11 * sin(D);
  return (((angle % 360) + 360) % 360) / 360;
}

/** The moon on the evening a post came out: about 9pm US Eastern on its publication date. */
export function phaseOnDate(date: Date): number {
  return phaseAt(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1, 2)));
}

export function describePhase(phase: number): string {
  const name = PHASES.find(([limit]) => phase < limit)?.[1] ?? 'New moon';
  return `${name}, ${Math.round(50 * (1 - Math.cos(2 * Math.PI * phase)))}% lit`;
}

/** Where the lit part of the disc sits, which decides how covers and share images place it. */
export function litSide(phase: number): 'left' | 'right' | 'full' {
  if (phase > 0.29 && phase < 0.72) return 'full';
  return phase >= 0.017 && phase <= 0.29 ? 'right' : 'left';
}
