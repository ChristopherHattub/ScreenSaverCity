// Procedural ambient soundtrack: a slow lo-fi synth pad over soft waves. No audio files to download.
export class Ambience {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = localStorage.getItem('city.muted') === '1';

  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    this.ctx = ctx;
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.5;
    master.connect(ctx.destination);
    this.master = master;

    // Soft reverb-ish delay
    const delay = ctx.createDelay(1.5);
    delay.delayTime.value = 0.45;
    const fb = ctx.createGain();
    fb.gain.value = 0.35;
    delay.connect(fb).connect(delay);
    const wet = ctx.createGain();
    wet.gain.value = 0.4;
    delay.connect(wet).connect(master);

    // Pad: slow chord progression (Fmaj7 - Em7 - Dm7 - Cmaj7), detuned saws through a low-pass filter
    const chords = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]];
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    lp.Q.value = 0.7;
    const padGain = ctx.createGain();
    padGain.gain.value = 0.06;
    lp.connect(padGain);
    padGain.connect(master);
    padGain.connect(delay);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoAmt = ctx.createGain();
    lfoAmt.gain.value = 350;
    lfo.connect(lfoAmt).connect(lp.frequency);
    lfo.start();

    const voices: OscillatorNode[] = [];
    for (let i = 0; i < 8; i++) {
      const o = ctx.createOscillator();
      o.type = i % 2 ? 'sawtooth' : 'triangle';
      o.detune.value = (i % 2 ? 7 : -7);
      o.connect(lp);
      o.start();
      voices.push(o);
    }
    const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
    const bar = 6; // seconds per chord
    const schedule = (startAt: number, idx: number) => {
      const chord = chords[idx % chords.length];
      voices.forEach((o, i) => o.frequency.setTargetAtTime(midi(chord[i % 4] + (i >= 4 ? 12 : 0)), startAt, 0.8));
    };
    let idx = 0;
    const tick = () => {
      if (!this.ctx) return;
      schedule(ctx.currentTime, idx++);
      setTimeout(tick, bar * 1000);
    };
    tick();

    // Waves: filtered noise with a slow swell
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'lowpass';
    bp.frequency.value = 500;
    const waveGain = ctx.createGain();
    waveGain.gain.value = 0.03;
    const swell = ctx.createOscillator();
    swell.frequency.value = 0.12;
    const swellAmt = ctx.createGain();
    swellAmt.gain.value = 0.025;
    swell.connect(swellAmt).connect(waveGain.gain);
    swell.start();
    noise.connect(bp).connect(waveGain).connect(master);
    noise.start();
  }

  toggle() {
    this.muted = !this.muted;
    localStorage.setItem('city.muted', this.muted ? '1' : '0');
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.5, this.ctx.currentTime, 0.1);
  }
}
