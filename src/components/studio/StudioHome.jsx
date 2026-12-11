"use client";

import dynamic from "next/dynamic";
import { motion, useAnimationControls, useReducedMotion } from "motion/react";
import { Component, useCallback, useEffect, useState } from "react";
import DeskControls from "./DeskControls";
import PlayableKeys from "./PlayableKeys";
import StudioSearch from "./StudioSearch";
import useStudioMix from "./useStudioMix";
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

  const [octave, setOctave] = useState(0);
  useEffect(() => {
    const stage = document.querySelector(".studio-stage");
    const center = () => {
      stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) / 2;
    };
    center();
    window.addEventListener("resize", center);
    return () => window.removeEventListener("resize", center);
  }, []);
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
            <DeskControls mix={mix} octave={octave} setOctave={setOctave} />
            <PlayableKeys
              octave={octave}
              monitors={mix.monitors}
              volume={mix.volume}
              settle={settle}
            />
            <StudioSearch settle={settle} />
          </motion.div>
        </div>
        <div className="studio-scene-caption" aria-hidden="true">
          <i /> Stephen’s studio
        </div>
      </div>
      {mix.status === "error" && (
        <p className="studio-error" role="alert">
          Playback failed. Tap the headphones to retry.
        </p>
      )}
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
