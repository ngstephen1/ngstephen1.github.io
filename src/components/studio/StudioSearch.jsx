"use client";

import DuetTrace from "./DuetTrace";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { searchDestinations } from "@/data/searchDestinations";

export default function StudioSearch({ settle, state, closeUp }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const trigger = useRef(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const closeOutside = (e) => {
      if (!box.current?.contains(e.target)) setOpen(false);
    };
    const escape = (e) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    };
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", closeOutside, true);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", closeOutside, true);
      document.removeEventListener("focusin", closeOutside);
    };
  }, [open]);

  return (
    <div className="studio-screen" data-search-open={open} onFocus={settle}>
      <div className="studio-screen-content">
        <h1>(Stee)gle</h1>
        <div className="studio-search" ref={box}>
          <div className="studio-search-row">
            <button
              type="button"
              ref={trigger}
              tabIndex={0}
              className="studio-search-trigger"
              aria-expanded={open}
              aria-controls="studio-destinations"
              onClick={(e) => {
                // Safari can leave focus on the body after a pointer click.
                e.currentTarget.focus({ preventScroll: true });
                settle();
                setOpen((value) => !value);
              }}
            >
              <Image src="/icons/search.svg" alt="" width="17" height="17" />
              <span>Search (Stee)gle</span>
              <i aria-hidden="true" />
            </button>
            <AnimatePresence initial={false}>
              {open && (
                <motion.nav
                  id="studio-destinations"
                  aria-label="Portfolio destinations"
                  initial={{ opacity: 0, y: reduced ? 0 : -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: reduced ? 0 : 0.14 }}
                >
                  {searchDestinations.map((item) => (
                    <Link key={item.param} tabIndex={0} href={`/search?q=${item.param}`}>
                      <span aria-hidden="true">↗</span>
                      {item.search}
                    </Link>
                  ))}
                </motion.nav>
              )}
            </AnimatePresence>
            <a
              tabIndex={0}
              href="#studio-listen"
              aria-label="Play or pause studio mix"
              title="Studio playback"
              onClick={(e) => {
                e.preventDefault();
                const control = document.getElementById("studio-listen");
                control?.click();
              }}
            >
              <Image
                src="/icons/microphone.svg"
                alt=""
                width="16"
                height="16"
              />
            </a>
            <a
              tabIndex={0}
              href="https://dot.cards/steegle"
              target="_blank"
              rel="noreferrer"
              aria-label="Open contact card"
            >
              <Image src="/icons/calendar.svg" alt="" width="16" height="16" />
            </a>
          </div>
        </div>
        <div className="studio-bio">
          <p>
            I’m looking for <strong>new grad roles in 2027</strong>. Top choices
            are AI&nbsp;Engineer, Software&nbsp;Engineer, and Data&nbsp;Scientist/Engineer.
          </p>
          <p>
            I also research how AI can listen and make music with people in real
            time.
          </p>
        </div>
        <div className="duet-trace" aria-hidden="true">
          {!closeUp && <DuetTrace notes={state.notes} enabled={state.enabled} />}
        </div>
      </div>
    </div>
  );
}
