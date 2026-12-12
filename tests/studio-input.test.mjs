// Run with node --experimental-default-type=module --test tests/studio-input.test.mjs
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { bindPiano } from "../src/components/studio/pianoPlaying.js";
import { bindGuitarPicking } from "../src/components/studio/guitarPicking.js";

// Native event targets let us test the same controllers that run in the
// exported HTML, without a React renderer, synthesizer or browser permission.
beforeEach(() => {
  globalThis.window = new EventTarget();
  globalThis.document = new EventTarget();
});
afterEach(() => {
  delete globalThis.window;
  delete globalThis.document;
});

function instrument() {
  const surface = new EventTarget();
  surface.focus = () => {};
  surface.setPointerCapture = () => {};
  surface.closest = () => surface;
  surface.contains = node => node === surface;
  surface.hasAttribute = () => true;
  surface.getBoundingClientRect = () => ({ top: 0, height: 100 });
  return surface;
}

function send(target, type, id, x = 0, y = 0) {
  const event = new Event(type, { cancelable: true });
  target.dispatchEvent(Object.assign(event, {
    pointerId: id, pointerType: "touch", button: 0, clientX: x, clientY: y,
  }));
}

test("a held piano note changes owner on hydration without a second attack", () => {
  const bed = instrument();
  const events = [];
  const controller = bindPiano(bed, { press: id => events.push(["early", id]) });
  send(bed, "pointerdown", 3);
  controller.configure({
    press: id => events.push(["late", id]),
    lift: id => events.push(["lift", id]),
  });
  send(window, "pointerup", 3);
  send(bed, "click", 27); // compatibility click with a different pointer id
  assert.deepEqual(events, [["early", 3], ["lift", 3]]);
  controller.dispose();
});

test("a chord keeps independent dynamics, cancellation and lifts across views", () => {
  const bed = instrument();
  const held = new Map();
  const controller = bindPiano(bed, {
    press: (id, _, strength) => held.set(id, strength),
    cancel: id => held.delete(id),
    lift: id => held.delete(id),
  });
  send(bed, "pointerdown", 5, 0, 10);
  send(bed, "pointerdown", 6, 0, 90);
  assert.ok(held.get(5) < held.get(6));
  send(window, "pointercancel", 5);
  controller.returnToDesk();
  controller.dispose();
  send(bed, "lostpointercapture", 6);
  assert.deepEqual([...held.keys()], [6]);
  send(window, "pointerup", 6);
  assert.equal(held.size, 0);
});

function guitar() {
  const surface = instrument();
  const picks = [];
  let mutes = 0;
  const controller = bindGuitarPicking(surface, {
    pitches: [40, 45, 50, 55, 59, 64],
    bridgeStart: 0.94,
    locate: ({ clientX, clientY }) => ({
      along: clientX, across: clientY, bridge: clientX > 0.94,
    }),
    pluck: (string, pitch, strength, stroke, time, along) => {
      picks.push({ string, pitch, time, along });
      return true;
    },
    damp: () => mutes++,
    unlock() {},
  });
  return { surface, picks, controller, mutes: () => mutes };
}

test("a single movement across six strings plays each crossing in order", () => {
  for (const order of [[0, 1, 2, 3, 4, 5], [5, 4, 3, 2, 1, 0]]) {
    const { surface, picks, controller } = guitar();
    send(surface, "pointerdown", 9, 0.48, order[0]);
    assert.equal(picks.length, 1);
    send(surface, "pointermove", 9, 0.9, order[5]);
    send(surface, "pointerup", 9, 0.9, order[5]);
    send(surface, "click", 9, 0.9, order[5]);
    assert.deepEqual(picks.map(p => p.string), order);
    for (let i = 1; i < picks.length; i++) {
      assert.ok(picks[i].along > picks[i - 1].along);
      assert.ok(picks[i].time >= picks[i - 1].time);
    }
    controller.dispose();
  }
});

test("the bridge damps without triggering an adjacent pick on lift", () => {
  const { surface, picks, controller, mutes } = guitar();
  send(surface, "pointerdown", 9, 0.97, 2);
  send(surface, "pointerup", 9, 0.8, 3);
  assert.equal(mutes(), 1);
  assert.equal(picks.length, 0);
  controller.dispose();
});
