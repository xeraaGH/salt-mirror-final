// Boot, game loop, screen flow, audio hooks, and screenshot staging.
// ?shot=play|goal|freekick|end&seed=N renders a staged real frame of the
// game (same code paths, frozen clock) for the entry's screenshots.
import { VIEW, PITCH, CENTER } from './config.js';
import { Match } from './match-sim.js';
import { Input } from './input.js';
import { SynthAudio } from './audio-synth.js';
import { drawBackdrop, drawPitch } from './render-pitch.js';
import { drawPlayersAndBall } from './render-players.js';
import { drawHud } from './hud-commentary.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);
const demo = params.get('demo') === '1';

let difficulty = 'pro';
let match = new Match({ difficulty, minutes: 3, seed, demo });
const input = new Input(canvas, VIEW);
const audio = new SynthAudio();
let paused = false;
let started = false;

input.onAnyKey = () => audio.ensure();

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW.w * dpr;
  canvas.height = VIEW.h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function newMatch(keepPhase) {
  match = new Match({ difficulty, minutes: 3, seed: (Math.random() * 1e9) | 0, demo });
  if (keepPhase === 'play') match.startMatch();
  paused = false;
}

function handleGlobal(queue) {
  const rest = [];
  for (const action of queue) {
    if (action.startsWith('diff:')) {
      difficulty = action.slice(5);
      if (match.phase === 'menu') {
        match = new Match({ difficulty, minutes: 3, seed, demo });
      }
      audio.ensure(); audio.uiClick();
    } else if (action === 'mute') {
      audio.ensure();
      const muted = audio.toggleMute();
      status.textContent = muted ? 'Sound off' : 'Sound on';
    } else if (action === 'pause') {
      if (match.phase === 'play' || match.phase === 'setpiece') paused = !paused;
    } else if (action === 'restart') {
      audio.ensure();
      newMatch('play');
      started = true;
    } else if (action === 'confirm' || (action === 'pass' && match.phase !== 'play' && match.phase !== 'setpiece')) {
      audio.ensure();
      if (match.phase === 'menu') { match.startMatch(); started = true; }
      else if (match.phase === 'fulltime') { newMatch('play'); started = true; }
      else rest.push(action);
    } else {
      rest.push(action);
    }
  }
  return rest;
}

function playEvents() {
  for (const e of match.drainEvents()) {
    if (!started && !demo) continue;
    switch (e.type) {
      case 'kick': audio.kick(e.power || 0.5); break;
      case 'bounce': audio.bounce(); break;
      case 'post': audio.post(); break;
      case 'tackle': audio.tackle(); break;
      case 'crack': audio.crack(); break;
      case 'save': audio.save(); break;
      case 'whistle': audio.whistle(e.times || 1); break;
      case 'goal': audio.goal(e.home); break;
      case 'seep': audio.crowdSwell(0.09, 1.4); break;
      case 'ui': audio.uiClick(); break;
      default: break;
    }
  }
}

