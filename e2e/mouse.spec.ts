// The mouse's buttons through the real page, in each engine (C-61; PLAN
// D-29, L81, L83): Practice's Pre-match at the gate's 640 × 360 and stored
// low quality, every read the hook's, polled every 50 ms, never on
// animation frames (C-6), the mouse Playwright's own, whose events the
// browser makes pointer events of:
// - no hints before a control is used; the left button held on the pitch
//   with no key, as a click there holds it: zoomies sent, through ticks
//   enough to sample it, but nothing zooming and still no hint, zoomies
//   being used once it's held with a direction;
// - W held, the keyboard and mouse's hints from its first use; the left
//   button held on Pre-match's panel, a press off the pitch: no zoomies
//   sent and none shown, through ticks enough to sample it, its hint line
//   kept;
// - the left button held on the pitch with W: zooming, the HUD's meter
//   falling, the zoomies line cleared; the right button pressed while the
//   left is held, a chord the browser reports as a pointermove: a jump,
//   and the jump line cleared; and the left let go, W still held: zoomies
//   no longer sent;
// - the right button alone on the pitch: a jump, its context menu's
//   default prevented;
// - the focus on Ready all along, and Ready not pressed: a press on the
//   pitch keeps it there (§4.9).
// The guard watches the page, which contacts nothing: Practice opens no
// room.

import { heldDirection, ZOOMIES } from '../src/core/sim/input';
import { AIRBORNE, ZOOMING } from '../src/core/sim/state';
import type { Control } from '../src/input/source';
import type { Inspection } from '../src/main';
import { expect, expectWebGL2, test } from './lib/guards';
import { hintsOf, hudOf, smallViewport } from './lib/page';
import { expectNothingContacted, focused, PracticeRun, SHOWN_MS } from './lib/practice';

test.use({ viewport: smallViewport });

/** Load, Practice's setup and Pre-match, then the presses, each wait SHOWN_MS at most: a 25 s run at worst so
 *  made, twice. */
const MOUSE_TEST_MS = 60_000;
/** A point of the pitch at the gate's 640 × 360, clear of Pre-match's panel, the HUD's bar and its gauges, as
 *  e2e/practice.spec.ts' own. */
const ON_THE_PITCH = { x: 160, y: 216 } as const;
/** Ticks a press off the pitch is held through, every one sampled, before it's judged to send nothing: a
 *  test's span, not a setting. */
const HELD_TICKS = 12;
/** The six controls each kind's hints list, in the panel's order (src/input/hints.ts' CONTROLS). */
const SIX: readonly Control[] = ['run', 'zoomies', 'jump', 'pounce', 'bark', 'view'];
/** A kind's hint lines left once `used` have been. */
const left = (...used: Control[]): Control[] => SIX.filter((c) => !used.includes(c));

type Mine = NonNullable<NonNullable<Inspection['match']>['mine']>;
const mine = (i: Inspection): Mine => i.match!.mine!;

/** The origin every request stays under (P10): the preview's. */
const originOf = (baseURL: string | undefined): string => `${new URL(baseURL!).origin}/`;

