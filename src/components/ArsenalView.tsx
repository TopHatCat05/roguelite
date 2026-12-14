import React, { useMemo, useState } from 'react';
import { ChevronRight, Plus, X } from 'lucide-react';
import {
  ARMOR,
  ELEMENT_META,
  FRAME_LIST,
  FRAMES,
  MODS,
  RARITY_COLORS,
  WEAPON_LIST,
  WEAPONS,
} from '../data';
import { getEquippedModUids, getQualityPercent } from '../services/saveService';
import type { ComputedBuildStats } from '../types/combat';
import type { ArmorSlot, FrameDefinition, PlayerSaveState } from '../types/items';

interface ArsenalViewProps {
  save: PlayerSaveState;
  buildStats: ComputedBuildStats;
  onSelectFrame: (frameId: FrameDefinition['id']) => void;
  onChangeWeaponType: (weaponIndex: number, newDefId: string) => void;
  onEquipArmor: (slot: ArmorSlot, armorUid: string) => void;
  onSlotWeaponMod: (weaponIndex: number, modSlotIdx: number, modUid: string | null) => void;
  onSlotArmorMod: (slot: ArmorSlot, modSlotIdx: number, modUid: string | null) => void;
}

type InspectorState =
  | { mode: 'summary' }
  | { mode: 'weapon_mod'; weaponIndex: number; modSlotIdx: number }
  | { mode: 'armor_mod'; slot: ArmorSlot; modSlotIdx: number }
  | { mode: 'armor_swap'; slot: ArmorSlot };

