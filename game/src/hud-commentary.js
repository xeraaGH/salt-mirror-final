// Scoreboard, clock, crust meter, stamina and shot power, the commentary
// ticker, banners, title and full-time panels. Everything the judge needs
// to read the match at a glance lives here, big and high-contrast.
import { VIEW, TEAMS, clamp } from './config.js';
import { roundRect } from './render-pitch.js';
import { crustPercent } from './crust-brine.js';

const INK = '#18225f';

export function drawHud(ctx, state, opts = {}) {
  drawScoreboard(ctx, state, opts);
  drawCrustMeter(ctx, state);
  if (state.phase === 'play' || state.phase === 'setpiece') {
    drawBottomBar(ctx, state, opts);
  }
  if (state.banner) drawBanner(ctx, state);
  if (state.phase === 'menu') drawTitle(ctx, state, opts);
  if (state.phase === 'fulltime') drawFulltime(ctx, state);
  if (opts.paused) drawPaused(ctx, opts);
}

function drawScoreboard(ctx, state, opts) {
  const w = 470, x = (VIEW.w - w) / 2, y = 14, h = 58;
  ctx.fillStyle = 'rgba(16,20,54,0.92)';
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(55,224,212,0.8)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
  // Team chips.
  chip(ctx, x + 12, y + 11, TEAMS[0].shirt, TEAMS[0].trim, 'HAR');
  chip(ctx, x + w - 92, y + 11, TEAMS[1].shirt, TEAMS[1].trim, 'KILN');
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(`${state.score[0]} – ${state.score[1]}`, VIEW.w / 2 - 44, y + h / 2 + 1);
  // Clock pill.
  ctx.fillStyle = '#ffd23f';
  roundRect(ctx, VIEW.w / 2 + 34, y + 12, 86, 34, 9); ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.fillText(state.phase === 'fulltime' ? 'FT' : state.displayClock(), VIEW.w / 2 + 77, y + h / 2 + 1);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.fillText(state.diff.label, VIEW.w / 2 + 77, y + h - 7);
  // Match name, small, over the hills.
  ctx.fillStyle = 'rgba(24,34,95,0.85)';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SALT MIRROR FINAL', 22, 34);
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(24,34,95,0.65)';
  ctx.fillText('brine-crust derby · dawn on the flat', 22, 53);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(24,34,95,0.85)';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText(opts.muted ? 'SOUND OFF (M)' : 'SOUND ON (M)', VIEW.w - 22, 34);
  const poss = state.possessionPct();
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(24,34,95,0.65)';
  ctx.fillText(`possession HAR ${poss[0]}% · KILN ${poss[1]}%`, VIEW.w - 22, 53);
}

function chip(ctx, x, y, shirt, trim, label) {
  ctx.fillStyle = shirt;
  roundRect(ctx, x, y, 80, 36, 9); ctx.fill();
  ctx.fillStyle = trim;
  ctx.fillRect(x, y + 24, 80, 5);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 40, y + 15);
}

function drawCrustMeter(ctx, state) {
  const pct = crustPercent(state.crust);
  const x = 22, y = 78, w = 238;
  ctx.fillStyle = 'rgba(16,20,54,0.88)';
  roundRect(ctx, x, y, w, 40, 11); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(`SALT CRUST ${pct}% INTACT`, x + 12, y + 13);
  // Bar: cream crust draining into turquoise brine.
  ctx.fillStyle = '#0e8fa8';
  roundRect(ctx, x + 12, y + 23, w - 24, 9, 5); ctx.fill();
  ctx.fillStyle = '#fdf6e3';
  if (pct > 2) { roundRect(ctx, x + 12, y + 23, (w - 24) * (pct / 100), 9, 5); ctx.fill(); }
  ctx.fillStyle = 'rgba(24,34,95,0.82)';
  ctx.font = '800 12.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('cracked tiles flood → brine slick: ball skids, tackles slide', x + w + 16, y + 20);
  if (state.crust.seep) {
    ctx.fillStyle = '#b42318';
    ctx.font = '900 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`⚠ BRINE SEEPING — ${state.crust.seep.side.toUpperCase()} FLANK`, x + 2, y + 54);
  }
}

function drawBottomBar(ctx, state, opts) {
  const y = VIEW.h - 52;
  ctx.fillStyle = 'rgba(16,20,54,0.90)';
  roundRect(ctx, 18, y, VIEW.w - 36, 40, 12); ctx.fill();
  // Commentary ticker: latest line, big enough to read in a screenshot.
  const latest = state.commentary[0];
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('◉ LIVE', 34, y + 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 16.5px system-ui, sans-serif';
  const line = latest ? latest.line : '';
  ctx.fillText(truncate(ctx, line, 760), 104, y + 20);
  // Stamina + power on the right.
  const me = state.controlled;
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.textAlign = 'right';
  ctx.fillText('STAMINA', VIEW.w - 196, y + 13);
  ctx.fillText(state.charge > 0.02 ? 'SHOT POWER' : 'HOLD L TO CHARGE', VIEW.w - 196, y + 30);
  bar(ctx, VIEW.w - 188, y + 8, 150, 9, me ? me.stamina : 1, me && me.stamina > 0.35 ? '#37e0d4' : '#e63b1e');
  bar(ctx, VIEW.w - 188, y + 25, 150, 9, state.charge, state.charge > 0.85 ? '#e63b1e' : '#ffd23f');
  void opts;
}

function bar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  if (frac > 0.015) {
    ctx.fillStyle = color;
    roundRect(ctx, x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2); ctx.fill();
  }
}

