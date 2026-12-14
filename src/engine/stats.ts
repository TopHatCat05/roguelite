import { ARMOR, FRAMES, MODS, WEAPONS } from '../data';
import type {
  ArmorSlot,
  ElementType,
  ExoticPerkId,
  Loadout,
  ModEffectKey,
  ModInstance,
} from '../types/items';
import type {
  ComputedBuildStats,
  ComputedWeaponStats,
  MatchUpgradeState,
  SynergyTag,
} from '../types/combat';

export function createDefaultMatchUpgrades(loadout: Loadout): MatchUpgradeState {
  const modRanks: Record<string, number> = {};
  const weaponTiers: Record<string, number> = {};

  for (const w of loadout.weapons) {
    weaponTiers[w.uid] = 1;
    for (const mUid of w.modUids) {
      if (mUid) modRanks[mUid] = 1;
    }
  }
  const slots: ArmorSlot[] = ['helmet', 'chassis', 'thrusters'];
  for (const slot of slots) {
    const a = loadout.armor[slot];
    if (!a) continue;
    for (const mUid of a.modUids) {
      if (mUid) modRanks[mUid] = 1;
    }
  }

  return {
    modRanks,
    weaponTiers,
    armorMasterwork: { helmet: 0, chassis: 0, thrusters: 0 },
  };
}

function accumulateModEffects(
  mod: ModInstance,
  rank: number,
  bag: Partial<Record<ModEffectKey, number>>
) {
  const def = MODS[mod.defId];
  if (!def) return;
  const clampedRank = Math.max(1, Math.min(5, rank));
  const q = mod.quality;

  for (const [k, v] of Object.entries(def.perRank) as [ModEffectKey, number][]) {
    const isFlag =
      k === 'volatileRounds' ||
      k === 'voltshotJolt' ||
      k === 'incandescentScorch' ||
      k === 'headstoneShatter' ||
      k === 'novaEveryFourth' ||
      k === 'siphonOrbs' ||
      k === 'killClipCascade';
    if (isFlag) {
      bag[k] = (bag[k] ?? 0) + 1;
    } else {
      // Negative corrupted stats don't get worse with higher quality!
      const scaled = v < 0 ? v * clampedRank : v * clampedRank * q;
      bag[k] = (bag[k] ?? 0) + scaled;
    }
  }

  if (clampedRank >= 5 && def.rank5Bonus) {
    for (const [k, v] of Object.entries(def.rank5Bonus) as [ModEffectKey, number][]) {
      bag[k] = (bag[k] ?? 0) + v * q;
    }
  }
}

export function getCritTierMultipliers(critChance: number, critMultiplier: number): number {
  // Warframe-style tiered crit average multiplier:
  // 0..1: tier 0->1, 1..2: tier 1->2 (Orange), 2+: tier 2->3 (Red)
  const guaranteedTier = Math.floor(critChance);
  const remainder = critChance - guaranteedTier;
  const multForTier = (tier: number) => (tier <= 0 ? 1 : 1 + tier * (critMultiplier - 1));
  return multForTier(guaranteedTier) * (1 - remainder) + multForTier(guaranteedTier + 1) * remainder;
}

export function rollCritTier(
  critChance: number,
  critMultiplier: number,
  rng: () => number = Math.random
): { tier: 0 | 1 | 2 | 3; mult: number } {
  const guaranteed = Math.floor(critChance);
  const frac = critChance - guaranteed;
  const rawTier = guaranteed + (rng() < frac ? 1 : 0);
  const tier = Math.min(3, Math.max(0, rawTier)) as 0 | 1 | 2 | 3;
  const mult = tier === 0 ? 1 : 1 + tier * (critMultiplier - 1);
  return { tier, mult };
}

