// The match itself: ball physics with height, dribbling, passing lanes,
// charged shots that rise, pressing, tackles and fouls, keeper saves,
// throw-ins, corners, goal kicks, free kicks with a wall, the clock,
// possession and a commentary feed. Pure simulation — no canvas, no DOM —
// so the same code runs a headless AI-vs-AI test in Node.
import {
  PITCH, GOAL, CENTER, TEAMS, FORMATION, AWAY_NAMES, SKIN, HAIR,
  DIFFICULTY, clamp, dist, len, makeRng, pick,
} from './config.js';
import { CrustBrine } from './crust-brine.js';
import {
  formationHome, attackGoalX, ownGoalX, choosePassTarget, carrierDecision,
  dribbleTarget, offBallTarget, pressSetFor, pressureOn,
} from './players-ai.js';

const COMMENTARY = {
  kickoff: ['We are under way on the salt. The crust is fresh and the brine is waiting.',
    'Kick-off at dawn. Indigo against vermilion, and a pitch that will not stay dry.'],
  pass: ['Knocked across the crust, dragging the block with it.', 'Patient. Let the shape move, then play through it.'],
  through: ['Threaded into the channel — that is the run the forwards have been bending for.',
    'Through ball! The defence turned the wrong way.'],
  brine: ['It skids through the brine! Nobody read that pace off the slick.',
    'Off the flooded tile and suddenly it is travelling.'],
  press: ['Two shirts hunting together. That is a press with a plan, not a chase.',
    'Closed down fast — the carrier has nowhere clean to go.'],
  tackle: ['Won it clean on the salt.', 'A tackle with timing. The crust took the studs and held.'],
  foul: ['Late, and from the wrong side. Free kick.', 'That one cracked more than the crust. Foul.'],
  save: ['The keeper read it all the way! Strong hands on the salt.',
    'What a stop — full stretch, and the brine could not help it in.'],
  post: ['Off the post! The whole flat heard that ping.', 'Woodwork! Inches from a goal that would have echoed.'],
  corner: ['Corner. Salt cones for corner flags, and everybody up.', 'Won a corner — load the box.'],
  goalHome: ['GOAL! Struck across the keeper and the Harvesters are bouncing on the crust!',
    'GOAL for the Indigo Harvesters! The salt flat erupts!'],
  goalAway: ['Goal for the Kiln. Vermilion shirts streaming toward the lagoon.',
    'The Kiln score. That silences the harvest side of the flat.'],
  seep: ['The lagoon is claiming a flank. Watch that touchline turn to glass.'],
  fulltime: ['Full time on the mirror. What a final that was.'],
};

export class Match {
  constructor({ difficulty = 'pro', minutes = 3, seed = 7, demo = false } = {}) {
    this.rng = makeRng(seed);
    this.difficulty = DIFFICULTY[difficulty] ? difficulty : 'pro';
    this.diff = DIFFICULTY[this.difficulty];
    this.minutes = minutes;
    this.demo = demo;
    this.crust = new CrustBrine(this.rng);
    this.players = [];
    for (let team = 0; team < 2; team++) {
      FORMATION.forEach((f, slot) => {
        this.players.push({
          team, slot, role: f.role,
          name: team === 0 ? f.name : AWAY_NAMES[slot],
          number: [1, 3, 4, 7, 11, 9, 10][slot],
          skin: SKIN[(slot + team * 3) % SKIN.length],
          hair: HAIR[(slot * 2 + team) % HAIR.length],
          x: 0, y: 0, vx: 0, vy: 0, facing: team === 0 ? 0 : Math.PI,
          stamina: 1, speedNow: 0, runPhase: this.rng() * 6,
          tackleCd: 0, decideCd: this.rng() * 0.4, stun: 0, celebrate: 0,
          dive: 0, slide: 0,
        });
      });
    }
    this.ball = {
      x: CENTER.x, y: CENTER.y, vx: 0, vy: 0, z: 0, vz: 0,
      owner: null, lastTouch: 0, intendedFor: null, shotBy: null,
      spin: 0, trail: [],
    };
    this.score = [0, 0];
    this.clock = 0; // seconds of real play; displayed as 90 minutes
    this.phase = 'menu'; // menu | play | goal | setpiece | fulltime
    this.phaseT = 0;
    this.banner = null; // {title, sub, t, dur, team}
    this.commentary = [];
    this.events = []; // drained by main for audio: kick, post, save, goal...
    this.stats = [0, 1].map(() => ({
      shots: 0, onTarget: 0, passes: 0, passesDone: 0, tackles: 0,
      fouls: 0, corners: 0, possession: 0, saves: 0,
    }));
    this.controlled = this.players[5];
    this.charge = 0;
    this.pressCallT = 0;
    this.setpiece = null;
    this.particles = [];
    this.lastScorer = null;
    this.kickoffTeam = 0;
    this.resetPositions(0);
    this.say(pick(this.rng, COMMENTARY.kickoff));
  }

