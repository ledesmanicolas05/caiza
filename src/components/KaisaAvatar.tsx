import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useScreenFocused } from '../context/ScreenFocus';
import { useReducedMotion } from '../hooks/useReducedMotion';
import type { KaisaMood } from '../types';

/*
 * Kaisa pixel-art sprites, adapted from the user's hand-drawn designs
 * (neutral, happy, thoughtful, alert, panic, saving) plus animation frames.
 *
 * Every frame is built as a 26×27 character grid: a shared body (BASE) gets
 * eyes, mouth, paws and extras patched in, then is drawn as one <Path> per color (no seams between pixels).
 */

const PALETTE: Record<string, string> = {
  O: '#3E4B3E', // outline (muted green-gray)
  K: '#0D0D10', // fur
  G: '#A9C27F', // inner ear
  C: '#F4F1C1', // eye cream
  E: '#050507', // pupil / spiral ink
  W: '#FFFFFF', // glint
  o: '#E8A15A', // tiny orange speck
  t: '#7FD6C8', // teal sparkle
  T: '#6C979C', // nose
  P: '#EE9DB0', // blush / mouth
  m: '#CFCBB0', // flat mouth line
  Y: '#F3D36A', // yellow sparkle
  B: '#79B4E0', // sweat / "!"
  R: '#D9483B', // red cross
  J: '#2FA84F', // coin gem
  j: '#1C6B33', // coin gem shade
  Q: '#C9A43A', // coin rim
  F: '#1E2620', // badge background
  L: '#2A352D', // badge background ring
};

const SPRITE_W = 26;
const SPRITE_H = 27;

// Body without eyes / mouth (eye area is plain fur).
const BASE = [
  '...OO................OO...',
  '..OKKO..............OKKO..',
  '..OGKKO............OKKGO..',
  '..OGGKKO..........OKKGGO..',
  '.OKGGGKKOOOOOOOOOOKKGGGKO.',
  '.OKGGKKKKKKKKKKKKKKKKGGKO.',
  '.OKKKKKKKKKKKKKKKKKKKKKKO.',
  'OKKKKKKKKKKKKKKKKKKKKKKKKO',
  'OKKKKKKKKKKKKKKKKKKKKKKKKO',
  'OKKKKKKKKKKKKKKKKKKKKKKKKO',
  'OKKKKKKKKKKKKKKKKKKKKKKKKO',
  'OKKKKKKKKKKKKKKKKKKKKKKKKO',
  'OKKKKKKKKKKKKKKKKKKKKKKKKO',
  'OKKKKKKKKKKKKKKKKKKKKKKKKO',
  'OKKKKKKKKKKKKKKKKKKKKKKKKO',
  'OKKKKKKKKKKKKKKKKKKKKKKKKO',
  'OKKKKKKKKKKKKKKKKKKKKKKKKO',
  'OKKKKKKKKKKKTTKKKKKKKKKKKO',
  '.OKKKKKKKKKKKKKKKKKKKKKKO.',
  '..OOKKKKKKKKKKKKKKKKKKOO..',
  '....OKKKKKKKKKKKKKKKKO....',
  '....OKKKKKKKKKKKKKKKKO....',
  '....OKKKKKKKKKKKKKKKKO....',
  '....OKKKKKKKKKKKKKKKKO....',
  '....OKKKKKKOOOOKKKKKKO....',
  '....OKKKKKKO..OKKKKKKO....',
  '....OOOOOOOO..OOOOOOOO....',
];

const HEAD_ROWS = 20; // rows 0–19 are the head (used for the round badge crop)

// ---------- Eyes (9×9, '.' = fur). Left eye at x=2, right at x=15, y=8. ----------

