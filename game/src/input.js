// Keyboard + mouse. Movement is held state; pass / through / tackle / switch
// are queued taps the sim drains each tick, so a press between frames is
// never lost. Holding shoot charges; releasing fires. Mouse aims passes and
// shots, a click passes toward the cursor, holding the button charges a shot.
export class Input {
  constructor(canvas, view) {
    this.canvas = canvas;
    this.view = view;
    this.keys = new Set();
    this.queue = [];
    this.mouse = { x: view.w * 0.72, y: view.h / 2, down: false, seen: false };
    this.shootHeld = false;
    this.onAnyKey = null;

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(k);
      if (this.onAnyKey) this.onAnyKey(k);
      if (k === 'j' || k === 'z') this.queue.push('pass');
      if (k === 'k' || k === 'x') this.queue.push('through');
      if (k === ' ' || k === 'c') this.queue.push('tackle');
      if (k === 'q' || k === 'tab') { e.preventDefault(); this.queue.push('switch'); }
      if (k === 'e') this.queue.push('press');
      if (k === 'l' || k === 'v') this.shootHeld = true;
      if (k === 'p' || k === 'escape') this.queue.push('pause');
      if (k === 'm') this.queue.push('mute');
      if (k === 'r') this.queue.push('restart');
      if (k === 'enter') this.queue.push('confirm');
      if (k === '1') this.queue.push('diff:rookie');
      if (k === '2') this.queue.push('diff:pro');
      if (k === '3') this.queue.push('diff:final');
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      this.keys.delete(k);
      if ((k === 'l' || k === 'v') && this.shootHeld) {
        this.shootHeld = false;
        this.queue.push('shoot');
      }
    });

    const toView = (e) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / r.width) * view.w,
        y: ((e.clientY - r.top) / r.height) * view.h,
      };
    };
    canvas.addEventListener('mousemove', (e) => {
      const p = toView(e);
      this.mouse.x = p.x; this.mouse.y = p.y; this.mouse.seen = true;
    });
    canvas.addEventListener('mousedown', (e) => {
      const p = toView(e);
      this.mouse.x = p.x; this.mouse.y = p.y; this.mouse.seen = true;
      this.mouse.down = true;
      this.mouse.downAt = performance.now();
      if (this.onAnyKey) this.onAnyKey('mouse');
    });
    window.addEventListener('mouseup', () => {
      if (!this.mouse.down) return;
      this.mouse.down = false;
      const held = performance.now() - (this.mouse.downAt || 0);
      // A tap passes to the cursor; a hold was charging a shot.
      this.queue.push(held > 220 ? 'shoot' : 'pass');
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  moveVector() {
    let x = 0, y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    const m = Math.hypot(x, y);
    return m ? { x: x / m, y: y / m } : { x: 0, y: 0 };
  }

  get sprint() { return this.keys.has('shift'); }
  get charging() { return this.shootHeld || (this.mouse.down && performance.now() - (this.mouse.downAt || 0) > 220); }

  drain() {
    const q = this.queue;
    this.queue = [];
    return q;
  }
}
