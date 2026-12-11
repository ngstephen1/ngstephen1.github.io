export const initialStudioVolume = 0.52;

// Runs in the exported HTML so the photographed instruments sound on first paint.
// React adopts the audio graph, ringing strings and any pointer already in flight.
export function listenBeforeHydration(AudioEngine, bindGuitar, locateString, config) {
  const studio = document.querySelector(".studio-home");
  const bed = studio?.querySelector(".studio-keybed");
  const guitar = studio?.querySelector(".desk-guitar");
  if (!bed || !guitar || bed.pianoReady || guitar.startupGuitar) return;
  const surface = guitar.querySelector("svg");
  const wires = guitar.querySelectorAll(".desk-guitar-surface i");
  const ringing = new Map();
  const startup = new AbortController();
  let ctx, master, audio, liveDuet;

  function getAudio() {
    if (audio) return audio;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return null;
    ctx = new Audio({ latencyHint: "interactive" });
    master = ctx.createGain();
    master.channelCount = 2;
    master.channelCountMode = "explicit";
    master.gain.value = config.volume;
    master.connect(ctx.destination);
    audio = new AudioEngine(ctx, master);
    return audio;
  }

  function strike(key) {
    if (!key) return;
    try {
      if (!getAudio()) return;
      audio.whenRunning();
      const at = ctx.currentTime;
      const release = audio.sound({
        part: "keys", pitch: Number(key.dataset.note), role: "player", strength: 0.82, at,
      }, () => {});
      key.animate?.(
        [
          { fill: "var(--key-strike)", stroke: "var(--key-gold)" },
          { fill: "transparent", stroke: "transparent" },
        ],
        220,
      );
      return () => release(Math.max(ctx.currentTime, at + 0.16));
    } catch {
      return null;
    }
  }
  function press(event) {
    if (event.button !== 0 || event.pointerType !== "mouse") return;
    const release = strike(event.target.closest?.("[data-note]"));
    if (!release) return;
    event.stopPropagation();
    const capture = new AbortController();
    const finish = (up) => {
      if (up.pointerId != null && up.pointerId !== event.pointerId) return;
      capture.abort();
      if (up.type === "pointerup") audio.whenRunning();
      release();
      if (up.type === "pointerup") bed.lastPianoRelease = up.timeStamp;
    };
    for (const type of ["pointerup", "pointercancel", "blur", "pagehide"]) {
      window.addEventListener(type, finish, {
        capture: type === "pointerup" || type === "pointercancel",
        signal: capture.signal,
      });
    }
  }
  function click(event) {
    const up = bed.lastPianoRelease;
    delete bed.lastPianoRelease;
    if (up != null && Math.abs(event.timeStamp - up) < 500) {
      event.stopPropagation();
      return;
    }
    const release = strike(event.target.closest?.("[data-note]"));
    if (release) {
      release();
      event.stopPropagation();
    }
  }

  function pluck(string, pitch, strength, stroke, inputTime) {
    try {
      if (!getAudio()) return false;
      audio.whenRunning(() => {
        if (stroke.cancelled) return;
        if (liveDuet) {
          liveDuet.pluck(string, pitch, strength, stroke, inputTime);
          return;
        }
        const at = audio.pluckTime(stroke, inputTime);
        const spec = { part: "guitar", role: "player", string, pitch, strength, at };
        ringing.get(string)?.release(at);
        const voice = { spec };
        voice.release = audio.sound(spec, () => {
          if (ringing.get(string) === voice) ringing.delete(string);
          voice.ended?.();
        });
        ringing.set(string, voice);
        voice.light = wires[string].animate?.(
          [
            { opacity: 1, backgroundColor: "#ffe1a8" },
            { opacity: 0, backgroundColor: "transparent" },
          ],
          { delay: Math.max(0, at - ctx.currentTime) * 1000, duration: 550 },
        );
      });
      return true;
    } catch {
      return false;
    }
  }
  function silence() {
    if (!audio) return;
    audio.waiting.length = 0;
    for (const voice of ringing.values()) {
      voice.release();
      voice.light?.cancel();
    }
    ringing.clear();
  }

  guitar.startupGuitar = bindGuitar(guitar, {
    locate: (event) => locateString(surface, event, config.layout),
    pitches: config.pitches,
    pluck,
    unlock: () => audio?.whenRunning(),
    damp: silence,
    onBodyTap: () => { guitar.openGuitarWhenReady = true; },
  });
  let speakerRequested = false;
  const options = { signal: startup.signal };
  window.addEventListener("click", (event) => {
    const cabinet = event.target.closest?.(".monitor-left button");
    if (!cabinet || !studio.contains(cabinet)) return;
    event.stopPropagation();
    speakerRequested = !speakerRequested;
  }, { ...options, capture: true });
  bed.addEventListener("pointerdown", press, options);
  bed.addEventListener("click", click, options);
  window.addEventListener("blur", silence, options);
  window.addEventListener("pagehide", silence, options);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) silence();
  }, options);
  studio.takeInstruments = (duet) => {
    startup.abort();
    delete studio.takeInstruments;
    liveDuet = duet;
    if (audio) duet.adoptInstruments({ ctx, master }, audio, ringing.values());
    return speakerRequested;
  };
}
