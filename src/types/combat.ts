import type {
  ArmorSlot,
  ElementType,
  ExoticPerkId,
  ModInstance,
  ArmorInstance,
  WeaponFireMode,
} from './items';

export interface SynergyTag {
  id: string;
  name: string;
  elements: ElementType[];
  description: string;
  color: string;
}

export interface ComputedWeaponStats {
  uid: string;
  defId: string;
  name: string;
  element: ElementType;
  secondaryElements: ElementType[];
  fireMode: WeaponFireMode;
  tier: number; // 1..5 in-match ascension tier
  damage: number;
  fireRate: number;
  projectilesPerShot: number;
  spreadAngle: number;
  projectileSpeed: number;
  range: number;
  critChance: number; // can exceed 1.0 (Orange) and 2.0 (Red)!
  critMultiplier: number;
  aoeRadius: number;
  punchThrough: number;
  color: string;
  estimatedDps: number;
  triggers: {
    volatileRounds: boolean;
    voltshotJolt: boolean;
    incandescentScorch: boolean;
    headstoneShatter: boolean;
    novaEveryFourth: boolean;
  };
}

export interface ComputedBuildStats {
  maxHp: number;
  maxShield: number;
  armor: number;
  damageReduction: number; // 0..0.75
  moveSpeed: number;
  pickupRadius: number;
  abilityHaste: number; // e.g., 0.35 = 35% faster cooldowns
  abilityPower: number; // multiplier, e.g. 1.4
  elementalMastery: number; // multiplier for reactions & DoTs
  globalDamageMult: number;
  globalFireRateMult: number;
  globalCritChanceBonus: number;
  globalCritMultBonus: number;
  globalAoeMult: number;
  weapons: ComputedWeaponStats[];
  activeExotics: ExoticPerkId[];
  activeSynergies: SynergyTag[];
  hasSiphonOrbs: boolean;
  hasKillClipCascade: boolean;
  totalEstimatedDps: number;
  powerScore: number;
}

/** In-match upgrade state (resets each run, upgraded with Flux between waves) */
export interface MatchUpgradeState {
  modRanks: Record<string, number>; // modUid -> rank 1..5
  weaponTiers: Record<string, number>; // weaponUid -> tier 1..5
  armorMasterwork: Record<ArmorSlot, number>; // slot -> level 0..5
}

export type EnemyKind =
  | 'swarmer'
  | 'charger'
  | 'spitter'
  | 'shielded_elite'
  | 'splitter_hulk'
  | 'mini_boss'
  | 'apex_boss';

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  speed: number;
  damage: number;
  color: string;
  outlineColor: string;
  isElite: boolean;
  isBoss: boolean;
  hitFlash: number;
  attackTimer: number;
  // Elemental Statuses
  scorchStacks: number; // 0..100 -> Ignite!
  volatileTimer: number;
  volatileHits: number;
  chillStacks: number; // 0..100 -> Freeze!
  frozenTimer: number;
  joltTimer: number;
  armorShredTimer: number;
  burnTickTimer: number;
}

export interface ProjectileEntity {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  element: ElementType;
  secondaryElements: ElementType[];
  critChance: number;
  critMultiplier: number;
  aoeRadius: number;
  punchThrough: number;
  hitEnemyIds: number[];
  life: number;
  maxLife: number;
  color: string;
  homing?: boolean;
  isSawblade?: boolean;
  isMortar?: boolean;
  triggers?: ComputedWeaponStats['triggers'];
}

export interface HazardEntity {
  id: number;
  kind: 'sunspot' | 'singularity' | 'black_hole' | 'arc_trail';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  damage: number;
  color: string;
}

export interface LightningArc {
  points: { x: number; y: number }[];
  color: string;
  life: number;
  maxLife: number;
  width: number;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
  isCritTier?: 0 | 1 | 2 | 3;
}

export interface PickupEntity {
  id: number;
  kind: 'flux' | 'orb' | 'health' | 'loot_cache';
  x: number;
  y: number;
  value: number;
  life: number;
  color: string;
}

export interface ExtractedLoot {
  mods: ModInstance[];
  armor: ArmorInstance[];
  shards: number;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  flux: number;
  wave: number;
  maxWaves: number;
  isEndless: boolean;
  waveTimeLeft: number;
  enemiesAlive: number;
  kills: number;
  detonations: number;
  peakCrit: number;
  dashCharges: number;
  maxDashCharges: number;
  dashCooldownPct: number;
  tacticalCooldownLeft: number;
  tacticalCooldownMax: number;
  ultimateCharge: number; // 0..100
  ultimateActiveLeft: number;
  manualAim: boolean;
  buffs: { id: string; label: string; stacks: number; color: string }[];
  boss: { name: string; hp: number; maxHp: number; shield: number; maxShield: number } | null;
  phase: 'playing' | 'wave_clear' | 'victory_choice' | 'game_over';
  extractedLoot: ExtractedLoot;
}