  say(line) {
    this.commentary.unshift({ line, at: this.displayClock() });
    this.commentary = this.commentary.slice(0, 5);
  }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  drainEvents() { const e = this.events; this.events = []; return e; }

  displayClock() {
    const total = this.minutes * 60;
    const mins = Math.min(90, Math.floor((this.clock / total) * 90));
    const secs = Math.floor((((this.clock / total) * 90) % 1) * 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  resetPositions(kickoffTeam) {
    for (const p of this.players) {
      const home = formationHome(p, { ball: { x: CENTER.x, y: CENTER.y, owner: null } });
      p.x = home.x; p.y = home.y; p.vx = 0; p.vy = 0; p.stun = 0; p.slide = 0;
      p.facing = TEAMS[p.team].dir === 1 ? 0 : Math.PI;
    }
    const taker = this.players.find((p) => p.team === kickoffTeam && p.role === 'LF');
    taker.x = CENTER.x - TEAMS[kickoffTeam].dir * 16;
    taker.y = CENTER.y;
    this.ball.x = CENTER.x; this.ball.y = CENTER.y;
    this.ball.vx = 0; this.ball.vy = 0; this.ball.z = 0; this.ball.vz = 0;
    this.ball.owner = taker; this.ball.lastTouch = kickoffTeam;
    this.ball.intendedFor = null; this.ball.shotBy = null; this.ball.trail = [];
    this.controlled = kickoffTeam === 0 ? taker : this.nearestHomeOutfield();
  }

  startMatch() {
    this.score = [0, 0];
    this.clock = 0;
    this.crust.reset();
    this.stats = [0, 1].map(() => ({
      shots: 0, onTarget: 0, passes: 0, passesDone: 0, tackles: 0,
      fouls: 0, corners: 0, possession: 0, saves: 0,
    }));
    this.resetPositions(0);
    this.phase = 'play';
    this.showBanner('SALT MIRROR FINAL', 'Indigo Harvesters v Vermilion Kiln — crack the crust, use the brine', 2.4, 0);
    this.say(pick(this.rng, COMMENTARY.kickoff));
    this.emit('whistle', { times: 1 });
  }

  showBanner(title, sub, dur = 2.2, team = null) {
    this.banner = { title, sub, t: 0, dur, team };
  }

  nearestHomeOutfield() {
    return this.players
      .filter((p) => p.team === 0 && p.role !== 'GK')
      .sort((a, b) => dist(a, this.ball) - dist(b, this.ball))[0];
  }

  update(dt, input = {}) {
    dt = Math.min(dt, 0.05);
    this.currentInput = input;
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t > this.banner.dur) this.banner = null;
    }
    this.updateParticles(dt);
    const queue = input.queue || [];

    if (this.phase === 'menu') {
      // Attract mode behind the title: shape drifts, nobody tackles.
      this.driftShape(dt);
      return;
    }
    if (this.phase === 'fulltime') { this.driftShape(dt); return; }
    if (this.phase === 'goal') {
      this.phaseT -= dt;
      this.celebrateStep(dt);
      this.stepBallLoose(dt, true);
      if (this.phaseT <= 0) {
        if (this.clock >= this.minutes * 60) return this.finishMatch();
        this.resetPositions(this.kickoffTeam);
        this.phase = 'play';
      }
      return;
    }
    if (this.phase === 'setpiece') {
      this.phaseT -= dt;
      this.driftShape(dt, this.setpiece);
      if (queue.includes('pass') && this.setpiece && this.setpiece.team === 0 && !this.demo) {
        this.takeSetpiece();
      } else if (this.phaseT <= 0) {
        this.takeSetpiece();
      }
      return;
    }

    // --- live play ---
    this.clock += dt;
    if (this.clock >= this.minutes * 60) return this.finishMatch();
    this.crust.update(dt, (line) => { this.say(line); this.emit('seep'); });
    if (this.pressCallT > 0) this.pressCallT -= dt;

    const owner = this.ball.owner;
    if (owner) this.stats[owner.team].possession += dt;
    else this.stats[this.ball.lastTouch].possession += dt;

    this.handleUserActions(queue, input, dt);
    this.updateControlledChoice(input);
    this.updatePlayers(dt);
    this.updateBall(dt);
    for (const p of this.players) {
      p.tackleCd = Math.max(0, p.tackleCd - dt);
      p.stun = Math.max(0, p.stun - dt);
      p.dive = Math.max(0, p.dive - dt);
      p.slide = Math.max(0, p.slide - dt);
      const moving = p.speedNow > 40;
      const sprinting = p.speedNow > 240;
      p.stamina = clamp(p.stamina + (sprinting ? -dt * 0.16 : moving ? dt * 0.02 : dt * 0.07), 0.08, 1);
      if (sprinting) {
        const flooded = this.crust.slickAt(p.x, p.y) ? false : this.damageCrust(p.x, p.y, dt * 0.27);
        if (flooded) this.emit('crack');
      }
    }
  }

