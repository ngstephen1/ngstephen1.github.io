"use client";

import { useEffect, useState } from "react";
import { StudioIntro } from "./studioIntro";
import { DuetAudio } from "./duetAudio";
import {
  answerPhrase,
  guitarString,
  hearChord,
  initialChord,
  limit,
  pulse,
} from "./duetMusic";

// The visitor and the two studio parts share the backing track's audio clock.
// Only visitor notes enter the phrase history, so the room never answers itself.
class StudioDuet {
  constructor(getSession, grid) {
    this.getSession = getSession;
    this.grid = grid;
    this.enabled = true;
    this.performed = false;
    this.notes = new Map();
    this.held = new Map();
    this.phrase = [];
    this.lastChord = initialChord;
    this.serial = 0;
    this.lastBass = -Infinity;
    this.guitarRevision = 0;
  }

  snapshot() {
    return {
      enabled: this.enabled,
      chord: this.lastChord,
      error: this.error,
      intro: this.intro?.soundState ?? null,
      notes: [
        ...(this.intro?.notes ?? []),
        ...[...this.notes.values()]
          .filter((n) => n.visible)
          .map((n) => n.display),
      ],
    };
  }
  publish() {
    this.changed?.(this.snapshot());
  }

  getAudio() {
    if (!this.audio) {
      const { ctx, eq } = this.getSession();
      this.audio = new DuetAudio(ctx, eq[0]);
    }
    return this.audio;
  }

  adoptInstruments(output, audio, voices) {
    const { eq } = this.getSession(output);
    audio.output.disconnect(output.master);
    audio.output.connect(eq[0]);
    this.audio = audio;
    this.performed = true;
    for (const voice of voices) {
      const { spec } = voice;
      const event = this.remember(spec.part, spec.pitch, spec.at, spec.strength);
      const id = this.voice(spec, voice);
      if (spec.part === "keys") this.held.set(voice.pointer, { voice: id, event });
      voice.light?.cancel();
    }
    if (this.phrase.length) this.waitForSpace();
  }

  startIntro() {
    this.stopIntro();
    this.intro = new StudioIntro(
      () => this.getAudio(),
      () => this.publish(),
      () => this.stopIntro(),
    );
    this.intro.start();
  }

  stopIntro() {
    if (!this.intro) return;
    this.intro.stop();
    this.intro = null;
    this.publish();
  }

  beginPlaying() {
    this.performed = true;
    this.stopIntro();
  }

  activate(whenRunning) {
    this.beginPlaying();
    try {
      const audio = this.getAudio();
      this.error = null;
      audio.whenRunning(whenRunning, () => {
        if (this.audio !== audio || audio.ctx.state === "running") return;
        this.error = "Audio could not start. Try playing a note again.";
        this.publish();
      });
      return true;
    } catch {
      this.error = "This browser could not open the studio audio.";
      this.publish();
      return false;
    }
  }

  voice(spec, sounding) {
    const id = ++this.serial;
    const delay = spec.at - this.audio.ctx.currentTime;
    const display = {
      id,
      born: performance.now() + delay * 1000,
      strength: spec.strength,
      part: spec.part,
      pitch: spec.pitch,
      keyNote: spec.keyNote,
      string: spec.string,
      along: spec.along,
      duration: spec.length,
      role: spec.role,
    };
    const entry = { display, visible: delay < 0.015 };
    const ended = () => {
      if (this.notes.delete(id)) {
        clearTimeout(entry.light);
        clearTimeout(entry.lift);
        this.publish();
      }
    };
    if (sounding) {
      sounding.ended = ended;
      entry.release = sounding.release;
    } else entry.release = this.audio.sound(spec, ended);
    this.notes.set(id, entry);
    if (spec.part === "keys" && spec.length != null)
      this.raiseKey(entry, spec.at + spec.length);
    if (!entry.visible)
      entry.light = setTimeout(() => {
        entry.visible = true;
        this.publish();
      }, delay * 1000);
    this.publish();
    return id;
  }

  // The physical key rises on release while the damper tail is still audible.
  raiseKey(entry, at) {
    entry.lift = setTimeout(() => {
      entry.display = { ...entry.display, lifted: true };
      this.publish();
    }, Math.max(0, at - this.audio.ctx.currentTime) * 1000);
  }

