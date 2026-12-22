// Race rules and state — no DOM, no drawing. Eight karts (you + 7 AI rivals)
// run 3 laps of the festival pier: steering, drifting for boost, item boxes
// with position-weighted pickups, soap slicks, a pier shortcut, off-road
// slowdown, live positions, laps and a finish order. stepRace() advances one
// fixed step and returns event names the shell turns into sound/announcements.
import {
  ACCEL, BOOST_SPEED, BRAKE, CENTRIFUGAL, DECEL, DRIVERS, ITEM_IDS, LAPS,
  MAX_SPEED, OFFROAD_LIMIT, PLAYER_Z, SEGMENT_LENGTH,
} from './config.js';
import { buildTrack } from './track.js';
import { clamp, makeRandom } from './random.js';

export const BOX_OFFSETS = [-0.8, -0.4, 0, 0.4, 0.8]; // five boxes across the road
const KART_HALF_W = 0.16;                               // kart width in road units

function makeKart(driver, i, rand) {
  // Starting grid: two columns, four rows, player last-but-one so the first
  // lap is a fight through the pack (and comebacks matter immediately).
  const order = [1, 2, 3, 4, 5, 6, 0, 7];
  const slot = order.indexOf(i);
  return {
    id: i, driver, isPlayer: i === 0,
    progress: -slot * SEGMENT_LENGTH * 3.0,   // distance along race, may be < 0 on grid
    x: (slot % 2 === 0 ? -1 : 1) * (Math.floor(slot / 2) % 2 === 0 ? 0.62 : 0.3), // staggered grid columns
    speed: 0, steerVisual: 0,
    item: null, roulette: 0, rouletteShown: null,
    boostT: 0, shieldT: 0, spinT: 0, wobbleT: 0, bellT: 0,
    drifting: false, driftDir: 0, driftCharge: 0,
    finished: false, finishTime: Infinity, position: slot + 1,
    lap: 1, bestLap: Infinity, lapStart: 0,
    skill: i === 0 ? 1 : 0.955 + rand() * 0.055,  // AI top-speed factor
    aggression: 0.5 + rand() * 0.5,
    laneBias: (rand() - 0.5) * 0.9,
    wobblePhase: rand() * Math.PI * 2,
    itemCooldown: 2 + rand() * 4,
    offroad: false, onShortcut: false,
  };
}

export function createRace(seed = 1) {
  const rand = makeRandom(seed * 31 + 7);
  const track = buildTrack(seed);
  const state = {
    seed, track, rand,
    phase: 'countdown',          // countdown -> racing -> finished
    countdown: 3.6, time: 0, message: '', messageT: 0,
    karts: DRIVERS.map((d, i) => makeKart(d, i, rand)),
    slicks: [],                  // dropped soap: {progress, x, owner, age}
    takenBoxes: new Set(),       // "rowIndex:lap:box" already collected
    results: [], confettiSeed: rand(),
    events: [],
  };
  state.player = state.karts[0];
  updatePositions(state);
  return state;
}

export function raceDistance(state) { return LAPS * state.track.length; }
export function lapOf(state, kart) {
  return clamp(Math.floor(Math.max(0, kart.progress) / state.track.length) + 1, 1, LAPS);
}

export function updatePositions(state) {
  const sorted = [...state.karts].sort((a, b) =>
    (a.finished && b.finished ? a.finishTime - b.finishTime : b.progress - a.progress));
  sorted.forEach((k, i) => { k.position = i + 1; });
  return sorted;
}

// Position-weighted item table: last place is far likelier to draw the Turbo
// Tart / Harbour Bell comeback tools; the leader mostly draws defence.
export function rollItem(state, kart) {
  const p = kart.position; // 1..8
  const weights = {
    tart: 6 + p * 3.2,
    bubble: 16 - p,
    soap: 14 - p * 0.6,
    bell: p >= 5 ? 4 + p : 1.5,
  };
  let total = 0;
  for (const id of ITEM_IDS) total += weights[id];
  let roll = state.rand() * total;
  for (const id of ITEM_IDS) { roll -= weights[id]; if (roll <= 0) return id; }
  return 'tart';
}

