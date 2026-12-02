// config.js — tuning constants for Lintasan Senja.
// All speeds in world px/s, angles in radians, times in seconds.

export const CONFIG = {
  // World / track
  worldWidth: 2800,
  worldHeight: 1900,
  trackWidth: 116,
  halfWidth: 58,
  totalLaps: 3,
  // Lap length target: ~45-60s per lap at race pace.
  // Track length comes out ~5200px; race pace ~110px/s avg through corners.
  carLength: 34,
  carWidth: 17,
  // Player car characters (keys 1/2/3 on the title screen)
  characters: [
    { name: 'Kilat', key: '1', color: '#ff7a1a', topSpeed: 218, accel: 150, grip: 2.6, nitroTanks: 2, nitroPower: 1.45, desc: 'Cepat, grip rendah' },
    { name: 'Badak', key: '2', color: '#2e9e5b', topSpeed: 192, accel: 165, grip: 3.4, nitroTanks: 2, nitroPower: 1.4, desc: 'Grip tinggi, lambat' },
    { name: 'Angin', key: '3', color: '#3a86ff', topSpeed: 205, accel: 158, grip: 3.0, nitroTanks: 3, nitroPower: 1.5, desc: 'Seimbang, nitro besar' },
  ],
  // AI rivals: name, colour, skill (0..1), silhouette
  rivals: [
    { name: 'Raka', color: '#e63946', skill: 0.97, shape: 'f1' },
    { name: 'Sinta', color: '#f4d35e', skill: 0.93, shape: 'gt' },
    { name: 'Bimo', color: '#8338ec', skill: 0.9, shape: 'f1' },
    { name: 'Laras', color: '#06d6a0', skill: 0.86, shape: 'gt' },
    { name: 'Dimas', color: '#ef476f', skill: 0.82, shape: 'stock' },
    { name: 'Nadia', color: '#118ab2', skill: 0.78, shape: 'stock' },
    { name: 'Tono', color: '#8d99ae', skill: 0.72, shape: 'gt' },
  ],
  // Physics
  brakeForce: 320,
  reverseMax: 110,
  drag: 0.22, // per-second proportional drag
  offTrackGrip: 0.55, // grip multiplier on grass
  offTrackTopSpeed: 0.62, // top-speed multiplier on grass
  driftGrip: 0.45, // velocity-alignment rate while drifting
  normalGrip: 6.5, // velocity-alignment rate (higher = less slide)
  driftBoost: 26, // small speed bonus on drift exit
  nitroDuration: 2.2,
  // Rubber-banding: rivals behind the player get a small boost,
  // rivals ahead get a small penalty, so the pack stays close.
  rubberBand: 0.055,
  // Camera
  viewWidth: 1280,
  viewHeight: 720,
  // Audio
  engineBaseHz: 62,
};

export const TRACK_POINTS = [
  // Centreline control points (world px, y down), clockwise.
  // First point is mid top-straight, so arc distance 0 is the start line.
  // Top straight runs west->east; hairpin bites the west end;
  // the east end wiggles into an S-curve around the lake.
  [1450, 275],
  [1980, 300],
  [2380, 380],
  [2590, 620],
  [2440, 900],
  [2600, 1180],
  [2380, 1450],
  [1980, 1580],
  [1450, 1620],
  [900, 1580],
  [520, 1480],
  [300, 1280],
  [210, 1080],
  [175, 950], // hairpin tip, west
  [215, 820],
  [300, 640],
  [420, 330],
  [900, 285],
];

export const LAKE = { x: 1400, y: 950, rx: 620, ry: 330 };
