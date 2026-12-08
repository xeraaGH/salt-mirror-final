// Team shape and decisions. Layers, kept apart on purpose:
// perceive (who has it, who is close) -> decide (press, run, pass, shoot)
// -> steer (match-sim turns a target point into velocity with grip/stamina).
// Formations shift as a block with the ball; the nearest defenders press,
// the rest hold goal-side lanes. That is what makes shaping a move matter:
// a switch of play drags the block, then the far winger is free.
import { PITCH, CENTER, TEAMS, FORMATION, clamp, dist } from './config.js';

export function formationHome(player, state) {
  const team = TEAMS[player.team];
  const f = FORMATION[player.slot];
  const baseX = team.dir === 1
    ? PITCH.x + f.u * PITCH.w
    : PITCH.x + (1 - f.u) * PITCH.w;
  const baseY = PITCH.y + f.v * PITCH.h;
  if (player.role === 'GK') return { x: baseX, y: baseY };
  // Block shift: the whole side slides toward the ball, forwards most.
  const pull = 0.16 + f.u * 0.22;
  const shiftX = (state.ball.x - CENTER.x) * pull;
  const shiftY = (state.ball.y - CENTER.y) * (0.10 + f.u * 0.10);
  // When we have it, push up; when we don't, drop five yards.
  const hasBall = state.ball.owner && state.ball.owner.team === player.team;
  const push = hasBall ? team.dir * 34 : -team.dir * 22;
  return {
    x: clamp(baseX + shiftX + push, PITCH.x + 24, PITCH.x + PITCH.w - 24),
    y: clamp(baseY + shiftY, PITCH.y + 26, PITCH.y + PITCH.h - 26),
  };
}

export function attackGoalX(teamIdx) {
  return TEAMS[teamIdx].dir === 1 ? PITCH.x + PITCH.w : PITCH.x;
}
export function ownGoalX(teamIdx) {
  return TEAMS[teamIdx].dir === 1 ? PITCH.x : PITCH.x + PITCH.w;
}

export function nearestOpponents(state, player, n = 1) {
  return state.players
    .filter((p) => p.team !== player.team && p.role !== 'GK')
    .sort((a, b) => dist(a, player) - dist(b, player))
    .slice(0, n);
}

export function pressureOn(state, player) {
  const near = nearestOpponents(state, player, 1)[0];
  if (!near) return 0;
  const d = dist(near, player);
  return clamp(1 - d / 170, 0, 1);
}

// Score a pass lane: forward and open is good, into a crowd is not,
// and a lane across brine is a gift — the ball skids and arrives early.
export function passLaneScore(state, from, to) {
  const dir = TEAMS[from.team].dir;
  const forward = (to.x - from.x) * dir;
  let score = forward * 0.55 - dist(from, to) * 0.18;
  for (const opp of state.players) {
    if (opp.team === from.team) continue;
    // Distance from opponent to the pass segment.
    const vx = to.x - from.x, vy = to.y - from.y;
    const t = clamp(((opp.x - from.x) * vx + (opp.y - from.y) * vy) / (vx * vx + vy * vy || 1), 0, 1);
    const px = from.x + vx * t, py = from.y + vy * t;
    const laneDist = Math.hypot(opp.x - px, opp.y - py);
    if (laneDist < 64) score -= (64 - laneDist) * 1.5;
    const markDist = dist(opp, to);
    if (markDist < 70) score -= (70 - markDist) * 0.9;
  }
  const midX = (from.x + to.x) / 2, midY = (from.y + to.y) / 2;
  if (state.crust.slickAt(midX, midY)) score += 26; // brine lane bonus
  if (to.role === 'GK') score -= 90;
  return score;
}

