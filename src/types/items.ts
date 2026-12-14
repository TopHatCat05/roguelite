export type ElementType = 'kinetic' | 'arc' | 'solar' | 'void' | 'cryo';

export type Rarity = 'common' | 'rare' | 'epic' | 'exotic';

export type ArmorSlot = 'helmet' | 'chassis' | 'thrusters';

export type ModTarget = 'weapon' | 'armor' | 'universal';

export type ExoticPerkId =
  | 'star_eater_cowl'
  | 'crown_of_tempests'
  | 'nezarec_visage'
  | 'heart_inmost_light'
  | 'gyrfalcon_mantle'
  | 'stomp_ee5_thrusters';

export type ModEffectKey =
  | 'damagePct'
  | 'fireRatePct'
  | 'multishot'
  | 'critChance'
  | 'critMultiplier'
  | 'punchThrough'
  | 'aoeRadiusPct'
  | 'maxHpPct'
  | 'maxShieldPct'
  | 'armorFlat'
  | 'moveSpeedPct'
  | 'abilityHastePct'
  | 'abilityPowerPct'
  | 'pickupRadiusPct'
  | 'elementalDamagePct'
  | 'volatileRounds'
  | 'voltshotJolt'
  | 'incandescentScorch'
  | 'headstoneShatter'
  | 'novaEveryFourth'
  | 'siphonOrbs'
  | 'killClipCascade';

export interface ModDefinition {
  id: string;
  name: string;
  rarity: Rarity;
  target: ModTarget;
  element?: ElementType;
  description: string;
  overclockDescription: string; // Bonus unlocked at Rank 5 in-match
  baseValue: number; // Market base value in Shards
  /** Stat bonuses per rank (multiplied by in-match rank 1..5) */
  perRank: Partial<Record<ModEffectKey, number>>;
  /** Extra bonus unlocked specifically when upgraded to Rank 5 in-match */
  rank5Bonus?: Partial<Record<ModEffectKey, number>>;
  /** Grants an element or special trigger flag */
  grantsElement?: ElementType;
  isCorrupted?: boolean;
}

export interface ModInstance {
  uid: string;
  defId: string;
  /** Roll quality 0.75..1.25 (displayed as 50%..100% roll rating for trading!) */
  quality: number;
}

export type WeaponFireMode = 'projectile' | 'shotgun' | 'beam' | 'mortar' | 'sawblade';

export interface WeaponDefinition {
  id: string;
  name: string;
  element: ElementType;
  fireMode: WeaponFireMode;
  description: string;
  baseDamage: number;
  fireRate: number; // shots per second
  projectileSpeed: number;
  range: number;
  projectilesPerShot: number;
  spreadAngle: number; // radians
  critChance: number; // e.g., 0.25 = 25%
  critMultiplier: number; // e.g., 2.0 = 200%
  aoeRadius: number;
  punchThrough: number;
  color: string;
  modSlots: number;
}

export interface WeaponInstance {
  uid: string;
  defId: string;
  modUids: (string | null)[]; // length = modSlots (3)
}

export interface ArmorStats {
  maxHp: number;
  maxShield: number;
  armor: number;
  critChance: number;
  abilityHaste: number;
  elementalMastery: number;
  moveSpeed: number;
}

export interface ArmorDefinition {
  id: string;
  name: string;
  slot: ArmorSlot;
  rarity: Rarity;
  elementAffinity?: ElementType;
  description: string;
  baseValue: number;
  baseStats: Partial<ArmorStats>;
  exoticPerkId?: ExoticPerkId;
  exoticPerkName?: string;
  exoticPerkDesc?: string;
  modSlots: number;
}

export interface ArmorInstance {
  uid: string;
  defId: string;
  /** Roll quality 0.75..1.25 scaling baseStats */
  quality: number;
  modUids: (string | null)[]; // length = modSlots (2)
}

export interface FrameDefinition {
  id: 'voltstrider' | 'pyroclast' | 'voidweaver';
  name: string;
  title: string;
  element: ElementType;
  color: string;
  accentColor: string;
  description: string;
  passiveName: string;
  passiveDesc: string;
  tacticalName: string;
  tacticalDesc: string;
  tacticalCooldown: number;
  ultimateName: string;
  ultimateDesc: string;
  ultimateCost: number;
  baseHp: number;
  baseShield: number;
  baseArmor: number;
  baseMoveSpeed: number;
  basePickupRadius: number;
}

export interface Loadout {
  frameId: FrameDefinition['id'];
  weapons: WeaponInstance[]; // up to 4
  armor: Record<ArmorSlot, ArmorInstance | null>;
}

export interface RunHistoryEntry {
  id: string;
  timestamp: number;
  frameId: FrameDefinition['id'];
  waveReached: number;
  kills: number;
  peakCrit: number;
  shardsEarned: number;
  victory: boolean;
}

export interface PlayerSaveState {
  shards: number;
  loadout: Loadout;
  modStash: ModInstance[];
  armorStash: ArmorInstance[];
  runHistory: RunHistoryEntry[];
}