export const ArsenalView: React.FC<ArsenalViewProps> = ({
  save,
  buildStats,
  onSelectFrame,
  onChangeWeaponType,
  onEquipArmor,
  onSlotWeaponMod,
  onSlotArmorMod,
}) => {
  const [inspector, setInspector] = useState<InspectorState>({ mode: 'summary' });

  const equippedModUids = useMemo(() => getEquippedModUids(save.loadout), [save.loadout]);
  const modMap = useMemo(() => new Map(save.modStash.map((m) => [m.uid, m])), [save.modStash]);
  const activeFrame = FRAMES[save.loadout.frameId];

  const compatibleMods = useMemo(() => {
    if (inspector.mode !== 'weapon_mod' && inspector.mode !== 'armor_mod') return [];
    const wanted = inspector.mode === 'weapon_mod' ? 'weapon' : 'armor';
    return save.modStash.filter((m) => {
      const def = MODS[m.defId];
      if (!def) return false;
      if (def.target !== wanted && def.target !== 'universal') return false;
      return !equippedModUids.has(m.uid);
    });
  }, [inspector, save.modStash, equippedModUids]);

  const armorCandidates = useMemo(() => {
    if (inspector.mode !== 'armor_swap') return [];
    return save.armorStash.filter((a) => ARMOR[a.defId]?.slot === inspector.slot);
  }, [inspector, save.armorStash]);

  const isModSocketSelected = (kind: 'weapon_mod' | 'armor_mod', id: number | ArmorSlot, idx: number) => {
    if (inspector.mode !== kind) return false;
    if (kind === 'weapon_mod' && inspector.mode === 'weapon_mod') {
      return inspector.weaponIndex === id && inspector.modSlotIdx === idx;
    }
    if (kind === 'armor_mod' && inspector.mode === 'armor_mod') {
      return inspector.slot === id && inspector.modSlotIdx === idx;
    }
    return false;
  };

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-6 py-7 lg:grid-cols-12">
      {/* LEFT: CLEAN LOADOUT LIST */}
      <div className="space-y-8 lg:col-span-8">
        {/* 1. FRAME */}
        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-400">
              Frame
            </h2>
            <span className="text-xs text-slate-500">
              WASD Move · Space Dash · Q Tactical · E Ultimate
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {FRAME_LIST.map((f) => {
              const selected = f.id === save.loadout.frameId;
              return (
                <button
                  key={f.id}
                  onClick={() => onSelectFrame(f.id)}
                  className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left transition ${
                    selected
                      ? 'border-white/25 bg-[#151b29] text-white'
                      : 'border-white/[0.06] bg-[#0f131e] text-slate-400 hover:border-white/15 hover:text-slate-200'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: f.color }}
                      />
                      {f.name}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">{ELEMENT_META[f.element].label}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Concise active kit summary */}
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 px-1 text-xs text-slate-400">
            <span>
              <strong className="font-medium text-slate-200">Passive:</strong> {activeFrame.passiveName}
            </span>
            <span>
              <strong className="font-medium text-slate-200">Q:</strong> {activeFrame.tacticalName}
            </span>
            <span>
              <strong className="font-medium text-slate-200">E:</strong> {activeFrame.ultimateName}
            </span>
          </div>
        </section>

        {/* 2. WEAPONS (4 CLEAN ROWS) */}
        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-400">
              Weapons
            </h2>
            <span className="text-xs text-slate-500">Click any mod slot to customize</span>
          </div>

          <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.07] bg-[#0f131e]">
            {save.loadout.weapons.map((wInst, wIdx) => {
              const def = WEAPONS[wInst.defId];
              const comp = buildStats.weapons[wIdx];

              return (
                <div
                  key={wInst.uid}
                  className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  {/* Weapon Selector + Compact Stat Line */}
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: ELEMENT_META[def.element].color }}
                    />
                    <div className="min-w-0">
                      <select
                        aria-label={`Weapon Slot ${wIdx + 1}`}
                        value={wInst.defId}
                        onChange={(e) => onChangeWeaponType(wIdx, e.target.value)}
                        className="cursor-pointer bg-transparent text-sm font-semibold text-white focus:outline-none"
                      >
                        {WEAPON_LIST.map((opt) => (
                          <option key={opt.id} value={opt.id} className="bg-[#111622] text-white">
                            {opt.name}
                          </option>
                        ))}
                      </select>
                      {comp && (
                        <div className="mt-0.5 flex items-center gap-3 text-xs text-slate-500">
                          <span className="font-medium text-slate-300">{comp.estimatedDps} DPS</span>
                          <span>Crit {Math.round(comp.critChance * 100)}%</span>
                          <span>×{comp.projectilesPerShot}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 3 Clean Mod Chips */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {wInst.modUids.map((mUid, sIdx) => {
                      const modInst = mUid ? modMap.get(mUid) : null;
                      const modDef = modInst ? MODS[modInst.defId] : null;
                      const selected = isModSocketSelected('weapon_mod', wIdx, sIdx);

                      if (modInst && modDef) {
                        const rc = RARITY_COLORS[modDef.rarity];
                        return (
                          <div
                            key={sIdx}
                            onClick={() =>
                              setInspector({ mode: 'weapon_mod', weaponIndex: wIdx, modSlotIdx: sIdx })
                            }
                            className={`group flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition ${
                              selected
                                ? 'border-cyan-400 bg-cyan-400/10 text-white'
                                : 'border-white/[0.08] bg-white/[0.03] text-slate-200 hover:border-white/20'
                            }`}
                          >
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full"
                              style={{ backgroundColor: rc.hex }}
                            />
                            <span className="max-w-[110px] truncate font-medium">{modDef.name}</span>
                            <button
                              title="Unequip"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSlotWeaponMod(wIdx, sIdx, null);
                              }}
                              className="text-slate-500 opacity-0 transition hover:text-white group-hover:opacity-100"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        );
                      }

                      return (
                        <button
                          key={sIdx}
                          onClick={() =>
                            setInspector({ mode: 'weapon_mod', weaponIndex: wIdx, modSlotIdx: sIdx })
                          }
                          className={`flex items-center gap-1 rounded-lg border border-dashed px-2.5 py-1 text-xs transition ${
                            selected
                              ? 'border-cyan-400 bg-cyan-400/10 text-cyan-300'
                              : 'border-white/10 text-slate-500 hover:border-white/25 hover:text-slate-300'
                          }`}
                        >
                          <Plus className="h-3 w-3" />
                          Mod
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. ARMOR (3 CLEAN ROWS) */}
        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-400">
              Armor
            </h2>
            <span className="text-xs text-slate-500">Exotic pieces unlock unique build perks</span>
          </div>

          <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.07] bg-[#0f131e]">
            {(['helmet', 'chassis', 'thrusters'] as ArmorSlot[]).map((slot) => {
              const inst = save.loadout.armor[slot];
              const def = inst ? ARMOR[inst.defId] : null;
              const rc = def ? RARITY_COLORS[def.rarity] : RARITY_COLORS.common;
              const isSwapping = inspector.mode === 'armor_swap' && inspector.slot === slot;

              return (
                <div
                  key={slot}
                  className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-16 shrink-0 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      {slot}
                    </span>
                    <button
                      onClick={() =>
                        setInspector(isSwapping ? { mode: 'summary' } : { mode: 'armor_swap', slot })
                      }
                      className={`group flex min-w-0 items-center gap-2 rounded-lg px-2 py-1 text-left transition ${
                        isSwapping ? 'bg-cyan-400/10' : 'hover:bg-white/[0.04]'
                      }`}
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: rc.hex }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-semibold text-white">
                          <span className="truncate">{def?.name ?? 'Empty'}</span>
                          {def?.exoticPerkName && (
                            <span className="rounded bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                              Exotic
                            </span>
                          )}
                        </div>
                        {inst && (
                          <div className="text-xs text-slate-500">
                            Roll {getQualityPercent(inst.quality)}%
                            {def?.exoticPerkName ? ` · ${def.exoticPerkName}` : ''}
                          </div>
                        )}
                      </div>
                      <ChevronRight className="h-3.5 w-3.5 text-slate-600 transition group-hover:text-slate-300" />
                    </button>
                  </div>

                  {/* 2 Armor Mod Chips */}
                  {inst && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {inst.modUids.map((mUid, sIdx) => {
                        const modInst = mUid ? modMap.get(mUid) : null;
                        const modDef = modInst ? MODS[modInst.defId] : null;
                        const selected = isModSocketSelected('armor_mod', slot, sIdx);

                        if (modInst && modDef) {
                          const mrc = RARITY_COLORS[modDef.rarity];
                          return (
                            <div
                              key={sIdx}
                              onClick={() =>
                                setInspector({ mode: 'armor_mod', slot, modSlotIdx: sIdx })
                              }
                              className={`group flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition ${
                                selected
                                  ? 'border-cyan-400 bg-cyan-400/10 text-white'
                                  : 'border-white/[0.08] bg-white/[0.03] text-slate-200 hover:border-white/20'
                              }`}
                            >
                              <span
                                className="h-1.5 w-1.5 shrink-0 rounded-full"
                                style={{ backgroundColor: mrc.hex }}
                              />
                              <span className="max-w-[110px] truncate font-medium">{modDef.name}</span>
                              <button
                                title="Unequip"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSlotArmorMod(slot, sIdx, null);
                                }}
                                className="text-slate-500 opacity-0 transition hover:text-white group-hover:opacity-100"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          );
                        }

                        return (
                          <button
                            key={sIdx}
                            onClick={() =>
                              setInspector({ mode: 'armor_mod', slot, modSlotIdx: sIdx })
                            }
                            className={`flex items-center gap-1 rounded-lg border border-dashed px-2.5 py-1 text-xs transition ${
                              selected
                                ? 'border-cyan-400 bg-cyan-400/10 text-cyan-300'
                                : 'border-white/10 text-slate-500 hover:border-white/25 hover:text-slate-300'
                            }`}
                          >
                            <Plus className="h-3 w-3" />
                            Mod
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* RIGHT: CONTEXTUAL INSPECTOR / SUMMARY (PROGRESSIVE DISCLOSURE) */}
      <aside className="lg:col-span-4">
        <div className="sticky top-6 rounded-xl border border-white/[0.07] bg-[#0f131e] p-5">
          {inspector.mode === 'summary' && (
            <div className="space-y-6">
              <div>
                <div className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                  Build Summary
                </div>
                <div className="mt-3 flex items-baseline justify-between">
                  <div>
                    <div className="text-3xl font-bold tabular-nums text-white">
                      {buildStats.totalEstimatedDps.toLocaleString()}
                    </div>
                    <div className="text-xs text-slate-500">Estimated DPS</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xl font-semibold tabular-nums text-cyan-300">
                      {buildStats.powerScore}
                    </div>
                    <div className="text-xs text-slate-500">Power</div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-y-2.5 border-t border-white/[0.06] pt-4 text-xs">
                <div className="text-slate-400">Health / Shield</div>
                <div className="text-right font-medium text-slate-200">
                  {buildStats.maxHp} / {buildStats.maxShield}
                </div>
                <div className="text-slate-400">Damage Reduction</div>
                <div className="text-right font-medium text-slate-200">
                  {Math.round(buildStats.damageReduction * 100)}%
                </div>
                <div className="text-slate-400">Move Speed</div>
                <div className="text-right font-medium text-slate-200">{buildStats.moveSpeed}</div>
                <div className="text-slate-400">Ability Haste</div>
                <div className="text-right font-medium text-slate-200">
                  +{Math.round(buildStats.abilityHaste * 100)}%
                </div>
                <div className="text-slate-400">Elem. Mastery</div>
                <div className="text-right font-medium text-slate-200">
                  {Math.round(buildStats.elementalMastery * 100)}%
                </div>
              </div>

              {/* Active Synergies */}
              <div className="border-t border-white/[0.06] pt-4">
                <div className="mb-2.5 text-xs font-semibold uppercase tracking-widest text-slate-400">
                  Active Synergies ({buildStats.activeSynergies.length})
                </div>
                {buildStats.activeSynergies.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Combine elements or push Crit above 100% to activate synergies.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {buildStats.activeSynergies.map((syn) => (
                      <div key={syn.id} className="text-xs">
                        <div className="flex items-center gap-2 font-semibold text-slate-100">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: syn.color }}
                          />
                          {syn.name}
                        </div>
                        <p className="mt-0.5 pl-4 text-slate-400">{syn.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {(inspector.mode === 'weapon_mod' || inspector.mode === 'armor_mod') && (
            <div>
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-widest text-cyan-400">
                    Select {inspector.mode === 'weapon_mod' ? 'Weapon' : 'Armor'} Mod
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {compatibleMods.length} available in Stash
                  </div>
                </div>
                <button
                  onClick={() => setInspector({ mode: 'summary' })}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {compatibleMods.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  No spare compatible Mods in Stash. Earn more in the Arena or visit the Exchange.
                </p>
              ) : (
                <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
                  {compatibleMods.map((m) => {
                    const def = MODS[m.defId];
                    const rc = RARITY_COLORS[def.rarity];
                    return (
                      <button
                        key={m.uid}
                        onClick={() => {
                          if (inspector.mode === 'weapon_mod') {
                            onSlotWeaponMod(inspector.weaponIndex, inspector.modSlotIdx, m.uid);
                          } else {
                            onSlotArmorMod(inspector.slot, inspector.modSlotIdx, m.uid);
                          }
                          setInspector({ mode: 'summary' });
                        }}
                        className="w-full rounded-lg border border-white/[0.07] bg-white/[0.02] p-3 text-left transition hover:border-white/20 hover:bg-white/[0.05]"
                      >
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-2 text-sm font-semibold text-white">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: rc.hex }}
                            />
                            {def.name}
                          </span>
                          <span className="text-xs text-slate-500">
                            {getQualityPercent(m.quality)}%
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-400">
                          {def.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {inspector.mode === 'armor_swap' && (
            <div>
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-widest text-cyan-400">
                    Equip {inspector.slot}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {armorCandidates.length} in Stash
                  </div>
                </div>
                <button
                  onClick={() => setInspector({ mode: 'summary' })}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
                {armorCandidates.map((a) => {
                  const def = ARMOR[a.defId];
                  const rc = RARITY_COLORS[def.rarity];
                  const isEquipped = save.loadout.armor[inspector.slot]?.uid === a.uid;
                  return (
                    <button
                      key={a.uid}
                      onClick={() => {
                        onEquipArmor(inspector.slot, a.uid);
                        setInspector({ mode: 'summary' });
                      }}
                      className={`w-full rounded-lg border p-3 text-left transition ${
                        isEquipped
                          ? 'border-cyan-400/60 bg-cyan-400/10'
                          : 'border-white/[0.07] bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-sm font-semibold text-white">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: rc.hex }}
                          />
                          {def.name}
                        </span>
                        <span className="text-xs text-slate-400">
                          {getQualityPercent(a.quality)}%
                        </span>
                      </div>
                      {def.exoticPerkName ? (
                        <p className="mt-1 text-xs leading-relaxed text-amber-200/90">
                          <strong>{def.exoticPerkName}:</strong> {def.exoticPerkDesc}
                        </p>
                      ) : (
                        <p className="mt-1 text-xs text-slate-400">{def.description}</p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
