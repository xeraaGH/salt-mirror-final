// Players with readable kits, a ball that reads at speed, and the juice:
// run cycles, slide poses, keeper dives, salt-crystal confetti, a rising
// shot's shadow shrinking under it. Sorted by y so overlaps look right.
import { TEAMS, CENTER, clamp } from './config.js';

export function drawPlayersAndBall(ctx, state, time) {
  const drawables = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of drawables) drawPlayer(ctx, state, p, time);
  drawBall(ctx, state);
  drawParticles(ctx, state);
}

function drawPlayer(ctx, state, p, time) {
  const team = TEAMS[p.team];
  const isKeeper = p.role === 'GK';
  const shirt = isKeeper ? team.keeper : team.shirt;
  const shirtDark = isKeeper ? '#c78f04' : team.shirtDark;
  const controlled = !state.demo && p === state.controlled && state.phase === 'play';
  const hasBall = state.ball.owner === p;
  const sliding = p.slide > 0;
  const diving = p.dive > 0;

  // Shadow.
  ctx.fillStyle = 'rgba(90,65,30,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + 17, sliding || diving ? 22 : 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (controlled) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 16, 21, 8, 0, 0, Math.PI * 2); ctx.stroke();
    // Direction tick.
    const tx = p.x + Math.cos(p.facing) * 27;
    const ty = p.y + 16 + Math.sin(p.facing) * 10;
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.arc(tx, ty, 4, 0, Math.PI * 2); ctx.fill();
  }
  if (hasBall && state.phase === 'play') {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 16, 17, 6.5, 0, 0, Math.PI * 2); ctx.stroke();
  }

  const run = Math.sin(p.runPhase) * clamp(p.speedNow / 260, 0, 1);
  const bob = Math.abs(Math.cos(p.runPhase)) * 2.4 * clamp(p.speedNow / 260, 0, 1);
  const celebrateJump = state.phase === 'goal' && state.lastScorer && p.team === state.lastScorer.team
    ? Math.abs(Math.sin(time * 7 + p.slot)) * 9 : 0;
  const bodyY = p.y - bob - celebrateJump;
  const lean = clamp(p.vx * 0.012, -3.4, 3.4);

  ctx.save();
  ctx.translate(p.x, bodyY + 17);
  ctx.scale(1.16, 1.16);
  ctx.translate(0, -17);
  if (sliding) ctx.rotate(clamp(p.vx * 0.0016, -0.5, 0.5));
  if (diving) ctx.rotate(clamp(p.vy * 0.0022, -0.85, 0.85));

  // Legs: shorts, socks, boots. Slide pose stretches both legs out.
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const swing = sliding ? 15 : run * 11 * side;
    const hipX = side * 5.5;
    const kneeX = hipX + swing * 0.55 + lean * 0.4;
    const footX = hipX + swing + lean;
    const footY = sliding ? 13 : 17 - Math.max(0, run * side) * 4;
    ctx.strokeStyle = p.skin;
    ctx.lineWidth = 5.4;
    ctx.beginPath(); ctx.moveTo(hipX, 4); ctx.lineTo(kneeX, 10); ctx.stroke();
    ctx.strokeStyle = isKeeper ? '#222' : team.socks;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(kneeX, 10); ctx.lineTo(footX, footY); ctx.stroke();
    ctx.fillStyle = '#1c1c22';
    ctx.beginPath(); ctx.ellipse(footX + 2.4, footY + 1, 5, 2.8, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Shorts.
  ctx.fillStyle = isKeeper ? '#1c1c22' : team.shorts;
  roundPath(ctx, -10, -2, 20, 10, 3); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 1; ctx.stroke();

  // Torso: shirt with a chest band in trim, number on the back of the band.
  const torso = ctx.createLinearGradient(-11, -22, 11, 0);
  torso.addColorStop(0, shirt);
  torso.addColorStop(1, shirtDark);
  ctx.fillStyle = torso;
  roundPath(ctx, -11.5, -23, 23, 23, 7); ctx.fill();
  ctx.fillStyle = team.trim;
  ctx.fillRect(-11.5, -15, 23, 5);
  ctx.fillStyle = p.team === 0 ? '#ffffff' : '#1c1c22';
  ctx.font = '800 10px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), 0, -11.8);
  // Arms swinging opposite the legs; keeper arms wide when diving.
  for (const side of [-1, 1]) {
    const swing = diving ? side * 16 : -run * 8 * side;
    const handX = side * (diving ? 19 : 14) + swing * 0.4;
    const handY = diving ? -18 : -4 + Math.abs(run) * 2;
    ctx.strokeStyle = shirt;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(side * 10.5, -19); ctx.lineTo(side * 13.5, -11); ctx.stroke();
    ctx.strokeStyle = p.skin;
    ctx.lineWidth = 4.6;
    ctx.beginPath(); ctx.moveTo(side * 13.5, -11); ctx.lineTo(handX, handY); ctx.stroke();
    if (isKeeper) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(handX, handY, 4.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Head and hair.
  ctx.fillStyle = p.skin;
  ctx.beginPath(); ctx.arc(lean * 0.5, -30, 8.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = p.hair;
  ctx.beginPath(); ctx.arc(lean * 0.5, -32.6, 8.2, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  ctx.fillRect(lean * 0.5 - 8.2, -33.4, 16.4, 3.4);
  ctx.restore();

  // Name tag for the carrier and the controlled man: who am I, who has it.
  if ((hasBall || controlled) && state.phase !== 'menu') {
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = `${p.name} ${p.number}`;
    const w = ctx.measureText(label).width + 12;
    ctx.fillStyle = p.team === 0 ? 'rgba(24,34,95,0.88)' : 'rgba(140,28,10,0.88)';
    roundPath(ctx, p.x - w / 2, p.y - 58 - celebrateJump, w, 17, 8); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, p.x, p.y - 49.5 - celebrateJump);
  }
  // Stamina arc over the controlled player only — the rest is feel.
  if (controlled) {
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(p.x, p.y - 44, 11, Math.PI * 0.85, Math.PI * 2.15); ctx.stroke();
    ctx.strokeStyle = p.stamina > 0.35 ? '#37e0d4' : '#e63b1e';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 44, 11, Math.PI * 0.85, Math.PI * (0.85 + 1.3 * p.stamina));
    ctx.stroke();
  }
}

function drawBall(ctx, state) {
  const ball = state.ball;
  // Trail: a dotted skid line, turquoise when it is travelling over brine.
  ball.trail.forEach((t, i) => {
    if (i % 2) return;
    ctx.fillStyle = `rgba(14,143,168,${0.30 - i * 0.02})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y - t.z * 0.55, Math.max(1.6, 5 - i * 0.35), 0, Math.PI * 2);
    ctx.fill();
  });
  // Shadow stays on the salt while the ball rises — height you can read.
  const shadowScale = clamp(1 - ball.z / 190, 0.35, 1);
  ctx.fillStyle = `rgba(90,65,30,${0.34 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(ball.x + ball.z * 0.16, ball.y + 7, 10 * shadowScale + 2, 4.4 * shadowScale + 1, 0, 0, Math.PI * 2);
  ctx.fill();
  const r = 9.5 + ball.z * 0.028;
  const by = ball.y - ball.z * 0.55;
  const g = ctx.createRadialGradient(ball.x - r * 0.35, by - r * 0.4, 1, ball.x, by, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.75, '#fdf6e3');
  g.addColorStop(1, '#d9c69c');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(ball.x, by, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(38,52,143,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Magenta panels so it never vanishes against white salt or white shirts.
  ctx.fillStyle = '#d81b74';
  for (let k = 0; k < 5; k++) {
    const a = ball.spin + (k / 5) * Math.PI * 2;
    const px = ball.x + Math.cos(a) * r * 0.58;
    const py = by + Math.sin(a) * r * 0.58;
    ctx.beginPath(); ctx.arc(px, py, r * 0.30, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#26348f';
  ctx.beginPath(); ctx.arc(ball.x, by, r * 0.30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(ball.x - r * 0.34, by - r * 0.4, r * 0.16, 0, Math.PI * 2); ctx.fill();
  void CENTER;
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    ctx.globalAlpha = clamp(pt.life / 1.4, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.save();
    ctx.translate(pt.x, pt.y - pt.z * 0.55);
    ctx.rotate(pt.x * 0.05 + pt.life * 3);
    ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size * 0.62);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function roundPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
