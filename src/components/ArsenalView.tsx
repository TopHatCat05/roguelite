import React, { useMemo, useState } from 'react';
import {
  Crosshair,
  Flame,
  Plus,
  Shield,
  Sparkles,
  Swords,
  X,
  Zap,
} from 'lucide-react';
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

type SelectedSocket =
  | { kind: 'weapon'; weaponIndex: number; modSlotIdx: number }
  | { kind: 'armor'; slot: ArmorSlot; modSlotIdx: number }
  | null;

export const ArsenalView: React.FC<ArsenalViewProps> = ({
  save,
  buildStats,
  onSelectFrame,
  onChangeWeaponType,
  onEquipArmor,
  onSlotWeaponMod,
  onSlotArmorMod,
}) => {
  const [selectedSocket, setSelectedSocket] = useState<SelectedSocket>(null);
  const [pickingArmorSlot, setPickingArmorSlot] = useState<ArmorSlot | null>(null);

  const equippedModUids = useMemo(() => getEquippedModUids(save.loadout), [save.loadout]);
  const modMap = useMemo(() => new Map(save.modStash.map((m) => [m.uid, m])), [save.modStash]);
  const activeFrame = FRAMES[save.loadout.frameId];

  const compatibleMods = useMemo(() => {
    if (!selectedSocket) return [];
    const wantedTarget = selectedSocket.kind === 'weapon' ? 'weapon' : 'armor';
    return save.modStash.filter((m) => {
      const def = MODS[m.defId];
      if (!def) return false;
      if (def.target !== wantedTarget && def.target !== 'universal') return false;
      return !equippedModUids.has(m.uid);
    });
  }, [selectedSocket, save.modStash, equippedModUids]);

  const armorCandidates = useMemo(() => {
    if (!pickingArmorSlot) return [];
    return save.armorStash.filter((a) => ARMOR[a.defId]?.slot === pickingArmorSlot);
  }, [pickingArmorSlot, save.armorStash]);

  return (
    <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-5 p-5 lg:grid-cols-12">
      {/* LEFT + CENTER: Frame, Weapons, Armor */}
      <div className="space-y-5 lg:col-span-8">
        {/* 1. FRAME SELECTOR */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-200">
              <Zap className="h-4 w-4 text-cyan-400" />
              Combat Frame
            </h2>
            <span className="text-xs text-slate-400">
              Controls: <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">WASD</kbd>{' '}
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">SPACE</kbd> Dash{' '}
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">Q</kbd> Tactical{' '}
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">E</kbd> Ultimate
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {FRAME_LIST.map((f) => {
              const selected = f.id === save.loadout.frameId;
              const el = ELEMENT_META[f.element];
              return (
                <button
                  key={f.id}
                  onClick={() => onSelectFrame(f.id)}
                  className={`flex flex-col rounded-xl border p-3.5 text-left transition ${
                    selected
                      ? 'border-cyan-400/80 bg-slate-800/90 shadow-lg shadow-cyan-500/10'
                      : 'border-slate-800 bg-slate-950/60 hover:border-slate-700 hover:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-base font-black text-white">{f.name}</span>
                    <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${el.badgeClass}`}>
                      {el.label}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{f.description}</p>
                  <div className="mt-3 space-y-1 border-t border-slate-800 pt-2 text-[11px]">
                    <div>
                      <span className="font-bold text-slate-300">Passive:</span>{' '}
                      <span className="text-slate-400">{f.passiveName}</span>
                    </div>
                    <div>
                      <span className="font-bold text-cyan-300">Q:</span>{' '}
                      <span className="text-slate-300">{f.tacticalName}</span>
                    </div>
                    <div>
                      <span className="font-bold text-amber-300">E:</span>{' '}
                      <span className="text-slate-300">{f.ultimateName}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Frame Ability Breakdown */}
          <div className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3 text-xs md:grid-cols-3">
            <div>
              <div className="font-bold text-slate-200">{activeFrame.passiveName}</div>
              <div className="mt-0.5 text-slate-400">{activeFrame.passiveDesc}</div>
            </div>
            <div>
              <div className="font-bold text-cyan-300">Tactical [Q] — {activeFrame.tacticalName}</div>
              <div className="mt-0.5 text-slate-400">{activeFrame.tacticalDesc}</div>
            </div>
            <div>
              <div className="font-bold text-amber-300">Ultimate [E] — {activeFrame.ultimateName}</div>
              <div className="mt-0.5 text-slate-400">{activeFrame.ultimateDesc}</div>
            </div>
          </div>
        </section>

        {/* 2. ORBITING WEAPON RACK (4 SLOTS) */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-200">
              <Swords className="h-4 w-4 text-orange-400" />
              Orbiting Weapon Rig (4 Mounts)
            </h2>
            <span className="text-xs text-slate-400">
              Click any Mod Socket to slot elemental/stat mods from your Stash
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {save.loadout.weapons.map((wInst, wIdx) => {
              const def = WEAPONS[wInst.defId];
              const comp = buildStats.weapons[wIdx];
              const el = ELEMENT_META[def.element];

              return (
                <div
                  key={wInst.uid}
                  className="rounded-xl border border-slate-800 bg-slate-950/75 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <select
                        aria-label={`Weapon Slot ${wIdx + 1}`}
                        value={wInst.defId}
                        onChange={(e) => onChangeWeaponType(wIdx, e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-sm font-bold text-white focus:border-cyan-400 focus:outline-none"
                      >
                        {WEAPON_LIST.map((wOpt) => (
                          <option key={wOpt.id} value={wOpt.id}>
                            {wOpt.name} ({ELEMENT_META[wOpt.element].label})
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-[11px] text-slate-400">{def.description}</p>
                    </div>
                    <span className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${el.badgeClass}`}>
                      {el.label}
                    </span>
                  </div>

                  {/* Live Weapon Computed Stats */}
                  {comp && (
                    <div className="mt-2.5 flex flex-wrap gap-2 text-[11px]">
                      <span className="rounded bg-slate-900 px-2 py-0.5 font-bold text-orange-300">
                        {comp.estimatedDps} DPS
                      </span>
                      <span className="rounded bg-slate-900 px-2 py-0.5 text-slate-300">
                        Dmg {Math.round(comp.damage)} ×{comp.projectilesPerShot}
                      </span>
                      <span
                        className={`rounded bg-slate-900 px-2 py-0.5 font-semibold ${
                          comp.critChance >= 2
                            ? 'text-red-400'
                            : comp.critChance >= 1
                              ? 'text-orange-400'
                              : 'text-yellow-300'
                        }`}
                      >
                        Crit {Math.round(comp.critChance * 100)}% ({comp.critMultiplier.toFixed(1)}x)
                      </span>
                      <span className="rounded bg-slate-900 px-2 py-0.5 text-slate-300">
                        {comp.fireRate.toFixed(1)}/s
                      </span>
                    </div>
                  )}

                  {/* 3 Mod Sockets */}
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {wInst.modUids.map((mUid, sIdx) => {
                      const modInst = mUid ? modMap.get(mUid) : null;
                      const modDef = modInst ? MODS[modInst.defId] : null;
                      const isSelected =
                        selectedSocket?.kind === 'weapon' &&
                        selectedSocket.weaponIndex === wIdx &&
                        selectedSocket.modSlotIdx === sIdx;

                      if (modInst && modDef) {
                        const rc = RARITY_COLORS[modDef.rarity];
                        return (
                          <div
                            key={sIdx}
                            onClick={() =>
                              setSelectedSocket({ kind: 'weapon', weaponIndex: wIdx, modSlotIdx: sIdx })
                            }
                            className={`group relative cursor-pointer rounded-lg border p-2 transition ${rc.border} ${rc.bg} ${
                              isSelected ? 'ring-2 ring-cyan-400' : 'hover:brightness-115'
                            }`}
                          >
                            <button
                              title="Unequip Mod"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSlotWeaponMod(wIdx, sIdx, null);
                              }}
                              className="absolute right-1 top-1 hidden rounded bg-slate-950/80 p-0.5 text-slate-400 hover:text-white group-hover:block"
                            >
                              <X className="h-3 w-3" />
                            </button>
                            <div className={`truncate text-[11px] font-bold ${rc.text}`}>{modDef.name}</div>
                            <div className="mt-0.5 text-[10px] text-slate-400">
                              Roll {getQualityPercent(modInst.quality)}%
                            </div>
                          </div>
                        );
                      }

                      return (
                        <button
                          key={sIdx}
                          onClick={() =>
                            setSelectedSocket({ kind: 'weapon', weaponIndex: wIdx, modSlotIdx: sIdx })
                          }
                          className={`flex flex-col items-center justify-center rounded-lg border border-dashed py-2.5 text-[11px] transition ${
                            isSelected
                              ? 'border-cyan-400 bg-cyan-950/40 text-cyan-300'
                              : 'border-slate-700 bg-slate-900/40 text-slate-500 hover:border-slate-500 hover:text-slate-300'
                          }`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Mod Slot</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. ARMOR & EXOTIC PERKS (3 SLOTS) */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-200">
              <Shield className="h-4 w-4 text-amber-400" />
              Armor & Exotic Perks
            </h2>
            <span className="text-xs text-slate-400">
              Find Exotic Armor in runs or trade for them on the Exchange
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {(['helmet', 'chassis', 'thrusters'] as ArmorSlot[]).map((slot) => {
              const inst = save.loadout.armor[slot];
              const def = inst ? ARMOR[inst.defId] : null;
              const rc = def ? RARITY_COLORS[def.rarity] : RARITY_COLORS.common;

              return (
                <div
                  key={slot}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 ${rc.border} bg-slate-950/80`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {slot}
                      </span>
                      <button
                        onClick={() => setPickingArmorSlot(pickingArmorSlot === slot ? null : slot)}
                        className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-cyan-400"
                      >
                        Swap
                      </button>
                    </div>

                    {def && inst ? (
                      <>
                        <div className={`mt-1 text-sm font-black ${rc.text}`}>{def.name}</div>
                        <div className="text-[11px] text-slate-400">
                          {def.rarity.toUpperCase()} • Roll {getQualityPercent(inst.quality)}%
                        </div>

                        {def.exoticPerkName && (
                          <div className="mt-2 rounded-lg border border-amber-500/40 bg-amber-950/35 p-2 text-[11px]">
                            <div className="font-bold text-amber-300">★ {def.exoticPerkName}</div>
                            <div className="mt-0.5 text-amber-100/80">{def.exoticPerkDesc}</div>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="mt-2 text-xs text-slate-500">No armor equipped</div>
                    )}
                  </div>

                  {/* Armor 2 Mod Sockets */}
                  {inst && (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      {inst.modUids.map((mUid, sIdx) => {
                        const modInst = mUid ? modMap.get(mUid) : null;
                        const modDef = modInst ? MODS[modInst.defId] : null;
                        const isSelected =
                          selectedSocket?.kind === 'armor' &&
                          selectedSocket.slot === slot &&
                          selectedSocket.modSlotIdx === sIdx;

                        if (modInst && modDef) {
                          const mrc = RARITY_COLORS[modDef.rarity];
                          return (
                            <div
                              key={sIdx}
                              onClick={() =>
                                setSelectedSocket({ kind: 'armor', slot, modSlotIdx: sIdx })
                              }
                              className={`group relative cursor-pointer rounded-lg border p-2 ${mrc.border} ${mrc.bg} ${
                                isSelected ? 'ring-2 ring-cyan-400' : ''
                              }`}
                            >
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSlotArmorMod(slot, sIdx, null);
                                }}
                                className="absolute right-1 top-1 hidden rounded bg-slate-950/80 p-0.5 text-slate-400 hover:text-white group-hover:block"
                              >
                                <X className="h-3 w-3" />
                              </button>
                              <div className={`truncate text-[11px] font-bold ${mrc.text}`}>
                                {modDef.name}
                              </div>
                            </div>
                          );
                        }

                        return (
                          <button
                            key={sIdx}
                            onClick={() =>
                              setSelectedSocket({ kind: 'armor', slot, modSlotIdx: sIdx })
                            }
                            className={`flex items-center justify-center gap-1 rounded-lg border border-dashed py-2 text-[11px] ${
                              isSelected
                                ? 'border-cyan-400 bg-cyan-950/40 text-cyan-300'
                                : 'border-slate-700 text-slate-500 hover:border-slate-500 hover:text-slate-300'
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

          {/* Armor Picker Drawer */}
          {pickingArmorSlot && (
            <div className="mt-3 rounded-xl border border-cyan-500/40 bg-slate-950 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-cyan-300">
                  Select {pickingArmorSlot} from Stash ({armorCandidates.length})
                </span>
                <button
                  onClick={() => setPickingArmorSlot(null)}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                {armorCandidates.map((a) => {
                  const def = ARMOR[a.defId];
                  const rc = RARITY_COLORS[def.rarity];
                  const isEquipped = save.loadout.armor[pickingArmorSlot]?.uid === a.uid;
                  return (
                    <button
                      key={a.uid}
                      onClick={() => {
                        onEquipArmor(pickingArmorSlot, a.uid);
                        setPickingArmorSlot(null);
                      }}
                      className={`rounded-lg border p-2.5 text-left transition ${rc.border} ${rc.bg} ${
                        isEquipped ? 'ring-2 ring-cyan-400' : 'hover:brightness-115'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-bold ${rc.text}`}>{def.name}</span>
                        <span className="text-[10px] text-slate-300">
                          {getQualityPercent(a.quality)}%
                        </span>
                      </div>
                      {def.exoticPerkName && (
                        <div className="mt-1 text-[10px] font-semibold text-amber-300">
                          ★ {def.exoticPerkName}
                        </div>
                      )}
                      <div className="mt-1 text-[10px] text-slate-400">
                        {isEquipped ? 'Currently Equipped' : 'Click to Equip'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* RIGHT COLUMN: Live Build Synergies & Mod Picker */}
      <div className="space-y-5 lg:col-span-4">
        {/* Mod Picker Drawer (when a socket is selected) */}
        {selectedSocket && (
          <section className="rounded-2xl border border-cyan-500/50 bg-slate-900/90 p-4 shadow-xl shadow-cyan-500/10">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-cyan-300">
                Slot {selectedSocket.kind === 'weapon' ? 'Weapon' : 'Armor'} Mod ({compatibleMods.length} available)
              </h3>
              <button
                onClick={() => setSelectedSocket(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {compatibleMods.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">
                No unequipped compatible Mods in Stash. Run the Arena or visit the Trading Exchange!
              </p>
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {compatibleMods.map((m) => {
                  const def = MODS[m.defId];
                  const rc = RARITY_COLORS[def.rarity];
                  return (
                    <button
                      key={m.uid}
                      onClick={() => {
                        if (selectedSocket.kind === 'weapon') {
                          onSlotWeaponMod(selectedSocket.weaponIndex, selectedSocket.modSlotIdx, m.uid);
                        } else {
                          onSlotArmorMod(selectedSocket.slot, selectedSocket.modSlotIdx, m.uid);
                        }
                        setSelectedSocket(null);
                      }}
                      className={`w-full rounded-xl border p-2.5 text-left transition hover:brightness-115 ${rc.border} ${rc.bg}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-extrabold ${rc.text}`}>{def.name}</span>
                        <span className="text-[10px] font-semibold text-slate-300">
                          Roll {getQualityPercent(m.quality)}%
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-300">{def.description}</p>
                      <p className="mt-1 text-[10px] font-semibold text-amber-300/90">
                        {def.overclockDescription}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* LIVE BUILD SYNERGIES & STATS */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-200">
            <Sparkles className="h-4 w-4 text-purple-400" />
            Build Telemetry & Synergies
          </h2>

          {/* Big Power Numbers */}
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
              <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                <Flame className="h-3.5 w-3.5 text-orange-400" />
                EST. TOTAL DPS
              </div>
              <div className="mt-0.5 text-2xl font-black text-white">
                {buildStats.totalEstimatedDps.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
              <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                <Crosshair className="h-3.5 w-3.5 text-cyan-400" />
                POWER SCORE
              </div>
              <div className="mt-0.5 text-2xl font-black text-cyan-300">
                {buildStats.powerScore}
              </div>
            </div>
          </div>

          {/* Stat Grid */}
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Max HP</span>
              <span className="font-bold text-rose-300">{buildStats.maxHp}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Max Shield</span>
              <span className="font-bold text-sky-300">{buildStats.maxShield}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Damage Red.</span>
              <span className="font-bold text-slate-200">{Math.round(buildStats.damageReduction * 100)}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Move Speed</span>
              <span className="font-bold text-emerald-300">{buildStats.moveSpeed}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Ability Haste</span>
              <span className="font-bold text-purple-300">+{Math.round(buildStats.abilityHaste * 100)}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Elem. Mastery</span>
              <span className="font-bold text-amber-300">{Math.round(buildStats.elementalMastery * 100)}%</span>
            </div>
          </div>

          {/* Active Cross-Elemental Synergies */}
          <div className="mt-4">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
              Active Synergies ({buildStats.activeSynergies.length})
            </div>
            {buildStats.activeSynergies.length === 0 ? (
              <p className="mt-2 rounded-lg border border-slate-800 bg-slate-950/50 p-2.5 text-xs text-slate-400">
                Mix elements (Solar + Cryo, Arc + Cryo, Void + Solar, Arc + Void) or push Crit &gt;100% to unlock crazy reactions!
              </p>
            ) : (
              <div className="mt-2 space-y-2">
                {buildStats.activeSynergies.map((syn) => (
                  <div
                    key={syn.id}
                    className="rounded-xl border border-slate-700/80 bg-slate-950/90 p-2.5"
                    style={{ borderLeftWidth: 4, borderLeftColor: syn.color }}
                  >
                    <div className="text-xs font-extrabold" style={{ color: syn.color }}>
                      {syn.name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-300">{syn.description}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Stash Summary */}
          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-400">
            <div className="flex justify-between">
              <span>Mods in Stash</span>
              <span className="font-bold text-slate-200">{save.modStash.length}</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span>Armor in Stash</span>
              <span className="font-bold text-slate-200">{save.armorStash.length}</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span>Runs Completed</span>
              <span className="font-bold text-slate-200">{save.runHistory.length}</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
