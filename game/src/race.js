// race.js — race state: grid, countdown, lap counting, positions,
// timing, finish. Pure logic; rendering lives in render.js.

import { CONFIG } from './config.js';
import { Car, collideCars } from './car.js';
import { startPose, TRACK_LENGTH } from './track.js';
import { aiInput, playerAutoInput } from './ai.js';
import { makeRng } from './random.js';

export const RACE_STATES = {
  TITLE: 'title',
  COUNTDOWN: 'countdown',
  RACING: 'racing',
  FINISHED: 'finished',
  PAUSED: 'paused',
};

const GRID_NUMBERS = [7, 44, 12, 23, 5, 81, 3, 27];

export class Race {
  constructor(seed = 7) {
    this.seed = seed;
    this.rng = makeRng(seed);
    this.state = RACE_STATES.TITLE;
    this.cars = [];
    this.playerIndex = 7; // player starts last on the grid
    this.characterIndex = 0;
    this.countdown = 0;
    this.countdownValue = 3;
    this.raceTime = 0;
    this.lapStartTime = 0;
    this.currentLapTime = 0;
    this.lastLapTime = 0;
    this.bestLapTime = 0;
    this.deltaVsBest = 0;
    this.lapFlash = 0; // seconds left of the "LAP 2" banner
    this.message = '';
    this.messageTime = 0;
    this.skidMarks = []; // {x, y, angle, life}
    this.particles = []; // {x, y, vx, vy, life, maxLife, kind, size}
    this.results = []; // finished cars in order
    this.autoDrive = false;
    this.buildGrid();
  }

  buildGrid() {
    const chars = CONFIG.characters;
    const ch = chars[this.characterIndex];
    this.cars = [];
    // 7 rivals first (slots 0-6), player last (slot 7).
    for (let i = 0; i < CONFIG.rivals.length; i++) {
      const r = CONFIG.rivals[i];
      const pose = startPose(i);
      const skillTop = 178 + r.skill * 26;
      this.cars.push(new Car({
        name: r.name,
        color: r.color,
        shape: r.shape,
        number: GRID_NUMBERS[i],
        skill: r.skill,
        topSpeed: skillTop,
        accel: 145 + r.skill * 16,
        grip: 2.9,
        nitroTanks: 1,
        nitroPower: 1.35,
        x: pose.x,
        y: pose.y,
        angle: pose.angle,
        s: pose.s,
      }));
    }
    const pose = startPose(this.playerIndex);
    this.player = new Car({
      name: 'Kilat Senja',
      color: ch.color,
      shape: 'f1',
      number: 7,
      isPlayer: true,
      character: ch,
      topSpeed: ch.topSpeed,
      accel: ch.accel,
      grip: ch.grip,
      nitroTanks: ch.nitroTanks,
      nitroPower: ch.nitroPower,
      x: pose.x,
      y: pose.y,
      angle: pose.angle,
      s: pose.s,
    });
    this.cars.push(this.player);
    this.skidMarks.length = 0;
    this.particles.length = 0;
    this.results.length = 0;
    this.raceTime = 0;
    this.lapStartTime = 0;
    this.currentLapTime = 0;
    this.lastLapTime = 0;
    this.bestLapTime = 0;
    this.deltaVsBest = 0;
    this.lapFlash = 0;
  }

  selectCharacter(i) {
    this.characterIndex = i;
    this.buildGrid();
  }

  startCountdown() {
    this.buildGrid();
    this.state = RACE_STATES.COUNTDOWN;
    this.countdown = 3.6;
    this.countdownValue = 3;
    this.showMessage('SIAP...', 0.5);
  }

  startRace() {
    this.state = RACE_STATES.RACING;
    this.raceTime = 0;
    this.lapStartTime = 0;
    this.showMessage('GO!', 0.9);
  }

  showMessage(text, seconds) {
    this.message = text;
    this.messageTime = seconds;
  }

  playerPosition() {
    const order = [...this.cars].sort((a, b) => b.progress - a.progress);
    return order.indexOf(this.player) + 1;
  }

  gapToAhead() {
    const order = [...this.cars].sort((a, b) => b.progress - a.progress);
    const idx = order.indexOf(this.player);
    if (idx === 0) return 0;
    return (order[idx - 1].progress - this.player.progress) / 135; // seconds-ish
  }

  sortedCars() {
    return [...this.cars].sort((a, b) => b.progress - a.progress);
  }

  addSkid(x, y, angle) {
    this.skidMarks.push({ x, y, angle, life: 9 });
    if (this.skidMarks.length > 420) this.skidMarks.splice(0, this.skidMarks.length - 420);
  }

  addSmoke(x, y) {
    this.particles.push({
      x: x + (this.rng.next() - 0.5) * 10,
      y: y + (this.rng.next() - 0.5) * 10,
      vx: (this.rng.next() - 0.5) * 24,
      vy: (this.rng.next() - 0.5) * 24 - 12,
      life: 0.9,
      maxLife: 0.9,
      kind: 'smoke',
      size: 5 + this.rng.next() * 7,
    });
  }

