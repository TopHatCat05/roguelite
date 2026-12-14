import { describe, expect, it } from 'vitest';
import { computeBuildStats, createDefaultMatchUpgrades, rollCritTier } from '../engine/stats';
import { createStarterSave } from '../services/saveService';

describe('Buildcrafting & Synergy Calculator (stats.ts)', () => {
  it('computes starter loadout stats and detects cross-elemental synergies', () => {
    const save = createStarterSave();
    const stats = computeBuildStats(save.loadout, save.modStash);

    expect(stats.weapons).toHaveLength(4);
    expect(stats.totalEstimatedDps).toBeGreaterThan(200);
    expect(stats.maxHp).toBeGreaterThan(100);

    // Starter loadout has Arc + Solar + Void + Cryo -> all 4 cross-elemental combos active!
    const synIds = stats.activeSynergies.map((s) => s.id);
    expect(synIds).toContain('thermal_shock');
    expect(synIds).toContain('superconduct');
    expect(synIds).toContain('plasma_collapse');
    expect(synIds).toContain('overload');
  });

  it('scales weapon DPS dramatically when ranking up Mods to Rank 5 Overclock and ascending Weapons', () => {
    const save = createStarterSave();
    const baseUpgrades = createDefaultMatchUpgrades(save.loadout);
    const baseStats = computeBuildStats(save.loadout, save.modStash, baseUpgrades);

    // Upgrade first weapon's mods to Rank 5 & weapon to Tier 5
    const upgraded = createDefaultMatchUpgrades(save.loadout);
    const firstWeapon = save.loadout.weapons[0];
    upgraded.weaponTiers[firstWeapon.uid] = 5;
    for (const mUid of firstWeapon.modUids) {
      if (mUid) upgraded.modRanks[mUid] = 5;
    }

    const boostedStats = computeBuildStats(save.loadout, save.modStash, upgraded);
    expect(boostedStats.weapons[0].estimatedDps).toBeGreaterThan(
      baseStats.weapons[0].estimatedDps * 4
    );
    // Point Strike at Rank 5 + Overclock pushes crit chance well past 100% (Orange/Red Crit tier!)
    expect(boostedStats.weapons[0].critChance).toBeGreaterThan(1.5);
  });

  it('supports Warframe-style Tier 2 Orange Crits (>100%) and Tier 3 Red Crits (>200%)', () => {
    const orange = rollCritTier(1.5, 2.5, () => 0.1);
    expect(orange.tier).toBe(2);
    expect(orange.mult).toBeCloseTo(1 + 2 * 1.5);

    const red = rollCritTier(2.4, 3.0, () => 0.1);
    expect(red.tier).toBe(3);
    expect(red.mult).toBeCloseTo(1 + 3 * 2.0);
  });
});
