import { describe, expect, it } from 'vitest';
import { Keyboard, type KeyboardScreen } from './keyboard';
import { MouseButtons } from './mouse';

// The mouse's buttons (C-61): on a player's pitch screen, the left button
// held is zoomies and the right button's press jumps, pressed on the pitch
// alone, by PointerEvent.buttons, a mouse's pointer's alone; the right's
// press kept until the next read; the context menu kept off the pitch;
// released with the keyboard. On Node's own EventTarget and Event, whose
// dispatch follows the DOM's, with a pointer event's fields set on the
// event.

/** A window as the keyboard uses one: its own events and its document's visibility. */
class FakeWindow extends EventTarget {
  readonly document = Object.assign(new EventTarget(), { visibilityState: 'visible' as DocumentVisibilityState });
}

/** The pitch, as a press's target: the host's onPitch says it is. */
const PITCH = new EventTarget();
/** A button over it, or anything else that isn't the pitch. */
const BUTTON = new EventTarget();

const NONE = 0;
const LEFT = 1;
const RIGHT = 2;
const BOTH = 3;
const MIDDLE = 4;

interface PointerOptions {
  /** PointerEvent.button: the button whose press or release it is; none set, as a move's -1 reads. */
  readonly button?: number;
  readonly at?: number;
  readonly target?: EventTarget;
  readonly pointerType?: string;
  readonly ctrl?: boolean;
  readonly alt?: boolean;
  readonly meta?: boolean;
}

/** A pointer event with `buttons` held after it, dispatched on the window, returned to read its default. */
function pointer(w: EventTarget, type: string, buttons: number, o: PointerOptions = {}): Event {
  const e = new Event(type, { cancelable: true });
  Object.defineProperties(e, {
    pointerType: { value: o.pointerType ?? 'mouse' }, buttons: { value: buttons }, button: { value: o.button ?? -1 }, timeStamp: { value: o.at ?? 0 },
    ctrlKey: { value: o.ctrl ?? false }, altKey: { value: o.alt ?? false }, metaKey: { value: o.meta ?? false },
    target: { value: o.target ?? PITCH },
  });
  w.dispatchEvent(e);
  return e;
}

/** A context menu's event at `target`, returned to read whether its default was prevented. */
function contextMenu(w: EventTarget, target: EventTarget): Event {
  const e = new Event('contextmenu', { cancelable: true });
  Object.defineProperty(e, 'target', { value: target });
  w.dispatchEvent(e);
  return e;
}

/** The mouse on a fake window, playing while the test says so, its pitch PITCH. */
function mouse(): { w: FakeWindow; m: MouseButtons; play: (on: boolean) => void } {
  const w = new FakeWindow();
  let playing = true;
  const m = new MouseButtons(w as unknown as Window, { playing: () => playing, onPitch: (t) => t === PITCH });
  return { w, m, play: (on) => (playing = on) };
}