const EYE_NEUTRAL = ['..CCCCC..', '.CEEEEEC.', 'CEWWEEEEC', 'CEWWEEEEC', 'CEEEEEEEC', 'CEEEEEEEC', 'CEoEtEEEC', '.CEEEEEC.', '..CCCCC..'];
const EYE_HAPPY = ['..CCCCC..', '.CEEEEEC.', 'CEWWEEEEC', 'CEWEEEtEC', 'CEEEEtttC', 'CEEEEEtEC', 'CEoEEEEEC', '.CEEEEEC.', '..CCCCC..'];
const EYE_HAPPY_TWINKLE = ['..CCCCC..', '.CEEEEEC.', 'CEWWEEEEC', 'CEWEEEEEC', 'CEEEEEtEC', 'CEEEEEEEC', 'CEoEEEEEC', '.CEEEEEC.', '..CCCCC..'];
const EYE_SAVING = ['..CCCCC..', '.CEEEEEC.', 'CEWWEEEEC', 'CEWWEEWEC', 'CEEEEEEEC', 'CEEEEEEEC', 'CEEoEoEEC', '.CEEEEEC.', '..CCCCC..'];
const EYE_LOOK_UP_RIGHT = ['..CCCCC..', '.CCCEEEC.', 'CCCCEWEEC', 'CCCCEEECC', 'CCCCCCCCC', 'CCCCCCCCC', 'CCCCCCCCC', '.CCCCCCC.', '..CCCCC..'];
const EYE_LOOK_UP_LEFT = ['..CCCCC..', '.CEEECCC.', 'CEEWECCCC', 'CCEEECCCC', 'CCCCCCCCC', 'CCCCCCCCC', 'CCCCCCCCC', '.CCCCCCC.', '..CCCCC..'];
const EYE_ALERT = ['..CCCCC..', '.CCCCCCC.', 'CCCCCCCCC', 'CCCCCCCCC', 'CCCCECCCC', 'CCCCCCCCC', 'CCCCCCCCC', '.CCCCCCC.', '..CCCCC..'];
const EYE_ALERT_SHRINK = ['..CCCCC..', '.CCCCCCC.', 'CCCCCCCCC', 'CCCCCCCCC', 'CCCCCCCCC', 'CCCCCCCCC', 'CCCCCCCCC', '.CCCCCCC.', '..CCCCC..'];
const EYE_SPIRAL_A = ['..CCCCC..', '.CEEEEEC.', 'CECCCCCEC', 'CECEEECEC', 'CECECECEC', 'CECECCCEC', 'CECEEEEEC', '.CCCCCCC.', '..CCCCC..'];
// Same spiral turned a quarter, so alternating frames look like it spins.
const EYE_SPIRAL_B = ['..CCCCC..', '.CEEEEEC.', 'CECCCCCEC', 'CECEEECEC', 'CECECECEC', 'CECCCECEC', 'CEEEEECEC', '.CCCCCCC.', '..CCCCC..'];
const EYE_CLOSED = ['.........', '.........', '.........', '..CCCCC..', '.C.....C.', 'C.......C', '.........', '.........', '.........'];

// ---------- Mouths (4×1 at x=11, y=18) ----------
const MOUTH: Record<string, string> = {
  none: 'KKKK',
  small: 'KPPK',
  open: 'PPPP',
  flat: 'KmmK',
};

type Patch = { x: number; y: number; rows: string[] };

interface Frame {
  eyes: string[];
  mouth: keyof typeof MOUTH;
  blush?: boolean;
  patches?: Patch[]; // drawn on the sprite (may go outside it: extras)
  dx?: number; // whole-sprite offset (shake / bob)
  dy?: number;
}

// Paws raised to the chin (thinking pose), rows 19–22.
const PAWS_THINKING: Patch = { x: 9, y: 19, rows: ['KOOKKOOK', 'OKKOOKKO', 'OKKOOKKO', 'OKKOOKKO'] };
// Paws holding a little green coin on the chest.
const coin = (shine: number): Patch => ({
  x: 9,
  y: 19,
  rows: [
    'KKOQQOKK',
    'KOQJJQOK',
    shine === 0 ? 'OKQWJQKO' : shine === 1 ? 'OKQJWQKO' : 'OKQJJQKO',
    'OKQjjQKO',
    'KOKQQKOK',
  ],
});

