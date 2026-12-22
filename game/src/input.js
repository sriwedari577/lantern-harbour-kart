// Keyboard + mouse input. Held keys steer/throttle/brake/drift; one-shot
// presses (use item, confirm, pause, restart) queue as flags the loop takes
// once, so a press between frames is never lost or double-counted. Mouse:
// click buttons (handled by main via hit regions), click the road to use an
// item, hold the mouse on the left/right half to steer as a fallback.
export const ACTION_USE = 1;
export const ACTION_CONFIRM = 2;
export const ACTION_PAUSE = 4;
export const ACTION_RESTART = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const DRIFT = new Set(['ShiftLeft', 'ShiftRight', 'Space']);
const USE = new Set(['KeyE', 'KeyF', 'Enter', 'ControlLeft', 'ControlRight']);

export function createInput(canvas, toLogical) {
  const held = { left: false, right: false, up: false, down: false, drift: false };
  let actions = 0;
  let mouseSteer = 0;
  let mouseDownAt = null;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (DRIFT.has(event.code)) { held.drift = true; if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (USE.has(event.code)) { if (!event.repeat) actions |= ACTION_USE | ACTION_CONFIRM; }
    else if (event.code === 'KeyP' || event.code === 'Escape') { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (event.code === 'KeyR') { if (!event.repeat) actions |= ACTION_RESTART; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (DRIFT.has(event.code)) held.drift = false;
  });
  window.addEventListener('blur', () => {
    held.left = held.right = held.up = held.down = held.drift = false;
    mouseSteer = 0;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    mouseDownAt = { x: p.x, y: p.y, t: performance.now() };
    actions |= ACTION_CONFIRM;
    canvas.dataset.clickX = String(Math.round(p.x));
    canvas.dataset.clickY = String(Math.round(p.y));
    mouseSteer = p.x < 430 ? -1 : p.x > 850 ? 1 : 0;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!mouseDownAt) return;
    const p = toLogical(event);
    mouseSteer = p.x < 430 ? -1 : p.x > 850 ? 1 : 0;
  });
  const release = (event) => {
    if (mouseDownAt && performance.now() - mouseDownAt.t < 260) {
      const p = toLogical(event);
      // A short click on the road (not on a HUD button) fires the item.
      if (p.y > 150 && p.y < 620) actions |= ACTION_USE;
    }
    mouseDownAt = null;
    mouseSteer = 0;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', () => { mouseDownAt = null; mouseSteer = 0; });

  return {
    /** The per-step driving input world.stepRace expects. */
    driving() {
      const steer = (held.right ? 1 : 0) - (held.left ? 1 : 0) || mouseSteer;
      return {
        steer,
        throttle: held.up || mouseSteer !== 0,
        brake: held.down,
        drift: held.drift,
        useItem: false, // set by main when ACTION_USE is taken
      };
    },
    takeActions() { const taken = actions; actions = 0; return taken; },
    lastClick() {
      const x = Number(canvas.dataset.clickX); const y = Number(canvas.dataset.clickY);
      return Number.isFinite(x) ? { x, y } : null;
    },
  };
}