test('the left button holds zoomies and the right button jumps, pressed on the pitch alone (C-61)', async ({ page, guard, baseURL }, testInfo) => {
  test.setTimeout(MOUSE_TEST_MS);
  const run = new PracticeRun(page, testInfo, 'controls');
  await run.measured(async () => {
    await expectWebGL2(page);
    await run.load('./');
    const pre = await run.practice();
    expect(hintsOf(pre), 'no hints before any control is used').toMatchObject({ shown: null, seen: [] });
    // Each context menu's event, as the window's last listener sees it: whether its default was prevented.
    await page.evaluate(() => {
      const seen: boolean[] = [];
      (window as unknown as { __menus: boolean[] }).__menus = seen;
      addEventListener('contextmenu', (e) => seen.push(e.defaultPrevented));
    });
    const menus = (): Promise<boolean[]> => page.evaluate(() => (window as unknown as { __menus: boolean[] }).__menus);

    // The left button on the pitch with no key: zoomies sent, but nothing to speed, so no zooming and no hint.
    await page.mouse.move(ON_THE_PITCH.x, ON_THE_PITCH.y);
    await page.mouse.down();
    try {
      const from = (await run.poll()).match!.localTick;
      const held = await run.until((i) => i.match!.localTick >= from + HELD_TICKS && (i.controls!.lastInput! & ZOOMIES) !== 0, {
        what: `zoomies sent, ${HELD_TICKS} ticks of the left button held on the pitch with no key`, timeoutMs: SHOWN_MS,
      });
      expect(heldDirection(held.controls!.lastInput!), 'a direction sent with no key held').toBe(false);
      expect(mine(held).anim, 'zooming with no direction').not.toBe(ZOOMING);
      expect(hintsOf(held), 'no hint used by zoomies held with no direction').toMatchObject({ shown: null, seen: [] });
    } finally {
      await page.mouse.up();
    }

    await page.keyboard.down('KeyW');
    try {
      await run.hints('keyboard', left('run'), "the keyboard and mouse's, once W ran");
      // A press off the pitch, on Pre-match's panel, its pack list: no zoomies, through ticks enough to sample it.
      const list = await page.locator('[data-test="pack-0"]').boundingBox();
      expect(list, "Pre-match's pack list, drawn").not.toBeNull();
      await page.mouse.move(list!.x + list!.width / 2, list!.y + list!.height / 2);
      await page.mouse.down();
      try {
        const from = (await run.poll()).match!.localTick;
        const held = await run.until((i) => i.match!.localTick >= from + HELD_TICKS, { what: `${HELD_TICKS} ticks of the left button held on the panel`, timeoutMs: SHOWN_MS });
        expect((held.controls!.lastInput! & ZOOMIES) !== 0, 'zoomies sent for a press on the panel').toBe(false);
        expect(mine(held).anim, 'zooming from a press on the panel').not.toBe(ZOOMING);
        expect(hintsOf(held)?.lines, 'the zoomies line kept').toEqual(left('run'));
      } finally {
        await page.mouse.up();
      }
      // The left button on the pitch, with W: zooming, the HUD's meter falling, its hint line cleared.
      await page.mouse.move(ON_THE_PITCH.x, ON_THE_PITCH.y);
      await page.mouse.down();
      try {
        const zooming = await run.until((i) => mine(i).anim === ZOOMING && (hudOf(i)?.meter ?? 1) < 1, {
          what: "the left button's zoomies, the HUD's meter falling", timeoutMs: SHOWN_MS,
        });
        await run.hints('keyboard', left('run', 'zoomies'), "the keyboard and mouse's, once the left button zoomed");
        // The right button pressed with the left still held: the browser's pointermove, its buttons both.
        await page.mouse.down({ button: 'right' });
        try {
          await run.until((i) => mine(i).takeOffTick !== mine(zooming).takeOffTick, { what: 'a jump, by the right button pressed while zooming', timeoutMs: SHOWN_MS });
        } finally {
          await page.mouse.up({ button: 'right' });
        }
      } finally {
        await page.mouse.up();
      }
      // The left button let go, W still held: zoomies no longer sent, the run still is.
      await run.until((i) => (i.controls!.lastInput! & ZOOMIES) === 0 && heldDirection(i.controls!.lastInput!), {
        what: 'zoomies let go with the left button, W still running', timeoutMs: SHOWN_MS,
      });
    } finally {
      await page.keyboard.up('KeyW');
    }
    await run.hints('keyboard', left('run', 'zoomies', 'jump'), "the keyboard and mouse's, once the right button jumped");
    const landed = await run.until((i) => mine(i).anim !== AIRBORNE, { what: 'landed', timeoutMs: SHOWN_MS });
    // The right button alone: a jump, its context menu kept off the pitch.
    await page.mouse.click(ON_THE_PITCH.x, ON_THE_PITCH.y, { button: 'right' });
    await run.until((i) => mine(i).takeOffTick !== mine(landed).takeOffTick, { what: 'a jump, by a right click', timeoutMs: SHOWN_MS });
    const seen = await menus();
    expect(seen.length, 'the right button opened a context menu each time, as the browser fires one').toBeGreaterThan(0);
    expect(seen.every((prevented) => prevented), `each context menu on the pitch prevented, of ${JSON.stringify(seen)}`).toBe(true);
    // The focus stays on Ready through every press on the pitch, and none pressed it (§4.9).
    expect(await focused(page), 'Ready, still focused after the presses').toBe('ready');
    await expect(page.locator('[data-test="ready"]'), 'Ready not pressed by a mouse button').toHaveText('Ready');
  });
  await expectNothingContacted(page, guard, { origin: originOf(baseURL) });
});
