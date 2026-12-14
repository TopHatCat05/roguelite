import { ARMOR, ARMOR_LIST, MODS, MOD_LIST, RARITY_ORDER } from '../data';
import { getEquippedArmorUids, getEquippedModUids } from './saveService';
import type { ArmorInstance, ElementType, ModInstance, PlayerSaveState, Rarity } from '../types/items';
import type {
  BarterOffer,
  BarterRequirement,
  BuyOrder,
  MarketListing,
  MarketState,
  MarketTrend,
  PlayerListing,
  TradeItem,
} from '../types/market';

const MARKET_KEY = 'voidbreaker_market_v1';

const TRADER_HANDLES = [
  'TennoPrime_99',
  'VoidTraderBaro',
  'CaydeSix_GG',
  'SolarisBroker',
  'OrdisPrime',
  'Kestrel_Vex',
  'RivenFlipper',
  'Xur_Nine',
  'ArcConduit_X',
  'StarEater_Pro',
  'NovaBomb_77',
  'CryoShatter',
];

const ALL_TRENDS: MarketTrend[] = [
  { id: 'arc_surge', label: 'Arc Mods +25% Demand', multiplier: 1.25, targetElement: 'arc', targetKind: 'mod' },
  { id: 'solar_boom', label: 'Solar Gear +20% Demand', multiplier: 1.2, targetElement: 'solar' },
  { id: 'void_frenzy', label: 'Void Mods +25% Demand', multiplier: 1.25, targetElement: 'void', targetKind: 'mod' },
  { id: 'exotic_rush', label: 'Exotic Armor +18% Demand', multiplier: 1.18, targetRarity: 'exotic', targetKind: 'armor' },
  { id: 'epic_flux', label: 'Epic Mods +15% Demand', multiplier: 1.15, targetRarity: 'epic', targetKind: 'mod' },
  { id: 'cryo_wave', label: 'Cryo Mods +22% Demand', multiplier: 1.22, targetElement: 'cryo', targetKind: 'mod' },
];

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function estimateMarketValue(tradeItem: TradeItem, trends: MarketTrend[]): number {
  let base = 50;
  let rarity: Rarity = 'common';
  let element: ElementType | undefined;
  let quality = 1.0;

  if (tradeItem.kind === 'mod') {
    const def = MODS[tradeItem.item.defId];
    if (def) {
      base = def.baseValue;
      rarity = def.rarity;
      element = def.element;
    }
    quality = tradeItem.item.quality;
  } else {
    const def = ARMOR[tradeItem.item.defId];
    if (def) {
      base = def.baseValue;
      rarity = def.rarity;
      element = def.elementAffinity;
    }
    quality = tradeItem.item.quality;
  }

  let trendMult = 1.0;
  for (const t of trends) {
    const kindMatch = !t.targetKind || t.targetKind === tradeItem.kind;
    const rarityMatch = !t.targetRarity || t.targetRarity === rarity;
    const elemMatch = !t.targetElement || t.targetElement === element;
    if (kindMatch && rarityMatch && elemMatch) {
      trendMult *= t.multiplier;
    }
  }

  // Quality 0.80..1.25 meaningfully scales market price (god rolls command a premium!)
  const qualityMult = Math.pow(quality, 1.35);
  return Math.max(10, Math.round(base * qualityMult * trendMult));
}

function generateListings(trends: MarketTrend[], count = 14): MarketListing[] {
  const listings: MarketListing[] = [];
  for (let i = 0; i < count; i++) {
    const isMod = i < Math.ceil(count * 0.58);
    const quality = Number((0.82 + Math.random() * 0.42).toFixed(2));
    let tradeItem: TradeItem;

    if (isMod) {
      const def = pick(MOD_LIST);
      tradeItem = { kind: 'mod', item: { uid: uid('m_mkt'), defId: def.id, quality } };
    } else {
      const def = pick(ARMOR_LIST);
      tradeItem = {
        kind: 'armor',
        item: { uid: uid('a_mkt'), defId: def.id, quality, modUids: Array(def.modSlots).fill(null) },
      };
    }

    const est = estimateMarketValue(tradeItem, trends);
    const variance = 0.86 + Math.random() * 0.28; // Some bargains, some overpriced!
    listings.push({
      id: uid('list'),
      sellerName: pick(TRADER_HANDLES),
      sellerStatus: Math.random() < 0.78 ? 'online' : 'in_game',
      sellerReputation: Number((4.5 + Math.random() * 0.5).toFixed(1)),
      tradeItem,
      price: Math.max(12, Math.round(est * variance)),
      postedMinutesAgo: Math.floor(1 + Math.random() * 48),
    });
  }
  return listings.sort((a, b) => a.price - b.price);
}