export function choosePassTarget(state, carrier, aim, through) {
  const mates = state.players.filter((p) => p.team === carrier.team && p !== carrier && p.role !== 'GK');
  let best = null, bestScore = -Infinity;
  for (const mate of mates) {
    let score = passLaneScore(state, carrier, mate);
    if (through) score += (mate.x - carrier.x) * TEAMS[carrier.team].dir * 0.5;
    if (aim) {
      // Mouse aim bends the choice toward the man near the cursor,
      // and toward the lane the cursor points down.
      score -= dist(mate, aim) * 0.55;
      const ax = aim.x - carrier.x, ay = aim.y - carrier.y;
      const mx = mate.x - carrier.x, my = mate.y - carrier.y;
      const cos = (ax * mx + ay * my) / ((Math.hypot(ax, ay) || 1) * (Math.hypot(mx, my) || 1));
      score += cos * 120;
    } else {
      const fx = Math.cos(carrier.facing), fy = Math.sin(carrier.facing);
      const mx = mate.x - carrier.x, my = mate.y - carrier.y;
      const cos = (fx * mx + fy * my) / (Math.hypot(mx, my) || 1);
      score += cos * 90;
    }
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

// What an AI carrier does next. Shooting range, pressure and a flooded
// lane ahead all feed in; the answer is one word the sim acts on.
export function carrierDecision(state, carrier, rng) {
  const goalX = attackGoalX(carrier.team);
  const distGoal = Math.hypot(goalX - carrier.x, CENTER.y - carrier.y);
  const pressure = pressureOn(state, carrier);
  const aheadX = carrier.x + TEAMS[carrier.team].dir * 90;
  const brineAhead = state.crust.slickAt(aheadX, carrier.y);
  if (distGoal < 228 && Math.abs(carrier.y - CENTER.y) < 190) {
    if (distGoal < 158 || rng() < 0.38) return 'shoot';
  }
  if (pressure > 0.62 && rng() < 0.85) return rng() < 0.3 ? 'through' : 'pass';
  if (brineAhead && rng() < 0.5) return 'through'; // skid it into the slick
  if (rng() < 0.42) return 'pass'; // keep it moving, drag the block
  return 'dribble';
}

export function dribbleTarget(state, carrier) {
  const goalX = attackGoalX(carrier.team);
  let tx = goalX, ty = CENTER.y + (carrier.y - CENTER.y) * 0.35;
  const near = nearestOpponents(state, carrier, 1)[0];
  if (near && dist(near, carrier) < 120) {
    // Knock it away from the presser's shoulder, toward open salt.
    ty += (carrier.y < near.y ? -1 : 1) * 130;
    tx = carrier.x + TEAMS[carrier.team].dir * 190;
  }
  return { x: clamp(tx, PITCH.x + 20, PITCH.x + PITCH.w - 20), y: clamp(ty, PITCH.y + 30, PITCH.y + PITCH.h - 30) };
}

// Keeper: arc off his line toward the ball, rush a loose ball in the box,
// and when a shot is coming, dive at where it crosses — not where it is.
export function keeperTarget(state, keeper) {
  const ball = state.ball;
  const goalX = ownGoalX(keeper.team);
  const dir = TEAMS[keeper.team].dir;
  const lineX = goalX + dir * 34;
  const ballThreat = !ball.owner || ball.owner.team !== keeper.team;
  const shotComing = !ball.owner && Math.sign(ball.vx) === -dir && Math.abs(ball.vx) > 260
    && Math.abs(ball.x - goalX) < 430;
  if (shotComing) {
    const t = Math.abs((goalX + dir * 18 - ball.x) / (ball.vx || 1));
    return {
      x: goalX + dir * 20,
      y: clamp(ball.y + ball.vy * t, CENTER.y - 118, CENTER.y + 118),
      dive: true,
    };
  }
  if (!ball.owner && ballThreat && Math.abs(ball.x - goalX) < 210
      && Math.abs(ball.y - CENTER.y) < 190 && Math.hypot(ball.vx, ball.vy) < 240) {
    return { x: ball.x, y: ball.y, rush: true };
  }
  const arc = clamp(Math.abs(ball.x - goalX) / PITCH.w, 0, 1);
  return {
    x: lineX + dir * arc * 46,
    y: clamp(CENTER.y + (ball.y - CENTER.y) * 0.42, CENTER.y - 104, CENTER.y + 104),
  };
}

// Off-the-ball target for a non-carrier: press, mark, support, or hold shape.
export function offBallTarget(state, player, pressSet) {
  const ball = state.ball;
  const carrier = ball.owner;
  if (player.role === 'GK') return keeperTarget(state, player);
  if (carrier && carrier.team !== player.team) {
    if (pressSet.has(player)) {
      // Press the carrier's blind side: arrive goal-side, not ball-side.
      return {
        x: carrier.x - TEAMS[player.team].dir * 6 + carrier.vx * 0.16,
        y: carrier.y + carrier.vy * 0.16,
        press: true,
      };
    }
    // Mark the nearest opponent, standing between him and our goal.
    let mark = null, best = Infinity;
    for (const opp of state.players) {
      if (opp.team === player.team || opp.role === 'GK' || opp === carrier) continue;
      const d = dist(opp, player);
      if (d < best) { best = d; mark = opp; }
    }
    const home = formationHome(player, state);
    if (mark && best < 240) {
      const gx = ownGoalX(player.team);
      const mx = mark.x + (gx - mark.x) * 0.14;
      const my = mark.y + (CENTER.y - mark.y) * 0.10;
      return { x: (home.x + mx) / 2, y: (home.y + my) / 2 };
    }
    return home;
  }
  if (carrier && carrier.team === player.team) {
    const home = formationHome(player, state);
    const dir = TEAMS[player.team].dir;
    if (player.role === 'LF' || player.role === 'RF') {
      // Forwards bend runs into the channel ahead of the ball.
      const channelY = player.role === 'LF' ? PITCH.y + PITCH.h * 0.30 : PITCH.y + PITCH.h * 0.70;
      return {
        x: clamp(Math.max(home.x, carrier.x + dir * 150), PITCH.x + 30, PITCH.x + PITCH.w - 30),
        y: (home.y + channelY) / 2,
        run: true,
      };
    }
    if (player.role === 'LM' || player.role === 'RM') {
      return { x: home.x + dir * 40, y: clamp(home.y * 1.06 - CENTER.y * 0.06, PITCH.y + 34, PITCH.y + PITCH.h - 34), run: true };
    }
    return home;
  }
  // Loose ball: the closest two chase, everyone else holds shape.
  const chasers = state.players
    .filter((p) => p.team === player.team && p.role !== 'GK')
    .sort((a, b) => dist(a, ball) - dist(b, ball))
    .slice(0, 2);
  if (chasers.includes(player) && !ball.intendedFor) {
    return { x: ball.x + ball.vx * 0.18, y: ball.y + ball.vy * 0.18, press: true };
  }
  if (ball.intendedFor === player) return { x: ball.x + ball.vx * 0.22, y: ball.y + ball.vy * 0.22, run: true };
  return formationHome(player, state);
}

export function pressSetFor(state, teamIdx, count, extraPlayer = null) {
  const carrier = state.ball.owner;
  const set = new Set();
  if (!carrier || carrier.team === teamIdx) return set;
  const sorted = state.players
    .filter((p) => p.team === teamIdx && p.role !== 'GK')
    .sort((a, b) => dist(a, carrier) - dist(b, carrier));
  for (let i = 0; i < Math.min(count, sorted.length); i++) set.add(sorted[i]);
  if (extraPlayer && extraPlayer.team === teamIdx) set.add(extraPlayer);
  return set;
}
