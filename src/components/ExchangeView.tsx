import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  RefreshCw,
  Search,
  ShoppingCart,
  Sparkles,
  Tag,
  TrendingUp,
} from 'lucide-react';
import { ARMOR, ELEMENT_META, MODS, RARITY_COLORS } from '../data';
import {
  estimateMarketValue,
  itemMatchesBarterRequirement,
} from '../services/marketService';
import {
  getEquippedArmorUids,
  getEquippedModUids,
  getQualityPercent,
} from '../services/saveService';
import type { ElementType, PlayerSaveState, Rarity } from '../types/items';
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
      element: def?.element as ElementType | undefined,
      subtitle: `Mod (${def?.target ?? 'weapon'})`,
      desc: def?.description ?? '',
      qualityPct: getQualityPercent(ti.item.quality),
    };
  }
  const def = ARMOR[ti.item.defId];
  return {
    name: def?.name ?? ti.item.defId,
    rarity: (def?.rarity ?? 'common') as Rarity,
    element: def?.elementAffinity as ElementType | undefined,
    subtitle: `Armor (${def?.slot ?? 'chassis'})`,
    desc: def?.exoticPerkDesc ? `★ ${def.exoticPerkName}: ${def.exoticPerkDesc}` : def?.description ?? '',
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
        if (
          !info.name.toLowerCase().includes(q) &&
          !info.desc.toLowerCase().includes(q) &&
          !l.sellerName.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [market.listings, kindFilter, rarityFilter, search]);

  return (
    <div className="mx-auto max-w-[1380px] space-y-5 p-5">
      {/* Market Trends & Cycle Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-gradient-to-r from-amber-950/35 via-slate-900/90 to-slate-900/90 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sm font-black text-amber-300">
            <TrendingUp className="h-4 w-4" />
            VOID EXCHANGE • CYCLE #{market.cycle}
          </div>
          {market.trends.map((t) => (
            <span
              key={t.id}
              className="rounded-full border border-emerald-500/40 bg-emerald-950/50 px-3 py-0.5 text-xs font-bold text-emerald-300"
            >
              ▲ {t.label}
            </span>
          ))}
        </div>

        <button
          onClick={onAdvanceCycle}
          className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-bold text-slate-200 transition hover:border-amber-400 hover:text-amber-200"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Advance Market Cycle (Tick Buyers)
        </button>
      </div>

      {notice && (
        <div className="rounded-xl border border-cyan-500/40 bg-cyan-950/40 px-4 py-2.5 text-xs font-semibold text-cyan-200">
          {notice}
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 p-1">
          <button
            onClick={() => setTab('buy')}
            className={`flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-bold transition ${
              tab === 'buy'
                ? 'bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-400/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            Market Listings ({market.listings.length})
          </button>
          <button
            onClick={() => setTab('barter')}
            className={`flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-bold transition ${
              tab === 'barter'
                ? 'bg-purple-500/20 text-purple-300 ring-1 ring-purple-400/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            Direct Barter Board ({market.barterOffers.length})
          </button>
          <button
            onClick={() => setTab('sell')}
            className={`flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-bold transition ${
              tab === 'sell'
                ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Tag className="h-3.5 w-3.5" />
            Sell & My Listings ({market.playerListings.length})
          </button>
        </div>

        {tab === 'buy' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search mods, exotics, sellers..."
                className="rounded-lg border border-slate-700 bg-slate-900 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as 'all' | 'mod' | 'armor')}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="all">All Types</option>
              <option value="mod">Mods Only</option>
              <option value="armor">Armor Only</option>
            </select>
            <select
              value={rarityFilter}
              onChange={(e) => setRarityFilter(e.target.value as 'all' | Rarity)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="all">All Rarities</option>
              <option value="exotic">Exotic</option>
              <option value="epic">Epic</option>
              <option value="rare">Rare</option>
              <option value="common">Common</option>
            </select>
          </div>
        )}
      </div>

      {/* TAB 1: BUY LISTINGS */}
      {tab === 'buy' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filteredListings.map((l) => {
            const info = describeTradeItem(l.tradeItem);
            const rc = RARITY_COLORS[info.rarity];
            const canAfford = save.shards >= l.price;
            const est = estimateMarketValue(l.tradeItem, market.trends);
            const isDeal = l.price < est * 0.94;

            return (
              <div
                key={l.id}
                className={`flex flex-col justify-between rounded-xl border p-4 ${rc.border} bg-slate-900/80`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className={`text-sm font-black ${rc.text}`}>{info.name}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {info.subtitle} • <span className="font-semibold text-slate-200">Roll {info.qualityPct}%</span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      {info.element && (
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${ELEMENT_META[info.element].badgeClass}`}
                        >
                          {ELEMENT_META[info.element].label}
                        </span>
                      )}
                      {isDeal && (
                        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                          GOOD DEAL
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-slate-300">{info.desc}</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3">
                  <div className="text-[11px]">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-200">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          l.sellerStatus === 'online' ? 'bg-emerald-400' : 'bg-purple-400'
                        }`}
                      />
                      {l.sellerName}
                    </div>
                    <div className="text-slate-500">
                      ★ {l.sellerReputation} • {l.postedMinutesAgo}m ago
                    </div>
                  </div>

                  <button
                    disabled={!canAfford}
                    onClick={() => onBuyListing(l.id)}
                    className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition ${
                      canAfford
                        ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 active:scale-95'
                        : 'cursor-not-allowed bg-slate-800 text-slate-500'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Buy {l.price}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: BARTER BOARD */}
      {tab === 'barter' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
                className={`rounded-2xl border p-4 ${rc.border} bg-slate-900/80`}
              >
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-bold text-slate-200">Trader: {offer.traderName}</span>
                  <span className="rounded bg-purple-950/80 px-2 py-0.5 font-semibold text-purple-300">
                    Direct Item Swap
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {/* What Trader Wants */}
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                    <div className="text-[10px] font-bold uppercase text-slate-400">You Give</div>
                    <div className="mt-1 text-xs font-bold text-white">{offer.wants.label}</div>
                    {eligible.length > 0 ? (
                      <select
                        value={chosenUid}
                        onChange={(e) =>
                          setBarterPickByOffer((prev) => ({ ...prev, [offer.id]: e.target.value }))
                        }
                        className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200"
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
                      <div className="mt-2 text-[11px] text-rose-400">
                        No matching unequipped item in Stash.
                      </div>
                    )}
                  </div>

                  {/* What You Receive */}
                  <div className={`rounded-xl border p-3 ${rc.border} ${rc.bg}`}>
                    <div className="text-[10px] font-bold uppercase text-slate-300">You Receive</div>
                    <div className={`mt-1 text-sm font-black ${rc.text}`}>{reward.name}</div>
                    <div className="text-[11px] text-slate-300">
                      {reward.subtitle} • Roll {reward.qualityPct}%
                    </div>
                    <p className="mt-1 text-[11px] text-slate-300">{reward.desc}</p>
                    {offer.bonusShards > 0 && (
                      <div className="mt-1.5 text-[11px] font-bold text-amber-300">
                        + {offer.bonusShards} Bonus Shards
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex justify-end">
                  <button
                    disabled={!chosenItem}
                    onClick={() => chosenItem && onExecuteBarter(offer.id, chosenItem)}
                    className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                      chosenItem
                        ? 'bg-purple-500 text-white hover:bg-purple-400 active:scale-95'
                        : 'cursor-not-allowed bg-slate-800 text-slate-500'
                    }`}
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    Complete Barter Swap
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: SELL & MY LISTINGS */}
      {tab === 'sell' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Unequipped Stash to Sell or List */}
          <div className="space-y-3 lg:col-span-7">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
              Unequipped Loot Ready to Trade ({unequippedStash.length})
            </h3>

            {unequippedStash.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 text-center text-xs text-slate-400">
                All your Mods & Armor are currently equipped. Extract loot from Arena runs or unequip spares in the Arsenal to sell them!
              </div>
            ) : (
              <div className="space-y-2.5">
                {unequippedStash.map((ti) => {
                  const info = describeTradeItem(ti);
                  const rc = RARITY_COLORS[info.rarity];
                  const suggested = estimateMarketValue(ti, market.trends);
                  const quickPrice = Math.max(8, Math.round(suggested * 0.75));
                  const askPrice = customPrices[ti.item.uid] ?? suggested;

                  return (
                    <div
                      key={ti.item.uid}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${rc.border} bg-slate-900/75`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`text-sm font-black ${rc.text}`}>{info.name}</span>
                          <span className="text-[11px] text-slate-400">
                            {info.subtitle} • Roll {info.qualityPct}%
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          Market Est: <span className="font-bold text-amber-300">{suggested} Shards</span>
                        </div>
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
                          className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs font-bold text-amber-300"
                        />
                        <button
                          onClick={() => onCreateListing(ti, askPrice)}
                          className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-cyan-400"
                        >
                          List
                        </button>
                        <button
                          onClick={() => onQuickSell(ti)}
                          className="rounded-lg border border-amber-500/40 bg-amber-950/50 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-900/60"
                        >
                          Quick-Sell ({quickPrice})
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Active Player Listings */}
          <div className="space-y-3 lg:col-span-5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
              My Active Exchange Listings ({market.playerListings.length})
            </h3>
            {market.playerListings.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 text-center text-xs text-slate-400">
                No active listings. List spare Mods or Armor on the left — buyers fulfill competitively priced listings after runs or when you Advance the Market Cycle!
              </div>
            ) : (
              <div className="space-y-2.5">
                {market.playerListings.map((pl) => {
                  const info = describeTradeItem(pl.tradeItem);
                  const rc = RARITY_COLORS[info.rarity];
                  return (
                    <div
                      key={pl.id}
                      className={`flex items-center justify-between rounded-xl border p-3 ${rc.border} bg-slate-900/80`}
                    >
                      <div>
                        <div className={`text-xs font-black ${rc.text}`}>{info.name}</div>
                        <div className="text-[11px] text-slate-400">
                          Asking <span className="font-bold text-amber-300">{pl.askingPrice} Shards</span>{' '}
                          (Est. {pl.suggestedPrice})
                        </div>
                      </div>
                      <button
                        onClick={() => onCancelListing(pl.id)}
                        className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
