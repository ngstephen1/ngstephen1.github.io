"use client";

import { useEffect, useRef, useState } from "react";
import { limit, noteName, stringNames, tuning } from "./duetMusic";
import GuitarSoundboard from "./GuitarSoundboard";
import useGuitarPicking from "./useGuitarPicking";

const opens = tuning.map(() => 0);
const octaves = Array.from({ length: 12 }, (_, i) => i);
const black = new Set([1, 3, 6, 8, 10]);

// Endpoints on the upright desk photograph, from the nut to the bridge pins.
const nutY = 208;
const bridgeY = 575;
const deskStrings = tuning.map((_, i) => {
  const nutX = 86 + 4.5 * i;
  const bridgeX = 41 + 6.5 * i;
  return {
    nutX,
    bridgeX,
    style: {
      left: `${nutX / 188 * 100}%`,
      top: `${(nutY - 128) / 560 * 100}%`,
      height: `${Math.hypot(nutX - bridgeX, bridgeY - nutY) / 560 * 100}%`,
      rotate: `${Math.atan2(nutX - bridgeX, bridgeY - nutY)}rad`,
    },
  };
});

export function DuetSwitch({ enabled, onClick }) {
  return (
    <button
      type="button"
      className="duet-switch"
      aria-label="Studio duet"
      aria-pressed={enabled}
      title="Play a phrase, then pause for the other instrument to answer. Switch off to play solo."
      onClick={onClick}
    >
      <i aria-hidden="true" /> Duet {enabled ? "on" : "off"}
    </button>
  );
}

export function DeskGuitar({ duet, frets, notes, onPickup }) {
  const face = useRef(null);
  function locate(event) {
    const { x, y } = new DOMPoint(event.clientX, event.clientY)
      .matrixTransform(face.current.getScreenCTM().inverse());
    const along = (y - nutY) / (bridgeY - nutY);
    const stringX = ({ nutX, bridgeX }) => nutX + (bridgeX - nutX) * along;
    const low = stringX(deskStrings[0]);
    const spacing = stringX(deskStrings[1]) - low;
    return { along, across: (x - low) / spacing };
  }
  const picking = useGuitarPicking({ duet, frets, locate, onBodyTap: onPickup });
  useEffect(() => {
    const path = face.current;
    const guitar = path.closest("button");
    const stage = path.closest(".studio-stage");
    // Sample the visible silhouette once, in the photograph's coordinates.
    const reach = 135;
    const length = path.getTotalLength();
    const edge = Array.from({ length: 80 }, (_, i) =>
      path.getPointAtLength((i / 80) * length),
    );
    function clear() {
      guitar.style.removeProperty("--guitar-proximity");
    }
    function approach(event) {
      if (event.pointerType === "touch") return clear();
      const matrix = path.getScreenCTM();
      if (!matrix) return;
      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
        matrix.inverse(),
      );
      const distance = path.isPointInFill(point)
        ? 0
        : Math.min(...edge.map((p) => Math.hypot(point.x - p.x, point.y - p.y)));
      if (distance >= reach) return clear();
      const light = (1 - distance / reach).toFixed(2);
      guitar.style.setProperty("--guitar-proximity", light);
    }
    stage.addEventListener("pointermove", approach, { passive: true });
    stage.addEventListener("pointerleave", clear);
    window.addEventListener("blur", clear);
    return () => {
      stage.removeEventListener("pointermove", approach);
      stage.removeEventListener("pointerleave", clear);
      window.removeEventListener("blur", clear);
    };
  }, []);

  return (
    <button
      type="button"
      className="desk-guitar"
      aria-label="Pick up the acoustic guitar"
      aria-describedby="desk-guitar-help"
      aria-haspopup="dialog"
      {...picking}
    >
      <span id="desk-guitar-help" className="sr-only">
        Pick or strum the strings here. Tap the wood for a close-up.
      </span>
      <span className="desk-guitar-surface" aria-hidden="true">
        <svg viewBox="0 128 188 560" focusable="false">
          <defs>
            <linearGradient id="guitar-window-light" x1="0" y1="0" x2="1" y2="0.7">
              <stop stopColor="#fff0c4" />
              <stop offset=".36" stopColor="#f7c88f" stopOpacity=".75" />
              <stop offset=".72" stopColor="#df9756" stopOpacity=".32" />
              <stop offset="1" stopColor="#ffe1a2" />
            </linearGradient>
          </defs>
          <path
            ref={face}
            className="desk-guitar-wood"
            fill="url(#guitar-window-light)"
            fillOpacity=".16"
            d="M0 682 V512 Q12 492 9 462 Q5 405 62 388 L85 209 L84 192
               L96 141 L117 134 L139 138 L125 193 Q124 199 111 208 L98 377
               C139 372 162 386 162 419 C164 449 142 467 151 497
               C159 525 179 549 179 590 Q147 589 135 598 L134 611
               C100 608 78 640 90 677 Q45 684 0 682 Z"
          />
        </svg>
        {deskStrings.map(({ style }, i) => {
          const note = notes.findLast(
            (n) => n.part === "guitar" && n.string === i,
          );
          return (
            <i
              key={note?.role === "intro" ? note.id : i}
              data-role={note?.role}
              style={style}
            />
          );
        })}
      </span>
    </button>
  );
}

