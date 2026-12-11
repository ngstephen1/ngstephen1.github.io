"use client";

import { useEffect, useRef } from "react";

let api;
function loadPlayer() {
  if (!api) api = new Promise((resolve, reject) => {
    window.onSpotifyIframeApiReady = resolve;
    const script = document.createElement("script");
    script.src = "https://open.spotify.com/embed/iframe-api/v1";
    script.onerror = () => {
      script.remove();
      api = null;
      reject(new Error("Spotify unavailable"));
    };
    document.head.appendChild(script);
  });
  return api;
}

export default function SpotifyTrack({ id, controller, pending, clock, onStatus }) {
  const container = useRef(null);
  useEffect(() => {
    let disposed = false;
    let player;
    const slot = document.createElement("div");
    container.current.replaceChildren(slot);
    loadPlayer().then((sdk) => {
      if (disposed) return;
      sdk.createController(slot, { uri: "spotify:track:" + id, height: 80, width: "100%" }, (next) => {
        if (disposed) { next.destroy(); return; }
        // A first speaker click can arrive while the controls dialog is closed.
        const frame = container.current.querySelector("iframe");
        if (frame) frame.loading = "eager";
        player = next;
        next.addListener("ready", () => {
          if (disposed) return;
          controller.current = next;
          if (pending.current === id) next.play();
        });
        next.addListener("playback_update", ({ data }) => {
          if (disposed) return;
          // Interpolate between player updates and re-anchor on seeks and resumes.
          clock.current = data.isPaused || data.isBuffering ? null : {
            id, origin: performance.now() - data.position, duration: data.duration,
          };
          if (data.isBuffering) return;
          if (pending.current === id) {
            if (data.isPaused || !(data.position > 0)) return;
            pending.current = null;
          }
          onStatus(data.isPaused ? "paused" : "playing");
        });
      });
    }).catch(() => { if (!disposed && pending.current === id) { pending.current = null; onStatus("error"); } });
    return () => {
      disposed = true;
      clock.current = null;
      if (controller.current === player) controller.current = null;
      player?.destroy();
    };
  }, [id, controller, pending, clock, onStatus]);
  return <div>
    <div ref={container} />
    <a className="underline" href={`https://open.spotify.com/track/${id}`} target="_blank" rel="noreferrer">Listen on Spotify ↗</a>
  </div>;
}
