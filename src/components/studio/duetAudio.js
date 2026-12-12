// The first-paint instruments and the full studio use this same Web Audio engine.
export class DuetAudio {
  constructor(ctx, input) {
    this.ctx = ctx;
    this.strings = new Map();
    this.waiting = [];
    this.pianoWave = ctx.createPeriodicWave(
      new Float32Array(7),
      new Float32Array([0, 1, 0.32, 0.18, 0.09, 0.04, 0.015]),
    );
    this.hammerWave = ctx.createPeriodicWave(
      new Float32Array(11),
      new Float32Array([0, 0.2, 0.32, -0.23, 0.55, -0.12, 0.13, 0.22, 0.13, 0.05, 0.06]),
    );
    this.output = ctx.createDynamicsCompressor();
    this.output.connect(input);
    const body = ctx.createBiquadFilter();
    body.type = "peaking";
    body.frequency.value = 205;
    body.Q.value = 1.25;
    body.gain.value = 3.2;
    this.body = body;
    body.connect(this.output);
  }

  whenRunning(action, failed) {
    if (action) this.waiting.push(action);
    const flush = () => {
      if (this.ctx.state !== "running") return;
      for (const run of this.waiting.splice(0)) run();
    };
    if (this.ctx.state === "running") flush();
    else this.ctx.resume().then(flush, failed ?? (() => {}));
  }

  pluckTime(stroke, inputTime) {
    const now = this.ctx.currentTime;
    if (!stroke) return now;
    // If a touch unlocks audio on lift, retain the order and spacing of the swipe.
    const elapsed = (inputTime - (stroke.lastPick ?? inputTime)) / 1000;
    const gap = Math.min(0.12, Math.max(0.007, elapsed));
    const at = Math.max(now, (stroke.lastSound ?? -Infinity) + gap);
    stroke.lastPick = inputTime;
    stroke.lastSound = at;
    return at;
  }