  addDust(x, y) {
    this.particles.push({
      x: x + (this.rng.next() - 0.5) * 14,
      y: y + (this.rng.next() - 0.5) * 14,
      vx: (this.rng.next() - 0.5) * 30,
      vy: (this.rng.next() - 0.5) * 30,
      life: 0.7,
      maxLife: 0.7,
      kind: 'dust',
      size: 4 + this.rng.next() * 6,
    });
  }

  addConfetti(x, y) {
    for (let i = 0; i < 90; i++) {
      this.particles.push({
        x,
        y,
        vx: (this.rng.next() - 0.5) * 320,
        vy: -60 - this.rng.next() * 220,
        life: 1.6 + this.rng.next(),
        maxLife: 2.4,
        kind: 'confetti',
        size: 3 + this.rng.next() * 4,
        color: ['#ff7a1a', '#ffd166', '#06d6a0', '#ef476f', '#3a86ff'][i % 5],
      });
    }
  }

  /** Crossing the start/finish line forward: lap bookkeeping. */
  crossLine(car) {
    car.lap += 1;
    if (car.isPlayer) {
      const lapTime = this.raceTime - this.lapStartTime;
      this.lastLapTime = lapTime;
      if (this.bestLapTime === 0 || lapTime < this.bestLapTime) this.bestLapTime = lapTime;
      this.deltaVsBest = lapTime - this.bestLapTime;
      this.lapStartTime = this.raceTime;
      car.nitroLeft = Math.min(car.nitroTanks, car.nitroLeft + 1); // 1 tank refilled per lap
      if (car.lap > CONFIG.totalLaps) {
        this.finishCar(car);
      } else {
        this.lapFlash = 1.6;
        this.showMessage(`LAP ${car.lap}`, 1.4);
      }
    } else if (car.lap > CONFIG.totalLaps) {
      this.finishCar(car);
    }
  }

  finishCar(car) {
    if (car.finished) return;
    car.finished = true;
    car.finishTime = this.raceTime;
    this.results.push(car);
    if (car.isPlayer) {
      this.state = RACE_STATES.FINISHED;
      this.addConfetti(car.x, car.y - 40);
      this.showMessage('FINISH!', 999);
    }
  }

  update(dt, playerInput) {
    if (this.state === RACE_STATES.COUNTDOWN) {
      this.countdown -= dt;
      const v = Math.ceil(this.countdown - 0.6);
      this.countdownValue = Math.max(0, v);
      if (this.countdown <= 0) this.startRace();
      return;
    }
    if (this.state !== RACE_STATES.RACING && this.state !== RACE_STATES.FINISHED) return;

    if (this.state === RACE_STATES.RACING) {
      this.raceTime += dt;
      this.currentLapTime = this.raceTime - this.lapStartTime;
    }

    const events = {
      onSkid: (x, y, a) => this.addSkid(x, y, a),
      onSmoke: (x, y) => this.addSmoke(x, y),
      onDust: (x, y) => this.addDust(x, y),
    };

    const playerProgress = this.player.progress;
    for (const car of this.cars) {
      if (car.finished) {
        // Finished cars cruise slowly toward the line and stop.
        car.step(dt, { gas: 0.25, brake: 0, steer: 0, nitro: false, drift: false }, events);
        continue;
      }
      let input;
      if (car.isPlayer) {
        input = this.autoDrive ? playerAutoInput(car, playerProgress, this.rng) : playerInput;
      } else {
        input = aiInput(car, playerProgress, this.rng);
      }
      const prevS = car.s;
      const prevLap = car.lap;
      car.step(dt, input, events);
      // Lap line crossing: s wrapped from near TRACK_LENGTH to near 0.
      if (prevS > TRACK_LENGTH * 0.75 && car.s < TRACK_LENGTH * 0.25) {
        this.crossLine(car);
      } else if (prevS < TRACK_LENGTH * 0.25 && car.s > TRACK_LENGTH * 0.75) {
        car.lap = Math.max(1, car.lap - 1); // reversed over the line
      }
      if (car.lap !== prevLap) car.progress = (car.lap - 1) * TRACK_LENGTH + car.s;
    }

    // Car-to-car bumps.
    for (let i = 0; i < this.cars.length; i++) {
      for (let j = i + 1; j < this.cars.length; j++) {
        collideCars(this.cars[i], this.cars[j]);
      }
    }

    // Particles + skid fade.
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'confetti') p.vy += 260 * dt;
      else { p.vx *= 1 - 1.6 * dt; p.vy *= 1 - 1.6 * dt; }
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.skidMarks.length - 1; i >= 0; i--) {
      this.skidMarks[i].life -= dt;
      if (this.skidMarks[i].life <= 0) this.skidMarks.splice(i, 1);
    }
    if (this.messageTime > 0) this.messageTime -= dt;
    if (this.lapFlash > 0) this.lapFlash -= dt;
  }

  formatTime(t) {
    if (!t || t <= 0) return '--:--.---';
    const m = Math.floor(t / 60);
    const s = t - m * 60;
    return `${m}:${s.toFixed(3).padStart(6, '0')}`;
  }
}
