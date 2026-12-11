"use client";

import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { searchDestinations } from "@/data/searchDestinations";

export default function StudioSearch({ settle }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const trigger = useRef(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const closeOutside = (e) => {
      if (!box.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, [open]);

  return (
    <div className="studio-screen" data-search-open={open} onFocus={settle}>
      <div className="studio-screen-content">
        <h1>(Stee)gle</h1>
        <div
          className="studio-search"
          ref={box}
          onKeyDown={(e) => {
            if (e.key === "Escape" && open) {
              setOpen(false);
              trigger.current?.focus();
            }
          }}
        >
          <div className="studio-search-row">
            <button
              type="button"
              ref={trigger}
              className="studio-search-trigger"
              aria-expanded={open}
              aria-controls="studio-destinations"
              onClick={() => {
                settle();
                setOpen((value) => !value);
              }}
            >
              <Image src="/icons/search.svg" alt="" width="17" height="17" />
              <span>Search (Stee)gle</span>
            </button>
            <a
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
              href="https://dot.cards/steegle"
              target="_blank"
              rel="noreferrer"
              aria-label="Open contact card"
            >
              <Image src="/icons/calendar.svg" alt="" width="16" height="16" />
            </a>
          </div>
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
                  <Link key={item.param} href={`/search?q=${item.param}`}>
                    <span aria-hidden="true">↗</span>
                    {item.search}
                  </Link>
                ))}
              </motion.nav>
            )}
          </AnimatePresence>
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
      </div>
    </div>
  );
}
