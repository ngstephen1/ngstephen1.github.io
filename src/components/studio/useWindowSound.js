"use client";

import { useEffect, useRef, useState } from "react";

export default function useWindowSound({ studio, video, visible, motion, open, mix, performing }) {
  const { getSession, windowSound, volume, speakerPlaying } = mix;
  const [ctx, setContext] = useState(null);
  const [buffer, setBuffer] = useState(null);
  const output = useRef(null);

  // Share the instruments' audio context. A click, tap or keystroke unlocks it
  // even when the first thing the visitor plays is a Spotify track.
  useEffect(() => {
    const room = studio.current;
    function unlock() {
      if (!window.AudioContext && !window.webkitAudioContext) return;
      const { ctx } = getSession();
      if (ctx.state !== "running") ctx.resume().catch(() => {});
      setContext(ctx);
    }
    const events = ["pointerup", "keydown", "click"];
    for (const name of events) room.addEventListener(name, unlock, true);
    return () => {
      for (const name of events) room.removeEventListener(name, unlock, true);
    };
  }, [studio, getSession]);

  useEffect(() => {
    if (!ctx || !windowSound || !visible || buffer) return;
    const abort = new AbortController();
    async function load() {
      const response = await fetch("/studio/window-surf.m4a", { signal: abort.signal });
      if (!response.ok) return;
      const decoded = await ctx.decodeAudioData(await response.arrayBuffer());
      if (!abort.signal.aborted) setBuffer(decoded);
    }
    load().catch(() => {});
    return () => abort.abort();
  }, [ctx, windowSound, visible, buffer]);

  useEffect(() => {
    if (!ctx) return;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const glass = ctx.createBiquadFilter();
    glass.type = "lowpass";
    glass.Q.value = -3;
    gain.connect(glass).connect(ctx.destination);
    output.current = { input: gain, glass };
    return () => {
      gain.disconnect();
      glass.disconnect();
      output.current = null;
    };
  }, [ctx]);

  const music = speakerPlaying || performing;
  useEffect(() => {
    if (!ctx) return;
    const level = volume * (music ? 0.25 : 0.6) * (open ? 1 : 0.4);
    output.current.input.gain.setTargetAtTime(level, ctx.currentTime, music || !open ? 0.12 : 0.65);
  }, [ctx, music, volume, open]);

  useEffect(() => {
    if (!ctx) return;
    const cutoff = open ? Math.min(18000, ctx.sampleRate * 0.45) : 920;
    output.current.glass.frequency.setTargetAtTime(cutoff, ctx.currentTime, 0.13);
  }, [ctx, open]);

  useEffect(() => {
    if (!ctx || !buffer || !windowSound || !visible) return;
    const film = motion ? video.current : null;
    let voice;
    function stop() {
      if (!voice) return;
      const { source, fade, started } = voice;
      voice = null;
      const current = Math.min(1, (ctx.currentTime - started) / 0.08);
      fade.gain.cancelScheduledValues(ctx.currentTime);
      fade.gain.setValueAtTime(current, ctx.currentTime);
      fade.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.035);
      source.stop(ctx.currentTime + 0.04);
    }
    function follow() {
      if (ctx.state !== "running" || (film && (film.paused || film.seeking || film.readyState < 3))) {
        stop();
        return;
      }
      const duration = Math.min(buffer.duration, film?.duration || buffer.duration);
      const position = (film?.currentTime || 0) % duration;
      if (voice) {
        if (!film) return;
        const delta = Math.abs(((ctx.currentTime - voice.origin) % duration) - position);
        if (Math.min(delta, duration - delta) < 0.14) return;
        stop();
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopEnd = duration;
      const fade = ctx.createGain();
      fade.gain.setValueAtTime(0, ctx.currentTime);
      fade.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.08);
      source.connect(fade).connect(output.current.input);
      source.onended = () => { source.disconnect(); fade.disconnect(); };
      voice = { source, fade, started: ctx.currentTime, origin: ctx.currentTime - position };
      source.start(ctx.currentTime, position);
    }
    const sync = ["playing", "seeked", "timeupdate"];
    const quiet = ["waiting", "pause", "error", "emptied"];
    for (const name of sync) film?.addEventListener(name, follow);
    for (const name of quiet) film?.addEventListener(name, stop);
    ctx.addEventListener("statechange", follow);
    window.addEventListener("pagehide", stop);
    follow();
    return () => {
      for (const name of sync) film?.removeEventListener(name, follow);
      for (const name of quiet) film?.removeEventListener(name, stop);
      ctx.removeEventListener("statechange", follow);
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, [ctx, buffer, visible, motion, windowSound, video]);
}
