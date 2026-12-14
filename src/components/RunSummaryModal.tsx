import React from 'react';
import { Sparkles } from 'lucide-react';
import { ARMOR, MODS, RARITY_COLORS } from '../data';
import { getQualityPercent } from '../services/saveService';
import type { HudSnapshot } from '../types/combat';

interface RunSummaryModalProps {
  hud: HudSnapshot;
  isVictory: boolean;
  onReturnToHub: () => void;
}

export const RunSummaryModal: React.FC<RunSummaryModalProps> = ({
  hud,
  isVictory,
  onReturnToHub,
}) => {
  const { extractedLoot } = hud;
  const totalLoot = extractedLoot.mods.length + extractedLoot.armor.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-[#0d111a] p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-xs font-medium uppercase tracking-widest text-slate-400">
              {isVictory ? 'Victory' : 'Run Complete'}
            </div>
            <h2 className="mt-1 text-2xl font-bold text-white">Wave {hud.wave}</h2>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg bg-amber-400/10 px-3 py-1.5 text-sm font-bold text-amber-300">
            <Sparkles className="h-4 w-4" />+{extractedLoot.shards} Shards
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3 border-y border-white/[0.07] py-4 text-center">
          <div>
            <div className="text-xs text-slate-500">Kills</div>
            <div className="mt-0.5 text-xl font-bold tabular-nums text-white">{hud.kills}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Detonations</div>
            <div className="mt-0.5 text-xl font-bold tabular-nums text-white">
              {hud.detonations}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Peak Hit</div>
            <div className="mt-0.5 text-xl font-bold tabular-nums text-amber-300">
              {hud.peakCrit.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-400">
            Extracted Loot ({totalLoot})
          </div>
          {totalLoot === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500">
              No loot caches extracted. Clear even waves or defeat Elites for gear drops.
            </p>
          ) : (
            <div className="max-h-44 divide-y divide-white/[0.06] overflow-y-auto rounded-xl border border-white/[0.07] bg-[#111622]">
              {extractedLoot.mods.map((m) => {
                const def = MODS[m.defId];
                const rc = RARITY_COLORS[def?.rarity ?? 'common'];
                return (
                  <div key={m.uid} className="flex items-center justify-between px-3.5 py-2 text-xs">
                    <span className="flex items-center gap-2 font-medium text-white">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: rc.hex }} />
                      {def?.name}
                    </span>
                    <span className="text-slate-400">Mod · {getQualityPercent(m.quality)}%</span>
                  </div>
                );
              })}
              {extractedLoot.armor.map((a) => {
                const def = ARMOR[a.defId];
                const rc = RARITY_COLORS[def?.rarity ?? 'common'];
                return (
                  <div key={a.uid} className="flex items-center justify-between px-3.5 py-2 text-xs">
                    <span className="flex items-center gap-2 font-medium text-white">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: rc.hex }} />
                      {def?.name}
                    </span>
                    <span className="text-slate-400">
                      {def?.slot} · {getQualityPercent(a.quality)}%
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <button
          onClick={onReturnToHub}
          className="mt-6 w-full rounded-lg bg-cyan-400 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-cyan-300"
        >
          Return to Hub
        </button>
      </div>
    </div>
  );
};
