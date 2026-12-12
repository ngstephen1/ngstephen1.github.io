"use client";

import { useEffect, useRef } from "react";
import { deskGuitarLayout } from "./guitarPicking";
import useGuitarPicking from "./useGuitarPicking";

// Measured on the unstrung guitar photograph, in a 900 × 506 reference frame.
const bridgeX = 785;
function wireY(string, x) {
  const neck = 187 + string * 23.6;
  const pin = 175 + string * 28.6;
  return neck + ((pin - neck) * x) / bridgeX;
}

// Pin each wire at both ends and excite its first two modes at the pick.
// The desk projection and the close-up share this animation and note clock.
export function Wires({ notes, desk = false }) {
  const canvas = useRef(null);
  const live = useRef(notes);
  const repaint = useRef(null);
  useEffect(() => {
    live.current = notes;
    repaint.current?.();
  }, [notes]);
  useEffect(() => {
    const element = canvas.current;
    const [width, height] = desk ? [188, 560] : [900, 506];
    const context = element.getContext("2d");
    if (!context) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame;
    function paint(now) {
      frame = null;
      const ctx = context;
      ctx.setTransform(element.width / width, 0, 0, element.height / height, 0, 0);
      ctx.clearRect(0, 0, width, height);
      let vibrating = false;
      for (let string = 0; string < 6; string++) {
        const note = live.current.findLast(
          (n) => n.part === "guitar" && n.string === string,
        );
        const age = note ? Math.max(0, (now - note.born) / 1000) : Infinity;
        const pick = Math.min(0.96, Math.max(0.04, note?.along ?? 0.64));
        const energy = note ? note.strength * Math.exp(-4.8 * age) : 0;
        const amplitude = motion.matches ? 0 : energy * (desk ? 1.65 : 5.4) * (1 - string * 0.07);
        const shine = motion.matches ? (note ? 0.55 : 0) : Math.min(1, energy * 1.4);
        if (shine > 0.012 && !motion.matches) vibrating = true;
        if (desk && !note) continue;

        const { nut, bridge } = deskGuitarLayout;
        const ax = desk ? nut.x + string * nut.spacing : 0;
        const ay = desk ? nut.y - 128 : wireY(string, 0);
        const bx = desk ? bridge.x + string * bridge.spacing : bridgeX;
        const by = desk ? bridge.y - 128 : wireY(string, bridgeX);
        const oscillation = age * (67 + 3 * string);
        ctx.beginPath();
        for (let step = 0; step <= 64; step++) {
          const t = step / 64;
          const wave = amplitude > 0.02 ? amplitude * (
            Math.sin(Math.PI * t) * Math.sin(oscillation) +
            Math.cos(Math.PI * pick) * Math.sin(2 * Math.PI * t) * Math.sin(2 * oscillation) * 0.55
          ) : 0;
          const x = ax + (bx - ax) * t + (desk ? wave : 0);
          const y = ay + (by - ay) * t + (desk ? 0 : wave);
          if (step) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        const gauge = (desk ? 1.3 : 2.14) * (1 - string * 0.103);
        ctx.globalAlpha = desk ? Math.min(1, shine * 1.5) : 1;
        ctx.lineWidth = gauge + (desk ? 0.5 : 1.05);
        ctx.strokeStyle = "#301916c4";
        ctx.shadowColor = "#100813a1";
        ctx.shadowBlur = 2;
        ctx.shadowOffsetY = 2 + amplitude * 0.25;
        ctx.stroke();
        ctx.shadowOffsetY = 0;
        ctx.lineWidth = gauge;
        ctx.shadowColor = "#8bffdc";
        ctx.shadowBlur = 8 * shine;
        const sheen = ctx.createLinearGradient(ax, ay, bx, by);
        const metal = string < 3 ? "#c7a06b" : "#c6bdb8";
        const center = Math.min(0.97, pick + (motion.matches || !note ? 0 : Math.min(0.18, age * 0.4)));
        sheen.addColorStop(0, metal);
        sheen.addColorStop(Math.max(0, center - 0.21), string < 3 ? "#efce9d" : "#dbcdc7");
        sheen.addColorStop(center, shine > 0.02 ? "#dcfff3" : "#fff5e4");
        sheen.addColorStop(Math.min(1, center + 0.19), metal);
        sheen.addColorStop(1, "#9e815f");
        ctx.strokeStyle = sheen;
        ctx.stroke();
        ctx.shadowBlur = 0;
        if (!desk) {
          ctx.fillStyle = "#33221c";
          ctx.beginPath();
          ctx.arc(bx, by, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      if (vibrating) frame = requestAnimationFrame(paint);
    }
    function requestPaint() {
      if (frame == null) frame = requestAnimationFrame(paint);
    }
    function resize() {
      const { clientWidth: width, clientHeight: height } = element;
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
  }, [desk]);
  return <canvas className="guitar-wires" ref={canvas} aria-hidden="true" />;
}

export default function GuitarSoundboard({ duet, notes, frets }) {
  const board = useRef(null);
  const print = useRef(null);
  function locate(event) {
    const box = print.current.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 900;
    const y = ((event.clientY - box.top) / box.height) * 506;
    const spacing = wireY(1, x) - wireY(0, x);
    return {
      along: x / bridgeX,
      across: (y - wireY(0, x)) / spacing,
      bridge: x > 736 && x < 826 && y > 147 && y < 349,
    };
  }
  useGuitarPicking(board, { duet, frets, locate, bridgeStart: 736 / bridgeX });
  return (
    <div
      className="guitar-soundboard"
      tabIndex={0}
      role="group"
      aria-label="Guitar strings. Tap a string or sweep across the strings to strum. Keys 1 through 6 pick, and Space damps."
      ref={board}
    >
      <div className="guitar-print" ref={print}>
        <Wires notes={notes} />
      </div>
      <span className="guitar-stroke-hint" aria-hidden="true">
        Pick a string · Sweep to strum
      </span>
    </div>
  );
}
