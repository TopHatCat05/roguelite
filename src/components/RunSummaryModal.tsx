import React from 'react';
import { Award, Flame, Skull, Sparkles, Trophy } from 'lucide-react';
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-md">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        <div
          className={`flex items-center justify-between px-6 py-5 ${
            isVictory
              ? 'bg-gradient-to-r from-amber-600/30 via-purple-600/30 to-cyan-600/30'
              : 'bg-gradient-to-r from-rose-950/80 to-slate-950'
          }`}
        >
          <div className="flex items-center gap-3">
            {isVictory ? (
              <Trophy className="h-9 w-9 text-amber-400" />
            ) : (
              <Skull className="h-9 w-9 text-rose-400" />
            )}
            <div>
              <div className="text-xs font-extrabold uppercase tracking-widest text-slate-300">
                {isVictory ? 'ARENA CONQUERED' : 'EXTRACTION COMPLETE'}
              </div>
              <h2 className="text-2xl font-black text-white">
                Wave {hud.wave} Reached
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/60 px-4 py-2">
            <Sparkles className="h-5 w-5 text-amber-400" />
            <span className="text-xl font-black text-amber-300">+{extractedLoot.shards}</span>
            <span className="text-xs font-bold text-amber-400/80">SHARDS</span>
          </div>
        </div>

        <div className="space-y-5 p-6">
          {/* Combat Metrics */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-center">
              <div className="text-[11px] font-semibold text-slate-400">Enemies Slain</div>
              <div className="mt-1 text-2xl font-black text-white">{hud.kills}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-center">
              <div className="flex items-center justify-center gap-1 text-[11px] font-semibold text-slate-400">
                <Flame className="h-3.5 w-3.5 text-orange-400" />
                Detonations
              </div>
              <div className="mt-1 text-2xl font-black text-purple-300">{hud.detonations}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-center">
              <div className="flex items-center justify-center gap-1 text-[11px] font-semibold text-slate-400">
                <Award className="h-3.5 w-3.5 text-red-400" />
                Peak Single Hit
              </div>
              <div className="mt-1 text-2xl font-black text-amber-300">
                {hud.peakCrit.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Extracted Loot Added to Stash */}
          <div>
            <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-300">
              Extracted Loot Added to Stash ({extractedLoot.mods.length + extractedLoot.armor.length} items)
            </h3>
            {extractedLoot.mods.length === 0 && extractedLoot.armor.length === 0 ? (
              <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-center text-xs text-slate-400">
                No Loot Caches extracted this run. Clear even waves or defeat Elites & Bosses for guaranteed Mods & Armor!
              </p>
            ) : (
              <div className="grid max-h-52 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
                {extractedLoot.mods.map((m) => {
                  const def = MODS[m.defId];
                  const rc = RARITY_COLORS[def?.rarity ?? 'common'];
                  return (
                    <div
                      key={m.uid}
                      className={`rounded-xl border p-2.5 ${rc.border} ${rc.bg}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-black ${rc.text}`}>{def?.name}</span>
                        <span className="text-[10px] font-bold text-slate-300">
                          Roll {getQualityPercent(m.quality)}%
                        </span>
                      </div>
                      <div className="text-[10px] uppercase text-slate-400">Mod • {def?.rarity}</div>
                    </div>
                  );
                })}
                {extractedLoot.armor.map((a) => {
                  const def = ARMOR[a.defId];
                  const rc = RARITY_COLORS[def?.rarity ?? 'common'];
                  return (
                    <div
                      key={a.uid}
                      className={`rounded-xl border p-2.5 ${rc.border} ${rc.bg}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-black ${rc.text}`}>{def?.name}</span>
                        <span className="text-[10px] font-bold text-slate-300">
                          Roll {getQualityPercent(a.quality)}%
                        </span>
                      </div>
                      <div className="text-[10px] uppercase text-slate-400">
                        {def?.slot} • {def?.rarity}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <button
            onClick={onReturnToHub}
            className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 py-3 text-sm font-black uppercase tracking-wider text-white shadow-lg shadow-cyan-500/25 transition hover:brightness-110"
          >
            Extract to Hub (Arsenal & Trading Exchange)
          </button>
        </div>
      </div>
    </div>
  );
};
