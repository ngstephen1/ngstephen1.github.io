"use client";

import { useEffect, useRef } from "react";

function beatPhase(song, seconds) {
  const beats = song.beatTimes;
  let origin = song.beatOffset || 0;
  const period = 60 / song.tempo;
  if (beats) {
    const ms = seconds * 1000;
    const next = beats.findIndex(time => time > ms);
    if (next > 0) {
      return (ms - beats[next - 1]) / (beats[next] - beats[next - 1]);
    }
    origin = (next === 0 ? beats[0] : beats.at(-1)) / 1000;
  }
  const beat = (seconds - origin) / period;
  return beat - Math.floor(beat);
}

export default function StudioSignature({ playing, song, playbackTime }) {
  const caption = useRef(null);
  const note = useRef(null);
  useEffect(() => {
    if (!playing) return;
    const label = caption.current;
    const glyph = note.current;
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    let frame;
    function tick() {
      const { position, duration } = playbackTime();
      const advancing = duration > 0 && position < duration;
      label.toggleAttribute("data-beating", advancing);
      if (advancing) {
        const phase = beatPhase(song, position);
        // The note touches the letter on the beat and arcs up between beats.
        glyph.style.setProperty("--signature-hop", (4 * phase * (1 - phase)).toFixed(3));
      }
      frame = requestAnimationFrame(tick);
    }
    function rest() {
      cancelAnimationFrame(frame);
      label.removeAttribute("data-beating");
      glyph.style.removeProperty("--signature-hop");
    }
    function updateMotion() {
      rest();
      if (motion.matches) tick();
    }
    updateMotion();
    motion.addEventListener("change", updateMotion);
    return () => {
      motion.removeEventListener("change", updateMotion);
      rest();
    };
  }, [playing, playbackTime, song]);

  return (
    <div ref={caption} className="studio-scene-caption" aria-hidden="true">
      <span className="studio-signature-ink">Stephen’s Studio</span>
      <span ref={note} className="studio-signature-note">♪</span>
    </div>
  );
}
