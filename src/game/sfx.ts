export type SfxName =
  | 'punch'
  | 'kick'
  | 'block'
  | 'whoosh'
  | 'fire'
  | 'ko'
  | 'round'
  | 'fight'
  | 'jump'
  | 'land'
  | 'win';

export class Sfx {
  ctx: AudioContext | null = null;
  muted = false;
  private noiseBuf: AudioBuffer | null = null;

  init() {
    if (!this.ctx) {
      try {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private tone(f0: number, f1: number, dur: number, type: OscillatorType, vol: number, delay = 0) {
    const c = this.ctx;
    if (!c || this.muted) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, freq: number, delay = 0) {
    const c = this.ctx;
    if (!c || this.muted) return;
    if (!this.noiseBuf) {
      const len = c.sampleRate;
      const b = c.createBuffer(1, len, c.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = b;
    }
    const t = c.currentTime + delay;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(c.destination);
    s.start(t);
    s.stop(t + dur + 0.02);
  }

  play(n: SfxName) {
    switch (n) {
      case 'punch':
        this.noise(0.1, 0.5, 900);
        this.tone(180, 60, 0.12, 'square', 0.25);
        break;
      case 'kick':
        this.noise(0.16, 0.6, 500);
        this.tone(140, 40, 0.2, 'sawtooth', 0.3);
        break;
      case 'block':
        this.tone(420, 300, 0.07, 'square', 0.15);
        this.noise(0.05, 0.25, 2500);
        break;
      case 'whoosh':
        this.noise(0.14, 0.15, 1800);
        break;
      case 'fire':
        this.tone(300, 900, 0.3, 'sawtooth', 0.15);
        this.noise(0.3, 0.15, 1200);
        break;
      case 'ko':
        this.tone(220, 40, 0.8, 'sawtooth', 0.35);
        this.noise(0.5, 0.5, 300);
        break;
      case 'round':
        this.tone(330, 330, 0.18, 'square', 0.18);
        this.tone(440, 440, 0.25, 'square', 0.18, 0.2);
        break;
      case 'fight':
        this.tone(440, 440, 0.12, 'square', 0.2);
        this.tone(660, 880, 0.35, 'square', 0.2, 0.12);
        break;
      case 'jump':
        this.tone(200, 420, 0.12, 'sine', 0.12);
        break;
      case 'land':
        this.noise(0.08, 0.2, 250);
        break;
      case 'win':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.2, 'square', 0.15, i * 0.12));
        break;
    }
  }
}
