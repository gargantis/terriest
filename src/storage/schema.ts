// A.3's shapes (M4's design, research/m4/DESIGN.md, §1.30, §6; PLAN §10,
// §11, D-24, D-25), which the stores (src/storage/profile.ts and
// settings.ts), the screens and the specs' storage seeding share: the keys,
// the profile and the settings as stored, the settings in force, their
// defaults, and what the screens need of the stores. Nothing here touches
// storage. Three-free.

import { config, type ControlLayout, type MatchRules, type PlayerSteering, type RenderQuality } from '../config';

export const PROFILE_KEY = 'terriest.v1.profile';
/** The last unreadable profile, verbatim (D-24). */
export const PROFILE_BACKUP_KEY = 'terriest.v1.profile.backup';
export const SETTINGS_KEY = 'terriest.v1.settings';
/** The match rules last chosen in this browser (C-59). */
export const RULES_KEY = 'terriest.v1.rules';

export interface Profile {
  readonly v: 1;
  /** 32 lowercase hex digits, once per browser (D-25). */
  readonly playerId: string;
  readonly name: string;
  /** An index in the coat list (L44). */
  readonly coat: number;
  /** For each kind of device, a bitmask of the six controls it has used (M4-Q28). */
  readonly hints: { readonly keyboard: number; readonly touch: number; readonly gamepad: number };
}

export interface TurnServer { readonly urls: string; readonly username: string; readonly credential: string }

/** The settings as stored. calmCamera and quality are null until the player chooses (A.3). */
export interface StoredSettings {
  readonly v: 1;
  readonly relays: readonly string[];
  readonly turn: readonly TurnServer[];
  readonly names: boolean;
  readonly ballView: boolean;
  readonly calmCamera: boolean | null;
  readonly mirrorTouch: boolean;
  readonly sound: boolean;
  readonly quality: RenderQuality | null;
  /** How the keyboard and the gamepad steer, and touch (C-62). */
  readonly steering: PlayerSteering;
  readonly touchSteering: PlayerSteering;
  /** Which key or button does what (C-62). */
  readonly layout: ControlLayout;
}

/** The settings in force: the nulls resolved by their default rules, prefers-reduced-motion for the
 *  calmer camera and the device's default for the quality (A.3). */
export interface Settings extends Omit<StoredSettings, 'calmCamera' | 'quality'> {
  readonly calmCamera: boolean;
  readonly quality: RenderQuality;
}

/** PLAN §11's: no extra relays and no TURN server, names over terriers off, start in ball view on, the
 *  calmer camera and the quality following their rules, the mirrored layout off, sound on; and the
 *  configuration's steering and control layout (C-62). */
export const DEFAULT_SETTINGS: StoredSettings = Object.freeze({
  v: 1,
  relays: Object.freeze([]),
  turn: Object.freeze([]),
  names: false,
  ballView: true,
  calmCamera: null,
  mirrorTouch: false,
  sound: true,
  quality: null,
  steering: config.steering,
  touchSteering: config.touchSteering,
  layout: config.controlLayout,
});

/** What the screens need of src/storage/profile.ts's ProfileStore, which implements it. */
export interface ProfileSource {
  /** false: a write failed, and Home says so (PLAN §10). */
  readonly persistent: boolean;
  get(): Profile;
  /** The profile as `change` makes it, stored by one write of the whole record (PLAN §10). */
  update(change: (p: Profile) => Profile | null): boolean;
}

/** What the screens need of src/storage/settings.ts's SettingsStore, which implements it. */
export interface SettingsSource {
  /** false: a write failed, and Settings says the change is in force for this visit only (PLAN §10). */
  readonly persistent: boolean;
  /** The nulls resolved now, so a change of the system's preference still applies. */
  get(): Settings;
  stored(): StoredSettings;
  /** null, or the first problem, a relay's or a TURN server's, and nothing is stored. */
  set(change: Partial<StoredSettings>): string | null;
  /** The settings in force on each change; returns its removal. */
  subscribe(fn: (s: Settings) => void): () => void;
}

/** The match rules as stored (C-59): the player's last choices, only where they differ from the
 *  build's settings. */
export interface StoredRules {
  readonly v: 1;
  readonly rules: MatchRules;
}

/** What the screens need of src/storage/rules.ts's RulesStore, which implements it (C-59). */
export interface RulesSource {
  /** false without storage, with its read failing, or from a failed write until a later one succeeds: the
   *  Rules screen then says a change is in force for this visit only, and Home that the rules aren't kept
   *  (PLAN §10). */
  readonly persistent: boolean;
  /** The rules in force: the player's last choices, each one of its choices now (C-59). */
  get(): MatchRules;
  /** The rules as `rules` makes them, those at the build's settings dropped, stored by one write of the
   *  whole record; NO_RULES sets every rule to its default. */
  set(rules: MatchRules): void;
  /** The record read again, as another tab may have written it, when this tab takes the game (D-24). */
  reload?(): void;
}
