// The mouse's buttons (C-61, the owner's request of 2026-12-03: "Let the
// mouse control your terrier similarly to the way it does on Rocket
// League"): on a player's pitch screen with no menu open, the left button
// held is zoomies and the right button's press jumps, as Rocket League's
// left and right buttons boost and jump, while W, A, S and D still run.
// The keyboard's device reads it (src/input/keyboard.ts), so the keyboard
// and the mouse are one kind of input, with one panel of hints.
// - Only a press on the pitch itself acts: the host's onPitch says which
//   targets are, the pitch screen's own element under the layers that let
//   a press through, so a press on a button, Pre-match's panel or the
//   invite's code does what it did before. A press with Ctrl, Alt or Meta
//   held drives nothing, as a key with one does.
// - By PointerEvent.buttons, of a mouse's pointer alone, a touch's and a
//   pen's being the touch layer's: a second button pressed while one is
//   held comes as a pointermove, not a pointerdown, so each event's buttons
//   is compared with the last one's, a press being a bit that's new. A
//   pointerdown's own button is pressed, and a pointerup's let go, whatever
//   its buttons says: on macOS the engines read buttons from what's held as
//   the event is handled, which a tap's quick down and up can miss, and an
//   up the page never saw would leave the last buttons stale.
// - The right button's press is kept until the next read, so a click
//   shorter than a tick still jumps, as a key's press is (D-10); the left
//   button is read as it's held at each read, as Shift is.
// - The context menu the right button opens is kept off the pitch on a
//   player's pitch screen; everywhere else it's the browser's.
// - Released on blur, on a hidden page and off the pitch, with the
//   keyboard: a button still held then acts again once it's pressed again.
// Each read reports the event time of the first change it shows, for the
// key-to-screen figure (R-6, src/input/controls.ts). New with C-61.
// Three-free.

/** PointerEvent.buttons' bits: the primary button, the left on a right-handed mouse, and the secondary. */
const LEFT = 1;
const RIGHT = 2;
/** Each PointerEvent.button's bit in buttons: the primary, the auxiliary, the secondary, back and forward. */
const BITS: readonly number[] = [LEFT, 4, RIGHT, 8, 16];

/** The pointer events whose buttons the mouse reads. */
const POINTER_EVENTS: readonly string[] = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'];

/** What a read of the mouse gives the keyboard's device. */
export interface MouseRead {
  /** The left button, held on the pitch. */
  readonly zoomies: boolean;
  /** The right button, pressed on the pitch since the last read. */
  readonly jump: boolean;
  readonly changedAtMs: number | null;
}

export interface MouseOptions {
  /** A player's pitch screen with no menu open, the keyboard's 'pitch': the mouse plays there alone. */
  readonly playing: () => boolean;
  /** A press's target is the pitch itself, not a control or a panel over it. */
  readonly onPitch: (target: EventTarget | null) => boolean;
}

export class MouseButtons {
  private readonly o: MouseOptions;
  /** The buttons held at the last pointer event of a mouse. */
  private buttons = 0;
  private left = false;
  private jump = false;
  private changedAt: number | null = null;
  private readonly detach: () => void;

  constructor(target: Window, o: MouseOptions) {
    this.o = o;
    const pointer = (e: Event): void => this.pointer(e as PointerEvent);
    const menu = (e: Event): void => {
      if (this.o.playing() && this.o.onPitch(e.target)) e.preventDefault();
    };
    // Capture, so a listener that stops one on its way down never hides a button's change from the mouse;
    // as an object, which Node's removeEventListener reads, as it doesn't a bare true.
    const capture = { capture: true } as const;
    for (const type of POINTER_EVENTS) target.addEventListener(type, pointer, capture);
    target.addEventListener('contextmenu', menu, capture);
    this.detach = () => {
      for (const type of POINTER_EVENTS) target.removeEventListener(type, pointer, capture);
      target.removeEventListener('contextmenu', menu, capture);
    };
  }

  /** The left button as held now, and the right's press and the first change since the last read. */
  read(): MouseRead {
    const read: MouseRead = { zoomies: this.left, jump: this.jump, changedAtMs: this.changedAt };
    this.jump = false;
    this.changedAt = null;
    return read;
  }

  /** Nothing held and no press waiting; a button still down acts again once it's pressed again. */
  release(): void {
    this.left = false;
    this.jump = false;
    this.changedAt = null;
  }

  dispose(): void {
    this.detach();
    this.release();
  }

  private pointer(e: PointerEvent): void {
    if (e.pointerType !== 'mouse') return;
    const was = this.buttons;
    const own = e.type === 'pointerdown' || e.type === 'pointerup' ? (BITS[e.button] ?? 0) : 0;
    let now = e.type === 'pointercancel' ? 0 : e.buttons;
    if (e.type === 'pointerdown') now |= own;
    else now &= ~own;
    this.buttons = now;
    if ((was & ~now & LEFT) !== 0 && this.left) {
      this.left = false;
      this.changedAt ??= e.timeStamp;
    }
    const pressed = (now & ~was) | (e.type === 'pointerdown' ? own : 0);
    if (pressed === 0 || e.ctrlKey || e.altKey || e.metaKey) return;
    if (!this.o.playing() || !this.o.onPitch(e.target)) return;
    if ((pressed & LEFT) !== 0) this.left = true;
    if ((pressed & RIGHT) !== 0) this.jump = true;
    if ((pressed & (LEFT | RIGHT)) !== 0) this.changedAt ??= e.timeStamp;
  }
}
