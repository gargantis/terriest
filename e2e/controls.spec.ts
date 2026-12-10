// C-62's controls through the real page, in each engine (PLAN D-7, D-29,
// L74, L77, L79): Practice's Pre-match at the gate's 640 × 360 and stored
// low quality, under C-62's defaults, as a new visitor's settings hold them,
// every read the hook's, polled every 50 ms, never on animation frames (C-6):
// - the keys and the mouse: the right button jumps; Space switches the view
//   and jumps nothing; Shift sends nothing; W sends the nose frame straight
//   ahead and runs without turning; W with D turns clockwise, as the grip
//   allows at a run; S brakes and
//   backs up; the left button alone zooms straight ahead; the hints name
//   Rocket League's keys and car steering;
// - the gamepad, the specs' stub: the right trigger forward and with the
//   stick right a turn clockwise, the left trigger back, the right face
//   button alone zoomies straight ahead, the top one the view, the right
//   shoulder a bark and the bottom one a jump;
// - Settings' choices, in the match menu's panel: the defaults checked, then
//   "Where you point" and terriest's keys picked, stored, and in force at
//   once: W runs in the ball frame, Space jumps and Shift is zoomies;
// - in Chromium, whose CDP makes the touches, touch steered like a car, as
//   Settings can have it: the stick's hint says it drives, and the stick up
//   sends the nose frame straight ahead and the stick left a turn.
// The guard watches the page, which contacts nothing: Practice opens no room.

import { config, type ControlLayout, type PlayerSteering } from '../src/config';
import { FRAME_BALL, FRAME_NOSE, frameOf, heldDirection, stepOf, ZOOMIES } from '../src/core/sim/input';
import { ZOOMING } from '../src/core/sim/state';
import type { Inspection } from '../src/main';
import { DEFAULT_SETTINGS, SETTINGS_KEY } from '../src/storage/schema';
import { setButton, setStick } from './lib/gamepad';
import { expect, expectWebGL2, test } from './lib/guards';
import { hintsOf, smallViewport, touchOf } from './lib/page';
import { expectNothingContacted, PracticeRun, SHOWN_MS } from './lib/practice';
import { Fingers, pointIn } from './lib/touch';

test.use({ viewport: smallViewport });

/** Load, Practice's setup and Pre-match, then the presses, each wait SHOWN_MS at most. */
const CONTROLS_TEST_MS = 90_000;
/** C-62's defaults, read from the settings' defaults, which a spec seeds over SPEC_CONTROLS, terriest's own
 *  (e2e/lib/page.ts), as a new visitor's settings hold them. */
const DEFAULTS = { steering: DEFAULT_SETTINGS.steering, touchSteering: DEFAULT_SETTINGS.touchSteering, layout: DEFAULT_SETTINGS.layout };
/** A point of the pitch at the gate's 640 × 360, clear of Pre-match's panel, the HUD's bar and its gauges, as
 *  e2e/mouse.spec.ts' own. */
const ON_THE_PITCH = { x: 160, y: 216 } as const;
/** Ticks a key's input is held through before it's judged, every one sampled: a test's span, not a setting. */
const HELD_TICKS = 12;
/** The standard mapping's buttons as Rocket League's layout has them (src/input/gamepad.ts' PAD_LAYOUTS),
 *  written out: the specs' own numbers, never read from the table they check. */
const RL_PAD = { jump: 0, zoomies: 1, pounce: 2, view: 3, bark: 5, forward: 7, back: 6 } as const;

type Mine = NonNullable<NonNullable<Inspection['match']>['mine']>;
const mine = (i: Inspection): Mine => i.match!.mine!;
const input = (i: Inspection): number => i.controls!.lastInput!;
/** The heading's turn from a to b, clockwise, in turns, in [0, 1). */
const clockwise = (a: number, b: number): number => ((((a - b) / (2 * Math.PI)) % 1) + 1) % 1;

/** The origin every request stays under (P10): the preview's. */
const originOf = (baseURL: string | undefined): string => `${new URL(baseURL!).origin}/`;

test('the defaults pin C-62: steering like a car on the keys and the pad, where you point on touch, and Rocket League’s layout', () => {
  expect(DEFAULTS).toEqual({ steering: 'vehicle', touchSteering: 'anchored', layout: 'rocket-league' } satisfies {
    steering: PlayerSteering; touchSteering: PlayerSteering; layout: ControlLayout;
  });
});

