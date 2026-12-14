import React from 'react';
import { Play, Sparkles, Zap } from 'lucide-react';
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
  activeListingsCount,
  onLaunchRun,
  children,
}) => {
  const mainRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [activeTab]);

  return (
    <div className="flex h-full w-full flex-col bg-[#0a0d14] text-slate-100">
      {/* Minimal Top Bar */}
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-white/[0.07] bg-[#0d111a] px-6">
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500 text-slate-950">
              <Zap className="h-4 w-4 fill-current" />
            </div>
            <span className="text-sm font-bold tracking-[0.14em] text-white">VOIDBREAKER</span>
          </div>

          <nav className="flex items-center gap-1">
            <button
              onClick={() => onSelectTab('arsenal')}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                activeTab === 'arsenal'
                  ? 'bg-white/[0.08] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Loadout
            </button>
            <button
              onClick={() => onSelectTab('exchange')}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                activeTab === 'exchange'
                  ? 'bg-white/[0.08] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Exchange
              {activeListingsCount > 0 && (
                <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[11px] font-semibold text-slate-200">
                  {activeListingsCount}
                </span>
              )}
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-5">
          <div className="flex items-center gap-1.5 text-sm">
            <Sparkles className="h-4 w-4 text-amber-400" />
            <span className="font-semibold tabular-nums text-white">{shards.toLocaleString()}</span>
            <span className="text-xs text-slate-500">Shards</span>
          </div>

          <button
            onClick={onLaunchRun}
            className="flex items-center gap-2 rounded-lg bg-cyan-400 px-5 py-2 text-sm font-bold text-slate-950 transition hover:bg-cyan-300 active:scale-[0.98]"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Play
          </button>
        </div>
      </header>

      {/* Main Scrollable Stage */}
      <main ref={mainRef} className="min-h-0 flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
};
