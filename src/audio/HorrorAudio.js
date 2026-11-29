/**
 * Cinema-Grade Procedural Web Audio Horror Engine (v2)
 * Features a synthesized concrete-hallway ConvolverNode reverb, dark sub-bass drones,
 * storm rain & thunder, dynamic BPM heartbeat, detuned cursed vinyl lullaby,
 * metallic elevator cable groans, eerie multi-formant whispers, pre-scare silence drops,
 * and 4 terrifying jump-scare stingers echoing through Floor 14.
 */
export class HorrorAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.reverbNode = null;
    this.reverbSend = null;
    this.noiseBuffer = null;

    this.volume = 0.85;
    this.audioMode = 'full'; // 'full' | 'capped'
    this.started = false;

    this.droneGain = null;
    this.rainGain = null;
    this.vinylInterval = null;
    this.vinylActive = false;

    this.bpm = 74;
    this.nextBeatTime = 0;
  }

  init() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.setValueAtTime(-10, this.ctx.currentTime);
    this.compressor.knee.setValueAtTime(14, this.ctx.currentTime);
    this.compressor.ratio.setValueAtTime(8, this.ctx.currentTime);
    this.compressor.attack.setValueAtTime(0.002, this.ctx.currentTime);
    this.compressor.release.setValueAtTime(0.16, this.ctx.currentTime);

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);

    // Synthesized concrete high-rise hallway impulse response reverb!
    this.reverbNode = this.ctx.createConvolver();
    this.reverbNode.buffer = this._createConcreteHallwayIR(2.3);
    this.reverbSend = this.ctx.createGain();
    this.reverbSend.gain.setValueAtTime(0.42, this.ctx.currentTime);
    this.reverbSend.connect(this.reverbNode);
    this.reverbNode.connect(this.compressor);

    this.compressor.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    this.noiseBuffer = this._createNoiseBuffer(3.0);
    this._startAmbientBed();
    this.started = true;
    this.nextBeatTime = this.ctx.currentTime + 0.5;
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  setAudioMode(mode) {
    this.audioMode = mode === 'capped' ? 'capped' : 'full';
  }

  _scareScale() {
    return this.audioMode === 'capped' ? 0.58 : 1.0;
  }

  _createConcreteHallwayIR(durationSec = 2.3) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * durationSec);
    const ir = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const decay = Math.pow(1 - i / len, 2.8);
        // Subtle early reflections + dense dark concrete tail
        const early = i < rate * 0.04 ? 1.4 : 1.0;
        data[i] = (Math.random() * 2 - 1) * decay * early * 0.55;
      }
    }
    return ir;
  }

  _createNoiseBuffer(seconds) {
    const length = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  _makeDistortionCurve(amount = 90) {
    const samples = 256;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  _connectDryAndWet(node, wetAmount = 0.5) {
    node.connect(this.compressor);
    if (this.reverbSend && wetAmount > 0) {
      const wg = this.ctx.createGain();
      wg.gain.setValueAtTime(wetAmount, this.ctx.currentTime);
      node.connect(wg);
      wg.connect(this.reverbSend);
    }
  }

  _startAmbientBed() {
    const now = this.ctx.currentTime;

    // 1. Deep oppressive concrete building sub-drone
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.setValueAtTime(0.24, now);
    this.droneGain.connect(this.compressor);

    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(145, now);
    droneFilter.connect(this.droneGain);

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(34.6, now);
    osc1.connect(droneFilter);
    osc1.start(now);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(51.8, now);
    osc2.connect(droneFilter);
    osc2.start(now);

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.setValueAtTime(0.09, now);
    lfoGain.gain.setValueAtTime(60, now);
    lfo.connect(lfoGain);
    lfoGain.connect(droneFilter.frequency);
    lfo.start(now);

    // 2. Eerie bowed-metal harmonic resonance through concrete reverb
    const metalGain = this.ctx.createGain();
    metalGain.gain.setValueAtTime(0.028, now);
    this._connectDryAndWet(metalGain, 0.85);

    const metalFilter = this.ctx.createBiquadFilter();
    metalFilter.type = 'bandpass';
    metalFilter.frequency.setValueAtTime(380, now);
    metalFilter.Q.setValueAtTime(11, now);
    metalFilter.connect(metalGain);

    const m1 = this.ctx.createOscillator();
    m1.type = 'sawtooth';
    m1.frequency.setValueAtTime(138.6, now);
    m1.connect(metalFilter);
    m1.start(now);

    const m2 = this.ctx.createOscillator();
    m2.type = 'sawtooth';
    m2.frequency.setValueAtTime(146.8, now);
    m2.connect(metalFilter);
    m2.start(now);

    // 3. Heavy midnight rain against 14th-floor windows
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.setValueAtTime(0.09, now);
    this.rainGain.connect(this.compressor);

    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.setValueAtTime(760, now);
    rainFilter.Q.setValueAtTime(0.65, now);
    rainFilter.connect(this.rainGain);

    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = this.noiseBuffer;
    rainSrc.loop = true;
    rainSrc.connect(rainFilter);
    rainSrc.start(now);
  }

  /**
   * Brief eerie vacuum silence dip right before a major scare for maximum shock!
   */
  triggerSilenceDip(durationSec = 0.25) {
    if (!this.started || !this.droneGain) return;
    const now = this.ctx.currentTime;
    this.droneGain.gain.cancelScheduledValues(now);
    this.droneGain.gain.setValueAtTime(0.01, now);
    this.droneGain.gain.linearRampToValueAtTime(0.28, now + durationSec + 0.35);
  }

  setTension(tension01) {
    if (!this.started || !this.droneGain) return;
    const t = Math.max(0, Math.min(1, tension01));
    this.droneGain.gain.setTargetAtTime(0.22 + t * 0.28, this.ctx.currentTime, 0.25);
  }

  updateHeartbeat(bpm) {
    if (!this.started || !this.ctx) return;
    this.bpm = Math.max(60, Math.min(185, bpm));
    const now = this.ctx.currentTime;
    if (now >= this.nextBeatTime) {
      const interval = 60 / this.bpm;
      this._triggerHeartbeatPulse(now, Math.min(1, (this.bpm - 68) / 92));
      this.nextBeatTime = now + interval;
    }
  }

  _triggerHeartbeatPulse(time, intensity) {
    const vol = 0.08 + intensity * 0.34;
    const playThump = (offset, freqStart, freqEnd, gainScale) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqStart, time + offset);
      osc.frequency.exponentialRampToValueAtTime(freqEnd, time + offset + 0.12);

      gain.gain.setValueAtTime(0.0001, time + offset);
      gain.gain.linearRampToValueAtTime(vol * gainScale, time + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + offset + 0.16);

      osc.connect(gain);
      gain.connect(this.compressor);
      osc.start(time + offset);
      osc.stop(time + offset + 0.18);
    };
    playThump(0, 76, 33, 1.0);
    playThump(0.15, 62, 29, 0.68);
  }

  playFootstep(isSprint = false) {
    if (!this.started) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isSprint ? 460 : 280, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(isSprint ? 0.17 : 0.085, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    src.connect(filter);
    filter.connect(gain);
    this._connectDryAndWet(gain, 0.35);
    src.start(now, Math.random() * 1.5, 0.1);
  }

  playFlashlightClick() {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1600, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.028);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);

    osc.connect(gain);
    this._connectDryAndWet(gain, 0.2);
    osc.start(now);
    osc.stop(now + 0.038);
  }

  playDoorKnock(intensity = 1.0, count = 3) {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < count; i++) {
      const t = now + i * (0.23 - intensity * 0.045) + Math.random() * 0.03;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(132 + Math.random() * 20, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.14);

      gain.gain.setValueAtTime(0.5 * intensity, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);

      osc.connect(gain);
      this._connectDryAndWet(gain, 0.78);
      osc.start(t);
      osc.stop(t + 0.21);

      const slap = this.ctx.createBufferSource();
      slap.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(560, t);
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.32 * intensity, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      slap.connect(bp);
      bp.connect(sg);
      this._connectDryAndWet(sg, 0.65);
      slap.start(t, Math.random(), 0.085);
    }
  }

  playLightningThunder(close = false) {
    if (!this.started) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(close ? 1750 : 520, now);
    lp.frequency.exponentialRampToValueAtTime(65, now + (close ? 2.6 : 3.4));

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(close ? 0.72 : 0.36, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (close ? 2.8 : 3.6));

    src.connect(lp);
    lp.connect(gain);
    this._connectDryAndWet(gain, 0.7);
    src.start(now, 0, close ? 2.9 : 3.7);
  }

  playCreakOrScratch(pan = 0) {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const panner = this.ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
    this._connectDryAndWet(panner, 0.75);

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const startFreq = 160 + Math.random() * 260;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.linearRampToValueAtTime(startFreq * (0.55 + Math.random() * 0.8), now + 0.65);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650 + Math.random() * 1100, now);
    filter.Q.setValueAtTime(16, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    osc.start(now);
    osc.stop(now + 0.75);
  }

  playWhisper(pan = 0, duration = 1.5) {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const panner = this.ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
    this._connectDryAndWet(panner, 0.85);

    // Dual-formant raspy ghostly whisper
    [920, 2150].forEach((center, idx) => {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(center, now);
      f.frequency.exponentialRampToValueAtTime(center * (idx === 0 ? 1.8 : 0.65), now + duration * 0.5);
      f.frequency.exponentialRampToValueAtTime(center * 0.8, now + duration);
      f.Q.setValueAtTime(10, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.24 : 0.14, now + 0.16);
      gain.gain.linearRampToValueAtTime(0.07, now + duration * 0.5);
      gain.gain.linearRampToValueAtTime(0.22, now + duration * 0.76);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      src.connect(f);
      f.connect(gain);
      gain.connect(panner);
      src.start(now, Math.random(), duration + 0.05);
    });
  }

  setVinylPlaying(active) {
    if (this.vinylActive === active) return;
    this.vinylActive = active;
    if (this.vinylInterval) {
      clearInterval(this.vinylInterval);
      this.vinylInterval = null;
    }
    if (!active || !this.started) return;

    const notes = [523.25, 493.88, 440.0, 392.0, 415.3, 329.63, 311.13, 293.66];
    let step = 0;

    const playNote = () => {
      if (!this.vinylActive || !this.ctx) return;
      const now = this.ctx.currentTime;
      const baseFreq = notes[step % notes.length];
      const warp = 1 + Math.sin(step * 0.85) * 0.032;

      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq * warp, now);
      osc.frequency.linearRampToValueAtTime(baseFreq * warp * 0.98, now + 0.64);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1050, now);
      bp.Q.setValueAtTime(2.8, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.068, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.74);

      osc.connect(bp);
      bp.connect(gain);
      this._connectDryAndWet(gain, 0.7);
      osc.start(now);
      osc.stop(now + 0.78);

      if (Math.random() < 0.78) {
        const pop = this.ctx.createBufferSource();
        pop.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(2800, now);
        const pg = this.ctx.createGain();
        pg.gain.setValueAtTime(0.036, now);
        pg.gain.exponentialRampToValueAtTime(0.001, now + 0.024);
        pop.connect(hp);
        hp.connect(pg);
        pg.connect(this.compressor);
        pop.start(now, Math.random(), 0.03);
      }

      step++;
    };

    playNote();
    this.vinylInterval = setInterval(playNote, 690);
  }

  playButterflyChime() {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const freqs = [587.33, 698.46, 880.0, 1174.66, 1318.51];
    freqs.forEach((f, idx) => {
      const t = now + idx * 0.075;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0005, t + 1.5);

      osc.connect(gain);
      this._connectDryAndWet(gain, 0.9);
      osc.start(t);
      osc.stop(t + 1.55);
    });
  }

  playQteSuccess() {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.14);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    this._connectDryAndWet(gain, 0.35);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playTensionStinger() {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(98, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.58);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(680, now);
    bp.Q.setValueAtTime(4.5, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.3 * this._scareScale(), now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);

    osc.connect(bp);
    bp.connect(gain);
    this._connectDryAndWet(gain, 0.85);
    osc.start(now);
    osc.stop(now + 0.9);
  }

  playJumpScare(variant = 'shriek') {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const scale = this._scareScale();

    // 1. Chest-rattling cinema sub-drop
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(128, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.45);
    subGain.gain.setValueAtTime(1.0 * scale, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
    sub.connect(subGain);
    subGain.connect(this.compressor);
    sub.start(now);
    sub.stop(now + 0.85);

    // 2. Distorted metallic-noise slam echoing down concrete hallway
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this._makeDistortionCurve(140);
    const nFilter = this.ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.setValueAtTime(variant === 'roar' ? 520 : 1950, now);
    nFilter.Q.setValueAtTime(1.1, now);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.76 * scale, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    noise.connect(nFilter);
    nFilter.connect(shaper);
    shaper.connect(nGain);
    this._connectDryAndWet(nGain, 0.8);
    noise.start(now, 0, 0.8);

    // 3. Variant-specific horrific signature
    if (variant === 'shriek' || variant === 'snap') {
      const carrier = this.ctx.createOscillator();
      const mod = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();
      const outGain = this.ctx.createGain();

      carrier.type = 'sawtooth';
      carrier.frequency.setValueAtTime(variant === 'snap' ? 1050 : 760, now);
      carrier.frequency.exponentialRampToValueAtTime(1920, now + 0.13);
      carrier.frequency.exponentialRampToValueAtTime(310, now + 0.86);

      mod.type = 'square';
      mod.frequency.setValueAtTime(84, now);
      modGain.gain.setValueAtTime(520, now);

      outGain.gain.setValueAtTime(0.68 * scale, now);
      outGain.gain.exponentialRampToValueAtTime(0.001, now + 0.92);

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(shaper);
      carrier.connect(outGain);
      this._connectDryAndWet(outGain, 0.88);
      mod.start(now);
      carrier.start(now);
      mod.stop(now + 0.95);
      carrier.stop(now + 0.95);
    } else if (variant === 'violin') {
      const cluster = [1396.9, 1480.0, 1568.0, 2093.0, 2217.5];
      cluster.forEach((freq) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.linearRampToValueAtTime(freq * 1.09, now + 0.6);

        g.gain.setValueAtTime(0.24 * scale, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);

        osc.connect(g);
        this._connectDryAndWet(g, 0.85);
        osc.start(now);
        osc.stop(now + 0.98);
      });
    } else if (variant === 'roar') {
      const growl = this.ctx.createOscillator();
      const mod = this.ctx.createOscillator();
      const mg = this.ctx.createGain();
      const g = this.ctx.createGain();

      growl.type = 'sawtooth';
      growl.frequency.setValueAtTime(144, now);
      growl.frequency.exponentialRampToValueAtTime(58, now + 0.9);

      mod.type = 'sawtooth';
      mod.frequency.setValueAtTime(34, now);
      mg.gain.setValueAtTime(105, now);

      g.gain.setValueAtTime(0.84 * scale, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.0);

      mod.connect(mg);
      mg.connect(growl.frequency);
      growl.connect(g);
      this._connectDryAndWet(g, 0.9);
      mod.start(now);
      growl.start(now);
      mod.stop(now + 1.02);
      growl.stop(now + 1.02);
    }
  }
}
