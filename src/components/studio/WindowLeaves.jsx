"use client";

import { useEffect, useRef } from "react";

// Each 64 × 84 atlas cell holds one photographed blade. Pivots are where its
// stem meets the blade, in the window film's 504 × 352 coordinate system.
const blades = [
  { x: 346, y: 52, pivotX: 400, pivotY: 57, flex: 5.1, lag: 0.06 },
  { x: 387, y: 91, pivotX: 441, pivotY: 110, flex: 3.7, lag: 0.28 },
  { x: 395, y: 158, pivotX: 437, pivotY: 176, flex: 4.6, lag: 0.49 },
  { x: 338, y: 37, pivotX: 371, pivotY: 42, flex: 3.1, lag: 0.15 },
];

function breeze(seconds, duration) {
  // These harmonics follow the gusts in the window soundtrack and meet at the loop.
  const phase = 2 * Math.PI * seconds / duration;
  return (0.70 + 0.21 * Math.sin(2 * phase + 0.1)) * (
    0.58 * Math.sin(5 * phase - 0.5) +
    0.31 * Math.sin(9 * phase + 0.6) +
    0.16 * Math.sin(17 * phase - 0.3)
  );
}

export default function WindowLeaves({ video, open, active, onReady }) {
  const layer = useRef(null);
  const springs = useRef(null);

  useEffect(() => {
    const film = video.current;
    if (!active || !film || !(film.duration > 0)) return;
    const duration = film.duration;
    const elements = layer.current.querySelectorAll("g");
    springs.current ??= blades.map(() => ({ angle: 0, speed: 0 }));
    let last = performance.now();
    let frame;
    function sway(now) {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      let moving = false;
      blades.forEach(({ pivotX, pivotY, flex, lag }, i) => {
        const spring = springs.current[i];
        const target = open ? flex * breeze(film.currentTime - lag, duration) : 0;
        spring.speed += ((target - spring.angle) * (12 + i) - 2.6 * spring.speed) * dt;
        spring.angle += spring.speed * dt;
        if (!open && Math.abs(spring.angle) < 0.025 && Math.abs(spring.speed) < 0.07) {
          spring.angle = 0;
          spring.speed = 0;
        }
        moving ||= spring.angle !== 0 || spring.speed !== 0;
        elements[i].setAttribute("transform", `rotate(${spring.angle.toFixed(3)} ${pivotX} ${pivotY})`);
      });
      if (open || moving) frame = requestAnimationFrame(sway);
    }
    frame = requestAnimationFrame(sway);
    return () => cancelAnimationFrame(frame);
  }, [video, active, open]);

  return (
    <svg className="studio-window-leaves" ref={layer} viewBox="0 0 504 352" aria-hidden="true">
      <defs>
        <image id="studio-leaf-atlas" href="/studio/window-leaves.webp" width="128" height="168"
          onLoad={() => onReady(true)} onError={() => onReady(false)} />
      </defs>
      {blades.map(({ x, y }, i) => (
        <g key={x}>
          <svg x={x} y={y} width="64" height="84" overflow="hidden"
            viewBox={`${(i % 2) * 64} ${Math.floor(i / 2) * 84} 64 84`}>
            <use href="#studio-leaf-atlas" />
          </svg>
        </g>
      ))}
    </svg>
  );
}
