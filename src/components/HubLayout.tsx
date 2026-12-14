import React from 'react';
import { Crosshair, Flame, Play, Repeat, Shield, Sparkles, Zap } from 'lucide-react';
import { FRAMES } from '../data';
import type { ComputedBuildStats } from '../types/combat';
import type { FrameDefinition } from '../types/items';

export type HubTab = 'arsenal' | 'exchange';

interface HubLayoutProps {
  activeTab: HubTab;
  onSelectTab: (tab: HubTab) => void;
  shards: number;
  frameId: FrameDefinition['id'];
  buildStats: ComputedBuildStats;
  activeListingsCount: number;
  onLaunchRun: () => void;
  children: React.ReactNode;
}

export const HubLayout: React.FC<HubLayoutProps> = ({
  activeTab,
  onSelectTab,
  shards,
  frameId,
  buildStats,
  activeListingsCount,
  onLaunchRun,
  children,
}) => {
  const frame = FRAMES[frameId];
  const mainRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [activeTab]);

  return (
    <div className="flex h-full w-full flex-col bg-[#090d16] text-slate-100">
      {/* Top Command Bar */}
      <header className="flex shrink-0 items-center justify-between border-b border-slate-800/90 bg-slate-950/90 px-5 py-3 backdrop-blur-md">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-purple-600 shadow-lg shadow-cyan-500/20">
              <Zap className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-base font-black tracking-wider text-white">VOIDBREAKER</h1>
              <p className="text-[11px] font-medium text-slate-400">LOADOUT ARENA ROGUELITE</p>
            </div>
          </div>

          <nav className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-1">
            <button
              onClick={() => onSelectTab('arsenal')}
              className={`flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
                activeTab === 'arsenal'
                  ? 'bg-cyan-500/20 text-cyan-300 shadow-inner ring-1 ring-cyan-400/40'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
              }`}
            >
              <Crosshair className="h-4 w-4" />
              Arsenal & Forge
            </button>
            <button
              onClick={() => onSelectTab('exchange')}
              className={`flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
                activeTab === 'exchange'
                  ? 'bg-amber-500/20 text-amber-300 shadow-inner ring-1 ring-amber-400/40'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
              }`}
            >
              <Repeat className="h-4 w-4" />
              Trading Exchange
              {activeListingsCount > 0 && (
                <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                  {activeListingsCount}
                </span>
              )}
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-4">
          {/* Quick Loadout Metrics */}
          <div className="hidden items-center gap-4 rounded-xl border border-slate-800 bg-slate-900/60 px-3.5 py-1.5 text-xs lg:flex">
            <div className="flex items-center gap-1.5">
              <Flame className="h-3.5 w-3.5 text-orange-400" />
              <span className="text-slate-400">DPS</span>
              <span className="font-bold text-white">{buildStats.totalEstimatedDps.toLocaleString()}</span>
            </div>
            <div className="h-3.5 w-px bg-slate-700" />
            <div className="flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-sky-400" />
              <span className="text-slate-400">Power</span>
              <span className="font-bold text-cyan-300">{buildStats.powerScore}</span>
            </div>
            <div className="h-3.5 w-px bg-slate-700" />
            <div className="flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: frame.color }}
              />
              <span className="font-semibold text-slate-200">{frame.name}</span>
            </div>
          </div>

          {/* Shards Currency */}
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-950/30 px-3.5 py-1.5">
            <Sparkles className="h-4 w-4 text-amber-400" />
            <span className="text-sm font-extrabold text-amber-300">{shards.toLocaleString()}</span>
            <span className="text-[11px] font-semibold text-amber-400/80">SHARDS</span>
          </div>

          {/* Launch Run CTA */}
          <button
            onClick={onLaunchRun}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-2 text-sm font-extrabold tracking-wide text-white shadow-lg shadow-cyan-500/25 transition hover:brightness-110 active:scale-95"
          >
            <Play className="h-4 w-4 fill-current" />
            DEPLOY ARENA
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main ref={mainRef} className="min-h-0 flex-1 overflow-y-auto">{children}</main>
    </div>
  );
};
