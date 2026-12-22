// Pseudo-3D renderer: projects the segment road (curves, hills, rumble
// strips, pier shortcut, finish checkers), paints the sunset harbour backdrop
// with ferris wheel and lighthouse, draws scenery/karts/item boxes far-to-
// near, then the HUD — lap, position tower, item slot, drift charge, minimap,
// caption strip — and menu / countdown / results overlays. 1280x720 logical.
import {
  CAMERA_DEPTH, CAMERA_HEIGHT, CAPTION, DRAW_DISTANCE, ITEMS, LAPS, MAX_SPEED,
  PLAYER_Z, ROAD_WIDTH, SEGMENT_LENGTH, TITLE, TITLE_SPEC, VIEW_H, VIEW_W,
} from './config.js';
import { BOX_OFFSETS, lapOf } from './world.js';
import { drawItemBox, drawItemIcon, drawKart, drawScenery, drawSoapSlick } from './sprites.js';
import { clamp, formatTime, ordinal } from './random.js';

export const BUTTONS = {
  start: { x: 475, y: 548, w: 330, h: 68, label: 'START RACE' },
  restart: { x: 725, y: 592, w: 330, h: 60, label: 'RACE AGAIN  (R)' },
};

const ROAD_COLOURS = [
  { road: '#46536e', rumble: '#e23b3b', lane: '#f4f6fa', water: '#1d7f8c', pier: '#8a5a33' },
  { road: '#3f4c66', rumble: '#f4f6fa', lane: null, water: '#1a7482', pier: '#7d502c' },
];
const SCENERY_SCALE = { lantern: 1.15, stall: 0.72, boat: 0.85, stand: 1.05, crowd: 0.9, banner: 0.95, bunting: 0.9, flag: 1.0, crate: 0.5, rock: 0.65 };

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