function grantItem(state, kart) {
  if (kart.item || kart.roulette > 0) return false;
  kart.roulette = 0.85;
  kart.pendingItem = rollItem(state, kart);
  if (kart.isPlayer) state.events.push('itembox');
  return true;
}

export function useItem(state, kart) {
  if (!kart.item || kart.spinT > 0) return false;
  const item = kart.item;
  kart.item = null;
  if (item === 'tart') { kart.boostT = Math.max(kart.boostT, 1.7); }
  if (item === 'bubble') { kart.shieldT = 9; }
  if (item === 'soap') {
    state.slicks.push({ progress: kart.progress - SEGMENT_LENGTH * 1.6, x: kart.x, owner: kart.id, age: 0 });
  }
  if (item === 'bell') {
    for (const other of state.karts) {
      if (other === kart || other.finished) continue;
      const gap = other.progress - kart.progress;
      if (gap > -SEGMENT_LENGTH * 6 && gap < SEGMENT_LENGTH * 55) other.wobbleT = Math.max(other.wobbleT, 2.1);
    }
    kart.bellT = 1.2;
  }
  if (kart.isPlayer) state.events.push(`use:${item}`);
  return true;
}

function hitKart(state, kart, cause) {
  if (kart.spinT > 0 || kart.finished) return;
  if (kart.shieldT > 0) {
    kart.shieldT = 0;
    if (kart.isPlayer) { state.events.push('shieldblock'); flash(state, 'Bubble Shield blocked it!'); }
    return;
  }
  kart.spinT = 1.15;
  kart.speed *= 0.22;
  kart.drifting = false; kart.driftCharge = 0;
  if (kart.isPlayer) { state.events.push('spin'); flash(state, cause === 'soap' ? 'Soap! You spin out!' : 'Spun out!'); }
}

function flash(state, text) { state.message = text; state.messageT = 2.2; }

// Item-box pickup: crossing a row's distance within a box's lane, once per
// lap per box. Boxes respawn next lap, so the row is a resource to race for.
function checkItemBoxes(state, kart, prevProgress) {
  const track = state.track;
  for (let r = 0; r < track.itemRows.length; r++) {
    const lapBase = Math.floor(Math.max(0, kart.progress) / track.length) * track.length;
    for (const base of [lapBase - track.length, lapBase, lapBase + track.length]) {
      const rowAt = base + track.itemRows[r];
      if (prevProgress < rowAt && kart.progress >= rowAt) {
        for (let b = 0; b < BOX_OFFSETS.length; b++) {
          if (Math.abs(kart.x - BOX_OFFSETS[b]) < 0.24) {
            const key = `${r}:${Math.round(base / track.length)}:${b}`;
            if (!state.takenBoxes.has(key) && grantItem(state, kart)) state.takenBoxes.add(key);
          }
        }
      }
    }
  }
}

function checkSlicks(state, kart, prevProgress) {
  for (const slick of state.slicks) {
    if (slick.owner === kart.id && slick.age < 1.2) continue;
    const crossed = prevProgress - SEGMENT_LENGTH * 0.4 <= slick.progress && kart.progress + SEGMENT_LENGTH * 0.4 >= slick.progress;
    if (crossed && Math.abs(slick.x - kart.x) < 0.2) {
      slick.age = 999; // consumed
      hitKart(state, kart, 'soap');
    }
  }
}

