// ai.js — rival drivers: follow the racing line, brake for corners,
// rubber-band gently so the pack stays close for the whole race.

import { CONFIG } from './config.js';
import { pointAt, tangentAt, curvatureAt, TRACK_LENGTH } from './track.js';

/**
 * Build the input for one AI car this frame.
 * car: Car instance. playerProgress: ranking progress of the player.
 * Returns { gas, brake, steer, nitro, drift }.
 */
export function aiInput(car, playerProgress, rng) {
  const lookAhead = 130 + Math.abs(car.speed) * 0.55;
  const aheadS = car.s + lookAhead;
  const [tx, ty] = pointAt(aheadS);
  const heading = tangentAt(car.s);

  // Racing line: cut toward the inside of the next corner.
  const curv = curvatureAt(aheadS);
  const lineOffset = Math.max(-30, Math.min(30, -curv * 260));
  const nx = Math.cos(heading + Math.PI / 2);
  const ny = Math.sin(heading + Math.PI / 2);
  const gx = tx + nx * lineOffset;
  const gy = ty + ny * lineOffset;

  // Steer toward the target point.
  const dx = gx - car.x;
  const dy = gy - car.y;
  const targetAngle = Math.atan2(dy, dx);
  let diff = targetAngle - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Target speed: slow for the corner ahead, faster on straights.
  const corner = Math.abs(curvatureAt(car.s + 150));
  let targetSpeed = car.topSpeed * (0.62 + 0.38 * Math.max(0, 1 - corner * 14));
  // Rubber-banding: behind the player -> a little quicker, ahead -> slower.
  const gap = playerProgress - car.progress;
  const band = Math.max(-0.06, Math.min(0.09, (gap / TRACK_LENGTH) * CONFIG.rubberBand * 10));
  targetSpeed *= 1 + band;
  // Skill scales the top end; a little seeded wobble keeps rivals human.
  targetSpeed *= 0.86 + car.skill * 0.14;
  targetSpeed *= 1 + (rng ? (rng.next() - 0.5) * 0.02 : 0);

  const gas = car.speed < targetSpeed ? 1 : 0;
  const brake = car.speed > targetSpeed + 25 ? 1 : 0;
  // Drift the hairpin: hard steer + brake when the corner is very tight.
  const drift = corner > 0.055 && Math.abs(steer) > 0.6 && car.speed > 110;
  // Nitro on long straights when clearly behind.
  const nitro = corner < 0.008 && gap > 500 && car.nitroLeft > 0 && car.speed > 120;
  return { gas, brake, steer, nitro, drift };
}

/** Autodrive for the player car (used by ?autodrive=1 play-tests). */
export function playerAutoInput(car, playerProgress, rng) {
  return aiInput(car, playerProgress, rng);
}
