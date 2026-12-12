// Also serialized into the exported HTML. Keep one set of pointer listeners
// from first paint through hydration so a finger can hold or slide across it.
export function bindPiano(bed, player) {
  const controller = new AbortController();
  const options = { signal: controller.signal };
  const fingers = new Map();
  let returning = false;
  function finishReturn() {
    if (returning && !fingers.size) controller.abort();
  }
  let lastUp = -Infinity;
  const keyAt = (node) => {
    const key = node?.closest?.("[data-note]");
    return key && bed.contains(key) ? key : null;
  };
  function play(id, key, y) {
    if (fingers.get(id) === key) return;
    if (fingers.get(id)) player.lift(id);
    fingers.set(id, key);
    if (!key) return;
    let strength = 0.82;
    if (bed.hasAttribute("data-close")) {
      const box = key.getBoundingClientRect();
      const depth = Math.max(0, Math.min(1, (y - box.top) / box.height));
      strength = 0.5 + 0.55 * depth;
    }
    player.press(id, key, strength);
  }
  bed.addEventListener("pointerdown", (event) => {
    const key = keyAt(event.target);
    if (!key || event.button !== 0) return;
    event.preventDefault();
    bed.focus({ preventScroll: true });
    play(event.pointerId, key, event.clientY);
    key.setPointerCapture(event.pointerId);
  }, options);
  bed.addEventListener("pointermove", (event) => {
    if (!fingers.has(event.pointerId)) return;
    const hit = document.elementFromPoint(event.clientX, event.clientY);
    play(event.pointerId, keyAt(hit), event.clientY);
  }, options);
  // Closing the detailed view can remove the original capture element.
  // Listen for the matching lifts at the window until the last finger leaves.
  window.addEventListener("pointerup", (event) => {
    if (!fingers.delete(event.pointerId)) return;
    lastUp = event.timeStamp;
    player.lift(event.pointerId);
    finishReturn();
  }, { ...options, capture: true });
  function cancel(event) {
    if (fingers.delete(event.pointerId)) player.cancel(event.pointerId);
    finishReturn();
  }
  function cancelAll() {
    for (const id of fingers.keys()) player.cancel(id);
    fingers.clear();
    finishReturn();
  }
  window.addEventListener("pointercancel", cancel, options);
  bed.addEventListener("lostpointercapture", (event) => {
    if (!returning) cancel(event);
  }, options);
  bed.addEventListener("click", (event) => {
    const key = keyAt(event.target);
    // WebKit's compatibility click can have a different pointer id.
    if (!key || Math.abs(event.timeStamp - lastUp) < 500) return;
    const id = Symbol();
    play(id, key, event.clientY);
    fingers.delete(id);
    player.lift(id);
  }, options);
  window.addEventListener("blur", cancelAll, options);
  window.addEventListener("pagehide", cancelAll, options);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancelAll();
  }, options);
  return {
    configure(next) { player = next; },
    returnToDesk() { returning = true; },
    dispose() {
      if (returning && fingers.size) return;
      controller.abort();
      cancelAll();
    },
  };
}
