// The place: a white salt flat at dawn, turquoise brine lagoons in the
// corners, violet hills, salt-harvest cones for corner flags, flamingos
// standing in the shallows. Daylight and high contrast on purpose —
// indigo lines on cream salt, kits that pop from across the room.
import { VIEW, PITCH, GOAL, CENTER, clamp } from './config.js';

const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export function drawBackdrop(ctx, time) {
  // Dawn sky band.
  const sky = ctx.createLinearGradient(0, 0, 0, 128);
  sky.addColorStop(0, '#7fd4e8');
  sky.addColorStop(0.55, '#cdeef2');
  sky.addColorStop(1, '#ffe3c2');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.w, 132);
  // Low sun, left of centre.
  const sun = ctx.createRadialGradient(300, 74, 4, 300, 74, 90);
  sun.addColorStop(0, 'rgba(255,244,200,0.95)');
  sun.addColorStop(0.25, 'rgba(255,214,140,0.75)');
  sun.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(190, 0, 230, 150);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(300, 74, 24, 0, Math.PI * 2); ctx.fill();
  // Violet hills on the horizon.
  ctx.fillStyle = '#8b7bb8';
  ctx.beginPath();
  ctx.moveTo(0, 118);
  for (let x = 0; x <= VIEW.w; x += 64) {
    ctx.lineTo(x, 92 - hash(x) * 34 - Math.sin(x * 0.004) * 12);
  }
  ctx.lineTo(VIEW.w, 118); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(0, 118);
  for (let x = 0; x <= VIEW.w; x += 64) ctx.lineTo(x, 104 - hash(x + 9) * 20);
  ctx.lineTo(VIEW.w, 118); ctx.closePath(); ctx.fill();

  // The salt flat itself, running to every edge.
  const flat = ctx.createLinearGradient(0, 110, 0, VIEW.h);
  flat.addColorStop(0, '#fdf6e3');
  flat.addColorStop(0.5, '#f7ecd2');
  flat.addColorStop(1, '#efe0bd');
  ctx.fillStyle = flat;
  ctx.fillRect(0, 112, VIEW.w, VIEW.h - 112);
  // Polygon salt plates outside the pitch.
  ctx.strokeStyle = 'rgba(180,150,95,0.35)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 90; i++) {
    const x = hash(i * 3 + 1) * VIEW.w;
    const y = 118 + hash(i * 3 + 2) * (VIEW.h - 126);
    if (x > PITCH.x - 26 && x < PITCH.x + PITCH.w + 26 && y > PITCH.y - 22 && y < PITCH.y + PITCH.h + 22) continue;
    const r = 14 + hash(i * 3 + 3) * 30;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + hash(i + k) * 0.5;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.55;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.stroke();
  }
  drawLagoon(ctx, 8, 636, 250, 74, time, 1);
  drawLagoon(ctx, 1026, 636, 250, 74, time, 2);
  drawLagoon(ctx, 1038, 116, 236, 56, time, 3);
  drawSaltCones(ctx);
  drawFlamingos(ctx, time);
  drawBanners(ctx, time);
}

function drawLagoon(ctx, x, y, w, h, time, seed) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#3fd8cf');
  g.addColorStop(1, '#0e8fa8');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Sun glitter walking across the brine.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const gx = x + 24 + hash(seed * 20 + i) * (w - 70);
    const gy = y + 12 + hash(seed * 30 + i) * (h - 24);
    const shimmer = Math.sin(time * 2 + i * 1.7 + seed) * 7;
    ctx.beginPath();
    ctx.moveTo(gx + shimmer, gy);
    ctx.lineTo(gx + shimmer + 20 + hash(i + seed) * 22, gy);
    ctx.stroke();
  }
}

