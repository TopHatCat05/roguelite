import { ARMOR_LIST, ENEMY_ARCHETYPES, FRAMES, getWaveConfig, MOD_LIST, RARITY_COLORS } from '../data';
import { arcadeAudio } from './audio';
import { computeBuildStats, createDefaultMatchUpgrades, rollCritTier } from './stats';
import type {
  ArmorInstance,
  ArmorSlot,
  ElementType,
  Loadout,
  ModInstance,
  Rarity,
} from '../types/items';
import type {
  ComputedBuildStats,
  ComputedWeaponStats,
  EnemyEntity,
  EnemyKind,
  ExtractedLoot,
  FloatingText,
  HazardEntity,
  HudSnapshot,
  LightningArc,
  MatchUpgradeState,
  Particle,
  PickupEntity,
  ProjectileEntity,
  ShockwaveRing,
} from '../types/combat';

export const WORLD_WIDTH = 1700;
export const WORLD_HEIGHT = 1150;
export const MAX_STANDARD_WAVES = 10;

export function getModUpgradeCost(currentRank: number): number {
  return [0, 35, 65, 110, 175][currentRank] ?? 999;
}

export function getWeaponAscendCost(currentTier: number): number {
  return [0, 55, 105, 170, 260][currentTier] ?? 999;
}

export function getArmorMasterworkCost(currentLevel: number): number {
  return [40, 75, 120, 175, 240][currentLevel] ?? 999;
}

function makeUid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function rollLootRarity(wave: number, isBoss: boolean): Rarity {
  const r = Math.random();
  const exoticChance = isBoss ? 0.34 : Math.min(0.18, 0.03 + wave * 0.014);
  const epicChance = isBoss ? 0.42 : Math.min(0.32, 0.12 + wave * 0.02);
  const rareChance = 0.35;
  if (r < exoticChance) return 'exotic';
  if (r < exoticChance + epicChance) return 'epic';
  if (r < exoticChance + epicChance + rareChance) return 'rare';
  return 'common';
}

export function generateLootItem(
  wave: number,
  isBoss = false
): { kind: 'mod'; item: ModInstance } | { kind: 'armor'; item: ArmorInstance } {
  const rarity = rollLootRarity(wave, isBoss);
  const quality = Number((0.8 + Math.random() * 0.42).toFixed(2)); // 0.80..1.22
  if (Math.random() < 0.62) {
    const pool = MOD_LIST.filter((m) => m.rarity === rarity);
    const chosen = (pool.length ? pool : MOD_LIST)[Math.floor(Math.random() * (pool.length || MOD_LIST.length))];
    return {
      kind: 'mod',
      item: { uid: makeUid('mod'), defId: chosen.id, quality },
    };
  } else {
    const pool = ARMOR_LIST.filter((a) => a.rarity === rarity);
    const chosen = (pool.length ? pool : ARMOR_LIST)[Math.floor(Math.random() * (pool.length || ARMOR_LIST.length))];
    return {
      kind: 'armor',
      item: {
        uid: makeUid('arm'),
        defId: chosen.id,
        quality,
        modUids: Array(chosen.modSlots).fill(null),
      },
    };
  }
}

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  mouseWorldX: number;
  mouseWorldY: number;
  mouseDown: boolean;
}

export class CombatEngine {
  public loadout: Loadout;
  public modStash: ModInstance[];
  public upgrades: MatchUpgradeState;
  public stats: ComputedBuildStats;

  // Player state
  public playerX = WORLD_WIDTH / 2;
  public playerY = WORLD_HEIGHT / 2;
  public playerVx = 0;
  public playerVy = 0;
  public playerRadius = 18;
  public hp: number;
  public shield: number;
  public shieldRegenDelay = 0;
  public invulnTimer = 0;
  public dashTimer = 0;
  public dashDirX = 1;
  public dashDirY = 0;
  public dashCharges = 1;
  public maxDashCharges = 1;
  public dashCooldownTimer = 0;
  public dashCooldownMax = 2.4;

  public tacticalCooldown = 0;
  public ultimateCharge = 35; // Start with partial charge for faster fun!
  public ultimateActiveTimer = 0;
  public arcSurgeTimer = 0;
  public arcSurgePulseTimer = 0;

  // Buff stacks (Exotics & Keystones)
  public killClipStacks = 0;
  public killClipTimer = 0;
  public crownTempestStacks = 0;
  public crownTempestTimer = 0;
  public starEaterStacks = 0;
  public gyrfalconTimer = 0;
  public heartEmpowerTimer = 0;
  public nezarecSpeedTimer = 0;
  public inSunspot = false;

