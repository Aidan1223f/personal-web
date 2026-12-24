// The sides of the player: panels that wrap all the way round the edge, so it stays solid when
// you turn it side on. Lengths are in --u, the player's own unit.

import type { CSSProperties } from 'react';

const WIDTH = 504;
const HEIGHT = 843;
const CORNER = 54;
/** Panels around each corner. */
const CORNER_STEPS = 7;

/** What the polished steel shell reflects, from the seam round to the back: [how far round, grey]. */
const STEEL: [number, number][] = [[0, 120], [0.06, 235], [0.16, 255], [0.24, 205], [0.3, 78], [0.37, 44], [0.45, 120], [0.56, 226], [0.68, 250], [0.8, 176], [0.9, 150], [1, 205]];

function steel(at: number) {
  const i = Math.max(1, STEEL.findIndex(([stop]) => stop >= at));
  const [a, from] = STEEL[i - 1];
  const [b, to] = STEEL[i];
  return from + ((to - from) * (at - a)) / (b - a);
}

/** One spot on the way from front to back: depth, how far in from the outline, and its shade. */
type Spot = { z: number; inset: number; grey: number };

const LIP: Spot[] = Array.from({ length: 5 }, (_, i) => {
  const a = (i / 4) * (Math.PI / 2);
  return { z: 26 + 5.4 * Math.cos(a), inset: 6 * (1 - Math.sin(a)), grey: 250 - i * 11 };
});
const SEAM: Spot[] = [
  { z: 26, inset: 0, grey: 205 },
  { z: 22.4, inset: 0, grey: 192 },
  { z: 22.2, inset: 0, grey: 40 },
  { z: 20, inset: 0, grey: 40 },
];
const SHELL: Spot[] = Array.from({ length: 41 }, (_, i) => {
  const a = (i / 40) * (Math.PI / 2);
  return { z: 19.8 - 51.2 * Math.sin(a), inset: 16 * Math.pow(1 - Math.cos(a), 2), grey: steel(i / 40) };
});

/** Front to back, cut where the surface bends enough to need its own panel. */
const BANDS: Spot[][] = [
  LIP.slice(0, 3),
  LIP.slice(2),
  [...SEAM, ...SHELL.slice(0, 19)],
  SHELL.slice(18, 25),
  SHELL.slice(24, 30),
  SHELL.slice(29, 35),
  SHELL.slice(34),
];

const u = (n: number) => `calc(var(--u) * ${n.toFixed(3)})`;

/** Light falls from the top: highlights up there, shadow underneath. */
function light(y: number) {
  const at = y / HEIGHT + 0.5;
  if (at < 0.16) return `rgba(255, 255, 255, ${(0.6 * (1 - at / 0.16)).toFixed(3)})`;
  if (at < 0.58) return 'rgba(18, 20, 28, 0)';
  return `rgba(18, 20, 28, ${(0.5 * Math.pow((at - 0.58) / 0.42, 1.3)).toFixed(3)})`;
}

function panel(band: Spot[], x: number, y: number, angle: number, length: number): CSSProperties {
  const first = band[0];
  const last = band[band.length - 1];
  const dz = last.z - first.z;
  const di = last.inset - first.inset;
  const depth = Math.hypot(dz, di);
  const metal = band.map(({ z, grey }) => {
    const g = Math.round(grey);
    return `rgb(${g} ${g + 1} ${g + 3}) ${(((z - first.z) / dz) * 100).toFixed(1)}%`;
  });
  // Up the long sides the light changes from top to bottom. Everywhere else it's one tone.
  const steps = length > HEIGHT / 2 ? 12 : 0;
  const top = Array.from({ length: steps + 1 }, (_, i) => {
    const along = steps ? (i / steps - 0.5) * length : 0;
    return light(y + along * Math.sin(angle));
  });
  // Neighbours overlap a touch so no hairline shows between them.
  const width = length + 0.8;
  const height = depth + 0.5;
  return {
    width: u(width),
    height: u(height),
    marginLeft: u(-width / 2),
    marginTop: u(-height / 2),
    transform: `translate3d(${u(x)}, ${u(y)}, ${u((first.z + last.z) / 2)}) rotateZ(${angle}rad) rotateX(${Math.atan2(dz, di)}rad)`,
    background: `linear-gradient(90deg, ${top.length > 1 ? top.join(', ') : `${top[0]}, ${top[0]}`}), linear-gradient(${metal.join(', ')})`,
  };
}

export const PANELS: CSSProperties[] = BANDS.flatMap((band) => {
  const inset = (band[0].inset + band[band.length - 1].inset) / 2;
  const straightX = WIDTH - CORNER * 2;
  const straightY = HEIGHT - CORNER * 2;
  const radius = CORNER - inset;
  const step = Math.PI / 2 / CORNER_STEPS;
  return [0, 1, 2, 3].flatMap((side) => {
    const angle = (side * Math.PI) / 2;
    const out = { x: Math.round(Math.sin(angle)), y: -Math.round(Math.cos(angle)) };
    const flat = panel(band, out.x * (WIDTH / 2 - inset), out.y * (HEIGHT / 2 - inset), angle, side % 2 ? straightY : straightX);
    // Then the corner clockwise from this side.
    const cornerX = (side < 2 ? 1 : -1) * (straightX / 2);
    const cornerY = (side === 0 || side === 3 ? -1 : 1) * (straightY / 2);
    const corner = Array.from({ length: CORNER_STEPS }, (_, i) => {
      const a = angle + (i + 0.5) * step;
      return panel(band, cornerX + Math.sin(a) * radius, cornerY - Math.cos(a) * radius, a, 2 * radius * Math.tan(step / 2));
    });
    return [flat, ...corner];
  });
});
