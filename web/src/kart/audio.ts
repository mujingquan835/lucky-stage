export class KartAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private nitroFilter: BiquadFilterNode | null = null;
  private nitroGain: GainNode | null = null;
  private turboWhine: OscillatorNode | null = null;
  private turboWhineGain: GainNode | null = null;

  private driftFilter: BiquadFilterNode | null = null;
  private driftGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private running = false;
  private finalLap = false;
  private bgmTimer: ReturnType<typeof setInterval> | null = null;
  private bgmStep = 0;
  private bgmNextAt = 0;
  private lastThreatBeep = 0;

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtor) return;
    try {
      const ctx = new AudioCtor();
      this.ctx = ctx;

      // Master compressor + gain for clean punch without clipping
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 6;
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.42;
      master.connect(comp);
      comp.connect(ctx.destination);
      this.master = master;

      // Generate reusable 2s noise buffer
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = noiseBuf;

      // 1. Kart 2-stroke / 4-stroke racing engine synth
      const osc1 = ctx.createOscillator();
      osc1.type = "sawtooth";
      osc1.frequency.value = 62;

      const osc2 = ctx.createOscillator();
      osc2.type = "triangle";
      osc2.frequency.value = 31;

      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = "lowpass";
      engineFilter.frequency.value = 260;
      engineFilter.Q.value = 3.2;

      const engineGain = ctx.createGain();
      engineGain.gain.value = 0;

      osc1.connect(engineFilter);
      osc2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);

      osc1.start();
      osc2.start();
      this.engineOsc1 = osc1;
      this.engineOsc2 = osc2;
      this.engineFilter = engineFilter;
      this.engineGain = engineGain;

      // 2. N2O Jet roar + turbine whine loop
      const nitroSrc = ctx.createBufferSource();
      nitroSrc.buffer = noiseBuf;
      nitroSrc.loop = true;

      const nitroFilter = ctx.createBiquadFilter();
      nitroFilter.type = "bandpass";
      nitroFilter.frequency.value = 1200;
      nitroFilter.Q.value = 1.4;

      const nitroGain = ctx.createGain();
      nitroGain.gain.value = 0;

      nitroSrc.connect(nitroFilter);
      nitroFilter.connect(nitroGain);
      nitroGain.connect(master);
      nitroSrc.start();

      const whine = ctx.createOscillator();
      whine.type = "sine";
      whine.frequency.value = 520;
      const whineGain = ctx.createGain();
      whineGain.gain.value = 0;
      whine.connect(whineGain);
      whineGain.connect(master);
      whine.start();

      this.nitroFilter = nitroFilter;
      this.nitroGain = nitroGain;
      this.turboWhine = whine;
      this.turboWhineGain = whineGain;

      // 3. Drift tire screech loop
      const driftSrc = ctx.createBufferSource();
      driftSrc.buffer = noiseBuf;
      driftSrc.loop = true;

      const driftFilter = ctx.createBiquadFilter();
      driftFilter.type = "bandpass";
      driftFilter.frequency.value = 1850;
      driftFilter.Q.value = 8.5;

      const driftGain = ctx.createGain();
      driftGain.gain.value = 0;

      driftSrc.connect(driftFilter);
      driftFilter.connect(driftGain);
      driftGain.connect(master);
      driftSrc.start();

      this.driftFilter = driftFilter;
      this.driftGain = driftGain;

      if (ctx.state === "suspended") {
        void ctx.resume().catch(() => {});
      }
      this.startBgmLoop();
    } catch {
      this.ctx = null;
    }
  }

  private startBgmLoop() {
    if (this.bgmTimer) return;
    // Lightweight Web Audio step sequencer: punchy Eurobeat/Synthwave racing beat, zero MP3 bytes!
    const bassNotes = [110, 110, 130.81, 110, 146.83, 146.83, 130.81, 164.81];
    const leadNotes = [
      440, 0, 523.25, 0, 587.33, 659.25, 587.33, 523.25,
      440, 0, 659.25, 0, 783.99, 659.25, 587.33, 523.25,
    ];
    this.bgmTimer = setInterval(() => {
      if (!this.ctx || !this.master || this.muted || !this.running) return;
      if (this.ctx.state !== "running") return;
      const now = this.ctx.currentTime;
      const bpm = this.finalLap ? 156 : 136;
      const stepDur = 60 / bpm / 4; // 16th note
      if (this.bgmNextAt < now) this.bgmNextAt = now + 0.02;

      while (this.bgmNextAt < now + 0.14) {
        const t = this.bgmNextAt;
        const step = this.bgmStep % 16;
        const pitchMult = this.finalLap ? 1.12246 : 1.0; // +2 semitones on Final Lap!

        // 4-on-the-floor arcade kick drum
        if (step % 4 === 0) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(132, t);
          osc.frequency.exponentialRampToValueAtTime(42, t + 0.09);
          g.gain.setValueAtTime(0.18, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
          osc.connect(g);
          g.connect(this.master);
          osc.start(t);
          osc.stop(t + 0.12);
        }

        // Crisp off-beat hi-hat
        if (step % 2 === 1 && this.noiseBuffer) {
          const src = this.ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const hp = this.ctx.createBiquadFilter();
          hp.type = "highpass";
          hp.frequency.value = 6200;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(step % 4 === 2 ? 0.055 : 0.032, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
          src.connect(hp);
          hp.connect(g);
          g.connect(this.master);
          src.start(t);
          src.stop(t + 0.045);
        }

        // Driving synth bass on 8th notes
        if (step % 2 === 0) {
          const bFreq = bassNotes[(step >> 1) % bassNotes.length] * pitchMult;
          const osc = this.ctx.createOscillator();
          const flt = this.ctx.createBiquadFilter();
          const g = this.ctx.createGain();
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(bFreq, t);
          flt.type = "lowpass";
          flt.frequency.value = 540;
          g.gain.setValueAtTime(0.075, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 1.7);
          osc.connect(flt);
          flt.connect(g);
          g.connect(this.master);
          osc.start(t);
          osc.stop(t + stepDur * 1.8);
        }

        // Energetic arcade lead arpeggio
        const lNote = leadNotes[step];
        if (lNote > 0) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(lNote * pitchMult, t);
          g.gain.setValueAtTime(0.048, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 1.5);
          osc.connect(g);
          g.connect(this.master);
          osc.start(t);
          osc.stop(t + stepDur * 1.6);
        }

        this.bgmStep++;
        this.bgmNextAt += stepDur;
      }
    }, 55);
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(
        muted ? 0 : 0.42,
        this.ctx.currentTime,
        0.04,
      );
    }
  }

  isMuted() {
    return this.muted;
  }

  updateTelemetry(params: {
    active: boolean;
    speed: number;
    boosting: boolean;
    miniBoost: boolean;
    drifting: boolean;
    driftCharge: number;
    finalLap?: boolean;
  }) {
    if (!this.ctx || !this.engineOsc1 || !this.engineOsc2 || !this.engineFilter || !this.engineGain) {
      return;
    }
    const now = this.ctx.currentTime;
    this.running = params.active;
    this.finalLap = Boolean(params.finalLap);

    if (!params.active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.nitroGain?.gain.setTargetAtTime(0, now, 0.06);
      this.turboWhineGain?.gain.setTargetAtTime(0, now, 0.06);
      this.driftGain?.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const speedRatio = Math.max(0, Math.min(1.4, params.speed / 50));
    const boostBonus = params.boosting ? 38 : params.miniBoost ? 20 : 0;
    const baseFreq = 58 + speedRatio * 138 + boostBonus;

    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.045);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.045);
    this.engineFilter.frequency.setTargetAtTime(
      280 + speedRatio * 1450 + (params.boosting ? 900 : 0),
      now,
      0.05,
    );
    this.engineGain.gain.setTargetAtTime(
      0.13 + Math.min(0.11, speedRatio * 0.09),
      now,
      0.06,
    );

    // Nitro continuous jet roar
    const jetLevel = params.boosting ? 0.32 : params.miniBoost ? 0.16 : 0;
    this.nitroGain?.gain.setTargetAtTime(jetLevel, now, 0.04);
    this.nitroFilter?.frequency.setTargetAtTime(
      params.boosting ? 2100 : 1400,
      now,
      0.08,
    );
    this.turboWhine?.frequency.setTargetAtTime(
      params.boosting ? 860 + speedRatio * 260 : 600,
      now,
      0.08,
    );
    this.turboWhineGain?.gain.setTargetAtTime(
      params.boosting ? 0.075 : params.miniBoost ? 0.035 : 0,
      now,
      0.05,
    );

    // Drift tire screech
    const screechLevel = params.drifting ? 0.16 + params.driftCharge * 0.1 : 0;
    this.driftGain?.gain.setTargetAtTime(screechLevel, now, 0.035);
    this.driftFilter?.frequency.setTargetAtTime(
      1650 + params.driftCharge * 520,
      now,
      0.06,
    );
  }

  playNitroIgnition() {
    if (!this.ctx || !this.master || this.muted || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // 1. Sub punch ignition boom
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.24);
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.3);

    // 2. Iconic KartRider high-tech plasma whoosh
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 2.4;
    filter.frequency.setValueAtTime(480, now);
    filter.frequency.exponentialRampToValueAtTime(3400, now + 0.18);
    filter.frequency.exponentialRampToValueAtTime(1200, now + 0.45);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.01, now);
    ng.gain.linearRampToValueAtTime(0.55, now + 0.05);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    src.connect(filter);
    filter.connect(ng);
    ng.connect(this.master);
    src.start(now);
    src.stop(now + 0.5);
  }

  playMiniBoost() {
    if (!this.ctx || !this.master || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.16);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playCountdown(go: boolean) {
    if (!this.ctx || !this.master || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const freqs = go ? [587.33, 880, 1174.66] : [440];
    const dur = go ? 0.52 : 0.18;
    for (const freq of freqs) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = go ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(go ? 0.24 : 0.3, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }
  }

  playWallBump() {
    if (!this.ctx || !this.master || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playNitroFull() {
    if (!this.ctx || !this.master || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    [880, 1318.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      g.gain.setValueAtTime(0.18, now + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.22);
      osc.connect(g);
      g.connect(this.master!);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.24);
    });
  }

  playLapOrFinish(isFinish: boolean) {
    if (!this.ctx || !this.master || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes = isFinish
      ? [523.25, 659.25, 783.99, 1046.5]
      : [587.33, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      const t = now + i * 0.085;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (isFinish ? 0.45 : 0.22));
      osc.connect(g);
      g.connect(this.master!);
      osc.start(t);
      osc.stop(t + (isFinish ? 0.48 : 0.25));
    });
  }

  playKickWhoosh() {
    if (!this.ctx || !this.master || this.muted || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 3.2;
    f.frequency.setValueAtTime(1400, now);
    f.frequency.exponentialRampToValueAtTime(280, now + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.2);
  }

  playHitSmack() {
    if (!this.ctx || !this.master || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    g.gain.setValueAtTime(0.42, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  playItemPickup() {
    if (!this.ctx || !this.master || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    [660, 880, 1175].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(this.master!);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  playShieldOn() {
    if (!this.ctx || !this.master || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(1040, now + 0.24);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playWaterBubble() {
    if (!this.ctx || !this.master || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.28);
    g.gain.setValueAtTime(0.3, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  playLightning() {
    if (!this.ctx || !this.master || this.muted || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(3200, now);
    f.frequency.exponentialRampToValueAtTime(180, now + 0.42);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.55, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.48);
  }

  playAirTrick() {
    if (!this.ctx || !this.master || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      const t = now + idx * 0.04;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.master!);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  playCwwBoost() {
    if (!this.ctx || !this.master || this.muted) return;
    this.playNitroIgnition();
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(1420, now + 0.28);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  playEmpBlast() {
    if (!this.ctx || !this.master || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.36);
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  playKoImpact() {
    if (!this.ctx || !this.master || this.muted) return;
    this.playHitSmack();
    const ctx = this.ctx;
    const now = ctx.currentTime;
    [784, 1046.5, 1318.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "square";
      const t = now + 0.05 + i * 0.05;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.master!);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  playFinalLap() {
    if (!this.ctx || !this.master || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    [587.33, 698.46, 880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sawtooth";
      const t = now + i * 0.07;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(g);
      g.connect(this.master!);
      osc.start(t);
      osc.stop(t + 0.35);
    });
  }

  playIncomingBeep(distanceAway: number) {
    if (!this.ctx || !this.master || this.muted) return;
    const nowMs = performance.now();
    const interval = Math.max(115, Math.min(440, distanceAway * 6.5));
    if (nowMs - this.lastThreatBeep < interval) return;
    this.lastThreatBeep = nowMs;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(distanceAway < 22 ? 1240 : 880, now);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  dispose() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.running) {
      this.updateTelemetry({
        active: false,
        speed: 0,
        boosting: false,
        miniBoost: false,
        drifting: false,
        driftCharge: 0,
      });
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
