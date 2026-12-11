"use client";

import { useEffect, useRef, useState } from "react";
import useWindowSound from "./useWindowSound";

export default function SunsetWindow({ studio, open, mix, performing }) {
  const video = useRef(null);
  const [motion, setMotion] = useState(false);
  const [visible, setVisible] = useState(false);
  useWindowSound({ studio, video, visible, motion, open, mix, performing });
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const update = () => {
      setMotion(preference.matches);
      setVisible(!document.hidden);
    };
    update();
    preference.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      preference.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  return (
    <>
      {motion && visible && (
        <video
          ref={video}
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
      )}
      <div className="studio-window-glazing" data-open={open}>
        <div className="studio-window-track">
          <div className="studio-window-sash" />
        </div>
      </div>
    </>
  );
}