export function computeBuildStats(
  loadout: Loadout,
  modStash: ModInstance[],
  upgrades?: MatchUpgradeState
): ComputedBuildStats {
  const frame = FRAMES[loadout.frameId];
  const modMap = new Map<string, ModInstance>(modStash.map((m) => [m.uid, m]));
  const effUpgrades = upgrades ?? createDefaultMatchUpgrades(loadout);

  const globalBag: Partial<Record<ModEffectKey, number>> = {};
  const activeExotics: ExoticPerkId[] = [];
  const presentElements = new Set<ElementType>([frame.element]);

  let armorHp = 0;
  let armorShield = 0;
  let armorFlat = frame.baseArmor;
  let armorCrit = 0;
  let armorHaste = frame.id === 'voidweaver' ? 0.3 : 0;
  let armorMastery = 0;
  let armorMove = 0;

  const slots: ArmorSlot[] = ['helmet', 'chassis', 'thrusters'];
  for (const slot of slots) {
    const inst = loadout.armor[slot];
    if (!inst) continue;
    const def = ARMOR[inst.defId];
    if (!def) continue;

    const mwLevel = effUpgrades.armorMasterwork[slot] ?? 0;
    const mult = inst.quality * (1 + mwLevel * 0.14);

    armorHp += (def.baseStats.maxHp ?? 0) * mult;
    armorShield += (def.baseStats.maxShield ?? 0) * mult;
    armorFlat += (def.baseStats.armor ?? 0) * mult;
    armorCrit += (def.baseStats.critChance ?? 0) * mult;
    armorHaste += (def.baseStats.abilityHaste ?? 0) * mult;
    armorMastery += (def.baseStats.elementalMastery ?? 0) * mult;
    armorMove += (def.baseStats.moveSpeed ?? 0) * mult;

    if (def.exoticPerkId && !activeExotics.includes(def.exoticPerkId)) {
      activeExotics.push(def.exoticPerkId);
    }

    for (const mUid of inst.modUids) {
      if (!mUid) continue;
      const mod = modMap.get(mUid);
      if (!mod) continue;
      const rank = effUpgrades.modRanks[mUid] ?? 1;
      accumulateModEffects(mod, rank, globalBag);
    }
  }

  // Also check if any weapon has a corrupted/universal mod that affects global stats (e.g. Glass Cannon -HP or Kill-Clip)
  let weaponGlobalHpPenalty = 0;
  let hasKillClipCascade = (globalBag.killClipCascade ?? 0) > 0;
  let hasSiphonOrbs = (globalBag.siphonOrbs ?? 0) > 0;

  for (const w of loadout.weapons) {
    for (const mUid of w.modUids) {
      if (!mUid) continue;
      const mod = modMap.get(mUid);
      if (!mod) continue;
      const def = MODS[mod.defId];
      if (!def) continue;
      const rank = effUpgrades.modRanks[mUid] ?? 1;
      if (def.perRank.maxHpPct && def.perRank.maxHpPct < 0) {
        weaponGlobalHpPenalty += def.perRank.maxHpPct * rank;
      }
      if (def.perRank.killClipCascade) hasKillClipCascade = true;
      if (def.perRank.siphonOrbs) hasSiphonOrbs = true;
    }
  }

  const maxHp = Math.max(
    45,
    Math.round((frame.baseHp + armorHp) * Math.max(0.35, 1 + (globalBag.maxHpPct ?? 0) + weaponGlobalHpPenalty))
  );
  const maxShield = Math.round((frame.baseShield + armorShield) * (1 + (globalBag.maxShieldPct ?? 0)));
  const totalArmor = Math.round(armorFlat + (globalBag.armorFlat ?? 0));
  const damageReduction = Math.min(0.75, totalArmor / (totalArmor + 120));

  const frameSpeedMult = frame.id === 'voltstrider' ? 1.2 : 1.0;
  const moveSpeed = Math.round((frame.baseMoveSpeed + armorMove) * frameSpeedMult * (1 + (globalBag.moveSpeedPct ?? 0)));
  const pickupRadius = Math.round(frame.basePickupRadius * (1 + (globalBag.pickupRadiusPct ?? 0)));
  const abilityHaste = armorHaste + (globalBag.abilityHastePct ?? 0);
  const abilityPower = 1 + (globalBag.abilityPowerPct ?? 0);
  const elementalMastery = 1 + armorMastery + (globalBag.elementalDamagePct ?? 0);

  const globalDamageMult = 1 + (globalBag.damagePct ?? 0);
  const globalFireRateMult = 1 + (globalBag.fireRatePct ?? 0);
  const globalCritChanceBonus = armorCrit + (globalBag.critChance ?? 0);
  const globalCritMultBonus = globalBag.critMultiplier ?? 0;
  const globalAoeMult = (frame.id === 'pyroclast' ? 1.25 : 1.0) * (1 + (globalBag.aoeRadiusPct ?? 0));

  const computedWeapons: ComputedWeaponStats[] = [];

  for (const wInst of loadout.weapons) {
    const def = WEAPONS[wInst.defId];
    if (!def) continue;

    const wBag: Partial<Record<ModEffectKey, number>> = {};
    const secondaryElements: ElementType[] = [];
    presentElements.add(def.element);

    for (const mUid of wInst.modUids) {
      if (!mUid) continue;
      const mod = modMap.get(mUid);
      if (!mod) continue;
      const mDef = MODS[mod.defId];
      if (!mDef) continue;
      const rank = effUpgrades.modRanks[mUid] ?? 1;
      accumulateModEffects(mod, rank, wBag);
      if (mDef.grantsElement && mDef.grantsElement !== def.element && !secondaryElements.includes(mDef.grantsElement)) {
        secondaryElements.push(mDef.grantsElement);
        presentElements.add(mDef.grantsElement);
      } else if (mDef.grantsElement) {
        presentElements.add(mDef.grantsElement);
      }
    }

    const tier = Math.max(1, Math.min(5, effUpgrades.weaponTiers[wInst.uid] ?? 1));
    const tierDamageMult = 1 + (tier - 1) * 0.35;
    const tierFireRateMult = 1 + (tier - 1) * 0.1;
    const tierBonusProj = tier >= 4 ? 1 : 0;

    const elemBonus = 1 + (wBag.elementalDamagePct ?? 0);
    const damage = def.baseDamage * tierDamageMult * (1 + (wBag.damagePct ?? 0)) * globalDamageMult * elemBonus;
    const fireRate = def.fireRate * tierFireRateMult * (1 + (wBag.fireRatePct ?? 0)) * globalFireRateMult;
    const projectilesPerShot = Math.max(1, Math.round(def.projectilesPerShot + (wBag.multishot ?? 0) + tierBonusProj));
    const critChance = Math.max(0, def.critChance + (wBag.critChance ?? 0) + globalCritChanceBonus);
    const critMultiplier = Math.max(1.2, def.critMultiplier + (wBag.critMultiplier ?? 0) + globalCritMultBonus);
    const aoeRadius = Math.round(def.aoeRadius * (1 + (wBag.aoeRadiusPct ?? 0)) * globalAoeMult);
    const punchThrough = Math.round(def.punchThrough + (wBag.punchThrough ?? 0));

    const avgCrit = getCritTierMultipliers(critChance, critMultiplier);
    const estimatedDps = Math.round(damage * projectilesPerShot * fireRate * avgCrit);

    computedWeapons.push({
      uid: wInst.uid,
      defId: def.id,
      name: def.name,
      element: def.element,
      secondaryElements,
      fireMode: def.fireMode,
      tier,
      damage,
      fireRate,
      projectilesPerShot,
      spreadAngle: def.spreadAngle,
      projectileSpeed: def.projectileSpeed,
      range: def.range,
      critChance,
      critMultiplier,
      aoeRadius,
      punchThrough,
      color: def.color,
      estimatedDps,
      triggers: {
        volatileRounds: (wBag.volatileRounds ?? 0) > 0,
        voltshotJolt: (wBag.voltshotJolt ?? 0) > 0,
        incandescentScorch: (wBag.incandescentScorch ?? 0) > 0,
        headstoneShatter: (wBag.headstoneShatter ?? 0) > 0,
        novaEveryFourth: (wBag.novaEveryFourth ?? 0) > 0,
      },
    });
  }

  // Detect Cross-Elemental Reactions & Power Synergies
  const activeSynergies: SynergyTag[] = [];
  if (presentElements.has('solar') && presentElements.has('cryo')) {
    activeSynergies.push({
      id: 'thermal_shock',
      name: 'Thermal Shock',
      elements: ['solar', 'cryo'],
      description: 'Solar + Cryo: Hitting Chilled/Frozen foes with Solar deals +300% burst shockwave damage.',
      color: '#fb923c',
    });
  }
  if (presentElements.has('arc') && presentElements.has('cryo')) {
    activeSynergies.push({
      id: 'superconduct',
      name: 'Superconduct',
      elements: ['arc', 'cryo'],
      description: 'Arc + Cryo: Arc hits on Chilled targets shred Armor (-50%) and chain lightning to all chilled foes.',
      color: '#38bdf8',
    });
  }
  if (presentElements.has('void') && presentElements.has('solar')) {
    activeSynergies.push({
      id: 'plasma_collapse',
      name: 'Plasma Collapse',
      elements: ['void', 'solar'],
      description: 'Void + Solar: Volatile targets hit by Solar implode inward, pulling enemies into an Ignition.',
      color: '#e879f9',
    });
  }
  if (presentElements.has('arc') && presentElements.has('void')) {
    activeSynergies.push({
      id: 'overload',
      name: 'Overload Surge',
      elements: ['arc', 'void'],
      description: 'Arc + Void: Detonating Volatile with Arc triggers rapid micro-blasts and spawns an Orb of Power.',
      color: '#818cf8',
    });
  }

  const maxWeaponCrit = computedWeapons.reduce((m, w) => Math.max(m, w.critChance), 0);
  if (maxWeaponCrit >= 2.0) {
    activeSynergies.push({
      id: 'red_crit_tier',
      name: 'Tier 3 RED CRITS',
      elements: ['kinetic'],
      description: 'Over 200% Crit Chance reached! Shots land devastating 3x-scaled Red Mega-Crits.',
      color: '#ef4444',
    });
  } else if (maxWeaponCrit >= 1.0) {
    activeSynergies.push({
      id: 'orange_crit_tier',
      name: 'Tier 2 ORANGE CRITS',
      elements: ['kinetic'],
      description: 'Over 100% Crit Chance reached! Guaranteed Crits with chance for 2x-scaled Orange Super-Crits.',
      color: '#f97316',
    });
  }

  const totalEstimatedDps = computedWeapons.reduce((sum, w) => sum + w.estimatedDps, 0);
  const powerScore = Math.round(
    totalEstimatedDps * 0.45 +
      (maxHp + maxShield) * 0.9 +
      activeSynergies.length * 85 +
      activeExotics.length * 140
  );

  return {
    maxHp,
    maxShield,
    armor: totalArmor,
    damageReduction,
    moveSpeed,
    pickupRadius,
    abilityHaste,
    abilityPower,
    elementalMastery,
    globalDamageMult,
    globalFireRateMult,
    globalCritChanceBonus,
    globalCritMultBonus,
    globalAoeMult,
    weapons: computedWeapons,
    activeExotics,
    activeSynergies,
    hasSiphonOrbs,
    hasKillClipCascade,
    totalEstimatedDps,
    powerScore,
  };
}
