export const initialStudioVolume = 0.52;

// Runs in the exported HTML so the photographed instruments sound on first paint.
// React adopts the audio graph, ringing strings and any pointer already in flight.
export function listenBeforeHydration(AudioEngine, bindPiano, bindGuitar, locateString, config) {
  const studio = document.querySelector(".studio-home");
  const bed = studio?.querySelector(".studio-keybed");
  const guitar = studio?.querySelector(".desk-guitar");
  if (!bed || !guitar || bed.pianoController || guitar.startupGuitar) return;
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

  const held = new Map();
  function releaseKey(id, cancel = false) {
    const voice = held.get(id);
    if (!voice) return;
    held.delete(id);
    voice.light?.cancel();
    if (!cancel) audio.whenRunning();
    voice.release(cancel ? ctx.currentTime : Math.max(ctx.currentTime, voice.spec.at + 0.16));
  }
  bed.pianoController = bindPiano(bed, {
    press(id, key, strength) {
      if (!getAudio()) return;
      audio.whenRunning();
      const pitch = Number(key.dataset.note);
      const spec = { part: "keys", keyNote: pitch, pitch, role: "player", strength, at: ctx.currentTime };
      const voice = { spec, pointer: id };
      voice.release = audio.sound(spec, () => voice.ended?.());
      held.set(id, voice);
      voice.light = key.animate?.(
        [{ fill: "#ffdea870" }, { fill: "#ffdea82b" }],
        { duration: 180, fill: "forwards" },
      );
    },
    lift: (id) => releaseKey(id),
    cancel: (id) => releaseKey(id, true),
  });

  function pluck(string, pitch, strength, stroke, inputTime, along) {
    try {
      if (!getAudio()) return false;
      audio.whenRunning(() => {
        if (stroke.cancelled) return;
        if (liveDuet) {
          liveDuet.pluck(string, pitch, strength, stroke, inputTime, along);
          return;
        }
        const at = audio.pluckTime(stroke, inputTime);
        const spec = { part: "guitar", role: "player", string, pitch, strength, at, along };
        ringing.get(string)?.release(at);
        const voice = { spec };
        voice.release = audio.sound(spec, () => {
          if (ringing.get(string) === voice) ringing.delete(string);
          voice.ended?.();
        });
        ringing.set(string, voice);
        voice.light = wires[string].animate?.(
          [
            { opacity: 1, backgroundColor: "#b3ffe6" },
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
  window.addEventListener("blur", silence, options);
  window.addEventListener("pagehide", silence, options);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) silence();
  }, options);
  studio.takeInstruments = (duet) => {
    startup.abort();
    delete studio.takeInstruments;
    liveDuet = duet;
    if (audio) duet.adoptInstruments({ ctx, master }, audio, [
      ...ringing.values(), ...held.values(),
    ].sort((a, b) => a.spec.at - b.spec.at));
    held.clear();
    ringing.clear();
    return speakerRequested;
  };
}