  // Controls
  public manualAim = false;
  public input: InputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    mouseWorldX: WORLD_WIDTH / 2 + 120,
    mouseWorldY: WORLD_HEIGHT / 2,
    mouseDown: false,
  };

  // Weapon timers & shot counters
  public weaponTimers: Record<string, number> = {};
  public weaponShotCounts: Record<string, number> = {};
  public weaponAngles: Record<string, number> = {};
  public orbitAngle = 0;

  // Entities
  public enemies: EnemyEntity[] = [];
  public projectiles: ProjectileEntity[] = [];
  public hazards: HazardEntity[] = [];
  public lightningArcs: LightningArc[] = [];
  public shockwaves: ShockwaveRing[] = [];
  public particles: Particle[] = [];
  public floatingTexts: FloatingText[] = [];
  public pickups: PickupEntity[] = [];
  public afterimages: { x: number; y: number; color: string; life: number }[] = [];

  // Wave & Run state
  public wave = 1;
  public isEndless = false;
  public waveTimeLeft = 26;
  public spawnTimer = 0;
  public bossSpawnedThisWave = false;
  public phase: HudSnapshot['phase'] = 'playing';

  public flux = 0;
  public kills = 0;
  public detonations = 0;
  public peakCrit = 0;
  public extractedLoot: ExtractedLoot = { mods: [], armor: [], shards: 0 };

  // Camera & juice
  public shakeTime = 0;
  public shakeMagnitude = 0;
  public hitstopTimer = 0;
  public elapsedTime = 0;

  private nextId = 1;

  constructor(loadout: Loadout, modStash: ModInstance[]) {
    this.loadout = loadout;
    this.modStash = modStash;
    this.upgrades = createDefaultMatchUpgrades(loadout);
    this.stats = computeBuildStats(loadout, modStash, this.upgrades);
    this.hp = this.stats.maxHp;
    this.shield = this.stats.maxShield;
    this.syncExoticDerivedStats();
    this.startWave(1);
  }

  private syncExoticDerivedStats() {
    const hasStomp = this.stats.activeExotics.includes('stomp_ee5_thrusters');
    this.maxDashCharges = hasStomp ? 2 : 1;
    if (this.dashCharges > this.maxDashCharges) {
      this.dashCharges = this.maxDashCharges;
    }
  }

  public recalculateStats(healRatio = 0) {
    const prevMaxHp = this.stats.maxHp;
    const prevMaxShield = this.stats.maxShield;
    this.stats = computeBuildStats(this.loadout, this.modStash, this.upgrades);
    this.syncExoticDerivedStats();

    if (this.stats.maxHp > prevMaxHp) {
      this.hp += this.stats.maxHp - prevMaxHp;
    }
    if (this.stats.maxShield > prevMaxShield) {
      this.shield += this.stats.maxShield - prevMaxShield;
    }
    if (healRatio > 0) {
      this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.maxHp * healRatio);
      this.shield = Math.min(this.stats.maxShield, this.shield + this.stats.maxShield * healRatio);
    }
    this.hp = Math.min(this.hp, this.stats.maxHp);
    this.shield = Math.min(this.shield, this.stats.maxShield);
  }

  public upgradeMod(modUid: string): boolean {
    const current = this.upgrades.modRanks[modUid] ?? 1;
    if (current >= 5) return false;
    const cost = getModUpgradeCost(current);
    if (this.flux < cost) return false;
    this.flux -= cost;
    this.upgrades.modRanks[modUid] = current + 1;
    this.recalculateStats();
    arcadeAudio.playUpgrade();
    return true;
  }

  public ascendWeapon(weaponUid: string): boolean {
    const current = this.upgrades.weaponTiers[weaponUid] ?? 1;
    if (current >= 5) return false;
    const cost = getWeaponAscendCost(current);
    if (this.flux < cost) return false;
    this.flux -= cost;
    this.upgrades.weaponTiers[weaponUid] = current + 1;
    this.recalculateStats();
    arcadeAudio.playUpgrade();
    return true;
  }

  public masterworkArmor(slot: ArmorSlot): boolean {
    if (!this.loadout.armor[slot]) return false;
    const current = this.upgrades.armorMasterwork[slot] ?? 0;
    if (current >= 5) return false;
    const cost = getArmorMasterworkCost(current);
    if (this.flux < cost) return false;
    this.flux -= cost;
    this.upgrades.armorMasterwork[slot] = current + 1;
    this.recalculateStats();
    arcadeAudio.playUpgrade();
    return true;
  }

  public startWave(waveNum: number) {
    this.wave = waveNum;
    const cfg = getWaveConfig(waveNum);
    this.waveTimeLeft = cfg.durationSec;
    this.spawnTimer = 0.25;
    this.bossSpawnedThisWave = false;
    this.enemies = [];
    this.projectiles = [];
    this.hazards = [];
    this.pickups = [];
    this.phase = 'playing';

    // Between waves, top off shields and heal 25% HP
    this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.maxHp * 0.25);
    this.shield = this.stats.maxShield;
    this.dashCharges = this.maxDashCharges;
    this.playerX = WORLD_WIDTH / 2;
    this.playerY = WORLD_HEIGHT / 2;

    // Initial wave burst so action starts immediately
    for (let i = 0; i < Math.min(10, 4 + waveNum); i++) {
      this.spawnEnemyFromPool(cfg.pool, cfg.hpScale);
    }
  }

  public continueEndless() {
    this.isEndless = true;
    this.phase = 'wave_clear';
  }

  public finishRunAndExtract() {
    this.phase = 'game_over';
  }

  public toggleManualAim() {
    this.manualAim = !this.manualAim;
  }

  public triggerDash() {
    if (this.phase !== 'playing' || this.dashCharges <= 0 || this.dashTimer > 0) return;

    this.dashCharges -= 1;
    this.dashTimer = 0.19;
    this.invulnTimer = 0.3;

    let dx = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    let dy = (this.input.down ? 1 : 0) - (this.input.up ? 1 : 0);
    if (dx === 0 && dy === 0) {
      dx = this.input.mouseWorldX - this.playerX;
      dy = this.input.mouseWorldY - this.playerY;
    }
    const len = Math.hypot(dx, dy) || 1;
    this.dashDirX = dx / len;
    this.dashDirY = dy / len;

    arcadeAudio.playAbility(false);

    const frame = FRAMES[this.loadout.frameId];
    if (frame.id === 'voltstrider') {
      // Static Wake: leave Arc Trail hazard
      this.hazards.push({
        id: this.nextId++,
        kind: 'arc_trail',
        x: this.playerX,
        y: this.playerY,
        vx: 0,
        vy: 0,
        radius: 68 * this.stats.globalAoeMult,
        life: 3.5,
        maxLife: 3.5,
        tickTimer: 0,
        damage: 24 * this.stats.abilityPower,
        color: '#22d3ee',
      });
    }

    if (this.stats.activeExotics.includes('gyrfalcon_mantle')) {
      this.gyrfalconTimer = 4.5;
      this.spawnFloatingText(this.playerX, this.playerY - 28, 'VOLATILE ROUNDS!', '#c084fc', 1.15);
    }

    if (this.stats.activeExotics.includes('heart_inmost_light')) {
      this.heartEmpowerTimer = 6.0;
      this.tacticalCooldown = Math.max(0, this.tacticalCooldown * 0.7);
      this.spawnFloatingText(this.playerX, this.playerY - 42, 'EMPOWERED!', '#fbbf24', 1.1);
    }

    if (this.stats.activeExotics.includes('stomp_ee5_thrusters')) {
      // Fire 6 homing micro-missiles!
      const missileDamage = 32 * this.stats.abilityPower * this.stats.globalDamageMult;
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6;
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          x: this.playerX,
          y: this.playerY,
          vx: Math.cos(ang) * 420,
          vy: Math.sin(ang) * 420,
          radius: 6,
          damage: missileDamage,
          element: frame.element,
          secondaryElements: [],
          critChance: 0.25 + this.stats.globalCritChanceBonus,
          critMultiplier: 2.0 + this.stats.globalCritMultBonus,
          aoeRadius: 36 * this.stats.globalAoeMult,
          punchThrough: 0,
          hitEnemyIds: [],
          life: 1.6,
          maxLife: 1.6,
          color: '#fbbf24',
          homing: true,
        });
      }
    }
  }

  public triggerTactical() {
    if (this.phase !== 'playing' || this.tacticalCooldown > 0) return;

    const frame = FRAMES[this.loadout.frameId];
    const effHaste = this.getEffectiveAbilityHaste();
    this.tacticalCooldown = frame.tacticalCooldown / (1 + effHaste);

    const empowerMult = this.heartEmpowerTimer > 0 ? 1.75 : 1.0;
    this.heartEmpowerTimer = 0;
    const power = this.stats.abilityPower * empowerMult;

    arcadeAudio.playAbility(false);
    this.addShake(0.16, 7);

    if (frame.id === 'voltstrider') {
      this.arcSurgeTimer = 5.0;
      this.arcSurgePulseTimer = 0.05;
      this.spawnShockwave(this.playerX, this.playerY, 175 * this.stats.globalAoeMult, '#22d3ee');
      this.spawnFloatingText(this.playerX, this.playerY - 34, 'ARC SURGE!', '#22d3ee', 1.3);
    } else if (frame.id === 'pyroclast') {
      const radius = 190 * this.stats.globalAoeMult;
      this.spawnShockwave(this.playerX, this.playerY, radius, '#fb923c');
      this.spawnFloatingText(this.playerX, this.playerY - 34, 'SUNSPOT NOVA!', '#fb923c', 1.3);
      for (const e of this.enemies) {
        if (Math.hypot(e.x - this.playerX, e.y - this.playerY) <= radius + e.radius) {
          this.applyDamageToEnemy(e, 65 * power, 'solar', 0.25 + this.stats.globalCritChanceBonus, 2.0, false);
          this.applyScorch(e, 65);
        }
      }
      this.hazards.push({
        id: this.nextId++,
        kind: 'sunspot',
        x: this.playerX,
        y: this.playerY,
        vx: 0,
        vy: 0,
        radius: 115 * this.stats.globalAoeMult,
        life: 6.5,
        maxLife: 6.5,
        tickTimer: 0,
        damage: 28 * power,
        color: '#f97316',
      });
    } else if (frame.id === 'voidweaver') {
      const target = this.findNearestEnemy(this.playerX, this.playerY, 520);
      const tx = target ? target.x : this.input.mouseWorldX;
      const ty = target ? target.y : this.input.mouseWorldY;
      this.spawnFloatingText(tx, ty - 28, 'SINGULARITY!', '#c084fc', 1.3);
      this.hazards.push({
        id: this.nextId++,
        kind: 'singularity',
        x: tx,
        y: ty,
        vx: 0,
        vy: 0,
        radius: 175 * this.stats.globalAoeMult,
        life: 4.5,
        maxLife: 4.5,
        tickTimer: 0,
        damage: 34 * power,
        color: '#a855f7',
      });
    }
  }

  public triggerUltimate() {
    if (this.phase !== 'playing' || this.ultimateCharge < 100) return;

    this.ultimateCharge = 0;
    const frame = FRAMES[this.loadout.frameId];
    const starEaterMult = 1 + this.starEaterStacks * 0.3;
    this.starEaterStacks = 0;
    const empowerMult = this.heartEmpowerTimer > 0 ? 1.75 : 1.0;
    this.heartEmpowerTimer = 0;
    const ultPower = this.stats.abilityPower * starEaterMult * empowerMult;

    arcadeAudio.playAbility(true);
    this.addShake(0.35, 14);
    this.hitstopTimer = 0.04;

    if (frame.id === 'voltstrider') {
      this.ultimateActiveTimer = 6.0;
      this.spawnShockwave(this.playerX, this.playerY, 260, '#22d3ee');
      this.spawnFloatingText(this.playerX, this.playerY - 42, 'TEMPEST OVERDRIVE!', '#38bdf8', 1.55);
      // Immediate lightning strike wave
      for (const e of this.enemies.slice(0, 8)) {
        this.callOrbitalLightning(e, 140 * ultPower);
      }
    } else if (frame.id === 'pyroclast') {
      this.spawnShockwave(this.playerX, this.playerY, 440, '#facc15');
      this.spawnFloatingText(this.playerX, this.playerY - 42, 'SUPERNOVA CORE!', '#fb923c', 1.6);
      const snapshot = [...this.enemies];
      for (const e of snapshot) {
        if (e.hp <= 0) continue;
        const bonus = (1 + e.scorchStacks / 40) * 185 * ultPower;
        this.applyDamageToEnemy(e, bonus, 'solar', 0.45 + this.stats.globalCritChanceBonus, 2.4, true);
        if (e.scorchStacks > 0) {
          this.triggerSolarIgnition(e, ultPower);
        } else {
          this.applyScorch(e, 85);
        }
      }
    } else if (frame.id === 'voidweaver') {
      this.spawnFloatingText(this.playerX, this.playerY - 42, 'ABYSSAL COLLAPSE!', '#d946ef', 1.6);
      const target = this.findNearestEnemy(this.playerX, this.playerY, 600);
      const dx = (target ? target.x : this.input.mouseWorldX) - this.playerX;
      const dy = (target ? target.y : this.input.mouseWorldY) - this.playerY;
      const len = Math.hypot(dx, dy) || 1;
      this.hazards.push({
        id: this.nextId++,
        kind: 'black_hole',
        x: this.playerX + (dx / len) * 60,
        y: this.playerY + (dy / len) * 60,
        vx: (dx / len) * 125,
        vy: (dy / len) * 125,
        radius: 230 * this.stats.globalAoeMult,
        life: 6.5,
        maxLife: 6.5,
        tickTimer: 0,
        damage: 95 * ultPower,
        color: '#c084fc',
      });
    }
  }

  private getEffectiveAbilityHaste(): number {
    return this.stats.abilityHaste + this.crownTempestStacks * 0.1;
  }

  private getEffectiveFireRateMult(): number {
    return (
      1 +
      (this.arcSurgeTimer > 0 ? 0.65 : 0) +
      this.killClipStacks * 0.06 +
      this.crownTempestStacks * 0.1
    );
  }

  private getEffectiveDamageMult(): number {
    return 1 + this.killClipStacks * 0.06 + (this.inSunspot ? 0.45 : 0);
  }

  public step(rawDt: number) {
    const dt = Math.min(0.05, Math.max(0, rawDt));
    if (this.phase !== 'playing') return;

    this.elapsedTime += dt;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    this.updateTimersAndBuffs(dt);
    this.updatePlayerMovement(dt);
    this.updateWaveSpawner(dt);
    this.updateWeapons(dt);
    this.updateHazards(dt);
    this.updateProjectiles(dt);
    this.updateEnemies(dt);
    this.updatePickups(dt);
    this.updateVfx(dt);
  }

  private updateTimersAndBuffs(dt: number) {
    const haste = this.getEffectiveAbilityHaste();

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.tacticalCooldown > 0) this.tacticalCooldown = Math.max(0, this.tacticalCooldown - dt);
    if (this.ultimateActiveTimer > 0) this.ultimateActiveTimer = Math.max(0, this.ultimateActiveTimer - dt);
    if (this.gyrfalconTimer > 0) this.gyrfalconTimer = Math.max(0, this.gyrfalconTimer - dt);
    if (this.heartEmpowerTimer > 0) this.heartEmpowerTimer = Math.max(0, this.heartEmpowerTimer - dt);
    if (this.nezarecSpeedTimer > 0) this.nezarecSpeedTimer = Math.max(0, this.nezarecSpeedTimer - dt);

    if (this.killClipTimer > 0) {
      this.killClipTimer -= dt;
      if (this.killClipTimer <= 0) this.killClipStacks = 0;
    }
    if (this.crownTempestTimer > 0) {
      this.crownTempestTimer -= dt;
      if (this.crownTempestTimer <= 0) this.crownTempestStacks = 0;
    }

    // Dash recharge
    if (this.dashCharges < this.maxDashCharges) {
      this.dashCooldownTimer += dt * (1 + haste * 0.5);
      if (this.dashCooldownTimer >= this.dashCooldownMax) {
        this.dashCooldownTimer = 0;
        this.dashCharges += 1;
      }
    }

    // Shield passive regen after 3.5s out of combat
    if (this.shieldRegenDelay > 0) {
      this.shieldRegenDelay -= dt;
    } else if (this.shield < this.stats.maxShield) {
      this.shield = Math.min(this.stats.maxShield, this.shield + this.stats.maxShield * 0.22 * dt);
    }

    // Passive slight ult trickle
    this.ultimateCharge = Math.min(100, this.ultimateCharge + 1.4 * dt);

    // Arc Surge pulse
    if (this.arcSurgeTimer > 0) {
      this.arcSurgeTimer -= dt;
      this.arcSurgePulseTimer -= dt;
      if (this.arcSurgePulseTimer <= 0) {
        this.arcSurgePulseTimer = 0.55;
        const target = this.findNearestEnemy(this.playerX, this.playerY, 260 * this.stats.globalAoeMult);
        if (target) {
          this.triggerJoltChain(target, 42 * this.stats.abilityPower, 4, true);
        }
      }
    }
  }

  private updatePlayerMovement(dt: number) {
    const speedMult = this.nezarecSpeedTimer > 0 ? 1.15 : 1.0;

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      const dashSpeed = this.stats.moveSpeed * 3.1;
      this.playerVx = this.dashDirX * dashSpeed;
      this.playerVy = this.dashDirY * dashSpeed;
      this.afterimages.push({
        x: this.playerX,
        y: this.playerY,
        color: FRAMES[this.loadout.frameId].color,
        life: 0.22,
      });
    } else {
      let mx = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
      let my = (this.input.down ? 1 : 0) - (this.input.up ? 1 : 0);
      const len = Math.hypot(mx, my);
      if (len > 0) {
        mx /= len;
        my /= len;
      }
      this.playerVx = mx * this.stats.moveSpeed * speedMult;
      this.playerVy = my * this.stats.moveSpeed * speedMult;
    }

    this.playerX = Math.max(40, Math.min(WORLD_WIDTH - 40, this.playerX + this.playerVx * dt));
    this.playerY = Math.max(40, Math.min(WORLD_HEIGHT - 40, this.playerY + this.playerVy * dt));
    this.orbitAngle += dt * 1.9;
  }

  private updateWaveSpawner(dt: number) {
    const cfg = getWaveConfig(this.wave);

    if (cfg.boss && !this.bossSpawnedThisWave && this.waveTimeLeft < cfg.durationSec - 2) {
      this.bossSpawnedThisWave = true;
      this.spawnEnemy(cfg.boss, cfg.hpScale);
      this.spawnFloatingText(this.playerX, this.playerY - 70, `WARNING: ${ENEMY_ARCHETYPES[cfg.boss].name}`, '#f43f5e', 1.6);
      this.addShake(0.3, 10);
    }

    if (this.waveTimeLeft > 0) {
      this.waveTimeLeft = Math.max(0, this.waveTimeLeft - dt);
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.enemies.length < cfg.maxActive) {
        this.spawnTimer = cfg.spawnInterval;
        const count = this.wave >= 6 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          this.spawnEnemyFromPool(cfg.pool, cfg.hpScale);
        }
      }
    } else {
      // Wait for boss to die if boss wave; otherwise wave ends immediately when timer hits 0!
      const bossAlive = this.enemies.some((e) => e.isBoss);
      if (!bossAlive) {
        this.completeWave();
      }
    }
  }

  private completeWave() {
    // Sweep up remaining pickups automatically
    for (const p of this.pickups) {
      this.collectPickup(p);
    }
    this.pickups = [];

    // Award wave clear Shards + guaranteed Loot Cache every 2 waves or boss wave
    const waveShards = 18 + this.wave * 7;
    this.extractedLoot.shards += waveShards;
    this.flux += 25 + this.wave * 10;

    if (this.wave % 2 === 0 || this.wave === 5 || this.wave === 10) {
      const loot = generateLootItem(this.wave, this.wave === 5 || this.wave === 10);
      if (loot.kind === 'mod') this.extractedLoot.mods.push(loot.item);
      else this.extractedLoot.armor.push(loot.item);
    }

    arcadeAudio.playUpgrade();

    if (!this.isEndless && this.wave >= MAX_STANDARD_WAVES) {
      this.phase = 'victory_choice';
    } else {
      this.phase = 'wave_clear';
    }
  }

  private spawnEnemyFromPool(pool: EnemyKind[], hpScale: number) {
    const kind = pool[Math.floor(Math.random() * pool.length)];
    this.spawnEnemy(kind, hpScale);
  }

  public spawnEnemy(kind: EnemyKind, hpScale = 1, x?: number, y?: number): EnemyEntity {
    const arch = ENEMY_ARCHETYPES[kind];
    let sx = x;
    let sy = y;
    if (sx === undefined || sy === undefined) {
      // Spawn at a ring around the player inside arena bounds
      const angle = Math.random() * Math.PI * 2;
      const dist = 420 + Math.random() * 260;
      sx = Math.max(40, Math.min(WORLD_WIDTH - 40, this.playerX + Math.cos(angle) * dist));
      sy = Math.max(40, Math.min(WORLD_HEIGHT - 40, this.playerY + Math.sin(angle) * dist));
    }

    const entity: EnemyEntity = {
      id: this.nextId++,
      kind,
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      radius: arch.radius,
      hp: Math.round(arch.baseHp * hpScale),
      maxHp: Math.round(arch.baseHp * hpScale),
      shield: Math.round(arch.baseShield * hpScale),
      maxShield: Math.round(arch.baseShield * hpScale),
      speed: arch.speed,
      damage: Math.round(arch.damage * (1 + (this.wave - 1) * 0.08)),
      color: arch.color,
      outlineColor: arch.outlineColor,
      isElite: arch.isElite,
      isBoss: arch.isBoss,
      hitFlash: 0,
      attackTimer: 1.5 + Math.random() * 1.2,
      scorchStacks: 0,
      volatileTimer: 0,
      volatileHits: 0,
      chillStacks: 0,
      frozenTimer: 0,
      joltTimer: 0,
      armorShredTimer: 0,
      burnTickTimer: 0,
    };

    this.enemies.push(entity);
    return entity;
  }

  private updateWeapons(dt: number) {
    const fireRateMult = this.getEffectiveFireRateMult();
    const dmgMult = this.getEffectiveDamageMult();
    const wCount = this.stats.weapons.length;

    this.stats.weapons.forEach((weapon, idx) => {
      const mountAngle = this.orbitAngle + (Math.PI * 2 * idx) / Math.max(1, wCount);
      const wx = this.playerX + Math.cos(mountAngle) * 34;
      const wy = this.playerY + Math.sin(mountAngle) * 34;

      let targetAngle = mountAngle;
      let shouldFire = false;

      if (this.manualAim) {
        targetAngle = Math.atan2(this.input.mouseWorldY - wy, this.input.mouseWorldX - wx);
        shouldFire = this.input.mouseDown || this.enemies.length > 0;
      } else {
        const nearest = this.findNearestEnemy(wx, wy, weapon.range + 90);
        if (nearest) {
          targetAngle = Math.atan2(nearest.y - wy, nearest.x - wx);
          shouldFire = true;
        }
      }

      this.weaponAngles[weapon.uid] = targetAngle;

      const prevTimer = this.weaponTimers[weapon.uid] ?? 0;
      const nextTimer = prevTimer - dt;
      if (shouldFire && nextTimer <= 0) {
        const interval = 1 / Math.max(0.2, weapon.fireRate * fireRateMult);
        this.weaponTimers[weapon.uid] = interval;
        this.fireWeapon(weapon, wx, wy, targetAngle, dmgMult);
      } else {
        this.weaponTimers[weapon.uid] = Math.max(0, nextTimer);
      }
    });
  }

  private fireWeapon(
    weapon: ComputedWeaponStats,
    wx: number,
    wy: number,
    aimAngle: number,
    dmgMult: number
  ) {
    const shotCount = (this.weaponShotCounts[weapon.uid] ?? 0) + 1;
    this.weaponShotCounts[weapon.uid] = shotCount;

    const isNovaShot = weapon.triggers.novaEveryFourth && shotCount % 4 === 0;
    const count = isNovaShot ? Math.max(12, weapon.projectilesPerShot * 4) : weapon.projectilesPerShot;
    const critBonus = this.gyrfalconTimer > 0 ? 0.3 : 0;

    const triggers = {
      ...weapon.triggers,
      volatileRounds: weapon.triggers.volatileRounds || this.gyrfalconTimer > 0,
    };

    for (let i = 0; i < count; i++) {
      let angle = aimAngle;
      if (isNovaShot) {
        angle = (Math.PI * 2 * i) / count;
      } else if (count > 1) {
        const spread = Math.max(0.14, weapon.spreadAngle);
        const frac = i / (count - 1) - 0.5;
        angle += frac * spread + (Math.random() - 0.5) * 0.04;
      } else {
        angle += (Math.random() - 0.5) * weapon.spreadAngle;
      }

      const speed = weapon.projectileSpeed;
      const life = weapon.range / speed;

      this.projectiles.push({
        id: this.nextId++,
        fromPlayer: true,
        x: wx,
        y: wy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: weapon.fireMode === 'sawblade' ? 11 : weapon.fireMode === 'mortar' ? 9 : 5.5,
        damage: weapon.damage * dmgMult,
        element: weapon.element,
        secondaryElements: weapon.secondaryElements,
        critChance: weapon.critChance + critBonus,
        critMultiplier: weapon.critMultiplier,
        aoeRadius: weapon.aoeRadius,
        punchThrough: weapon.punchThrough,
        hitEnemyIds: [],
        life,
        maxLife: life,
        color: weapon.color,
        isSawblade: weapon.fireMode === 'sawblade',
        isMortar: weapon.fireMode === 'mortar',
        triggers,
      });
    }

    arcadeAudio.playShoot(weapon.element);
  }

  private updateHazards(dt: number) {
    this.inSunspot = false;
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt;
      if (h.life <= 0) {
        this.hazards.splice(i, 1);
        continue;
      }

      h.x = Math.max(60, Math.min(WORLD_WIDTH - 60, h.x + h.vx * dt));
      h.y = Math.max(60, Math.min(WORLD_HEIGHT - 60, h.y + h.vy * dt));

      if (h.kind === 'sunspot') {
        if (Math.hypot(this.playerX - h.x, this.playerY - h.y) <= h.radius + this.playerRadius) {
          this.inSunspot = true;
        }
      }

      // Gravity pull for singularities & black holes
      if (h.kind === 'singularity' || h.kind === 'black_hole') {
        const pullStrength = h.kind === 'black_hole' ? 320 : 210;
        for (const e of this.enemies) {
          const dx = h.x - e.x;
          const dy = h.y - e.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 8 && dist < h.radius * 1.4) {
            const factor = e.isBoss ? 0.25 : 1.0;
            e.x += (dx / dist) * pullStrength * factor * dt;
            e.y += (dy / dist) * pullStrength * factor * dt;
          }
        }
      }

      h.tickTimer -= dt;
      if (h.tickTimer <= 0) {
        h.tickTimer = 0.42;
        for (const e of [...this.enemies]) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - h.x, e.y - h.y) <= h.radius + e.radius) {
            if (h.kind === 'sunspot') {
              this.applyDamageToEnemy(e, h.damage, 'solar', 0.15, 1.8, false);
              this.applyScorch(e, 24);
            } else if (h.kind === 'arc_trail') {
              this.applyDamageToEnemy(e, h.damage, 'arc', 0.2, 2.0, false);
              e.joltTimer = 2.0;
            } else {
              this.applyDamageToEnemy(e, h.damage, 'void', 0.25, 2.0, false);
              this.applyVolatile(e);
              if (h.kind === 'black_hole' && Math.random() < 0.28) {
                this.spawnPickup('orb', h.x + (Math.random() - 0.5) * 60, h.y + (Math.random() - 0.5) * 60, 14);
              }
            }
          }
        }
      }
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;

      if (p.homing && p.fromPlayer) {
        const target = this.findNearestEnemy(p.x, p.y, 460);
        if (target) {
          const desired = Math.atan2(target.y - p.y, target.x - p.x);
          const speed = Math.hypot(p.vx, p.vy);
          const cur = Math.atan2(p.vy, p.vx);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const nextAng = cur + Math.max(-7 * dt, Math.min(7 * dt, diff));
          p.vx = Math.cos(nextAng) * speed;
          p.vy = Math.sin(nextAng) * speed;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.life <= 0 || p.x < 0 || p.x > WORLD_WIDTH || p.y < 0 || p.y > WORLD_HEIGHT) {
        if (p.isMortar && p.fromPlayer) {
          this.explodeAoe(p.x, p.y, p.aoeRadius, p.damage, p.element, p.critChance, p.critMultiplier);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.fromPlayer) {
        let destroyed = false;
        for (const e of [...this.enemies]) {
          if (e.hp <= 0 || p.hitEnemyIds.includes(e.id)) continue;
          const dist = Math.hypot(e.x - p.x, e.y - p.y);
          if (dist <= e.radius + p.radius) {
            p.hitEnemyIds.push(e.id);
            this.onPlayerProjectileHit(p, e);

            if (p.hitEnemyIds.length > p.punchThrough) {
              destroyed = true;
              break;
            }
          }
        }
        if (destroyed) {
          this.projectiles.splice(i, 1);
        }
      } else {
        // Enemy projectile hitting player
        const dist = Math.hypot(this.playerX - p.x, this.playerY - p.y);
        if (dist <= this.playerRadius + p.radius) {
          this.damagePlayer(p.damage);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private onPlayerProjectileHit(p: ProjectileEntity, e: EnemyEntity) {
    const { critTier } = this.applyDamageToEnemy(
      e,
      p.damage,
      p.element,
      p.critChance,
      p.critMultiplier,
      true
    );

    if (p.aoeRadius > 0) {
      this.explodeAoe(p.x, p.y, p.aoeRadius, p.damage * 0.65, p.element, p.critChance, p.critMultiplier, e.id);
    }

    const allElements: ElementType[] = [p.element, ...p.secondaryElements];
    const hasElem = (el: ElementType) => allElements.includes(el);

    // Apply Elemental Statuses & Cross-Elemental Reactions!
    if (hasElem('solar') || p.triggers?.incandescentScorch) {
      // Cross-Element: Thermal Shock (Solar + Cryo)
      if (e.chillStacks > 20 || e.frozenTimer > 0) {
        const burst = p.damage * 3.0 * this.stats.elementalMastery;
        e.chillStacks = 0;
        e.frozenTimer = 0;
        this.detonations++;
        this.spawnShockwave(e.x, e.y, 110 * this.stats.globalAoeMult, '#fb923c');
        this.spawnFloatingText(e.x, e.y - 26, 'THERMAL SHOCK!', '#facc15', 1.25);
        this.explodeAoe(e.x, e.y, 110 * this.stats.globalAoeMult, burst, 'solar', p.critChance, p.critMultiplier);
        this.onElementalDetonation(e.x, e.y);
      }
      // Cross-Element: Plasma Collapse (Solar + Void)
      if (e.volatileTimer > 0) {
        e.volatileTimer = 0;
        this.detonations++;
        this.spawnFloatingText(e.x, e.y - 26, 'PLASMA COLLAPSE!', '#e879f9', 1.25);
        this.spawnShockwave(e.x, e.y, 130 * this.stats.globalAoeMult, '#e879f9');
        for (const other of this.enemies) {
          const d = Math.hypot(other.x - e.x, other.y - e.y);
          if (d > 4 && d < 180) {
            other.x += ((e.x - other.x) / d) * 65;
            other.y += ((e.y - other.y) / d) * 65;
          }
        }
        this.explodeAoe(e.x, e.y, 130 * this.stats.globalAoeMult, p.damage * 2.4 * this.stats.elementalMastery, 'solar', p.critChance, p.critMultiplier);
        this.onElementalDetonation(e.x, e.y);
      }
      this.applyScorch(e, p.triggers?.incandescentScorch ? 34 : 18);
    }

    if (hasElem('cryo') || p.triggers?.headstoneShatter) {
      this.applyChill(e, p.triggers?.headstoneShatter ? 38 : 24);
    }

    if (hasElem('void') || p.triggers?.volatileRounds) {
      this.applyVolatile(e);
    }

    if (hasElem('arc') || p.triggers?.voltshotJolt) {
      // Cross-Element: Superconduct (Arc + Cryo)
      if (e.chillStacks > 20 || e.frozenTimer > 0) {
        e.armorShredTimer = 5.0;
        this.detonations++;
        this.spawnFloatingText(e.x, e.y - 26, 'SUPERCONDUCT!', '#38bdf8', 1.2);
        this.triggerJoltChain(e, p.damage * 1.4 * this.stats.elementalMastery, 5, true);
        this.onElementalDetonation(e.x, e.y);
      }
      // Cross-Element: Overload (Arc + Void)
      if (e.volatileTimer > 0) {
        this.detonations++;
        this.spawnFloatingText(e.x, e.y - 26, 'OVERLOAD!', '#818cf8', 1.2);
        this.triggerVolatileExplosion(e);
        this.spawnPickup('orb', e.x, e.y, 16);
      }
      // Voltshot Jolt on Crit
      if (p.triggers?.voltshotJolt && critTier >= 1) {
        this.triggerJoltChain(e, p.damage * 0.85 * this.stats.elementalMastery, 5, true);
      }
    }

    // Voltstrider Ultimate: every Crit calls down an orbital lightning bolt!
    if (this.ultimateActiveTimer > 0 && this.loadout.frameId === 'voltstrider' && critTier >= 1 && e.hp > 0) {
      this.callOrbitalLightning(e, p.damage * 1.8 * this.stats.abilityPower);
    }
  }

  public applyDamageToEnemy(
    e: EnemyEntity,
    rawDamage: number,
    element: ElementType,
    critChance: number,
    critMultiplier: number,
    allowVolatileCount: boolean
  ): { dealt: number; critTier: 0 | 1 | 2 | 3; killed: boolean } {
    if (e.hp <= 0) return { dealt: 0, critTier: 0, killed: false };

    const { tier, mult } = rollCritTier(critChance, critMultiplier);
    const shredMult = e.armorShredTimer > 0 ? 1.5 : 1.0;
    const dealt = Math.max(1, Math.round(rawDamage * mult * shredMult));

    if (dealt > this.peakCrit) this.peakCrit = dealt;
    e.hitFlash = 0.09;

    // Damage shields first (Arc deals 1.5x to shields!)
    let remaining = dealt;
    if (e.shield > 0) {
      const shieldDmg = element === 'arc' ? remaining * 1.5 : remaining;
      if (shieldDmg >= e.shield) {
        remaining = Math.max(0, remaining - e.shield);
        e.shield = 0;
        this.spawnShockwave(e.x, e.y, e.radius * 2.2, '#38bdf8');
      } else {
        e.shield -= shieldDmg;
        remaining = 0;
      }
    }
    e.hp -= remaining;

    // Damage popup color by Warframe Crit Tier!
    const textColor =
      tier === 3 ? '#ef4444' : tier === 2 ? '#fb923c' : tier === 1 ? '#fde047' : '#f8fafc';
    const textScale = tier === 3 ? 1.45 : tier === 2 ? 1.22 : tier === 1 ? 1.05 : 0.88;
    const suffix = tier === 3 ? '!!' : tier === 2 ? '!' : '';

    this.spawnFloatingText(
      e.x + (Math.random() - 0.5) * 16,
      e.y - e.radius - 4,
      `${dealt}${suffix}`,
      textColor,
      textScale,
      tier
    );

    if (tier === 2 || tier === 3) {
      arcadeAudio.playCrit(tier);
      if (tier === 3) this.addShake(0.08, 4.5);
    }

    if (allowVolatileCount && e.volatileTimer > 0 && e.hp > 0) {
      e.volatileHits += 1;
      if (e.volatileHits >= 3) {
        this.triggerVolatileExplosion(e);
      }
    }

    const killed = e.hp <= 0;
    if (killed) {
      this.handleEnemyDeath(e, element);
    }

    return { dealt, critTier: tier, killed };
  }

  public applyScorch(e: EnemyEntity, amount: number) {
    if (e.hp <= 0) return;
    e.scorchStacks += amount;
    if (e.scorchStacks >= 100) {
      e.scorchStacks = 0;
      this.triggerSolarIgnition(e, 1.0);
    }
  }

  public triggerSolarIgnition(e: EnemyEntity, extraMult = 1.0) {
    this.detonations++;
    const radius = 135 * this.stats.globalAoeMult;
    const dmg = (110 + this.wave * 24) * this.stats.elementalMastery * extraMult;

    this.spawnShockwave(e.x, e.y, radius, '#f97316');
    this.spawnParticles(e.x, e.y, '#fb923c', 18, 280);
    this.spawnFloatingText(e.x, e.y - 30, 'IGNITE!', '#fb923c', 1.35);
    arcadeAudio.playExplosion(true);
    this.addShake(0.14, 7);

    if (this.loadout.frameId === 'pyroclast') {
      this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.maxHp * 0.03);
    }

    this.explodeAoe(e.x, e.y, radius, dmg, 'solar', 0.2 + this.stats.globalCritChanceBonus, 2.0);
    this.onElementalDetonation(e.x, e.y);
  }

  public applyVolatile(e: EnemyEntity) {
    if (e.hp <= 0) return;
    e.volatileTimer = 5.0;
  }

  public triggerVolatileExplosion(e: EnemyEntity) {
    e.volatileTimer = 0;
    e.volatileHits = 0;
    this.detonations++;

    const radius = 120 * this.stats.globalAoeMult;
    const dmg = (85 + this.wave * 20) * this.stats.elementalMastery;

    this.spawnShockwave(e.x, e.y, radius, '#c084fc');
    this.spawnParticles(e.x, e.y, '#c084fc', 16, 250);
    this.spawnFloatingText(e.x, e.y - 24, 'VOLATILE!', '#d8b4fe', 1.2);
    arcadeAudio.playExplosion(false);
    this.addShake(0.1, 5);

    if (this.loadout.frameId === 'voidweaver') {
      this.ultimateCharge = Math.min(100, this.ultimateCharge + 4);
    }

    for (const other of [...this.enemies]) {
      if (other.id === e.id || other.hp <= 0) continue;
      if (Math.hypot(other.x - e.x, other.y - e.y) <= radius + other.radius) {
        other.volatileTimer = 4.5; // Spread Volatile for chain reactions!
        this.applyDamageToEnemy(other, dmg, 'void', 0.15 + this.stats.globalCritChanceBonus, 2.0, false);
      }
    }

    this.onElementalDetonation(e.x, e.y);
  }

  public applyChill(e: EnemyEntity, amount: number) {
    if (e.hp <= 0) return;
    e.chillStacks = Math.min(100, e.chillStacks + amount);
    if (e.chillStacks >= 100 && e.frozenTimer <= 0) {
      e.frozenTimer = e.isBoss ? 1.2 : 2.6;
      e.chillStacks = 0;
      this.spawnFloatingText(e.x, e.y - 20, 'FROZEN', '#67e8f9', 1.0);
    }
  }

  public triggerJoltChain(source: EnemyEntity, damage: number, maxJumps: number, canCrit: boolean) {
    const visited = new Set<number>([source.id]);
    let current = source;
    const points: { x: number; y: number }[] = [{ x: current.x, y: current.y }];

    for (let j = 0; j < maxJumps; j++) {
      let nextTarget: EnemyEntity | null = null;
      let bestDist = 230 * this.stats.globalAoeMult;
      for (const e of this.enemies) {
        if (e.hp <= 0 || visited.has(e.id)) continue;
        const d = Math.hypot(e.x - current.x, e.y - current.y);
        if (d < bestDist) {
          bestDist = d;
          nextTarget = e;
        }
      }
      if (!nextTarget) break;
      visited.add(nextTarget.id);
      points.push({ x: nextTarget.x, y: nextTarget.y });
      this.applyDamageToEnemy(
        nextTarget,
        damage,
        'arc',
        canCrit ? 0.35 + this.stats.globalCritChanceBonus : 0,
        2.1 + this.stats.globalCritMultBonus,
        false
      );
      current = nextTarget;
    }

    if (points.length > 1) {
      this.lightningArcs.push({
        points,
        color: '#22d3ee',
        life: 0.18,
        maxLife: 0.18,
        width: 3,
      });
    }
  }

  private callOrbitalLightning(e: EnemyEntity, damage: number) {
    this.lightningArcs.push({
      points: [
        { x: e.x + (Math.random() - 0.5) * 30, y: e.y - 380 },
        { x: e.x + (Math.random() - 0.5) * 20, y: e.y - 190 },
        { x: e.x, y: e.y },
      ],
      color: '#38bdf8',
      life: 0.22,
      maxLife: 0.22,
      width: 5,
    });
    this.spawnShockwave(e.x, e.y, 90, '#38bdf8');
    this.explodeAoe(e.x, e.y, 90, damage, 'arc', 0.4 + this.stats.globalCritChanceBonus, 2.2);
  }

  private onElementalDetonation(x: number, y: number) {
    if (this.stats.hasSiphonOrbs && Math.random() < 0.45) {
      this.spawnPickup('orb', x, y, 18);
    }
    if (this.stats.activeExotics.includes('nezarec_visage')) {
      this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.maxHp * 0.05);
      this.shield = Math.min(this.stats.maxShield, this.shield + this.stats.maxShield * 0.05);
      this.nezarecSpeedTimer = 3.0;
    }
  }

  private explodeAoe(
    x: number,
    y: number,
    radius: number,
    damage: number,
    element: ElementType,
    critChance: number,
    critMultiplier: number,
    excludeId?: number
  ) {
    for (const e of [...this.enemies]) {
      if (e.hp <= 0 || e.id === excludeId) continue;
      if (Math.hypot(e.x - x, e.y - y) <= radius + e.radius) {
        this.applyDamageToEnemy(e, damage, element, critChance, critMultiplier, false);
      }
    }
  }

  private handleEnemyDeath(e: EnemyEntity, killingElement: ElementType) {
    this.kills += 1;
    this.ultimateCharge = Math.min(100, this.ultimateCharge + (e.isBoss ? 30 : e.isElite ? 8 : 2.2));

    // Remove from list
    const idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);

    this.spawnParticles(e.x, e.y, e.color, e.isBoss ? 36 : e.isElite ? 16 : 9, e.isBoss ? 340 : 190);

    // Volatile chain-explosion on death!
    if (e.volatileTimer > 0) {
      this.triggerVolatileExplosion(e);
    }

    // Frozen Shatter into 5 homing Cryo shards!
    if (e.frozenTimer > 0) {
      this.detonations++;
      this.spawnShockwave(e.x, e.y, 85, '#67e8f9');
      for (let s = 0; s < 5; s++) {
        const ang = (Math.PI * 2 * s) / 5;
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          x: e.x,
          y: e.y,
          vx: Math.cos(ang) * 520,
          vy: Math.sin(ang) * 520,
          radius: 5,
          damage: (42 + this.wave * 10) * this.stats.elementalMastery,
          element: 'cryo',
          secondaryElements: [],
          critChance: 0.3 + this.stats.globalCritChanceBonus,
          critMultiplier: 2.2,
          aoeRadius: 0,
          punchThrough: 0,
          hitEnemyIds: [],
          life: 1.1,
          maxLife: 1.1,
          color: '#67e8f9',
          homing: true,
        });
      }
    }

    // Incandescent spread on Solar kill
    if (killingElement === 'solar') {
      if (this.loadout.frameId === 'pyroclast') {
        this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.maxHp * 0.03);
      }
      for (const other of this.enemies) {
        if (Math.hypot(other.x - e.x, other.y - e.y) < 120 * this.stats.globalAoeMult) {
          this.applyScorch(other, 28);
        }
      }
    }

    // Voidweaver passive shield leech
    if (this.loadout.frameId === 'voidweaver') {
      this.shield = Math.min(this.stats.maxShield, this.shield + this.stats.maxShield * 0.08);
    }

    // Crown of Tempests (Arc kill stack)
    if (killingElement === 'arc' && this.stats.activeExotics.includes('crown_of_tempests')) {
      this.crownTempestStacks = Math.min(10, this.crownTempestStacks + 1);
      this.crownTempestTimer = 6.0;
    }

    // Kill-Clip Cascade keystone
    if (this.stats.hasKillClipCascade) {
      this.killClipStacks = Math.min(25, this.killClipStacks + 1);
      this.killClipTimer = 4.0;
    }

    // Splitter Hulk splits into 3 swarmers
    if (e.kind === 'splitter_hulk') {
      const cfg = getWaveConfig(this.wave);
      for (let i = 0; i < 3; i++) {
        this.spawnEnemy('swarmer', cfg.hpScale * 0.85, e.x + (Math.random() - 0.5) * 40, e.y + (Math.random() - 0.5) * 40);
      }
    }

    // Drops: Flux, Health, Orbs, and Loot Caches from Elites/Bosses
    const arch = ENEMY_ARCHETYPES[e.kind];
    this.spawnPickup('flux', e.x, e.y, arch.fluxValue);
    if (Math.random() < 0.08) {
      this.spawnPickup('health', e.x + 12, e.y, 18);
    }
    if (e.isElite || e.isBoss) {
      this.spawnPickup('orb', e.x - 14, e.y, 20);
      if (e.isBoss || Math.random() < 0.35) {
        this.spawnPickup('loot_cache', e.x, e.y - 12, e.isBoss ? 2 : 1);
      }
    }
  }

  private updateEnemies(dt: number) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) continue;

      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.volatileTimer > 0) e.volatileTimer = Math.max(0, e.volatileTimer - dt);
      if (e.armorShredTimer > 0) e.armorShredTimer = Math.max(0, e.armorShredTimer - dt);
      if (e.joltTimer > 0) e.joltTimer = Math.max(0, e.joltTimer - dt);

      // Scorch DoT tick
      if (e.scorchStacks > 0) {
        e.burnTickTimer -= dt;
        if (e.burnTickTimer <= 0) {
          e.burnTickTimer = 0.55;
          this.applyDamageToEnemy(e, (4 + e.scorchStacks * 0.25) * this.stats.elementalMastery, 'solar', 0, 1.5, false);
          if (e.hp <= 0) continue;
        }
      }

      if (e.frozenTimer > 0) {
        e.frozenTimer = Math.max(0, e.frozenTimer - dt);
        continue; // Frozen enemies cannot move or attack
      }

      const chillSlow = 1 - Math.min(0.55, (e.chillStacks / 100) * 0.55);
      const dx = this.playerX - e.x;
      const dy = this.playerY - e.y;
      const dist = Math.hypot(dx, dy) || 1;

      const desiredDist = e.kind === 'spitter' ? 240 : 0;
      const moveFactor = dist > desiredDist ? 1 : -0.3;
      e.vx = (dx / dist) * e.speed * chillSlow * moveFactor;
      e.vy = (dy / dist) * e.speed * chillSlow * moveFactor;

      e.x = Math.max(e.radius, Math.min(WORLD_WIDTH - e.radius, e.x + e.vx * dt));
      e.y = Math.max(e.radius, Math.min(WORLD_HEIGHT - e.radius, e.y + e.vy * dt));

      // Ranged attacks for spitters and bosses
      if (e.kind === 'spitter' || e.isBoss) {
        e.attackTimer -= dt;
        if (e.attackTimer <= 0) {
          e.attackTimer = e.isBoss ? 1.85 : 2.5;
          const baseAng = Math.atan2(dy, dx);
          const count = e.kind === 'apex_boss' ? 7 : e.kind === 'mini_boss' ? 5 : 1;
          for (let k = 0; k < count; k++) {
            const offset = count === 1 ? 0 : (k / (count - 1) - 0.5) * 0.85;
            const ang = baseAng + offset;
            this.projectiles.push({
              id: this.nextId++,
              fromPlayer: false,
              x: e.x,
              y: e.y,
              vx: Math.cos(ang) * (e.isBoss ? 300 : 270),
              vy: Math.sin(ang) * (e.isBoss ? 300 : 270),
              radius: e.isBoss ? 8 : 6,
              damage: e.damage,
              element: 'void',
              secondaryElements: [],
              critChance: 0,
              critMultiplier: 1,
              aoeRadius: 0,
              punchThrough: 0,
              hitEnemyIds: [],
              life: 2.6,
              maxLife: 2.6,
              color: '#f43f5e',
            });
          }
        }
      }

      // Contact damage with player
      if (dist <= e.radius + this.playerRadius) {
        this.damagePlayer(e.damage);
      }
    }
  }

  private damagePlayer(rawAmount: number) {
    if (this.invulnTimer > 0) return;

    const mitigated = Math.max(1, Math.round(rawAmount * (1 - this.stats.damageReduction)));
    this.invulnTimer = 0.42;
    this.shieldRegenDelay = 3.5;
    this.addShake(0.16, 8);

    let rem = mitigated;
    if (this.shield > 0) {
      if (rem >= this.shield) {
        rem -= this.shield;
        this.shield = 0;
      } else {
        this.shield -= rem;
        rem = 0;
      }
    }
    this.hp -= rem;
    this.spawnFloatingText(this.playerX, this.playerY - 26, `-${mitigated}`, '#f43f5e', 1.1);

    if (this.hp <= 0) {
      this.hp = 0;
      this.phase = 'game_over';
    }
  }

  private spawnPickup(kind: PickupEntity['kind'], x: number, y: number, value: number) {
    const color =
      kind === 'flux'
        ? '#34d399'
        : kind === 'orb'
          ? '#fde047'
          : kind === 'health'
            ? '#f43f5e'
            : '#fbbf24';
    this.pickups.push({
      id: this.nextId++,
      kind,
      x,
      y,
      value,
      life: 22,
      color,
    });
  }

  private updatePickups(dt: number) {
    const magnetRadius = this.stats.pickupRadius;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }
      const dx = this.playerX - p.x;
      const dy = this.playerY - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < magnetRadius) {
        const pull = 460;
        p.x += (dx / (dist || 1)) * pull * dt;
        p.y += (dy / (dist || 1)) * pull * dt;
      }
      if (dist <= this.playerRadius + 14) {
        this.collectPickup(p);
        this.pickups.splice(i, 1);
      }
    }
  }

  private collectPickup(p: PickupEntity) {
    if (p.kind === 'flux') {
      this.flux += p.value;
    } else if (p.kind === 'health') {
      this.hp = Math.min(this.stats.maxHp, this.hp + p.value);
    } else if (p.kind === 'orb') {
      this.ultimateCharge = Math.min(100, this.ultimateCharge + p.value);
      if (this.stats.hasSiphonOrbs) {
        this.dashCharges = Math.min(this.maxDashCharges, this.dashCharges + 1);
      }
      if (this.stats.activeExotics.includes('star_eater_cowl')) {
        this.starEaterStacks = Math.min(8, this.starEaterStacks + 1);
      }
    } else if (p.kind === 'loot_cache') {
      const count = p.value;
      for (let i = 0; i < count; i++) {
        const loot = generateLootItem(this.wave, count > 1);
        if (loot.kind === 'mod') {
          this.extractedLoot.mods.push(loot.item);
          const rarity = MOD_LIST.find((m) => m.id === loot.item.defId)?.rarity ?? 'rare';
          this.spawnFloatingText(this.playerX, this.playerY - 40, `+LOOT MOD!`, RARITY_COLORS[rarity].hex, 1.3);
        } else {
          this.extractedLoot.armor.push(loot.item);
          const rarity = ARMOR_LIST.find((a) => a.id === loot.item.defId)?.rarity ?? 'rare';
          this.spawnFloatingText(this.playerX, this.playerY - 40, `+LOOT ARMOR!`, RARITY_COLORS[rarity].hex, 1.3);
        }
      }
      arcadeAudio.playUpgrade();
    }
  }

  private updateVfx(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.92;
      pt.vy *= 0.92;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const prog = 1 - sw.life / sw.maxLife;
      sw.radius = sw.maxRadius * prog;
    }

    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].life -= dt;
      if (this.lightningArcs[i].life <= 0) this.lightningArcs.splice(i, 1);
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }
  }

  private findNearestEnemy(x: number, y: number, maxRange: number): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestDist = maxRange;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  public addShake(duration: number, magnitude: number) {
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
  }

  public spawnShockwave(x: number, y: number, maxRadius: number, color: string) {
    this.shockwaves.push({ x, y, radius: 10, maxRadius, color, life: 0.28, maxLife: 0.28 });
  }

  public spawnParticles(x: number, y: number, color: string, count: number, speed: number) {
    if (this.particles.length > 350) return;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.5 + Math.random() * 4,
        color,
        life: 0.25 + Math.random() * 0.3,
        maxLife: 0.55,
      });
    }
  }

  public spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    scale = 1,
    isCritTier?: 0 | 1 | 2 | 3
  ) {
    if (this.floatingTexts.length > 80) this.floatingTexts.shift();
    this.floatingTexts.push({
      x,
      y,
      vy: -48,
      text,
      color,
      scale,
      life: 0.7,
      maxLife: 0.7,
      isCritTier,
    });
  }

  public getHudSnapshot(): HudSnapshot {
    const frame = FRAMES[this.loadout.frameId];
    const buffs: HudSnapshot['buffs'] = [];
    if (this.killClipStacks > 0) {
      buffs.push({ id: 'kill_clip', label: 'Kill-Clip', stacks: this.killClipStacks, color: '#fbbf24' });
    }
    if (this.crownTempestStacks > 0) {
      buffs.push({ id: 'crown', label: 'Conduction', stacks: this.crownTempestStacks, color: '#22d3ee' });
    }
    if (this.starEaterStacks > 0) {
      buffs.push({ id: 'star_eater', label: 'Feast of Light', stacks: this.starEaterStacks, color: '#fde047' });
    }
    if (this.gyrfalconTimer > 0) {
      buffs.push({ id: 'gyrfalcon', label: 'Volatile Rounds', stacks: Math.ceil(this.gyrfalconTimer), color: '#c084fc' });
    }
    if (this.inSunspot) {
      buffs.push({ id: 'sunspot', label: 'Sunspot +45%', stacks: 1, color: '#fb923c' });
    }
    if (this.arcSurgeTimer > 0) {
      buffs.push({ id: 'arc_surge', label: 'Arc Surge', stacks: Math.ceil(this.arcSurgeTimer), color: '#38bdf8' });
    }

    const activeBoss = this.enemies.find((e) => e.isBoss);
    return {
      hp: Math.ceil(this.hp),
      maxHp: this.stats.maxHp,
      shield: Math.ceil(this.shield),
      maxShield: this.stats.maxShield,
      flux: Math.floor(this.flux),
      wave: this.wave,
      maxWaves: MAX_STANDARD_WAVES,
      isEndless: this.isEndless,
      waveTimeLeft: Math.ceil(this.waveTimeLeft),
      enemiesAlive: this.enemies.length,
      kills: this.kills,
      detonations: this.detonations,
      peakCrit: this.peakCrit,
      dashCharges: this.dashCharges,
      maxDashCharges: this.maxDashCharges,
      dashCooldownPct: this.dashCharges >= this.maxDashCharges ? 1 : this.dashCooldownTimer / this.dashCooldownMax,
      tacticalCooldownLeft: Number(this.tacticalCooldown.toFixed(1)),
      tacticalCooldownMax: Number((frame.tacticalCooldown / (1 + this.getEffectiveAbilityHaste())).toFixed(1)),
      ultimateCharge: Math.floor(this.ultimateCharge),
      ultimateActiveLeft: Number(this.ultimateActiveTimer.toFixed(1)),
      manualAim: this.manualAim,
      buffs,
      boss: activeBoss
        ? {
            name: ENEMY_ARCHETYPES[activeBoss.kind].name,
            hp: Math.ceil(activeBoss.hp),
            maxHp: activeBoss.maxHp,
            shield: Math.ceil(activeBoss.shield),
            maxShield: activeBoss.maxShield,
          }
        : null,
      phase: this.phase,
      extractedLoot: this.extractedLoot,
    };
  }
}