function generateBuyOrders(trends: MarketTrend[], count = 8): BuyOrder[] {
  const orders: BuyOrder[] = [];
  for (let i = 0; i < count; i++) {
    const isMod = i % 2 === 0;
    if (isMod) {
      const def = pick(MOD_LIST);
      const dummy: TradeItem = { kind: 'mod', item: { uid: 'tmp', defId: def.id, quality: 1.0 } };
      orders.push({
        id: uid('bo'),
        buyerName: pick(TRADER_HANDLES),
        itemKind: 'mod',
        defId: def.id,
        minQuality: 0.8,
        offerPrice: Math.round(estimateMarketValue(dummy, trends) * (0.82 + Math.random() * 0.22)),
      });
    } else {
      const def = pick(ARMOR_LIST);
      const dummy: TradeItem = { kind: 'armor', item: { uid: 'tmp', defId: def.id, quality: 1.0, modUids: [] } };
      orders.push({
        id: uid('bo'),
        buyerName: pick(TRADER_HANDLES),
        itemKind: 'armor',
        defId: def.id,
        minQuality: 0.8,
        offerPrice: Math.round(estimateMarketValue(dummy, trends) * (0.82 + Math.random() * 0.22)),
      });
    }
  }
  return orders;
}

function generateBarterOffers(): BarterOffer[] {
  const exoticsArmor = ARMOR_LIST.filter((a) => a.rarity === 'exotic');
  const exoticMods = MOD_LIST.filter((m) => m.rarity === 'exotic');
  const epicMods = MOD_LIST.filter((m) => m.rarity === 'epic');

  const reqs: BarterRequirement[] = [
    { kind: 'mod', minRarity: 'rare', label: 'Any Rare+ Mod' },
    { kind: 'mod', minRarity: 'epic', label: 'Any Epic+ Mod' },
    { kind: 'armor', minRarity: 'rare', label: 'Any Rare+ Armor' },
    { kind: 'mod', minRarity: 'common', label: 'Any Mod (Starter Swap)' },
  ];

  const offers: BarterOffer[] = [
    {
      id: uid('barter'),
      traderName: 'VoidTraderBaro',
      wants: reqs[1],
      offers: {
        kind: 'armor',
        item: {
          uid: uid('a_brt'),
          defId: pick(exoticsArmor).id,
          quality: Number((0.96 + Math.random() * 0.22).toFixed(2)),
          modUids: [null, null],
        },
      },
      bonusShards: 25,
    },
    {
      id: uid('barter'),
      traderName: 'Xur_Nine',
      wants: reqs[2],
      offers: {
        kind: 'mod',
        item: {
          uid: uid('m_brt'),
          defId: pick(exoticMods).id,
          quality: Number((0.98 + Math.random() * 0.22).toFixed(2)),
        },
      },
      bonusShards: 15,
    },
    {
      id: uid('barter'),
      traderName: 'SolarisBroker',
      wants: reqs[0],
      offers: {
        kind: 'mod',
        item: {
          uid: uid('m_brt'),
          defId: pick(epicMods).id,
          quality: Number((1.0 + Math.random() * 0.2).toFixed(2)),
        },
      },
      bonusShards: 20,
    },
    {
      id: uid('barter'),
      traderName: 'OrdisPrime',
      wants: reqs[3],
      offers: {
        kind: 'armor',
        item: {
          uid: uid('a_brt'),
          defId: pick(ARMOR_LIST.filter((a) => a.rarity === 'epic' || a.rarity === 'rare')).id,
          quality: Number((0.95 + Math.random() * 0.2).toFixed(2)),
          modUids: [null, null],
        },
      },
      bonusShards: 10,
    },
  ];

  return offers;
}

export function createInitialMarket(): MarketState {
  const shuffledTrends = [...ALL_TRENDS].sort(() => Math.random() - 0.5);
  const trends = shuffledTrends.slice(0, 2);
  return {
    cycle: 1,
    trends,
    listings: generateListings(trends, 14),
    buyOrders: generateBuyOrders(trends, 8),
    barterOffers: generateBarterOffers(),
    playerListings: [],
  };
}

export function loadMarketState(): MarketState {
  if (typeof window === 'undefined') return createInitialMarket();
  try {
    const raw = window.localStorage.getItem(MARKET_KEY);
    if (!raw) return createInitialMarket();
    const parsed = JSON.parse(raw) as MarketState;
    if (!parsed || !Array.isArray(parsed.listings)) return createInitialMarket();
    return parsed;
  } catch {
    return createInitialMarket();
  }
}

