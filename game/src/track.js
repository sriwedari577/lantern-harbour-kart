// The festival pier circuit: a closed loop of road segments, each with a
// curve, a hill height, roadside scenery, and flags for item rows, the pier
// shortcut and the start/finish line. Pure data — no DOM, so node can test it.
import { SEGMENT_LENGTH } from './config.js';
import { makeRandom, lerp } from './random.js';

const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);

// One named stretch of circuit. Sections chain curve+height smoothly so the
// road never kinks; `scene` tells the renderer what lines this stretch.
const SECTIONS = [
  // enter, hold, leave, curve, hill, scene
  [25, 25, 25, 0, 0, 'grandstand'],     // start/finish straight, crowd + arch
  [30, 30, 30, 2.2, 18, 'market'],      // Lantern Market sweep right
  [25, 25, 25, -3.4, 6, 'stalls'],      // tight left past the food stalls
  [20, 30, 20, 0, 42, 'ferris'],        // climb toward the big wheel
  [30, 30, 30, 4.6, -20, 'harbour'],    // fast harbour bend, boats alongside
  [25, 20, 25, -2.0, -14, 'pier'],      // pier shortcut runs along the right
  [20, 25, 20, 5.4, 10, 'lighthouse'],  // hairpin round the lighthouse
  [30, 30, 30, -1.6, 26, 'bunting'],    // bunting hill, gentle left
  [25, 25, 25, 3.0, -30, 'market'],     // downhill market esses begin
  [25, 25, 25, -3.0, -8, 'stalls'],     // ...and swing back
  [35, 35, 35, 0.8, 0, 'grandstand'],   // long run home to the line
];

export function buildTrack(seed = 1) {
  const rand = makeRandom(seed * 7919 + 13);
  const segments = [];
  let y = 0;
  const lastY = () => (segments.length ? segments[segments.length - 1].p2.world.y : 0);

  function addSegment(curve, y2, scene) {
    const n = segments.length;
    segments.push({
      index: n,
      curve,
      scene,
      p1: { world: { y: lastY(), z: n * SEGMENT_LENGTH }, camera: {}, screen: {} },
      p2: { world: { y: y2, z: (n + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
      sprites: [],
      karts: [],
      itemRow: false,
      shortcut: scene === 'pier',
      finish: false,
      fog: 0,
      clip: 0,
      looped: false,
      shade: Math.floor(n / 3) % 2, // rumble-strip banding every 3 segments
    });
  }

  function addRoad(enter, hold, leave, curve, hill, scene) {
    const startY = lastY();
    const endY = startY + hill * SEGMENT_LENGTH * 0.55;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total), scene);
    for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total), scene);
    for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total), scene);
    y = endY;
  }

  for (const [enter, hold, leave, curve, hill, scene] of SECTIONS) addRoad(enter, hold, leave, curve, hill, scene);

  // Close the loop: ease the final heights back to the start height so the
  // seam is invisible, then mark the finish line just past segment zero.
  const total = segments.length;
  const endY = segments[total - 1].p2.world.y;
  for (let n = 0; n < 40; n++) {
    const seg = segments[total - 40 + n];
    const t = n / 40;
    seg.p2.world.y = lerp(seg.p2.world.y, seg.p2.world.y - endY * t, 1);
    if (n + 1 < 40) segments[total - 40 + n + 1].p1.world.y = seg.p2.world.y;
  }
  segments[total - 1].p2.world.y = 0;
  segments[0].p1.world.y = 0;
  for (let i = 0; i < 4; i++) segments[i].finish = i < 2;

  // Roadside scenery, seeded so screenshots are stable. Sprites sit at a
  // lateral offset in road-width units (1 = road edge).
  const sceneryFor = {
    grandstand: ['stand', 'banner', 'lantern', 'crowd'],
    market: ['stall', 'lantern', 'crate', 'bunting'],
    stalls: ['stall', 'crate', 'lantern', 'flag'],
    ferris: ['lantern', 'flag', 'stall', 'bunting'],
    harbour: ['boat', 'lantern', 'crate', 'flag'],
    pier: ['boat', 'crate', 'lantern', 'flag'],
    lighthouse: ['rock', 'lantern', 'flag', 'boat'],
    bunting: ['bunting', 'lantern', 'stall', 'flag'],
  };
  for (const seg of segments) {
    if (seg.index % 4 === 0) {
      const kinds = sceneryFor[seg.scene] || ['lantern'];
      seg.sprites.push({ kind: kinds[Math.floor(rand() * kinds.length)], offset: -(1.55 + rand() * 0.9), seed: rand() });
    }
    if (seg.index % 4 === 2) {
      const kinds = sceneryFor[seg.scene] || ['flag'];
      seg.sprites.push({ kind: kinds[Math.floor(rand() * kinds.length)], offset: 1.55 + rand() * 0.9, seed: rand() });
    }
    if (seg.index % 12 === 0) seg.sprites.push({ kind: 'lantern', offset: -1.28, seed: rand() });
    if (seg.index % 12 === 6) seg.sprites.push({ kind: 'lantern', offset: 1.28, seed: rand() });
  }

  // Item rows: a glowing row of five pickup boxes across the road, spaced so
  // every lap offers several comeback chances. First row is early and famous.
  const itemRows = [];
  for (let i = 70; i < total - 30; i += 95) {
    segments[i].itemRow = true;
    itemRows.push(i * SEGMENT_LENGTH);
  }

  return {
    segments,
    length: total * SEGMENT_LENGTH,
    itemRows,
    segmentAt(z) {
      const n = segments.length;
      return segments[((Math.floor(z / SEGMENT_LENGTH) % n) + n) % n];
    },
    curveAhead(z, ahead = 14) {
      let sum = 0;
      for (let i = 0; i < ahead; i++) sum += this.segmentAt(z + i * SEGMENT_LENGTH).curve;
      return sum / ahead;
    },
  };
}
