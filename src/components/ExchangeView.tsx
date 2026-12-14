import React, { useMemo, useState } from 'react';
import { ArrowRight, RefreshCw, Search } from 'lucide-react';
import { ARMOR, MODS, RARITY_COLORS } from '../data';
import {
  estimateMarketValue,
  itemMatchesBarterRequirement,
} from '../services/marketService';
import {
  getEquippedArmorUids,
  getEquippedModUids,
  getQualityPercent,
} from '../services/saveService';
import type { PlayerSaveState, Rarity } from '../types/items';
import type { MarketState, TradeItem } from '../types/market';

interface ExchangeViewProps {
  save: PlayerSaveState;
  market: MarketState;
  notice: string | null;
  onBuyListing: (listingId: string) => void;
  onQuickSell: (item: TradeItem) => void;
  onCreateListing: (item: TradeItem, price: number) => void;
  onCancelListing: (listingId: string) => void;
  onExecuteBarter: (offerId: string, offeredItem: TradeItem) => void;
  onAdvanceCycle: () => void;
}

type ExchangeTab = 'buy' | 'barter' | 'sell';

function describeTradeItem(ti: TradeItem) {
  if (ti.kind === 'mod') {
    const def = MODS[ti.item.defId];
    return {
      name: def?.name ?? ti.item.defId,
      rarity: (def?.rarity ?? 'common') as Rarity,
      subtitle: `Mod · ${def?.target ?? 'weapon'}`,
      desc: def?.description ?? '',
      qualityPct: getQualityPercent(ti.item.quality),
    };
  }
  const def = ARMOR[ti.item.defId];
  return {
    name: def?.name ?? ti.item.defId,
    rarity: (def?.rarity ?? 'common') as Rarity,
    subtitle: `Armor · ${def?.slot ?? 'chassis'}`,
    desc: def?.exoticPerkName ? `${def.exoticPerkName}: ${def.exoticPerkDesc}` : def?.description ?? '',
    qualityPct: getQualityPercent(ti.item.quality),
  };
}

