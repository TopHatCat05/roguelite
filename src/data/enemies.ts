import type { EnemyKind } from '../types/combat';

export interface EnemyArchetype {
  kind: EnemyKind;
  name: string;
  baseHp: number;
  baseShield: number;
  speed: number;
  radius: number;
  damage: number;
  fluxValue: number;
  color: string;
  outlineColor: string;
  isElite: boolean;
  isBoss: boolean;
}

export const ENEMY_ARCHETYPES: Record<EnemyKind, EnemyArchetype> = {
  swarmer: {
    kind: 'swarmer',
    name: 'Void Thrall',
    baseHp: 38,
    baseShield: 0,
    speed: 145,
    radius: 13,
    damage: 10,
    fluxValue: 6,
    color: '#ef4444',
    outlineColor: '#450a0a',
    isElite: false,
    isBoss: false,
  },
  charger: {
    kind: 'charger',
    name: 'Frenzy Hound',
    baseHp: 62,
    baseShield: 0,
    speed: 205,
    radius: 15,
    damage: 15,
    fluxValue: 9,
    color: '#f97316',
    outlineColor: '#431407',
    isElite: false,
    isBoss: false,
  },
  spitter: {
    kind: 'spitter',
    name: 'Plasma Acolyte',
    baseHp: 58,
    baseShield: 18,
    speed: 105,
    radius: 15,
    damage: 14,
    fluxValue: 11,
    color: '#ec4899',
    outlineColor: '#500724',
    isElite: false,
    isBoss: false,
  },
  shielded_elite: {
    kind: 'shielded_elite',
    name: 'Aegis Centurion',
    baseHp: 210,
    baseShield: 140,
    speed: 118,
    radius: 23,
    damage: 22,
    fluxValue: 32,
    color: '#eab308',
    outlineColor: '#422006',
    isElite: true,
    isBoss: false,
  },
  splitter_hulk: {
    kind: 'splitter_hulk',
    name: 'Brood Colossus',
    baseHp: 280,
    baseShield: 0,
    speed: 92,
    radius: 26,
    damage: 24,
    fluxValue: 36,
    color: '#84cc16',
    outlineColor: '#1a2e05',
    isElite: true,
    isBoss: false,
  },
  mini_boss: {
    kind: 'mini_boss',
    name: 'ARCHON WARDEN',
    baseHp: 1400,
    baseShield: 650,
    speed: 112,
    radius: 36,
    damage: 30,
    fluxValue: 140,
    color: '#f43f5e',
    outlineColor: '#4c0519',
    isElite: true,
    isBoss: true,
  },
  apex_boss: {
    kind: 'apex_boss',
    name: 'VOIDBREAKER SOVEREIGN',
    baseHp: 3800,
    baseShield: 1800,
    speed: 122,
    radius: 44,
    damage: 38,
    fluxValue: 320,
    color: '#d946ef',
    outlineColor: '#3b0764',
    isElite: true,
    isBoss: true,
  },
};

export interface WaveConfig {
  wave: number;
  durationSec: number;
  spawnInterval: number;
  maxActive: number;
  pool: EnemyKind[];
  boss?: EnemyKind;
  hpScale: number;
}

export function getWaveConfig(wave: number): WaveConfig {
  const hpScale = 1 + (wave - 1) * 0.38 + Math.max(0, wave - 5) * 0.25;
  const durationSec = Math.min(45, 24 + wave * 2);
  const spawnInterval = Math.max(0.28, 1.05 - wave * 0.065);
  const maxActive = Math.min(85, 22 + wave * 6);

  const pool: EnemyKind[] = ['swarmer'];
  if (wave >= 2) pool.push('charger');
  if (wave >= 3) pool.push('spitter');
  if (wave >= 4) pool.push('shielded_elite');
  if (wave >= 6) pool.push('splitter_hulk');

  let boss: EnemyKind | undefined;
  if (wave === 5) boss = 'mini_boss';
  else if (wave === 10 || (wave > 10 && wave % 5 === 0)) boss = 'apex_boss';

  return { wave, durationSec, spawnInterval, maxActive, pool, boss, hpScale };
}
