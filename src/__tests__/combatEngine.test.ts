import { describe, expect, it } from 'vitest';
import { CombatEngine } from '../engine/combatEngine';
import { createStarterSave } from '../services/saveService';

describe('CombatEngine — Elemental Reactions & Intentional Upgrades', () => {
  it('triggers Solar Ignition when Scorch reaches 100 stacks', () => {
    const save = createStarterSave();
    const engine = new CombatEngine(save.loadout, save.modStash);
    engine.enemies = [];

    const target = engine.spawnEnemy('shielded_elite', 1, 500, 500);
    const neighbor = engine.spawnEnemy('shielded_elite', 1, 540, 500);
    const initialNeighborShield = neighbor.shield;

    engine.applyScorch(target, 60);
    expect(engine.detonations).toBe(0);

    engine.applyScorch(target, 50); // Hits 110 -> IGNITE!
    expect(engine.detonations).toBeGreaterThanOrEqual(1);
    expect(target.scorchStacks).toBe(0);
    expect(neighbor.shield).toBeLessThan(initialNeighborShield);
  });

  it('chains Volatile explosions to nearby enemies on death', () => {
    const save = createStarterSave();
    const engine = new CombatEngine(save.loadout, save.modStash);
    engine.enemies = [];

    const first = engine.spawnEnemy('swarmer', 1, 600, 600);
    const second = engine.spawnEnemy('shielded_elite', 1, 645, 600);
    engine.applyVolatile(first);

    // Kill first enemy -> should detonate and spread Volatile to second
    engine.applyDamageToEnemy(first, 9999, 'void', 0, 1, false);
    expect(engine.detonations).toBeGreaterThanOrEqual(1);
    expect(second.volatileTimer).toBeGreaterThan(0);
  });

  it('applies intentional between-wave Mod, Weapon, and Armor upgrades using Flux', () => {
    const save = createStarterSave();
    const engine = new CombatEngine(save.loadout, save.modStash);
    const initialDps = engine.stats.totalEstimatedDps;
    const initialMaxHp = engine.stats.maxHp;

    engine.flux = 500;
    const modUid = save.loadout.weapons[0].modUids[0]!;
    const weaponUid = save.loadout.weapons[0].uid;

    expect(engine.upgradeMod(modUid)).toBe(true);
    expect(engine.upgrades.modRanks[modUid]).toBe(2);

    expect(engine.ascendWeapon(weaponUid)).toBe(true);
    expect(engine.upgrades.weaponTiers[weaponUid]).toBe(2);

    expect(engine.masterworkArmor('chassis')).toBe(true);
    expect(engine.upgrades.armorMasterwork.chassis).toBe(1);

    expect(engine.stats.totalEstimatedDps).toBeGreaterThan(initialDps);
    expect(engine.stats.maxHp).toBeGreaterThan(initialMaxHp);
  });
});
