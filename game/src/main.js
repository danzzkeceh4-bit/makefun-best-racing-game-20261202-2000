// main.js — game loop, input, state machine (title -> countdown ->
// racing -> finished), and the ?shot= / ?autodrive= test hooks.

import { CONFIG } from './config.js';
import { Race, RACE_STATES } from './race.js';
import { Renderer } from './render.js';
import { AudioEngine } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const audio = new AudioEngine();

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shotName = params.get('shot');
const autoDrive = params.get('autodrive') === '1';

const race = new Race(seed);
race.autoDrive = autoDrive;

const keys = new Set();
let pausedBefore = false;

function playerInput() {
  const gas = keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0;
  const brake = keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0;
  const left = keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0;
  const right = keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0;
  return {
    gas,
    brake,
    steer: right - left,
    nitro: keys.has('Space'),
    drift: keys.has('ArrowDown') || keys.has('KeyS'),
  };
}

function handleAction(code) {
  if (code === 'Enter' || code === 'Space') {
    if (race.state === RACE_STATES.TITLE) {
      audio.resume();
      audio.countdown();
      race.startCountdown();
    }
  }
  if (code === 'KeyR') {
    if (race.state === RACE_STATES.RACING || race.state === RACE_STATES.FINISHED || race.state === RACE_STATES.PAUSED) {
      audio.resume();
      race.startCountdown();
    }
  }
  if (code === 'KeyP') {
    if (race.state === RACE_STATES.RACING) {
      pausedBefore = true;
      race.state = RACE_STATES.PAUSED;
    } else if (race.state === RACE_STATES.PAUSED) {
      race.state = RACE_STATES.RACING;
    }
  }
  if (code === 'KeyM') audio.toggleMute();
  if (race.state === RACE_STATES.TITLE) {
    if (code === 'Digit1') race.selectCharacter(0);
    if (code === 'Digit2') race.selectCharacter(1);
    if (code === 'Digit3') race.selectCharacter(2);
  }
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  if (!e.repeat) handleAction(e.code);
  keys.add(e.code);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('click', () => {
  if (race.state === RACE_STATES.TITLE) {
    audio.resume();
    audio.countdown();
    race.startCountdown();
  }
});

// Shot mode: fixed scene, no input, render once per frame.
if (shotName) {
  applyShot(race, shotName, seed);
  renderer.render(race, 0);
} else if (autoDrive) {
  race.startCountdown();
}

// ---- main loop ----
let last = performance.now();
let fpsAccum = 0;
let fpsFrames = 0;
let fps = 60;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  fpsAccum += dt;
  fpsFrames += 1;
  if (fpsAccum >= 0.5) {
    fps = Math.round(fpsFrames / fpsAccum);
    fpsAccum = 0;
    fpsFrames = 0;
  }
  if (!shotName) {
    if (race.state === RACE_STATES.RACING || race.state === RACE_STATES.COUNTDOWN) {
      const input = playerInput();
      const prevNitro = race.player.nitro;
      race.update(dt, input);
      if (race.player.nitro > 0 && prevNitro <= 0) audio.nitro();
      const p = race.player;
      audio.setEngine(Math.min(1, Math.abs(p.speed) / p.topSpeed), p.drifting, p.nitro);
      audio.screech(p.drifting && race.state === RACE_STATES.RACING);
      if (race.state === RACE_STATES.FINISHED && !race._fanfarePlayed) {
        race._fanfarePlayed = true;
        audio.fanfare();
      }
    } else if (race.state === RACE_STATES.FINISHED) {
      race.update(dt, playerInput());
      audio.setEngine(0, false, 0);
    }
    renderer.render(race, dt);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hook: live stats for play-tests (?autodrive=1).
window.__lintasan = {
  get state() { return race.state; },
  get fps() { return fps; },
  get lap() { return race.player.lap; },
  get position() { return race.playerPosition(); },
  get raceTime() { return race.raceTime; },
  get bestLap() { return race.bestLapTime; },
  get lastLap() { return race.lastLapTime; },
  get playerSpeed() { return race.player.speed; },
  get playerProgress() { return race.player.progress; },
  race,
};
