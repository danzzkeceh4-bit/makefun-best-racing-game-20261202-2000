// shots.js — deterministic screenshot mode.
// ?shot=title|race|drift|finish&seed=7 sets up an exact scene, then the
// game renders it. Every value comes from the seed, never from wall time.

import { CONFIG } from './config.js';
import { pointAt, tangentAt, TRACK_LENGTH } from './track.js';
import { RACE_STATES } from './race.js';

export function applyShot(race, name, seed) {
  const rng = race.rng;
  if (name === 'title') {
    race.state = RACE_STATES.TITLE;
    race.characterIndex = 0;
    race.buildGrid();
    return;
  }
  if (name === 'race') {
    // Mid-race, lap 2, pack bunched through the east S-curve.
    race.state = RACE_STATES.RACING;
    race.buildGrid();
    const sBase = TRACK_LENGTH * 0.25; // S-curve, east side
    race.cars.forEach((car, i) => {
      const s = sBase - i * 34 - rng.range(0, 14);
      const lat = (i % 2 === 0 ? -1 : 1) * (12 + rng.range(0, 22));
      const [cx, cy] = pointAt(s);
      const h = tangentAt(s);
      const nx = Math.cos(h + Math.PI / 2);
      const ny = Math.sin(h + Math.PI / 2);
      car.x = cx + nx * lat;
      car.y = cy + ny * lat;
      car.angle = h + (rng.next() - 0.5) * 0.08;
      car.s = s;
      car.lap = 2;
      car.speed = 215 + rng.range(-18, 18);
      car.vx = Math.cos(car.angle) * car.speed;
      car.vy = Math.sin(car.angle) * car.speed;
      car.progress = (car.lap - 1) * TRACK_LENGTH + car.s;
    });
    race.player.lap = 2;
    // Player runs 3rd in the pack, not last, so the shot reads as a fight.
    {
      const s = sBase - 2 * 34 - 8;
      const [cx, cy] = pointAt(s);
      const h = tangentAt(s);
      const nx = Math.cos(h + Math.PI / 2);
      const ny = Math.sin(h + Math.PI / 2);
      race.player.x = cx - nx * 8;
      race.player.y = cy - ny * 8;
      race.player.angle = h;
      race.player.s = s;
      race.player.progress = (race.player.lap - 1) * TRACK_LENGTH + s;
    }
    race.lapStartTime = 0;
    race.raceTime = 52.4;
    race.lastLapTime = 51.8;
    race.bestLapTime = 50.9;
    race.currentLapTime = 24.6;
    race.lapFlash = 0;
    // A couple of drift trails behind the pack.
    race.addSkid(race.player.x - 60, race.player.y + 8, race.player.angle);
    race.addSkid(race.player.x - 90, race.player.y + 10, race.player.angle);
    race.addSmoke(race.player.x - 70, race.player.y + 6);
    return;
  }
  if (name === 'drift') {
    // Player mid-drift at the west hairpin, tyre marks + smoke behind.
    race.state = RACE_STATES.RACING;
    race.buildGrid();
    const sHair = TRACK_LENGTH * 0.75; // at the hairpin tip, west end
    race.cars.forEach((car, i) => {
      const s = sHair - i * 120;
      const lat = i === 7 ? 0 : (i % 2 === 0 ? -28 : 28);
      const [cx, cy] = pointAt(s);
      const h = tangentAt(s);
      const nx = Math.cos(h + Math.PI / 2);
      const ny = Math.sin(h + Math.PI / 2);
      car.x = cx + nx * lat;
      car.y = cy + ny * lat;
      car.angle = h;
      car.s = s;
      car.lap = 2;
      car.speed = i === 7 ? 190 : 150;
      car.vx = Math.cos(car.angle) * car.speed;
      car.vy = Math.sin(car.angle) * car.speed;
      car.progress = (car.lap - 1) * TRACK_LENGTH + car.s;
    });
    const p = race.player;
    // Player 3rd into the hairpin, sliding, rivals right behind.
    {
      const s = sHair - 200;
      const [cx, cy] = pointAt(s);
      const h = tangentAt(s);
      p.x = cx;
      p.y = cy;
      p.angle = h;
      p.s = s;
      p.progress = (p.lap - 1) * TRACK_LENGTH + s;
    }
    p.drifting = true;
    p.driftTime = 0.8;
    p.angle = tangentAt(p.s) + 0.55; // car rotated into the slide
    p.speed = 195;
    // Skid marks arcing into the hairpin + smoke puffs.
    for (let k = 0; k < 14; k++) {
      const s = p.s - 30 - k * 9;
      const [cx, cy] = pointAt(s);
      const h = tangentAt(s);
      race.addSkid(cx - Math.cos(h) * 6, cy - Math.sin(h) * 6 + 12, h + 0.2);
      if (k % 3 === 0) race.addSmoke(cx, cy + 14);
    }
    race.raceTime = 88.2;
    race.lapStartTime = 52.4;
    race.lastLapTime = 52.4;
    race.bestLapTime = 50.9;
    race.currentLapTime = 35.8;
    return;
  }
  if (name === 'finish') {
    // Lap 3, player crossing the chequered line, confetti in the air.
    race.state = RACE_STATES.RACING;
    race.buildGrid();
    race.cars.forEach((car, i) => {
      const s = TRACK_LENGTH - 40 - i * 55;
      const lat = (i % 2 === 0 ? -24 : 24);
      const [cx, cy] = pointAt(s);
      const h = tangentAt(s);
      const nx = Math.cos(h + Math.PI / 2);
      const ny = Math.sin(h + Math.PI / 2);
      car.x = cx + nx * lat;
      car.y = cy + ny * lat;
      car.angle = h;
      car.s = s;
      car.lap = 3;
      car.speed = 250 - i * 12;
      car.vx = Math.cos(car.angle) * car.speed;
      car.vy = Math.sin(car.angle) * car.speed;
      car.progress = (car.lap - 1) * TRACK_LENGTH + car.s;
    });
    race.player.lap = 3;
    // Player leads onto the line; rivals trail behind.
    {
      const s = TRACK_LENGTH - 12;
      const [cx, cy] = pointAt(s);
      const h = tangentAt(s);
      race.player.x = cx;
      race.player.y = cy;
      race.player.angle = h;
      race.player.s = s;
      race.player.speed = 195;
      race.player.vx = Math.cos(h) * 195;
      race.player.vy = Math.sin(h) * 195;
      race.player.progress = (race.player.lap - 1) * TRACK_LENGTH + s;
    }
    race.raceTime = 156.3;
    race.lapStartTime = 104.1;
    race.lastLapTime = 51.4;
    race.bestLapTime = 50.9;
    race.currentLapTime = 52.2;
    race.showMessage('FINISH!', 999);
    race.addConfetti(race.player.x + 60, race.player.y - 60);
    race.addConfetti(race.player.x - 40, race.player.y - 90);
    return;
  }
  // Unknown shot: fall back to the title screen.
  race.state = RACE_STATES.TITLE;
}
