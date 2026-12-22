// All character and scenery drawing, in code: eight animal drivers in karts
// (back view, distinct ears/scarves/colours), market stalls, lanterns, boats,
// grandstands, item boxes and soap slicks. Every sprite is drawn around an
// anchor at its ground contact point, scaled by the road projection.
import { ITEMS } from './config.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

// One kart + driver, `w` pixels wide, anchored at bottom-centre (x, y).
// lean tilts the whole kart for steering/drift; flames/sparks/bubble/spin
// states are read straight off the kart so effects always match the rules.
export function drawKart(ctx, kart, x, y, w, time, opts = {}) {
  const d = kart.driver;
  const h = w * 0.92;
  ctx.save();
  ctx.translate(x, y);
  const lean = (opts.lean ?? kart.steerVisual ?? 0) * 0.09 + (kart.drifting ? kart.driftDir * 0.13 : 0);
  ctx.rotate(lean);
  if (kart.spinT > 0) ctx.rotate(Math.sin(time * 22) * 0.34);
  const bounce = Math.sin(time * 24 + kart.id * 2.1) * h * 0.008 * Math.min(1, kart.speed / 6000);
  ctx.translate(0, bounce);

  // Ground shadow.
  ctx.fillStyle = 'rgba(10,18,32,0.35)';
  ctx.beginPath(); ctx.ellipse(0, -h * 0.015, w * 0.52, h * 0.07, 0, 0, Math.PI * 2); ctx.fill();

  // Drift sparks at the rear wheels, colour climbing with charge.
  if (kart.drifting) {
    const charge = Math.min(1.6, kart.driftCharge);
    ctx.fillStyle = charge > 1 ? '#c084fc' : charge > 0.45 ? '#54d8ff' : '#ffd93d';
    for (let i = 0; i < 14; i++) {
      const s = i % 2 ? 1 : -1;
      const px = s * w * (0.42 + ((i * 37) % 10) / 46);
      const py = -h * 0.03 - ((i * 53) % 10) / 10 * h * 0.1;
      ctx.beginPath(); ctx.arc(px, py, Math.max(1.4, w * 0.016), 0, Math.PI * 2); ctx.fill();
    }
  }

  // Rear wheels with hubcaps.
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#151a26';
    rr(ctx, s * w * 0.5 - w * 0.11, -h * 0.3, w * 0.22, h * 0.3, w * 0.07); ctx.fill();
    ctx.fillStyle = '#e8edf5';
    ctx.beginPath(); ctx.arc(s * w * 0.5, -h * 0.15, w * 0.055, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = d.trim;
    ctx.beginPath(); ctx.arc(s * w * 0.5, -h * 0.15, w * 0.026, 0, Math.PI * 2); ctx.fill();
  }
  // Kart body: wide rear shell with side pods, a dark seat back (kept a
  // different colour from the jacket so the driver never merges into it),
  // and a low rear bumper instead of a shoulder-height spoiler — a wing at
  // arm height reads as a T-pose at thumbnail size.
  ctx.fillStyle = d.colour;
  rr(ctx, -w * 0.44, -h * 0.42, w * 0.88, h * 0.34, w * 0.13); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  rr(ctx, -w * 0.44, -h * 0.42, w * 0.88, h * 0.1, w * 0.05); ctx.fill();
  ctx.fillStyle = 'rgba(10,18,32,0.22)';
  rr(ctx, -w * 0.44, -h * 0.16, w * 0.88, h * 0.08, w * 0.04); ctx.fill();  // lower shading
  for (const s of [-1, 1]) { // side pods between seat and rear wheels
    ctx.fillStyle = d.colour;
    rr(ctx, s * w * 0.34 - w * 0.1, -h * 0.5, w * 0.2, h * 0.16, w * 0.06); ctx.fill();
    ctx.fillStyle = d.trim;
    rr(ctx, s * w * 0.34 - w * 0.1, -h * 0.5, w * 0.2, h * 0.045, w * 0.02); ctx.fill();
  }
  ctx.fillStyle = '#26324d';                                                // seat back
  rr(ctx, -w * 0.24, -h * 0.58, w * 0.48, h * 0.24, w * 0.09); ctx.fill();
  ctx.strokeStyle = d.trim; ctx.lineWidth = Math.max(1.5, w * 0.018);
  rr(ctx, -w * 0.24, -h * 0.58, w * 0.48, h * 0.24, w * 0.09); ctx.stroke(); // seat piping
  ctx.fillStyle = '#39445c';                                                // rear bumper
  rr(ctx, -w * 0.5, -h * 0.13, w * 1.0, h * 0.055, w * 0.025); ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#39445c';
    rr(ctx, s * w * 0.3 - w * 0.055, -h * 0.2, w * 0.11, h * 0.1, w * 0.03); ctx.fill();
  }
  // Number plate.
  ctx.fillStyle = '#ffffff';
  rr(ctx, -w * 0.11, -h * 0.34, w * 0.22, h * 0.17, w * 0.04); ctx.fill();
  ctx.fillStyle = '#17233b';
  ctx.font = `900 ${Math.max(8, w * 0.15)}px system-ui, sans-serif`;
  if (w > 40) ctx.fillText(String(kart.id + 1), 0, -h * 0.25);

  // Boost flames (drift boost or Turbo Tart) licking from both exhausts.
  if (kart.boostT > 0) {
    for (const s of [-1, 1]) {
      const fl = h * (0.24 + 0.07 * Math.sin(time * 46 + s));
      const grad = ctx.createLinearGradient(0, -h * 0.12, 0, -h * 0.12 + fl);
      grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.45, '#ff9f2e'); grad.addColorStop(1, 'rgba(226,59,59,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(s * w * 0.3 - w * 0.07, -h * 0.14);
      ctx.lineTo(s * w * 0.3 + w * 0.07, -h * 0.14);
      ctx.lineTo(s * w * 0.42, -h * 0.14 + fl);
      ctx.closePath(); ctx.fill();
    }
  }
  // Driver: tapered jacket with a centre stripe and collar, arms angled
  // down-forward to a visible steering wheel, scarf wrap + streaming tail.
  // fur is needed here for paws/tail, so resolve it before the head.
  const fur = { cat: '#f2a65a', badger: '#8a93a6', fox: '#e8762d', frog: '#57b95e', owl: '#8a6bb8', otter: '#9a6a4a', goat: '#efe9dc', penguin: '#2b3a55' }[d.animal] || '#cccccc';
  // Tail curling out beside the seat (cat/fox/otter) — species cue from behind.
  if (d.animal === 'cat' || d.animal === 'fox' || d.animal === 'otter') {
    ctx.strokeStyle = fur; ctx.lineWidth = Math.max(2, w * 0.045); ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.16, -h * 0.38);
    ctx.quadraticCurveTo(w * 0.44, -h * 0.34, w * 0.46, -h * (0.52 + 0.03 * Math.sin(time * 7 + kart.id)));
    ctx.stroke();
    ctx.fillStyle = '#fff7e0';
    ctx.beginPath(); ctx.arc(w * 0.46, -h * (0.52 + 0.03 * Math.sin(time * 7 + kart.id)), w * 0.032, 0, Math.PI * 2); ctx.fill();
  }
  // Jacket torso: narrow waist, broad shoulders, shaded sides, white stripe.
  ctx.fillStyle = d.trim;
  ctx.beginPath();
  ctx.moveTo(-w * 0.13, -h * 0.4);
  ctx.quadraticCurveTo(-w * 0.2, -h * 0.52, -w * 0.185, -h * 0.63);
  ctx.quadraticCurveTo(-w * 0.17, -h * 0.69, -w * 0.08, -h * 0.7);
  ctx.lineTo(w * 0.08, -h * 0.7);
  ctx.quadraticCurveTo(w * 0.17, -h * 0.69, w * 0.185, -h * 0.63);
  ctx.quadraticCurveTo(w * 0.2, -h * 0.52, w * 0.13, -h * 0.4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  rr(ctx, -w * 0.028, -h * 0.68, w * 0.056, h * 0.26, w * 0.02); ctx.fill(); // back stripe
  ctx.fillStyle = 'rgba(10,18,32,0.18)';
  rr(ctx, -w * 0.185, -h * 0.63, w * 0.055, h * 0.2, w * 0.025); ctx.fill();
  rr(ctx, w * 0.13, -h * 0.63, w * 0.055, h * 0.2, w * 0.025); ctx.fill();
  // Arms: shoulder -> elbow out -> paw on the wheel, clearly diagonal.
  ctx.strokeStyle = d.trim; ctx.lineWidth = Math.max(2, w * 0.058); ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * w * 0.16, -h * 0.64);
    ctx.quadraticCurveTo(s * w * 0.3, -h * 0.56, s * w * 0.19, -h * 0.45);
    ctx.stroke();
    ctx.fillStyle = fur; // paw gripping the wheel
    ctx.beginPath(); ctx.arc(s * w * 0.19, -h * 0.45, w * 0.04, 0, Math.PI * 2); ctx.fill();
  }
  // Steering wheel rim peeking either side of the torso.
  ctx.strokeStyle = '#17233b'; ctx.lineWidth = Math.max(2, w * 0.028);
  ctx.beginPath(); ctx.ellipse(0, -h * 0.44, w * 0.2, h * 0.075, 0, Math.PI * 0.08, Math.PI * 0.92); ctx.stroke();
  // Scarf: wrap around the neck plus a streaming tail to the left.
  ctx.strokeStyle = d.scarf;
  ctx.lineWidth = Math.max(2, w * 0.055);
  ctx.lineCap = 'round';
  ctx.beginPath();
  const sway = Math.sin(time * 9 + kart.id) * w * 0.05 - (opts.lean ?? 0) * w * 0.1;
  ctx.moveTo(-w * 0.09, -h * 0.68);
  ctx.quadraticCurveTo(-w * 0.32 + sway, -h * 0.62, -w * 0.44 + sway, -h * (0.5 + 0.04 * Math.sin(time * 13)));
  ctx.stroke();
  ctx.fillStyle = d.scarf;
  ctx.beginPath(); ctx.ellipse(0, -h * 0.695, w * 0.115, h * 0.038, 0, 0, Math.PI * 2); ctx.fill();
  const headR = w * 0.165;
  const headY = -h * 0.8;
  // Ears / horns / tufts behind the head.
  ctx.fillStyle = fur;
  if (d.ear === 'point') {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * headR * 0.85, headY - headR * 0.55);
      ctx.lineTo(s * headR * 0.45, headY - headR * 1.75);
      ctx.lineTo(s * headR * 0.05, headY - headR * 0.8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd7e0';
      ctx.beginPath();
      ctx.moveTo(s * headR * 0.62, headY - headR * 0.78);
      ctx.lineTo(s * headR * 0.45, headY - headR * 1.35);
      ctx.lineTo(s * headR * 0.24, headY - headR * 0.82);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = fur;
    }
  } else if (d.ear === 'round') {
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * headR * 0.78, headY - headR * 0.72, headR * 0.42, 0, Math.PI * 2); ctx.fill(); }
  } else if (d.ear === 'horn') {
    ctx.strokeStyle = '#c9b896'; ctx.lineWidth = Math.max(2, w * 0.045);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * headR * 0.6, headY - headR * 0.8);
      ctx.quadraticCurveTo(s * headR * 1.5, headY - headR * 1.5, s * headR * 1.15, headY - headR * 0.35);
      ctx.stroke();
    }
  } else if (d.ear === 'tuft') {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * headR * 0.9, headY - headR * 0.4);
      ctx.lineTo(s * headR * 0.75, headY - headR * 1.45);
      ctx.lineTo(s * headR * 0.25, headY - headR * 0.75);
      ctx.closePath(); ctx.fill();
    }
  } else if (d.ear === 'frog') {
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.arc(s * headR * 0.55, headY - headR * 0.85, headR * 0.36, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(s * headR * 0.55, headY - headR * 0.88, headR * 0.24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#17233b';
      ctx.beginPath(); ctx.arc(s * headR * 0.55, headY - headR * 0.92, headR * 0.11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = fur;
    }
  }
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.arc(0, headY, headR, 0, Math.PI * 2); ctx.fill();
  if (d.animal === 'badger') { // white crown stripe, seen from behind
    ctx.fillStyle = '#f4f6fa';
    rr(ctx, -headR * 0.34, headY - headR, headR * 0.68, headR * 1.5, headR * 0.3); ctx.fill();
  }
  if (d.animal === 'penguin') {
    ctx.fillStyle = '#f4f6fa';
    ctx.beginPath(); ctx.ellipse(0, headY + headR * 0.25, headR * 0.62, headR * 0.7, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Headband high on the back of the head (not a blindfold): thin band,
  // centre knot with two short tails, fur visible below it.
  ctx.fillStyle = d.scarf;
  rr(ctx, -headR * 0.98, headY - headR * 0.52, headR * 1.96, headR * 0.26, headR * 0.12); ctx.fill();
  ctx.strokeStyle = d.scarf; ctx.lineWidth = Math.max(1.5, w * 0.022); ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * headR * 0.12, headY - headR * 0.42);
    ctx.quadraticCurveTo(s * headR * 0.42, headY - headR * 0.1, s * headR * 0.34, headY + headR * 0.34);
    ctx.stroke();
  }
  ctx.fillStyle = d.trim;
  ctx.beginPath(); ctx.arc(0, headY - headR * 0.4, headR * 0.17, 0, Math.PI * 2); ctx.fill();

  // Bubble Shield: translucent dome with a highlight.
  if (kart.shieldT > 0) {
    ctx.fillStyle = 'rgba(84,216,255,0.20)';
    ctx.strokeStyle = 'rgba(160,235,255,0.85)';
    ctx.lineWidth = Math.max(1.5, w * 0.014);
    ctx.beginPath(); ctx.arc(0, -h * 0.46, w * 0.58, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(-w * 0.18, -h * 0.72, w * 0.2, Math.PI * 0.9, Math.PI * 1.45); ctx.stroke();
  }
  // Harbour Bell shockwave rings.
  if (kart.bellT > 0) {
    ctx.strokeStyle = `rgba(255,217,61,${kart.bellT * 0.7})`;
    ctx.lineWidth = Math.max(2, w * 0.03);
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.4, w * (0.6 + i * 0.34) * (1.25 - kart.bellT * 0.25), h * (0.34 + i * 0.2), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Glowing pickup box: translucent cube, spinning star, bobbing. Reads as
// "drive through me" from half the straight away.
export function drawItemBox(ctx, x, y, size, time, index) {
  const bob = Math.sin(time * 3.4 + index * 1.3) * size * 0.09;
  const cy = y - size * 0.62 + bob;
  ctx.save();
  ctx.translate(x, cy);
  ctx.rotate(Math.sin(time * 2 + index) * 0.14);
  const glow = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 0.95);
  glow.addColorStop(0, 'rgba(255,230,140,0.55)');
  glow.addColorStop(1, 'rgba(255,180,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, size * 0.95, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,196,64,0.88)';
  rr(ctx, -size / 2, -size / 2, size, size, size * 0.18); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  rr(ctx, -size / 2, -size / 2, size, size * 0.34, size * 0.16); ctx.fill();
  ctx.strokeStyle = '#fff7d6'; ctx.lineWidth = Math.max(1.5, size * 0.045);
  rr(ctx, -size / 2, -size / 2, size, size, size * 0.18); ctx.stroke();
  // Star.
  ctx.fillStyle = '#e23b3b';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? size * 0.16 : size * 0.34;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2 + time * 1.6;
    const px = Math.cos(a) * r; const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawSoapSlick(ctx, x, y, w) {
  ctx.fillStyle = 'rgba(150,230,110,0.75)';
  ctx.beginPath(); ctx.ellipse(x, y, w * 0.5, w * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [dx, dy, r] of [[-0.24, -0.05, 0.1], [0.05, -0.1, 0.13], [0.28, -0.03, 0.08]]) {
    ctx.beginPath(); ctx.arc(x + dx * w, y + dy * w, r * w, 0, Math.PI * 2); ctx.fill();
  }
}

// Roadside scenery by kind. `h` is the sprite height in pixels; anchor is
// bottom-centre. Colours are seeded per-instance for a hand-placed feel.
const STALL_COLOURS = ['#e23b3b', '#2fbf71', '#3fa7ff', '#ff8a3d', '#9b5cff', '#ff5c8a'];
export function drawScenery(ctx, kind, x, y, h, seed, time) {
  if (h < 3) return;
  const pick = STALL_COLOURS[Math.floor(seed * STALL_COLOURS.length) % STALL_COLOURS.length];
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'lantern') {
    ctx.fillStyle = '#26324d';
    ctx.fillRect(-h * 0.018, -h, h * 0.036, h);
    ctx.fillRect(-h * 0.16, -h, h * 0.32, h * 0.03);
    for (const s of [-1, 1]) {
      const lx = s * h * 0.15;
      const glow = ctx.createRadialGradient(lx, -h * 0.86, 1, lx, -h * 0.86, h * 0.17);
      glow.addColorStop(0, 'rgba(255,214,120,0.85)'); glow.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(lx, -h * 0.86, h * 0.17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = s < 0 ? '#ffcf3f' : '#ff7a59';
      ctx.beginPath(); ctx.ellipse(lx, -h * 0.86, h * 0.055, h * 0.075, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(120,60,20,0.6)'; ctx.lineWidth = Math.max(1, h * 0.008);
      ctx.beginPath(); ctx.ellipse(lx, -h * 0.86, h * 0.055, h * 0.075, 0, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (kind === 'stall') {
    const w = h * 1.25;
    ctx.fillStyle = '#7a4a2b';
    ctx.fillRect(-w / 2, -h * 0.52, w, h * 0.52);
    ctx.fillStyle = '#96603a';
    ctx.fillRect(-w / 2, -h * 0.52, w, h * 0.1);
    // Striped awning.
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : pick;
      ctx.beginPath();
      const x0 = -w * 0.58 + (i * w * 1.16) / 6;
      ctx.moveTo(x0, -h * 0.62); ctx.lineTo(x0 + w * 1.16 / 6, -h * 0.62);
      ctx.lineTo(x0 + w * 0.94 / 6 + w * 0.05, -h); ctx.lineTo(x0 + w * 0.05, -h);
      ctx.closePath(); ctx.fill();
    }
    // Goods: fruit piles.
    const fruits = ['#ff8a3d', '#e23b3b', '#ffd93d', '#39c96b'];
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = fruits[(i + Math.floor(seed * 9)) % 4];
      ctx.beginPath();
      ctx.arc(-w * 0.36 + (i % 4) * w * 0.24, -h * (0.56 + Math.floor(i / 4) * 0.09), h * 0.055, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'boat') {
    const w = h * 1.7;
    ctx.fillStyle = pick;
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h * 0.34); ctx.lineTo(w / 2, -h * 0.34);
    ctx.lineTo(w * 0.34, 0); ctx.lineTo(-w * 0.34, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-w / 2, -h * 0.42, w, h * 0.09);
    ctx.strokeStyle = '#5b4326'; ctx.lineWidth = Math.max(1.5, h * 0.03);
    ctx.beginPath(); ctx.moveTo(0, -h * 0.4); ctx.lineTo(0, -h * 1.25); ctx.stroke();
    ctx.fillStyle = '#fff7e0';
    ctx.beginPath();
    ctx.moveTo(0, -h * 1.22); ctx.lineTo(w * 0.34, -h * 0.46); ctx.lineTo(0, -h * 0.46);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = pick;
    ctx.beginPath();
    ctx.moveTo(0, -h * 1.22); ctx.lineTo(w * 0.2, -h * 1.12); ctx.lineTo(0, -h * 1.02);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'stand' || kind === 'crowd') {
    const w = h * 1.85;
    ctx.fillStyle = '#2b3a5c';
    ctx.fillRect(-w / 2, -h, w, h);
    // Crowd: tiered rows of larger heads — reads as a grandstand at
    // thumbnail size without the confetti-noise of tiny dots.
    for (let row = 0; row < 5; row++) {
      ctx.fillStyle = row % 2 ? '#33456e' : '#2b3a5c';
      ctx.fillRect(-w / 2, -h + row * (h / 5), w, h / 5);
      for (let i = 0; i < 12; i++) {
        const cx = -w / 2 + (i + 0.5) * (w / 12);
        const cy = -h + (row + 0.62) * (h / 5) + Math.sin(time * 5 + i * 1.7 + row) * h * 0.01;
        ctx.fillStyle = STALL_COLOURS[(i * 3 + row * 5 + Math.floor(seed * 20)) % STALL_COLOURS.length];
        ctx.beginPath(); ctx.arc(cx, cy, h * 0.062, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f2c49b';
        ctx.beginPath(); ctx.arc(cx, cy - h * 0.062, h * 0.044, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.fillStyle = pick;
    ctx.fillRect(-w / 2, -h - h * 0.12, w, h * 0.12);
  } else if (kind === 'banner' || kind === 'bunting') {
    ctx.strokeStyle = 'rgba(38,50,77,0.8)'; ctx.lineWidth = Math.max(1, h * 0.02);
    ctx.beginPath();
    ctx.moveTo(-h * 0.9, -h); ctx.quadraticCurveTo(0, -h * 0.72, h * 0.9, -h);
    ctx.stroke();
    for (let i = 0; i < 9; i++) {
      const t = (i + 0.5) / 9;
      const bx = -h * 0.9 + t * h * 1.8;
      const by = -h + Math.sin(t * Math.PI) * h * 0.24;
      ctx.fillStyle = STALL_COLOURS[(i + Math.floor(seed * 9)) % STALL_COLOURS.length];
      ctx.beginPath();
      ctx.moveTo(bx - h * 0.07, by); ctx.lineTo(bx + h * 0.07, by); ctx.lineTo(bx, by + h * 0.17);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#26324d';
    ctx.fillRect(-h * 0.92, -h, h * 0.04, h);
    ctx.fillRect(h * 0.88, -h, h * 0.04, h);
  } else if (kind === 'flag') {
    ctx.fillStyle = '#26324d';
    ctx.fillRect(-h * 0.016, -h, h * 0.032, h);
    const wave = Math.sin(time * 6 + seed * 9) * h * 0.05;
    ctx.fillStyle = pick;
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.quadraticCurveTo(h * 0.3, -h * 0.94 + wave, h * 0.58, -h * 0.86 + wave);
    ctx.quadraticCurveTo(h * 0.3, -h * 0.78 + wave, 0, -h * 0.7);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'crate') {
    const w = h * 0.95;
    ctx.fillStyle = '#a9743f';
    ctx.fillRect(-w / 2, -h * 0.55, w, h * 0.55);
    ctx.fillRect(-w * 0.38, -h, w * 0.76, h * 0.45);
    ctx.strokeStyle = '#7a4a2b'; ctx.lineWidth = Math.max(1, h * 0.03);
    ctx.strokeRect(-w / 2, -h * 0.55, w, h * 0.55);
    ctx.strokeRect(-w * 0.38, -h, w * 0.76, h * 0.45);
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h * 0.55); ctx.lineTo(w / 2, 0);
    ctx.moveTo(w / 2, -h * 0.55); ctx.lineTo(-w / 2, 0);
    ctx.stroke();
  } else if (kind === 'rock') {
    ctx.fillStyle = '#6b7a90';
    ctx.beginPath();
    ctx.moveTo(-h * 0.7, 0); ctx.lineTo(-h * 0.4, -h * 0.62); ctx.lineTo(h * 0.05, -h * 0.9);
    ctx.lineTo(h * 0.55, -h * 0.45); ctx.lineTo(h * 0.72, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(-h * 0.4, -h * 0.62); ctx.lineTo(h * 0.05, -h * 0.9); ctx.lineTo(h * 0.2, -h * 0.5); ctx.lineTo(-h * 0.15, -h * 0.4);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// Item icon for the HUD slot / roulette: simple bold glyphs per item.
export function drawItemIcon(ctx, itemId, x, y, size) {
  const item = ITEMS[itemId];
  if (!item) return;
  ctx.save();
  ctx.translate(x, y);
  if (itemId === 'tart') {
    ctx.fillStyle = '#e8a34c';
    ctx.beginPath(); ctx.arc(0, size * 0.08, size * 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e23b3b';
    ctx.beginPath(); ctx.arc(0, size * 0.02, size * 0.27, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd93d';
    ctx.beginPath(); ctx.arc(0, -size * 0.3, size * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2fbf71'; ctx.lineWidth = size * 0.06;
    ctx.beginPath(); ctx.moveTo(0, -size * 0.36); ctx.quadraticCurveTo(size * 0.16, -size * 0.52, size * 0.3, -size * 0.48); ctx.stroke();
  } else if (itemId === 'bubble') {
    ctx.fillStyle = 'rgba(84,216,255,0.35)';
    ctx.strokeStyle = '#54d8ff'; ctx.lineWidth = size * 0.07;
    ctx.beginPath(); ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-size * 0.14, -size * 0.16, size * 0.2, Math.PI * 0.9, Math.PI * 1.5); ctx.stroke();
  } else if (itemId === 'soap') {
    ctx.fillStyle = '#b8f26d';
    rr(ctx, -size * 0.42, -size * 0.2, size * 0.84, size * 0.44, size * 0.2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (const [dx, dy, r] of [[-0.22, -0.3, 0.13], [0.08, -0.38, 0.17], [0.32, -0.26, 0.1]]) {
      ctx.beginPath(); ctx.arc(dx * size, dy * size, r * size, 0, Math.PI * 2); ctx.fill();
    }
  } else if (itemId === 'bell') {
    ctx.fillStyle = '#ffd93d';
    ctx.beginPath();
    ctx.moveTo(-size * 0.36, size * 0.3);
    ctx.quadraticCurveTo(-size * 0.34, -size * 0.3, 0, -size * 0.38);
    ctx.quadraticCurveTo(size * 0.34, -size * 0.3, size * 0.36, size * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8a34c';
    ctx.fillRect(-size * 0.42, size * 0.3, size * 0.84, size * 0.12);
    ctx.beginPath(); ctx.arc(0, size * 0.52, size * 0.12, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
