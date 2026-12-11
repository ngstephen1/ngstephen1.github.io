"use client";

import { useRef, useState } from "react";
import { tracks } from "./useStudioMix";

function place(x, y, w, h) {
  return {
    left: (x / 1672) * 100 + "%",
    top: (y / 941) * 100 + "%",
    width: (w / 1672) * 100 + "%",
    height: (h / 941) * 100 + "%",
  };
}

function Dial({ label, x, y, size, value, change }) {
  const drag = useRef(null);
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(100 * value)}
      className="desk-dial"
      style={place(x - size / 2, y - size / 2, size, size)}
      title={label + " · Drag up or down"}
      onPointerDown={(e) => {
        drag.current = [e.clientY, value];
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (drag.current)
          change(
            Math.max(
              0,
              Math.min(1, drag.current[1] + (drag.current[0] - e.clientY) / 95),
            ),
          );
      }}
      onLostPointerCapture={() => (drag.current = null)}
      onKeyDown={(e) => {
        const delta = {
          ArrowUp: 0.05,
          ArrowRight: 0.05,
          ArrowDown: -0.05,
          ArrowLeft: -0.05,
        }[e.key];
        if (delta) {
          e.preventDefault();
          change(Math.max(0, Math.min(1, value + delta)));
        }
      }}
    >
      <i style={{ transform: "rotate(" + (value - 0.5) * 260 + "deg)" }} />
    </div>
  );
}

export default function DeskControls({ mix, setOctave, octave }) {
  const [dim, setDim] = useState(false);
  function target(label, x, y, w, h, act, on, id) {
    return (
      <button
        type="button"
        key={x + "-" + y}
        id={id}
        className="desk-target"
        style={place(x, y, w, h)}
        aria-label={label}
        title={label}
        aria-pressed={on}
        onClick={act}
      />
    );
  }
  const playback =
    mix.status === "playing"
      ? "Pause Kintsugi Hearts Dream"
      : mix.status === "loading"
        ? "Cancel loading"
        : "Play Kintsugi Hearts Dream";
  return (
    <>
      {dim && <div className="desk-lamp-shade" />}
      {target("Desk lamp", 1466, 202, 169, 168, () => setDim((v) => !v), !dim)}
      {[245, 1226].map((x, i) =>
        target(
          (i ? "Right" : "Left") + " monitor output",
          x,
          304,
          196,
          251,
          () => mix.toggleMonitor(i),
          mix.monitors[i],
        ),
      )}
      {target(
        playback,
        1330,
        640,
        288,
        153,
        mix.togglePlayback,
        mix.status === "playing",
        "studio-listen",
      )}
      {mix.levels.map((v, i) => (
        <Dial
          key={i}
          label={
            i < 4
              ? tracks[i] + " level"
              : ["Low EQ", "Mid EQ", "High EQ"][i - 4]
          }
          x={[652, 700, 747, 800, 840, 891, 935][i]}
          y={721}
          size={35}
          value={v}
          change={(val) => mix.adjustLevel(i, val)}
        />
      ))}
      <Dial
        label="Master volume"
        x={1231}
        y={655}
        size={42}
        value={mix.volume}
        change={mix.setVolume}
      />
      {tracks.map((name, i) =>
        target(
          name + " stem",
          1000 + i * 49,
          733,
          45,
          24,
          () => mix.toggleChannel(i),
          mix.channels[i],
        ),
      )}
      {tracks.map((name, i) =>
        target(
          "Isolate " + name,
          990 + i * 49,
          708,
          45,
          24,
          () => {
            const solo =
              mix.channels[i] && mix.channels.filter(Boolean).length === 1;
            tracks.forEach((_, j) => {
              if (mix.channels[j] !== (solo || j === i)) mix.toggleChannel(j);
            });
            if (mix.status === "paused") mix.togglePlayback();
          },
          mix.channels[i] && mix.channels.filter(Boolean).length === 1,
        ),
      )}
      {target("Restore all stems", 1187, 708, 45, 24, () =>
        mix.channels.forEach((on, i) => {
          if (!on) mix.toggleChannel(i);
        }),
      )}
      {target(playback, 1197, 733, 45, 24, mix.togglePlayback)}
      {target("Octave down", 516, 713, 43, 20, () =>
        setOctave((n) => Math.max(-2, n - 1)),
      )}
      {target("Octave up", 562, 713, 43, 20, () =>
        setOctave((n) => Math.min(2, n + 1)),
      )}
      {target(
        "Reset octave",
        510,
        735,
        43,
        21,
        () => setOctave(0),
        octave === 0,
      )}
      {target("Play or pause loop", 556, 735, 43, 21, mix.togglePlayback)}
    </>
  );
}