// ---------- screenshot staging: real state, posed for the camera ----------
function stageShot(kind) {
  match = new Match({ difficulty: 'pro', minutes: 3, seed, demo: false });
  const P = (team, role) => match.players.find((p) => p.team === team && p.role === role);
  const slickLane = [];
  for (let x = 620; x <= 1060; x += 40) slickLane.push([x, 470 + Math.sin(x * 0.01) * 26]);
  for (let x = 300; x <= 620; x += 40) slickLane.push([x, 250 + Math.cos(x * 0.012) * 22]);

  if (kind === 'start') {
    match.crust.stageTrail(slickLane);
    match.score = [0, 0];
    return;
  }
  match.phase = 'play';
  if (kind === 'play') {
    match.score = [2, 1];
    match.clock = (67 / 90) * 180;
    match.crust.stageTrail(slickLane);
    match.crust.stageTrail([[980, 420], [1020, 440], [1060, 420], [900, 500], [860, 520]]);
    // An hour of sprinting and sliding has flooded the busy lanes.
    const worn = [];
    for (let x = 380; x <= 900; x += 40) worn.push([x, 374 + Math.sin(x * 0.02) * 60]);
    for (let x = 500; x <= 820; x += 40) worn.push([x, 180 + (x % 120)]);
    match.crust.stageTrail(worn);
    // Harvesters breaking down the flooded south lane, Kiln pressing in pairs.
    const spots = {
      '0GK': [130, 374], '0LB': [330, 250], '0RB': [350, 510], '0LM': [560, 215],
      '0RM': [640, 545], '0LF': [880, 330], '0RF': [1015, 452],
      '1GK': [1158, 392], '1LB': [985, 255], '1RB': [1010, 520], '1LM': [790, 300],
      '1RM': [845, 505], '1LF': [585, 400], '1RF': [520, 330],
    };
    for (const p of match.players) {
      const [x, y] = spots[`${p.team}${p.role}`];
      p.x = x; p.y = y; p.vx = 120; p.vy = 10;
      p.facing = p.team === 0 ? -0.15 : Math.PI + 0.2;
      p.runPhase = p.slot * 1.3;
      p.speedNow = 210;
      p.stamina = 0.55 + (p.slot % 4) * 0.11;
    }
    const carrier = P(0, 'RF');
    match.ball.owner = carrier;
    match.ball.x = carrier.x + 24; match.ball.y = carrier.y - 4;
    match.controlled = carrier;
    match.charge = 0.58;
    match.stats[0].possession = 96; match.stats[1].possession = 84;
    match.say('Ade bends the run, Rune drives the flooded lane — the brine is doing the passing for them.');
    match.showBanner('', '', 0.01, 0);
    match.banner = null;
  } else if (kind === 'goal') {
    match.score = [3, 1];
    match.clock = (78 / 90) * 180;
    match.crust.stageTrail(slickLane);
    const spots = {
      '0GK': [150, 374], '0LB': [420, 240], '0RB': [450, 520], '0LM': [700, 230],
      '0RM': [760, 540], '0LF': [1035, 320], '0RF': [965, 455],
      '1GK': [1168, 455], '1LB': [1000, 270], '1RB': [1030, 540], '1LM': [820, 330],
      '1RM': [860, 500], '1LF': [600, 390], '1RF': [560, 300],
    };
    for (const p of match.players) {
      const [x, y] = spots[`${p.team}${p.role}`];
      p.x = x; p.y = y; p.speedNow = 60; p.runPhase = p.slot;
      p.facing = p.team === 0 ? 0.3 : Math.PI;
    }
    P(1, 'GK').dive = 0.3;
    match.ball.owner = null;
    match.ball.x = PITCH.x + PITCH.w + 22;
    match.ball.y = CENTER.y - 34;
    match.ball.z = 26;
    match.ball.shotBy = P(0, 'LF');
    match.lastScorer = P(0, 'LF');
    match.phase = 'goal';
    match.phaseT = 3;
    match.spawnSaltConfetti(0);
    match.stats[0].possession = 104; match.stats[1].possession = 76;
    match.say('GOAL for the Indigo Harvesters! Struck across the keeper, off the brine, into the far corner!');
    match.showBanner('GOAL — HARVESTERS', 'Ade scores on the salt  •  HAR 3–1 KILN  •  78:00', 3.3, 0);
    match.banner.t = 0.5;
  } else if (kind === 'freekick') {
    match.score = [1, 1];
    match.clock = (38 / 90) * 180;
    match.crust.stageTrail(slickLane);
    match.startSetpiece('freekick', 0, 905, 300);
    match.banner.t = 0.5;
    match.stats[0].possession = 58; match.stats[1].possession = 52;
    match.say('Free kick, twenty-five yards out. The wall is set — and the crust under it is already cracked.');
    const carrier = match.setpiece.taker;
    match.controlled = carrier;
    match.charge = 0.72;
  } else if (kind === 'end') {
    match.score = [3, 2];
    match.clock = 180;
    match.crust.stageTrail(slickLane);
    match.crust.stageTrail([[420, 420], [460, 450], [500, 420], [760, 260], [800, 290], [700, 500]]);
    Object.assign(match.stats[0], { shots: 11, onTarget: 7, passes: 84, passesDone: 69, tackles: 14, corners: 5, saves: 4, possession: 101 });
    Object.assign(match.stats[1], { shots: 9, onTarget: 5, passes: 77, passesDone: 58, tackles: 12, corners: 3, saves: 5, possession: 79 });
    match.phase = 'fulltime';
    match.banner = null;
  }
}

if (shot) stageShot(shot);
if (demo) { match.startMatch(); started = true; }

let last = performance.now();
let time = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) time += dt;
  else time = 2.35; // frozen dawn for screenshots

  if (!shot && !paused) {
    const queue = handleGlobal(input.drain());
    match.currentInput = {
      move: input.moveVector(),
      sprint: input.sprint,
      charging: input.charging,
      mouse: input.mouse,
      queue,
    };
    match.update(dt, match.currentInput);
    playEvents();
    const latest = match.commentary[0];
    if (latest) status.textContent = `${match.score[0]}-${match.score[1]} ${match.displayClock()} ${latest.line}`;
  } else if (!shot && paused) {
    handleGlobal(input.drain());
  }

  drawBackdrop(ctx, time);
  drawPitch(ctx, match, time);
  drawPlayersAndBall(ctx, match, time);
  drawHud(ctx, match, { paused, muted: audio.muted, minutesLabel: '3-minute match, played as 90' });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