const SPARKLE_BIG = ['..Y..', '..Y..', 'YYYYY', '..Y..', '..Y..'];
const SPARKLE_SMALL = ['.Y.', 'YYY', '.Y.'];

/** Animation frames per mood. Each frame lasts one tick (~180 ms). */
const FRAMES: Record<KaisaMood, Frame[]> = {
  neutral: [
    ...Array(6).fill({ eyes: EYE_NEUTRAL, mouth: 'none' }),
    ...Array(6).fill({ eyes: EYE_NEUTRAL, mouth: 'none', dy: 1 }),
  ],
  happy: [
    { eyes: EYE_HAPPY, mouth: 'small', blush: true, patches: [{ x: -3, y: 1, rows: SPARKLE_SMALL }, { x: 6, y: -2, rows: ['Y'] }] },
    { eyes: EYE_HAPPY, mouth: 'small', blush: true, patches: [{ x: -3, y: 1, rows: SPARKLE_SMALL }, { x: 6, y: -2, rows: ['Y'] }], dy: -1 },
    { eyes: EYE_HAPPY_TWINKLE, mouth: 'small', blush: true, patches: [{ x: -2, y: 2, rows: ['Y'] }, { x: 5, y: -3, rows: SPARKLE_SMALL }], dy: -1 },
    { eyes: EYE_HAPPY_TWINKLE, mouth: 'small', blush: true, patches: [{ x: -2, y: 2, rows: ['Y'] }, { x: 5, y: -3, rows: SPARKLE_SMALL }] },
  ],
  thoughtful: [
    ...Array(5).fill({ eyes: EYE_LOOK_UP_RIGHT, mouth: 'flat', patches: [PAWS_THINKING, { x: 23, y: -2, rows: SPARKLE_BIG }] }),
    { eyes: EYE_LOOK_UP_RIGHT, mouth: 'flat', patches: [PAWS_THINKING, { x: 24, y: -1, rows: SPARKLE_SMALL }] },
    ...Array(5).fill({ eyes: EYE_LOOK_UP_LEFT, mouth: 'flat', patches: [PAWS_THINKING, { x: 23, y: -2, rows: SPARKLE_BIG }] }),
    { eyes: EYE_LOOK_UP_LEFT, mouth: 'flat', patches: [PAWS_THINKING, { x: 24, y: -1, rows: SPARKLE_SMALL }] },
  ],
  alert: [
    { eyes: EYE_ALERT, mouth: 'small', patches: [{ x: 25, y: 0, rows: ['B', 'B', 'B', '.', 'B'] }, { x: 24, y: 6, rows: ['.R.', 'RRR', '.R.'] }] },
    { eyes: EYE_ALERT, mouth: 'small', patches: [{ x: 25, y: 0, rows: ['B', 'B', 'B', '.', 'B'] }, { x: 24, y: 6, rows: ['.R.', 'RRR', '.R.'] }], dx: 1 },
    { eyes: EYE_ALERT_SHRINK, mouth: 'small', patches: [{ x: 24, y: 6, rows: ['.R.', 'RRR', '.R.'] }] },
    { eyes: EYE_ALERT, mouth: 'small', patches: [{ x: 25, y: 0, rows: ['B', 'B', 'B', '.', 'B'] }], dx: -1 },
  ],
  panic: [
    { eyes: EYE_SPIRAL_A, mouth: 'open', patches: [{ x: 8, y: 6, rows: ['B'] }, { x: 18, y: 7, rows: ['B'] }, { x: 3, y: 17, rows: ['B'] }, { x: 22, y: 16, rows: ['B'] }], dx: 1 },
    { eyes: EYE_SPIRAL_B, mouth: 'open', patches: [{ x: 8, y: 7, rows: ['B'] }, { x: 18, y: 8, rows: ['B'] }, { x: 3, y: 18, rows: ['B'] }, { x: 22, y: 17, rows: ['B'] }], dx: -1 },
    { eyes: EYE_SPIRAL_A, mouth: 'open', patches: [{ x: 7, y: 5, rows: ['B'] }, { x: 19, y: 6, rows: ['B'] }, { x: 3, y: 16, rows: ['B'] }, { x: 22, y: 18, rows: ['B'] }], dx: 1 },
    { eyes: EYE_SPIRAL_B, mouth: 'open', patches: [{ x: 7, y: 6, rows: ['B'] }, { x: 19, y: 7, rows: ['B'] }, { x: 3, y: 17, rows: ['B'] }, { x: 22, y: 16, rows: ['B'] }], dx: -1 },
  ],
  saving: [
    { eyes: EYE_SAVING, mouth: 'small', patches: [coin(0)] },
    { eyes: EYE_SAVING, mouth: 'small', patches: [coin(1)] },
    { eyes: EYE_SAVING, mouth: 'small', patches: [coin(2)], dy: -1 },
    { eyes: EYE_SAVING, mouth: 'small', patches: [coin(2)], dy: -1 },
  ],
};

