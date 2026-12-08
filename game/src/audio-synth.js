// All sound is synthesised: wind off the salt flat, a crowd bed that swells
// when the ball crosses the line, boot thumps, the post's ping, the whistle.
// Buses: master -> crowd / effects, so a goal can duck the wind under the roar.
export class SynthAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.crowdGain = null;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(ctx.destination);

    // Crowd bed: filtered noise, slowly breathing.
    const noise = this.noiseBuffer(2);
    const crowdSrc = ctx.createBufferSource();
    crowdSrc.buffer = noise; crowdSrc.loop = true;
    const crowdFilter = ctx.createBiquadFilter();
    crowdFilter.type = 'bandpass'; crowdFilter.frequency.value = 620; crowdFilter.Q.value = 0.6;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = 0.035;
    crowdSrc.connect(crowdFilter).connect(this.crowdGain).connect(this.master);
    crowdSrc.start();

    // Wind: lower, thinner, panned by nothing — the flat is empty.
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noise; windSrc.loop = true; windSrc.playbackRate.value = 0.4;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass'; windFilter.frequency.value = 340;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.018;
    windSrc.connect(windFilter).connect(windGain).connect(this.master);
    windSrc.start();
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 120;
    lfo.connect(lfoGain).connect(windFilter.frequency);
    lfo.start();
  }

  noiseBuffer(seconds) {
    const ctx = this.ctx;
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28; // pinkish, less hiss
      data[i] = last * 1.6;
    }
    return buf;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.9;
    return this.muted;
  }

  tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  burst(dur, filterFreq, gain, type = 'lowpass') {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(Math.max(0.1, dur));
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start();
  }

  kick(power = 0.5) {
    this.burst(0.09, 420 + power * 500, 0.10 + power * 0.16);
    this.tone(95 + power * 40, 0.10, 'sine', 0.10 + power * 0.10, 48);
  }

  bounce() { this.burst(0.05, 700, 0.035); }
  post() { this.tone(1180, 0.5, 'triangle', 0.10, 1120); this.tone(1770, 0.3, 'sine', 0.05); }
  tackle() { this.burst(0.16, 900, 0.10, 'bandpass'); }
  crack() { this.burst(0.07, 2600, 0.06, 'highpass'); }
  save() { this.burst(0.12, 800, 0.12); this.crowdSwell(0.10, 0.9); }
  uiClick() { this.tone(660, 0.07, 'triangle', 0.06, 880); }

  whistle(times = 1) {
    for (let i = 0; i < times; i++) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const t = ctx.currentTime + i * 0.28;
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = 2350;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.045, t + 0.02);
      g.gain.setValueAtTime(0.045, t + 0.16);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 2350; f.Q.value = 6;
      osc.connect(f).connect(g).connect(this.master);
      osc.start(t); osc.stop(t + 0.24);
    }
  }

  crowdSwell(level = 0.22, seconds = 2.4) {
    if (!this.ctx || !this.crowdGain) return;
    const t = this.ctx.currentTime;
    const g = this.crowdGain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(level, t + 0.18);
    g.exponentialRampToValueAtTime(0.035, t + seconds);
  }

  goal(homeScored) {
    this.crowdSwell(homeScored ? 0.30 : 0.18, 3.6);
    this.whistle(1);
    // A little salt-flat brass: three notes, no borrowed tune.
    const base = homeScored ? 392 : 330;
    this.tone(base, 0.22, 'triangle', 0.10, null, 0.05);
    this.tone(base * 1.25, 0.22, 'triangle', 0.10, null, 0.24);
    this.tone(base * 1.5, 0.42, 'triangle', 0.12, null, 0.43);
  }
}
