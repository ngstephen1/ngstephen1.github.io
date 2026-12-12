"use client";

import { useLayoutEffect, useRef } from "react";
import { tuning } from "./duetMusic";
import { bindGuitarPicking } from "./guitarPicking";

export default function useGuitarPicking(elementRef, { duet, frets, locate, onBodyTap, bridgeStart }) {
  const controller = useRef(null);
  useLayoutEffect(() => {
    const element = elementRef.current;
    const settings = {
      locate,
      bridgeStart,
      pitches: tuning.map((pitch, string) => pitch + frets[string]),
      pluck: (...args) => duet.pluck(...args),
      unlock: () => duet.activate(),
      damp: () => duet.damp(),
      onBodyTap,
      onHold: () => duet.beginPlaying(),
    };
    if (!controller.current) {
      controller.current = element.startupGuitar ?? bindGuitarPicking(element, settings);
      delete element.startupGuitar;
    }
    controller.current.configure(settings);
    if (element.openGuitarWhenReady) {
      delete element.openGuitarWhenReady;
      onBodyTap?.();
    }
  }, [duet, elementRef, frets, locate, onBodyTap, bridgeStart]);

  useLayoutEffect(() => () => {
    controller.current?.dispose();
    controller.current = null;
  }, []);
}
