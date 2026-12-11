"use client";

import { useEffect, useRef } from "react";
import { limit, tuning } from "./duetMusic";

// Measured on the unstrung guitar photograph, in a 900 × 506 reference frame.
const bridgeX = 785;
function wireY(string, x) {
  const neck = 187 + string * 23.6;
  const pin = 175 + string * 28.6;
  return neck + ((pin - neck) * x) / bridgeX;
}

function Wires({ notes }) {
  const canvas = useRef(null);
  const live = useRef(notes);
  const repaint = useRef(null);
  useEffect(() => {
    live.current = notes;
    repaint.current?.();
  }, [notes]);
  useEffect(() => {
    const element = canvas.current;
    const context = element.getContext("2d");
    if (!context) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame;
    function paint(now) {
      frame = null;
      const ctx = context;
      ctx.setTransform(element.width / 900, 0, 0, element.height / 506, 0, 0);
      ctx.clearRect(0, 0, 900, 506);
      let vibrating = false;
      for (let string = 0; string < 6; string++) {
        const note = live.current.findLast(
          (n) => n.part === "guitar" && n.string === string,
        );
        const age = note ? Math.max(0, (now - note.born) / 1000) : Infinity;
        const amplitude =
          note && !motion.matches
            ? 4 * note.strength * Math.exp(-4.6 * age)
            : 0;
        if (amplitude > 0.07) vibrating = true;
        ctx.beginPath();
        for (let step = 0; step <= 100; step++) {
          const t = step / 100;
          const wave =
            amplitude > 0.07
              ? amplitude *
                Math.sin(Math.PI * t) *
                Math.sin(3 * Math.PI * t - age * 78)
              : 0;
          const x = bridgeX * t,
            y = wireY(string, x) + wave;
          if (step) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        const gauge = 2.05 - string * 0.21;
        ctx.lineWidth = gauge + 1.15;
        ctx.strokeStyle = "#3a241cc9";
        ctx.shadowColor = "#130b0b";
        ctx.shadowBlur = 1.8;
        ctx.shadowOffsetY = 2;
        ctx.stroke();
        ctx.shadowOffsetY = 0;
        ctx.lineWidth = gauge;
        ctx.shadowColor = note
          ? note.role === "reply"
            ? "#82e2d1"
            : "#ffcb86"
          : "transparent";
        ctx.shadowBlur = note ? 7 : 0;
        ctx.strokeStyle = note
          ? note.role === "reply"
            ? "#b1ffed"
            : "#ffe3a6"
          : string < 3
            ? "#d8ad77"
            : "#d4cbc0";
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#33221c";
        ctx.beginPath();
        ctx.arc(bridgeX, wireY(string, bridgeX), 3, 0, Math.PI * 2);
        ctx.fill();
      }
      if (vibrating) frame = requestAnimationFrame(paint);
    }
    function requestPaint() {
      if (frame == null) frame = requestAnimationFrame(paint);
    }
    function resize() {
      const { width, height } = element.getBoundingClientRect();
      const scale = Math.min(
        window.devicePixelRatio || 1,
        2,
        2200 / Math.max(1, width),
      );
      element.width = Math.max(1, Math.round(width * scale));
      element.height = Math.max(1, Math.round(height * scale));
      requestPaint();
    }
    repaint.current = requestPaint;
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    motion.addEventListener("change", requestPaint);
    resize();
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", requestPaint);
      cancelAnimationFrame(frame);
      repaint.current = null;
    };
  }, []);
  return <canvas className="guitar-wires" ref={canvas} aria-hidden="true" />;
}

export default function GuitarSoundboard({ duet, notes, frets }) {
  const print = useRef(null);
  const pointers = useRef(new Map());
  function where(event) {
    const box = print.current.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 900;
    const y = ((event.clientY - box.top) / box.height) * 506;
    const spacing = wireY(1, x) - wireY(0, x);
    return {
      lane: limit(Math.round((y - wireY(0, x)) / spacing), 0, 5),
      bridge: x > 736 && x < 826 && y > 147 && y < 349,
    };
  }
  function pick(string, strength, delay = 0) {
    duet.pluck(string, tuning[string] + frets[string], strength, delay);
  }
  function start(event) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    const hit = where(event);
    pointers.current.set(event.pointerId, {
      ...hit,
      y: event.clientY,
      time: event.timeStamp,
    });
    if (hit.bridge) duet.damp();
    else
      pick(
        hit.lane,
        event.pointerType === "pen" ? 0.55 + event.pressure * 0.6 : 0.78,
      );
  }
  function sweep(event) {
    const last = pointers.current.get(event.pointerId);
    if (!last || last.bridge) return;
    const { lane } = where(event);
    if (lane === last.lane) return;
    const speed =
      Math.abs(event.clientY - last.y) /
      Math.max(1, event.timeStamp - last.time);
    const strength = limit(0.52 + speed * 0.32, 0.52, 1.15);
    const direction = Math.sign(lane - last.lane);
    // A browser may deliver the whole sweep in one pointer event.
    for (let n = 1; n <= Math.abs(lane - last.lane); n++) {
      pick(last.lane + direction * n, strength, (n - 1) * 0.005);
    }
    pointers.current.set(event.pointerId, {
      lane,
      time: event.timeStamp,
      y: event.clientY,
    });
  }
  return (
    <div
      className="guitar-soundboard"
      tabIndex={0}
      role="group"
      aria-label="Guitar strings. Sweep to strum, press 1 through 6 to pick, or Space to damp."
      onPointerDown={start}
      onPointerMove={sweep}
      onLostPointerCapture={(e) => pointers.current.delete(e.pointerId)}
      onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
      onPointerUp={(e) => pointers.current.delete(e.pointerId)}
    >
      <div className="guitar-print" ref={print}>
        <Wires notes={notes} />
      </div>
      <span className="guitar-stroke-hint" aria-hidden="true">
        ↕ &nbsp; Sweep the strings
      </span>
    </div>
  );
}
