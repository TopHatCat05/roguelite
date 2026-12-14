import React, { useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  LogOut,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { FRAMES } from '../data';
import { arcadeAudio } from '../engine/audio';
import { CombatEngine } from '../engine/combatEngine';
import { renderArena } from '../engine/renderer';
import type { ExtractedLoot, HudSnapshot } from '../types/combat';
import type { ArmorSlot, Loadout, ModInstance } from '../types/items';
import { RunSummaryModal } from './RunSummaryModal';
import { UpgradeTerminalModal } from './UpgradeTerminalModal';

interface ArenaViewProps {
  loadout: Loadout;
  modStash: ModInstance[];
  onFinishRun: (result: {
    waveReached: number;
    kills: number;
    peakCrit: number;
    victory: boolean;
    extractedLoot: ExtractedLoot;
  }) => void;
}

export const ArenaView: React.FC<ArenaViewProps> = ({
  loadout,
  modStash,
  onFinishRun,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CombatEngine | null>(null);
  const camRef = useRef({ camX: 0, camY: 0 });

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [muted, setMuted] = useState(arcadeAudio.muted);
  const [, forceTick] = useState(0);

  useEffect(() => {
    const engine = new CombatEngine(loadout, modStash);
    engineRef.current = engine;
    setHud(engine.getHudSnapshot());

    const handleKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') engine.input.up = true;
      if (code === 'KeyS' || code === 'ArrowDown') engine.input.down = true;
      if (code === 'KeyA' || code === 'ArrowLeft') engine.input.left = true;
      if (code === 'KeyD' || code === 'ArrowRight') engine.input.right = true;
      if (code === 'Space') {
        e.preventDefault();
        engine.triggerDash();
      }
      if (code === 'KeyQ') engine.triggerTactical();
      if (code === 'KeyE' || code === 'KeyR') engine.triggerUltimate();
      if (code === 'KeyM') {
        engine.toggleManualAim();
        setHud(engine.getHudSnapshot());
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') engine.input.up = false;
      if (code === 'KeyS' || code === 'ArrowDown') engine.input.down = false;
      if (code === 'KeyA' || code === 'ArrowLeft') engine.input.left = false;
      if (code === 'KeyD' || code === 'ArrowRight') engine.input.right = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    let rafId = 0;
    let lastTime = performance.now();
    let hudAccum = 0;

    const loop = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      engine.step(dt);

      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
          canvas.width = Math.floor(w * dpr);
          canvas.height = Math.floor(h * dpr);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          camRef.current = renderArena(ctx, engine, w, h);
          ctx.restore();
        }
      }

      hudAccum += dt;
      if (hudAccum >= 0.08 || engine.phase !== 'playing') {
        hudAccum = 0;
        setHud(engine.getHudSnapshot());
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [loadout, modStash]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    const canvas = canvasRef.current;
    if (!engine || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    engine.input.mouseWorldX = e.clientX - rect.left + camRef.current.camX;
    engine.input.mouseWorldY = e.clientY - rect.top + camRef.current.camY;
  };

  const engine = engineRef.current;
  const frame = FRAMES[loadout.frameId];

  const handleUpgradeMod = (uid: string) => {
    if (!engine) return;
    engine.upgradeMod(uid);
    setHud(engine.getHudSnapshot());
    forceTick((n) => n + 1);
  };

  const handleAscendWeapon = (uid: string) => {
    if (!engine) return;
    engine.ascendWeapon(uid);
    setHud(engine.getHudSnapshot());
    forceTick((n) => n + 1);
  };

  const handleMasterworkArmor = (slot: ArmorSlot) => {
    if (!engine) return;
    engine.masterworkArmor(slot);
    setHud(engine.getHudSnapshot());
    forceTick((n) => n + 1);
  };

  const handleNextWave = () => {
    if (!engine) return;
    engine.startWave(engine.wave + 1);
    setHud(engine.getHudSnapshot());
  };

  const handleExtractNow = () => {
    if (!engine) return;
    engine.finishRunAndExtract();
    setHud(engine.getHudSnapshot());
  };

  const handleReturnToHub = () => {
    if (!engine) return;
    onFinishRun({
      waveReached: engine.wave,
      kills: engine.kills,
      peakCrit: engine.peakCrit,
      victory: engine.wave >= 10 && engine.hp > 0,
      extractedLoot: engine.extractedLoot,
    });
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#090d16] select-none">
      <canvas
        ref={canvasRef}
        onMouseMove={handleMouseMove}
        onMouseDown={() => {
          if (engineRef.current) engineRef.current.input.mouseDown = true;
        }}
        onMouseUp={() => {
          if (engineRef.current) engineRef.current.input.mouseDown = false;
        }}
        className={`h-full w-full ${hud?.manualAim ? 'cursor-crosshair' : 'cursor-default'}`}
      />

      {/* TOP HUD */}
      {hud && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4">
            {/* HP / Shield / Flux */}
            <div className="w-64 space-y-1.5 rounded-2xl border border-slate-800/90 bg-slate-950/80 p-3 backdrop-blur-sm">
              <div className="flex items-center justify-between text-xs font-black">
                <span style={{ color: frame.color }}>{frame.name.toUpperCase()}</span>
                <span className="flex items-center gap-1 text-emerald-300">
                  <Zap className="h-3.5 w-3.5" />
                  {hud.flux} FLUX
                </span>
              </div>

              {/* Shield Bar */}
              <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-sky-400 transition-all duration-100"
                  style={{ width: `${Math.min(100, (hud.shield / Math.max(1, hud.maxShield)) * 100)}%` }}
                />
              </div>

              {/* HP Bar */}
              <div className="relative h-4 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-rose-600 to-rose-400 transition-all duration-100"
                  style={{ width: `${Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100)}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-[10px] font-black text-white drop-shadow">
                  HP {hud.hp}/{hud.maxHp} • SHD {hud.shield}/{hud.maxShield}
                </span>
              </div>
            </div>

            {/* Center Wave Timer & Boss Bar */}
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center gap-4 rounded-2xl border border-slate-800 bg-slate-950/85 px-6 py-2 backdrop-blur-sm">
                <div className="text-center">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    {hud.isEndless ? 'ENDLESS WAVE' : `WAVE ${hud.wave}/${hud.maxWaves}`}
                  </div>
                  <div className="text-2xl font-black text-white">{hud.waveTimeLeft}s</div>
                </div>
                <div className="h-8 w-px bg-slate-800" />
                <div className="text-xs text-slate-300">
                  <div>
                    Kills: <span className="font-bold text-white">{hud.kills}</span>
                  </div>
                  <div>
                    Detonations: <span className="font-bold text-purple-300">{hud.detonations}</span>
                  </div>
                </div>
              </div>

              {hud.boss && (
                <div className="w-80 rounded-xl border border-rose-500/60 bg-slate-950/90 p-2.5 shadow-lg shadow-rose-500/20">
                  <div className="mb-1 flex justify-between text-xs font-black text-rose-300">
                    <span>{hud.boss.name}</span>
                    <span>{hud.boss.hp} HP</span>
                  </div>
                  {hud.boss.maxShield > 0 && (
                    <div className="mb-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full bg-sky-400"
                        style={{ width: `${(hud.boss.shield / hud.boss.maxShield) * 100}%` }}
                      />
                    </div>
                  )}
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-gradient-to-r from-rose-600 to-fuchsia-500"
                      style={{ width: `${(hud.boss.hp / hud.boss.maxHp) * 100}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Right Controls */}
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                onClick={() => {
                  engine?.toggleManualAim();
                  if (engine) setHud(engine.getHudSnapshot());
                }}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold backdrop-blur-sm transition ${
                  hud.manualAim
                    ? 'border-cyan-400 bg-cyan-950/80 text-cyan-200'
                    : 'border-slate-700 bg-slate-950/80 text-slate-300 hover:border-slate-500'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5" />
                {hud.manualAim ? 'Manual Aim [M]' : 'Auto-Fire [M]'}
              </button>

              <button
                onClick={() => {
                  arcadeAudio.muted = !arcadeAudio.muted;
                  setMuted(arcadeAudio.muted);
                }}
                className="rounded-xl border border-slate-700 bg-slate-950/80 p-2 text-slate-300 hover:text-white"
                title="Toggle Sound"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>

              <button
                onClick={handleExtractNow}
                className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/70 px-3 py-2 text-xs font-bold text-rose-200 hover:bg-rose-900/80"
              >
                <LogOut className="h-3.5 w-3.5" />
                Extract
              </button>
            </div>
          </div>

          {/* BOTTOM HUD: Active Buffs & Ability Bar */}
          <div className="pointer-events-none absolute inset-x-0 bottom-4 flex flex-col items-center gap-2">
            {hud.buffs.length > 0 && (
              <div className="flex flex-wrap justify-center gap-2">
                {hud.buffs.map((b) => (
                  <span
                    key={b.id}
                    className="rounded-full border border-slate-700 bg-slate-950/85 px-3 py-1 text-xs font-black"
                    style={{ color: b.color }}
                  >
                    {b.label} ×{b.stacks}
                  </span>
                ))}
              </div>
            )}

            <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-950/85 px-4 py-2.5 backdrop-blur-sm">
              {/* Dash */}
              <button
                onClick={() => engine?.triggerDash()}
                className="flex w-24 flex-col items-center rounded-xl border border-slate-700 bg-slate-900/90 px-2 py-1.5 text-xs hover:border-cyan-400"
              >
                <span className="text-[10px] font-bold text-slate-400">[SPACE] DASH</span>
                <span className="font-black text-cyan-300">
                  {hud.dashCharges}/{hud.maxDashCharges}
                </span>
              </button>

              {/* Tactical */}
              <button
                onClick={() => engine?.triggerTactical()}
                className={`flex w-32 flex-col items-center rounded-xl border px-2 py-1.5 text-xs ${
                  hud.tacticalCooldownLeft <= 0
                    ? 'border-cyan-400/70 bg-cyan-950/60 text-cyan-200'
                    : 'border-slate-700 bg-slate-900/80 text-slate-500'
                }`}
              >
                <span className="text-[10px] font-bold">[Q] {frame.tacticalName}</span>
                <span className="font-black">
                  {hud.tacticalCooldownLeft <= 0 ? 'READY' : `${hud.tacticalCooldownLeft}s`}
                </span>
              </button>

              {/* Ultimate */}
              <button
                onClick={() => engine?.triggerUltimate()}
                className={`flex w-36 flex-col items-center rounded-xl border px-2 py-1.5 text-xs ${
                  hud.ultimateCharge >= 100
                    ? 'animate-pulse border-amber-400 bg-amber-500/25 text-amber-200'
                    : 'border-slate-700 bg-slate-900/80 text-slate-400'
                }`}
              >
                <span className="text-[10px] font-bold">[E] {frame.ultimateName}</span>
                <span className="font-black">
                  {hud.ultimateActiveLeft > 0
                    ? `ACTIVE ${hud.ultimateActiveLeft}s`
                    : hud.ultimateCharge >= 100
                      ? 'READY!'
                      : `${hud.ultimateCharge}%`}
                </span>
              </button>
            </div>
          </div>

          {/* BETWEEN-WAVE UPGRADE TERMINAL */}
          {hud.phase === 'wave_clear' && engine && (
            <UpgradeTerminalModal
              waveCleared={hud.wave}
              flux={hud.flux}
              loadout={loadout}
              modStash={modStash}
              upgrades={engine.upgrades}
              stats={engine.stats}
              onUpgradeMod={handleUpgradeMod}
              onAscendWeapon={handleAscendWeapon}
              onMasterworkArmor={handleMasterworkArmor}
              onNextWave={handleNextWave}
            />
          )}

          {/* WAVE 10 VICTORY CHOICE (Extract vs Endless Overdrive) */}
          {hud.phase === 'victory_choice' && engine && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md">
              <div className="w-full max-w-lg rounded-2xl border border-amber-400/60 bg-slate-900 p-6 text-center shadow-2xl">
                <div className="text-xs font-extrabold uppercase tracking-widest text-amber-400">
                  VOIDBREAKER SOVEREIGN DEFEATED
                </div>
                <h2 className="mt-1 text-2xl font-black text-white">Wave 10 Conquered!</h2>
                <p className="mt-2 text-sm text-slate-300">
                  Extract now to bank all {hud.extractedLoot.shards} Shards and{' '}
                  {hud.extractedLoot.mods.length + hud.extractedLoot.armor.length} Loot items, or push into{' '}
                  <span className="font-bold text-purple-300">Endless Overdrive</span> for maximum power-trip scaling!
                </p>
                <div className="mt-5 flex gap-3">
                  <button
                    onClick={handleExtractNow}
                    className="flex-1 rounded-xl border border-amber-400/50 bg-amber-500/20 py-2.5 text-sm font-black text-amber-200 hover:bg-amber-500/30"
                  >
                    Extract Victory Loot
                  </button>
                  <button
                    onClick={() => {
                      engine.continueEndless();
                      setHud(engine.getHudSnapshot());
                    }}
                    className="flex-1 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-500 py-2.5 text-sm font-black text-white hover:brightness-110"
                  >
                    Endless Overdrive →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* RUN SUMMARY MODAL */}
          {hud.phase === 'game_over' && (
            <RunSummaryModal
              hud={hud}
              isVictory={hud.wave >= 10 && hud.hp > 0}
              onReturnToHub={handleReturnToHub}
            />
          )}
        </>
      )}
    </div>
  );
};
