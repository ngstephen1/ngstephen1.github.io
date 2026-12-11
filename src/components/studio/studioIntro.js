import { guitarString } from "./duetMusic";

// Four bars at 96 BPM give the opening two chorus phrases ten seconds.
// "Last Christmas" — George Michael (Wham!). Arrangement for the desk instruments.
const beat = 60 / 96;
const duration = 16 * beat;

const melody = [
  // [beat, MIDI pitch, held beats]
  [0, 76, 1.38],
  [1.5, 76, 0.88],
  [2.5, 74, 0.88],
  [3.5, 69, 0.42],
  [4, 76, 0.42],
  [4.5, 76, 0.42],
  [5, 78, 0.42],
  [5.5, 74, 1.35],
  [7, 71, 0.42],
  [7.5, 71, 0.42],
  [8, 76, 0.42],
  [8.5, 76, 0.42],
  [9, 78, 0.85],
  [10, 74, 1.12],
  [11.5, 71, 0.4],
  [12, 73, 0.42],
  [12.5, 74, 0.42],
  [13, 73, 0.42],
  [13.5, 71, 2.08],
];

function note(part, pitch, start, held, strength, string) {
  return {
    part,
    pitch,
    start: start * beat,
    end: (start + held) * beat,
    strength,
    string,
  };
}

const score = melody.map(([start, pitch, held]) =>
  note("keys", pitch, start, held, start < 8 ? 0.76 : 0.58),
);

// Fingerpick D under the keys, then bring the chorus forward on the guitar
// in a lower octave over B minor. The string index is low E (0) to high E (5).
const picking = [
  [0, 50, 2],
  [0.75, 57, 3],
  [1.5, 62, 4],
  [2, 66, 5],
  [2.75, 62, 4],
  [3.5, 57, 3],
];
for (const bar of [0, 4]) {
  for (const [start, pitch, string] of picking) {
    score.push(note("guitar", pitch, bar + start, 0.82, 0.6, string));
  }
}
for (const [start, pitch, held] of melody.filter(([start]) => start >= 8)) {
  const lower = pitch - 12;
  score.push(note("guitar", lower, start, held, 0.82, guitarString(lower)));
}
for (const [start, pitch, string] of [
  [8, 47, 1],
  [10, 54, 2],
  [12, 47, 1],
  [14, 54, 2],
  [15, 50, 2],
]) {
  score.push(note("guitar", pitch, start, 0.67, 0.48, string));
}
score.sort((a, b) => a.start - b.start);
const changes = [
  ...new Set([duration, ...score.flatMap((n) => [n.start, n.end])]),
].sort((a, b) => a - b);

// Audio and instrument motion share the Web Audio clock. The first beat waits
// for a running context, including when the browser requires a visitor gesture.
export class StudioIntro {
  constructor(getAudio, changed, finish) {
    this.getAudio = getAudio;
    this.changed = changed;
    this.finish = finish;
    this.notes = [];
    this.soundState = "waiting";
    this.releases = new Set();
    this.syncSound = this.syncSound.bind(this);
  }

  start() {
    try {
      this.audio = this.getAudio();
    } catch {
      this.finish();
      return;
    }
    this.audio.ctx.addEventListener("statechange", this.syncSound);
    this.changed();
    this.enableSound();
  }

  tick() {
    if (this.closed || this.soundState !== "playing") return;
    const elapsed = this.audio.ctx.currentTime - this.origin;
    if (elapsed >= duration) {
      this.finish();
      return;
    }
    this.notes = this.displayScore.filter(
      (n) => n.start <= elapsed && elapsed < n.end,
    );
    this.changed();
    const next = changes.find((t) => t > elapsed);
    this.timer = setTimeout(
      () => this.tick(),
      Math.max(1, (next - elapsed) * 1000),
    );
  }

  enableSound() {
    if (!this.audio || this.closed) return;
    if (this.audio.ctx.state === "running") this.syncSound();
    else this.audio.ctx.resume().then(this.syncSound, () => {});
  }

  syncSound() {
    if (this.closed) return;
    const { ctx } = this.audio;
    if (ctx.state === "closed") {
      this.finish();
      return;
    }
    if (ctx.state !== "running") {
      clearTimeout(this.timer);
      this.soundState = "waiting";
      this.notes = [];
      this.changed();
      return;
    }
    if (this.soundState === "playing") return;
    this.soundState = "playing";
    if (this.origin == null) this.schedule();
    const wallOrigin = performance.now() + (this.origin - ctx.currentTime) * 1000;
    this.displayScore = score.map((n, index) => ({
      ...n,
      id: "intro-" + index,
      role: "intro",
      born: wallOrigin + n.start * 1000,
    }));
    this.tick();
  }

  schedule() {
    // Leave one short lead-in so both sound sources attack on the same sample.
    this.origin = this.audio.ctx.currentTime + 0.04;
    for (const n of score) {
      const release = this.audio.sound(
        {
          ...n,
          role: "intro",
          at: this.origin + n.start,
          length: n.end - n.start,
          stopAt: this.origin + duration,
        },
        () => this.releases.delete(release),
      );
      this.releases.add(release);
    }
  }

  stop() {
    this.closed = true;
    clearTimeout(this.timer);
    this.audio?.ctx.removeEventListener("statechange", this.syncSound);
    for (const release of this.releases) release();
    this.releases.clear();
  }
}
