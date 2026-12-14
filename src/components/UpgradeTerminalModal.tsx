import React from 'react';
import { ArrowUpCircle, Flame, Play, Shield, Sparkles, Swords, Zap } from 'lucide-react';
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
  const modMap = new Map(modStash.map((m) => [m.uid, m]));

  // Collect all equipped mods uniquely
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
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-cyan-500/40 bg-slate-900 shadow-2xl shadow-cyan-500/15">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/90 px-6 py-4">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-widest text-emerald-400">
              Wave {waveCleared} Cleared — Loadout Upgrade Terminal
            </div>
            <h2 className="text-xl font-black text-white">
              Overclock Your Loadout (No RNG — Pure Build Scaling)
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs">
              <span className="text-slate-400">Live Est. DPS:</span>{' '}
              <span className="font-black text-orange-300">
                {stats.totalEstimatedDps.toLocaleString()}
              </span>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-4 py-2">
              <Zap className="h-4 w-4 text-emerald-400" />
              <span className="text-lg font-black text-emerald-300">{flux}</span>
              <span className="text-xs font-bold text-emerald-400/80">FLUX</span>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-6">
          {/* 1. WEAPON ASCENSION */}
          <section>
            <h3 className="mb-2.5 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-orange-300">
              <Swords className="h-4 w-4" />
              Ascend Equipped Weapons (Tier I → V • Tier IV grants +1 Multishot!)
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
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
                    className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/80 p-3"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-white">{def.name}</span>
                        <span className="rounded bg-orange-500/20 px-1.5 py-0.5 text-[10px] font-bold text-orange-300">
                          TIER {tier}/5
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        DPS: <span className="font-bold text-slate-200">{comp?.estimatedDps ?? 0}</span> •
                        Proj: <span className="font-bold text-slate-200">×{comp?.projectilesPerShot ?? 1}</span>
                      </div>
                    </div>

                    <button
                      disabled={!canAfford}
                      onClick={() => onAscendWeapon(w.uid)}
                      className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-extrabold transition ${
                        maxed
                          ? 'bg-emerald-950/50 text-emerald-400'
                          : canAfford
                            ? 'bg-orange-500 text-slate-950 hover:bg-orange-400'
                            : 'cursor-not-allowed bg-slate-800 text-slate-500'
                      }`}
                    >
                      <ArrowUpCircle className="h-3.5 w-3.5" />
                      {maxed ? 'MAX TIER' : `Ascend (${cost} Flux)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 2. RANK UP EQUIPPED MODS */}
          <section>
            <h3 className="mb-2.5 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-cyan-300">
              <Sparkles className="h-4 w-4" />
              Rank Up Equipped Mods (Rank 1 → 5 • Rank 5 Unlocks Overclock Bonus!)
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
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
                    className={`flex flex-col justify-between rounded-xl border p-3 ${rc.border} bg-slate-950/85`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className={`truncate text-xs font-black ${rc.text}`}>{def.name}</span>
                        <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-cyan-300">
                          RANK {rank}/5
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500">Mounted on {sourceLabel}</div>
                      <p className="mt-1 text-[11px] text-slate-300">{def.description}</p>
                      <p
                        className={`mt-1 text-[10px] font-semibold ${
                          maxed ? 'text-emerald-300' : 'text-amber-300/80'
                        }`}
                      >
                        {maxed ? '✓ OVERCLOCK ACTIVE: ' : ''}
                        {def.overclockDescription}
                      </p>
                    </div>

                    <button
                      disabled={!canAfford}
                      onClick={() => onUpgradeMod(mod.uid)}
                      className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-extrabold transition ${
                        maxed
                          ? 'bg-emerald-950/50 text-emerald-400'
                          : canAfford
                            ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                            : 'cursor-not-allowed bg-slate-800 text-slate-500'
                      }`}
                    >
                      <Flame className="h-3.5 w-3.5" />
                      {maxed ? 'OVERCLOCKED' : `Rank ${rank + 1} (${cost} Flux)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 3. MASTERWORK ARMOR */}
          <section>
            <h3 className="mb-2.5 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-300">
              <Shield className="h-4 w-4" />
              Masterwork Equipped Armor (+14% Armor Stats per Level)
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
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
                    className={`flex flex-col justify-between rounded-xl border p-3 ${rc.border} bg-slate-950/80`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-black ${rc.text}`}>{def.name}</span>
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          MW {mw}/5
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] uppercase text-slate-500">{slot}</div>
                    </div>

                    <button
                      disabled={!canAfford}
                      onClick={() => onMasterworkArmor(slot)}
                      className={`mt-3 w-full rounded-lg py-1.5 text-xs font-extrabold transition ${
                        maxed
                          ? 'bg-emerald-950/50 text-emerald-400'
                          : canAfford
                            ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                            : 'cursor-not-allowed bg-slate-800 text-slate-500'
                      }`}
                    >
                      {maxed ? 'MASTERWORKED' : `Masterwork (${cost} Flux)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950/90 px-6 py-4">
          <div className="text-xs text-slate-400">
            Unspent Flux carries over to the next wave. Shields restore to 100% on Wave Start.
          </div>
          <button
            onClick={onNextWave}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-6 py-2.5 text-sm font-black text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110 active:scale-95"
          >
            <Play className="h-4 w-4 fill-current" />
            LAUNCH WAVE {waveCleared + 1}
          </button>
        </div>
      </div>
    </div>
  );
};
