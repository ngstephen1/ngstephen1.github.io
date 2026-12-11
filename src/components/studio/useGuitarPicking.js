"use client";

import { useEffect, useRef } from "react";
import { limit, tuning } from "./duetMusic";

// Both views report distance along the strings (nut = 0, bridge = 1)
// and across them (low E = 0, high E = 5).
const onString = (along) => along >= 0 && along <= 1;

export default function useGuitarPicking({ duet, frets, locate, onBodyTap }) {
  const pointers = useRef(new Map());
  const skipBodyTap = useRef(false);
  useEffect(() => {
    const active = pointers.current;
    return () => {
      for (const stroke of active.values()) stroke.cancelled = true;
      active.clear();
    };
  }, []);

  function pick(stroke, string, strength) {
    const pitch = tuning[string] + stroke.frets[string];
    if (!duet.pluck(string, pitch, strength, stroke)) return;
    stroke.lastString = string;
    stroke.played = true;
    skipBodyTap.current = true;
  }

  function down(event) {
    if (event.button !== 0) return;
    const point = locate(event);
    if (!pointers.current.size) skipBodyTap.current = false;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    const stroke = {
      frets,
      clientX: event.clientX,
      clientY: event.clientY,
      time: event.timeStamp,
      travel: 0,
      lastString: null,
      muted: point.bridge,
    };
    pointers.current.set(event.pointerId, stroke);
    if (point.bridge) {
      duet.damp();
      return;
    }
    const string = Math.round(point.across);
    if (onString(point.along) && string >= 0 && string < tuning.length) {
      const strength =
        event.pointerType === "pen" ? 0.55 + event.pressure * 0.6 : 0.78;
      pick(stroke, string, strength);
    }
  }

  function move(event) {
    const stroke = pointers.current.get(event.pointerId);
    if (!stroke || stroke.muted) return;
    const travel = Math.hypot(
      event.clientX - stroke.clientX,
      event.clientY - stroke.clientY,
    );
    if (!travel) return;
    // Project both ends in the current frame, even during the opening camera move.
    const previous = locate(stroke);
    const point = locate(event);
    const delta = point.across - previous.across;
    const speed = travel / Math.max(1, event.timeStamp - stroke.time);
    stroke.travel += travel;
    if (stroke.travel > 7) skipBodyTap.current = true;
    if (delta) {
      const direction = Math.sign(delta);
      for (let i = 0; i < tuning.length; i++) {
        const string = direction > 0 ? i : tuning.length - 1 - i;
        // A quick swipe may cross several wires between pointer events.
        const t = (string - direction * 0.16 - previous.across) / delta;
        if (t <= 0 || t > 1 || string === stroke.lastString) continue;
        if (onString(previous.along + (point.along - previous.along) * t)) {
          pick(stroke, string, limit(0.52 + speed * 0.32, 0.52, 1.15));
        }
      }
    }
    if (!onString(point.along) || Math.abs(point.across - stroke.lastString) > 0.5)
      stroke.lastString = null;
    stroke.clientX = event.clientX;
    stroke.clientY = event.clientY;
    stroke.time = event.timeStamp;
  }

  function up(event) {
    const stroke = pointers.current.get(event.pointerId);
    if (!stroke) return;
    move(event);
    // A first touch can grant audio permission only when the finger lifts.
    if (stroke.played) duet.activate();
    pointers.current.delete(event.pointerId);
  }

  function cancel(event) {
    const stroke = pointers.current.get(event.pointerId);
    if (stroke) stroke.cancelled = true;
    pointers.current.delete(event.pointerId);
  }

  function clickBody(event) {
    if (event.detail === 0 || !skipBodyTap.current) onBodyTap();
  }

  return {
    onPointerDown: down,
    onPointerMove: move,
    onPointerUp: up,
    onPointerCancel: cancel,
    onLostPointerCapture: cancel,
    onClick: onBodyTap ? clickBody : undefined,
  };
}
