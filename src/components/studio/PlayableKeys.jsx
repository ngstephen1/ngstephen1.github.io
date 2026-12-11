"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { fitPitch } from "./duetMusic";

// Divisions between white keys in the 1672 × 941 desk photo, from left to right.
// At a black key, trace its back and tip (left/right), then the white seam below it.
const divisions = [
  { back: 499, front: 462 },
  { black: [523, 546, 503, 527], seam: 516, front: 507 },
  { black: [569, 592, 553, 577], seam: 559, front: 551 },
  { back: 618, front: 595 },
  { black: [641, 662, 630, 652], seam: 643, front: 639 },
  { black: [682, 704, 675, 697], seam: 685, front: 682 },
  { black: [724, 746, 720, 743], seam: 727, front: 725 },
  { back: 770, front: 769 },
  { black: [794, 816, 796, 820], seam: 811, front: 813 },
  { black: [839, 861, 846, 869], seam: 852, front: 856 },
  { back: 883, front: 900 },
  { black: [905, 927, 917, 940], seam: 935, front: 942 },
  { black: [947, 970, 962, 985], seam: 977, front: 986 },
  { black: [989, 1013, 1008, 1032], seam: 1018, front: 1029 },
  { back: 1035, front: 1073 },
  { black: [1061, 1088, 1087, 1110], seam: 1102, front: 1116 },
  { black: [1105, 1131, 1134, 1157], seam: 1143, front: 1159 },
  { back: 1148, front: 1201 },
  { black: [1169, 1198, 1204, 1226], seam: 1223, front: 1243 },
  { black: [1211, 1242, 1250, 1272], seam: 1265, front: 1286 },
  { back: 1265, front: 1329 },
];

function whiteEdge({ back, black, seam, front }, side) {
  const edge = black
    ? [`${black[side]},778`, `${black[side + 2]},814`, `${seam},814`]
    : [`${back},778`];
  return [...edge, `${front},836`, `${front},860`];
}

const naturals = [0, 2, 4, 5, 7, 9, 11];
const keys = [];
const sharps = [];
for (let i = 0; i < divisions.length - 1; i++) {
  const note = 48 + 12 * Math.floor(i / 7) + naturals[i % 7];
  const left = whiteEdge(divisions[i], 1);
  const right = whiteEdge(divisions[i + 1], 0);
  keys.push({
    note,
    points: [...left, ...right.reverse()].join(" "),
  });
  const black = divisions[i + 1].black;
  if (black) {
    const [backLeft, backRight, tipLeft, tipRight] = black;
    sharps.push({
      note: note + 1,
      points: `${backLeft},778 ${backRight},778 ${tipRight},814 ${tipLeft},814`,
    });
  }
}
const typingKeys = "AWSEDFTGYHUJKOLP";
const keyboardNotes = new Map(
  Array.from(typingKeys, (letter, i) => [`Key${letter}`, 60 + i]),
);
const noteNames = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
function keyLabel(note) {
  const name = noteNames[note % 12] + (Math.floor(note / 12) - 1);
  const letter = typingKeys[note - 60];
  return letter ? `${name} · ${letter} key` : name;
}
const allKeys = [...keys, ...sharps];
const keyClasses = {
  player: "sounding",
  reply: "answering",
  intro: "sounding intro-key",
};

export default function PlayableKeys({ duet, notes, settle, octave }) {
  const bed = useRef(null);
  const activePointers = useRef(new Set());
  useLayoutEffect(() => {
    const el = bed.current;
    el.pianoReady = true;
    const output = el.takePianoOutput?.();
    if (output) {
      duet.getSession(output);
      duet.performed = true;
    }
  }, [duet]);

  useEffect(() => {
    function keyDown(event) {
      const note = keyboardNotes.get(event.code);
      if (
        note == null || event.defaultPrevented || event.isComposing ||
        event.metaKey || event.ctrlKey || event.altKey || event.shiftKey
      ) return;
      const background =
        event.target === document.body || event.target === document.documentElement;
      if (event.target !== bed.current && !background) return;
      if (document.querySelector('dialog[open], [role="dialog"], [aria-expanded="true"]')) return;
      event.preventDefault();
      if (event.repeat) return;
      bed.current.focus({ preventScroll: true });
      settle();
      duet.keyDown(event.code, note, octave);
    }
    function keyUp(event) {
      if (keyboardNotes.has(event.code)) duet.finishKeyGesture(event.code);
    }
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    return () => {
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
    };
  }, [duet, octave, settle]);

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
    const n = target?.closest?.("[data-note]")?.dataset.note;
    return n == null ? null : Number(n);
  }
  function cancelPointer(e) {
    activePointers.current.delete(e.pointerId);
    duet.keyUp(e.pointerId);
  }
  return (
    <svg
      ref={bed}
      className="studio-keybed"
      viewBox="0 0 1672 941"
      tabIndex={0}
      role="group"
      aria-label="Playable piano. Click or tap a key, slide to play several, or use A W S E D F T G Y H U J K O L P on your keyboard."
      onBlur={() => duet.releaseTypingKeys()}
      onPointerDown={(e) => {
        const note = noteAt(e.target);
        if (note == null || e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.focus({ preventScroll: true });
        activePointers.current.add(e.pointerId);
        play(e.pointerId, note);
        e.target.closest("[data-note]").setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (activePointers.current.has(e.pointerId)) {
          const hit = document.elementFromPoint(e.clientX, e.clientY);
          play(e.pointerId, noteAt(hit));
        }
      }}
      onPointerUp={(e) => {
        if (activePointers.current.delete(e.pointerId)) {
          e.currentTarget.lastPianoRelease = e.timeStamp;
        }
        duet.finishKeyGesture(e.pointerId);
      }}
      onClick={(e) => {
        const note = noteAt(e.target);
        if (note == null) return;
        // WebKit can give the compatibility click a different pointer ID.
        const up = e.currentTarget.lastPianoRelease;
        delete e.currentTarget.lastPianoRelease;
        if (up != null && Math.abs(e.timeStamp - up) < 500) return;
        // Click-only activation also covers a press that spanned hydration.
        const tap = Symbol();
        e.currentTarget.focus({ preventScroll: true });
        play(tap, note);
        duet.finishKeyGesture(tap);
      }}
      onLostPointerCapture={cancelPointer}
      onPointerCancel={cancelPointer}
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
        >
          <title>{keyLabel(note)}</title>
        </polygon>
      ))}
    </svg>
  );
}
