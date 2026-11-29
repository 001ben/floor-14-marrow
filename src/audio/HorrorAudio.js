/**
 * Organic Cinema Horror Sound Engine (v3)
 * Eliminates harsh 0ms white-noise "gunshot" bangs and arcade FM buzzers.
 * Synthesizes authentic spatial horror acoustics routed through a dark concrete
 * corridor ConvolverNode reverb:
 * - True resonant hollow wooden door knocks (slow, deliberate, warm wood body)
 * - Metallic doorknob slowly jiggling in the dark
 * - Swelling distant-to-overhead storm thunder (no gunshot crack)
 * - Pre-scare vacuum dead-silence drop (cuts drone, rain & vinyl abruptly)
 * - Eerie waterphone / bowed dissonant string screeches
 * - Close-mic raspy vocal-tract breathing & ghostly whispers
 * - Overhead ceiling & hallway dragging footsteps
 * - Organic horror stingers (bowed string cluster, vocal-tract shriek, guttural snarl, sharp gasp)
 */
export class HorrorAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.reverbNode = null;
    this.reverbSend = null;
    this.noiseBuffer = null;
    this.brownNoiseBuffer = null;

    this.volume = 0.85;
    this.audioMode = 'full'; // 'full' | 'capped'
    this.started = false;

    this.ambientBus = null;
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
    this.compressor.threshold.setValueAtTime(-12, this.ctx.currentTime);
    this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
    this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
    this.compressor.attack.setValueAtTime(0.005, this.ctx.currentTime);
    this.compressor.release.setValueAtTime(0.22, this.ctx.currentTime);

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);

    // Synthesized concrete high-rise hallway impulse response reverb
    this.reverbNode = this.ctx.createConvolver();
    this.reverbNode.buffer = this._createConcreteHallwayIR(2.6);
    this.reverbSend = this.ctx.createGain();
    this.reverbSend.gain.setValueAtTime(0.46, this.ctx.currentTime);
    this.reverbSend.connect(this.reverbNode);
    this.reverbNode.connect(this.compressor);

    this.compressor.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    this.noiseBuffer = this._createNoiseBuffer(3.0, false);
    this.brownNoiseBuffer = this._createNoiseBuffer(4.0, true);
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

  _createConcreteHallwayIR(durationSec = 2.6) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * durationSec);
    const ir = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const decay = Math.pow(1 - i / len, 3.1);
        const white = Math.random() * 2 - 1;
        // Dark low-passed concrete absorption (prevents harsh metallic hiss)
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * decay * 0.6;
      }
    }
    return ir;
  }

  _createNoiseBuffer(seconds, brown = false) {
    const length = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.03 * white) / 1.03;
        data[i] = Math.max(-1, Math.min(1, last * 3.4));
      } else {
        data[i] = white;
      }
    }
    return buffer;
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

    // Shared ambient bus so triggerVacuumSilence() can cut EVERYTHING to dead silence!
    this.ambientBus = this.ctx.createGain();
    this.ambientBus.gain.setValueAtTime(1.0, now);
    this.ambientBus.connect(this.compressor);

    // 1. Deep oppressive concrete building sub-drone
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.setValueAtTime(0.22, now);
    this.droneGain.connect(this.ambientBus);

    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(130, now);
    droneFilter.connect(this.droneGain);

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(36.7, now);
    osc1.connect(droneFilter);
    osc1.start(now);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(55.2, now);
    osc2.connect(droneFilter);
    osc2.start(now);

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.setValueAtTime(0.08, now);
    lfoGain.gain.setValueAtTime(45, now);
    lfo.connect(lfoGain);
    lfoGain.connect(droneFilter.frequency);
    lfo.start(now);

    // 2. Subtle bowed-glass harmonic undertone
    const glassGain = this.ctx.createGain();
    glassGain.gain.setValueAtTime(0.022, now);
    glassGain.connect(this.ambientBus);

    const glassFilter = this.ctx.createBiquadFilter();
    glassFilter.type = 'bandpass';
    glassFilter.frequency.setValueAtTime(340, now);
    glassFilter.Q.setValueAtTime(12, now);
    glassFilter.connect(glassGain);

    const m1 = this.ctx.createOscillator();
    m1.type = 'triangle';
    m1.frequency.setValueAtTime(138.6, now);
    m1.connect(glassFilter);
    m1.start(now);

    const m2 = this.ctx.createOscillator();
    m2.type = 'triangle';
    m2.frequency.setValueAtTime(145.5, now);
    m2.connect(glassFilter);
    m2.start(now);

    // 3. Soft midnight rain muffled through apartment storm glass (using smooth brown noise)
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.setValueAtTime(0.11, now);
    this.rainGain.connect(this.ambientBus);

    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.setValueAtTime(520, now);
    rainFilter.Q.setValueAtTime(0.55, now);
    rainFilter.connect(this.rainGain);

    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = this.brownNoiseBuffer;
    rainSrc.loop = true;
    rainSrc.connect(rainFilter);
    rainSrc.start(now);
  }

  /**
   * Unnatural dead-silence vacuum drop — cuts rain, drone, and room hum to zero
   * so the player's ears strain right before something happens.
   */
  triggerVacuumSilence(durationSec = 1.35) {
    if (!this.started || !this.ambientBus) return;
    const now = this.ctx.currentTime;
    this.ambientBus.gain.cancelScheduledValues(now);
    this.ambientBus.gain.setValueAtTime(this.ambientBus.gain.value, now);
    this.ambientBus.gain.linearRampToValueAtTime(0.008, now + 0.08);
    this.ambientBus.gain.setValueAtTime(0.008, now + durationSec);
    this.ambientBus.gain.linearRampToValueAtTime(1.0, now + durationSec + 0.9);
  }

  setTension(tension01) {
    if (!this.started || !this.droneGain) return;
    const t = Math.max(0, Math.min(1, tension01));
    this.droneGain.gain.setTargetAtTime(0.2 + t * 0.22, this.ctx.currentTime, 0.3);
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
    const vol = 0.07 + intensity * 0.28;
    const playThump = (offset, freqStart, freqEnd, gainScale) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqStart, time + offset);
      osc.frequency.exponentialRampToValueAtTime(freqEnd, time + offset + 0.13);

      gain.gain.setValueAtTime(0.0001, time + offset);
      gain.gain.linearRampToValueAtTime(vol * gainScale, time + offset + 0.022);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + offset + 0.17);

      osc.connect(gain);
      gain.connect(this.compressor);
      osc.start(time + offset);
      osc.stop(time + offset + 0.19);
    };
    playThump(0, 68, 32, 1.0);
    playThump(0.16, 56, 28, 0.65);
  }

  playFootstep(isSprint = false) {
    if (!this.started) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.brownNoiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isSprint ? 290 : 190, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isSprint ? 0.15 : 0.075, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    src.connect(filter);
    filter.connect(gain);
    this._connectDryAndWet(gain, 0.25);
    src.start(now, Math.random() * 2.0, 0.13);
  }

  playFlashlightClick() {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.022);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);

    osc.connect(gain);
    this._connectDryAndWet(gain, 0.15);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  /**
   * Authentic heavy hollow wooden apartment door knocks (ZERO gunshot snap!).
   * Slow, deliberate spacing with warm resonant wood body (165Hz + 310Hz).
   */
  playDoorKnock(intensity = 1.0, count = 3) {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < count; i++) {
      // Deliberate unsettling cadence: knock... knock... knock...
      const t = now + i * (0.44 - Math.min(0.12, (intensity - 1) * 0.08)) + Math.random() * 0.04;

      // Primary hollow wood panel resonance (rounded 10ms attack so it NEVER clicks like a gun)
      const body = this.ctx.createOscillator();
      body.type = 'sine';
      const baseF = 152 + Math.random() * 14;
      body.frequency.setValueAtTime(baseF, t);
      body.frequency.exponentialRampToValueAtTime(baseF * 0.58, t + 0.11);

      const overtone = this.ctx.createOscillator();
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(baseF * 1.92, t);
      overtone.frequency.exponentialRampToValueAtTime(baseF * 1.35, t + 0.07);

      const woodFilter = this.ctx.createBiquadFilter();
      woodFilter.type = 'lowpass';
      woodFilter.frequency.setValueAtTime(420, t);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.36 * Math.min(1.25, intensity), t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.15);

      const otGain = this.ctx.createGain();
      otGain.gain.setValueAtTime(0.12, t);

      body.connect(woodFilter);
      overtone.connect(otGain);
      otGain.connect(woodFilter);
      woodFilter.connect(gain);
      this._connectDryAndWet(gain, 0.45);

      body.start(t);
      overtone.start(t);
      body.stop(t + 0.17);
      overtone.stop(t + 0.17);
    }
  }

  /**
   * Creepy metallic doorknob slowly turning & jiggling against the deadbolt!
   */
  playDoorknobRattle(pan = 0) {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const panner = this.ctx.createStereoPanner();
    panner.pan.setValueAtTime(pan, now);
    this._connectDryAndWet(panner, 0.55);

    const timings = [0, 0.11, 0.29, 0.42, 0.68, 0.8];
    timings.forEach((off, idx) => {
      const t = now + off;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const f = idx % 2 === 0 ? 1850 + Math.random() * 240 : 1220 + Math.random() * 180;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.65, t + 0.045);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(f, t);
      bp.Q.setValueAtTime(8, t);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.06);

      osc.connect(bp);
      bp.connect(g);
      g.connect(panner);
      osc.start(t);
      osc.stop(t + 0.07);
    });
  }

  /**
   * Heavy muffled stalker footsteps pacing overhead or down the hallway.
   */
  playStalkerSteps(count = 5, panStart = -0.6, panEnd = 0.2, cadence = 0.46) {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < count; i++) {
      const t = now + i * cadence;
      const frac = count > 1 ? i / (count - 1) : 0.5;
      const pan = panStart + (panEnd - panStart) * frac;

      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), t);
      this._connectDryAndWet(panner, 0.65);

      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(92 + Math.random() * 14, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.14);

      const g = this.ctx.createGain();
      const vol = 0.16 + frac * 0.16;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.18);

      osc.connect(g);
      g.connect(panner);
      osc.start(t);
      osc.stop(t + 0.2);
    }
  }

  /**
   * Rolling atmospheric storm thunder (smooth swell-in, NEVER a sudden gunshot crack!).
   */
  playLightningThunder(close = false) {
    if (!this.started) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.brownNoiseBuffer;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(close ? 260 : 140, now);
    lp.frequency.exponentialRampToValueAtTime(52, now + 4.2);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    // Smooth swell so it rolls like distant sky thunder, not a firearm
    gain.gain.linearRampToValueAtTime(close ? 0.52 : 0.28, now + (close ? 0.24 : 0.55));
    gain.gain.exponentialRampToValueAtTime(0.001, now + 4.5);

    src.connect(lp);
    lp.connect(gain);
    this._connectDryAndWet(gain, 0.72);
    src.start(now, 0, 4.6);
  }

  /**
   * Dry wooden floorboard groan / slow fingernail scrape.
   */
  playCreakOrScratch(pan = 0) {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const panner = this.ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
    this._connectDryAndWet(panner, 0.6);

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const startFreq = 140 + Math.random() * 190;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.linearRampToValueAtTime(startFreq * (0.58 + Math.random() * 0.55), now + 0.75);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520 + Math.random() * 750, now);
    filter.Q.setValueAtTime(18, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.82);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    osc.start(now);
    osc.stop(now + 0.86);
  }

  /**
   * Eerie close-mic wet raspy breathing right behind the player's ear!
   */
  playCloseBreathing(pan = 0.75, cycles = 2) {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const panner = this.ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
    this._connectDryAndWet(panner, 0.35);

    for (let c = 0; c < cycles; c++) {
      const t = now + c * 1.55;
      // Slow rattling inhale + ragged exhale through vocal-tract formants
      [
        { off: 0, dur: 0.62, f1: 720, f2: 1480, peak: 0.14 },
        { off: 0.7, dur: 0.72, f1: 540, f2: 1120, peak: 0.18 }
      ].forEach((phase) => {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;

        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(phase.f1, t + phase.off);
        bp.frequency.linearRampToValueAtTime(phase.f2, t + phase.off + phase.dur);
        bp.Q.setValueAtTime(7.5, t + phase.off);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t + phase.off);
        g.gain.linearRampToValueAtTime(phase.peak, t + phase.off + phase.dur * 0.45);
        g.gain.exponentialRampToValueAtTime(0.001, t + phase.off + phase.dur);

        src.connect(bp);
        bp.connect(g);
        g.connect(panner);
        src.start(t + phase.off, Math.random(), phase.dur + 0.05);
      });
    }
  }

  playWhisper(pan = 0, duration = 1.6) {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const panner = this.ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
    this._connectDryAndWet(panner, 0.85);

    [840, 1950].forEach((center, idx) => {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(center, now);
      f.frequency.exponentialRampToValueAtTime(center * (idx === 0 ? 1.65 : 0.7), now + duration * 0.5);
      f.frequency.exponentialRampToValueAtTime(center * 0.82, now + duration);
      f.Q.setValueAtTime(11, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.19 : 0.11, now + 0.22);
      gain.gain.linearRampToValueAtTime(0.06, now + duration * 0.52);
      gain.gain.linearRampToValueAtTime(0.17, now + duration * 0.78);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      src.connect(f);
      f.connect(gain);
      gain.connect(panner);
      src.start(now, Math.random(), duration + 0.05);
    });
  }

  /**
   * Classic horror waterphone / bowed metal harmonic glide (pure goosebumps!).
   */
  playWaterphone(pan = 0) {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const panner = this.ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
    this._connectDryAndWet(panner, 0.92);

    const freqs = [587.3, 622.25, 1108.7, 1760.0];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * (idx % 2 === 0 ? 1.14 : 0.91), now + 1.8);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.055 / (1 + idx * 0.3), now + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0004, now + 2.1);

      osc.connect(g);
      g.connect(panner);
      osc.start(now);
      osc.stop(now + 2.15);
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
      bp.frequency.setValueAtTime(980, now);
      bp.Q.setValueAtTime(2.6, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.058, now + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.74);

      osc.connect(bp);
      bp.connect(gain);
      this._connectDryAndWet(gain, 0.7);
      osc.start(now);
      osc.stop(now + 0.78);

      step++;
    };

    playNote();
    this.vinylInterval = setInterval(playNote, 710);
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
      gain.gain.linearRampToValueAtTime(0.1, t + 0.02);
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
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    this._connectDryAndWet(gain, 0.35);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playTensionStinger() {
    if (!this.started) return;
    this.playWaterphone((Math.random() - 0.5) * 0.8);
  }

  /**
   * Organic Cinema Horror Jump-Scare Stingers — ZERO gunshot bangs or white-noise pops!
   * Variants: 'shriek' (vocal-tract scream) | 'violin' (bowed cluster) | 'roar' (guttural snarl) | 'snap' (sharp gasp + brass swell)
   */
  playJumpScare(variant = 'shriek') {
    if (!this.started) return;
    const now = this.ctx.currentTime;
    const scale = this._scareScale();

    // 1. Deep cinematic bowed-contrabass / sub swell (soft 22ms attack -> zero gunshot crack!)
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(62, now);
    sub.frequency.exponentialRampToValueAtTime(31, now + 0.85);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.68 * scale, now + 0.028);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
    sub.connect(subGain);
    subGain.connect(this.compressor);
    sub.start(now);
    sub.stop(now + 1.2);

    if (variant === 'shriek') {
      // Inhuman vocal-tract scream: sawtooth glottal source shaped through 3 screaming vowel formants
      const glottal = this.ctx.createOscillator();
      glottal.type = 'sawtooth';
      glottal.frequency.setValueAtTime(310, now);
      glottal.frequency.exponentialRampToValueAtTime(640, now + 0.18);
      glottal.frequency.exponentialRampToValueAtTime(420, now + 0.92);

      // Vocal vibrato / feral tremor
      const vib = this.ctx.createOscillator();
      const vibG = this.ctx.createGain();
      vib.frequency.setValueAtTime(28, now);
      vibG.gain.setValueAtTime(26, now);
      vib.connect(vibG);
      vibG.connect(glottal.frequency);

      const formants = [
        { freq: 820, q: 5.5, gain: 0.42 },
        { freq: 1850, q: 6.5, gain: 0.34 },
        { freq: 2950, q: 7.5, gain: 0.2 }
      ];
      formants.forEach((fm) => {
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(fm.freq * 0.85, now);
        bp.frequency.exponentialRampToValueAtTime(fm.freq * 1.15, now + 0.25);
        bp.Q.setValueAtTime(fm.q, now);

        const fg = this.ctx.createGain();
        fg.gain.setValueAtTime(0.001, now);
        fg.gain.linearRampToValueAtTime(fm.gain * scale, now + 0.04);
        fg.gain.exponentialRampToValueAtTime(0.001, now + 0.98);

        glottal.connect(bp);
        bp.connect(fg);
        this._connectDryAndWet(fg, 0.9);
      });

      vib.start(now);
      glottal.start(now);
      vib.stop(now + 1.02);
      glottal.stop(now + 1.02);
    } else if (variant === 'violin') {
      // Bowed dissonant horror string cluster (A24 / Insidious bowed swell — smooth 35ms attack)
      const cluster = [1108.7, 1174.7, 1244.5, 1661.2, 1760.0];
      cluster.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.linearRampToValueAtTime(freq * (idx % 2 === 0 ? 1.05 : 0.97), now + 0.85);

        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(freq, now);
        bp.Q.setValueAtTime(3.2, now);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.18 * scale, now + 0.038);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 1.1);

        osc.connect(bp);
        bp.connect(g);
        this._connectDryAndWet(g, 0.92);
        osc.start(now);
        osc.stop(now + 1.15);
      });
    } else if (variant === 'roar') {
      // Guttural Deadite vocal snarl shaped through low throat formants
      const voice = this.ctx.createOscillator();
      voice.type = 'sawtooth';
      voice.frequency.setValueAtTime(118, now);
      voice.frequency.exponentialRampToValueAtTime(66, now + 0.95);

      const fry = this.ctx.createOscillator();
      const fryG = this.ctx.createGain();
      fry.frequency.setValueAtTime(34, now);
      fryG.gain.setValueAtTime(38, now);
      fry.connect(fryG);
      fryG.connect(voice.frequency);

      [420, 960].forEach((f, i) => {
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(f, now);
        bp.Q.setValueAtTime(4.2, now);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime((i === 0 ? 0.56 : 0.34) * scale, now + 0.045);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.05);

        voice.connect(bp);
        bp.connect(g);
        this._connectDryAndWet(g, 0.88);
      });

      fry.start(now);
      voice.start(now);
      fry.stop(now + 1.1);
      voice.stop(now + 1.1);
    } else {
      // 'snap': Terrifying sharp close-mic wet inhale gasp + discordant brass/waterphone swell
      const gasp = this.ctx.createBufferSource();
      gasp.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(620, now);
      bp.frequency.exponentialRampToValueAtTime(2400, now + 0.22);
      bp.Q.setValueAtTime(6.5, now);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.42 * scale, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      gasp.connect(bp);
      bp.connect(g);
      this._connectDryAndWet(g, 0.78);
      gasp.start(now, 0, 0.42);

      this.playWaterphone(0);
    }
  }
}