  release(id, at) {
    const entry = this.notes.get(id);
    if (!entry) return;
    clearTimeout(entry.light);
    clearTimeout(entry.lift);
    this.notes.delete(id);
    entry.release(at);
  }

  cancelRole(role) {
    for (const [id, entry] of this.notes)
      if (entry.display.role === role) this.release(id);
  }

  onGrid(time) {
    const grid = this.grid();
    if (!grid) return time;
    const step = grid.beat / 4;
    return grid.origin + Math.ceil((time - grid.origin) / step) * step;
  }

  remember(part, pitch, at, strength) {
    clearTimeout(this.answerTimer);
    this.cancelRole("reply");
    const last = this.phrase.at(-1);
    if (last && (last.part !== part || at - last.end > 1.8))
      this.finishPhrase();
    if (part === "guitar") {
      // A new melodic attack articulates the previous gesture. The physical
      // strings can still ring together, particularly during a swept chord.
      for (const event of this.phrase) {
        if (at - event.at >= 0.105) event.end = Math.min(event.end, at);
      }
    }
    const event = {
      part,
      pitch,
      at,
      strength,
      end: at + (part === "guitar" ? 1.8 : 0.2),
    };
    this.phrase.push(event);
    if (this.phrase.length > 48) this.phrase.shift();
    return event;
  }

  suggestion() {
    return this.phrase.length ? hearChord(this.phrase) : this.lastChord;
  }
  finishPhrase() {
    if (this.phrase.length) this.lastChord = hearChord(this.phrase);
    this.phrase = [];
  }

  keyDown(id, note, octave, strength = 0.82) {
    const pitch = note + 12 * octave;
    if (this.held.get(id)?.event.pitch === pitch || !this.activate()) return;
    this.keyUp(id);
    const at = this.audio.ctx.currentTime;
    const event = this.remember("keys", pitch, at, strength);
    const voice = this.voice({ ...event, keyNote: note, role: "player" });
    this.held.set(id, { voice, event });
    this.accompany();
  }
  finishKeyGesture(id) {
    const held = this.held.get(id);
    if (!held) return;
    // Some touch browsers unlock audio on lift. Give the first tap an audible
    // attack even when the audio clock was frozen for the whole press.
    const { ctx } = this.audio;
    if (ctx.state !== "running") this.activate();
    this.keyUp(id, true);
  }
  keyUp(id, ringOut = false) {
    const held = this.held.get(id);
    if (!held) return;
    held.event.end = this.audio.ctx.currentTime;
    this.held.delete(id);
    if (ringOut) {
      // Keep a short attack even when down and up share one paint.
      const releaseAt = Math.max(held.event.end, held.event.at + 0.16);
      const entry = this.notes.get(held.voice);
      if (entry) {
        entry.display = { ...entry.display, duration: releaseAt - held.event.at };
        this.raiseKey(entry, Math.max(held.event.end, held.event.at + 0.085));
        entry.release(releaseAt);
      }
    } else {
      this.release(held.voice);
    }
    this.publish();
    this.waitForSpace();
  }
  releaseTypingKeys() {
    // Pointer-held notes keep their own capture when another finger picks the guitar.
    for (const id of this.held.keys())
      if (typeof id === "string") this.keyUp(id);
  }

  pluck(string, pitch, strength = 0.85, stroke, inputTime = performance.now(), along) {
    const revision = this.guitarRevision;
    return this.activate(() => {
      if (stroke?.cancelled || revision !== this.guitarRevision) return;
      const at = this.audio.pluckTime(stroke, inputTime);
      const event = this.remember("guitar", pitch, at, strength);
      for (const [id, entry] of this.notes)
        if (entry.display.string === string) this.release(id, at);
      this.voice({ ...event, string, along, role: "player" });
      this.accompany();
      this.waitForSpace();
    });
  }
  damp() {
    this.guitarRevision++;
    this.stopIntro();
    if (!this.audio) return;
    this.audio.waiting.length = 0;
    for (const [id, entry] of this.notes)
      if (entry.display.part === "guitar") this.release(id);
    for (const event of this.phrase)
      if (event.part === "guitar")
        event.end = Math.min(event.end, this.audio.ctx.currentTime);
    this.publish();
  }

