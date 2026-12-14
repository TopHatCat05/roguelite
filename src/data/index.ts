import type { ElementType, Rarity } from '../types/items';

export * from './frames';
export * from './weapons';
export * from './mods';
export * from './armor';
export * from './enemies';

export const RARITY_COLORS: Record<Rarity, { text: string; border: string; bg: string; hex: string }> = {
  common: {
    text: 'text-slate-300',
    border: 'border-slate-500/60',
    bg: 'bg-slate-800/70',
    hex: '#94a3b8',
  },
  rare: {
    text: 'text-sky-300',
    border: 'border-sky-400/70',
    bg: 'bg-sky-950/60',
    hex: '#38bdf8',
  },
  epic: {
    text: 'text-purple-300',
    border: 'border-purple-400/80',
    bg: 'bg-purple-950/60',
    hex: '#c084fc',
  },
  exotic: {
    text: 'text-amber-300',
    border: 'border-amber-400/90',
    bg: 'bg-amber-950/50',
    hex: '#fbbf24',
  },
};

export const ELEMENT_META: Record<ElementType, { label: string; color: string; badgeClass: string }> = {
  kinetic: { label: 'Kinetic', color: '#e2e8f0', badgeClass: 'bg-slate-700/80 text-slate-200 border-slate-500/50' },
  arc: { label: 'Arc', color: '#22d3ee', badgeClass: 'bg-cyan-950/80 text-cyan-300 border-cyan-500/50' },
  solar: { label: 'Solar', color: '#fb923c', badgeClass: 'bg-orange-950/80 text-orange-300 border-orange-500/50' },
  void: { label: 'Void', color: '#c084fc', badgeClass: 'bg-purple-950/80 text-purple-300 border-purple-500/50' },
  cryo: { label: 'Cryo', color: '#67e8f9', badgeClass: 'bg-sky-950/80 text-sky-200 border-sky-400/50' },
};

export const RARITY_ORDER: Record<Rarity, number> = {
  common: 1,
  rare: 2,
  epic: 3,
  exotic: 4,
};
