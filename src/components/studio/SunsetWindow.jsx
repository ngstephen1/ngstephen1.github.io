"use client";

import { useEffect, useState } from "react";

export default function SunsetWindow() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const update = () => setEnabled(motion.matches && !document.hidden);
    update();
    motion.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      motion.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  if (!enabled) return null;
  return (
    <video
      className="studio-sunset-window"
      src="/studio/sunset-window.mp4"
      autoPlay
      muted
      loop
      playsInline
      disablePictureInPicture
      onPlaying={event => event.currentTarget.dataset.playing = "true"}
      onError={event => delete event.currentTarget.dataset.playing}
      onPause={event => delete event.currentTarget.dataset.playing}
    />
  );
}