  damageCrust(x, y, amount) { return this.crust.damage(x, y, amount); }

  driftShape(dt, setpiece = null) {
    for (const p of this.players) {
      if (setpiece && (p === setpiece.taker || setpiece.wall.includes(p))) continue;
      const home = formationHome(p, this);
      this.steer(p, home, dt, 0.45);
    }
    if (this.ball.owner) this.glueBallToOwner();
  }

  celebrateStep(dt) {
    for (const p of this.players) {
      if (this.lastScorer && p.team === this.lastScorer.team && p.role !== 'GK') {
        p.celebrate += dt * 7;
        p.y += Math.sin(p.celebrate) * 26 * dt;
        p.x += TEAMS[p.team].dir * 12 * dt;
      }
    }
  }

  finishMatch() {
    this.phase = 'fulltime';
    const [a, b] = this.score;
    const title = a === b ? 'HONOURS EVEN ON THE MIRROR'
      : a > b ? 'HARVESTERS TAKE THE MIRROR' : 'THE KILN TAKE THE MIRROR';
    this.showBanner('FULL TIME', title, 5, a === b ? null : a > b ? 0 : 1);
    this.say(pick(this.rng, COMMENTARY.fulltime));
    this.emit('whistle', { times: 3 });
  }

  // ---------- user ----------
  updateControlledChoice(input) {
    if (this.demo) return;
    const owner = this.ball.owner;
    if (owner && owner.team === 0) { this.controlled = owner; return; }
    if (!this.controlled || this.controlled.team !== 0) this.controlled = this.nearestHomeOutfield();
  }

  handleUserActions(queue, input, dt) {
    if (this.demo) { this.charge = 0; return; }
    const me = this.controlled;
    const owner = this.ball.owner;
    const aim = input.mouse && input.mouse.seen ? input.mouse : null;
    if (input.charging && owner === me) {
      this.charge = clamp(this.charge + dt / 0.85, 0, 1);
    } else if (!input.charging && !queue.includes('shoot')) {
      this.charge = Math.max(0, this.charge - dt * 2);
    }
    for (const action of queue) {
      if (action === 'switch') {
        const sorted = this.players
          .filter((p) => p.team === 0 && p.role !== 'GK')
          .sort((a, b) => dist(a, this.ball) - dist(b, this.ball));
        const idx = sorted.indexOf(this.controlled);
        this.controlled = sorted[(idx + 1) % sorted.length];
        this.emit('ui');
      }
      if (action === 'press') {
        this.pressCallT = 2.6;
        this.say(pick(this.rng, COMMENTARY.press));
      }
      if (action === 'pass' && owner === me) this.doPass(me, aim, false);
      if (action === 'through' && owner === me) this.doPass(me, aim, true);
      if (action === 'shoot' && owner === me) {
        this.doShoot(me, 0.35 + this.charge * 0.65, aim);
        this.charge = 0;
      }
      if (action === 'tackle' && owner && owner.team !== 0) this.tryTackle(me, owner, true);
      if (action === 'tackle' && owner === me) {
        // Skill burst: knock it past the presser, at a stamina cost.
        me.stamina = clamp(me.stamina - 0.08, 0.08, 1);
        me.vx += Math.cos(me.facing) * 190;
        me.vy += Math.sin(me.facing) * 190;
        this.emit('kick', { power: 0.3 });
      }
    }
  }

