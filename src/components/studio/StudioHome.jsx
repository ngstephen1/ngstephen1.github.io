"use client";

import dynamic from "next/dynamic";
import { motion, useAnimationControls, useReducedMotion } from "motion/react";
import { Component, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import GuitarView, { DeskGuitar, DuetSwitch } from "./GuitarView";
import useStudioDuet from "./useStudioDuet";
import DeskControls from "./DeskControls";
import PianoView from "./PianoView";
import PlayableKeys from "./PlayableKeys";
import SunsetWindow from "./SunsetWindow";
import StudioSignature from "./StudioSignature";
import StudioSearch from "./StudioSearch";
import useStudioMix from "./useStudioMix";
import "./studio.css";
import "./duet.css";
import "./piano.css";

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
  const studio = useRef(null);
  const backdrop = useRef(null);
  const mix = useStudioMix();
  const [duet, duetState] = useStudioDuet(mix);
  const { togglePlayback } = mix;
  useLayoutEffect(() => {
    if (studio.current.takeInstruments?.(duet)) togglePlayback();
  }, [duet, togglePlayback]);
  const [windowOpen, setWindowOpen] = useState(true);
  const [closeUp, setCloseUp] = useState(null);
  const returnTarget = useRef(null);
  const [guitarFingering, setGuitarFingering] = useState(null);
  const reduced = useReducedMotion();
  const entrance = useAnimationControls();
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
    if (reduced || settled || duet.performed) {
      entrance.set({ opacity: 1 });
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
    // Let the room brighten while the strings and keys stay under the pointer.
    entrance.set({ opacity: 0.88 });
    entrance.start({
      opacity: 1,
      transition: { duration: 1.45, ease: [0.19, 1, 0.22, 1] },
    });
  }, [entrance, duet, reduced, settled]);

  function approach(instrument) {
    settle();
    duet.beginPlaying();
    returnTarget.current = studio.current.querySelector(instrument === "guitar" ? ".desk-guitar" : ".piano-housing");
    setCloseUp(instrument);
  }
  function returnToDesk() {
    setCloseUp(null);
    returnTarget.current?.focus({ preventScroll: true });
  }
  const [octave, setOctave] = useState(0);
  return (
    <section
      ref={studio}
      className="studio-home"
      data-close-up={closeUp}
      data-studio-renderer={ready ? "ready" : "poster"}
      aria-label="Stephen’s producer studio"
    >
      <div
        className="studio-stage"
        onClick={(event) => {
          // A tap on the room can unlock sound. Equipment and navigation
          // handle their own gestures, including taking over the instruments.
          const control = event.target.closest(
            'button, a, input, dialog, [role="slider"], [data-note]',
          );
          if (!control) duet.intro?.enableSound();
        }}
      >
        <div className="studio-frame">
          <motion.div className="studio-world" animate={entrance}>
            <div className="studio-photo" ref={backdrop} aria-hidden="true">
              <SunsetWindow
                studio={studio}
                open={windowOpen}
                mix={mix}
                performing={duetState.notes.length > 0 || duetState.intro === "playing"}
              />
            </div>
            {canRender && (
              <SceneFallback>
                <StudioScene
                  backdrop={backdrop}
                  mix={mix}
                  performing={duetState.notes.length > 0}
                  paused={!!closeUp || duetState.notes.some(note => note.role === "player")}
                  reduced={reduced}
                  onReady={onReady}
                />
              </SceneFallback>
            )}
            <button
              type="button"
              className="studio-window-hit"
              aria-label={windowOpen ? "Close studio window" : "Open studio window"}
              title={windowOpen ? "Close studio window" : "Open studio window"}
              onClick={() => setWindowOpen(open => !open)}
            />
            <div className="studio-daylight" aria-hidden="true" />
            <div className="studio-reflection" aria-hidden="true" />
            <button
              type="button"
              className="piano-housing"
              tabIndex={0}
              aria-haspopup="dialog"
              aria-label="Move closer to the keyboard"
              title="Move closer to the keyboard"
              onClick={() => approach("keys")}
            />
            <DeskControls
              mix={mix}
              octave={octave}
              setOctave={setOctave}
              performanceNote={duetState.notes.at(-1)}
            />
            <PlayableKeys
              octave={octave}
              duet={duet}
              notes={duetState.notes}
              settle={settle}
            />
            <DeskGuitar
              duet={duet}
              frets={guitarFingering?.frets ?? duetState.chord.shape}
              notes={duetState.notes}
              onPickup={() => approach("guitar")}
            />
            <StudioSearch
              state={duetState}
              closeUp={closeUp}
              settle={() => {
                duet.releaseTypingKeys();
                settle();
                duet.stopIntro();
              }}
            />
          </motion.div>
        </div>
        {duetState.intro && (
          <div
            className="studio-intro-controls"
            role="group"
            aria-label="Last Christmas intro"
          >
            <span>Last Christmas</span>
            {duetState.intro === "waiting" && (
              <button
                type="button"
                onClick={() => duet.intro?.enableSound()}
                aria-label="Play the piano and guitar intro with sound"
              >
                Play intro
              </button>
            )}
            <button
              type="button"
              className="studio-intro-stop"
              aria-label="Stop intro"
              title="Stop intro"
              onClick={() => duet.stopIntro()}
            >
              ×
            </button>
          </div>
        )}
        <DuetSwitch enabled={duetState.enabled} onClick={() => duet.toggle()} />
        <StudioSignature
          song={mix.songs[mix.songIndex]}
          playing={mix.speakerPlaying}
          playbackTime={mix.playbackTime}
        />
      </div>
      {closeUp === "keys" && (
        <PianoView
          duet={duet}
          state={duetState}
          octave={octave}
          setOctave={setOctave}
          settle={settle}
          onClose={returnToDesk}
        />
      )}
      {closeUp === "guitar" && (
        <GuitarView
          duet={duet}
          state={duetState}
          fingering={guitarFingering}
          setFingering={setGuitarFingering}
          onClose={returnToDesk}
        />
      )}
      {duetState.error && !closeUp && (
        <p className="studio-error" role="alert">
          {duetState.error}
        </p>
      )}
      {mix.status === "error" && (
        <p className="studio-error" role="alert">
          Playback could not start. Tap the speaker to retry.
        </p>
      )}
    </section>
  );
}