  accompany() {
    if (!this.enabled || this.bassTimer || !this.phrase.length) return;
    const now = this.audio.ctx.currentTime;
    const beat = this.grid()?.beat ?? pulse(this.phrase);
    const at = this.onGrid(Math.max(now + 0.13, this.lastBass + beat));
    this.bassTimer = setTimeout(
      () => {
        this.bassTimer = null;
        const last = this.phrase.at(-1);
        if (
          !last ||
          this.audio.ctx.state !== "running" ||
          (!this.held.size && this.audio.ctx.currentTime - last.at > beat)
        )
          return;
        this.lastBass = this.audio.ctx.currentTime;
        const { root } = this.suggestion();
        this.voice({
          part: "bass",
          pitch: 36 + root,
          at: this.lastBass + 0.005,
          length: Math.min(0.72, beat * 0.75),
          strength: 0.78,
          role: "backing",
        });
        if (this.held.size) this.accompany();
      },
      (at - now) * 1000,
    );
  }

  waitForSpace() {
    clearTimeout(this.answerTimer);
    if (this.held.size || !this.phrase.length) return;
    const wait = limit(0.32 + pulse(this.phrase), 0.55, 1.55);
    this.answerTimer = setTimeout(() => {
      const phrase = this.phrase;
      for (const event of phrase) {
        if (event.part === "guitar")
          event.end = Math.min(event.end, this.audio.ctx.currentTime);
      }
      this.finishPhrase();
      this.publish();
      clearTimeout(this.bassTimer);
      this.bassTimer = null;
      if (!this.enabled || !phrase.length) return;
      const at = this.onGrid(this.audio.ctx.currentTime + 0.025);
      for (const reply of answerPhrase(phrase, this.lastChord)) {
        this.voice({
          ...reply,
          at: at + reply.offset,
          string:
            reply.part === "guitar" ? guitarString(reply.pitch) : undefined,
          role: "reply",
        });
      }
    }, wait * 1000);
  }

  toggle() {
    this.stopIntro();
    this.enabled = !this.enabled;
    clearTimeout(this.answerTimer);
    clearTimeout(this.bassTimer);
    this.bassTimer = null;
    this.cancelRole("reply");
    this.cancelRole("backing");
    this.finishPhrase();
    this.publish();
  }
  silence() {
    this.guitarRevision++;
    if (this.audio) this.audio.waiting.length = 0;
    this.stopIntro();
    clearTimeout(this.answerTimer);
    clearTimeout(this.bassTimer);
    this.bassTimer = null;
    this.held.clear();
    for (const id of this.notes.keys()) this.release(id);
    this.lastBass = -Infinity;
    this.finishPhrase();
    this.publish();
  }
}

export default function useStudioDuet(mix) {
  const [duet] = useState(() => new StudioDuet(mix.getSession, mix.grid));
  const [state, setState] = useState(() => duet.snapshot());
  useEffect(() => {
    duet.changed = setState;
    if (duet.performed) duet.publish();
    let awaitingIntro = true;
    const startIfVisible = () => {
      if (!awaitingIntro || document.hidden) return;
      awaitingIntro = false;
      if (!duet.performed) duet.startIntro();
    };
    const silence = () => {
      // A background tab can return to its first downbeat if it never sounded.
      if (duet.intro && duet.intro.origin == null) awaitingIntro = true;
      duet.silence();
    };
    const visibilityChanged = () => {
      if (document.hidden) silence();
      else startIfVisible();
    };
    startIfVisible();
    window.addEventListener("focus", startIfVisible);
    window.addEventListener("blur", silence);
    window.addEventListener("pagehide", silence);
    document.addEventListener("visibilitychange", visibilityChanged);
    return () => {
      window.removeEventListener("focus", startIfVisible);
      window.removeEventListener("blur", silence);
      window.removeEventListener("pagehide", silence);
      document.removeEventListener("visibilitychange", visibilityChanged);
      duet.changed = null;
      duet.silence();
      duet.audio?.dispose();
      duet.audio = null;
    };
  }, [duet]);
  useEffect(() => {
    if (mix.status !== "paused") duet.stopIntro();
  }, [duet, mix.status]);
  return [duet, state];
}
