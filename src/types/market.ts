import type { ArmorInstance, ModInstance, Rarity, ElementType } from './items';

export type TradeItem =
  | { kind: 'mod'; item: ModInstance }
  | { kind: 'armor'; item: ArmorInstance };

export interface MarketListing {
  id: string;
  sellerName: string;
  sellerStatus: 'online' | 'in_game';
  sellerReputation: number; // e.g. 4.8
  tradeItem: TradeItem;
  price: number; // in Shards
  postedMinutesAgo: number;
}

export interface BuyOrder {
  id: string;
  buyerName: string;
  itemKind: 'mod' | 'armor';
  defId: string;
  minQuality: number;
  offerPrice: number;
}

export interface BarterRequirement {
  kind: 'mod' | 'armor';
  minRarity: Rarity;
  element?: ElementType;
  label: string;
}

export interface BarterOffer {
  id: string;
  traderName: string;
  wants: BarterRequirement;
  offers: TradeItem;
  bonusShards: number;
}

export interface PlayerListing {
  id: string;
  tradeItem: TradeItem;
  askingPrice: number;
  suggestedPrice: number;
  listedAt: number;
  status: 'active' | 'sold';
}

export interface MarketTrend {
  id: string;
  label: string;
  multiplier: number; // e.g. 1.25 = +25%
  targetElement?: ElementType;
  targetRarity?: Rarity;
  targetKind?: 'mod' | 'armor';
}

export interface MarketState {
  cycle: number;
  trends: MarketTrend[];
  listings: MarketListing[];
  buyOrders: BuyOrder[];
  barterOffers: BarterOffer[];
  playerListings: PlayerListing[];
}
