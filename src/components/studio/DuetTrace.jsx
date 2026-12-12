"use client";

import { useEffect, useRef } from "react";

// The score is driven by audible note events, never the speaker or surf bus.
// Keep a short tail after release, and stop requesting frames in silence.
const span = 5400;
const tail = 1550;
const colors = { keys: "#ffd493", guitar: "#90f6d6" };

export default function DuetTrace({ notes, enabled }) {
  const canvas = useRef(null);
  const history = useRef(new Map());
  const origin = useRef(null);

  useEffect(() => {
    const element = canvas.current;
    const pen = element.getContext("2d");
    if (!pen) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const score = history.current;
    const now = performance.now();
    const live = new Set();
    for (const note of notes) {
      if (!colors[note.part] || !(note.role === "player" || (enabled && note.role === "reply"))) continue;
      live.add(note.id);
      score.set(note.id, {
        ...note,
        end: note.duration == null ? Infinity : note.born + note.duration * 1000,
      });
    }
    for (const [id, event] of score) {
      if (!enabled && event.role === "reply") score.delete(id);
      else if (!live.has(id)) event.end = Math.min(event.end, now);
    }
    if (origin.current === null && score.size) {
      origin.current = Math.min(...Array.from(score.values(), n => n.born));
    }

    // Keep the beginning visible while later notes or the answer ring.
    const lastEnd = Math.max(-Infinity, ...Array.from(score.values(), n => n.end));
    let frame;
    function draw(time) {
      const w = element.width, h = element.height;
      pen.clearRect(0, 0, w, h);
      const start = Math.max(origin.current, time - span);
      const x = (ms) => w * (0.025 + (ms - start) / span * 0.95);
      const quiet = motion.matches;
      let moving = false;
      for (const [id, note] of score) {
        if (time > lastEnd + tail || note.end < start) {
          score.delete(id);
          continue;
        }
        const age = time - note.born;
        const level = (1 - Math.max(0, time - lastEnd) / tail) * (time < note.end ? 1 : 0.78);
        const key = note.part === "keys";
        const y = h * (key ? 0.29 : 0.72);
        const color = colors[note.part];
        pen.strokeStyle = pen.shadowColor = pen.fillStyle = color;
        pen.globalAlpha = quiet ? 1 : level;
        pen.shadowBlur = quiet ? 0 : h * 0.09;
        pen.lineWidth = Math.max(1.5, h * 0.026);
        pen.lineCap = "round";
        pen.beginPath();
        if (quiet) {
          if (!live.has(id)) {
            score.delete(id);
            continue;
          }
          const left = w * (0.1 + ((note.pitch % 24) / 24) * 0.8);
          pen.moveTo(left, y);
          pen.lineTo(left + w * 0.024, y);
        } else {
          moving = true;
          if (age < 0) continue;
          const duration = Math.min(age, note.end - note.born);
          const period = 102 * 2 ** ((60 - note.pitch) / 48);
          for (let t = Math.max(0, start - note.born); t <= duration; t += 4) {
            const attack = Math.min(1, t / 20);
            const release = Math.min(1, (duration - t) / 40);
            const envelope = (0.3 + 0.7 * Math.exp(-t / (key ? 330 : 480))) * attack * release;
            const wave = Math.sin(t * 2 * Math.PI / period);
            pen.lineTo(x(note.born + t), y - wave * envelope * note.strength * h * 0.245);
          }
        }
        pen.stroke();
        if (!quiet && time < note.end) {
          pen.beginPath();
          pen.arc(x(time), y, h * 0.035, 0, 2 * Math.PI);
          pen.fill();
        }
      }
      if (!score.size) origin.current = null;
      if (moving) frame = requestAnimationFrame(draw);
    }
    function resize() {
      cancelAnimationFrame(frame);
      const scale = Math.min(2, window.devicePixelRatio || 1);
      element.width = Math.round(element.clientWidth * scale);
      element.height = Math.round(element.clientHeight * scale);
      draw(performance.now());
    }
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    motion.addEventListener("change", resize);
    resize();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      motion.removeEventListener("change", resize);
    };
  }, [notes, enabled]);

  return <canvas ref={canvas} />;
}