describe("the mouse's buttons (C-61)", () => {
  it('holds zoomies on the left button, read as held at each read, and lets it go on its release', () => {
    const { w, m } = mouse();
    expect(m.read()).toEqual({ zoomies: false, jump: false, changedAtMs: null });
    pointer(w, 'pointerdown', LEFT, { at: 10 });
    expect(m.read()).toEqual({ zoomies: true, jump: false, changedAtMs: 10 });
    pointer(w, 'pointermove', LEFT, { at: 20 });
    expect(m.read(), 'still held, no change').toEqual({ zoomies: true, jump: false, changedAtMs: null });
    pointer(w, 'pointerup', NONE, { at: 30 });
    expect(m.read()).toEqual({ zoomies: false, jump: false, changedAtMs: 30 });
    // A tap between two reads is gone by the second, as a Shift tapped between them is.
    pointer(w, 'pointerdown', LEFT, { at: 40 });
    pointer(w, 'pointerup', NONE, { at: 41 });
    expect(m.read().zoomies).toBe(false);
  });

  it('jumps on the right button, its press kept until the next read, once a press', () => {
    const { w, m } = mouse();
    pointer(w, 'pointerdown', RIGHT, { at: 5 });
    pointer(w, 'pointerup', NONE, { at: 6 });
    expect(m.read(), 'a click shorter than a tick').toEqual({ zoomies: false, jump: true, changedAtMs: 5 });
    expect(m.read().jump, 'once').toBe(false);
    pointer(w, 'pointerdown', RIGHT);
    expect(m.read().jump).toBe(true);
    pointer(w, 'pointermove', RIGHT);
    expect(m.read().jump, 'held, not pressed again').toBe(false);
  });

  it("reads a second button's press and release from a pointermove, as a chord comes", () => {
    const { w, m } = mouse();
    pointer(w, 'pointerdown', LEFT);
    expect(m.read().zoomies).toBe(true);
    pointer(w, 'pointermove', BOTH, { at: 7 });
    expect(m.read(), 'the right pressed with the left held').toEqual({ zoomies: true, jump: true, changedAtMs: 7 });
    pointer(w, 'pointermove', RIGHT, { at: 9 });
    expect(m.read(), 'the left let go, the right still held').toEqual({ zoomies: false, jump: false, changedAtMs: 9 });
    pointer(w, 'pointermove', BOTH, { at: 11 });
    expect(m.read(), 'the left pressed again, the right still held').toEqual({ zoomies: true, jump: false, changedAtMs: 11 });
    pointer(w, 'pointermove', LEFT);
    expect(m.read(), 'the right let go, the left still held').toEqual({ zoomies: true, jump: false, changedAtMs: null });
    pointer(w, 'pointerup', NONE, { at: 13 });
    expect(m.read(), 'both let go').toEqual({ zoomies: false, jump: false, changedAtMs: 13 });
    pointer(w, 'pointerdown', MIDDLE);
    expect(m.read(), 'the middle button drives nothing').toEqual({ zoomies: false, jump: false, changedAtMs: null });
  });

  it("takes a down's own button as pressed and an up's as let go, whatever their buttons say", () => {
    const { w, m } = mouse();
    // A tap read late, as macOS's engines can: the down's buttons already empty.
    pointer(w, 'pointerdown', NONE, { button: 2, at: 21 });
    pointer(w, 'pointerup', NONE, { button: 2, at: 22 });
    expect(m.read(), "a quick tap of the right button").toEqual({ zoomies: false, jump: true, changedAtMs: 21 });
    pointer(w, 'pointerdown', NONE, { button: 0, at: 23 });
    expect(m.read(), 'the left, its down read late').toEqual({ zoomies: true, jump: false, changedAtMs: 23 });
    pointer(w, 'pointerup', LEFT, { button: 0, at: 24 });
    expect(m.read(), 'and its up, its buttons read late').toEqual({ zoomies: false, jump: false, changedAtMs: 24 });
    // An up the page never saw leaves the right button down in the last buttons: its next down still jumps.
    pointer(w, 'pointerdown', RIGHT, { button: 2 });
    m.read();
    pointer(w, 'pointerdown', RIGHT, { button: 2, at: 25 });
    expect(m.read(), 'pressed again after a lost up').toEqual({ zoomies: false, jump: true, changedAtMs: 25 });
  });

  it("takes a mouse's pointer alone: a touch's and a pen's are the touch layer's", () => {
    const { w, m } = mouse();
    for (const pointerType of ['touch', 'pen']) {
      pointer(w, 'pointerdown', LEFT, { pointerType });
      pointer(w, 'pointermove', BOTH, { pointerType });
      expect(m.read(), pointerType).toEqual({ zoomies: false, jump: false, changedAtMs: null });
      pointer(w, 'pointerup', NONE, { pointerType });
    }
  });

  it('acts on a press on the pitch alone, while a player plays there, with no Ctrl, Alt or Meta held', () => {
    const { w, m, play } = mouse();
    pointer(w, 'pointerdown', BOTH, { target: BUTTON });
    expect(m.read(), 'pressed on a button').toEqual({ zoomies: false, jump: false, changedAtMs: null });
    pointer(w, 'pointermove', BOTH, { target: PITCH });
    expect(m.read(), "carried onto the pitch: no press of the pitch's").toEqual({ zoomies: false, jump: false, changedAtMs: null });
    pointer(w, 'pointerup', NONE);
    play(false);
    pointer(w, 'pointerdown', BOTH);
    expect(m.read(), 'off a player\'s pitch screen, or with the menu open').toEqual({ zoomies: false, jump: false, changedAtMs: null });
    pointer(w, 'pointerup', NONE);
    play(true);
    for (const held of [{ ctrl: true }, { alt: true }, { meta: true }]) {
      pointer(w, 'pointerdown', BOTH, held);
      expect(m.read(), JSON.stringify(held)).toEqual({ zoomies: false, jump: false, changedAtMs: null });
      pointer(w, 'pointerup', NONE);
    }
    pointer(w, 'pointerdown', BOTH);
    expect(m.read(), 'on the pitch').toEqual({ zoomies: true, jump: true, changedAtMs: 0 });
  });

  it("keeps the context menu off the pitch while a player plays there, and leaves it the browser's elsewhere", () => {
    const { w, play } = mouse();
    expect(contextMenu(w, PITCH).defaultPrevented, 'on the pitch').toBe(true);
    expect(contextMenu(w, BUTTON).defaultPrevented, 'on a button or a panel').toBe(false);
    play(false);
    expect(contextMenu(w, PITCH).defaultPrevented, 'with the menu open, or another screen').toBe(false);
  });

  it('lets go on release, a button still held acting again once it is pressed again', () => {
    const { w, m } = mouse();
    pointer(w, 'pointerdown', BOTH);
    m.release();
    expect(m.read(), 'the right press waiting dropped too').toEqual({ zoomies: false, jump: false, changedAtMs: null });
    pointer(w, 'pointermove', BOTH);
    expect(m.read().zoomies, 'still down, not pressed again').toBe(false);
    pointer(w, 'pointermove', NONE);
    pointer(w, 'pointerdown', LEFT, { at: 50 });
    expect(m.read(), 'pressed again').toEqual({ zoomies: true, jump: false, changedAtMs: 50 });
    pointer(w, 'pointercancel', LEFT, { at: 60 });
    expect(m.read(), 'a cancelled pointer lets go').toEqual({ zoomies: false, jump: false, changedAtMs: 60 });
  });

  it('takes its listeners off and lets go', () => {
    const { w, m } = mouse();
    pointer(w, 'pointerdown', LEFT);
    m.dispose();
    expect(m.read().zoomies).toBe(false);
    pointer(w, 'pointermove', BOTH);
    expect(m.read()).toEqual({ zoomies: false, jump: false, changedAtMs: null });
    expect(contextMenu(w, PITCH).defaultPrevented).toBe(false);
  });
});