// Sunset harbour backdrop: sky, sun, ferris wheel, lighthouse, skyline, sea.
// Parallax shifts with accumulated curve so bends swing the horizon.
function drawBackdrop(ctx, state, skyShift) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.62);
  grad.addColorStop(0, '#2b4a7f'); grad.addColorStop(0.45, '#7a6bb0');
  grad.addColorStop(0.78, '#ff9e6b'); grad.addColorStop(1, '#ffd29b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const horizon = VIEW_H * 0.52;
  // Sun low over the harbour.
  const sunX = VIEW_W * 0.72 + skyShift * 0.4;
  const sunGlow = ctx.createRadialGradient(sunX, horizon - 70, 8, sunX, horizon - 70, 190);
  sunGlow.addColorStop(0, 'rgba(255,236,170,0.95)'); sunGlow.addColorStop(0.25, 'rgba(255,190,110,0.55)');
  sunGlow.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(sunX - 200, horizon - 270, 400, 400);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(sunX, horizon - 70, 44, 0, Math.PI * 2); ctx.fill();
  // Clouds.
  ctx.fillStyle = 'rgba(255,220,205,0.75)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 263 + skyShift * (0.25 + i * 0.05)) % (VIEW_W + 320)) - 160;
    const cy = 52 + (i % 3) * 44;
    for (const [dx, dy, r] of [[0, 0, 34], [38, 6, 26], [-38, 8, 24], [12, -14, 24]]) {
      ctx.beginPath(); ctx.ellipse(cx + dx, cy + dy, r * 1.7, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Ferris wheel, left, slowly turning, cabins lit.
  const fx = 178 + skyShift * 0.55; const fy = horizon - 118; const fr = 104;
  ctx.strokeStyle = 'rgba(30,42,70,0.9)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx - 62, horizon + 6);
  ctx.moveTo(fx, fy); ctx.lineTo(fx + 62, horizon + 6); ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.stroke();
  const wheelColours = ['#ffcf3f', '#ff5c8a', '#54d8ff', '#39c96b', '#ff8a3d', '#9b5cff'];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + state.time * 0.07;
    const px = fx + Math.cos(a) * fr; const py = fy + Math.sin(a) * fr;
    ctx.strokeStyle = 'rgba(30,42,70,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(px, py); ctx.stroke();
    ctx.fillStyle = wheelColours[i % wheelColours.length];
    ctx.beginPath(); ctx.roundRect(px - 11, py - 2, 22, 17, 5); ctx.fill();
    ctx.fillStyle = 'rgba(255,244,190,0.95)';
    ctx.fillRect(px - 7, py + 2, 14, 7);
  }
  ctx.fillStyle = '#ffd93d';
  ctx.beginPath(); ctx.arc(fx, fy, 9, 0, Math.PI * 2); ctx.fill();
  // Lighthouse, right, beam sweeping.
  const lx = VIEW_W - 150 + skyShift * 0.5;
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#f4f6fa' : '#e23b3b';
    const wTop = 30 - i * 2.4; const wBot = 32 - i * 2.4;
    const yTop = horizon - 196 + i * 40;
    ctx.beginPath();
    ctx.moveTo(lx - wTop / 2, yTop); ctx.lineTo(lx + wTop / 2, yTop);
    ctx.lineTo(lx + wBot / 2, yTop + 40); ctx.lineTo(lx - wBot / 2, yTop + 40);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#26324d';
  ctx.fillRect(lx - 17, horizon - 222, 34, 28);
  ctx.beginPath(); ctx.moveTo(lx - 21, horizon - 222); ctx.lineTo(lx, horizon - 246); ctx.lineTo(lx + 21, horizon - 222); ctx.closePath(); ctx.fill();
  const beamA = Math.sin(state.time * 0.45) * 0.5 - 0.25;
  const beamGrad = ctx.createLinearGradient(lx, horizon - 208, lx - Math.cos(beamA) * 340, horizon - 208 + Math.sin(beamA) * 120);
  beamGrad.addColorStop(0, 'rgba(255,244,180,0.5)'); beamGrad.addColorStop(1, 'rgba(255,244,180,0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(lx - 8, horizon - 214);
  ctx.lineTo(lx - Math.cos(beamA) * 340, horizon - 238 + Math.sin(beamA) * 120);
  ctx.lineTo(lx - Math.cos(beamA) * 340, horizon - 178 + Math.sin(beamA) * 120);
  ctx.lineTo(lx - 8, horizon - 202);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(lx, horizon - 208, 8, 0, Math.PI * 2); ctx.fill();
  // Harbour skyline silhouette with lit windows.
  ctx.fillStyle = '#33456e';
  let bx = -40 + (skyShift * 0.8 % 90);
  let bi = 0;
  while (bx < VIEW_W + 60) {
    const bw = 52 + ((bi * 47) % 44);
    const bh = 44 + ((bi * 71) % 74);
    ctx.fillRect(bx, horizon - bh, bw, bh);
    ctx.beginPath();
    ctx.moveTo(bx - 3, horizon - bh); ctx.lineTo(bx + bw / 2, horizon - bh - 17); ctx.lineTo(bx + bw + 3, horizon - bh);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,140,0.9)';
    for (let wy = 0; wy < 3; wy++) for (let wx = 0; wx < 3; wx++) {
      if ((bi * 7 + wy * 3 + wx) % 3 !== 0) ctx.fillRect(bx + 8 + wx * (bw / 3.4), horizon - bh + 12 + wy * (bh / 3.6), 6, 8);
    }
    ctx.fillStyle = '#33456e';
    bx += bw + 12; bi++;
  }
  // Sea base (road strips paint over the middle).
  ctx.fillStyle = '#1d7f8c';
  ctx.fillRect(0, horizon, VIEW_W, VIEW_H - horizon);
  ctx.strokeStyle = 'rgba(255,230,190,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const sy = horizon + 12 + i * 13;
    const sx = ((i * 197 + skyShift * 2) % (VIEW_W + 160)) - 80;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 34 + (i % 4) * 14, sy); ctx.stroke();
  }
}