function drawSaltCones(ctx) {
  // Harvest cones piled by the workers — the flat's own furniture.
  const spots = [[44, 150], [70, 168], [1212, 646], [1184, 662], [52, 650], [1230, 170]];
  for (const [x, y] of spots) {
    ctx.fillStyle = 'rgba(120,90,40,0.25)';
    ctx.beginPath(); ctx.ellipse(x, y + 12, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createLinearGradient(x - 22, y, x + 22, y);
    g.addColorStop(0, '#e8dcc0'); g.addColorStop(0.5, '#fffdf4'); g.addColorStop(1, '#d9c69c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 24, y + 12); ctx.lineTo(x, y - 26); ctx.lineTo(x + 24, y + 12);
    ctx.closePath(); ctx.fill();
  }
}

function drawFlamingos(ctx, time) {
  const birds = [[150, 668], [196, 680], [1108, 672], [1152, 660], [1130, 140]];
  ctx.strokeStyle = '#e7548c';
  ctx.fillStyle = '#ff8fb8';
  ctx.lineWidth = 2.4;
  birds.forEach(([x, y], i) => {
    const bob = Math.sin(time * 1.4 + i * 2) * 1.6;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 16 + bob); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x + 3, y - 19 + bob, 10, 6, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 10, y - 21 + bob);
    ctx.quadraticCurveTo(x + 17, y - 30 + bob, x + 13, y - 36 + bob);
    ctx.stroke();
    ctx.fillStyle = '#333';
    ctx.beginPath(); ctx.arc(x + 13, y - 36 + bob, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff8fb8';
  });
}

function drawBanners(ctx, time) {
  // Two banner poles behind each goal, club colours snapping in the wind.
  const poles = [
    { x: 34, color: '#26348f', trim: '#37e0d4' },
    { x: 34, y: 560, color: '#26348f', trim: '#37e0d4' },
    { x: 1246, color: '#e63b1e', trim: '#ffd23f' },
    { x: 1246, y: 560, color: '#e63b1e', trim: '#ffd23f' },
  ];
  for (const pole of poles) {
    const y = pole.y || 188;
    ctx.strokeStyle = '#6b4a26';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(pole.x, y + 66); ctx.lineTo(pole.x, y - 44); ctx.stroke();
    const wave = Math.sin(time * 5 + pole.x) * 5;
    const dir = pole.x < VIEW.w / 2 ? 1 : -1;
    ctx.fillStyle = pole.color;
    ctx.beginPath();
    ctx.moveTo(pole.x, y - 44);
    ctx.quadraticCurveTo(pole.x + dir * 30, y - 40 + wave, pole.x + dir * 54, y - 32 + wave);
    ctx.quadraticCurveTo(pole.x + dir * 30, y - 22 + wave, pole.x, y - 18);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = pole.trim;
    ctx.beginPath(); ctx.arc(pole.x + dir * 16, y - 31 + wave * 0.5, 5, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawPitch(ctx, state, time) {
  const { x, y, w, h } = PITCH;
  // Apron shadow, then alternating salt bands (the mowing stripes of a flat).
  ctx.fillStyle = 'rgba(120,90,40,0.20)';
  roundRect(ctx, x - 14, y - 8, w + 28, h + 24, 18); ctx.fill();
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = i % 2 ? '#fbf3dc' : '#f3e8c8';
    ctx.fillRect(x + (w / 14) * i, y, w / 14 + 1, h);
  }
  // A whisper of mint in the middle third so the eye finds halfway.
  ctx.fillStyle = 'rgba(55,224,212,0.07)';
  ctx.fillRect(x + w / 3, y, w / 3, h);

  drawCrustTiles(ctx, state);
  drawMarkings(ctx);
  drawGoal(ctx, x, -1, '#26348f', time);
  drawGoal(ctx, x + w, 1, '#e63b1e', time);
  drawCornerCones(ctx);
}

function drawCrustTiles(ctx, state) {
  for (const tile of state.crust.tiles) {
    const r = state.crust.tileRect(tile);
    if (tile.slick) {
      const a = 0.30 + tile.wet * 0.42;
      const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
      g.addColorStop(0, `rgba(63,216,207,${a})`);
      g.addColorStop(1, `rgba(14,143,168,${a})`);
      ctx.fillStyle = g;
      ctx.fillRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    }
    if (tile.integrity < 0.72) {
      // Crack lines radiating from a seeded centre.
      const cx = r.x + r.w * (0.3 + hash(tile.crackSeed) * 0.4);
      const cy = r.y + r.h * (0.3 + hash(tile.crackSeed + 5) * 0.4);
      ctx.strokeStyle = tile.slick ? 'rgba(6,80,100,0.55)' : 'rgba(140,105,55,0.65)';
      ctx.lineWidth = 1.5;
      const arms = tile.slick ? 5 : 3;
      for (let k = 0; k < arms; k++) {
        const a = hash(tile.crackSeed + k * 7) * Math.PI * 2;
        const lenArm = (0.35 + hash(tile.crackSeed + k * 13) * 0.4) * r.w;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * lenArm * 0.55, cy + Math.sin(a) * lenArm * 0.4);
        ctx.lineTo(cx + Math.cos(a + 0.5) * lenArm, cy + Math.sin(a + 0.5) * lenArm * 0.7);
        ctx.stroke();
      }
    }
  }
}

function drawMarkings(ctx) {
  const { x, y, w, h } = PITCH;
  ctx.strokeStyle = '#26348f';
  ctx.lineWidth = 4;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath(); ctx.moveTo(CENTER.x, y); ctx.lineTo(CENTER.x, y + h); ctx.stroke();
  ctx.beginPath(); ctx.arc(CENTER.x, CENTER.y, 82, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#26348f';
  ctx.beginPath(); ctx.arc(CENTER.x, CENTER.y, 6, 0, Math.PI * 2); ctx.fill();
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    // Penalty box, six-yard box, spot, arc.
    ctx.strokeRect(side === 0 ? gx : gx - 168, CENTER.y - 168, 168, 336);
    ctx.strokeRect(side === 0 ? gx : gx - 64, CENTER.y - 84, 64, 168);
    ctx.beginPath(); ctx.arc(gx + dir * 118, CENTER.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + dir * 118, CENTER.y, 74, dir === 1 ? -0.95 : Math.PI - 0.95, dir === 1 ? 0.95 : Math.PI + 0.95, dir !== 1);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [[x, y, 0], [x + w, y, Math.PI / 2], [x + w, y + h, Math.PI], [x, y + h, Math.PI * 1.5]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 16, a0, a0 + Math.PI / 2); ctx.stroke();
  }
}

function drawGoal(ctx, gx, dir, trim, time) {
  const top = CENTER.y - GOAL.mouth / 2;
  const depth = GOAL.depth;
  const backX = gx + dir * depth;
  // Net box.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(Math.min(gx, backX), top, depth, GOAL.mouth);
  ctx.strokeStyle = 'rgba(38,52,143,0.35)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    const nx = gx + dir * (depth / 5) * i;
    ctx.beginPath(); ctx.moveTo(nx, top); ctx.lineTo(nx, top + GOAL.mouth); ctx.stroke();
  }
  for (let i = 1; i < 9; i++) {
    const ny = top + (GOAL.mouth / 9) * i;
    ctx.beginPath(); ctx.moveTo(gx, ny); ctx.lineTo(backX, ny); ctx.stroke();
  }
  // Posts and bar, club trim on the uprights.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(gx, top); ctx.lineTo(gx, top + GOAL.mouth); ctx.stroke();
  ctx.strokeStyle = trim;
  ctx.lineWidth = 7;
  for (const py of [top, top + GOAL.mouth]) {
    ctx.beginPath(); ctx.moveTo(gx - 2, py); ctx.lineTo(backX, py); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(gx, py, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = trim; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(gx, py, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = trim; ctx.lineWidth = 7;
  }
  // Stanchion shadow.
  ctx.fillStyle = 'rgba(120,90,40,0.18)';
  ctx.fillRect(Math.min(gx, backX), top + GOAL.mouth + 3, depth, 6);
  void time;
}

function drawCornerCones(ctx) {
  const corners = [
    [PITCH.x, PITCH.y, '#26348f'], [PITCH.x + PITCH.w, PITCH.y, '#e63b1e'],
    [PITCH.x, PITCH.y + PITCH.h, '#26348f'], [PITCH.x + PITCH.w, PITCH.y + PITCH.h, '#e63b1e'],
  ];
  for (const [x, y, color] of corners) {
    ctx.fillStyle = '#fffdf4';
    ctx.beginPath();
    ctx.moveTo(x - 13, y + 8); ctx.lineTo(x, y - 18); ctx.lineTo(x + 13, y + 8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(140,105,55,0.6)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y - 20, 5, 0, Math.PI * 2); ctx.fill();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = clamp(r, 0, Math.min(w, h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