  // ---------- players ----------
  steer(p, target, dt, effort = 1, sprint = false) {
    const dx = target.x - p.x, dy = target.y - p.y;
    const d = Math.hypot(dx, dy);
    const grip = this.crust.gripAt(p.x, p.y);
    let maxSpeed = (sprint ? 302 : 218) * effort;
    if (p.team === 1 || this.demo) maxSpeed *= this.diff.aiSpeed;
    maxSpeed *= 0.72 + p.stamina * 0.28;
    if (p.stun > 0) maxSpeed *= 0.25;
    const want = d < 8 ? 0 : Math.min(maxSpeed, d * 4.2);
    const wx = d ? (dx / d) * want : 0;
    const wy = d ? (dy / d) * want : 0;
    const accel = (sprint ? 5.2 : 6.4) * grip;
    p.vx += (wx - p.vx) * Math.min(1, accel * dt);
    p.vy += (wy - p.vy) * Math.min(1, accel * dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = clamp(p.x, PITCH.x - 26, PITCH.x + PITCH.w + 26);
    p.y = clamp(p.y, PITCH.y - 18, PITCH.y + PITCH.h + 18);
    p.speedNow = Math.hypot(p.vx, p.vy);
    if (p.speedNow > 26) {
      const targetFacing = Math.atan2(p.vy, p.vx);
      let diff = targetFacing - p.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.facing += diff * Math.min(1, dt * (4 + grip * 7));
      p.runPhase += dt * p.speedNow * 0.055;
    }
  }

  updatePlayers(dt) {
    const owner = this.ball.owner;
    const pressAway = pressSetFor(this, 1, this.diff.press);
    const pressHome = pressSetFor(this, 0, this.pressCallT > 0 ? 2 : 1);
    for (const p of this.players) {
      if (p === owner) { this.updateCarrier(p, dt); continue; }
      if (!this.demo && p === this.controlled && p.team === 0) {
        this.updateUserPlayer(p, dt);
        continue;
      }
      const pressSet = p.team === 0 ? pressHome : pressAway;
      const target = offBallTarget(this, p, pressSet);
      const effort = target.press ? 1.02 : target.run ? 0.96 : target.dive ? 1.5 : target.rush ? 1.05 : 0.78;
      this.steer(p, target, dt, effort, !!(target.press || target.run || target.dive));
      if (target.dive) p.dive = Math.max(p.dive, 0.32);
      // AI tackles when the press arrives.
      if (owner && owner.team !== p.team && p.role !== 'GK' && p.tackleCd <= 0
          && pressSet.has(p) && dist(p, owner) < 34) {
        const react = p.team === 1 || this.demo ? this.diff.aiReact : 0.4;
        if (this.rng() < dt / Math.max(0.08, react)) this.tryTackle(p, owner, false);
      }
    }
    // Separation: bodies do not share a tile.
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i], b = this.players[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0 && d < 24) {
          const push = (24 - d) / 2;
          a.x -= (dx / d) * push; a.y -= (dy / d) * push;
          b.x += (dx / d) * push; b.y += (dy / d) * push;
        }
      }
    }
  }

  updateUserPlayer(p, dt) {
    const input = this.currentInput || {};
    const move = input.move || { x: 0, y: 0 };
    const target = { x: p.x + move.x * 120, y: p.y + move.y * 120 };
    if (move.x || move.y) this.steer(p, target, dt, 1, !!input.sprint);
    else this.steer(p, { x: p.x, y: p.y }, dt, 0.6, false);
  }

  updateCarrier(p, dt) {
    const isUser = !this.demo && p === this.controlled && p.team === 0;
    if (isUser) { this.updateUserPlayer(p, dt); return; }
    if (p.role === 'GK') {
      p.decideCd -= dt;
      this.steer(p, { x: ownGoalX(p.team) + TEAMS[p.team].dir * 52, y: CENTER.y }, dt, 0.6);
      if (p.decideCd <= 0) {
        const mate = choosePassTarget(this, p, null, false);
        if (mate) this.doPass(p, null, false, mate, 0.85);
        p.decideCd = 1.2;
      }
      return;
    }
    p.decideCd -= dt;
    const target = dribbleTarget(this, p);
    const sprint = pressureOn(this, p) < 0.35;
    this.steer(p, target, dt, 0.90, sprint);
    if (p.decideCd <= 0) {
      p.decideCd = (p.team === 1 || this.demo ? this.diff.aiReact : 0.4) + 0.28 + this.rng() * 0.35;
      const decision = carrierDecision(this, p, this.rng);
      if (decision === 'shoot') {
        const distGoal = Math.hypot(attackGoalX(p.team) - p.x, CENTER.y - p.y);
        this.doShoot(p, clamp(0.45 + distGoal / 520, 0.45, 0.95), null);
      } else if (decision === 'pass') this.doPass(p, null, false);
      else if (decision === 'through') this.doPass(p, null, true);
    }
  }

  // ---------- ball actions ----------
  glueBallToOwner() {
    const o = this.ball.owner;
    if (!o) return;
    const ahead = o.speedNow > 250 ? 30 : 21;
    this.ball.x = o.x + Math.cos(o.facing) * ahead;
    this.ball.y = o.y + Math.sin(o.facing) * ahead;
    this.ball.z = 0; this.ball.vz = 0;
    this.ball.vx = o.vx; this.ball.vy = o.vy;
  }

  doPass(from, aim, through, chosen = null, powerScale = 1) {
    const mate = chosen || choosePassTarget(this, from, aim, through);
    if (!mate) return;
    const dir = TEAMS[from.team].dir;
    let tx = mate.x + mate.vx * 0.35;
    let ty = mate.y + mate.vy * 0.35;
    if (through) {
      tx = mate.x + dir * 128;
      ty = mate.y + (CENTER.y - mate.y) * 0.22;
      tx = clamp(tx, PITCH.x + 26, PITCH.x + PITCH.w - 26);
    }
    const d = Math.hypot(tx - this.ball.x, ty - this.ball.y);
    const brineLane = this.crust.slickAt((tx + this.ball.x) / 2, (ty + this.ball.y) / 2);
    const speed = clamp((through ? 360 : 300) + d * 0.42, 250, through ? 520 : 470) * powerScale
      * (brineLane ? 1.14 : 1);
    const ang = Math.atan2(ty - this.ball.y, tx - this.ball.x);
    this.ball.owner = null;
    this.ball.vx = Math.cos(ang) * speed;
    this.ball.vy = Math.sin(ang) * speed;
    this.ball.z = through ? 4 : 0;
    this.ball.vz = through ? 55 : 0;
    this.ball.intendedFor = mate;
    this.ball.lastTouch = from.team;
    this.ball.shotBy = null;
    from.facing = ang;
    this.stats[from.team].passes++;
    this.emit('kick', { power: through ? 0.55 : 0.35 });
    if (through) this.say(pick(this.rng, COMMENTARY.through));
    else if (brineLane) this.say(pick(this.rng, COMMENTARY.brine));
    else if (this.rng() < 0.3) this.say(pick(this.rng, COMMENTARY.pass));
  }

  doShoot(from, power, aim) {
    const goalX = attackGoalX(from.team);
    const keeper = this.players.find((p) => p.team !== from.team && p.role === 'GK');
    // Aim at the far corner from the keeper, or where the cursor points.
    let targetY = CENTER.y + (keeper.y < CENTER.y ? 1 : -1) * (GOAL.mouth / 2 - 16);
    if (aim && Math.abs(aim.x - goalX) < 420) targetY = clamp(aim.y, CENTER.y - GOAL.mouth / 2 - 26, CENTER.y + GOAL.mouth / 2 + 26);
    const err = (from.team === 1 || this.demo ? this.diff.shotErr : 20) * (0.5 + power);
    targetY += (this.rng() - 0.5) * err;
    const dx = goalX - this.ball.x, dy = targetY - this.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = 470 + power * 360;
    this.ball.owner = null;
    this.ball.vx = (dx / d) * speed;
    this.ball.vy = (dy / d) * speed;
    this.ball.z = 4;
    this.ball.vz = 120 + power * 265; // the shot rises
    this.ball.intendedFor = null;
    this.ball.shotBy = from;
    this.ball.lastTouch = from.team;
    from.facing = Math.atan2(dy, dx);
    this.stats[from.team].shots++;
    if (Math.abs(targetY - CENTER.y) < GOAL.mouth / 2) this.stats[from.team].onTarget++;
    this.damageCrust(from.x, from.y, 0.35);
    this.emit('kick', { power });
    this.say(`${from.name} lets fly${power > 0.8 ? ' — that is rising all the way' : ''}!`);
  }

  tryTackle(defender, carrier, byUser) {
    if (defender.tackleCd > 0 || defender.stun > 0) return;
    const d = dist(defender, carrier);
    const slick = this.crust.slickAt(defender.x, defender.y);
    defender.tackleCd = 0.85;
    defender.slide = slick ? 0.55 : 0.38;
    const ang = Math.atan2(carrier.y - defender.y, carrier.x - defender.x);
    defender.facing = ang;
    defender.vx += Math.cos(ang) * (slick ? 330 : 245);
    defender.vy += Math.sin(ang) * (slick ? 330 : 245);
    const flooded = this.crust.crackUnderTackle(defender);
    if (flooded) this.emit('crack');
    this.emit('tackle');
    if (d > (slick ? 58 : 46)) return; // slid past him
    // From behind is a foul waiting to happen.
    const behind = Math.cos(carrier.facing) * (defender.x - carrier.x)
      + Math.sin(carrier.facing) * (defender.y - carrier.y) < -12;
    const skill = byUser ? 0.68 : defender.team === 1 || this.demo ? 0.60 : 0.55;
    const chance = skill - (carrier.speedNow > 260 ? 0.14 : 0) + (slick ? 0.06 : 0);
    if (behind && this.rng() < 0.42) return this.awardFoul(defender, carrier);
    if (this.rng() < chance) {
      this.ball.owner = defender;
      this.ball.lastTouch = defender.team;
      this.ball.intendedFor = null;
      carrier.stun = 0.55;
      this.stats[defender.team].tackles++;
      if (!byUser && defender.team === 0) this.controlled = defender;
      this.say(pick(this.rng, COMMENTARY.tackle));
    } else if (behind && this.rng() < 0.3) {
      this.awardFoul(defender, carrier);
    } else {
      defender.stun = 0.4;
    }
  }

  awardFoul(defender, carrier) {
    this.stats[defender.team].fouls++;
    this.say(pick(this.rng, COMMENTARY.foul));
    this.emit('whistle', { times: 1 });
    this.startSetpiece('freekick', carrier.team, carrier.x, carrier.y);
  }

  // ---------- ball ----------
  updateBall(dt) {
    const ball = this.ball;
    if (ball.owner) {
      this.glueBallToOwner();
      ball.trail = [];
      return;
    }
    this.stepBallLoose(dt, false);
  }

  stepBallLoose(dt, inNet) {
    const ball = this.ball;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (ball.z <= 0 && speed > 0) {
      const friction = this.crust.ballFriction(ball.x, ball.y);
      const decay = Math.exp(-friction * dt);
      ball.vx *= decay; ball.vy *= decay;
      if (speed < 9) { ball.vx = 0; ball.vy = 0; }
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.z > 0 || ball.vz > 0) {
      ball.z += ball.vz * dt;
      ball.vz -= 620 * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        if (ball.vz < -120) {
          this.emit('bounce');
          if (this.crust.crackUnderBounce(ball)) this.emit('crack');
          ball.vz = -ball.vz * 0.42;
          ball.vx *= 0.86; ball.vy *= 0.86;
        } else ball.vz = 0;
      }
    }
    ball.spin += speed * dt * 0.05;
    ball.trail.unshift({ x: ball.x, y: ball.y, z: ball.z });
    ball.trail = ball.trail.slice(0, 14);
    if (inNet) {
      ball.vx *= Math.exp(-3.2 * dt);
      ball.vy *= Math.exp(-3.2 * dt);
      return;
    }
    this.checkPosts();
    if (this.phase !== 'play') return;
    this.checkCollect();
    if (this.phase !== 'play' || ball.owner) return;
    this.checkBounds();
  }

  checkPosts() {
    const ball = this.ball;
    for (const gx of [PITCH.x, PITCH.x + PITCH.w]) {
      for (const py of [CENTER.y - GOAL.mouth / 2, CENTER.y + GOAL.mouth / 2]) {
        const dx = ball.x - gx, dy = ball.y - py;
        const d = Math.hypot(dx, dy);
        if (d < GOAL.postR + 8 && d > 0 && ball.z < 54) {
          const nx = dx / d, ny = dy / d;
          const dot = ball.vx * nx + ball.vy * ny;
          if (dot < 0) {
            ball.vx -= 2 * dot * nx;
            ball.vy -= 2 * dot * ny;
            ball.vx *= 0.72; ball.vy *= 0.72;
            ball.x = gx + nx * (GOAL.postR + 9);
            ball.y = py + ny * (GOAL.postR + 9);
            this.emit('post');
            this.say(pick(this.rng, COMMENTARY.post));
          }
        }
      }
      // Crossbar: a rising shot that clips the bar drops or flies over.
      if (Math.abs(ball.x - gx) < 9 && Math.abs(ball.y - CENTER.y) < GOAL.mouth / 2
          && ball.z >= 50 && ball.z < 66 && ball.vz < 40) {
        ball.vx *= -0.45;
        ball.vz = Math.abs(ball.vz) * 0.3;
        this.emit('post');
        this.say(pick(this.rng, COMMENTARY.post));
      }
    }
  }

  checkCollect() {
    const ball = this.ball;
    const speed = Math.hypot(ball.vx, ball.vy);
    // Keeper first: saves, catches, punches.
    for (const p of this.players) {
      if (p.role !== 'GK') continue;
      const d = dist(p, ball);
      const reach = (p.dive > 0 ? 55 : 34) * (p.team === 1 || this.demo ? this.diff.keeper : 1);
      if (d < reach && ball.z < 58) {
        const isShot = ball.shotBy && ball.shotBy.team !== p.team && speed > 330;
        if (isShot && speed > 700 && this.rng() < 0.35) {
          // Too hot to hold: parried wide, corner or scramble.
          ball.vx = TEAMS[p.team].dir * 240;
          ball.vy = (ball.y < CENTER.y ? -1 : 1) * 300;
          ball.vz = 130; ball.z = 10;
          ball.shotBy = null;
          ball.lastTouch = p.team;
          this.stats[p.team].saves++;
          this.emit('save');
          this.say(pick(this.rng, COMMENTARY.save));
          return;
        }
        ball.owner = p;
        ball.intendedFor = null;
        ball.shotBy = null;
        ball.lastTouch = p.team;
        p.decideCd = 1.15;
        if (isShot) {
          this.stats[p.team].saves++;
          this.emit('save');
          this.say(pick(this.rng, COMMENTARY.save));
        }
        return;
      }
    }
    if (ball.z > 44) return;
    let best = null, bestD = Infinity;
    for (const p of this.players) {
      if (p.role === 'GK' || p.stun > 0.2) continue;
      const d = dist(p, ball);
      const radius = ball.intendedFor === p ? 38 : speed < 60 ? 34 : 21;
      if (d < radius && d < bestD) { best = p; bestD = d; }
    }
    if (!best) return;
    const canControl = speed < 480 || ball.intendedFor === best || this.rng() < 0.35;
    if (!canControl) {
      // Heavy touch: it squirts off the shin.
      ball.vx *= 0.45; ball.vy *= 0.45;
      ball.lastTouch = best.team;
      return;
    }
    if (ball.intendedFor && ball.intendedFor.team === best.team && ball.intendedFor !== best) {
      this.stats[best.team].passesDone++;
    } else if (ball.intendedFor === best) {
      this.stats[best.team].passesDone++;
    }
    ball.owner = best;
    ball.intendedFor = null;
    ball.shotBy = null;
    ball.lastTouch = best.team;
    best.facing = Math.atan2(ball.vy || Math.sin(best.facing), ball.vx || Math.cos(best.facing));
    if (best.team === 0 && !this.demo) this.controlled = best;
  }

  checkBounds() {
    const ball = this.ball;
    const inMouth = Math.abs(ball.y - CENTER.y) < GOAL.mouth / 2;
    if (ball.x < PITCH.x - 4 || ball.x > PITCH.x + PITCH.w + 4) {
      const leftGoal = ball.x < PITCH.x;
      if (inMouth && ball.z < 52) return this.goalScored(leftGoal ? 1 : 0);
      // Corner or goal kick, by last touch.
      const attackingTeam = leftGoal ? 1 : 0;
      if (ball.lastTouch !== attackingTeam) {
        this.stats[attackingTeam].corners++;
        this.say(pick(this.rng, COMMENTARY.corner));
        const cx = leftGoal ? PITCH.x + 14 : PITCH.x + PITCH.w - 14;
        const cy = ball.y < CENTER.y ? PITCH.y + 14 : PITCH.y + PITCH.h - 14;
        return this.startSetpiece('corner', attackingTeam, cx, cy);
      }
      const defendingTeam = 1 - attackingTeam;
      const gx = ownGoalX(defendingTeam) + TEAMS[defendingTeam].dir * 74;
      return this.startSetpiece('goalkick', defendingTeam, gx, CENTER.y + (ball.y < CENTER.y ? -60 : 60));
    }
    if (ball.y < PITCH.y - 4 || ball.y > PITCH.y + PITCH.h + 4) {
      const team = 1 - ball.lastTouch;
      const ty = ball.y < PITCH.y ? PITCH.y + 12 : PITCH.y + PITCH.h - 12;
      this.say(`Throw-in to the ${TEAMS[team].name}.`);
      return this.startSetpiece('throwin', team, clamp(ball.x, PITCH.x + 30, PITCH.x + PITCH.w - 30), ty);
    }
  }

  goalScored(team) {
    this.score[team]++;
    this.kickoffTeam = 1 - team;
    this.lastScorer = this.ball.shotBy || this.players.find((p) => p.team === team && p.role === 'LF');
    this.phase = 'goal';
    this.phaseT = 3.4;
    this.ball.owner = null;
    this.ball.vx *= 0.25; this.ball.vy *= 0.25;
    const scorerName = this.lastScorer ? this.lastScorer.name : TEAMS[team].name;
    this.showBanner(
      team === 0 ? 'GOAL — HARVESTERS' : 'GOAL — THE KILN',
      `${scorerName} scores on the salt  •  HAR ${this.score[0]}–${this.score[1]} KILN  •  ${this.displayClock()}`,
      3.3, team,
    );
    this.say(pick(this.rng, team === 0 ? COMMENTARY.goalHome : COMMENTARY.goalAway));
    this.emit('goal', { home: team === 0 });
    this.spawnSaltConfetti(team);
  }

  spawnSaltConfetti(team) {
    const gx = attackGoalX(team);
    for (let i = 0; i < 130; i++) {
      this.particles.push({
        x: gx + (this.rng() - 0.5) * 60,
        y: CENTER.y + (this.rng() - 0.5) * 190,
        vx: (this.rng() - 0.5) * 260 - TEAMS[team].dir * 60,
        vy: (this.rng() - 0.5) * 260,
        z: 20 + this.rng() * 90, vz: 60 + this.rng() * 190,
        life: 1.6 + this.rng() * 1.4,
        color: pick(this.rng, ['#ffffff', '#37e0d4', '#ffd23f', team === 0 ? '#26348f' : '#e63b1e', '#ff7ab6']),
        size: 2 + this.rng() * 4,
      });
    }
  }

  updateParticles(dt) {
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      pt.z += pt.vz * dt; pt.vz -= 300 * dt;
      if (pt.z < 0) { pt.z = 0; pt.vz *= -0.35; }
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
  }

  // ---------- set pieces ----------
  startSetpiece(kind, team, x, y) {
    this.phase = 'setpiece';
    this.phaseT = kind === 'throwin' ? 1.0 : 1.55;
    this.ball.x = x; this.ball.y = y;
    this.ball.vx = 0; this.ball.vy = 0; this.ball.z = 0; this.ball.vz = 0;
    this.ball.intendedFor = null; this.ball.shotBy = null;
    let taker;
    if (kind === 'goalkick') taker = this.players.find((p) => p.team === team && p.role === 'GK');
    else {
      taker = this.players
        .filter((p) => p.team === team && p.role !== 'GK')
        .sort((a, b) => dist(a, { x, y }) - dist(b, { x, y }))[0];
    }
    taker.x = x - TEAMS[team].dir * 18;
    taker.y = y;
    taker.vx = 0; taker.vy = 0;
    taker.facing = Math.atan2(CENTER.y - y, attackGoalX(team) - x);
    this.ball.owner = taker;
    this.ball.lastTouch = team;
    const wall = [];
    if (kind === 'freekick') {
      const dir = TEAMS[team].dir;
      const defenders = this.players
        .filter((p) => p.team !== team && p.role !== 'GK')
        .sort((a, b) => dist(a, { x, y }) - dist(b, { x, y }))
        .slice(0, 3);
      defenders.forEach((p, i) => {
        p.x = x + dir * 92;
        p.y = y + (i - 1) * 30;
        p.vx = 0; p.vy = 0;
        wall.push(p);
      });
      this.showBanner('FREE KICK', `${TEAMS[team].name} ball — the wall is set`, 1.6, team);
    } else if (kind === 'corner') {
      this.showBanner('CORNER', `${TEAMS[team].name} to swing it in from the salt cone`, 1.5, team);
      // Load the box so the cross has a picture to aim at.
      for (const p of this.players) {
        if (p.role === 'GK' || p === taker) continue;
        const gx = attackGoalX(team);
        if (p.team === team && (p.role === 'LF' || p.role === 'RF' || p.role === 'LM' || p.role === 'RM')) {
          p.x = gx - TEAMS[team].dir * (90 + this.rng() * 110);
          p.y = CENTER.y + (this.rng() - 0.5) * 220;
        }
        if (p.team !== team && (p.role === 'LB' || p.role === 'RB')) {
          p.x = gx - TEAMS[team].dir * (60 + this.rng() * 70);
          p.y = CENTER.y + (this.rng() - 0.5) * 180;
        }
      }
    } else if (kind === 'goalkick') {
      this.showBanner('GOAL KICK', 'Keeper to launch it back over the brine', 1.2, team);
    } else {
      this.showBanner('THROW-IN', `${TEAMS[team].name} ball`, 0.95, team);
    }
    this.setpiece = { kind, team, x, y, taker, wall };
    if (team === 0 && !this.demo) this.controlled = taker;
    this.emit('whistle', { times: 1 });
  }

  takeSetpiece() {
    const sp = this.setpiece;
    if (!sp) { this.phase = 'play'; return; }
    this.phase = 'play';
    this.setpiece = null;
    const taker = sp.taker;
    if (sp.kind === 'corner') {
      const gx = attackGoalX(sp.team);
      const tx = gx - TEAMS[sp.team].dir * 96;
      const ty = CENTER.y + (this.rng() - 0.5) * 90;
      const d = Math.hypot(tx - this.ball.x, ty - this.ball.y);
      const ang = Math.atan2(ty - this.ball.y, tx - this.ball.x);
      this.ball.owner = null;
      this.ball.vx = Math.cos(ang) * clamp(d * 1.15, 380, 560);
      this.ball.vy = Math.sin(ang) * clamp(d * 1.15, 380, 560);
      this.ball.z = 8; this.ball.vz = 300; // swung in, rising then dropping
      const target = this.players
        .filter((p) => p.team === sp.team && p !== taker && p.role !== 'GK')
        .sort((a, b) => dist(a, { x: tx, y: ty }) - dist(b, { x: tx, y: ty }))[0];
      this.ball.intendedFor = target;
      this.ball.lastTouch = sp.team;
      this.emit('kick', { power: 0.7 });
      this.say('Swung in over the brine — heads up in the box!');
      return;
    }
    if (sp.kind === 'freekick') {
      const distGoal = Math.hypot(attackGoalX(sp.team) - sp.x, CENTER.y - sp.y);
      if (distGoal < 430) { this.doShoot(taker, 0.82, null); return; }
      this.doPass(taker, null, true);
      return;
    }
    if (sp.kind === 'goalkick') {
      const mate = this.players
        .filter((p) => p.team === sp.team && (p.role === 'LM' || p.role === 'RM'))
        .sort((a, b) => dist(a, taker) - dist(b, taker))[0];
      this.doPass(taker, null, false, mate, 0.92);
      this.ball.vz = 170; this.ball.z = 8;
      return;
    }
    this.doPass(taker, null, false);
  }

  possessionPct() {
    const total = this.stats[0].possession + this.stats[1].possession || 1;
    return [Math.round((this.stats[0].possession / total) * 100),
      Math.round((this.stats[1].possession / total) * 100)];
  }
}

export { len };