// AI driver: aim for a racing line (inside of the coming bend plus a personal
// lane bias), brake for sharp curves, drift the fast bends, use items, and
// rubber-band gently so the pack stays a race, never a procession.
function aiInput(state, kart, dt) {
  const track = state.track;
  const curve = track.curveAhead(kart.progress + PLAYER_Z, 16);
  const playerGap = state.player.progress - kart.progress;
  const rubber = clamp(playerGap / (SEGMENT_LENGTH * 220), -0.035, 0.075);
  let targetSpeed = MAX_SPEED * (kart.skill + rubber);
  if (Math.abs(curve) > 3.4) targetSpeed *= 0.78;
  else if (Math.abs(curve) > 2.2) targetSpeed *= 0.88;
  if (kart.wobbleT > 0) targetSpeed *= 0.72;
  if (kart.boostT > 0) targetSpeed = BOOST_SPEED * 0.97;

  const line = clamp(-curve * 0.16 + kart.laneBias * 0.55 +
    Math.sin(state.time * 0.7 + kart.wobblePhase) * 0.14, -0.78, 0.78);
  // Avoid the kart directly ahead by swinging to the other side.
  let avoid = 0;
  for (const other of state.karts) {
    if (other === kart) continue;
    const gap = other.progress - kart.progress;
    if (gap > 0 && gap < SEGMENT_LENGTH * 7 && Math.abs(other.x - kart.x) < 0.34) {
      avoid = kart.x <= other.x ? -0.55 : 0.55;
      if (kart.aggression < 0.62) targetSpeed *= 0.94;
    }
  }
  const wantX = clamp(line + avoid, -0.88, 0.88);
  const steer = clamp((wantX - kart.x) * 2.4, -1, 1);
  const drift = Math.abs(curve) > 2.6 && kart.speed > MAX_SPEED * 0.62 && Math.sign(steer) === Math.sign(curve);

  kart.itemCooldown -= dt;
  if (kart.item && kart.itemCooldown <= 0) {
    const ahead = state.karts.some((o) => o !== kart && o.progress > kart.progress && o.progress - kart.progress < SEGMENT_LENGTH * 30);
    if (kart.item !== 'soap' || !ahead) { useItem(state, kart); kart.itemCooldown = 3 + state.rand() * 5; }
  }
  return { steer, throttle: kart.speed < targetSpeed, brake: kart.speed > targetSpeed * 1.06, drift, targetSpeed };
}

