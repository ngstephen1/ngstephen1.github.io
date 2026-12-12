// Measured in the 1672 × 941 desk photograph, from the low E to the high E.
export const deskGuitarLayout = {
  nut: { x: 86, y: 208, spacing: 4.5 },
  bridge: { x: 41, y: 575, spacing: 6.5 },
};

export function locateDeskString(surface, event, { nut, bridge }) {
  const { x, y } = new DOMPoint(event.clientX, event.clientY)
    .matrixTransform(surface.getScreenCTM().inverse());
  const along = (y - nut.y) / (bridge.y - nut.y);
  const left = nut.x + along * (bridge.x - nut.x);
  const spacing = nut.spacing + along * (bridge.spacing - nut.spacing);
  return { along, across: (x - left) / spacing };
}

// One set of listeners owns a gesture from press through release, even if the
// full studio takes over while the visitor is still sweeping across the desk.
export function bindGuitarPicking(element, settings) {
  const pointers = new Map();
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const onString = (along) => along >= 0 && along <= 1;
  let lastGesture;

  function stringAt(point, pitches) {
    const string = Math.round(point.across);
    return !point.bridge && onString(point.along) && string >= 0 && string < pitches.length ? string : null;
  }

  function pick(stroke, string, strength, time, along) {
    if (!settings.pluck(string, stroke.pitches[string], strength, stroke, time, along)) return;
    stroke.lastString = string;
    stroke.played = true;
  }

  function press(event) {
    if (event.button !== 0) return;
    if (!pointers.size) settings.onHold?.();
    const point = settings.locate(event);
    const stroke = {
      pitches: settings.pitches,
      clientX: event.clientX,
      clientY: event.clientY,
      time: event.timeStamp,
      travel: 0,
      lastString: null,
      muted: point.bridge,
    };
    lastGesture = null;
    pointers.set(event.pointerId, stroke);
    event.preventDefault();
    element.focus({ preventScroll: true });
    element.setPointerCapture(event.pointerId);
    if (point.bridge) {
      settings.damp();
      return;
    }
    const string = stringAt(point, stroke.pitches);
    if (string !== null) {
      const strength = event.pointerType === "pen" ? 0.55 + event.pressure * 0.6 : 0.78;
      pick(stroke, string, strength, event.timeStamp, point.along);
    }
  }

  function travel(event, stroke) {
    if (!stroke || stroke.muted) return;
    const distance = Math.hypot(event.clientX - stroke.clientX, event.clientY - stroke.clientY);
    if (!distance) return;
    // A single event can span six wires. Interpolate in the current instrument coordinates.
    const previous = settings.locate(stroke);
    const point = settings.locate(event);
    const delta = point.across - previous.across;
    const speed = distance / Math.max(1, event.timeStamp - stroke.time);
    if (delta) {
      const direction = Math.sign(delta);
      for (let i = 0; i < stroke.pitches.length; i++) {
        const string = direction > 0 ? i : stroke.pitches.length - 1 - i;
        const t = (string - direction * 0.16 - previous.across) / delta;
        if (t <= 0 || t > 1 || string === stroke.lastString) continue;
        const along = previous.along + (point.along - previous.along) * t;
        const onBridge = settings.bridgeStart != null && along > settings.bridgeStart;
        if (!onBridge && onString(along)) {
          const time = stroke.time + t * (event.timeStamp - stroke.time);
          pick(stroke, string, Math.min(1.15, 0.52 + speed * 0.32), time, along);
        }
      }
    }
    if (!onString(point.along) || Math.abs(point.across - stroke.lastString) > 0.5)
      stroke.lastString = null;
    stroke.travel += distance;
    stroke.clientX = event.clientX;
    stroke.clientY = event.clientY;
    stroke.time = event.timeStamp;
  }

  function move(event) {
    const stroke = pointers.get(event.pointerId);
    if (!stroke) return;
    for (const point of event.getCoalescedEvents?.() ?? []) travel(point, stroke);
    travel(event, stroke);
  }
  function lift(event) {
    const stroke = pointers.get(event.pointerId);
    if (!stroke) return;
    travel(event, stroke);
    if (stroke.travel && !stroke.muted) {
      const point = settings.locate(event);
      const string = stringAt(point, stroke.pitches);
      if (string !== null && string !== stroke.lastString) {
        pick(stroke, string, 0.78, event.timeStamp, point.along);
      }
    }
    if (stroke.played) settings.unlock();
    lastGesture = {
      time: event.timeStamp,
      played: stroke.played,
      bodyTap: !stroke.played && !stroke.muted && stroke.travel <= 7,
    };
    pointers.delete(event.pointerId);
  }
  function cancel(event) {
    const stroke = pointers.get(event.pointerId);
    if (stroke) stroke.cancelled = true;
    pointers.delete(event.pointerId);
  }
  function cancelAll() {
    for (const stroke of pointers.values()) stroke.cancelled = true;
    pointers.clear();
    lastGesture = null;
  }
  function click(event) {
    const last = lastGesture;
    lastGesture = null;
    if (event.detail === 0 && !event.pointerType) {
      settings.onBodyTap?.();
      return;
    }
    if (last && Math.abs(event.timeStamp - last.time) < 700) {
      if (last.played) settings.unlock();
      else if (last.bodyTap) settings.onBodyTap?.();
      return;
    }
    // Some accessibility and mouse tools send only a click at the chosen point.
    const point = settings.locate(event);
    const string = stringAt(point, settings.pitches);
    if (point.bridge) settings.damp();
    else if (string !== null) {
      settings.pluck(string, settings.pitches[string], 0.78, {}, event.timeStamp, point.along);
    } else settings.onBodyTap?.();
  }

  element.addEventListener("pointerdown", press, options);
  element.addEventListener("pointermove", move, options);
  element.addEventListener("pointerup", lift, options);
  element.addEventListener("pointercancel", cancel, options);
  element.addEventListener("lostpointercapture", cancel, options);
  element.addEventListener("click", click, options);
  window.addEventListener("blur", cancelAll, options);
  window.addEventListener("pagehide", cancelAll, options);
  return {
    configure(next) {
      if (pointers.size && !settings.onHold) next.onHold?.();
      settings = next;
    },
    dispose() {
      cancelAll();
      listeners.abort();
    },
  };
}
