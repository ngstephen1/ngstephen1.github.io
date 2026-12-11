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

  // A pluck excites a short delay line. Loss on each round trip makes bright
  // harmonics die out first, leaving a ringing fundamental after the pick attack.
  pluckedString(pitch) {
    const ctx = this.ctx;
    const frequency = 440 * 2 ** ((pitch - 69) / 12);
    const period = Math.round(ctx.sampleRate / frequency - 0.5);
    const rate = (frequency * (period + 0.5)) / ctx.sampleRate;
    const ring = new Float32Array(period);
    let seed = pitch * 173 + 19;
    let noise = 0,
      mean = 0;
    for (let i = 0; i < period; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      noise = noise * 0.45 + (seed / 2147483648 - 1) * 0.55;
      const phase = i / period;
      const displacement = phase < 0.19 ? phase / 0.19 : (1 - phase) / 0.81;
      ring[i] = 0.82 * (2 * displacement - 1) + 0.26 * noise;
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

  sound({ part, pitch, at, length, strength, role, stopAt = Infinity }, ended) {
    const ctx = this.ctx,
      guitar = part === "guitar",
      bass = part === "bass";
    let source;
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.Q.value = 0.55;
    if (guitar) {
      if (!this.strings.has(pitch))
        this.strings.set(pitch, this.pluckedString(pitch));
      const { buffer, rate } = this.strings.get(pitch);
      source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = rate;
    } else {
      source = ctx.createOscillator();
      if (bass) source.type = "triangle";
      else source.setPeriodicWave(this.pianoWave);
      source.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
    }
    const gain = ctx.createGain();
    const peak = (bass ? 0.16 : role === "reply" ? 0.22 : 0.33) * strength;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + (bass ? 0.025 : 0.006));
    tone.frequency.setValueAtTime(bass ? 450 : 1500 + 5900 * strength, at);
    tone.frequency.setTargetAtTime(
      bass ? 180 : guitar ? 1700 : 2600,
      at + 0.03,
      0.22,
    );
    if (!guitar) gain.gain.setTargetAtTime(peak * 0.38, at + 0.04, 0.35);
    source
      .connect(tone)
      .connect(gain)
      .connect(guitar ? this.body : this.output);
    source.onended = () => {
      source.disconnect();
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
      gain.gain.setTargetAtTime(0, releaseAt, 0.014);
      source.stop(Math.min(releaseAt + 0.09, stopAt));
    };
  }
  dispose() {
    this.waiting.length = 0;
    this.body.disconnect();
    this.output.disconnect();
    this.strings.clear();
  }
}
