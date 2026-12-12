"use client";

import { memo, useEffect, useLayoutEffect, useRef } from "react";
import { bindPiano } from "./pianoPlaying";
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

// The detailed instrument has a more overhead perspective. Both views share
// the same layout function for the moving surfaces and fixed hit polygons.
function overhead(index) {
  const front = index * 50;
  const back = 20 + front * 0.96;
  const seam = back + (front - back) * 0.62;
  return divisions[index].black
    ? { front, seam, black: [back - 13, back + 13, seam - 14, seam + 14] }
    : { front, back };
}

function keyLayout(close) {
  const edges = close ? divisions.map((_, i) => overhead(i)) : divisions;
  const [rear, tip, lip, floor] = close ? [0, 126, 204, 230] : [778, 814, 836, 860];
  const naturals = [0, 2, 4, 5, 7, 9, 11];
  const white = [], black = [];
  function edge({ back, black, seam, front }, side) {
    return black
      ? [[black[side], rear], [black[2 + side], tip], [seam, tip], [front, lip]]
      : [[back, rear], [front, lip]];
  }
  function shape(note, left, right, sharp) {
    const join = sharp ? tip - (close ? 17 : 7) : lip;
    const bottom = sharp ? tip : floor;
    const x = left.at(-1)[0], y = right.at(-1)[0];
    const front = [[x, bottom], [y, bottom]];
    const outline = [...left, ...front, ...right.slice().reverse()];
    // The hidden shoulder continues underneath the neighbouring black key.
    const shoulder = (side) => side.length === 4
      ? [[(side[0][0] + side[2][0]) / 2, rear], side[2], side[3]]
      : [side[0], [side[1][0], join]];
    return {
      note, sharp, join, rear,
      face: [[x, join], ...front, [y, join]].join(" "),
      top: [...shoulder(left), ...shoulder(right).reverse()].join(" "),
      edge: [x, y],
      points: outline.join(" "),
    };
  }
  for (let i = 0; i < edges.length - 1; i++) {
    const note = 48 + 12 * Math.floor(i / 7) + naturals[i % 7];
    const a = edges[i], b = edges[i + 1];
    white.push(shape(note, edge(a, 1), edge(b, 0), false));
    if (b.black) {
      const [l, r, u, v] = b.black;
      black.push(shape(note + 1, [[l, rear], [u, tip]], [[r, rear], [v, tip]], true));
    }
  }
  return [...white, ...black];
}

const desk = keyLayout(false);
const overheadKeys = keyLayout(true);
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
// The reflections run from the felt at the back to the rounded front edge.
const materials = {
  ivory: ["#74605b", "#dfc7b6", "#f6e5d0", "#ebd7bf", "#ffedcf"],
  face: ["#d8bda5", "#c1a48a", "#b09788", "#988173", "#675146"],
  ebony: ["#0b090f", "#221f26", "#302938", "#17141b", "#51465b"],
  tip: ["#44394c", "#1a151b", "#0e0b0f", "#08070c", "#151118"],
  bevel: ["#7c492247", "#fff3d737", "#fff6df08", "#371c2266", "#271417a1"],
  gloss: ["#e7c8b976", "#e0cbff22", "#a99cc400", "#000000d9", "#1a111e"],
};
function Materials({ prefix }) {
  return (
    <defs>
      {Object.entries(materials).map(([name, colors]) => (
        <linearGradient id={prefix + name} key={name} x1="0" y1="0" x2={name === "bevel" || name === "gloss" ? 1 : 0} y2={name === "bevel" || name === "gloss" ? 0 : 1}>
          {colors.map((shade, i) => (
            <stop key={shade} stopColor={shade} offset={[0, 0.08, 0.57, 0.96, 1][i]} />
          ))}
        </linearGradient>
      ))}
    </defs>
  );
}

