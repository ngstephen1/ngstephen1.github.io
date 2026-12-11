"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import "./notebook.css";

const photo = "/notebook/architect_amy.JPG";
const clamp = (n, max) => Math.min(max, Math.max(-max, n));

function Miniature({ active }) {
  const canvas = useRef(null);
  const scene = useRef(null);
  const pose = useRef([0, 0]);
  const drag = useRef(null);
  const [status, setStatus] = useState("loading");
  const tilt = useCallback((x, y) => {
    pose.current = [clamp(x, 0.16), clamp(y, 0.1)];
    scene.current?.draw(...pose.current);
  }, []);
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    let observer;
    const image = new Image();
    image.src = photo;
    Promise.all([import("./model"), image.decode()])
      .then(([{ mountModel }]) => {
        if (cancelled) return;
        scene.current = mountModel(canvas.current, image);
        tilt(0, 0);
        observer = new ResizeObserver(() =>
          scene.current?.draw(...pose.current),
        );
        observer.observe(canvas.current);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("fallback");
      });
    return () => {
      cancelled = true;
      observer?.disconnect();
      scene.current?.dispose();
      scene.current = null;
    };
  }, [active, tilt]);

  return (
    <>
      <div className="nb-frame nb-model">
        {status !== "ready" && (
          <img
            src={photo}
            alt="Original photograph of the architectural miniature"
          />
        )}
        <canvas
          ref={canvas}
          tabIndex={0}
          aria-label="Architecture miniature. Drag or use arrow keys to tilt. Home resets the view."
          onPointerDown={(e) => {
            drag.current = [e.clientX, e.clientY, ...pose.current];
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            const [x, y, yaw, pitch] = drag.current;
            tilt(
              yaw + (e.clientX - x) / e.currentTarget.clientWidth,
              pitch + (e.clientY - y) / e.currentTarget.clientHeight,
            );
          }}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
          onKeyDown={(e) => {
            const [x, y] = pose.current;
            const next = {
              ArrowLeft: [x - 0.025, y],
              ArrowRight: [x + 0.025, y],
              ArrowUp: [x, y - 0.025],
              ArrowDown: [x, y + 0.025],
              Home: [0, 0],
            }[e.key];
            if (next) {
              e.preventDefault();
              tilt(...next);
            }
          }}
        />
      </div>
      <figcaption>
        <span>
          {status === "fallback"
            ? "Original photograph · 3D unavailable"
            : "Drag to tilt · Arrow keys"}
        </span>
        {status === "ready" && (
          <button onClick={() => tilt(0, 0)}>Reset view ↺</button>
        )}
      </figcaption>
    </>
  );
}

export default function Notebook() {
  const [view, setView] = useState("Photo");
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const query = matchMedia("(min-width: 760px)");
    const update = () => setWide(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return (
    <article className="architecture-notebook" data-view={view}>
      <div className="nb-wrap">
        <Link className="nb-back" href="/">
          ← Studio
        </Link>
        <header>
          <h1>Architecture notebook</h1>
        </header>
        <div className="nb-switch" role="group" aria-label="Compare views">
          {["Photo", "Model"].map((v) => (
            <button
              key={v}
              aria-pressed={view === v}
              onClick={() => setView(v)}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="nb-spread">
          <figure className="nb-left">
            <h2>Photograph</h2>
            <div className="nb-frame">
              <img
                src={photo}
                width="720"
                height="720"
                alt="A monochrome architectural study with two dark triangular planes threading through tall, grained supports."
              />
            </div>
            <figcaption>
              <a href={photo} target="_blank" rel="noreferrer">
                Open original ↗
              </a>
            </figcaption>
          </figure>
          <figure className="nb-right">
            <h2>Pop-up study</h2>
            <Miniature active={wide || view === "Model"} />
          </figure>
        </div>
      </div>
    </article>
  );
}
