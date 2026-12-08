// The signature mechanic: a salt crust that cracks into brine slicks.
// Fresh crust grips — boots bite, the ball checks up. Sprinting, slide tackles
// and a bouncing shot crack tiles; a cracked tile floods turquoise and turns
// slick: the ball skids through it, tackles slide long, turning gets loose.
// Brine also seeps in from the lagoons on a flank, announced before it spreads,
// so a winger can plan a run down a flooded lane the defence has not read yet.
import { PITCH, clamp } from './config.js';

export const CRUST_COLS = 28;
export const CRUST_ROWS = 14;

export class CrustBrine {
  constructor(rng) {
    this.rng = rng;
    this.reset();
  }

  reset() {
    this.tiles = [];
    for (let r = 0; r < CRUST_ROWS; r++) {
      for (let c = 0; c < CRUST_COLS; c++) {
        // A few tiles start hairline-cracked so the flat never looks printed.
        const hairline = this.rng() < 0.05;
        this.tiles.push({
          c, r, integrity: hairline ? 0.45 : 1, slick: false,
          crackSeed: this.rng() * 1000, wet: 0,
        });
      }
    }
    this.seepTimer = 42 + this.rng() * 18;
    this.seep = null; // {side:'north'|'south', t, announced}
  }

  tileAt(x, y) {
    const c = Math.floor(((x - PITCH.x) / PITCH.w) * CRUST_COLS);
    const r = Math.floor(((y - PITCH.y) / PITCH.h) * CRUST_ROWS);
    if (c < 0 || r < 0 || c >= CRUST_COLS || r >= CRUST_ROWS) return null;
    return this.tiles[r * CRUST_COLS + c];
  }

  slickAt(x, y) {
    const t = this.tileAt(x, y);
    return !!(t && t.slick);
  }

  // Returns true when this damage floods a fresh tile (a visible event).
  damage(x, y, amount) {
    const t = this.tileAt(x, y);
    if (!t || t.slick) return false;
    t.integrity -= amount;
    if (t.integrity <= 0) {
      t.slick = true;
      t.wet = 0.01;
      return true;
    }
    return false;
  }

  crackUnderSprint(player, dt) {
    if (player.speedNow > 235) this.damage(player.x, player.y, dt * 0.55);
  }

  crackUnderTackle(player) {
    const flooded = this.damage(player.x, player.y, 0.62);
    this.damage(player.x + player.vx * 0.12, player.y + player.vy * 0.12, 0.7);
    return flooded;
  }

  crackUnderBounce(ball) {
    if (ball.vz < -140) this.damage(ball.x, ball.y, 0.55);
  }

  slickFraction() {
    let n = 0;
    for (const t of this.tiles) if (t.slick) n++;
    return n / this.tiles.length;
  }

  // Ball friction per second: brine lets it skid, fresh crust kills pace.
  ballFriction(x, y) {
    return this.slickAt(x, y) ? 0.30 : 0.95;
  }

  // Boot grip: 1 on crust, loose on brine (accel and turning both suffer).
  gripAt(x, y) {
    return this.slickAt(x, y) ? 0.42 : 1;
  }

  update(dt, announce) {
    for (const t of this.tiles) if (t.slick && t.wet < 1) t.wet = Math.min(1, t.wet + dt * 0.8);
    if (this.seep) {
      this.seep.t += dt;
      // The flood walks inward from the lagoon edge, a column every beat.
      const step = Math.floor(this.seep.t / 0.55);
      if (step !== this.seep.step) {
        this.seep.step = step;
        const rows = this.seep.side === 'north' ? [0, 1] : [CRUST_ROWS - 2, CRUST_ROWS - 1];
        for (const r of rows) {
          for (let c = 4; c < CRUST_COLS - 4; c++) {
            if ((c + r) % 3 !== step % 3) continue;
            const t = this.tiles[r * CRUST_COLS + c];
            if (!t.slick && this.rng() < 0.75) { t.slick = true; t.wet = 0.01; }
          }
        }
      }
      if (this.seep.t > 5) { this.seep = null; this.seepTimer = 48 + this.rng() * 20; }
      return;
    }
    this.seepTimer -= dt;
    if (this.seepTimer <= 0) {
      const side = this.rng() < 0.5 ? 'north' : 'south';
      this.seep = { side, t: 0, step: -1 };
      announce(side === 'north'
        ? 'Brine is seeping in from the north lagoon — that flank is about to skid.'
        : 'Brine is seeping in from the south lagoon — watch the far touchline.');
    }
  }

  // Screenshot staging: flood a readable trail without playing a minute first.
  stageTrail(points) {
    for (const [x, y] of points) {
      const t = this.tileAt(x, y);
      if (t) { t.slick = true; t.wet = 1; t.integrity = 0; }
    }
  }

  tileRect(t) {
    const w = PITCH.w / CRUST_COLS;
    const h = PITCH.h / CRUST_ROWS;
    return { x: PITCH.x + t.c * w, y: PITCH.y + t.r * h, w, h };
  }
}

export const crustPercent = (crust) => Math.round((1 - crust.slickFraction()) * 100);
export const clampTile = (v) => clamp(v, 0, 1);
