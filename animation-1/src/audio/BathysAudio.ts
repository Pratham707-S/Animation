/**
 * Pure Web Audio API procedural soundscape & interactive transition mixer for BATHYS.
 * Generates seamless underwater ambience, restrained instrumental score, tactile switch,
 * expanding illumination swell, directional camera-move sweeps, speed-coupled thruster hum,
 * and exterior/cockpit crossfade filtering.
 */
export class BathysAudio {
  private ctx: AudioContext | null = null;
  private masterGain!: GainNode;

  // Exterior vs Cockpit buses
  private exteriorBus!: GainNode;
  private exteriorFilter!: BiquadFilterNode;
  private cabinBus!: GainNode;

  // Thruster layers
  private thrusterOscLow!: OscillatorNode;
  private thrusterOscHarm!: OscillatorNode;
  private thrusterGain!: GainNode;
  private thrusterNoiseFilter!: BiquadFilterNode;
  private thrusterNoiseGain!: GainNode;

  // Music & ambience state
  private musicTimer: number | null = null;
  private started = false;
  private muted = false;
  private inCockpit = false;
  private noteIndex = 0;

  // Shared seamless noise buffer (4 seconds)
  private noiseBuffer: AudioBuffer | null = null;

  public start(): void {
    if (this.started) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    const ctx = this.ctx;
    const now = ctx.currentTime;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.82, now);
    this.masterGain.connect(ctx.destination);

    // Exterior bus -> Biquad Lowpass (20kHz open water -> 340Hz muffled inside cockpit)
    this.exteriorFilter = ctx.createBiquadFilter();
    this.exteriorFilter.type = 'lowpass';
    this.exteriorFilter.frequency.setValueAtTime(18000, now);
    this.exteriorFilter.Q.setValueAtTime(0.7, now);

    this.exteriorBus = ctx.createGain();
    this.exteriorBus.gain.setValueAtTime(1.0, now);
    this.exteriorBus.connect(this.exteriorFilter);
    this.exteriorFilter.connect(this.masterGain);

    // Pressurized Cabin bus (silent outside -> quiet warm cabin hum inside cockpit)
    this.cabinBus = ctx.createGain();
    this.cabinBus.gain.setValueAtTime(0.0, now);
    this.cabinBus.connect(this.masterGain);

    this.noiseBuffer = this.createPinkNoiseBuffer(ctx, 4.0);
    this.setupAmbience(ctx);
    this.setupThrusters(ctx);
    this.setupCabinHum(ctx);
    this.startInstrumentalScore(ctx);