export function saveMarketState(state: MarketState) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MARKET_KEY, JSON.stringify(state));
  } catch {
    // Ignore
  }
}

export function itemMatchesBarterRequirement(tradeItem: TradeItem, req: BarterRequirement): boolean {
  if (tradeItem.kind !== req.kind) return false;
  if (tradeItem.kind === 'mod') {
    const def = MODS[tradeItem.item.defId];
    if (!def) return false;
    if (RARITY_ORDER[def.rarity] < RARITY_ORDER[req.minRarity]) return false;
    if (req.element && def.element !== req.element) return false;
    return true;
  } else {
    const def = ARMOR[tradeItem.item.defId];
    if (!def) return false;
    if (RARITY_ORDER[def.rarity] < RARITY_ORDER[req.minRarity]) return false;
    if (req.element && def.elementAffinity !== req.element) return false;
    return true;
  }
}

export function buyMarketListing(
  save: PlayerSaveState,
  market: MarketState,
  listingId: string
): { save: PlayerSaveState; market: MarketState; error?: string } {
  const listing = market.listings.find((l) => l.id === listingId);
  if (!listing) return { save, market, error: 'Listing no longer available.' };
  if (save.shards < listing.price) return { save, market, error: 'Not enough Shards.' };

  const nextSave: PlayerSaveState = {
    ...save,
    shards: save.shards - listing.price,
    modStash:
      listing.tradeItem.kind === 'mod'
        ? [...save.modStash, listing.tradeItem.item]
        : save.modStash,
    armorStash:
      listing.tradeItem.kind === 'armor'
        ? [...save.armorStash, listing.tradeItem.item]
        : save.armorStash,
  };

  const nextMarket: MarketState = {
    ...market,
    listings: market.listings.filter((l) => l.id !== listingId),
  };

  return { save: nextSave, market: nextMarket };
}

export function quickSellItem(
  save: PlayerSaveState,
  market: MarketState,
  tradeItem: TradeItem
): { save: PlayerSaveState; market: MarketState; earned: number; error?: string } {
  const eqMods = getEquippedModUids(save.loadout);
  const eqArmor = getEquippedArmorUids(save.loadout);

  if (tradeItem.kind === 'mod' && eqMods.has(tradeItem.item.uid)) {
    return { save, market, earned: 0, error: 'Unequip this Mod before selling.' };
  }
  if (tradeItem.kind === 'armor' && eqArmor.has(tradeItem.item.uid)) {
    return { save, market, earned: 0, error: 'Unequip this Armor before selling.' };
  }

  // Check if an active Buy Order matches for higher instant payout, else 75% market value
  const matchingOrder = market.buyOrders.find(
    (bo) =>
      bo.itemKind === tradeItem.kind &&
      bo.defId === tradeItem.item.defId &&
      tradeItem.item.quality >= bo.minQuality
  );
  const earned = matchingOrder
    ? matchingOrder.offerPrice
    : Math.max(8, Math.round(estimateMarketValue(tradeItem, market.trends) * 0.75));

  const nextSave: PlayerSaveState = {
    ...save,
    shards: save.shards + earned,
    modStash:
      tradeItem.kind === 'mod'
        ? save.modStash.filter((m) => m.uid !== tradeItem.item.uid)
        : save.modStash,
    armorStash:
      tradeItem.kind === 'armor'
        ? save.armorStash.filter((a) => a.uid !== tradeItem.item.uid)
        : save.armorStash,
  };

  const nextMarket: MarketState = matchingOrder
    ? { ...market, buyOrders: market.buyOrders.filter((bo) => bo.id !== matchingOrder.id) }
    : market;

  return { save: nextSave, market: nextMarket, earned };
}

export function createPlayerListing(
  save: PlayerSaveState,
  market: MarketState,
  tradeItem: TradeItem,
  askingPrice: number
): { save: PlayerSaveState; market: MarketState; error?: string } {
  const cleanPrice = Math.max(5, Math.round(askingPrice));
  const eqMods = getEquippedModUids(save.loadout);
  const eqArmor = getEquippedArmorUids(save.loadout);

  if (tradeItem.kind === 'mod' && eqMods.has(tradeItem.item.uid)) {
    return { save, market, error: 'Unequip this Mod before listing.' };
  }
  if (tradeItem.kind === 'armor' && eqArmor.has(tradeItem.item.uid)) {
    return { save, market, error: 'Unequip this Armor before listing.' };
  }

  const suggestedPrice = estimateMarketValue(tradeItem, market.trends);
  const newListing: PlayerListing = {
    id: uid('plist'),
    tradeItem,
    askingPrice: cleanPrice,
    suggestedPrice,
    listedAt: Date.now(),
    status: 'active',
  };

  const nextSave: PlayerSaveState = {
    ...save,
    modStash:
      tradeItem.kind === 'mod'
        ? save.modStash.filter((m) => m.uid !== tradeItem.item.uid)
        : save.modStash,
    armorStash:
      tradeItem.kind === 'armor'
        ? save.armorStash.filter((a) => a.uid !== tradeItem.item.uid)
        : save.armorStash,
  };

  return {
    save: nextSave,
    market: { ...market, playerListings: [newListing, ...market.playerListings] },
  };
}

