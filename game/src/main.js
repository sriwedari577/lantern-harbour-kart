// Boot and the one loop: menu -> countdown grid -> 3-lap race -> results.
// Fixed 1/60s simulation steps whatever the display rate; rendering reads
// state only. ?seed=N fixes the race, ?auto=1 lets the autopilot drive (demo
// / playtest), ?shot=1..4&seed=1 stages a deterministic screenshot scene.
import { createRace, stepRace, autopilotInput } from './world.js';
import { createRenderer, BUTTONS } from './render.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, ACTION_USE } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import { ordinal } from './random.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261222;
const auto = params.get('auto') === '1';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();

function announce(message) { status.textContent = message; }

function runShot(name) {
  const { state, opts } = stageShot(name, seed);
  let painted = 0;
  function paint() {
    renderer.draw(state, opts);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (event) => renderer.toLogical(event));
  let state = createRace(seed);
  let screen = 'menu'; // menu | race | paused
  let accumulator = 0;
  let last = performance.now();
  let announcedFinish = false;

  function startRace() {
    state = createRace(seed);
    screen = 'race';
    accumulator = 0;
    announcedFinish = false;
    audio.unlock();
    announce('On the grid. Eight karts, three laps. Countdown starting.');
  }

  function inButton(click, button, dy = 0) {
    return click && click.x >= button.x && click.x <= button.x + button.w &&
      click.y >= button.y + dy && click.y <= button.y + dy + button.h;
  }

  function handleActions() {
    const actions = input.takeActions();
    if (!actions) return;
    audio.unlock();
    const click = input.lastClick();
    if (screen === 'menu') {
      if ((actions & ACTION_CONFIRM) && (inButton(click, BUTTONS.start, -36) || !click || click.y > 500)) startRace();
      else if (actions & ACTION_CONFIRM) startRace();
      return;
    }
    if (actions & ACTION_RESTART) { startRace(); return; }
    if (actions & ACTION_PAUSE) {
      screen = screen === 'paused' ? 'race' : 'paused';
      announce(screen === 'paused' ? 'Paused.' : 'Racing.');
      return;
    }
    if (state.phase === 'finished' && (actions & ACTION_CONFIRM)) {
      if (inButton(click, BUTTONS.restart, -84) || !click) startRace();
    }
    if ((actions & ACTION_USE) && screen === 'race') pendingUse = true;
  }

  let pendingUse = false;

  function step() {
    const driving = auto ? autopilotInput(state) : input.driving();
    if (pendingUse) { driving.useItem = true; pendingUse = false; }
    const events = stepRace(state, driving, STEP);
    for (const event of events) {
      audio.event(event);
      if (event === 'go') announce('Go! Lap 1 of 3.');
      if (event === 'lap') announce(`Lap ${state.player.lap} of 3, ${ordinal(state.player.position)} of 8.`);
      if (event === 'itemready') announce(`Item ready: ${state.player.item}. Press E to use it.`);
      if (event === 'finish' && !announcedFinish) {
        announcedFinish = true;
        announce(`Finished ${ordinal(state.player.position)} of 8 in ${state.player.finishTime.toFixed(1)} seconds.`);
      }
    }
    audio.engine(state.player.speed / 17000, state.player.drifting);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === 'race') {
      while (accumulator >= STEP) { step(); accumulator -= STEP; }
    } else {
      accumulator = 0;
      if (screen === 'menu') state.time += STEP; // ferris wheel + lanterns live behind the menu
    }
    // Menu backdrop: the grid under the arch, camera behind the last row.
    const opts = screen === 'menu'
      ? { screen: 'menu', camProgress: -28 * 200, showPlayer: true, camX: 0, camHeight: 2.1 }
      : { screen };
    renderer.draw(state, opts);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'race' && state.phase === 'racing') screen = 'paused';
  });

  announce('Lantern Harbour Kart. Press Space or click START RACE.');
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) runShot(shot);
else runGame();
