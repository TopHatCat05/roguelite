import React, { useState } from 'react';
import { Play, Zap } from 'lucide-react';
import { ARMOR, MODS, RARITY_COLORS, WEAPONS } from '../data';
import {
  getArmorMasterworkCost,
  getModUpgradeCost,
  getWeaponAscendCost,
} from '../engine/combatEngine';
import type { ComputedBuildStats, MatchUpgradeState } from '../types/combat';
import type { ArmorSlot, Loadout, ModInstance } from '../types/items';

interface UpgradeTerminalModalProps {
  waveCleared: number;
  flux: number;
  loadout: Loadout;
  modStash: ModInstance[];
  upgrades: MatchUpgradeState;
  stats: ComputedBuildStats;
  onUpgradeMod: (modUid: string) => void;
  onAscendWeapon: (weaponUid: string) => void;
  onMasterworkArmor: (slot: ArmorSlot) => void;
  onNextWave: () => void;
}

type UpgradeTab = 'mods' | 'weapons' | 'armor';

export const UpgradeTerminalModal: React.FC<UpgradeTerminalModalProps> = ({
  waveCleared,
  flux,
  loadout,
  modStash,
  upgrades,
  stats,
  onUpgradeMod,
  onAscendWeapon,
  onMasterworkArmor,
  onNextWave,
}) => {
  const [tab, setTab] = useState<UpgradeTab>('mods');
  const modMap = new Map(modStash.map((m) => [m.uid, m]));

  const equippedMods: { mod: ModInstance; sourceLabel: string }[] = [];
  loadout.weapons.forEach((w) => {
    const wName = WEAPONS[w.defId]?.name ?? w.defId;
    w.modUids.forEach((uid) => {
      if (!uid) return;
      const m = modMap.get(uid);
      if (m) equippedMods.push({ mod: m, sourceLabel: wName });
    });
  });
  (['helmet', 'chassis', 'thrusters'] as ArmorSlot[]).forEach((slot) => {
    const a = loadout.armor[slot];
    if (!a) return;
    const aName = ARMOR[a.defId]?.name ?? slot;
    a.modUids.forEach((uid) => {
      if (!uid) return;
      const m = modMap.get(uid);
      if (m) equippedMods.push({ mod: m, sourceLabel: aName });
    });
  });

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[84vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0d111a] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.07] px-6 py-4">
          <div>
            <div className="text-xs font-medium text-emerald-400">Wave {waveCleared} Cleared</div>
            <h2 className="text-lg font-bold text-white">Upgrade Loadout</h2>
          </div>

          <div className="flex items-center gap-5">
            <div className="text-right text-xs">
              <div className="text-slate-500">Est. DPS</div>
              <div className="font-semibold tabular-nums text-white">
                {stats.totalEstimatedDps.toLocaleString()}
              </div>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg bg-emerald-400/10 px-3 py-1.5 text-sm font-bold text-emerald-300">
              <Zap className="h-4 w-4" />
              <span className="tabular-nums">{flux}</span>
              <span className="text-xs font-medium text-emerald-400/80">Flux</span>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 border-b border-white/[0.06] px-6 py-2.5">
          {(
            [
              ['mods', `Mods (${equippedMods.length})`],
              ['weapons', `Weapons (${loadout.weapons.length})`],
              ['armor', 'Armor (3)'],
            ] as [UpgradeTab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === key
                  ? 'bg-white/[0.1] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {tab === 'mods' && (
            <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.07] bg-[#111622]">
              {equippedMods.map(({ mod, sourceLabel }) => {
                const def = MODS[mod.defId];
                if (!def) return null;
                const rc = RARITY_COLORS[def.rarity];
                const rank = upgrades.modRanks[mod.uid] ?? 1;
                const maxed = rank >= 5;
                const cost = getModUpgradeCost(rank);
                const canAfford = !maxed && flux >= cost;

                return (
                  <div
                    key={mod.uid}
                    className="flex items-center justify-between gap-4 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: rc.hex }}
                        />
                        <span className="text-sm font-semibold text-white">{def.name}</span>
                        <span className="text-xs text-slate-500">
                          Rank {rank}/5 · {sourceLabel}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate pl-4 text-xs text-slate-400">
                        {rank === 4 ? `Next: ${def.overclockDescription}` : def.description}
                      </p>
                    </div>

                    <button
                      disabled={!canAfford}
                      onClick={() => onUpgradeMod(mod.uid)}
                      className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold tabular-nums transition ${
                        maxed
                          ? 'bg-emerald-400/10 text-emerald-300'
                          : canAfford
                            ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                            : 'cursor-not-allowed bg-white/[0.04] text-slate-600'
                      }`}
                    >
                      {maxed ? 'Maxed' : `${cost} Flux`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'weapons' && (
            <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.07] bg-[#111622]">
              {loadout.weapons.map((w, idx) => {
                const def = WEAPONS[w.defId];
                const comp = stats.weapons[idx];
                const tier = upgrades.weaponTiers[w.uid] ?? 1;
                const maxed = tier >= 5;
                const cost = getWeaponAscendCost(tier);
                const canAfford = !maxed && flux >= cost;

                return (
                  <div
                    key={w.uid}
                    className="flex items-center justify-between gap-4 px-4 py-3.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white">{def.name}</span>
                        <span className="text-xs text-slate-500">Tier {tier}/5</span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-400">
                        {comp?.estimatedDps ?? 0} DPS · ×{comp?.projectilesPerShot ?? 1} Projectiles
                        {tier === 3 ? ' · Next Tier: +1 Multishot' : ''}
                      </div>
                    </div>

                    <button
                      disabled={!canAfford}
                      onClick={() => onAscendWeapon(w.uid)}
                      className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold tabular-nums transition ${
                        maxed
                          ? 'bg-emerald-400/10 text-emerald-300'
                          : canAfford
                            ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                            : 'cursor-not-allowed bg-white/[0.04] text-slate-600'
                      }`}
                    >
                      {maxed ? 'Maxed' : `${cost} Flux`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'armor' && (
            <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.07] bg-[#111622]">
              {(['helmet', 'chassis', 'thrusters'] as ArmorSlot[]).map((slot) => {
                const inst = loadout.armor[slot];
                if (!inst) return null;
                const def = ARMOR[inst.defId];
                const rc = RARITY_COLORS[def.rarity];
                const mw = upgrades.armorMasterwork[slot] ?? 0;
                const maxed = mw >= 5;
                const cost = getArmorMasterworkCost(mw);
                const canAfford = !maxed && flux >= cost;

                return (
                  <div
                    key={slot}
                    className="flex items-center justify-between gap-4 px-4 py-3.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: rc.hex }}
                        />
                        <span className="text-sm font-semibold text-white">{def.name}</span>
                        <span className="text-xs uppercase text-slate-500">
                          {slot} · MW {mw}/5
                        </span>
                      </div>
                      <div className="mt-0.5 pl-4 text-xs text-slate-400">
                        +14% armor stats per Masterwork level
                      </div>
                    </div>

                    <button
                      disabled={!canAfford}
                      onClick={() => onMasterworkArmor(slot)}
                      className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold tabular-nums transition ${
                        maxed
                          ? 'bg-emerald-400/10 text-emerald-300'
                          : canAfford
                            ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                            : 'cursor-not-allowed bg-white/[0.04] text-slate-600'
                      }`}
                    >
                      {maxed ? 'Maxed' : `${cost} Flux`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/[0.07] px-6 py-4">
          <span className="text-xs text-slate-500">Unspent Flux carries over.</span>
          <button
            onClick={onNextWave}
            className="flex items-center gap-2 rounded-lg bg-cyan-400 px-5 py-2 text-sm font-bold text-slate-950 transition hover:bg-cyan-300"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Wave {waveCleared + 1}
          </button>
        </div>
      </div>
    </div>
  );
};