function drawSegment(ctx, seg) {
  const c = ROAD_COLOURS[seg.shade];
  const p1 = seg.p1.screen; const p2 = seg.p2.screen;
  const r1 = p1.w / 7; const r2 = p2.w / 7;
  // Water / pier-side ground strip.
  ctx.fillStyle = c.water;
  ctx.fillRect(0, p2.y, VIEW_W, p1.y - p2.y);
  // Festival boardwalk shoulders.
  polygon(ctx, p1.x - p1.w - r1 * 2.6, p1.y, p1.x - p1.w - r1, p1.y, p2.x - p2.w - r2, p2.y, p2.x - p2.w - r2 * 2.6, p2.y, c.pier);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w + r1 * 2.6, p1.y, p2.x + p2.w + r2 * 2.6, p2.y, p2.x + p2.w + r2, p2.y, c.pier);
  // Pier shortcut: plank lane beyond the right rumble, chevron-marked.
  if (seg.shortcut) {
    polygon(ctx, p1.x + p1.w * 1.02, p1.y, p1.x + p1.w * 1.72, p1.y, p2.x + p2.w * 1.72, p2.y, p2.x + p2.w * 1.02, p2.y, seg.shade ? '#b07a42' : '#c08a4e');
    if (seg.index % 6 === 0 && p1.y - p2.y > 4) {
      ctx.fillStyle = '#ffd93d';
      const cx = p1.x + p1.w * 1.37;
      ctx.beginPath();
      ctx.moveTo(cx - p1.w * 0.14, p1.y); ctx.lineTo(cx, p1.y - (p1.y - p2.y) * 1.6); ctx.lineTo(cx + p1.w * 0.14, p1.y);
      ctx.lineTo(cx, p1.y - (p1.y - p2.y) * 0.7);
      ctx.closePath(); ctx.fill();
    }
  }
  // Rumble strips + road.
  polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, c.rumble);
  polygon(ctx, p1.x + p1.w, p1.y, p1.x + p1.w + r1, p1.y, p2.x + p2.w + r2, p2.y, p2.x + p2.w, p2.y, c.rumble);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, c.road);
  // Lane dashes.
  if (c.lane) {
    for (const laneX of [-1 / 3, 1 / 3]) {
      const lw1 = p1.w * 0.022; const lw2 = p2.w * 0.022;
      polygon(ctx,
        p1.x + p1.w * laneX - lw1, p1.y, p1.x + p1.w * laneX + lw1, p1.y,
        p2.x + p2.w * laneX + lw2, p2.y, p2.x + p2.w * laneX - lw2, p2.y, c.lane);
    }
  }
  // Start/finish checkers across the full road.
  if (seg.finish) {
    const cols = 10;
    for (let i = 0; i < cols; i++) {
      if ((i + seg.index) % 2) continue;
      const t0 = -1 + (i * 2) / cols; const t1 = -1 + ((i + 1) * 2) / cols;
      polygon(ctx,
        p1.x + p1.w * t0, p1.y, p1.x + p1.w * t1, p1.y,
        p2.x + p2.w * t1, p2.y, p2.x + p2.w * t0, p2.y, '#f8fafc');
    }
  }
}

