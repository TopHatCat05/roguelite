import React, { useEffect, useMemo, useState } from 'react';
import { ArenaView } from './components/ArenaView';
import { ArsenalView } from './components/ArsenalView';
import { ExchangeView } from './components/ExchangeView';
import { HubLayout, type HubTab } from './components/HubLayout';
import { computeBuildStats } from './engine/stats';
import {
  advanceMarketCycle,
  buyMarketListing,
  cancelPlayerListing,
  createPlayerListing,
  executeBarterOffer,
  loadMarketState,
  quickSellItem,
  saveMarketState,
} from './services/marketService';
import { loadPlayerSave, savePlayerState } from './services/saveService';
import type { ExtractedLoot } from './types/combat';
import type { ArmorSlot, FrameDefinition, PlayerSaveState } from './types/items';
import type { MarketState, TradeItem } from './types/market';

export const App: React.FC = () => {
  const [save, setSave] = useState<PlayerSaveState>(() => loadPlayerSave());
  const [market, setMarket] = useState<MarketState>(() => loadMarketState());
  const [mode, setMode] = useState<'hub' | 'arena'>('hub');
  const [hubTab, setHubTab] = useState<HubTab>('arsenal');
  const [marketNotice, setMarketNotice] = useState<string | null>(null);

  useEffect(() => {
    savePlayerState(save);
  }, [save]);

  useEffect(() => {
    saveMarketState(market);
  }, [market]);

  const buildStats = useMemo(
    () => computeBuildStats(save.loadout, save.modStash),
    [save.loadout, save.modStash]
  );

  // === ARSENAL HANDLERS ===
  const handleSelectFrame = (frameId: FrameDefinition['id']) => {
    setSave((prev) => ({
      ...prev,
      loadout: { ...prev.loadout, frameId },
    }));
  };

  const handleChangeWeaponType = (weaponIndex: number, newDefId: string) => {
    setSave((prev) => {
      const nextWeapons = prev.loadout.weapons.map((w, i) =>
        i === weaponIndex ? { ...w, defId: newDefId } : w
      );
      return { ...prev, loadout: { ...prev.loadout, weapons: nextWeapons } };
    });
  };

  const handleEquipArmor = (slot: ArmorSlot, armorUid: string) => {
    setSave((prev) => {
      const found = prev.armorStash.find((a) => a.uid === armorUid);
      if (!found) return prev;
      return {
        ...prev,
        loadout: {
          ...prev.loadout,
          armor: { ...prev.loadout.armor, [slot]: found },
        },
      };
    });
  };

  const handleSlotWeaponMod = (weaponIndex: number, modSlotIdx: number, modUid: string | null) => {
    setSave((prev) => {
      const nextWeapons = prev.loadout.weapons.map((w, i) => {
        if (i !== weaponIndex) return w;
        const nextMods = [...w.modUids];
        nextMods[modSlotIdx] = modUid;
        return { ...w, modUids: nextMods };
      });
      return { ...prev, loadout: { ...prev.loadout, weapons: nextWeapons } };
    });
  };

  const handleSlotArmorMod = (slot: ArmorSlot, modSlotIdx: number, modUid: string | null) => {
    setSave((prev) => {
      const cur = prev.loadout.armor[slot];
      if (!cur) return prev;
      const nextMods = [...cur.modUids];
      nextMods[modSlotIdx] = modUid;
      const updatedArmor = { ...cur, modUids: nextMods };
      return {
        ...prev,
        loadout: {
          ...prev.loadout,
          armor: { ...prev.loadout.armor, [slot]: updatedArmor },
        },
        armorStash: prev.armorStash.map((a) => (a.uid === cur.uid ? updatedArmor : a)),
      };
    });
  };

  // === EXCHANGE HANDLERS ===
  const handleBuyListing = (listingId: string) => {
    const res = buyMarketListing(save, market, listingId);
    if (res.error) {
      setMarketNotice(res.error);
      return;
    }
    setSave(res.save);
    setMarket(res.market);
    setMarketNotice('Purchase complete! Item added to your Stash.');
  };

  const handleQuickSell = (item: TradeItem) => {
    const res = quickSellItem(save, market, item);
    if (res.error) {
      setMarketNotice(res.error);
      return;
    }
    setSave(res.save);
    setMarket(res.market);
    setMarketNotice(`Quick-Sold item for +${res.earned} Shards!`);
  };

  const handleCreateListing = (item: TradeItem, price: number) => {
    const res = createPlayerListing(save, market, item, price);
    if (res.error) {
      setMarketNotice(res.error);
      return;
    }
    setSave(res.save);
    setMarket(res.market);
    setMarketNotice(`Listed item on the Exchange for ${price} Shards.`);
  };

  const handleCancelListing = (listingId: string) => {
    const res = cancelPlayerListing(save, market, listingId);
    setSave(res.save);
    setMarket(res.market);
    setMarketNotice('Listing canceled and item returned to Stash.');
  };

  const handleExecuteBarter = (offerId: string, offeredItem: TradeItem) => {
    const res = executeBarterOffer(save, market, offerId, offeredItem);
    if (res.error) {
      setMarketNotice(res.error);
      return;
    }
    setSave(res.save);
    setMarket(res.market);
    setMarketNotice('Barter swap completed! New item & bonus Shards added to your Stash.');
  };

  const handleAdvanceCycle = () => {
    const res = advanceMarketCycle(save, market);
    setSave(res.save);
    setMarket(res.market);
    setMarketNotice(
      res.soldCount > 0
        ? `Market Cycle #${res.market.cycle}: ${res.soldCount} of your listings sold for +${res.shardsEarned} Shards!`
        : `Market Cycle #${res.market.cycle} refreshed with new listings, barters, and trends.`
    );
  };

  // === RUN COMPLETION ===
  const handleFinishRun = (result: {
    waveReached: number;
    kills: number;
    peakCrit: number;
    victory: boolean;
    extractedLoot: ExtractedLoot;
  }) => {
    // Bank loot & Shards, record run history, and tick the Market Exchange!
    const withLoot: PlayerSaveState = {
      ...save,
      shards: save.shards + result.extractedLoot.shards,
      modStash: [...save.modStash, ...result.extractedLoot.mods],
      armorStash: [...save.armorStash, ...result.extractedLoot.armor],
      runHistory: [
        {
          id: `run_${Date.now()}`,
          timestamp: Date.now(),
          frameId: save.loadout.frameId,
          waveReached: result.waveReached,
          kills: result.kills,
          peakCrit: result.peakCrit,
          shardsEarned: result.extractedLoot.shards,
          victory: result.victory,
        },
        ...save.runHistory.slice(0, 19),
      ],
    };

    const cycled = advanceMarketCycle(withLoot, market);
    setSave(cycled.save);
    setMarket(cycled.market);
    if (cycled.soldCount > 0) {
      setMarketNotice(
        `While you were in the Arena, ${cycled.soldCount} Exchange listing(s) sold for +${cycled.shardsEarned} Shards!`
      );
    }
    setMode('hub');
  };

  if (mode === 'arena') {
    return (
      <ArenaView
        loadout={save.loadout}
        modStash={save.modStash}
        onFinishRun={handleFinishRun}
      />
    );
  }

  return (
    <HubLayout
      activeTab={hubTab}
      onSelectTab={setHubTab}
      shards={save.shards}
      frameId={save.loadout.frameId}
      buildStats={buildStats}
      activeListingsCount={market.playerListings.length}
      onLaunchRun={() => setMode('arena')}
    >
      {hubTab === 'arsenal' ? (
        <ArsenalView
          save={save}
          buildStats={buildStats}
          onSelectFrame={handleSelectFrame}
          onChangeWeaponType={handleChangeWeaponType}
          onEquipArmor={handleEquipArmor}
          onSlotWeaponMod={handleSlotWeaponMod}
          onSlotArmorMod={handleSlotArmorMod}
        />
      ) : (
        <ExchangeView
          save={save}
          market={market}
          notice={marketNotice}
          onBuyListing={handleBuyListing}
          onQuickSell={handleQuickSell}
          onCreateListing={handleCreateListing}
          onCancelListing={handleCancelListing}
          onExecuteBarter={handleExecuteBarter}
          onAdvanceCycle={handleAdvanceCycle}
        />
      )}
    </HubLayout>
  );
};

export default App;