describe('the keyboard with the mouse (C-61)', () => {
  /** A keyboard with the mouse, its screen set by the test. */
  function keyboard(): { w: FakeWindow; k: Keyboard; on: (s: KeyboardScreen) => void } {
    const w = new FakeWindow();
    let now: KeyboardScreen = 'pitch';
    const k = new Keyboard(w as unknown as Window, () => {}, () => now, (t) => t === PITCH);
    return { w, k, on: (s) => (now = s) };
  }

  it("reads the left button as zoomies and the right's press as a jump, one kind of input with the keys", () => {
    const { w, k } = keyboard();
    pointer(w, 'pointerdown', LEFT, { at: 3 });
    expect(k.read()).toMatchObject({ zoomies: true, jump: false, direction: null, changedAtMs: 3 });
    pointer(w, 'pointermove', BOTH, { at: 4 });
    expect(k.read()).toMatchObject({ zoomies: true, jump: true, changedAtMs: 4 });
    pointer(w, 'pointerup', NONE);
    expect(k.read()).toMatchObject({ zoomies: false, jump: false });
  });

  it('gives the earlier of the keys\' and the mouse\'s first changes', () => {
    const { w, k } = keyboard();
    const key = new Event('keydown', { cancelable: true });
    Object.defineProperties(key, { code: { value: 'KeyW' }, repeat: { value: false }, timeStamp: { value: 20 }, ctrlKey: { value: false }, altKey: { value: false }, metaKey: { value: false } });
    w.dispatchEvent(key);
    pointer(w, 'pointerdown', RIGHT, { at: 12 });
    expect(k.read().changedAtMs).toBe(12);
  });

  it('lets the mouse go off a player\'s pitch screen and on blur', () => {
    const { w, k, on } = keyboard();
    pointer(w, 'pointerdown', BOTH);
    on('menu');
    expect(k.read()).toMatchObject({ zoomies: false, jump: false });
    on('pitch');
    expect(k.read().zoomies, 'held since before the menu: pressed again to act').toBe(false);
    pointer(w, 'pointerup', NONE);
    pointer(w, 'pointerdown', LEFT);
    w.dispatchEvent(new Event('blur'));
    expect(k.read().zoomies, 'blur').toBe(false);
  });

  it('plays no mouse without onPitch', () => {
    const w = new FakeWindow();
    const k = new Keyboard(w as unknown as Window, () => {}, () => 'pitch');
    pointer(w, 'pointerdown', BOTH);
    expect(k.read()).toMatchObject({ zoomies: false, jump: false });
    expect(contextMenu(w, PITCH).defaultPrevented).toBe(false);
  });
});