// Checkered start/finish arch spanning the road at segment zero.
function drawFinishArch(ctx, seg, time) {
  const p = seg.p1.screen;
  if (p.w < 60 || p.y < 120 || p.y > VIEW_H + 80) return;
  const postH = p.w * 0.78;
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#26324d';
    ctx.fillRect(p.x + s * p.w * 1.14 - p.w * 0.035, p.y - postH, p.w * 0.07, postH);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#f8fafc' : '#17233b';
      ctx.fillRect(p.x + s * p.w * 1.14 - p.w * 0.035, p.y - postH + (i * postH) / 6, p.w * 0.07, postH / 6);
    }
  }
  const bannerY = p.y - postH;
  const bannerH = Math.max(20, p.w * 0.17);
  ctx.fillStyle = '#17233b';
  ctx.beginPath(); ctx.roundRect(p.x - p.w * 1.18, bannerY - bannerH, p.w * 2.36, bannerH, 8); ctx.fill();
  // Checker trim.
  const sq = bannerH / 2;
  for (let x = p.x - p.w * 1.18, i = 0; x < p.x + p.w * 1.18 - sq; x += sq, i++) {
    ctx.fillStyle = i % 2 ? '#17233b' : '#f8fafc';
    ctx.fillRect(x, bannerY - bannerH, sq, sq);
    ctx.fillStyle = i % 2 ? '#f8fafc' : '#17233b';
    ctx.fillRect(x, bannerY - sq, sq, sq);
  }
  // Solid dark plaque behind the words so they never fight the checkers.
  ctx.fillStyle = '#17233b';
  const plaqueW = Math.min(p.w * 2.1, bannerH * 13.5);
  ctx.beginPath(); ctx.roundRect(p.x - plaqueW / 2, bannerY - bannerH * 0.86, plaqueW, bannerH * 0.72, bannerH * 0.18); ctx.fill();
  ctx.fillStyle = '#ffd93d';
  ctx.font = `900 ${Math.max(13, bannerH * 0.5)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('LANTERN HARBOUR · START / FINISH', p.x, bannerY - bannerH / 2 + 1);
  // Bunting under the arch.
  for (let i = 0; i < 11; i++) {
    const t = (i + 0.5) / 11;
    const bx = p.x - p.w * 1.1 + t * p.w * 2.2;
    const by = bannerY + Math.sin(t * Math.PI) * p.w * 0.07;
    ctx.fillStyle = ['#e23b3b', '#ffcf3f', '#39c96b', '#3fa7ff', '#ff5c8a'][i % 5];
    ctx.beginPath();
    ctx.moveTo(bx - p.w * 0.045, by); ctx.lineTo(bx + p.w * 0.045, by); ctx.lineTo(bx, by + p.w * 0.1);
    ctx.closePath(); ctx.fill();
  }
  void time;
}

// Schematic circuit outline for the minimap: a smooth harbour loop with a
// hairpin kink; kart dots travel it by race-progress fraction.
function minimapPoints() {
  const pts = [];
  for (let i = 0; i < 140; i++) {
    const t = (i / 140) * Math.PI * 2;
    const r = 0.78 + 0.2 * Math.sin(t * 2 + 0.7) + 0.1 * Math.sin(t * 3 - 1.2);
    pts.push({ x: 0.5 + Math.cos(t) * 0.46 * r, y: 0.5 + Math.sin(t) * 0.44 * r });
  }
  return pts;
}

function panel(ctx, x, y, w, h, fill = 'rgba(13,20,38,0.88)') {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.stroke();
}

function text(ctx, value, x, y, size, colour, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function drawHud(ctx, state, opts) {
  const player = state.player;
  // Top-left: lap + position, huge and thumbnail-readable.
  panel(ctx, 18, 16, 252, 96);
  text(ctx, `LAP ${lapOf(state, player)}/${LAPS}`, 36, 44, 37, '#ffffff', 'left', 900);
  text(ctx, `${ordinal(player.position)} of 8`, 36, 86, 27, '#ffd93d', 'left', 900);
  // Top-centre: title-as-spec + race clock.
  panel(ctx, 386, 16, 508, 62);
  text(ctx, TITLE, VIEW_W / 2, 38, 25, '#ffd93d', 'center', 900);
  text(ctx, TITLE_SPEC, VIEW_W / 2, 63, 15.5, '#e8edf5', 'center', 700);
  // Top-right: clock + speed.
  panel(ctx, 1010, 16, 252, 96);
  text(ctx, formatTime(state.time), 1244, 44, 34, '#ffffff', 'right', 900);
  const kmh = Math.round((player.speed / MAX_SPEED) * 168);
  text(ctx, `${kmh} km/h`, 1244, 86, 26, player.boostT > 0 ? '#ff9f2e' : '#9fd8ff', 'right', 900);

  const finished = state.phase === 'finished';
  const countdown = state.phase === 'countdown';
  // Left position tower: all eight drivers, you highlighted.
  const sorted = [...state.karts].sort((a, b) => a.position - b.position);
  if (!finished) panel(ctx, 18, 126, 196, 8 * 31 + 16);
  if (!finished) sorted.forEach((kart, i) => {
    const y = 126 + 24 + i * 31;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,217,61,0.28)';
      ctx.beginPath(); ctx.roundRect(26, y - 14, 180, 28, 8); ctx.fill();
    }
    ctx.fillStyle = kart.driver.colour;
    ctx.beginPath(); ctx.arc(48, y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = kart.driver.trim; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(48, y, 9, 0, Math.PI * 2); ctx.stroke();
    text(ctx, `${i + 1}. ${kart.driver.short}${kart.finished ? ' ✓' : ''}`, 66, y + 1, 18, kart.isPlayer ? '#ffd93d' : '#e8edf5', 'left', kart.isPlayer ? 900 : 700);
  });

  // Right minimap with live kart dots.
  if (!finished) { const mapX = 1066; const mapY = 126; const mapW = 196; const mapH = 168;
  panel(ctx, mapX, mapY, mapW, mapH + 34);
  text(ctx, 'FESTIVAL PIER', mapX + mapW / 2, mapY + 17, 15, '#9fd8ff', 'center', 900);
  const pts = minimapPoints();
  ctx.strokeStyle = '#e8edf5'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => {
    const px = mapX + 18 + p.x * (mapW - 36);
    const py = mapY + 36 + p.y * (mapH - 24);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.stroke();
  for (const kart of state.karts) {
    const frac = (((kart.progress % state.track.length) + state.track.length) % state.track.length) / state.track.length;
    const p = pts[Math.floor(frac * pts.length) % pts.length];
    const px = mapX + 18 + p.x * (mapW - 36);
    const py = mapY + 36 + p.y * (mapH - 24);
    ctx.fillStyle = kart.driver.colour;
    ctx.beginPath(); ctx.arc(px, py, kart.isPlayer ? 7 : 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#17233b'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(px, py, kart.isPlayer ? 7 : 5, 0, Math.PI * 2); ctx.stroke();
  }

  }
  // Item slot, bottom-right: roulette spins, then the held item + key hint.
  if (!finished && !countdown) { const slotX = 1086; const slotY = 452; const slotS = 132;
  panel(ctx, slotX, slotY, slotS + 44, slotS + 44, player.item || player.roulette > 0 ? 'rgba(90,52,10,0.85)' : 'rgba(15,23,42,0.66)');
  const shown = player.roulette > 0 ? player.rouletteShown : player.item;
  if (shown) {
    drawItemIcon(ctx, shown, slotX + (slotS + 44) / 2, slotY + 62, 92);
    text(ctx, ITEMS[shown].name, slotX + (slotS + 44) / 2, slotY + 122, 20, '#ffd93d', 'center', 900);
    text(ctx, player.roulette > 0 ? 'rolling…' : 'press E / click', slotX + (slotS + 44) / 2, slotY + 150, 15, '#e8edf5', 'center', 700);
  } else {
    text(ctx, 'ITEM', slotX + (slotS + 44) / 2, slotY + 52, 24, '#8fa3c0', 'center', 900);
    text(ctx, 'drive through', slotX + (slotS + 44) / 2, slotY + 92, 17, '#c7d3e8', 'center', 700);
    text(ctx, 'a glowing box', slotX + (slotS + 44) / 2, slotY + 116, 17, '#c7d3e8', 'center', 700);
  }

  }
  // Drift charge meter, bottom-left above the caption.
  if (!finished && !countdown) { panel(ctx, 18, 556, 300, 62);
  text(ctx, player.drifting ? 'DRIFT CHARGE — release for boost!' : 'SHIFT + steer = drift', 34, 576, 16.5, '#e8edf5', 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(34, 592, 268, 14, 7); ctx.fill();
  const charge = clamp(player.driftCharge / 1.6, 0, 1);
  if (charge > 0) {
    ctx.fillStyle = player.driftCharge > 1 ? '#c084fc' : player.driftCharge > 0.45 ? '#54d8ff' : '#ffd93d';
    ctx.beginPath(); ctx.roundRect(34, 592, 268 * charge, 14, 7); ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(34 + 268 * (0.45 / 1.6), 590, 2.5, 18);
  }

  // Centre flash message (GO!, FINAL LAP!, item events…).
  if (state.messageT > 0 && state.message) {
    const scale = 1 + Math.max(0, state.messageT - 1.9) * 0.7;
    ctx.save();
    ctx.translate(VIEW_W / 2, 196);
    ctx.scale(scale, scale);
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(15,23,42,0.85)';
    ctx.strokeText(state.message, 0, 0);
    ctx.fillStyle = '#ffd93d';
    ctx.fillText(state.message, 0, 0);
    ctx.restore();
  }

  // Caption strip: the cause -> effect loop, always on screen in a race.
  ctx.fillStyle = 'rgba(10,16,30,0.88)';
  ctx.fillRect(0, VIEW_H - 46, VIEW_W, 46);
  ctx.fillStyle = '#ffd93d';
  ctx.fillRect(0, VIEW_H - 46, VIEW_W, 3);
  text(ctx, CAPTION, 24, VIEW_H - 22, 21, '#ffffff', 'left', 800);
  text(ctx, '↑ drive · ←→ steer · SHIFT drift · E item', VIEW_W - 24, VIEW_H - 22, 17, '#9fd8ff', 'right', 700);
  void opts;
}

function drawConfetti(ctx, state) {
  const colours = ['#ffcf3f', '#ff5c8a', '#54d8ff', '#39c96b', '#ff8a3d', '#9b5cff', '#ffffff'];
  for (let i = 0; i < 150; i++) {
    const seed = i * 137.5 + state.confettiSeed * 999;
    const x = (seed * 7.13) % VIEW_W;
    const fall = (state.time * (60 + (seed % 70)) + seed * 3.7) % (VIEW_H + 40);
    const y = fall - 20;
    ctx.save();
    ctx.translate(x + Math.sin(state.time * 3 + i) * 16, y);
    ctx.rotate(state.time * 4 + i);
    ctx.fillStyle = colours[i % colours.length];
    ctx.fillRect(-6, -3, 12, 6);
    ctx.restore();
  }
}

function drawCountdown(ctx, state) {
  const n = Math.ceil(state.countdown);
  panel(ctx, VIEW_W / 2 - 190, 92, 380, 146, 'rgba(13,20,38,0.9)');
  text(ctx, 'ON THE GRID — 8 KARTS', VIEW_W / 2, 118, 21, '#9fd8ff', 'center', 900);
  for (let i = 0; i < 3; i++) {
    const lit = state.countdown <= 3 - i;
    ctx.fillStyle = lit ? '#e23b3b' : '#3a4763';
    ctx.beginPath(); ctx.arc(VIEW_W / 2 - 84 + i * 84, 164, 26, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(VIEW_W / 2 - 84 + i * 84, 164, 26, 0, Math.PI * 2); ctx.stroke();
    if (lit) {
      ctx.fillStyle = 'rgba(255,120,120,0.5)';
      ctx.beginPath(); ctx.arc(VIEW_W / 2 - 84 + i * 84, 164, 38, 0, Math.PI * 2); ctx.fill();
    }
  }
  text(ctx, n > 0 ? `${n}…` : 'GO!', VIEW_W / 2, 216, 23, '#ffd93d', 'center', 900);
}

function drawResults(ctx, state) {
  const player = state.player;
  panel(ctx, 545, 108, 690, 462, 'rgba(11,17,33,0.97)');
  const won = player.position === 1;
  text(ctx, won ? '🏆 YOU WIN THE HARBOUR CUP!' : `FINISHED ${ordinal(player.position).toUpperCase()}`, 890, 152, 36, won ? '#ffd93d' : '#ffffff', 'center', 900);
  text(ctx, `Your time ${formatTime(player.finishTime)} · best lap ${formatTime(player.bestLap)}`, 890, 190, 19, '#9fd8ff', 'center', 700);
  const rows = state.results.length ? state.results : [...state.karts].sort((a, b) => a.position - b.position)
    .map((k) => ({ name: k.driver.name, colour: k.driver.colour, isPlayer: k.isPlayer, position: k.position, time: k.finishTime }));
  rows.forEach((row, i) => {
    const y = 232 + i * 38;
    if (row.isPlayer) {
      ctx.fillStyle = 'rgba(255,217,61,0.25)';
      ctx.beginPath(); ctx.roundRect(577, y - 17, 626, 34, 9); ctx.fill();
    }
    ctx.fillStyle = row.colour;
    ctx.beginPath(); ctx.arc(609, y, 11, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${row.position}.  ${row.name}`, 633, y + 1, 21, row.isPlayer ? '#ffd93d' : '#e8edf5', 'left', row.isPlayer ? 900 : 700);
    text(ctx, Number.isFinite(row.time) ? formatTime(row.time) : 'still racing', 1180, y + 1, 19, '#c7d3e8', 'right', 700);
  });
  const b = BUTTONS.restart;
  ctx.fillStyle = '#e23b3b';
  ctx.beginPath(); ctx.roundRect(725, b.y - 84, b.w, b.h, 14); ctx.fill();
  text(ctx, b.label, 725 + b.w / 2, b.y - 84 + b.h / 2 + 1, 25, '#ffffff', 'center', 900);
}

