"use client";

import { useEffect, useRef, useState } from "react";
import PlayableKeys from "./PlayableKeys";
import { DuetSwitch } from "./GuitarView";
import { noteName } from "./duetMusic";

const ranges = [0, 7, 14];

export default function PianoView({ duet, state, octave, setOctave, settle, onClose }) {
  const dialog = useRef(null);
  const [compact, setCompact] = useState(false);
  const [range, setRange] = useState(1);
  const last = state.notes.findLast(n => n.part === "keys" && !n.lifted);
  const resting = compact ? noteName(48 + 12 * (octave + range)) : "—";
  const answer = state.notes.some(n => n.role === "reply" && n.part === "guitar");
  useEffect(() => {
    const element = dialog.current;
    const narrow = matchMedia("(max-width: 760px)");
    const change = () => setCompact(narrow.matches);
    change();
    narrow.addEventListener("change", change);
    element.showModal();
    element.querySelector(".studio-keybed").focus({ preventScroll: true });
    return () => {
      narrow.removeEventListener("change", change);
      element.close();
    };
  }, []);
  function back() {
    dialog.current.querySelector(".studio-keybed").pianoController?.returnToDesk();
    dialog.current.close();
    onClose();
  }
  return (
    <dialog
      ref={dialog}
      className="guitar-dialog piano-dialog"
      aria-labelledby="piano-title"
      onCancel={e => { e.preventDefault(); back(); }}
      onClick={e => { if (e.target === e.currentTarget) back(); }}
    >
      <div className="guitar-deck">
        <header className="guitar-header">
          <div>
            <button type="button" tabIndex={0} className="guitar-return" onClick={back}>← Back to desk</button>
            <h2 id="piano-title">Studio <em>keys</em></h2>
          </div>
          <DuetSwitch enabled={state.enabled} onClick={() => duet.toggle()} />
        </header>
        <div className="piano-case" data-answer={answer}>
          <div className="piano-rail">
            <div role="group" aria-label="Octave">
              <button type="button" aria-label="Octave down" disabled={octave <= -2} onClick={() => setOctave(octave - 1)}>−</button>
              <button type="button" aria-label="Reset octave" onClick={() => setOctave(0)}>Oct {octave > 0 ? "+" : ""}{octave}</button>
              <button type="button" aria-label="Octave up" disabled={octave >= 2} onClick={() => setOctave(octave + 1)}>+</button>
            </div>
            <span className="piano-pitch">{last ? noteName(last.pitch) : answer ? "Guitar" : resting}</span>
            {compact && (
              <div role="group" aria-label="Key range">
                <button type="button" aria-label="Lower keys" disabled={range === 0} onClick={() => setRange(range - 1)}>‹</button>
                <button type="button" aria-label="Higher keys" disabled={range === 2} onClick={() => setRange(range + 1)}>›</button>
              </div>
            )}
          </div>
          <div className="piano-manual">
            <PlayableKeys duet={duet} notes={state.notes} settle={settle} octave={octave} bank={compact ? ranges[range] : -1} />
          </div>
        </div>
        <p className="piano-tip">Play near the back for a softer note. Play near the front for a brighter attack.</p>
        {state.error && <p role="alert">{state.error}</p>}
      </div>
    </dialog>
  );
}
