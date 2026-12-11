// Standard tuning, low E to high E. All pitches are MIDI note numbers.
export const tuning = [40, 45, 50, 55, 59, 64];
export const stringNames = ["Low E", "A", "D", "G", "B", "High E"];
const names = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
export const limit = (value, min, max) => Math.min(max, Math.max(min, value));
export const noteName = (pitch) =>
  names[pitch % 12] + (Math.floor(pitch / 12) - 1);

export function fitPitch(pitch, low, high) {
  while (pitch < low) pitch += 12;
  while (pitch > high) pitch -= 12;
  return pitch;
}

export function guitarString(pitch) {
  return tuning.findLastIndex((open) => open <= pitch && pitch - open <= 12);
}

const familiarShapes = {
  Dadd9: [2, 0, 0, 2, 3, 0],
  Em7: [0, 2, 2, 0, 3, 0],
  Am7: [0, 0, 2, 0, 1, 0],
  Cadd9: [0, 3, 2, 0, 3, 0],
  Gadd9: [3, 0, 0, 2, 0, 3],
};
function chord(root, minor) {
  const name = names[root] + (minor ? "m7" : "add9");
  const fromE = (root - 4 + 12) % 12;
  const fromA = (root - 9 + 12) % 12;
  let shape = familiarShapes[name];
  if (!shape) {
    const onE = fromE <= fromA;
    const frets = onE
      ? minor
        ? [0, 2, 0, 0, 0, 0]
        : [0, 2, 2, 1, 0, 2]
      : minor
        ? [0, 0, 2, 0, 1, 0]
        : [0, 0, 2, 4, 2, 0];
    shape = frets.map((fret) => fret + (onE ? fromE : fromA));
  }
  return { name, root, minor, shape };
}
export const initialChord = chord(4, true);

export function hearChord(events) {
  if (!events.length) return initialChord;
  const notes = events.slice(-18);
  const counts = Array(12).fill(0);
  for (const { pitch } of notes) counts[pitch % 12]++;
  let best = -Infinity,
    result = initialChord;
  for (let root = 0; root < 12; root++) {
    for (const third of [4, 3]) {
      const matches = [
        counts[root],
        counts[(root + third) % 12],
        counts[(root + 7) % 12],
      ];
      const score =
        matches.reduce((sum, n) => sum + n * 2 + (n ? 2 : 0), 0) +
        counts[root] * 0.55 +
        (notes[0].pitch % 12 === root ? 1 : 0);
      if (score > best) {
        best = score;
        result = chord(root, third === 3);
      }
    }
  }
  return result;
}

// Read a swept chord as one gesture. Keep individual melodic attacks and holds.
export function gestures(events) {
  const steps = [];
  for (const event of events) {
    const last = steps.at(-1);
    if (last && event.at - last.at < 0.105) {
      last.pitch = Math.max(last.pitch, event.pitch);
      last.end = Math.max(last.end, event.end);
    } else {
      steps.push({ ...event });
    }
  }
  return steps;
}
export function pulse(events) {
  const steps = gestures(events).slice(-7);
  if (steps.length < 2) return 0.58;
  const gaps = steps
    .slice(1)
    .map((step, i) => step.at - steps[i].at)
    .sort((a, b) => a - b);
  return limit(gaps[Math.floor(gaps.length / 2)], 0.2, 1.2);
}

export function answerPhrase(events, harmony) {
  const steps = gestures(events).slice(-6);
  if (!steps.length) return [];
  if (steps.length === 1) {
    const only = steps[0];
    steps.push({ ...only, at: only.at + 0.48, end: only.at + 1.04 });
  }
  const lastPitch = steps.at(-1).pitch;
  const other = events.at(-1).part === "guitar" ? "keys" : "guitar";
  const [low, high] = other === "keys" ? [48, 81] : [40, 76];
  let previous = lastPitch;
  let offset = 0;
  return steps.map((step, i) => {
    let pitch = steps[steps.length - 1 - i].pitch;
    if (i === steps.length - 1) {
      // Resolve the mirrored contour onto the ninth (or seventh) of its chord.
      let color = (harmony.root + (harmony.minor ? 10 : 2)) % 12;
      if (lastPitch % 12 === color) color = harmony.root;
      pitch = color + 12 * Math.round((previous - color) / 12);
    }
    previous = pitch;
    if (i) offset += Math.min(1.8, step.at - steps[i - 1].at);
    return {
      part: other,
      pitch: fitPitch(pitch, low, high),
      offset,
      length: limit(step.end - step.at, 0.12, 1.8),
      strength: 0.52 + step.strength * 0.22,
    };
  });
}
