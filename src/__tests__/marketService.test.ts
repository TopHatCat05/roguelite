import { describe, expect, it } from 'vitest';
import {
  advanceMarketCycle,
  buyMarketListing,
  cancelPlayerListing,
  createInitialMarket,
  createPlayerListing,
  executeBarterOffer,
  itemMatchesBarterRequirement,
  quickSellItem,
} from '../services/marketService';
import { createStarterSave, getEquippedModUids } from '../services/saveService';
import type { TradeItem } from '../types/market';

describe('MarketService — Warframe.market-Style Trading Exchange', () => {
  it('buys a listing, deducts Shards, and adds item to Stash', () => {
    const save = createStarterSave();
    save.shards = 1000;
    const market = createInitialMarket();
    const listing = market.listings[0];

    const res = buyMarketListing(save, market, listing.id);
    expect(res.error).toBeUndefined();
    expect(res.save.shards).toBe(1000 - listing.price);
    expect(res.market.listings.find((l) => l.id === listing.id)).toBeUndefined();

    if (listing.tradeItem.kind === 'mod') {
      expect(res.save.modStash.length).toBe(save.modStash.length + 1);
    } else {
      expect(res.save.armorStash.length).toBe(save.armorStash.length + 1);
    }
  });

  it('prevents selling equipped items and allows quick-selling unequipped items', () => {
    const save = createStarterSave();
    const market = createInitialMarket();
    const eqMods = getEquippedModUids(save.loadout);

    const equippedMod = save.modStash.find((m) => eqMods.has(m.uid))!;
    const failRes = quickSellItem(save, market, { kind: 'mod', item: equippedMod });
    expect(failRes.error).toBeDefined();

    const spareMod = save.modStash.find((m) => !eqMods.has(m.uid))!;
    const okRes = quickSellItem(save, market, { kind: 'mod', item: spareMod });
    expect(okRes.error).toBeUndefined();
    expect(okRes.earned).toBeGreaterThan(0);
    expect(okRes.save.shards).toBe(save.shards + okRes.earned);
    expect(okRes.save.modStash.find((m) => m.uid === spareMod.uid)).toBeUndefined();
  });

  it('lists, cancels, and sells player listings on market cycle tick', () => {
    const save = createStarterSave();
    const market = createInitialMarket();
    const eqMods = getEquippedModUids(save.loadout);
    const spareMod = save.modStash.find((m) => !eqMods.has(m.uid))!;
    const ti: TradeItem = { kind: 'mod', item: spareMod };

    // Create listing
    const listed = createPlayerListing(save, market, ti, 50);
    expect(listed.error).toBeUndefined();
    expect(listed.market.playerListings).toHaveLength(1);
    expect(listed.save.modStash.length).toBe(save.modStash.length - 1);

    // Cancel returns item
    const canceled = cancelPlayerListing(listed.save, listed.market, listed.market.playerListings[0].id);
    expect(canceled.market.playerListings).toHaveLength(0);
    expect(canceled.save.modStash.length).toBe(save.modStash.length);

    // Re-list cheap and advance cycle with deterministic rng = 0.01 (guaranteed sale!)
    const relisted = createPlayerListing(save, market, ti, 20);
    const cycled = advanceMarketCycle(relisted.save, relisted.market, () => 0.01);
    expect(cycled.soldCount).toBe(1);
    expect(cycled.shardsEarned).toBe(20);
    expect(cycled.save.shards).toBe(save.shards + 20);
  });

  it('executes direct item-for-item Barter swaps cleanly', () => {
    const save = createStarterSave();
    const market = createInitialMarket();
    const eqMods = getEquippedModUids(save.loadout);
    const spareMods: TradeItem[] = save.modStash
      .filter((m) => !eqMods.has(m.uid))
      .map((item) => ({ kind: 'mod', item }));

    const offer = market.barterOffers.find((b) =>
      spareMods.some((sm) => itemMatchesBarterRequirement(sm, b.wants))
    )!;
    expect(offer).toBeDefined();

    const matchingMod = spareMods.find((sm) => itemMatchesBarterRequirement(sm, offer.wants))!;
    const res = executeBarterOffer(save, market, offer.id, matchingMod);
    expect(res.error).toBeUndefined();
    expect(res.save.shards).toBe(save.shards + offer.bonusShards);
    expect(res.market.barterOffers.find((b) => b.id === offer.id)).toBeUndefined();
  });
});
