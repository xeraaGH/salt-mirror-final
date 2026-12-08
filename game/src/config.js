// Salt Mirror Final — shared constants: pitch geometry, kits, formations, difficulty.
// The pitch sits on a white salt flat at dawn. Indigo lines, turquoise brine,
// vermilion against indigo kits: everything is chosen to read at thumbnail size.
export const VIEW = { w: 1280, h: 720 };
export const PITCH = { x: 76, y: 124, w: 1128, h: 500 };
export const GOAL = { mouth: 134, depth: 36, postR: 5 };
export const CENTER = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };

export const TEAMS = [
  {
    id: 'harvest', short: 'HAR', name: 'Indigo Harvesters', dir: 1,
    shirt: '#26348f', shirtDark: '#18225f', trim: '#37e0d4', shorts: '#f4f1e6',
    socks: '#26348f', keeper: '#f2b705',
  },
  {
    id: 'kiln', short: 'KILN', name: 'Vermilion Kiln', dir: -1,
    shirt: '#e63b1e', shirtDark: '#a8230f', trim: '#ffd23f', shorts: '#1c1c22',
    socks: '#e63b1e', keeper: '#12b76a',
  },
];

// 7-a-side: keeper, two backs, two midfielders, two forwards.
// u runs from a team's own goal (0) toward the goal it attacks (1).
export const FORMATION = [
  { role: 'GK', u: 0.035, v: 0.50, name: 'Sora' },
  { role: 'LB', u: 0.20, v: 0.24, name: 'Pell' },
  { role: 'RB', u: 0.20, v: 0.76, name: 'Maro' },
  { role: 'LM', u: 0.44, v: 0.20, name: 'Ilsa' },
  { role: 'RM', u: 0.44, v: 0.80, name: 'Tovin' },
  { role: 'LF', u: 0.68, v: 0.34, name: 'Ade' },
  { role: 'RF', u: 0.68, v: 0.66, name: 'Rune' },
];
export const AWAY_NAMES = ['Vek', 'Ondra', 'Bram', 'Selin', 'Kiro', 'Mina', 'Dask'];
export const SKIN = ['#8d5524', '#c68642', '#e0ac69', '#f1c27d', '#6b3f1d', '#a9713f', '#d9a066'];
export const HAIR = ['#191410', '#3a2415', '#0d0d0d', '#5b3a1e', '#222', '#7a4a21', '#101010'];

export const DIFFICULTY = {
  rookie: { label: 'ROOKIE', aiSpeed: 0.86, aiReact: 0.55, keeper: 0.72, press: 1, shotErr: 46 },
  pro: { label: 'PRO', aiSpeed: 0.97, aiReact: 0.34, keeper: 0.92, press: 2, shotErr: 30 },
  final: { label: 'FINAL', aiSpeed: 1.06, aiReact: 0.22, keeper: 1.12, press: 2, shotErr: 18 },
};

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const len = (x, y) => Math.hypot(x, y) || 1;

// Small seeded RNG so screenshot staging and sim tests are reproducible.
export function makeRng(seed = 1) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export const pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];