const KeySurface = memo(function KeySurface({ shape, close, role, prefix }) {
  const { sharp, top, face, join, rear, edge } = shape;
  const travel = sharp ? (close ? 8 : 4) : (close ? 12 : 6);
  const fill = (name) => "url(#" + prefix + name + ")";
  return (
    <g
      className={sharp ? "key-surface ebony" : "key-surface"}
      data-role={role}
      style={{
        "--hinge": rear + "px",
        "--travel": travel + "px",
        "--dip": 1 + travel / (join - rear),
      }}
    >
      <polygon className="key-cast" points={shape.points} />
      <polygon className="key-face" points={face} fill={fill(sharp ? "tip" : "face")} />
      <g className="key-top">
        <polygon points={top} fill={fill(sharp ? "ebony" : "ivory")} />
        {close && <polygon points={top} fill={fill(sharp ? "gloss" : "bevel")} />}
        <line x1={edge[0] + 1} x2={edge[1] - 1} y1={join} y2={join} />
        <polygon className="key-light" points={top} />
      </g>
    </g>
  );
});

export default function PlayableKeys({ duet, notes, settle, octave, bank = null }) {
  const close = bank !== null;
  const bed = useRef(null);
  // End each narrow bank on a white-key boundary, with no cropped sharps.
  const bankWidth = bank === 14 ? 300 : 350;
  const layout = !close ? desk : bank < 0 ? overheadKeys : overheadKeys.filter(
    key => key.edge[0] >= bank * 50 && key.edge[1] <= bank * 50 + bankWidth,
  );
  const prefix = close ? "close-" : "desk-";
  useLayoutEffect(() => {
    const element = bed.current;
    const player = {
      press(id, key, strength) {
        settle();
        duet.keyDown(id, Number(key.dataset.note), octave, strength);
      },
      lift: (id) => duet.finishKeyGesture(id),
      cancel: (id) => duet.keyUp(id),
    };
    element.pianoController ??= bindPiano(element, player);
    element.pianoController.configure(player);
  }, [duet, octave, settle]);
  useLayoutEffect(() => {
    const element = bed.current;
    return () => {
      element.pianoController?.dispose();
      delete element.pianoController;
    };
  }, []);

  useEffect(() => {
    function keyDown(event) {
      const note = keyboardNotes.get(event.code);
      if (
        note == null || event.defaultPrevented || event.isComposing ||
        event.metaKey || event.ctrlKey || event.altKey || event.shiftKey
      ) return;
      if (close) {
        if (!bed.current.closest("dialog[open]")?.contains(event.target)) return;
      } else {
        const background = event.target === document.body || event.target === document.documentElement;
        if (event.target !== bed.current && !background && !event.target.closest(".piano-housing")) return;
        if (document.querySelector('dialog[open], [role="dialog"], [aria-expanded="true"]')) return;
      }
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
    if (!close) window.addEventListener("keyup", keyUp);
    return () => {
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
    };
  }, [duet, octave, settle, close]);

  const pressed = new Map();
  for (const n of notes) {
    if (n.part === "keys" && !n.lifted) pressed.set(n.keyNote ?? fitPitch(n.pitch, 48, 81), n.role);
  }
  return (
    <svg
      ref={bed}
      className="studio-keybed"
      data-close={close || undefined}
      viewBox={close ? (bank < 0 ? "0 0 1000 230" : bank * 50 + " 0 " + bankWidth + " 230") : "0 0 1672 941"}
      preserveAspectRatio="none"
      tabIndex={0}
      role="group"
      aria-label="Playable piano. Click or tap a key, slide to play several, or use A W S E D F T G Y H U J K O L P on your keyboard."
    >
      <Materials prefix={prefix} />
      <g className="key-surfaces" aria-hidden="true">
        {layout.map((shape) => (
          <KeySurface key={shape.note} shape={shape} close={close} role={pressed.get(shape.note)} prefix={prefix} />
        ))}
      </g>
      {!close && <rect className="keybed-focus-light" aria-hidden="true" x="512" y="757" width="18" height="4" rx="2" />}
      {layout.map(({ note, points }) => (
        <polygon key={note} points={points} data-note={note} className={pressed.has(note) ? "sounding" : ""}>
          <title>{keyLabel(note)}</title>
        </polygon>
      ))}
    </svg>
  );
}