function drawMenu(ctx, state) {
  panel(ctx, 290, 92, 700, 452, 'rgba(13,20,38,0.88)');
  text(ctx, '🏮 LANTERN HARBOUR KART 🏮', VIEW_W / 2, 152, 43, '#ffd93d', 'center', 900);
  text(ctx, TITLE_SPEC, VIEW_W / 2, 196, 21, '#ffffff', 'center', 800);
  const lines = [
    '3 laps of the festival pier against 7 animal rivals.',
    'Drive through glowing item boxes: Turbo Tart boost, Bubble Shield,',
    'Soap Slick and the Harbour Bell turn races around.',
    'Hold SHIFT while steering to drift — release for a charged boost.',
    'Risk the plank pier shortcut on the harbour bend for a tailwind.',
  ];
  lines.forEach((line, i) => text(ctx, line, VIEW_W / 2, 246 + i * 34, 20, '#c7d3e8', 'center', 600));
  text(ctx, '↑ / W drive    ↓ / S brake    ← → / A D steer    SHIFT drift    E item    P pause', VIEW_W / 2, 440, 18.5, '#9fd8ff', 'center', 800);
  text(ctx, 'Mouse: click START, click the road to use an item, hold a side to steer.', VIEW_W / 2, 472, 17, '#8fa3c0', 'center', 600);
  const b = BUTTONS.start;
  ctx.fillStyle = '#e23b3b';
  ctx.beginPath(); ctx.roundRect(b.x, b.y - 36, b.w, b.h, 15); ctx.fill();
  ctx.strokeStyle = '#ffd93d'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(b.x, b.y - 36, b.w, b.h, 15); ctx.stroke();
  text(ctx, `▶  ${b.label}`, b.x + b.w / 2, b.y - 36 + b.h / 2 + 1, 29, '#ffffff', 'center', 900);
  void state;
}