export function cancelPlayerListing(
  save: PlayerSaveState,
  market: MarketState,
  listingId: string
): { save: PlayerSaveState; market: MarketState } {
  const target = market.playerListings.find((p) => p.id === listingId && p.status === 'active');
  if (!target) return { save, market };

  const nextSave: PlayerSaveState = {
    ...save,
    modStash:
      target.tradeItem.kind === 'mod'
        ? [...save.modStash, target.tradeItem.item]
        : save.modStash,
    armorStash:
      target.tradeItem.kind === 'armor'
        ? [...save.armorStash, target.tradeItem.item]
        : save.armorStash,
  };

  return {
    save: nextSave,
    market: {
      ...market,
      playerListings: market.playerListings.filter((p) => p.id !== listingId),
    },
  };
}

export function executeBarterOffer(
  save: PlayerSaveState,
  market: MarketState,
  offerId: string,
  offeredFromStash: TradeItem
): { save: PlayerSaveState; market: MarketState; error?: string } {
  const offer = market.barterOffers.find((b) => b.id === offerId);
  if (!offer) return { save, market, error: 'Barter offer expired.' };

  const eqMods = getEquippedModUids(save.loadout);
  const eqArmor = getEquippedArmorUids(save.loadout);

  if (offeredFromStash.kind === 'mod' && eqMods.has(offeredFromStash.item.uid)) {
    return { save, market, error: 'Unequip this Mod before bartering.' };
  }
  if (offeredFromStash.kind === 'armor' && eqArmor.has(offeredFromStash.item.uid)) {
    return { save, market, error: 'Unequip this Armor before bartering.' };
  }
  if (!itemMatchesBarterRequirement(offeredFromStash, offer.wants)) {
    return { save, market, error: 'Selected item does not meet barter requirements.' };
  }

  let nextMods: ModInstance[] =
    offeredFromStash.kind === 'mod'
      ? save.modStash.filter((m) => m.uid !== offeredFromStash.item.uid)
      : [...save.modStash];
  let nextArmor: ArmorInstance[] =
    offeredFromStash.kind === 'armor'
      ? save.armorStash.filter((a) => a.uid !== offeredFromStash.item.uid)
      : [...save.armorStash];

  if (offer.offers.kind === 'mod') {
    nextMods = [...nextMods, offer.offers.item];
  } else {
    nextArmor = [...nextArmor, offer.offers.item];
  }

  return {
    save: {
      ...save,
      shards: save.shards + offer.bonusShards,
      modStash: nextMods,
      armorStash: nextArmor,
    },
    market: {
      ...market,
      barterOffers: market.barterOffers.filter((b) => b.id !== offerId),
    },
  };
}

export function advanceMarketCycle(
  save: PlayerSaveState,
  market: MarketState,
  rng: () => number = Math.random
): { save: PlayerSaveState; market: MarketState; soldCount: number; shardsEarned: number } {
  let shardsEarned = 0;
  let soldCount = 0;

  const updatedPlayerListings: PlayerListing[] = [];
  for (const pl of market.playerListings) {
    if (pl.status !== 'active') continue;
    const ratio = pl.askingPrice / Math.max(1, pl.suggestedPrice);
    // Competitively priced listings sell reliably; overpriced ones rarely sell
    const sellChance = ratio <= 0.95 ? 0.95 : ratio <= 1.15 ? 0.78 : ratio <= 1.3 ? 0.45 : 0.1;
    if (rng() < sellChance) {
      soldCount += 1;
      shardsEarned += pl.askingPrice;
    } else {
      updatedPlayerListings.push(pl);
    }
  }

  const shuffledTrends = [...ALL_TRENDS].sort(() => rng() - 0.5);
  const trends = shuffledTrends.slice(0, 2);

  return {
    save: {
      ...save,
      shards: save.shards + shardsEarned,
    },
    market: {
      cycle: market.cycle + 1,
      trends,
      listings: generateListings(trends, 14),
      buyOrders: generateBuyOrders(trends, 8),
      barterOffers: generateBarterOffers(),
      playerListings: updatedPlayerListings,
    },
    soldCount,
    shardsEarned,
  };
}