test('the keys and the mouse drive like a car, in Rocket League’s layout, by default (C-62)', async ({ page, guard, baseURL }, testInfo) => {
  test.setTimeout(CONTROLS_TEST_MS);
  const run = new PracticeRun(page, testInfo, 'controls');
  await run.measured(async () => {
    await expectWebGL2(page);
    await run.load('./', { settings: DEFAULTS });
    const pre = await run.practice();
    await page.mouse.move(ON_THE_PITCH.x, ON_THE_PITCH.y);

    // The right button jumps, from the kickoff spot, on the floor.
    await page.mouse.click(ON_THE_PITCH.x, ON_THE_PITCH.y, { button: 'right' });
    const jumped = await run.until((i) => mine(i).takeOffTick !== mine(pre).takeOffTick, { what: 'a jump, by a right click', timeoutMs: SHOWN_MS });

    // Space switches the view, and jumps nothing.
    const view = jumped.controls!.view;
    const jumps = jumped.controls!.presses.jump;
    await page.keyboard.press('Space');
    const viewed = await run.until((i) => i.controls!.view !== view, { what: 'the view switched by Space', timeoutMs: SHOWN_MS });
    expect(viewed.controls!.presses.jump, 'Space jumped').toBe(jumps);
    await page.keyboard.press('Space');
    await run.until((i) => i.controls!.view === view, { what: 'the view switched back by Space', timeoutMs: SHOWN_MS });

    // Shift sends nothing: Rocket League's powerslide, which terriest hasn't.
    await page.keyboard.down('ShiftLeft');
    try {
      const from = (await run.poll()).match!.localTick;
      const held = await run.until((i) => i.match!.localTick >= from + HELD_TICKS, { what: `${HELD_TICKS} ticks of Shift held`, timeoutMs: SHOWN_MS });
      expect(input(held) & ZOOMIES, 'zoomies sent by Shift').toBe(0);
    } finally {
      await page.keyboard.up('ShiftLeft');
    }

    // W: the nose frame straight ahead; the terrier runs and keeps its heading.
    await page.keyboard.down('KeyW');
    try {
      const ahead = await run.until((i) => heldDirection(input(i)) && frameOf(input(i)) === FRAME_NOSE, { what: 'W in the nose frame', timeoutMs: SHOWN_MS });
      expect(stepOf(input(ahead)), "W's step").toBe(0);
      const ran = await run.until((i) => Math.hypot(mine(i).x - mine(ahead).x, mine(i).y - mine(ahead).y) > 1, { what: 'a metre run on W', timeoutMs: SHOWN_MS });
      expect(mine(ran).heading, 'the heading, kept while W alone is held').toBe(mine(ahead).heading);

      // W with D: forward and right, the heading turning clockwise all the while it's held.
      await page.keyboard.down('KeyD');
      try {
        const turning = await run.until((i) => stepOf(input(i)) === 28 && frameOf(input(i)) === FRAME_NOSE, { what: 'W and D: nose step 28', timeoutMs: SHOWN_MS });
        const later = await run.until((i) => i.match!.localTick >= turning.match!.localTick + HELD_TICKS, { what: `${HELD_TICKS} ticks of W and D`, timeoutMs: SHOWN_MS });
        // At a run the grip holds the turn to grip / speed, never faster than the whole nose rate, and never
        // slower than at zoomies speed (C-62); half that is the bar, as a tumble or a lunge would hold it.
        const ticks = later.match!.localTick - turning.match!.localTick;
        const whole = (ticks * config.noseTurnRateTurnsPerSecond) / config.ticksPerSecond;
        const slowest = (ticks * config.noseGripMetresPerSecond2) / (config.zoomiesSpeedMetresPerSecond * 2 * Math.PI * config.ticksPerSecond);
        const turned = clockwise(mine(turning).heading, mine(later).heading);
        expect(turned, 'turned clockwise').toBeGreaterThan(slowest / 2);
        expect(turned, 'no faster than the whole nose rate').toBeLessThanOrEqual(whole);
      } finally {
        await page.keyboard.up('KeyD');
      }
    } finally {
      await page.keyboard.up('KeyW');
    }

    // S: back, which brakes and then backs up.
    await page.keyboard.down('KeyS');
    try {
      await run.until((i) => stepOf(input(i)) === 16 && frameOf(input(i)) === FRAME_NOSE, { what: 'S: nose step 16', timeoutMs: SHOWN_MS });
    } finally {
      await page.keyboard.up('KeyS');
    }
    await run.until((i) => !heldDirection(input(i)), { what: 'every key let go', timeoutMs: SHOWN_MS });

    // The left button alone: zoomies straight ahead, as a car's boost.
    await page.mouse.down();
    try {
      const zooming = await run.until((i) => (input(i) & ZOOMIES) !== 0 && mine(i).anim === ZOOMING, { what: 'zooming on the left button alone', timeoutMs: SHOWN_MS });
      expect([frameOf(input(zooming)), stepOf(input(zooming))], "the left button's straight ahead").toEqual([FRAME_NOSE, 0]);
    } finally {
      await page.mouse.up();
    }

    // The hints: Rocket League's keys and car steering, the lines left those unused (no pounce or bark yet).
    await run.hints('keyboard', ['pounce', 'bark'], 'once run, zoomies, jump and the view were used');
    const lines = await page.locator('[data-test="hints"] li').allInnerTexts();
    expect(lines.map((l) => l.replace(/\s+/g, ' ').trim())).toEqual(['E: pounce', 'Q: bark']);
    expect(hintsOf(await run.poll())?.used.keyboard, 'run, zoomies, jump and the view used').toBe(0b100111);
  });
  await expectNothingContacted(page, guard, { origin: originOf(baseURL) });
});

