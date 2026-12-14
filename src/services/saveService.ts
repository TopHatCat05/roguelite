import { ARMOR, WEAPONS } from '../data';
import type { ArmorInstance, ArmorSlot, Loadout, ModInstance, PlayerSaveState } from '../types/items';

const SAVE_KEY = 'voidbreaker_save_v1';

export function createStarterSave(): PlayerSaveState {
  const starterMods: ModInstance[] = [
    { uid: 'mod_s_1', defId: 'voltshot', quality: 1.04 },
    { uid: 'mod_s_2', defId: 'point_strike', quality: 1.0 },
    { uid: 'mod_s_3', defId: 'split_chamber', quality: 1.02 },
    { uid: 'mod_s_4', defId: 'incandescent', quality: 0.98 },
    { uid: 'mod_s_5', defId: 'volatile_rounds', quality: 1.05 },
    { uid: 'mod_s_6', defId: 'vital_sense', quality: 0.96 },
    { uid: 'mod_s_7', defId: 'serration', quality: 1.0 },
    { uid: 'mod_s_8', defId: 'vitality_plating', quality: 1.0 },
    { uid: 'mod_s_9', defId: 'streamline_haste', quality: 1.03 },
    { uid: 'mod_s_10', defId: 'kill_clip_cascade', quality: 1.06 },
    // Extra unequipped mods ready for swapping or trading!
    { uid: 'mod_s_11', defId: 'shred', quality: 1.08 },
    { uid: 'mod_s_12', defId: 'headstone_shatter', quality: 1.01 },
    { uid: 'mod_s_13', defId: 'redirection_matrix', quality: 0.95 },
    { uid: 'mod_s_14', defId: 'elemental_surge', quality: 1.1 },
  ];

  const starterHelmet: ArmorInstance = {
    uid: 'arm_s_helm',
    defId: 'tactical_cowl',
    quality: 1.02,
    modUids: ['mod_s_9', null],
  };
  const starterChassis: ArmorInstance = {
    uid: 'arm_s_chassis',
    defId: 'alloy_chassis',
    quality: 1.0,
    modUids: ['mod_s_8', 'mod_s_10'],
  };
  const starterThrusters: ArmorInstance = {
    uid: 'arm_s_boots',
    defId: 'vector_boots',
    quality: 1.04,
    modUids: [null, null],
  };

  const spareArmor: ArmorInstance[] = [
    {
      uid: 'arm_s_spare1',
      defId: 'aegis_rig',
      quality: 1.06,
      modUids: [null, null],
    },
    {
      uid: 'arm_s_spare2',
      defId: 'vanguard_helm',
      quality: 0.94,
      modUids: [null, null],
    },
  ];

  const loadout: Loadout = {
    frameId: 'voltstrider',
    weapons: [
      { uid: 'wpn_1', defId: 'arc_smg', modUids: ['mod_s_1', 'mod_s_2', 'mod_s_3'] },
      { uid: 'wpn_2', defId: 'solar_scattergun', modUids: ['mod_s_4', 'mod_s_7', null] },
      { uid: 'wpn_3', defId: 'void_lance', modUids: ['mod_s_5', 'mod_s_6', null] },
      { uid: 'wpn_4', defId: 'cryo_needle', modUids: [null, null, null] },
    ],
    armor: {
      helmet: starterHelmet,
      chassis: starterChassis,
      thrusters: starterThrusters,
    },
  };

  return {
    shards: 280,
    loadout,
    modStash: starterMods,
    armorStash: [starterHelmet, starterChassis, starterThrusters, ...spareArmor],
    runHistory: [],
  };
}

export function loadPlayerSave(): PlayerSaveState {
  if (typeof window === 'undefined') return createStarterSave();
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return createStarterSave();
    const parsed = JSON.parse(raw) as PlayerSaveState;
    if (!parsed || !parsed.loadout || !Array.isArray(parsed.modStash)) {
      return createStarterSave();
    }
    return parsed;
  } catch {
    return createStarterSave();
  }
}

export function savePlayerState(state: PlayerSaveState) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function getEquippedModUids(loadout: Loadout): Set<string> {
  const set = new Set<string>();
  for (const w of loadout.weapons) {
    for (const u of w.modUids) if (u) set.add(u);
  }
  const slots: ArmorSlot[] = ['helmet', 'chassis', 'thrusters'];
  for (const s of slots) {
    const a = loadout.armor[s];
    if (!a) continue;
    for (const u of a.modUids) if (u) set.add(u);
  }
  return set;
}

export function getEquippedArmorUids(loadout: Loadout): Set<string> {
  const set = new Set<string>();
  const slots: ArmorSlot[] = ['helmet', 'chassis', 'thrusters'];
  for (const s of slots) {
    const a = loadout.armor[s];
    if (a) set.add(a.uid);
  }
  return set;
}

export function createWeaponInstance(defId: string): { uid: string; defId: string; modUids: (string | null)[] } {
  const def = WEAPONS[defId];
  return {
    uid: `wpn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    defId,
    modUids: Array(def?.modSlots ?? 3).fill(null),
  };
}

export function getQualityPercent(quality: number): number {
  // Maps 0.75..1.25 -> 50..100%
  return Math.max(50, Math.min(100, Math.round(((quality - 0.75) / 0.5) * 50 + 50)));
}

export function getArmorDef(inst: ArmorInstance) {
  return ARMOR[inst.defId];
}