    this.started = true;
  }

  private createPinkNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
        b6 = white * 0.115926;
      }
      // Seamless crossfade wrap across first/last 2048 samples
      const fade = 2048;
      for (let i = 0; i < fade; i++) {
        const t = i / fade;
        const tailIdx = len - fade + i;
        data[i] = data[i] * t + data[tailIdx] * (1 - t);
      }
    }
    return buffer;
  }

  private setupAmbience(ctx: AudioContext): void {
    if (!this.noiseBuffer) return;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;
    lp.Q.value = 0.9;

    const gain = ctx.createGain();
    gain.gain.value = 0.24;

    src.connect(lp);
    lp.connect(gain);
    gain.connect(this.exteriorBus);
    src.start();

    // Deep abyssal sub-current oscillator
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.value = 38;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.04;
    sub.connect(subGain);
    subGain.connect(this.exteriorBus);
    sub.start();
  }

  private setupThrusters(ctx: AudioContext): void {
    const now = ctx.currentTime;

    this.thrusterOscLow = ctx.createOscillator();
    this.thrusterOscLow.type = 'triangle';
    this.thrusterOscLow.frequency.setValueAtTime(46, now);

    this.thrusterOscHarm = ctx.createOscillator();
    this.thrusterOscHarm.type = 'sine';
    this.thrusterOscHarm.frequency.setValueAtTime(92, now);

    const thrusterLP = ctx.createBiquadFilter();
    thrusterLP.type = 'lowpass';
    thrusterLP.frequency.value = 260;

    this.thrusterGain = ctx.createGain();
    this.thrusterGain.gain.setValueAtTime(0.014, now);

    this.thrusterOscLow.connect(thrusterLP);
    this.thrusterOscHarm.connect(thrusterLP);
    thrusterLP.connect(this.thrusterGain);
    this.thrusterGain.connect(this.exteriorBus);
    this.thrusterOscLow.start();
    this.thrusterOscHarm.start();

    if (this.noiseBuffer) {
      const turbSrc = ctx.createBufferSource();
      turbSrc.buffer = this.noiseBuffer;
      turbSrc.loop = true;

      this.thrusterNoiseFilter = ctx.createBiquadFilter();
      this.thrusterNoiseFilter.type = 'bandpass';
      this.thrusterNoiseFilter.frequency.setValueAtTime(180, now);
      this.thrusterNoiseFilter.Q.value = 1.4;

      this.thrusterNoiseGain = ctx.createGain();
      this.thrusterNoiseGain.gain.setValueAtTime(0.0, now);

      turbSrc.connect(this.thrusterNoiseFilter);
      this.thrusterNoiseFilter.connect(this.thrusterNoiseGain);
      this.thrusterNoiseGain.connect(this.exteriorBus);
      turbSrc.start();
    }
  }

  private setupCabinHum(ctx: AudioContext): void {
    // Quiet pressurized hull hum + subtle air circulator inside cockpit
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = 62;

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 124;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 220;

    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.055;

    osc1.connect(lp);
    osc2.connect(lp);
    lp.connect(droneGain);
    droneGain.connect(this.cabinBus);
    osc1.start();
    osc2.start();

    if (this.noiseBuffer) {
      const airSrc = ctx.createBufferSource();
      airSrc.buffer = this.noiseBuffer;
      airSrc.loop = true;

      const airBP = ctx.createBiquadFilter();
      airBP.type = 'bandpass';
      airBP.frequency.value = 520;
      airBP.Q.value = 1.1;

      const airGain = ctx.createGain();
      airGain.gain.value = 0.032;

      airSrc.connect(airBP);
      airBP.connect(airGain);
      airGain.connect(this.cabinBus);
      airSrc.start();
    }
  }

  private startInstrumentalScore(ctx: AudioContext): void {
    // Warm restrained nocturnal D-minor9 / Dorian pad & sparse felt bell motif
    const padFreqs = [73.42, 110.0, 174.61, 220.0, 261.63]; // D2, A2, F3, A3, C4
    const padBus = ctx.createGain();
    padBus.gain.value = 0.038;
    const padLP = ctx.createBiquadFilter();
    padLP.type = 'lowpass';
    padLP.frequency.value = 460;
    padBus.connect(padLP);
    padLP.connect(this.exteriorBus);

    for (const freq of padFreqs) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = 0.2;
      osc.connect(g);
      g.connect(padBus);
      osc.start();
    }

    // Sparse gentle felt-piano / celesta motif every 3.4 seconds
    const melody = [293.66, 349.23, 440.0, 392.0, 329.63, 261.63, 349.23, 523.25];
    const scheduleNote = () => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const f = melody[this.noteIndex % melody.length];
      this.noteIndex += 1;

      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1100, now);
      filter.frequency.exponentialRampToValueAtTime(280, now + 2.8);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.038, now + 0.05);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 3.1);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.exteriorBus);
      osc.start(now);
      osc.stop(now + 3.2);
    };

    this.musicTimer = window.setInterval(scheduleNote, 3400);
    window.setTimeout(scheduleNote, 1400);
  }

  public playHeadlampSwitch(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // 1. Crisp mechanical relay click
    const clickOsc = ctx.createOscillator();
    clickOsc.type = 'square';
    clickOsc.frequency.setValueAtTime(1400, now);
    clickOsc.frequency.exponentialRampToValueAtTime(160, now + 0.035);

    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.18, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    clickOsc.connect(clickGain);
    clickGain.connect(this.masterGain);
    clickOsc.start(now);
    clickOsc.stop(now + 0.05);

    // 2. Heavy relay clunk transient
    const thud = ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(185, now);
    thud.frequency.exponentialRampToValueAtTime(52, now + 0.08);
    const thudGain = ctx.createGain();
    thudGain.gain.setValueAtTime(0.24, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    thud.connect(thudGain);
    thudGain.connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.1);
  }

  public playIlluminationSwell(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Deep underwater harmonic swell expanding with blue glow
    const swellOsc = ctx.createOscillator();
    swellOsc.type = 'sine';
    swellOsc.frequency.setValueAtTime(42, now + 0.08);
    swellOsc.frequency.exponentialRampToValueAtTime(68, now + 0.85);
    swellOsc.frequency.exponentialRampToValueAtTime(38, now + 2.8);

    const swellGain = ctx.createGain();
    swellGain.gain.setValueAtTime(0.0001, now + 0.06);
    swellGain.gain.linearRampToValueAtTime(0.22, now + 0.72);
    swellGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.0);

    swellOsc.connect(swellGain);
    swellGain.connect(this.masterGain);
    swellOsc.start(now + 0.06);
    swellOsc.stop(now + 3.1);

    if (this.noiseBuffer) {
      const wash = ctx.createBufferSource();
      wash.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(120, now + 0.06);
      filter.frequency.exponentialRampToValueAtTime(520, now + 0.9);
      filter.frequency.exponentialRampToValueAtTime(160, now + 2.8);
      filter.Q.value = 1.2;

      const washGain = ctx.createGain();
      washGain.gain.setValueAtTime(0.0001, now + 0.06);
      washGain.gain.linearRampToValueAtTime(0.16, now + 0.75);
      washGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.9);

      wash.connect(filter);
      filter.connect(washGain);
      washGain.connect(this.masterGain);
      wash.start(now + 0.06);
      wash.stop(now + 3.0);
    }
  }

  public playUiBlip(pitch = 640): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.18, now + 0.09);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /**
   * Soft directional underwater current sweep that follows camera motion across stereo field.
   */
  public triggerCameraMoveSweep(panStart: number, panEnd: number, durationSec: number): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(220, now);
    bp.frequency.linearRampToValueAtTime(380, now + durationSec * 0.5);
    bp.frequency.linearRampToValueAtTime(190, now + durationSec);
    bp.Q.value = 1.6;

    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, panStart)), now);
    panner.pan.linearRampToValueAtTime(Math.max(-1, Math.min(1, panEnd)), now + durationSec);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + durationSec * 0.25);
    gain.gain.linearRampToValueAtTime(0.09, now + durationSec * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(bp);
    bp.connect(panner);
    panner.connect(gain);
    gain.connect(this.exteriorBus);
    src.start(now);
    src.stop(now + durationSec + 0.05);
  }

  /**
   * Smoothly modulates thruster pitch & cavitation noise with normalized speed (0..1).
   */
  public updateThrusterSpeed(normSpeed: number): void {
    if (!this.ctx || !this.started) return;
    const s = Math.max(0, Math.min(1, normSpeed));
    const now = this.ctx.currentTime;

    this.thrusterOscLow.frequency.setTargetAtTime(46 + s * 42, now, 0.08);
    this.thrusterOscHarm.frequency.setTargetAtTime(92 + s * 84, now, 0.08);
    this.thrusterGain.gain.setTargetAtTime(0.014 + s * 0.068, now, 0.08);

    if (this.thrusterNoiseFilter && this.thrusterNoiseGain) {
      this.thrusterNoiseFilter.frequency.setTargetAtTime(160 + s * 360, now, 0.08);
      this.thrusterNoiseGain.gain.setTargetAtTime(s * 0.048, now, 0.08);
    }
  }

  /**
   * Crossfades between open exterior ocean mix and muffled interior cockpit acoustics.
   */
  public setCockpitMode(active: boolean): void {
    this.inCockpit = active;
    if (!this.ctx || !this.started) return;
    const now = this.ctx.currentTime;

    if (active) {
      this.exteriorFilter.frequency.setTargetAtTime(340, now, 0.18);
      this.exteriorBus.gain.setTargetAtTime(0.55, now, 0.18);
      this.cabinBus.gain.setTargetAtTime(1.0, now, 0.18);
    } else {
      this.exteriorFilter.frequency.setTargetAtTime(18000, now, 0.22);
      this.exteriorBus.gain.setTargetAtTime(1.0, now, 0.22);
      this.cabinBus.gain.setTargetAtTime(0.0, now, 0.18);
    }
  }

  public isCockpitMode(): boolean {
    return this.inCockpit;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.ctx || !this.started) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(muted ? 0.0 : 0.82, now, 0.06);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
    }
    if (this.ctx) {
      void this.ctx.close();
    }
  }
}
