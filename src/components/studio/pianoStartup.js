export const initialStudioVolume = 0.52;

// Both functions also run inline in the exported homepage, before React loads.
// Keep their dependencies explicit so the first click uses the same piano timbre.
export function createPianoOscillator(ctx) {
  const wave = ctx.createPeriodicWave(
    new Float32Array(7),
    new Float32Array([0, 1, 0.32, 0.18, 0.09, 0.04, 0.015]),
  );
  return (pitch) => {
    const source = ctx.createOscillator();
    source.setPeriodicWave(wave);
    source.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
    return source;
  };
}

export function listenBeforeHydration(createOscillator, volume) {
  const bed = document.querySelector(".studio-keybed");
  if (!bed || bed.pianoReady) return;
  let ctx, master, oscillator;
  function strike(key) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!key || !Audio) return;
    try {
      if (!ctx) {
        ctx = new Audio({ latencyHint: "interactive" });
        oscillator = createOscillator(ctx);
        master = ctx.createGain();
        master.channelCount = 2;
        master.channelCountMode = "explicit";
        master.gain.value = volume;
        master.connect(ctx.destination);
      }
      if (ctx.state !== "running") ctx.resume().catch(() => {});
      const at = ctx.currentTime;
      const source = oscillator(Number(key.dataset.note));
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.25, at + 0.006);
      gain.gain.setTargetAtTime(0.10, at + 0.04, 0.35);
      source.connect(gain).connect(master);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
      };
      source.start(at);
      key.animate?.(
        [
          { fill: "var(--key-strike)", stroke: "var(--key-gold)" },
          { fill: "transparent", stroke: "transparent" },
        ],
        220,
      );
      return () => {
        const end = Math.max(ctx.currentTime, at + 0.16);
        gain.gain.setTargetAtTime(0, end, 0.025);
        source.stop(end + 0.14);
      };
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
      if (up.type === "pointerup" && ctx.state !== "running") ctx.resume().catch(() => {});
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
    // A tap can unlock audio on lift. Also accept assistive click activation.
    const release = strike(event.target.closest?.("[data-note]"));
    if (release) {
      release();
      event.stopPropagation();
    }
  }
  bed.addEventListener("pointerdown", press);
  bed.addEventListener("click", click);
  bed.takePianoOutput = () => {
    bed.removeEventListener("pointerdown", press);
    bed.removeEventListener("click", click);
    delete bed.takePianoOutput;
    return master && { ctx, master };
  };
}