// Main draw. opts: { screen: 'menu'|'race'|'paused', camProgress, showPlayer }
// camProgress/showPlayer let screenshot scenes frame the grid and finish.
export function drawRace(ctx, state, opts = {}) {
  const track = state.track;
  const player = state.player;
  const camProgress = opts.camProgress ?? player.progress;
  const position = ((camProgress % track.length) + track.length) % track.length;
  const baseSegment = track.segmentAt(position);
  const basePercent = (position % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerSegment = track.segmentAt(position + PLAYER_Z);
  const playerPercent = ((position + PLAYER_Z) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerY = playerSegment.p1.world.y + (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPercent;
  const camX = opts.camX ?? player.x * ROAD_WIDTH * 0.8;
  const camY = CAMERA_HEIGHT * (opts.camHeight || 1) + playerY;

  // Sky parallax from the bend we are in.
  const skyShift = -track.curveAhead(position, 20) * 26;
  drawBackdrop(ctx, state, skyShift);

  // Project the visible segments near-to-far, accumulating curve offset.
  let maxY = VIEW_H;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  const visible = [];
  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const seg = track.segments[(baseSegment.index + n) % track.segments.length];
    seg.looped = seg.index < baseSegment.index;
    seg.drawIndex = n;
    seg.fog = Math.pow(n / DRAW_DISTANCE, 2) * 0.55;
    seg.clip = maxY;
    seg.p1.world.x = x;
    seg.p2.world.x = x + dx;
    // Camera-space z measured from the camera; the unwrapped loop index n
    // handles the track seam, so no wrap correction is needed here.
    seg.p1.camera.z = (n - basePercent) * SEGMENT_LENGTH + PLAYER_Z;
    seg.p2.camera.z = (n + 1 - basePercent) * SEGMENT_LENGTH + PLAYER_Z;
    for (const p of [seg.p1, seg.p2]) {
      p.camera.x = (p.world.x || 0) - camX;
      p.camera.y = p.world.y - camY;
      p.screen.scale = CAMERA_DEPTH / Math.max(1, p.camera.z);
      p.screen.x = Math.round(VIEW_W / 2 + (p.screen.scale * p.camera.x * VIEW_W) / 2);
      p.screen.y = Math.round(VIEW_H / 2 - (p.screen.scale * p.camera.y * VIEW_H) / 2);
      p.screen.w = Math.round((p.screen.scale * ROAD_WIDTH * VIEW_W) / 2);
    }
    x += dx;
    dx += seg.curve;
    if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) {
      seg.hidden = true;
    } else {
      seg.hidden = false;
      visible.push(seg);
      maxY = seg.p1.screen.y;
    }
  }

  // Which karts / boxes / slicks sit on which visible segment this frame.
  const segOf = (progress) => {
    const rel = progress - camProgress;
    const n = Math.floor(rel / SEGMENT_LENGTH + basePercent);
    return { n, seg: track.segments[(((baseSegment.index + n) % track.segments.length) + track.segments.length) % track.segments.length], rel };
  };

  // Paint far-to-near so nearer road, scenery and karts overlap correctly.
  for (let i = visible.length - 1; i >= 0; i--) {
    const seg = visible[i];
    drawSegment(ctx, seg);
    if (seg.fog > 0.04) {
      ctx.fillStyle = `rgba(255,190,150,${seg.fog * 0.5})`;
      ctx.fillRect(0, seg.p2.screen.y, VIEW_W, seg.p1.screen.y - seg.p2.screen.y);
    }
    // Scenery sprites.
    for (const sprite of seg.sprites) {
      const scale = seg.p1.screen.scale;
      const destX = seg.p1.screen.x + scale * sprite.offset * ROAD_WIDTH * (VIEW_W / 2);
      const destY = seg.p1.screen.y;
      const cap = (sprite.kind === 'stand' || sprite.kind === 'crowd') ? 165 : 320;
      const h = Math.min(cap, seg.p1.screen.w * (SCENERY_SCALE[sprite.kind] || 0.8));
      if (seg.drawIndex < 2 || ((sprite.kind === 'stand' || sprite.kind === 'crowd') && seg.drawIndex < 7) || destY > seg.clip + h) continue;
      drawScenery(ctx, sprite.kind, destX, destY, h, sprite.seed, state.time);
    }
    // Item boxes on this segment (hidden once taken this lap).
    if (seg.itemRow) {
      const rowIndex = track.itemRows.indexOf(seg.index * SEGMENT_LENGTH);
      const lapBase = Math.floor(Math.max(0, camProgress) / track.length);
      BOX_OFFSETS.forEach((offset, b) => {
        if (state.takenBoxes.has(`${rowIndex}:${lapBase}:${b}`)) return;
        const scale = seg.p1.screen.scale;
        const destX = seg.p1.screen.x + scale * offset * ROAD_WIDTH * (VIEW_W / 2);
        drawItemBox(ctx, destX, seg.p1.screen.y, Math.max(6, seg.p1.screen.w * 0.24), state.time, b);
      });
    }
    // Soap slicks on this segment.
    for (const slick of state.slicks) {
      const { seg: slickSeg } = segOf(slick.progress);
      if (slickSeg === seg) {
        const scale = seg.p1.screen.scale;
        drawSoapSlick(ctx, seg.p1.screen.x + scale * slick.x * ROAD_WIDTH * (VIEW_W / 2), seg.p1.screen.y, seg.p1.screen.w * 0.4);
      }
    }
    // Rival karts (and the player, when a scene frames the whole grid).
    for (const kart of state.karts) {
      if (kart.isPlayer && opts.showPlayer !== true) continue;
      const { seg: kartSeg, rel } = segOf(kart.progress);
      if (kartSeg !== seg || rel < -SEGMENT_LENGTH || rel > DRAW_DISTANCE * SEGMENT_LENGTH) continue;
      const scale = seg.p1.screen.scale;
      const destX = seg.p1.screen.x + scale * kart.x * ROAD_WIDTH * (VIEW_W / 2);
      const w = clamp(seg.p1.screen.w * 0.46, 8, 420);
      drawKart(ctx, kart, destX, seg.p1.screen.y + w * 0.04, w, state.time);
      if (w > 70 && !kart.isPlayer) {
        const labelY = seg.p1.screen.y - w * 1.04;
        const labelS = Math.min(19, w * 0.13);
        ctx.fillStyle = 'rgba(11,17,33,0.72)';
        ctx.beginPath(); ctx.roundRect(destX - labelS * 1.7, labelY - labelS * 0.72, labelS * 3.4, labelS * 1.44, labelS * 0.7); ctx.fill();
        text(ctx, kart.driver.short, destX, labelY, labelS, '#ffffff', 'center', 900);
      }
    }
    if (seg.index === 0) drawFinishArch(ctx, seg, state.time);
  }

  // Speed lines while boosting.
  if (player.boostT > 0 && opts.screen !== 'menu') {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + state.time * 2;
      const r0 = 330 + (i % 3) * 60;
      ctx.beginPath();
      ctx.moveTo(VIEW_W / 2 + Math.cos(a) * r0, VIEW_H / 2 + Math.sin(a) * r0 * 0.62);
      ctx.lineTo(VIEW_W / 2 + Math.cos(a) * (r0 + 90), VIEW_H / 2 + Math.sin(a) * (r0 + 90) * 0.62);
      ctx.stroke();
    }
  }

  // The player's own kart, large in the foreground — the cover hero.
  if (opts.showPlayer !== true && opts.screen !== 'menu') {
    const px = opts.playerX ?? (VIEW_W / 2 + player.x * 130 + player.steerVisual * 26);
    const py = VIEW_H - 96;
    drawKart(ctx, player, px, py, 352 * (opts.playerScale || 1), state.time, { lean: player.steerVisual });
    if (player.wobbleT > 0) text(ctx, '♪ BELL-RUNG! ♪', px, py - 360, 26, '#ffd93d', 'center', 900);
  }

  if (state.phase === 'finished' || opts.confetti) drawConfetti(ctx, state);
  if (opts.screen === 'menu') { drawMenu(ctx, state); return; }
  drawHud(ctx, state, opts);
  if (state.phase === 'countdown') drawCountdown(ctx, state);
  if (state.phase === 'finished') drawResults(ctx, state);
  if (opts.screen === 'paused') {
    ctx.fillStyle = 'rgba(10,16,30,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    panel(ctx, 440, 280, 400, 150);
    text(ctx, 'PAUSED', VIEW_W / 2, 330, 42, '#ffffff', 'center', 900);
    text(ctx, 'P to resume · R to restart', VIEW_W / 2, 382, 20, '#9fd8ff', 'center', 700);
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
    view.x = (canvas.width - VIEW_W * view.scale) / 2;
    view.y = (canvas.height - VIEW_H * view.scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);
  return {
    draw(state, opts) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#16233f';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, VIEW_W, VIEW_H); ctx.clip();
      drawRace(ctx, state, opts);
      ctx.restore();
    },
    toLogical(event) {
      const rect = canvas.getBoundingClientRect();
      const cx = (event.clientX - rect.left) * (canvas.width / rect.width);
      const cy = (event.clientY - rect.top) * (canvas.height / rect.height);
      return { x: (cx - view.x) / view.scale, y: (cy - view.y) / view.scale };
    },
  };
}
