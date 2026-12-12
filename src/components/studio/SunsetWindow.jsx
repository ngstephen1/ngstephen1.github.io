"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import WindowLeaves from "./WindowLeaves";
import useWindowSound from "./useWindowSound";

export default function SunsetWindow({ studio, open, mix, performing }) {
  const video = useRef(null);
  const [motion, setMotion] = useState(false);
  const [visible, setVisible] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [detailsReady, setDetailsReady] = useState(false);
  const [leavesReady, setLeavesReady] = useState(false);
  const showWindow = motion && visible && playing && detailsReady && leavesReady;
  useWindowSound({ studio, video, visible, motion, open, mix, performing });
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const update = () => {
      setMotion(preference.matches);
      setVisible(!document.hidden);
      if (document.hidden || !preference.matches) {
        setPlaying(false);
        setDetailsReady(false);
        setLeavesReady(false);
      }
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
        <>
          <video
            ref={video}
            className="studio-sunset-window"
            src="/studio/sunset-window.mp4"
            data-playing={showWindow || undefined}
            autoPlay
            muted
            loop
            playsInline
            disablePictureInPicture
            onPlaying={() => setPlaying(true)}
            onError={() => setPlaying(false)}
            onPause={() => setPlaying(false)}
          />
          {/* A lossless foreground keeps the pegs and thin stems clear of video compression. */}
          <Image
            className="studio-window-details"
            src="/studio/window-details.webp"
            width={504}
            height={352}
            alt=""
            draggable={false}
            loading="eager"
            onLoad={() => setDetailsReady(true)}
            onError={() => setDetailsReady(false)}
          />
        </>
      )}
      <div className="studio-window-glazing" data-open={open}>
        <div className="studio-window-track">
          <div className="studio-window-sash" />
        </div>
      </div>
      {motion && visible && (
        <WindowLeaves video={video} open={open} active={showWindow} onReady={setLeavesReady} />
      )}
    </>
  );
}