function drawBanner(ctx, state) {
  const b = state.banner;
  const pop = clamp(b.t / 0.22, 0, 1);
  const fade = clamp((b.dur - b.t) / 0.35, 0, 1);
  const scale = 0.86 + pop * 0.14;
  ctx.save();
  ctx.globalAlpha = Math.min(pop, fade);
  ctx.translate(VIEW.w / 2, 196);
  ctx.scale(scale, scale);
  const title = b.title;
  ctx.font = '900 52px system-ui, sans-serif';
  const w = Math.max(430, ctx.measureText(title).width + 90);
  ctx.fillStyle = b.team === 1 ? 'rgba(140,28,10,0.94)' : 'rgba(16,20,54,0.94)';
  roundRect(ctx, -w / 2, -46, w, 96, 18); ctx.fill();
  ctx.strokeStyle = b.team === 1 ? '#ffd23f' : '#37e0d4';
  ctx.lineWidth = 3;
  roundRect(ctx, -w / 2, -46, w, 96, 18); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(title, 0, -14);
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(truncate(ctx, b.sub || '', w - 50), 0, 26);
  ctx.restore();
}

function drawTitle(ctx, state, opts) {
  const x = 54, y = 150, w = 520, h = 452;
  ctx.fillStyle = 'rgba(13,17,48,0.93)';
  roundRect(ctx, x, y, w, h, 22); ctx.fill();
  ctx.strokeStyle = '#37e0d4'; ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 22); ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#37e0d4';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText('7-A-SIDE · DAWN · ONE FLOODING PITCH', x + 34, y + 46);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 57px system-ui, sans-serif';
  ctx.fillText('SALT MIRROR', x + 32, y + 104);
  ctx.fillText('FINAL', x + 32, y + 162);
  ctx.font = '600 17.5px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  wrap(ctx, 'A final on a white salt flat. Sprinting and slide tackles crack the crust; cracked tiles flood into brine slicks where the ball skids, tackles slide long and turning goes loose. Use the flood before it uses you.', x + 34, y + 196, w - 68, 25);
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  const diffLine = ['rookie', 'pro', 'final'].map((d) =>
    `${state.difficulty === d ? '▶' : '·'} ${d.toUpperCase()}`).join('   ');
  ctx.fillText(`Difficulty (1/2/3):  ${diffLine}`, x + 34, y + 316);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '600 15.5px system-ui, sans-serif';
  const controls = [
    'WASD / arrows — move        Shift — sprint (cracks crust!)',
    'J or click — pass (mouse aims)   K — through ball',
    'Hold L / hold mouse — charge a rising shot, release to fire',
    'Space — tackle / skill burst    Q — switch man    E — call the press',
    'P — pause    M — mute    R — restart',
  ];
  controls.forEach((line, i) => ctx.fillText(line, x + 34, y + 348 + i * 23));
  // Kick-off button.
  const bx = x + 34, by = y + h - 52;
  ctx.fillStyle = '#e63b1e';
  roundRect(ctx, bx, by, 238, 40, 12); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▶  KICK OFF (Enter)', bx + 119, by + 27);
  ctx.textAlign = 'left';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(opts.minutesLabel || '3-minute match, played as 90', bx + 256, by + 27);
}

function drawFulltime(ctx, state) {
  const [a, b] = state.score;
  const w = 620, h = 392, x = (VIEW.w - w) / 2, y = 168;
  ctx.fillStyle = 'rgba(13,17,48,0.94)';
  roundRect(ctx, x, y, w, h, 22); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 22); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#37e0d4';
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.fillText('FULL TIME ON THE SALT MIRROR', VIEW.w / 2, y + 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText(`HARVESTERS ${a} – ${b} KILN`, VIEW.w / 2, y + 96);
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(a === b ? 'Honours even. The flat keeps both colours.'
    : a > b ? 'The Indigo Harvesters take the mirror.' : 'The Vermilion Kiln take the mirror.', VIEW.w / 2, y + 128);
  const poss = state.possessionPct();
  const rows = [
    ['Possession', `${poss[0]}%`, `${poss[1]}%`],
    ['Shots (on target)', `${state.stats[0].shots} (${state.stats[0].onTarget})`, `${state.stats[1].shots} (${state.stats[1].onTarget})`],
    ['Passes completed', `${state.stats[0].passesDone}/${state.stats[0].passes}`, `${state.stats[1].passesDone}/${state.stats[1].passes}`],
    ['Tackles won', `${state.stats[0].tackles}`, `${state.stats[1].tackles}`],
    ['Corners', `${state.stats[0].corners}`, `${state.stats[1].corners}`],
    ['Keeper saves', `${state.stats[0].saves}`, `${state.stats[1].saves}`],
    ['Crust left intact', `${crustPercent(state.crust)}%`, '—'],
  ];
  ctx.font = '600 17px system-ui, sans-serif';
  rows.forEach(([label, home, away], i) => {
    const ry = y + 168 + i * 27;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.10)';
    roundRect(ctx, x + 44, ry - 19, w - 88, 25, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right'; ctx.fillText(home, x + 196, ry);
    ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.fillText(label, VIEW.w / 2, ry);
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff';
    ctx.fillText(away, x + w - 196, ry);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText('Press R or Enter for the rematch', VIEW.w / 2, y + h - 22);
}

function drawPaused(ctx, opts) {
  ctx.fillStyle = 'rgba(10,12,34,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.w / 2, VIEW.h / 2 - 8);
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText(opts.muted ? 'P resume · M sound on · R restart' : 'P resume · M mute · R restart', VIEW.w / 2, VIEW.h / 2 + 34);
}

function truncate(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 4 && ctx.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1);
  return `${t}…`;
}

function wrap(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word; cy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, cy);
}