/** Moods that blink now and then (panic's spirals don't). */
const BLINKS: Record<KaisaMood, boolean> = { neutral: true, happy: true, thoughtful: true, alert: false, panic: false, saving: true };

function renderFrame(frame: Frame, blink: boolean): { grid: string[][]; extras: { x: number; y: number; c: string }[] } {
  const g = BASE.map((r) => r.split(''));
  const extras: { x: number; y: number; c: string }[] = [];
  const put = (x: number, y: number, c: string) => {
    if (c === '.') return;
    if (y >= 0 && y < SPRITE_H && x >= 0 && x < SPRITE_W && BASE[y][x] !== '.') g[y][x] = c;
    else extras.push({ x, y, c });
  };
  const apply = ({ x, y, rows }: Patch) => rows.forEach((row, dy) => row.split('').forEach((c, dx) => put(x + dx, y + dy, c)));

  const eyes = blink ? EYE_CLOSED : frame.eyes;
  apply({ x: 2, y: 8, rows: eyes });
  apply({ x: 15, y: 8, rows: eyes });
  apply({ x: 11, y: 18, rows: [MOUTH[frame.mouth]] });
  if (frame.blush) {
    apply({ x: 2, y: 16, rows: ['PP'] });
    apply({ x: 22, y: 16, rows: ['PP'] });
  }
  frame.patches?.forEach(apply);
  // '.' inside an eye pattern means fur: restore it.
  for (let y = 0; y < SPRITE_H; y++) for (let x = 0; x < SPRITE_W; x++) if (g[y][x] === '.' && BASE[y][x] !== '.') g[y][x] = 'K';
  return { grid: g, extras };
}

interface Run {
  x: number;
  y: number;
  w: number;
  c: string;
}

function gridRuns(g: string[][], ox: number, oy: number, maxRows = g.length): Run[] {
  const runs: Run[] = [];
  for (let y = 0; y < Math.min(maxRows, g.length); y++) {
    const row = g[y];
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      let w = 1;
      while (x + w < row.length && row[x + w] === c) w++;
      if (c !== '.') runs.push({ x: x + ox, y: y + oy, w, c: PALETTE[c] });
      x += w;
    }
  }
  return runs;
}

function badgeRuns(size: number): Run[] {
  const g: string[][] = [];
  const c = (size - 1) / 2;
  for (let y = 0; y < size; y++) {
    g.push([]);
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - c, y - c);
      g[y].push(d <= size / 2 - 0.4 ? (d >= size / 2 - 1.6 ? 'L' : 'F') : '.');
    }
  }
  return gridRuns(g, 0, 0);
}