function Frets({ frets, notes, onFret }) {
  const [bank, setBank] = useState(() =>
    Math.min(2, Math.floor((Math.max(1, ...frets) - 1) / 4)),
  );
  const [cursor, setCursor] = useState([0, 0]);
  const board = useRef(null);
  const numbers = [0, ...Array.from({ length: 4 }, (_, i) => 4 * bank + i + 1)];
  function navigate(event, row, col) {
    const moves = {
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
    };
    if (!moves[event.key]) return;
    event.preventDefault();
    const [dr, dc] = moves[event.key];
    board.current
      .querySelector(
        `[data-row="${limit(row + dr, 0, 5)}"][data-col="${limit(col + dc, 0, 4)}"]`,
      )
      .focus();
  }
  return (
    <div className="guitar-fret-section">
      <div className="guitar-fret-heading">
        <h3>Fretboard</h3>
        <div className="guitar-bank">
          <button
            type="button"
            disabled={!bank}
            onClick={() => setBank(bank - 1)}
            aria-label="Lower frets"
          >
            ‹
          </button>
          <span>
            Frets {numbers[1]}–{numbers[4]}
          </span>
          <button
            type="button"
            disabled={bank === 2}
            onClick={() => setBank(bank + 1)}
            aria-label="Higher frets"
          >
            ›
          </button>
        </div>
      </div>
      <div
        className="fretboard"
        ref={board}
        role="group"
        aria-label="Fretboard. Arrow keys move. Enter sets and plays a note."
      >
        <div className="fret-legend" aria-hidden="true">
          <span />
          {numbers.map((f) => (
            <span key={f}>{f || "Open"}</span>
          ))}
        </div>
        {tuning.map((pitch, row) => (
          <div
            key={pitch}
            className="fret-string"
            data-ringing={notes.some(
              (n) => n.part === "guitar" && n.string === row,
            )}
          >
            <span className="string-label" aria-hidden="true">
              {noteName(pitch).slice(0, -1)}
              <sub>{Math.floor(pitch / 12) - 1}</sub>
            </span>
            {numbers.map((f, col) => (
              <button
                key={col}
                type="button"
                className="fret"
                data-row={row}
                data-col={col}
                aria-label={`${stringNames[row]}, ${f ? "fret " + f : "open"}, ${noteName(pitch + f)}`}
                aria-pressed={frets[row] === f}
                data-intro-fret={
                  notes.some(
                    (n) =>
                      n.role === "intro" &&
                      n.string === row &&
                      n.pitch === pitch + f,
                  ) || undefined
                }
                tabIndex={cursor[0] === row && cursor[1] === col ? 0 : -1}
                onFocus={() => setCursor([row, col])}
                onKeyDown={(e) => navigate(e, row, col)}
                onClick={() => onFret(row, f)}
              >
                <i aria-hidden="true" />
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function ReplyKeys({ notes, enabled }) {
  const replies = notes.filter(
    (n) => n.part === "keys" && (n.role === "reply" || n.role === "intro"),
  );
  const pitch = replies.at(-1)?.pitch;
  return (
    <div className="guitar-part-monitor">
      <div className="guitar-reply-section">
        <span>
          {pitch == null
            ? enabled
              ? "Pause for keys"
              : "Desk keys"
            : `${replies.at(-1).role === "intro" ? "Desk keys" : "Keys answer"} · ${noteName(pitch)}`}
        </span>
        <div className="reply-keys" aria-hidden="true">
          {octaves.map((n) => (
            <i
              key={n}
              className={black.has(n) ? "sharp" : ""}
              data-lit={replies.some((note) => note.pitch % 12 === n)}
            />
          ))}
        </div>
      </div>
      <span
        className="bass-meter"
        data-lit={notes.some((n) => n.part === "bass")}
      >
        <i /> {enabled ? "Bass" : "Solo"}
      </span>
    </div>
  );
}

export default function GuitarView({ duet, state, fingering, setFingering, onClose }) {
  const dialog = useRef(null);
  const [pickup] = useState(() => ({
    chord: duet.suggestion(),
    previous: duet.lastChord,
  }));
  const suggested =
    state.chord === pickup.previous ? pickup.chord : state.chord;
  const frets = fingering?.frets ?? pickup.chord.shape;
  const mode = fingering?.mode ?? "suggested";
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    element.querySelector(".guitar-soundboard").focus({ preventScroll: true });
    return () => element.close();
  }, []);
  function returnToDesk() {
    dialog.current.close();
    onClose();
  }
  function switchShape(next) {
    setFingering({ mode: next, frets: next === "open" ? opens : suggested.shape });
  }
  function setFret(string, fret) {
    setFingering((current) => ({
      mode: "custom",
      frets: (current?.frets ?? pickup.chord.shape).map((old, i) =>
        i === string ? fret : old,
      ),
    }));
    duet.pluck(string, tuning[string] + fret);
  }
  function shortcuts(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (/^[1-6]$/.test(event.key)) {
      event.preventDefault();
      if (!event.repeat) {
        const string = Number(event.key) - 1;
        duet.pluck(string, tuning[string] + frets[string]);
      }
    } else if (
      event.code === "Space" &&
      !event.target.closest("button,select")
    ) {
      event.preventDefault();
      duet.damp();
    }
  }
  return (
    <dialog
      ref={dialog}
      className="guitar-dialog"
      aria-labelledby="guitar-title"
      onCancel={(e) => {
        e.preventDefault();
        returnToDesk();
      }}
      onKeyDown={shortcuts}
      onClick={(e) => {
        if (e.target === e.currentTarget) returnToDesk();
      }}
    >
      <div className="guitar-deck">
        <header className="guitar-header">
          <div>
            <button
              type="button"
              className="guitar-return"
              onClick={returnToDesk}
            >
              ← Back to desk
            </button>
            <h2 id="guitar-title">
              Acoustic <em>guitar</em>
            </h2>
          </div>
          <DuetSwitch enabled={state.enabled} onClick={() => duet.toggle()} />
        </header>
        <div className="guitar-workbench">
          <div className="guitar-instrument">
            <GuitarSoundboard duet={duet} notes={state.notes} frets={frets} />
            <div className="guitar-picking-tools">
              <p>
                <kbd>1</kbd>–<kbd>6</kbd> pick <span>·</span> <kbd>Space</kbd>{" "}
                damps
              </p>
              <button type="button" onClick={() => duet.damp()}>
                Palm mute
              </button>
            </div>
          </div>
          <div className="guitar-fingering">
            <div
              className="guitar-shapes"
              role="group"
              aria-label="Guitar fingering"
            >
              <button
                type="button"
                aria-pressed={
                  mode === "suggested" &&
                  frets.every((f, i) => f === suggested.shape[i])
                }
                title="Chord suggested by your last phrase"
                onClick={() => switchShape("suggested")}
              >
                {suggested.name}
              </button>
              <button
                type="button"
                aria-pressed={mode === "open"}
                onClick={() => switchShape("open")}
              >
                Open strings
              </button>
            </div>
            <Frets frets={frets} notes={state.notes} onFret={setFret} />
            <p className="guitar-fret-tip">
              Tap a fret to hold it, then strum.
            </p>
            <ReplyKeys notes={state.notes} enabled={state.enabled} />
          </div>
        </div>
        {state.error && <p role="alert">{state.error}</p>}
      </div>
    </dialog>
  );
}
