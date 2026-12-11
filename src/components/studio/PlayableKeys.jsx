"use client";

import { fitPitch } from "./duetMusic";

// Key edges follow the perspective of the photographed controller.
const naturals = [0, 2, 4, 5, 7, 9, 11];
const keys = [];
const sharps = [];
for (let i = 0; i < 20; i++) {
  const note = 48 + 12 * Math.floor(i / 7) + naturals[i % 7];
  const front = 460 + i * 43.5;
  const back = 496 + i * 38.7;
  keys.push({
    note,
    points: `${back},782 ${back + 38.7},782 ${front + 43.5},839 ${front + 43.5},863 ${front},863 ${front},839`,
  });
  if (i < 19 && ![2, 6].includes(i % 7)) {
    const tip = [
      514, 564, 640, 686, 733, 808, 858, 931, 974, 1019, 1098, 1145, 1214, 1260,
    ][sharps.length];
    const root = back + 38.7;
    sharps.push({
      note: note + 1,
      points: `${root - 11},778 ${root + 8},778 ${tip + 10},814 ${tip - 10},814`,
    });
  }
}
const keyMap = "awsedftgyhujkolp";
const allKeys = [...keys, ...sharps];
const keyClasses = {
  player: "sounding",
  reply: "answering",
  intro: "sounding intro-key",
};

export default function PlayableKeys({ duet, notes, settle, octave }) {
  const pressed = new Map();
  for (const n of notes) {
    if (n.part === "keys")
      pressed.set(n.keyNote ?? fitPitch(n.pitch, 48, 81), keyClasses[n.role]);
  }
  function play(id, note) {
    if (note == null) {
      duet.keyUp(id);
      return;
    }
    settle();
    duet.keyDown(id, note, octave);
  }
  function noteAt(target) {
    const n = target?.getAttribute("data-note");
    return n == null ? null : Number(n);
  }
  return (
    <svg
      className="studio-keybed"
      viewBox="0 0 1672 941"
      tabIndex={0}
      role="group"
      aria-label="Playable piano. Hold keys A W S E D F T G Y H U J K O L P to play notes and chords."
      onBlur={() => duet.releaseKeys()}
      onKeyDown={(e) => {
        const i = keyMap.indexOf(e.key.toLowerCase());
        if (i < 0 || e.ctrlKey || e.metaKey || e.altKey) return;
        e.preventDefault();
        if (!e.repeat) play(e.code, 60 + i);
      }}
      onKeyUp={(e) => duet.keyUp(e.code)}
      onPointerDown={(e) => {
        const note = noteAt(e.target);
        if (note == null) return;
        e.preventDefault();
        e.currentTarget.focus({ preventScroll: true });
        e.currentTarget.setPointerCapture(e.pointerId);
        play(e.pointerId, note);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          const hit = document.elementFromPoint(e.clientX, e.clientY);
          play(e.pointerId, noteAt(hit));
        }
      }}
      onPointerUp={(e) => duet.keyUp(e.pointerId)}
      onLostPointerCapture={(e) => duet.keyUp(e.pointerId)}
      onPointerCancel={(e) => duet.keyUp(e.pointerId)}
    >
      <defs>
        <pattern
          id="pressed-key-surface"
          width="1672"
          height="941"
          patternUnits="userSpaceOnUse"
        >
          <image
            href="/studio/producer-desk-sunset.webp"
            y="3"
            width="1672"
            height="941"
          />
        </pattern>
      </defs>
      <rect className="keybed-focus-light" aria-hidden="true" x="512" y="757" width="18" height="4" rx="2" />
      {allKeys.map(({ note, points }) => (
        <polygon
          key={note}
          points={points}
          data-note={note}
          className={pressed.get(note) ?? ""}
        />
      ))}
    </svg>
  );
}