  // A shared stereo room, created only when the first reply is scheduled.
  // Different early reflection times on each side widen the quiet decay.
  replyRoom() {
    if (this.room) return this.room;
    const ctx = this.ctx;
    const rate = ctx.sampleRate;
    const impulse = ctx.createBuffer(2, Math.ceil(rate * 0.82), rate);
    let seed = 5731;
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      let low = 0;
      for (let i = Math.floor(rate * 0.036); i < data.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        low = low * 0.73 + (seed / 2147483648 - 1) * 0.27;
        data[i] = low * Math.exp(-7.6 * i / rate) * Math.sqrt(44100 / rate) * 0.025;
      }
      data[Math.round(rate * (0.019 + channel * 0.005))] = 0.17;
      data[Math.round(rate * (0.041 - channel * 0.007))] = -0.094;
    }
    this.room = ctx.createConvolver();
    this.room.normalize = false;
    this.room.buffer = impulse;
    this.room.connect(this.output);
    return this.room;
  }

  // A pluck excites a short delay line. Loss on each round trip makes bright
  // harmonics die out first, leaving a ringing fundamental after the pick attack.
  pluckedString(pitch, brightness) {
    const ctx = this.ctx;
    const frequency = 440 * 2 ** ((pitch - 69) / 12);
    const period = Math.round(ctx.sampleRate / frequency - 0.5);
    const rate = (frequency * (period + 0.5)) / ctx.sampleRate;
    const ring = new Float32Array(period);
    // Plucking near a fixed end excites more upper partials.
    const point = 0.29 - 0.235 * brightness;
    let seed = pitch * 173 + 19;
    let noise = 0,
      mean = 0;
    for (let i = 0; i < period; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      noise = noise * 0.45 + (seed / 2147483648 - 1) * 0.55;
      const phase = i / period;
      const displacement = phase < point ? phase / point : (1 - phase) / (1 - point);
      ring[i] = 0.82 * (2 * displacement - 1) + (0.12 + brightness * 0.23) * noise;
      mean += ring[i];
    }
    for (let i = 0; i < period; i++) ring[i] -= mean / period;
    const seconds = pitch < 55 ? 3.4 : 2.7;
    const buffer = ctx.createBuffer(
      1,
      Math.ceil(seconds * ctx.sampleRate),
      ctx.sampleRate,
    );
    const data = buffer.getChannelData(0);
    const decay = Math.exp(-2.6 / (seconds * frequency));
    let index = 0,
      previous = ring[period - 1];
    for (let i = 0; i < data.length; i++) {
      const sample = ring[index];
      data[i] = sample;
      ring[index] = (sample + previous) * 0.5 * decay;
      previous = sample;
      if (++index === period) index = 0;
    }
    return { buffer, rate };
  }

  sound({ part, pitch, at, length, strength, role, along = 0.72, stopAt = Infinity }, ended) {
    const ctx = this.ctx,
      guitar = part === "guitar",
      bass = part === "bass";
    const zone = Math.round(Math.max(0, Math.min(1, (along - 0.48) / 0.46)) * 7);
    const brightness = zone / 7;
    let source, hammer;
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.Q.value = 0.55;
    if (guitar) {
      const key = pitch * 8 + zone;
      if (!this.strings.has(key)) {
        if (this.strings.size >= 32) this.strings.delete(this.strings.keys().next().value);
        this.strings.set(key, this.pluckedString(pitch, brightness));
      }
      const { buffer, rate } = this.strings.get(key);
      source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = rate;
    } else {
      source = ctx.createOscillator();
      if (bass) source.type = "triangle";
      else source.setPeriodicWave(this.pianoWave);
      source.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
      if (!bass) {
        // The brighter hammer partials die away before the main string.
        hammer = ctx.createOscillator();
        hammer.setPeriodicWave(this.hammerWave);
        hammer.frequency.value = source.frequency.value * 1.003;
        const attack = ctx.createGain();
        attack.gain.setValueAtTime(0.36 * strength ** 2, at);
        attack.gain.setTargetAtTime(0, at + 0.009, 0.084);
        hammer.connect(attack).connect(tone);
        hammer.start(at);
        hammer.stop(Math.min(at + 0.5, stopAt));
      }
    }
    const gain = ctx.createGain();
    const peak = (bass ? 0.16 : role === "reply" ? 0.22 : 0.33) * strength;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + (bass ? 0.025 : 0.006));
    const cutoff = guitar ? 1450 + 6500 * brightness : 940 + 6500 * strength ** 2;
    tone.frequency.setValueAtTime(bass ? 450 : cutoff, at);
    tone.frequency.setTargetAtTime(
      bass ? 180 : guitar ? 1200 + 1300 * brightness : 1150 + 1200 * strength,
      at + 0.03,
      0.22,
    );
    if (!guitar) {
      gain.gain.setTargetAtTime(peak * 0.38, at + 0.04, 0.35);
      if (!bass && (length == null || length > 0.65))
        gain.gain.setTargetAtTime(0, at + 0.65, 1.8);
    }
    if (role === "reply") gain.connect(this.replyRoom());
    source
      .connect(tone)
      .connect(gain)
      .connect(guitar ? this.body : this.output);
    source.onended = () => {
      source.disconnect();
      hammer?.disconnect();
      tone.disconnect();
      gain.disconnect();
      ended();
    };
    source.start(at);
    if (length != null) {
      gain.gain.setTargetAtTime(0, at + length, 0.048);
      source.stop(Math.min(at + length + 0.32, stopAt));
    } else if (guitar) {
      gain.gain.setTargetAtTime(
        0,
        at + source.buffer.duration / source.playbackRate.value - 0.22,
        0.05,
      );
    }
    return (releaseAt = ctx.currentTime) => {
      if (gain.gain.cancelAndHoldAtTime)
        gain.gain.cancelAndHoldAtTime(releaseAt);
      else {
        const value = Math.min(peak, Math.max(0, gain.gain.value));
        gain.gain.cancelScheduledValues(releaseAt);
        gain.gain.setValueAtTime(at > releaseAt ? 0 : value, releaseAt);
      }
      const decay = !guitar && !bass && role === "player" ? 0.038 : 0.014;
      gain.gain.setTargetAtTime(0, releaseAt, decay);
      // A canceled future attack must stay silent even on older WebKit.
      source.stop(Math.min(releaseAt < at ? releaseAt : releaseAt + 6 * decay, stopAt));
    };
  }
  dispose() {
    this.waiting.length = 0;
    this.room?.disconnect();
    this.body.disconnect();
    this.output.disconnect();
    this.strings.clear();
  }
}