function stepKart(state, kart, input, dt) {
  const track = state.track;
  const prevProgress = kart.progress;
  const seg = track.segmentAt(kart.progress + PLAYER_Z);
  const speedPct = kart.speed / MAX_SPEED;

  // Timers.
  for (const key of ['boostT', 'shieldT', 'spinT', 'wobbleT', 'bellT']) kart[key] = Math.max(0, kart[key] - dt);
  if (kart.roulette > 0) {
    kart.roulette -= dt;
    kart.rouletteShown = ITEM_IDS[Math.floor(state.time * 14 + kart.id) % ITEM_IDS.length];
    if (kart.roulette <= 0) {
      kart.item = kart.pendingItem || 'tart';
      kart.rouletteShown = kart.item;
      if (kart.isPlayer) state.events.push('itemready');
    }
  }

  const spinning = kart.spinT > 0;
  const topSpeed = kart.boostT > 0 ? BOOST_SPEED : MAX_SPEED * (kart.isPlayer ? 1 : kart.skill + 0.06);

  // Steering & drift: hold drift while steering at speed to charge; release
  // with a full-ish charge for a boost whose size matches the charge.
  const steer = spinning ? 0 : clamp(input.steer || 0, -1, 1);
  kart.steerVisual += (steer - kart.steerVisual) * Math.min(1, dt * 10);
  const wantDrift = !spinning && input.drift && steer !== 0 && kart.speed > MAX_SPEED * 0.42;
  if (wantDrift && !kart.drifting) { kart.drifting = true; kart.driftDir = Math.sign(steer); kart.driftCharge = 0; }
  if (kart.drifting) {
    if (!input.drift || kart.speed < MAX_SPEED * 0.3) {
      if (kart.driftCharge > 0.45) {
        kart.boostT = Math.max(kart.boostT, 0.55 + kart.driftCharge * 0.85);
        if (kart.isPlayer) state.events.push('driftboost');
      }
      kart.drifting = false; kart.driftCharge = 0;
    } else {
      kart.driftCharge = Math.min(1.6, kart.driftCharge + dt * (0.55 + Math.abs(seg.curve) * 0.16));
    }
  }
  const steerRate = (kart.drifting ? 3.1 : 2.15) * (0.35 + speedPct * 0.85);
  kart.x += steer * steerRate * dt * (kart.drifting ? 0.82 : 1);
  // Centrifugal push: bends throw you wide unless you drift through them.
  kart.x -= seg.curve * CENTRIFUGAL * speedPct * dt * (kart.drifting ? 0.35 : 1);
  if (kart.wobbleT > 0) kart.x += Math.sin(state.time * 17 + kart.wobblePhase) * dt * 0.85;
  kart.x = clamp(kart.x, -2.3, 2.3);

  // Shortcut: the plank pier along the right of the pier section is narrow
  // but fast — no off-road drag and a tailwind, if you can hold the line.
  kart.onShortcut = seg.shortcut && kart.x > 1.02 && kart.x < 1.72;
  kart.offroad = Math.abs(kart.x) > 1 && !kart.onShortcut;

  // Longitudinal physics.
  if (state.phase === 'countdown') {
    kart.speed = 0;
  } else if (spinning) {
    kart.speed = Math.max(0, kart.speed + DECEL * 2.2 * dt);
  } else if (input.throttle) {
    kart.speed += ACCEL * (kart.boostT > 0 ? 1.5 : 1) * dt;
  } else if (input.brake) {
    kart.speed += BRAKE * dt;
  } else {
    kart.speed += DECEL * dt;
  }
  if (kart.offroad && kart.speed > OFFROAD_LIMIT) kart.speed = Math.max(OFFROAD_LIMIT, kart.speed + DECEL * 6.5 * dt);
  if (kart.onShortcut && input.throttle) kart.speed += ACCEL * 0.55 * dt; // pier tailwind
  kart.speed = clamp(kart.speed, 0, Math.max(topSpeed, kart.boostT > 0 ? BOOST_SPEED : 0));

  kart.progress += kart.speed * dt;

  // Lap timing for the player HUD / results.
  const lap = lapOf(state, kart);
  if (lap !== kart.lap) {
    if (kart.isPlayer && state.phase === 'racing') {
      const lapTime = state.time - kart.lapStart;
      kart.bestLap = Math.min(kart.bestLap, lapTime);
      flash(state, lap >= LAPS ? 'FINAL LAP!' : `Lap ${lap} of ${LAPS}`);
      state.events.push('lap');
    }
    kart.lap = lap;
    kart.lapStart = state.time;
  }

  if (!kart.finished && kart.progress >= raceDistance(state)) {
    kart.finished = true;
    kart.finishTime = state.time;
    if (kart.isPlayer) { state.events.push('finish'); flash(state, 'FINISH!'); }
  }

  if (state.phase === 'racing') {
    checkItemBoxes(state, kart, prevProgress);
    checkSlicks(state, kart, prevProgress);
  }
}

// Kart-to-kart bumps: overlapping rivals shove apart; a much faster kart
// rear-ending a slower one loses speed (shield turns the tables once).
function resolveBumps(state) {
  const karts = state.karts;
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i]; const b = karts[j];
      if (Math.abs(a.progress - b.progress) < SEGMENT_LENGTH * 0.85 && Math.abs(a.x - b.x) < KART_HALF_W * 2) {
        const push = (KART_HALF_W * 2 - Math.abs(a.x - b.x)) * 0.5 * (a.x <= b.x ? -1 : 1);
        a.x += push; b.x -= push;
        const faster = a.speed > b.speed ? a : b;
        const slower = faster === a ? b : a;
        if (faster.speed - slower.speed > MAX_SPEED * 0.34 && faster.boostT <= 0) {
          faster.speed = slower.speed + MAX_SPEED * 0.08;
          if (faster.isPlayer) state.events.push('bump');
        }
      }
    }
  }
}

