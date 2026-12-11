"use client";

import dynamic from "next/dynamic";
import { motion, useAnimationControls, useReducedMotion } from "motion/react";
import { Component, useCallback, useEffect, useState } from "react";
import PlayableKeys from "./PlayableKeys";
import StudioSearch from "./StudioSearch";
import useStudioMix, { tracks } from "./useStudioMix";
import "./studio.css";

const StudioScene = dynamic(() => import("./StudioScene"), { ssr: false });

class SceneFallback extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function Headphones({ pause }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      aria-hidden="true"
    >
      {pause ? (
        <path d="M8 5v14m8-14v14" strokeWidth="3" />
      ) : (
        <>
          <path d="M3.5 15v-3a8.5 8.5 0 0 1 17 0v3" />
          <rect x="3" y="12" width="4.8" height="8" rx="2" />
          <rect x="16.2" y="12" width="4.8" height="8" rx="2" />
        </>
      )}
    </svg>
  );
}

export default function StudioHome() {
  const mix = useStudioMix();
  const reduced = useReducedMotion();
  const camera = useAnimationControls();
  const [ready, setReady] = useState(false);
  const [settled, setSettled] = useState(false);
  const [canRender, setCanRender] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const settle = useCallback(() => setSettled(true), []);

  useEffect(() => {
    // Defer the renderer until the first, fully functional HTML frame is painted.
    const frame = requestAnimationFrame(() => {
      if (!window.WebGL2RenderingContext) return;
      const probe = document.createElement("canvas");
      const context = probe.getContext("webgl2", {
        powerPreference: "low-power",
      });
      if (!context) return;
      context.getExtension("WEBGL_lose_context")?.loseContext();
      setCanRender(true);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    if (reduced || settled) {
      camera.set({ scale: 1 });
      return;
    }
    let visited = false;
    try {
      visited = sessionStorage.getItem("steegle-studio-seen") === "1";
    } catch {}
    if (visited) return;
    try {
      sessionStorage.setItem("steegle-studio-seen", "1");
    } catch {}
    camera.set({ scale: 1.48 });
    camera.start({
      scale: 1,
      transition: { duration: 1.45, ease: [0.19, 1, 0.22, 1] },
    });
  }, [camera, reduced, settled]);

  const playing = mix.status === "playing";
  const loading = mix.status === "loading";
  const buttonText = playing
    ? "Pause session"
    : loading
      ? "Cancel loading"
      : mix.status === "error"
        ? "Retry playback"
        : "Listen in headphones";

  return (
    <section
      className="studio-home"
      data-studio-renderer={ready ? "ready" : "poster"}
      aria-label="Stephen’s producer studio"
    >
      <div className="studio-stage">
        <div className="studio-frame">
          <motion.div className="studio-world" animate={camera}>
            <div className="studio-photo" aria-hidden="true" />
            {canRender && (
              <SceneFallback>
                <StudioScene mix={mix} reduced={reduced} onReady={onReady} />
              </SceneFallback>
            )}
            <PlayableKeys volume={mix.volume} settle={settle} />
            <StudioSearch settle={settle} />
          </motion.div>
        </div>
        <div className="studio-scene-caption" aria-hidden="true">
          <i /> Stephen’s studio
        </div>
      </div>
      <div className="studio-console" aria-label="Session mixer">
        <div className="studio-track">
          <div className="studio-record" aria-hidden="true">
            <i />
          </div>
          <div>
            <p className="studio-overline">27s instrumental loop</p>
            <h2>Kintsugi Hearts Dream</h2>
          </div>
        </div>
        <p className="studio-play-hint">
          Play the piano keys. Hold several for a chord, or slide across them.{" "}
          <span>Focus the piano to play with A–P.</span>
        </p>
        <details className="studio-mixer-details">
          <summary>Mixer controls</summary>
          <div className="studio-mixer-panel">
            <div className="studio-transport">
              <button
                className="studio-listen"
                id="studio-listen"
                type="button"
                onClick={mix.togglePlayback}
                aria-pressed={playing}
              >
                <Headphones pause={playing} />
                {buttonText}
              </button>
              <label className="studio-volume">
                Volume
                <input
                  type="range"
                  aria-label="Studio volume"
                  min="0"
                  max="100"
                  value={Math.round(mix.volume * 100)}
                  onChange={(e) => mix.setVolume(Number(e.target.value) / 100)}
                />
              </label>
            </div>
            <div
              className="studio-channels"
              role="group"
              aria-label="Instrument layers"
            >
              <p className="studio-overline">Mix the stems</p>
              <div>
                {tracks.map((track, i) => (
                  <button
                    type="button"
                    key={track}
                    data-channel={i}
                    aria-pressed={mix.channels[i]}
                    onClick={() => mix.toggleChannel(i)}
                  >
                    <i aria-hidden="true" />
                    {track}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </details>
        {mix.status === "error" && (
          <p className="studio-error" role="alert">
            The mix couldn’t load. Try playback again.
          </p>
        )}
      </div>
      <div className="studio-bio">
        <p>
          I’m looking for <strong>new grad roles in 2027</strong>. Top choices
          are AI Engineer, Software Engineer, and Data Scientist/Engineer.
        </p>
        <p>
          I also research how AI can listen and make music with people in real
          time.
        </p>
      </div>
    </section>
  );
}
