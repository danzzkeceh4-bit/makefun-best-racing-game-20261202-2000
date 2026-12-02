# Lintasan Senja

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/danzzkeceh4-bit/makefun-best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/danzzkeceh4-bit/makefun-best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![Build](https://github.com/danzzkeceh4-bit/makefun-best-racing-game-20261202-2000/actions/workflows/ci.yml/badge.svg)](https://github.com/danzzkeceh4-bit/makefun-best-racing-game-20261202-2000/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![make.fun bounty](https://img.shields.io/badge/make.fun-best--racing--game-ff7a1a)](https://make.fun/bounty/best-racing-game-20261202-2000)

Balapan top-down 2D di lintasan "Senja": oval memanjang dengan hairpin tajam di
ujung barat dan S-curve di timur, mengelilingi danau senja. 3 lap, 8 mobil,
nitro + drift, melawan 7 rival AI yang tetap rapat sampai garis finish.

![Lintasan Senja — title screen](screenshots/1-title.jpg)

## Cara main

Buka `game/index.html` lewat server statis apa pun (atau `node serve.ts` lalu
buka http://localhost:8080). Tanpa network, tanpa aset eksternal — semua
gambar dan suara dibuat dari kode.

| Kontrol | Aksi |
|---|---|
| ↑ / W | Gas |
| ↓ / S | Rem / mundur (tahan + setir = drift) |
| ← → / A D | Setir |
| Spasi | Nitro (isi ulang 1 tabung tiap lap) |
| 1 / 2 / 3 | Pilih mobil di title screen: Kilat / Badak / Angin |
| P | Pause |
| R | Restart instan |
| M | Mute |

## Aturan balapan

- **3 lap** mengelilingi trek Senja. Posisi live, waktu lap, dan delta vs best lap.
- **Hairpin barat** memberi reward buat yang rem lebih awal; potong rumput =
  grip turun 40% + debu, dan danau di tengah trek memperlambat mobil yang
  nyemplung.
- **Drift**: setir tajam + rem di tikungan = asap, jejak ban, dan boost kecil
  keluar tikungan.
- **AI rubber-banding lembut**: rival yang tertinggal sedikit lebih cepat,
  yang di depan sedikit lebih lambat — rombongan tetap rapat.

## Struktur

- `game/index.html` — canvas 1280×720, load `src/main.js`
- `game/src/track.js` — trek (spline Catmull-Rom, hairpin + S-curve, danau)
- `game/src/car.js` — fisika mobil (akselerasi, grip, drift, nitro)
- `game/src/ai.js` — rival AI (racing line, skill, rubber-banding)
- `game/src/race.js` — lap, posisi, waktu, countdown, finish
- `game/src/render.js` — kamera, trek, mobil, HUD
- `game/src/audio.js` — suara synth WebAudio (mesin, drift, nitro, finish)
- `game/src/random.js` — RNG seeded (mulberry32) untuk screenshot deterministik
- `game/src/config.js` — konstanta tuning + 3 karakter mobil
- `game/src/shots.js` — mode `?shot=` untuk screenshot deterministik
- `main.ts` — build dossier (Node 22, `MAKEFUN_OUTPUT_DIR=out node main.ts`)
- `serve.ts` — server statis lokal untuk play-test

## Screenshot

Diambil dari game sendiri (headless Chrome, 1280×720, `seed=7`):

1. `1-title.jpg` — title screen + trek mini (`?shot=title`)
2. `2-race.jpg` — lap 2, rombongan rapat di S-curve (`?shot=race`)
3. `3-drift.jpg` — drift di hairpin (`?shot=drift`)
4. `4-finish.jpg` — melewati garis finish, lap 3 (`?shot=finish`)

## Lisensi

MIT — lihat [LICENSE](./LICENSE).
