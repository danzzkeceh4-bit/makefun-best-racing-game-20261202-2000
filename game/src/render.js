// render.js — everything on screen: dusk scenery, lake, track, kerbs,
// cars, particles, HUD (lap top-centre, position top-left, speed
// bottom-right) and the title / countdown / finish overlays.

import { CONFIG, LAKE } from './config.js';
import { pointAt, tangentAt, centrelinePoints, TRACK_LENGTH, START_S } from './track.js';
import { RACE_STATES } from './race.js';

const VIEW_W = CONFIG.viewWidth;
const VIEW_H = CONFIG.viewHeight;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camX = 1400;
    this.camY = 950;
    this.time = 0;
    this.minimapPts = centrelinePoints(4);
  }

  /** Smooth camera follow with a look-ahead in the direction of travel. */
  updateCamera(player, dt) {
    const lookX = player.x + Math.cos(player.angle) * 130;
    const lookY = player.y + Math.sin(player.angle) * 130;
    if (dt <= 0) {
      // Shot mode (single static frame): snap straight to the player.
      this.camX = lookX;
      this.camY = lookY;
      return;
    }
    const k = Math.min(1, 5 * dt);
    this.camX += (lookX - this.camX) * k;
    this.camY += (lookY - this.camY) * k;
  }

  render(race, dt) {
    this.time += dt;
    const ctx = this.ctx;
    const player = race.player;
    if (race.state !== RACE_STATES.TITLE) this.updateCamera(player, dt);

    // ---- backdrop: dusk gradient (screen space) ----
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, '#2b1b4d');
    sky.addColorStop(0.45, '#7a2e5d');
    sky.addColorStop(0.75, '#e2603f');
    sky.addColorStop(1, '#ffb347');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (race.state === RACE_STATES.TITLE) {
      // Title shows the whole track; grass under everything so no sky band
      // shows below the world.
      ctx.fillStyle = '#5d7a35';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }

    ctx.save();
    if (race.state !== RACE_STATES.TITLE) {
      ctx.translate(VIEW_W / 2 - this.camX, VIEW_H / 2 - this.camY);
    } else {
      // Title: whole track visible, fitted above the car-select strip.
      const scale = 0.42;
      ctx.translate(VIEW_W / 2 - 1400 * scale, 62 - 950 * scale);
      ctx.scale(scale, scale);
    }

    this.drawGround(ctx);
    this.drawLake(ctx);
    this.drawTrack(ctx);
    this.drawSkids(ctx, race);
    this.drawCars(ctx, race);
    this.drawParticles(ctx, race);
    ctx.restore();

    // ---- HUD + overlays (screen space) ----
    if (race.state === RACE_STATES.TITLE) this.drawTitle(ctx, race);
    else {
      this.drawHud(ctx, race);
      this.drawMinimap(ctx, race);
      if (race.state === RACE_STATES.COUNTDOWN) this.drawCountdown(ctx, race);
      if (race.state === RACE_STATES.FINISHED) this.drawFinish(ctx, race);
      if (race.state === RACE_STATES.PAUSED) this.drawPaused(ctx);
    }
  }

  drawGround(ctx) {
    // Grass: warm dusk green with mow stripes. Oversized so no sky shows
    // at any camera position.
    ctx.fillStyle = '#5d7a35';
    ctx.fillRect(-800, -800, CONFIG.worldWidth + 1600, CONFIG.worldHeight + 1600);
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let y = -800; y < CONFIG.worldHeight + 800; y += 120) {
      ctx.fillRect(-800, y, CONFIG.worldWidth + 1600, 60);
    }
    // Palm trees scattered outside the track (deterministic positions).
    const palms = [
      [180, 300], [700, 180], [1200, 160], [1900, 180], [2450, 300], [2700, 700],
      [400, 1750], [1000, 1780], [2000, 1780], [2500, 1600], [120, 1300], [2680, 1200],
      [650, 500], [2150, 500], [650, 1450], [2150, 1450],
    ];
    for (const [x, y] of palms) this.drawPalm(ctx, x, y);
    // Grandstand along the top straight.
    ctx.fillStyle = '#3d2b52';
    ctx.fillRect(1050, 150, 700, 46);
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < 28; i++) {
      ctx.fillRect(1060 + i * 24, 158 + (i % 3) * 10, 10, 8);
    }
    ctx.fillStyle = '#241a38';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TRIBUN SENJA', 1400, 142);
  }

  drawPalm(ctx, x, y) {
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 4, y - 26);
    ctx.stroke();
    ctx.fillStyle = '#2f7a3d';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.ellipse(x + 4 + Math.cos(a) * 14, y - 28 + Math.sin(a) * 9, 16, 5, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath();
    ctx.arc(x + 2, y - 22, 4, 0, Math.PI * 2);
    ctx.arc(x + 8, y - 20, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  drawLake(ctx) {
    const { x, y, rx, ry } = LAKE;
    const g = ctx.createRadialGradient(x, y, 10, x, y, rx);
    g.addColorStop(0, '#ff9e57');
    g.addColorStop(0.45, '#c65b7c');
    g.addColorStop(1, '#5b2a6e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    // Sun glitter: moving dashes on the water.
    ctx.strokeStyle = 'rgba(255,220,150,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const px = x - rx + 60 + i * 88 + Math.sin(this.time * 0.7 + i * 1.7) * 12;
      const py = y - ry + 40 + ((i * 53) % (ry * 2 - 80));
      const len = 26 + (i % 3) * 14;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + len, py);
      ctx.stroke();
    }
    ctx.strokeStyle = '#e8c88a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawTrack(ctx) {
    const pts = centrelinePoints(1);
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
    };
    // Red/white kerb edge.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = CONFIG.trackWidth + 16;
    path();
    ctx.stroke();
    ctx.strokeStyle = '#f5f0e6';
    ctx.lineWidth = CONFIG.trackWidth + 16;
    ctx.setLineDash([46, 46]);
    path();
    ctx.stroke();
    ctx.setLineDash([]);
    // Asphalt.
    ctx.strokeStyle = '#33333d';
    ctx.lineWidth = CONFIG.trackWidth;
    path();
    ctx.stroke();
    // Centre dashed line.
    ctx.strokeStyle = 'rgba(245,240,230,0.55)';
    ctx.lineWidth = 4;
    ctx.setLineDash([26, 34]);
    path();
    ctx.stroke();
    ctx.setLineDash([]);
    // Edge lines.
    ctx.strokeStyle = '#f5f0e6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    // Outer edge: offset polyline approximated by stroking a wider path is
    // wrong, so draw the two edge lines as thin strokes of the centreline
    // at half width using the same path with lineWidth trickery is not
    // possible — instead draw edge dashes along sampled points.
    for (let i = 0; i < pts.length; i += 2) {
      const s = (i / pts.length) * TRACK_LENGTH;
      const h = tangentAt(s);
      const nx = Math.cos(h + Math.PI / 2);
      const ny = Math.sin(h + Math.PI / 2);
      const [cx, cy] = pts[i];
      ctx.beginPath();
      ctx.moveTo(cx + nx * (CONFIG.halfWidth - 4), cy + ny * (CONFIG.halfWidth - 4));
      ctx.lineTo(cx + nx * (CONFIG.halfWidth - 4) + Math.cos(h) * 14, cy + ny * (CONFIG.halfWidth - 4) + Math.sin(h) * 14);
      ctx.stroke();
    }
    this.drawStartLine(ctx);
  }

  drawStartLine(ctx) {
    const [x, y] = pointAt(START_S);
    const h = tangentAt(START_S);
    const nx = Math.cos(h + Math.PI / 2);
    const ny = Math.sin(h + Math.PI / 2);
    const hw = CONFIG.halfWidth;
    // Chequered band across the track.
    const rows = 2;
    const cols = 10;
    const cellW = (hw * 2) / cols;
    const cellH = 11;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const along = (r - 0.5) * cellH;
        const lat = -hw + c * cellW;
        const px = x + Math.cos(h) * along + nx * lat;
        const py = y + Math.sin(h) * along + ny * lat;
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f0e6';
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(h);
        ctx.fillRect(0, 0, cellH + 1, cellW + 1);
        ctx.restore();
      }
    }
    // FINISH banner on the infield side of the line.
    const bx = x + nx * 96;
    const by = y + ny * 96;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(h);
    ctx.fillStyle = '#111111';
    roundRect(ctx, -78, -20, 156, 40, 6);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    roundRect(ctx, -78, -20, 156, 40, 6);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FINISH', 0, 1);
    ctx.restore();
  }

  drawSkids(ctx, race) {
    ctx.strokeStyle = 'rgba(20,20,20,0.5)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (const m of race.skidMarks) {
      ctx.globalAlpha = Math.min(0.55, m.life / 9);
      ctx.beginPath();
      ctx.moveTo(m.x - Math.cos(m.angle) * 9, m.y - Math.sin(m.angle) * 9);
      ctx.lineTo(m.x + Math.cos(m.angle) * 9, m.y + Math.sin(m.angle) * 9);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  drawCars(ctx, race) {
    // Back to front by y so overlap reads naturally.
    const cars = [...race.cars].sort((a, b) => a.y - b.y);
    for (const car of cars) this.drawCar(ctx, car);
  }

  drawCar(ctx, car) {
    ctx.save();
    ctx.translate(car.x, car.y);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(3, 5, 20, 11, car.angle, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(car.angle);
    const L = CONFIG.carLength;
    const W = CONFIG.carWidth;
    // Body by silhouette.
    ctx.fillStyle = car.color;
    if (car.shape === 'f1') {
      roundRect(ctx, -L / 2, -W / 2, L, W, 5);
      ctx.fill();
      ctx.fillRect(L / 2 - 4, -W / 2 - 5, 5, W + 10); // rear wing
      ctx.fillRect(-L / 2 - 2, -W / 2 - 4, 4, W + 8); // front wing
    } else if (car.shape === 'gt') {
      roundRect(ctx, -L / 2, -W / 2, L, W, 7);
      ctx.fill();
      ctx.fillRect(L / 2 - 8, -W / 2 - 2, 6, W + 4);
    } else {
      roundRect(ctx, -L / 2, -W / 2, L, W, 9);
      ctx.fill();
    }
    // Cabin + windshield.
    ctx.fillStyle = 'rgba(20,24,38,0.85)';
    roundRect(ctx, -6, -W / 2 + 3, 12, W - 6, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(160,210,255,0.7)';
    roundRect(ctx, 5, -W / 2 + 4, 5, W - 8, 2);
    ctx.fill();
    // Number on the roof.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.number), -1, 0);
    // Player marker.
    if (car.isPlayer) {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(0, -W / 2 - 14);
      ctx.lineTo(-6, -W / 2 - 24);
      ctx.lineTo(6, -W / 2 - 24);
      ctx.closePath();
      ctx.fill();
    }
    // Nitro flame.
    if (car.nitro > 0) {
      ctx.fillStyle = '#66ccff';
      ctx.beginPath();
      ctx.moveTo(-L / 2 - 2, -5);
      ctx.lineTo(-L / 2 - 20, 0);
      ctx.lineTo(-L / 2 - 2, 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-L / 2 - 2, -3);
      ctx.lineTo(-L / 2 - 12, 0);
      ctx.lineTo(-L / 2 - 2, 3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawParticles(ctx, race) {
    for (const p of race.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'smoke') {
        ctx.fillStyle = `rgba(230,230,230,${0.5 * a})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'dust') {
        ctx.fillStyle = `rgba(190,160,110,${0.55 * a})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'confetti') {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = a;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size * 0.6);
        ctx.globalAlpha = 1;
      }
    }
  }

  // ---------------- HUD ----------------

  drawHud(ctx, race) {
    const player = race.player;
    ctx.textBaseline = 'alphabetic';
    // Top-left: position + gap.
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(10,10,18,0.55)';
    roundRect(ctx, 18, 16, 208, 74, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(`POS ${race.playerPosition()}/8`, 32, 52);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 16px sans-serif';
    const pos = race.playerPosition();
    ctx.fillText(pos === 1 ? 'P1 — memimpin!' : `Gap depan +${race.gapToAhead().toFixed(1)}s`, 32, 78);

    // Top-centre: LAP, big.
    const lapText = `LAP ${Math.min(player.lap, CONFIG.totalLaps)}/${CONFIG.totalLaps}`;
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px sans-serif';
    const tw = ctx.measureText(lapText).width;
    ctx.fillStyle = 'rgba(10,10,18,0.55)';
    roundRect(ctx, VIEW_W / 2 - tw / 2 - 22, 14, tw + 44, 62, 10);
    ctx.fill();
    ctx.fillStyle = race.lapFlash > 0 ? '#ffd166' : '#ffffff';
    ctx.fillText(lapText, VIEW_W / 2, 60);
    // Lap times under the counter.
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#e8e8e8';
    ctx.fillText(
      `Last ${race.formatTime(race.lastLapTime)}   Best ${race.formatTime(race.bestLapTime)}`,
      VIEW_W / 2, 96,
    );

    // Bottom-right: speed + mini gauge.
    const kmh = player.kmh();
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(10,10,18,0.55)';
    roundRect(ctx, VIEW_W - 218, VIEW_H - 96, 200, 80, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(`${kmh}`, VIEW_W - 76, VIEW_H - 40);
    ctx.font = 'bold 16px sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('km/h', VIEW_W - 30, VIEW_H - 40);
    // Needle gauge.
    const gx = VIEW_W - 178;
    const gy = VIEW_H - 52;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(gx, gy, 24, Math.PI * 0.9, Math.PI * 2.1);
    ctx.stroke();
    const frac = Math.min(1, kmh / 200);
    const na = Math.PI * 0.9 + frac * Math.PI * 1.2;
    ctx.strokeStyle = player.nitro > 0 ? '#66ccff' : '#ff7a1a';
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(na) * 22, gy + Math.sin(na) * 22);
    ctx.stroke();

    // Bottom-left: nitro tanks.
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(10,10,18,0.55)';
    roundRect(ctx, 18, VIEW_H - 66, 190, 50, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('NITRO [Spasi]', 30, VIEW_H - 44);
    for (let i = 0; i < player.nitroTanks; i++) {
      ctx.fillStyle = i < player.nitroLeft ? '#66ccff' : 'rgba(255,255,255,0.25)';
      roundRect(ctx, 30 + i * 46, VIEW_H - 36, 40, 12, 4);
      ctx.fill();
    }

    // Centre flash message (GO! / LAP 2 / FINISH!).
    if (race.messageTime > 0 && race.message) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 64px sans-serif';
      ctx.fillStyle = 'rgba(10,10,18,0.45)';
      const mw = ctx.measureText(race.message).width;
      roundRect(ctx, VIEW_W / 2 - mw / 2 - 24, VIEW_H / 2 - 108, mw + 48, 84, 12);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.fillText(race.message, VIEW_W / 2, VIEW_H / 2 - 48);
    }
  }

  drawMinimap(ctx, race) {
    const mw = 190;
    const mh = 128;
    const ox = VIEW_W - mw - 18;
    const oy = 16;
    ctx.fillStyle = 'rgba(10,10,18,0.55)';
    roundRect(ctx, ox - 8, oy - 8, mw + 16, mh + 16, 10);
    ctx.fill();
    const sx = mw / CONFIG.worldWidth;
    const sy = mh / CONFIG.worldHeight;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    this.minimapPts.forEach(([x, y], i) => {
      const px = ox + x * sx;
      const py = oy + y * sy;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    for (const car of race.cars) {
      ctx.fillStyle = car.isPlayer ? '#ffd166' : car.color;
      ctx.beginPath();
      ctx.arc(ox + car.x * sx, oy + car.y * sy, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawCountdown(ctx, race) {
    ctx.textAlign = 'center';
    const n = race.countdownValue;
    const label = n > 0 ? String(n) : 'GO!';
    ctx.font = 'bold 120px sans-serif';
    ctx.fillStyle = 'rgba(10,10,18,0.5)';
    ctx.beginPath();
    ctx.arc(VIEW_W / 2, VIEW_H / 2 - 20, 110, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = n > 0 ? '#ffffff' : '#7CFC00';
    ctx.fillText(label, VIEW_W / 2, VIEW_H / 2 + 22);
    ctx.font = 'bold 20px sans-serif';
    ctx.fillStyle = '#e8e8e8';
    ctx.fillText('Gas saat GO! — tahan ↑', VIEW_W / 2, VIEW_H / 2 + 150);
  }

  drawFinish(ctx, race) {
    const pos = race.playerPosition();
    ctx.fillStyle = 'rgba(10,10,18,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 84px sans-serif';
    ctx.fillText('FINISH!', VIEW_W / 2, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(`Posisi akhir: ${pos}/8`, VIEW_W / 2, 330);
    ctx.font = '24px sans-serif';
    ctx.fillStyle = '#e8e8e8';
    ctx.fillText(`Waktu total  ${race.formatTime(race.raceTime)}`, VIEW_W / 2, 390);
    ctx.fillText(`Best lap  ${race.formatTime(race.bestLapTime)}`, VIEW_W / 2, 428);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Tekan R untuk balapan lagi', VIEW_W / 2, 500);
    // Standings.
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#e8e8e8';
    race.sortedCars().slice(0, 4).forEach((car, i) => {
      ctx.fillText(
        `${i + 1}. #${car.number} ${car.name} — ${race.formatTime(car.finishTime || race.raceTime)}`,
        VIEW_W / 2, 550 + i * 28,
      );
    });
  }

  drawPaused(ctx) {
    ctx.fillStyle = 'rgba(10,10,18,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText('PAUSE', VIEW_W / 2, VIEW_H / 2);
    ctx.font = '20px sans-serif';
    ctx.fillText('Tekan P untuk lanjut', VIEW_W / 2, VIEW_H / 2 + 44);
  }

  drawTitle(ctx, race) {
    // Title over the fitted track view.
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,10,18,0.55)';
    roundRect(ctx, VIEW_W / 2 - 330, 30, 660, 128, 14);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('LINTASAN SENJA', VIEW_W / 2, 92);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    ctx.fillText('Balapan top-down 2D  •  3 lap  •  8 mobil  •  nitro + drift', VIEW_W / 2, 130);
    // Car select.
    const chars = CONFIG.characters;
    ctx.font = 'bold 18px sans-serif';
    ctx.fillStyle = '#e8e8e8';
    ctx.fillText('PILIH MOBIL — tekan 1 / 2 / 3', VIEW_W / 2, 560);
    chars.forEach((ch, i) => {
      const cx = VIEW_W / 2 + (i - 1) * 220;
      const selected = race.characterIndex === i;
      ctx.fillStyle = selected ? 'rgba(255,209,102,0.9)' : 'rgba(10,10,18,0.6)';
      roundRect(ctx, cx - 95, 578, 190, 76, 10);
      ctx.fill();
      ctx.fillStyle = selected ? '#111111' : '#ffffff';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(`${ch.key}. ${ch.name}`, cx, 606);
      ctx.font = '15px sans-serif';
      ctx.fillText(ch.desc, cx, 630);
      ctx.fillStyle = ch.color;
      ctx.beginPath();
      ctx.arc(cx, 640, 8, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('Klik atau tekan Enter untuk mulai', VIEW_W / 2, 684);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#d8d8d8';
    ctx.fillText('↑/W gas   ↓/S rem   ←→/AD setir   Spasi nitro   P pause   R restart   M mute', VIEW_W / 2, 710);
  }
}
