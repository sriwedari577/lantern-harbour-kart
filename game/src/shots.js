// Deterministic screenshot scenes behind ?shot=1..4&seed=1. Each scene puts
// the real race state into a representative moment — cover drift, starting
// grid, item pickup, finish — so screenshots are honest renders of the game,
// identical on every machine. Returns render options for main.js.
import { LAPS, MAX_SPEED, SEGMENT_LENGTH } from './config.js';
import { createRace, raceDistance, updatePositions } from './world.js';

function place(state, kart, progress, x, speed = MAX_SPEED * 0.92) {
  kart.progress = progress;
  kart.x = x;
  kart.speed = speed;
}

// Shot 1 (cover): mid-race, lap 2, player large in the foreground mid-drift
// with sparks and boost flames, rivals alongside, a glowing item row ahead,
// market bend curving away. Caption + lap/position HUD readable at thumbnail.
function coverScene(state) {
  const track = state.track;
  state.phase = 'racing';
  state.time = 74.4;
  // Sit just before the second item row, on the market sweep.
  const rowAt = track.itemRows[1];
  const base = track.length + rowAt - SEGMENT_LENGTH * 19;
  const p = state.player;
  place(state, p, base, -0.28, MAX_SPEED * 1.02);
  p.drifting = true; p.driftDir = 1; p.driftCharge = 1.25; p.boostT = 0.9;
  p.steerVisual = 0.85; p.item = 'tart'; p.lap = 2; p.lapStart = 38;
  const rivals = [
    [SEGMENT_LENGTH * 5, -0.62], [SEGMENT_LENGTH * 7, 0.36],
    [SEGMENT_LENGTH * 10, 0.08], [-SEGMENT_LENGTH * 4, 0.55],
    [-SEGMENT_LENGTH * 7, -0.6], [-SEGMENT_LENGTH * 10, 0.2],
    [-SEGMENT_LENGTH * 13, -0.3],
  ];
  rivals.forEach(([ahead, x], i) => {
    const kart = state.karts[i + 1];
    place(state, kart, base + ahead, x, MAX_SPEED * (0.9 + i * 0.012));
    kart.lap = 2;
    if (i === 0) { kart.drifting = true; kart.driftDir = 1; kart.driftCharge = 0.8; }
    if (i === 1) kart.shieldT = 5;
  });
  state.message = 'DRIFT BOOST!';
  state.messageT = 1.6;
  updatePositions(state);
  return {};
}

// Shot 2: the starting grid — all 8 karts in two columns under the
// start/finish arch, countdown lights lit, grandstand and bunting behind.
function gridScene(state) {
  state.phase = 'countdown';
  state.countdown = 1.4; // two lights lit
  state.time = 0;
  // Grid slots are already set by createRace (progress < 0); camera sits
  // behind the last row so every kart and the arch are in frame.
  for (const kart of state.karts) kart.speed = 0;
  updatePositions(state);
  return { camProgress: -SEGMENT_LENGTH * 23, showPlayer: true, camX: 0, camHeight: 1.85 };
}

// Shot 3: item moment — the player has just rolled a Turbo Tart from the box
// row and fired it; a rival ahead spins on soap, another wobbles bell-rung,
// shield bubble up on a third. Item slot, flames and reactions all visible.
function itemScene(state) {
  const track = state.track;
  state.phase = 'racing';
  state.time = 41.2;
  const rowAt = track.itemRows[3];
  const base = rowAt - SEGMENT_LENGTH * 14;
  const p = state.player;
  place(state, p, base, -0.38, MAX_SPEED * 1.18);
  p.boostT = 1.4; p.item = null; p.roulette = 0.5; p.rouletteShown = 'tart';
  p.pendingItem = 'tart'; p.lap = 1; p.steerVisual = -0.3;
  state.takenBoxes.add('2:0:2'); // the box just collected, behind us
  const rivals = [
    [SEGMENT_LENGTH * 7.5, 0.42, (k) => { k.spinT = 0.8; k.speed = MAX_SPEED * 0.3; }],
    [SEGMENT_LENGTH * 5, -0.68, (k) => { k.wobbleT = 1.6; }],
    [SEGMENT_LENGTH * 11.5, -0.55, (k) => { k.shieldT = 6; }],
    [SEGMENT_LENGTH * 20, 0.66, () => {}],
    [-SEGMENT_LENGTH * 5, -0.55, () => {}],
    [-SEGMENT_LENGTH * 9, 0.4, () => {}],
    [SEGMENT_LENGTH * 24, -0.6, () => {}],
  ];
  rivals.forEach(([ahead, x, tweak], i) => {
    const kart = state.karts[i + 1];
    place(state, kart, base + ahead, x, MAX_SPEED * 0.9);
    tweak(kart);
  });
  state.slicks.push({ progress: base + SEGMENT_LENGTH * 7.5, x: 0.42, owner: 0, age: 2 });
  state.slicks.push({ progress: base + SEGMENT_LENGTH * 6.5, x: 0.1, owner: 3, age: 4 });
  state.message = 'TURBO TART!';
  state.messageT = 1.7;
  updatePositions(state);
  return {};
}

// Shot 4: final lap finish — player crosses the checkered line first under
// the arch, confetti falling, results panel with the full order.
function finishScene(state) {
  const track = state.track;
  state.phase = 'finished';
  state.time = 168.6;
  const finishAt = raceDistance(state);
  const p = state.player;
  place(state, p, finishAt + SEGMENT_LENGTH * 2.2, -0.12, MAX_SPEED * 0.98);
  p.finished = true; p.finishTime = 168.6; p.bestLap = 54.2; p.lap = LAPS;
  p.boostT = 0.6; p.steerVisual = 0.2;
  const gaps = [3.1, 5.8, 8.4, 11.9, 15.2, 19.6, 24.3];
  gaps.forEach((gap, i) => {
    const kart = state.karts[i + 1];
    const done = i < 3;
    place(state, kart, finishAt - SEGMENT_LENGTH * (4 + i * 4.5), [-0.55, 0.5, -0.2, 0.66, -0.68, 0.25, -0.4][i], MAX_SPEED * 0.9);
    kart.lap = LAPS;
    if (done) { kart.finished = true; kart.finishTime = 168.6 + gap; kart.progress = finishAt + SEGMENT_LENGTH * (1 - i * 0.4); }
  });
  updatePositions(state);
  state.results = [...state.karts].sort((a, b) => a.position - b.position).map((k, i) => ({
    name: k.driver.name, short: k.driver.short, colour: k.driver.colour,
    isPlayer: k.isPlayer, position: i + 1,
    time: k.finished ? k.finishTime : Infinity,
  }));
  state.message = '';
  state.messageT = 0;
  // Camera just past the line so checkers + arch frame the results panel.
  return { camProgress: finishAt - SEGMENT_LENGTH * 15, confetti: true, playerScale: 0.92, playerX: 285 };
}

export function stageShot(name, seed = 1) {
  const state = createRace(seed);
  const scenes = { 1: coverScene, 2: gridScene, 3: itemScene, 4: finishScene };
  const scene = scenes[name] || scenes[1];
  const opts = scene(state);
  return { state, opts: { screen: 'race', ...opts } };
}
