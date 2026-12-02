// car.js — arcade car physics: acceleration, steering, grip, drift,
// nitro, grass slowdown, lake push-out and simple car-to-car bumps.

import { CONFIG } from './config.js';
import { nearestS, onTrack, inLake, TRACK_LENGTH } from './track.js';

export class Car {
  constructor(opts) {
    this.name = opts.name;
    this.color = opts.color;
    this.shape = opts.shape || 'gt';
    this.number = opts.number;
    this.isPlayer = !!opts.isPlayer;
    this.character = opts.character || null; // player car character
    this.skill = opts.skill ?? 0.85;
    this.topSpeed = opts.topSpeed;
    this.accel = opts.accel;
    this.grip = opts.grip;
    this.nitroTanks = opts.nitroTanks ?? 2;
    this.nitroPower = opts.nitroPower ?? 1.4;
    this.x = opts.x;
    this.y = opts.y;
    this.angle = opts.angle;
    this.s = opts.s ?? 0;
    this.vx = 0;
    this.vy = 0;
    this.speed = 0; // forward speed along heading
    this.steer = 0;
    this.drifting = false;
    this.driftTime = 0;
    this.nitro = 0; // seconds of nitro left in the active burst
    this.nitroLeft = this.nitroTanks;
    this.lap = 1;
    this.progress = 0; // lap-1 * TRACK_LENGTH + s, for ranking
    this.offTrack = false;
    this.inWater = false;
    this.skidMarks = []; // {x,y,angle,life} shared with renderer via race
    this.finished = false;
    this.finishTime = 0;
  }

  reset(pose) {
    this.x = pose.x;
    this.y = pose.y;
    this.angle = pose.angle;
    this.s = pose.s;
    this.vx = 0;
    this.vy = 0;
    this.speed = 0;
    this.drifting = false;
    this.driftTime = 0;
    this.nitro = 0;
    this.nitroLeft = this.nitroTanks;
    this.lap = 1;
    this.progress = 0;
    this.finished = false;
    this.finishTime = 0;
    this.skidMarks.length = 0;
  }

  /**
   * One physics step.
   * input: { gas: 0..1, brake: 0..1, steer: -1..1, nitro: bool, drift: bool }
   * events: { onSkid(x, y, angle), onSmoke(x, y), onDust(x, y) }
   */
  step(dt, input, events) {
    const wasDrifting = this.drifting;
    // --- surface ---
    const near = nearestS(this.x, this.y, this.s);
    this.s = near.s;
    this.offTrack = near.dist > CONFIG.halfWidth;
    this.inWater = inLake(this.x, this.y);
    const surfaceGrip = this.offTrack ? CONFIG.offTrackGrip : 1;
    const surfaceTop = this.offTrack ? CONFIG.offTrackTopSpeed : 1;

    // --- nitro ---
    if (input.nitro && this.nitro <= 0 && this.nitroLeft > 0 && this.speed > 40) {
      this.nitro = CONFIG.nitroDuration;
      this.nitroLeft -= 1;
    }
    if (this.nitro > 0) this.nitro -= dt;

    // --- longitudinal ---
    const top = this.topSpeed * surfaceTop * (this.nitro > 0 ? this.nitroPower : 1);
    if (input.gas > 0) {
      this.speed += this.accel * input.gas * dt * (this.speed < top ? 1 : 0.25);
    }
    if (input.brake > 0) {
      if (this.speed > 5) this.speed -= CONFIG.brakeForce * input.brake * dt;
      else this.speed -= this.accel * 0.5 * input.brake * dt; // reverse
    }
    // Drag + rolling resistance.
    this.speed -= this.speed * CONFIG.drag * dt;
    if (!input.gas && !input.brake) this.speed -= Math.sign(this.speed) * 26 * dt;
    if (this.speed > top) this.speed = Math.max(top, this.speed - 260 * dt);
    if (this.speed < -CONFIG.reverseMax) this.speed = -CONFIG.reverseMax;
    if (Math.abs(this.speed) < 1.5 && !input.gas && !input.brake) this.speed = 0;

    // --- steering ---
    const spd = Math.abs(this.speed);
    const steerAuthority = Math.min(1, spd / 90);
    const wantDrift = input.drift && spd > 95 && Math.abs(input.steer) > 0.55;
    this.drifting = wantDrift;
    if (this.drifting) this.driftTime += dt;
    else this.driftTime = 0;
    const steerRate = 2.35 * this.grip * 0.32 * (this.drifting ? 1.55 : 1);
    this.angle += input.steer * steerRate * steerAuthority * dt * Math.sign(this.speed || 1);
    this.steer = input.steer;

    // --- velocity: blend actual velocity toward heading * speed (grip) ---
    const alignRate = this.drifting ? CONFIG.driftGrip * 3.2 : CONFIG.normalGrip * surfaceGrip;
    const tx = Math.cos(this.angle) * this.speed;
    const ty = Math.sin(this.angle) * this.speed;
    const k = Math.min(1, alignRate * dt);
    this.vx += (tx - this.vx) * k;
    this.vy += (ty - this.vy) * k;

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // --- lake: heavy drag + push back toward the shore ---
    if (this.inWater) {
      this.vx *= 1 - 2.2 * dt;
      this.vy *= 1 - 2.2 * dt;
      this.speed *= 1 - 1.4 * dt;
      const dx = this.x - 1400;
      const dy = this.y - 950;
      const d = Math.hypot(dx, dy) || 1;
      this.x += (dx / d) * 90 * dt;
      this.y += (dy / d) * 90 * dt;
    }

    // --- world bounds: soft wall ---
    const m = 60;
    if (this.x < m) { this.x = m; this.vx = Math.abs(this.vx) * 0.4; }
    if (this.x > CONFIG.worldWidth - m) { this.x = CONFIG.worldWidth - m; this.vx = -Math.abs(this.vx) * 0.4; }
    if (this.y < m) { this.y = m; this.vy = Math.abs(this.vy) * 0.4; }
    if (this.y > CONFIG.worldHeight - m) { this.y = CONFIG.worldHeight - m; this.vy = -Math.abs(this.vy) * 0.4; }

    // --- drift exit boost + effects ---
    if (wasDrifting && !this.drifting && this.driftTime > 0.45) {
      this.speed = Math.min(this.speed + CONFIG.driftBoost, top);
    }
    if (this.drifting && events) {
      const bx = this.x - Math.cos(this.angle) * 14;
      const by = this.y - Math.sin(this.angle) * 14;
      events.onSkid(bx, by, this.angle);
      events.onSmoke(bx, by);
    } else if (this.offTrack && spd > 90 && events) {
      events.onDust(this.x, this.y);
    }

    // --- lap progress (continuous, for ranking) ---
    this.progress = (this.lap - 1) * TRACK_LENGTH + this.s;
  }

  /** Speed in km/h for the HUD (1 px/s ~ 0.55 km/h at this scale). */
  kmh() {
    return Math.round(Math.abs(this.speed) * 0.9);
  }
}

/** Push two overlapping cars apart and damp their relative speed. */
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 30;
  if (d === 0 || d >= min) return;
  const nx = dx / d;
  const ny = dy / d;
  const push = (min - d) / 2;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    const imp = -rel * 0.45;
    a.vx -= nx * imp;
    a.vy -= ny * imp;
    b.vx += nx * imp;
    b.vy += ny * imp;
    a.speed *= 0.985;
    b.speed *= 0.985;
  }
}