test('the gamepad drives on its triggers in Rocket League’s layout, by default (C-62)', async ({ page, guard, baseURL }, testInfo) => {
  test.setTimeout(CONTROLS_TEST_MS);
  const run = new PracticeRun(page, testInfo, 'controls');
  await run.measured(async () => {
    await expectWebGL2(page);
    await run.load('./', { gamepad: true, settings: DEFAULTS });
    await run.practice();

    // The right trigger: forward; with the stick right, forward and right.
    await setButton(page, RL_PAD.forward, 1);
    try {
      const ahead = await run.until((i) => heldDirection(input(i)) && frameOf(input(i)) === FRAME_NOSE, { what: 'the right trigger in the nose frame', timeoutMs: SHOWN_MS });
      expect(stepOf(input(ahead)), "the right trigger's step").toBe(0);
      await setStick(page, 1, 0);
      try {
        await run.until((i) => stepOf(input(i)) === 28, { what: 'the right trigger and the stick right: nose step 28', timeoutMs: SHOWN_MS });
      } finally {
        await setStick(page, 0, 0);
      }
    } finally {
      await setButton(page, RL_PAD.forward, 0);
    }

    // The left trigger: back.
    await setButton(page, RL_PAD.back, 1);
    try {
      await run.until((i) => stepOf(input(i)) === 16 && frameOf(input(i)) === FRAME_NOSE, { what: 'the left trigger: nose step 16', timeoutMs: SHOWN_MS });
    } finally {
      await setButton(page, RL_PAD.back, 0);
    }
    await run.until((i) => !heldDirection(input(i)), { what: 'the triggers let go', timeoutMs: SHOWN_MS });

    // The right face button alone: zoomies straight ahead.
    await setButton(page, RL_PAD.zoomies, 1);
    try {
      const zooming = await run.until((i) => (input(i) & ZOOMIES) !== 0 && mine(i).anim === ZOOMING, { what: 'zooming on the right face button alone', timeoutMs: SHOWN_MS });
      expect([frameOf(input(zooming)), stepOf(input(zooming))]).toEqual([FRAME_NOSE, 0]);
    } finally {
      await setButton(page, RL_PAD.zoomies, 0);
    }

    // The top button switches the view, the right shoulder barks and the bottom button jumps.
    const before = await run.poll();
    await run.pad(RL_PAD.view, 'the top button');
    await run.until((i) => i.controls!.view !== before.controls!.view, { what: 'the view switched by the top button', timeoutMs: SHOWN_MS });
    await run.pad(RL_PAD.bark, 'the right shoulder');
    await run.until((i) => i.controls!.presses.bark > before.controls!.presses.bark, { what: 'a bark by the right shoulder', timeoutMs: SHOWN_MS });
    await run.pad(RL_PAD.jump, 'the bottom button');
    const after = await run.until((i) => i.controls!.presses.jump > before.controls!.presses.jump, { what: 'a jump by the bottom button', timeoutMs: SHOWN_MS });
    expect(after.controls!.presses.pounce, 'a pounce by any of them').toBe(before.controls!.presses.pounce);
  });
  await expectNothingContacted(page, guard, { origin: originOf(baseURL) });
});