export const ExchangeView: React.FC<ExchangeViewProps> = ({
  save,
  market,
  notice,
  onBuyListing,
  onQuickSell,
  onCreateListing,
  onCancelListing,
  onExecuteBarter,
  onAdvanceCycle,
}) => {
  const [tab, setTab] = useState<ExchangeTab>('buy');
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'mod' | 'armor'>('all');
  const [rarityFilter, setRarityFilter] = useState<'all' | Rarity>('all');
  const [customPrices, setCustomPrices] = useState<Record<string, number>>({});
  const [barterPickByOffer, setBarterPickByOffer] = useState<Record<string, string>>({});

  const equippedMods = useMemo(() => getEquippedModUids(save.loadout), [save.loadout]);
  const equippedArmor = useMemo(() => getEquippedArmorUids(save.loadout), [save.loadout]);

  const unequippedStash: TradeItem[] = useMemo(() => {
    const mods: TradeItem[] = save.modStash
      .filter((m) => !equippedMods.has(m.uid))
      .map((item) => ({ kind: 'mod', item }));
    const armors: TradeItem[] = save.armorStash
      .filter((a) => !equippedArmor.has(a.uid))
      .map((item) => ({ kind: 'armor', item }));
    return [...mods, ...armors];
  }, [save.modStash, save.armorStash, equippedMods, equippedArmor]);

  const filteredListings = useMemo(() => {
    return market.listings.filter((l) => {
      if (kindFilter !== 'all' && l.tradeItem.kind !== kindFilter) return false;
      const info = describeTradeItem(l.tradeItem);
      if (rarityFilter !== 'all' && info.rarity !== rarityFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!info.name.toLowerCase().includes(q) && !l.sellerName.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [market.listings, kindFilter, rarityFilter, search]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-6 py-7">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-1 rounded-lg border border-white/[0.07] bg-[#0f131e] p-1">
            {(
              [
                ['buy', `Buy (${market.listings.length})`],
                ['barter', `Barter (${market.barterOffers.length})`],
                ['sell', `Sell (${unequippedStash.length})`],
              ] as [ExchangeTab, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
                  tab === key
                    ? 'bg-white/[0.1] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="hidden items-center gap-2 text-xs text-slate-500 md:flex">
            <span>Trending:</span>
            {market.trends.map((t) => (
              <span key={t.id} className="rounded bg-white/[0.04] px-2 py-0.5 text-emerald-300">
                {t.label}
              </span>
            ))}
          </div>
        </div>

        <button
          onClick={onAdvanceCycle}
          className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0f131e] px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-white/20 hover:text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Cycle #{market.cycle}
        </button>
      </div>

      {notice && (
        <div className="rounded-lg border border-cyan-400/25 bg-cyan-400/[0.06] px-4 py-2.5 text-xs text-cyan-200">
          {notice}
        </div>
      )}

      {/* TAB 1: BUY TABLE */}
      {tab === 'buy' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search item or seller..."
                className="w-full rounded-lg border border-white/[0.08] bg-[#0f131e] py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none"
              />
            </div>
            <select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as 'all' | 'mod' | 'armor')}
              className="rounded-lg border border-white/[0.08] bg-[#0f131e] px-3 py-2 text-xs text-slate-300 focus:outline-none"
            >
              <option value="all">All Types</option>
              <option value="mod">Mods</option>
              <option value="armor">Armor</option>
            </select>
            <select
              value={rarityFilter}
              onChange={(e) => setRarityFilter(e.target.value as 'all' | Rarity)}
              className="rounded-lg border border-white/[0.08] bg-[#0f131e] px-3 py-2 text-xs text-slate-300 focus:outline-none"
            >
              <option value="all">All Rarities</option>
              <option value="exotic">Exotic</option>
              <option value="epic">Epic</option>
              <option value="rare">Rare</option>
              <option value="common">Common</option>
            </select>
          </div>

          <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.07] bg-[#0f131e]">
            {filteredListings.map((l) => {
              const info = describeTradeItem(l.tradeItem);
              const rc = RARITY_COLORS[info.rarity];
              const canAfford = save.shards >= l.price;
              const est = estimateMarketValue(l.tradeItem, market.trends);
              const isDeal = l.price < est * 0.94;

              return (
                <div
                  key={l.id}
                  className="flex flex-col gap-3 px-4 py-3.5 transition hover:bg-white/[0.02] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: rc.hex }}
                      />
                      <span className="truncate text-sm font-semibold text-white">{info.name}</span>
                      <span className="text-xs text-slate-500">
                        {info.subtitle} · {info.qualityPct}%
                      </span>
                      {isDeal && (
                        <span className="rounded bg-emerald-400/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                          Deal
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate pl-4 text-xs text-slate-400">{info.desc}</p>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-5 sm:justify-end">
                    <div className="text-right text-xs text-slate-500">
                      <div className="text-slate-300">{l.sellerName}</div>
                      <div>{l.postedMinutesAgo}m ago</div>
                    </div>

                    <button
                      disabled={!canAfford}
                      onClick={() => onBuyListing(l.id)}
                      className={`min-w-[92px] rounded-lg px-3.5 py-1.5 text-xs font-semibold tabular-nums transition ${
                        canAfford
                          ? 'bg-white text-slate-950 hover:bg-cyan-300'
                          : 'cursor-not-allowed bg-white/[0.04] text-slate-600'
                      }`}
                    >
                      {l.price} Shards
                    </button>
                  </div>
                </div>
              );
            })}
            {filteredListings.length === 0 && (
              <div className="py-10 text-center text-xs text-slate-500">
                No listings match your filters.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: DIRECT BARTER */}
      {tab === 'barter' && (
        <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.07] bg-[#0f131e]">
          {market.barterOffers.map((offer) => {
            const reward = describeTradeItem(offer.offers);
            const rc = RARITY_COLORS[reward.rarity];
            const eligible = unequippedStash.filter((ti) =>
              itemMatchesBarterRequirement(ti, offer.wants)
            );
            const chosenUid = barterPickByOffer[offer.id] ?? eligible[0]?.item.uid ?? '';
            const chosenItem = eligible.find((ti) => ti.item.uid === chosenUid) ?? null;

            return (
              <div
                key={offer.id}
                className="flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-center lg:justify-between"
              >
                {/* Give */}
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Give ({offer.wants.label})
                  </div>
                  {eligible.length > 0 ? (
                    <select
                      value={chosenUid}
                      onChange={(e) =>
                        setBarterPickByOffer((prev) => ({ ...prev, [offer.id]: e.target.value }))
                      }
                      className="mt-1.5 w-full max-w-xs rounded-lg border border-white/10 bg-[#141926] px-3 py-1.5 text-xs text-white focus:outline-none"
                    >
                      {eligible.map((ti) => {
                        const d = describeTradeItem(ti);
                        return (
                          <option key={ti.item.uid} value={ti.item.uid}>
                            {d.name} ({d.qualityPct}%)
                          </option>
                        );
                      })}
                    </select>
                  ) : (
                    <div className="mt-1.5 text-xs text-slate-500">No matching spare item</div>
                  )}
                </div>

                <ArrowRight className="hidden h-4 w-4 shrink-0 text-slate-600 lg:block" />

                {/* Receive */}
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Receive from {offer.traderName}
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: rc.hex }}
                    />
                    <span className="truncate text-sm font-semibold text-white">{reward.name}</span>
                    <span className="text-xs text-slate-400">{reward.qualityPct}%</span>
                    {offer.bonusShards > 0 && (
                      <span className="text-xs font-medium text-amber-300">
                        +{offer.bonusShards} Shards
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate pl-4 text-xs text-slate-400">{reward.desc}</p>
                </div>

                <button
                  disabled={!chosenItem}
                  onClick={() => chosenItem && onExecuteBarter(offer.id, chosenItem)}
                  className={`shrink-0 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                    chosenItem
                      ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                      : 'cursor-not-allowed bg-white/[0.04] text-slate-600'
                  }`}
                >
                  Swap
                </button>
              </div>
            );
          })}
          {market.barterOffers.length === 0 && (
            <div className="py-10 text-center text-xs text-slate-500">
              All barter offers completed. Refresh the Market Cycle for new offers.
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SELL & MY LISTINGS */}
      {tab === 'sell' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div className="mb-2.5 text-xs font-semibold uppercase tracking-widest text-slate-400">
              Spare Stash Items
            </div>
            <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.07] bg-[#0f131e]">
              {unequippedStash.map((ti) => {
                const info = describeTradeItem(ti);
                const rc = RARITY_COLORS[info.rarity];
                const suggested = estimateMarketValue(ti, market.trends);
                const quickPrice = Math.max(8, Math.round(suggested * 0.75));
                const askPrice = customPrices[ti.item.uid] ?? suggested;

                return (
                  <div
                    key={ti.item.uid}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: rc.hex }}
                        />
                        <span className="truncate text-sm font-semibold text-white">{info.name}</span>
                        <span className="text-xs text-slate-500">{info.qualityPct}%</span>
                      </div>
                      <div className="pl-4 text-xs text-slate-500">Est. {suggested} Shards</div>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={5}
                        value={askPrice}
                        onChange={(e) =>
                          setCustomPrices((prev) => ({
                            ...prev,
                            [ti.item.uid]: Number(e.target.value),
                          }))
                        }
                        className="w-20 rounded-lg border border-white/10 bg-[#141926] px-2.5 py-1.5 text-xs font-medium text-white focus:outline-none"
                      />
                      <button
                        onClick={() => onCreateListing(ti, askPrice)}
                        className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-300"
                      >
                        List
                      </button>
                      <button
                        onClick={() => onQuickSell(ti)}
                        className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-white/25 hover:text-white"
                      >
                        Sell ({quickPrice})
                      </button>
                    </div>
                  </div>
                );
              })}
              {unequippedStash.length === 0 && (
                <div className="py-10 text-center text-xs text-slate-500">
                  No unequipped items to sell.
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-4">
            <div className="mb-2.5 text-xs font-semibold uppercase tracking-widest text-slate-400">
              Active Listings ({market.playerListings.length})
            </div>
            <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.07] bg-[#0f131e]">
              {market.playerListings.map((pl) => {
                const info = describeTradeItem(pl.tradeItem);
                return (
                  <div key={pl.id} className="flex items-center justify-between px-4 py-3">
                    <div>
                      <div className="text-sm font-medium text-white">{info.name}</div>
                      <div className="text-xs text-slate-500">{pl.askingPrice} Shards</div>
                    </div>
                    <button
                      onClick={() => onCancelListing(pl.id)}
                      className="text-xs text-slate-400 hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>
                );
              })}
              {market.playerListings.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-500">
                  Listed items sell automatically after runs or on market refresh.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
