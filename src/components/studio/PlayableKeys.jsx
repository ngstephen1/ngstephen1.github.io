"use client";

import { useEffect, useRef, useState } from "react";

import { monitorOutput } from "./monitorOutput";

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

export default function PlayableKeys({ volume, settle, monitors, octave }) {
  const audio = useRef(null);
  const voices = useRef(new Map());
  const [held, setHeld] = useState([]);
  const latestVolume = useRef(volume);
  useEffect(() => {
    latestVolume.current = volume;
    if (audio.current)
      audio.current.master.gain.setTargetAtTime(
        volume * 0.3,
        audio.current.ctx.currentTime,
        0.02,
      );
  }, [volume]);

  useEffect(() => {
    audio.current?.outputs.forEach((g, i) =>
      g.gain.setTargetAtTime(
        Number(monitors[i]),
        audio.current.ctx.currentTime,
        0.012,
      ),
    );
  }, [monitors]);
  function release(id) {
    const voice = voices.current.get(id);
    if (!voice) return;
    voices.current.delete(id);
    const now = voice.ctx.currentTime;
    if (voice.env.gain.cancelAndHoldAtTime)
      voice.env.gain.cancelAndHoldAtTime(now);
    else voice.env.gain.cancelScheduledValues(now);
    voice.env.gain.setTargetAtTime(0, now, 0.065);
    voice.osc.stop(now + 0.45);
    setHeld(
      [...voices.current.values()].map((v) => (v.string ? -v.note : v.note)),
    );
  }
  function play(id, note, string = false) {
    if (
      voices.current.get(id)?.note === note &&
      voices.current.get(id)?.string === string
    )
      return;
    release(id);
    if (note == null) return;
    settle();
    if (!audio.current) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      const ctx = new Audio(),
        master = ctx.createGain(),
        compressor = ctx.createDynamicsCompressor();
      master.gain.value = latestVolume.current * 0.3;
      master.connect(compressor);
      const outputs = monitorOutput(ctx, compressor, monitors);
      const wave = ctx.createPeriodicWave(
        new Float32Array(7),
        new Float32Array([0, 1, 0.32, 0.18, 0.09, 0.04, 0.015]),
      );
      audio.current = { ctx, master, wave, outputs };
    }
    const { ctx, master, wave } = audio.current;
    ctx.resume().catch(() => {});
    const osc = ctx.createOscillator(),
      env = ctx.createGain(),
      now = ctx.currentTime;
    if (string) osc.type = "triangle";
    else osc.setPeriodicWave(wave);
    osc.frequency.value =
      440 * 2 ** ((note + (string ? 0 : 12 * octave) - 69) / 12);
    env.gain.setValueAtTime(0, now);
    env.gain.linearRampToValueAtTime(0.85, now + 0.009);
    env.gain.setTargetAtTime(
      string ? 0 : 0.26,
      now + 0.01,
      string ? 0.22 : 0.31,
    );
    osc.connect(env);
    env.connect(master);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
    };
    voices.current.set(id, { ctx, osc, env, note, string });
    osc.start();
    setHeld(
      [...voices.current.values()].map((v) => (v.string ? -v.note : v.note)),
    );
  }
  useEffect(() => {
    const silence = () => {
      for (const id of voices.current.keys()) release(id);
    };
    const hidden = () => {
      if (document.hidden) silence();
    };
    window.addEventListener("blur", silence);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("blur", silence);
      document.removeEventListener("visibilitychange", hidden);
      silence();
      audio.current?.ctx.close().catch(() => {});
      audio.current = null;
    };
  }, []);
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
      onBlur={() => {
        for (const id of voices.current.keys()) release(id);
      }}
      onKeyDown={(e) => {
        const i = keyMap.indexOf(e.key.toLowerCase());
        if (i < 0 || e.ctrlKey || e.metaKey || e.altKey) return;
        e.preventDefault();
        if (!e.repeat) play(e.code, 60 + i);
      }}
      onKeyUp={(e) => release(e.code)}
      onPointerDown={(e) => {
        const note = noteAt(e.target);
        if (note == null) return;
        e.preventDefault();
        e.currentTarget.focus({ preventScroll: true });
        e.currentTarget.setPointerCapture(e.pointerId);
        play(e.pointerId, note, e.target.hasAttribute("data-string"));
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          const hit = document.elementFromPoint(e.clientX, e.clientY);
          play(e.pointerId, noteAt(hit), !!hit?.hasAttribute("data-string"));
        }
      }}
      onPointerUp={(e) => release(e.pointerId)}
      onLostPointerCapture={(e) => release(e.pointerId)}
      onPointerCancel={(e) => release(e.pointerId)}
    >
      <defs>
        <pattern
          id="pressed-key-surface"
          width="1672"
          height="941"
          patternUnits="userSpaceOnUse"
        >
          <image
            href="/studio/producer-desk.webp"
            y="3"
            width="1672"
            height="941"
          />
        </pattern>
      </defs>
      {[40, 45, 50, 55, 59, 64].map((note, i) => (
        <polygon
          key={"string" + i}
          data-string={i}
          data-note={note}
          aria-label={"Guitar string " + (i + 1)}
          points={`${44 + i * 9},435 ${53 + i * 9},435 ${47 + i * 9},576 ${38 + i * 9},576`}
          className={held.includes(-note) ? "sounding" : ""}
        />
      ))}
      {allKeys.map(({ note, points }) => (
        <polygon
          key={note}
          points={points}
          data-note={note}
          className={held.includes(note) ? "sounding" : ""}
        />
      ))}
    </svg>
  );
}