test('Settings’ steering and keys apply at once, and are stored (C-62)', async ({ page, guard, baseURL }, testInfo) => {
  test.setTimeout(CONTROLS_TEST_MS);
  const run = new PracticeRun(page, testInfo, 'controls');
  await run.measured(async () => {
    await expectWebGL2(page);
    await run.load('./', { settings: DEFAULTS });
    await run.practice();
    await page.keyboard.press('Escape');
    await run.until((i) => i.menu === 'menu', { what: 'the match menu', timeoutMs: SHOWN_MS });
    await page.click('[data-test="menu-settings"]');
    await run.until((i) => i.menu === 'settings', { what: "the menu's Settings", timeoutMs: SHOWN_MS });
    for (const t of ['steering-vehicle', 'touch-steering-anchored', 'layout-rocket-league']) await expect(page.locator(`[data-test="${t}"]`), t).toBeChecked();
    await page.locator('[data-test="steering-anchored"]').check();
    await page.locator('[data-test="layout-terriest"]').check();
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null') as unknown, SETTINGS_KEY);
    expect(stored, 'stored at once').toMatchObject({ steering: 'anchored', touchSteering: 'anchored', layout: 'terriest' });
    await page.keyboard.press('Escape');
    await run.until((i) => i.menu === 'closed', { what: 'the menu closed', timeoutMs: SHOWN_MS });

    // Where you point, in ball view: W runs at the ball, in the ball frame.
    const start = await run.poll();
    expect(start.controls!.view, 'ball view, as a match starts').toBe('ball');
    await page.keyboard.down('KeyW');
    try {
      await run.until((i) => heldDirection(input(i)) && frameOf(input(i)) === FRAME_BALL && stepOf(input(i)) === 0, { what: 'W in the ball frame', timeoutMs: SHOWN_MS });
    } finally {
      await page.keyboard.up('KeyW');
    }
    // terriest's keys: Shift is zoomies and Space jumps.
    await page.keyboard.down('ShiftLeft');
    try {
      await run.until((i) => (input(i) & ZOOMIES) !== 0, { what: 'zoomies on Shift', timeoutMs: SHOWN_MS });
    } finally {
      await page.keyboard.up('ShiftLeft');
    }
    await page.keyboard.press('Space');
    await run.until((i) => i.controls!.presses.jump > start.controls!.presses.jump, { what: 'a jump on Space', timeoutMs: SHOWN_MS });
    expect((await run.poll()).controls!.view, 'Space switched no view').toBe('ball');
  });
  await expectNothingContacted(page, guard, { origin: originOf(baseURL) });
});

test.describe('on a touch screen', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', "touches go through Chromium's CDP (M4's design §9.3)");
  test.use({ hasTouch: true, viewport: smallViewport });

  test('the stick drives like a car when Settings says so (C-62)', async ({ page, guard, baseURL }, testInfo) => {
    test.setTimeout(CONTROLS_TEST_MS);
    const run = new PracticeRun(page, testInfo, 'touch');
    await run.measured(async () => {
      await expectWebGL2(page);
      await run.load('./', { settings: { ...DEFAULTS, touchSteering: 'vehicle' } });
      await run.practice();
      const f = await Fingers.on(page);
      try {
        // The page's first touch shows the control layer, on the pitch where nothing takes it.
        await f.tap(ON_THE_PITCH);
        await run.until((i) => touchOf(i)?.shown === true, { what: 'the control layer, after the first touch', timeoutMs: SHOWN_MS });
        // Bark first, so the touch hints show the stick's line before the stick is used.
        await f.tap(await pointIn(page, 'touch-bark'));
        await run.hints('touch', ['run', 'zoomies', 'jump', 'pounce', 'view'], 'once Bark was tapped');
        const hinted = (await page.locator('[data-test="hints"] li').allInnerTexts()).map((l) => l.replace(/\s+/g, ' ').trim());
        expect(hinted[0], "the stick's hint, driving").toBe('The stick: up goes, down brakes and backs up, sideways turns');
        const landing = await pointIn(page, 'touch-stick', 0.3, 0.8);
        const at = { x: Math.round(landing.x), y: Math.round(landing.y) };
        const thumb = await f.press(at);
        try {
          await f.move(thumb, { x: at.x, y: at.y - 30 }, 4);
          const ahead = await run.until((i) => heldDirection(input(i)) && frameOf(input(i)) === FRAME_NOSE, { what: 'the stick up in the nose frame', timeoutMs: SHOWN_MS });
          expect(stepOf(input(ahead)), "the stick up: straight ahead").toBe(0);
          await f.move(thumb, { x: at.x - 30, y: at.y }, 4);
          await run.until((i) => stepOf(input(i)) === 8 && frameOf(input(i)) === FRAME_NOSE, { what: 'the stick left: a turn to the left', timeoutMs: SHOWN_MS });
        } finally {
          await f.lift(thumb);
        }
        await run.until((i) => !heldDirection(input(i)), { what: 'the stick let go', timeoutMs: SHOWN_MS });
      } finally {
        await f.detach();
      }
    });
    await expectNothingContacted(page, guard, { origin: originOf(baseURL) });
  });
});
