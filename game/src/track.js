// track.js — the Senja circuit: a Catmull-Rom spline through TRACK_POINTS,
// sampled into a dense polyline with an arc-length table. All race logic
// (lap progress, racing line, curvature) reads from this module.

import { CONFIG, TRACK_POINTS, LAKE } from './config.js';

const SAMPLES_PER_SEGMENT = 48;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < SAMPLES_PER_SEGMENT; k++) {
      samples.push(catmullRom(p0, p1, p2, p3, k / SAMPLES_PER_SEGMENT));
    }
  }
  return samples;
}

const SAMPLES = buildSamples();
const COUNT = SAMPLES.length;

// Cumulative arc length at each sample.
const CUM = new Float64Array(COUNT + 1);
for (let i = 0; i < COUNT; i++) {
  const a = SAMPLES[i];
  const b = SAMPLES[(i + 1) % COUNT];
  CUM[i + 1] = CUM[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
}
export const TRACK_LENGTH = CUM[COUNT];

// Curvature at each sample (signed turn rate, smoothed over a window).
const CURV = new Float64Array(COUNT);
for (let i = 0; i < COUNT; i++) {
  const a = SAMPLES[(i - 6 + COUNT) % COUNT];
  const b = SAMPLES[i];
  const c = SAMPLES[(i + 6) % COUNT];
  const v1 = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const v2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
  let d = v2 - v1;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  CURV[i] = d;
}

function wrapIndex(i) {
  return ((i % COUNT) + COUNT) % COUNT;
}

function wrapDist(s) {
  let v = s % TRACK_LENGTH;
  if (v < 0) v += TRACK_LENGTH;
  return v;
}

/** Point on the centreline at arc distance s (px along the lap). */
export function pointAt(s) {
  const d = wrapDist(s);
  let lo = 0;
  let hi = COUNT;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (CUM[mid] <= d) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.max(0, lo - 1);
  const segLen = CUM[i + 1] - CUM[i] || 1;
  const t = (d - CUM[i]) / segLen;
  const a = SAMPLES[i];
  const b = SAMPLES[(i + 1) % COUNT];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, i];
}

/** Heading (radians) of the centreline at arc distance s. */
export function tangentAt(s) {
  const [, , i] = pointAt(s);
  const a = SAMPLES[i];
  const b = SAMPLES[(i + 1) % COUNT];
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

/** Signed curvature near arc distance s (radians of turn per sample step). */
export function curvatureAt(s) {
  const [, , i] = pointAt(s);
  return CURV[i];
}

/** Signed lateral offset of (x, y) from the centreline near hint s. */
export function lateralOffset(x, y, hintS) {
  const [, , i] = pointAt(hintS);
  const a = SAMPLES[i];
  const b = SAMPLES[(i + 1) % COUNT];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  // Cross product: positive = left of travel direction.
  return ((x - a[0]) * dy - (y - a[1]) * dx) / len;
}

/**
 * Nearest arc distance to (x, y), searching a window around hintS.
 * Returns { s, dist, lateral } where dist is the absolute distance to
 * the centreline and lateral is signed. Cars keep their previous s as
 * the hint, so this is cheap and stable.
 */
export function nearestS(x, y, hintS) {
  const hint = wrapDist(hintS);
  const [, , hintI] = pointAt(hint);
  let best = Infinity;
  let bestI = hintI;
  const WINDOW = 90;
  for (let k = -WINDOW; k <= WINDOW; k++) {
    const i = wrapIndex(hintI + k);
    const p = SAMPLES[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < best) {
      best = d;
      bestI = i;
    }
  }
  // Refine between bestI and bestI+1.
  const a = SAMPLES[bestI];
  const b = SAMPLES[wrapIndex(bestI + 1)];
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const ab2 = abx * abx + aby * aby || 1;
  let t = ((x - a[0]) * abx + (y - a[1]) * aby) / ab2;
  t = Math.max(0, Math.min(1, t));
  const s = wrapDist(CUM[bestI] + t * (CUM[bestI + 1] - CUM[bestI]));
  const px = a[0] + abx * t;
  const py = a[1] + aby * t;
  const lat = lateralOffset(x, y, s);
  return { s, dist: Math.hypot(x - px, y - py), lateral: lat };
}

/** True when (x, y) is on the asphalt (inside the track edges). */
export function onTrack(x, y, hintS) {
  return nearestS(x, y, hintS).dist <= CONFIG.halfWidth;
}

/** True when (x, y) is inside the lake ellipse (infield water). */
export function inLake(x, y) {
  const dx = (x - LAKE.x) / LAKE.rx;
  const dy = (y - LAKE.y) / LAKE.ry;
  return dx * dx + dy * dy < 1;
}

/** Start/finish line sits on the top straight, at arc distance 0. */
export const START_S = 0;

export function startPose(slot) {
  // Grid: 2 columns x 4 rows just past the line, player starts last (slot 7).
  // Cars sit ahead of the line so the first crossing ends lap 1.
  const row = Math.floor(slot / 2);
  const col = slot % 2;
  const s = 26 + row * 44;
  const lat = col === 0 ? -26 : 26;
  const [cx, cy] = pointAt(s);
  const heading = tangentAt(s);
  const nx = Math.cos(heading + Math.PI / 2);
  const ny = Math.sin(heading + Math.PI / 2);
  return { x: cx + nx * lat, y: cy + ny * lat, angle: heading, s };
}

/** Sampled centreline points (for the minimap / title screen). */
export function centrelinePoints(step = 6) {
  const out = [];
  for (let i = 0; i < COUNT; i += step) out.push(SAMPLES[i]);
  return out;
}

export function sampleCount() {
  return COUNT;
}