export function stepRace(state, playerInput, dt) {
  state.events.length = 0;
  if (state.messageT > 0) state.messageT -= dt;
  for (const slick of state.slicks) slick.age += dt;
  state.slicks = state.slicks.filter((s) => s.age < 26);

  if (state.phase === 'countdown') {
    const before = Math.ceil(state.countdown);
    state.countdown -= dt;
    const after = Math.ceil(state.countdown);
    if (after !== before && after > 0) state.events.push('count');
    if (state.countdown <= 0) {
      state.phase = 'racing';
      state.time = 0;
      for (const k of state.karts) k.lapStart = 0;
      flash(state, 'GO!');
      state.events.push('go');
    }
    return state.events;
  }

  state.time += dt;
  for (const kart of state.karts) {
    if (kart.finished) { // victory cruise: keep rolling, gently
      kart.speed = Math.max(MAX_SPEED * 0.4, kart.speed - MAX_SPEED * 0.1 * dt);
      kart.progress += kart.speed * dt;
      continue;
    }
    const input = kart.isPlayer ? playerInput : aiInput(state, kart, dt);
    if (kart.isPlayer && playerInput.useItem) useItem(state, kart);
    stepKart(state, kart, input, dt);
  }
  resolveBumps(state);
  updatePositions(state);

  if (state.player.finished && state.phase === 'racing') {
    // Let the field settle into a results order: finished by time, rest by progress.
    state.phase = 'finished';
    state.results = updatePositions(state).map((k) => ({
      name: k.driver.name, short: k.driver.short, colour: k.driver.colour,
      isPlayer: k.isPlayer, position: k.position,
      time: k.finished ? k.finishTime : Infinity,
    }));
  }
  return state.events;
}

// Autopilot for ?auto=1 demo and the headless selftest: the same racing-line
// brain the AI uses, plus item use and shortcut hunting, proving a full race
// (laps, items, finish) is completable end to end.
export function autopilotInput(state) {
  const kart = state.player;
  const track = state.track;
  const curve = track.curveAhead(kart.progress + PLAYER_Z, 16);
  const seg = track.segmentAt(kart.progress + PLAYER_Z * 2);
  let wantX = clamp(-curve * 0.16, -0.75, 0.75);
  if (seg.shortcut) wantX = 1.36; // take the pier shortcut
  // Hunt the nearest item box when empty-handed.
  if (!kart.item && kart.roulette <= 0) {
    const lapBase = Math.floor(Math.max(0, kart.progress) / track.length) * track.length;
    for (const row of track.itemRows) {
      const at = lapBase + row;
      if (at > kart.progress && at - kart.progress < SEGMENT_LENGTH * 60) {
        wantX = BOX_OFFSETS.reduce((best, o) => (Math.abs(o - kart.x) < Math.abs(best - kart.x) ? o : best), 0);
        break;
      }
    }
  }
  for (const slick of state.slicks) {
    const gap = slick.progress - kart.progress;
    if (gap > 0 && gap < SEGMENT_LENGTH * 22 && Math.abs(slick.x - kart.x) < 0.42) wantX = slick.x + (kart.x <= slick.x ? -0.62 : 0.62);
  }
  const steer = clamp((wantX - kart.x) * 2.6, -1, 1);
  const drift = Math.abs(curve) > 2.7 && kart.speed > MAX_SPEED * 0.6 && Math.sign(steer) === Math.sign(curve);
  return {
    steer, throttle: true, brake: Math.abs(curve) > 4.6 && kart.speed > MAX_SPEED * 0.86,
    drift, useItem: Boolean(kart.item) && kart.item !== 'soap' ? true : Boolean(kart.item) && kart.position <= 3,
  };
}
