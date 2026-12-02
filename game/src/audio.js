// audio.js — all sound is synthesised with WebAudio: engine hum,
// tyre screech, nitro whoosh and the finish fanfare. No audio files.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.noiseBuf = null;
  }

  ensure() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.noiseBuf = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      // Engine: two detuned sawtooths through a low-pass filter.
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 62;
      const osc2 = this.ctx.createOscillator();
      osc2.type = 'square';
      osc2.frequency.value = 31;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter);
      osc2.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();
      osc2.start();
      this.engineOsc2 = osc2;
    } catch {
      this.ctx = null;
    }
  }

  resume() {
    this.ensure();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setEngine(speedFrac, drifting, nitro) {
    if (!this.ctx || this.muted || !this.engineGain) return;
    const t = this.ctx.currentTime;
    const freq = 62 + speedFrac * 190 + (nitro > 0 ? 60 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    if (this.engineOsc2) this.engineOsc2.frequency.setTargetAtTime(freq / 2, t, 0.05);
    const vol = 0.02 + speedFrac * 0.05 + (drifting ? 0.015 : 0);
    this.engineGain.gain.setTargetAtTime(vol, t, 0.08);
  }

  screech(on) {
    if (!this.ctx || this.muted) return;
    if (on && !this.screechNode) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 950;
      bp.Q.value = 2;
      const g = this.ctx.createGain();
      g.gain.value = 0.045;
      src.connect(bp);
      bp.connect(g);
      g.connect(this.ctx.destination);
      src.start();
      this.screechNode = src;
      this.screechGain = g;
    } else if (!on && this.screechNode) {
      try { this.screechNode.stop(); } catch { /* already stopped */ }
      this.screechNode = null;
      this.screechGain = null;
    }
  }

  nitro() {
    if (!this.ctx || this.muted) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 600;
    const g = this.ctx.createGain();
    const t = this.ctx.currentTime;
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    bp.frequency.setValueAtTime(600, t);
    bp.frequency.exponentialRampToValueAtTime(2400, t + 0.6);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.75);
  }

  beep(freq, when, dur) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  countdown() {
    this.beep(440, 0, 0.16);
    this.beep(440, 0.3, 0.16);
    this.beep(440, 0.6, 0.16);
    this.beep(880, 0.9, 0.4);
  }

  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => this.beep(f, i * 0.14, 0.32));
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.engineGain) this.engineGain.gain.value = 0;
    this.screech(false);
    return this.muted;
  }
}