/** First frame of a mood as colored pixels (sprite coordinates; sparkles may fall outside). Used to render app icons. */
export function kaisaStillPixels(mood: KaisaMood): { x: number; y: number; color: string }[] {
  const { grid, extras } = renderFrame(FRAMES[mood][0], false);
  const pixels: { x: number; y: number; color: string }[] = [];
  grid.forEach((row, y) => row.forEach((c, x) => c !== '.' && pixels.push({ x, y, color: PALETTE[c] })));
  extras.forEach((e) => pixels.push({ x: e.x, y: e.y, color: PALETTE[e.c] }));
  return pixels;
}

const FULL_CANVAS = 32; // full body with room for sparkles around
const BADGE_CANVAS = 30; // round head-only badge
/** One path per color: adjacent pixels of a color fill as a single shape, so no hairline seams. */
function toPaths(runs: Run[]): { c: string; d: string }[] {
  const byColor = new Map<string, string[]>();
  for (const r of runs) {
    const parts = byColor.get(r.c) ?? [];
    parts.push('M' + r.x + ' ' + r.y + 'h' + r.w + 'v1h-' + r.w + 'z');
    byColor.set(r.c, parts);
  }
  return [...byColor].map(([c, parts]) => ({ c, d: parts.join('') }));
}

const BADGE_PATHS = toPaths(badgeRuns(BADGE_CANVAS));

const TICK_MS = 180;
// Shared clock so every Kaisa on screen animates in sync with a single interval.
let tick = 0;
const listeners = new Set<(t: number) => void>();
let timer: ReturnType<typeof setInterval> | null = null;
function subscribe(fn: (t: number) => void) {
  listeners.add(fn);
  if (!timer) {
    timer = setInterval(() => {
      tick++;
      listeners.forEach((l) => l(tick));
    }, TICK_MS);
  }
  return () => {
    listeners.delete(fn);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

/**
 * Kaisa in pixel art.
 * - `variant="full"` shows the whole sitting cat; `"badge"` crops the head into a round badge
 *   (default for small sizes, like the 56px reference).
 */
export function KaisaAvatar({
  mood,
  size = 64,
  animated = true,
  withBackground = true,
  variant,
}: {
  mood: KaisaMood;
  size?: number;
  animated?: boolean;
  withBackground?: boolean;
  variant?: 'full' | 'badge';
}) {
  const [t, setT] = useState(0);
  // Only tick while the screen is visible: background tabs stay still (and save battery).
  const focused = useScreenFocused();
  const reducedMotion = useReducedMotion();
  const live = animated && focused && !reducedMotion;
  useEffect(() => (live ? subscribe(setT) : undefined), [live]);

  const kind = variant ?? (size < 72 ? 'badge' : 'full');
  const frames = FRAMES[mood];
  const frame = frames[t % frames.length];
  // Blink for one tick roughly every 4 seconds (offset so it doesn't land on frame changes).
  const blink = live && BLINKS[mood] && t % 22 === 21;

  const runs = useMemo(() => {
    const { grid, extras } = renderFrame(frame, blink);
    const dx = frame.dx ?? 0;
    const dy = frame.dy ?? 0;
    if (kind === 'badge') {
      // Head only, centred in the badge; extras are skipped at this size.
      return gridRuns(grid, 2 + dx, 6 + Math.max(0, dy), HEAD_ROWS);
    }
    const ox = 3 + dx;
    const oy = 4 + dy;
    return [
      ...gridRuns(grid, ox, oy),
      ...extras.map((e) => ({ x: e.x + ox, y: e.y + oy, w: 1, c: PALETTE[e.c] })),
    ];
  }, [frame, blink, kind]);

  const canvas = kind === 'badge' ? BADGE_CANVAS : FULL_CANVAS;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${canvas} ${canvas}`}>
        {kind === 'badge' && withBackground && BADGE_PATHS.map((p) => <Path key={`b${p.c}`} d={p.d} fill={p.c} />)}
        {toPaths(runs).map((p) => (
          <Path key={p.c} d={p.d} fill={p.c} />
        ))}
      </Svg>
    </View>
  );
}
