import { FRAMES } from '../data';
import { CombatEngine, WORLD_HEIGHT, WORLD_WIDTH } from './combatEngine';

export interface CameraTransform {
  camX: number;
  camY: number;
}

export function renderArena(
  ctx: CanvasRenderingContext2D,
  engine: CombatEngine,
  width: number,
  height: number
): CameraTransform {
  // Smooth camera centered on player, clamped to arena bounds
  let camX = engine.playerX - width / 2;
  let camY = engine.playerY - height / 2;
  camX = Math.max(-40, Math.min(WORLD_WIDTH - width + 40, camX));
  camY = Math.max(-40, Math.min(WORLD_HEIGHT - height + 40, camY));

  if (engine.shakeTime > 0) {
    const mag = engine.shakeMagnitude * (engine.shakeTime / 0.25);
    camX += (Math.random() - 0.5) * mag * 2;
    camY += (Math.random() - 0.5) * mag * 2;
  }

  // Background fill (clean stylized dark arena)
  ctx.fillStyle = '#0b101d';
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(-camX, -camY);

  // Arena Floor + Crisp Grid
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  const gridSize = 64;
  ctx.beginPath();
  for (let x = 0; x <= WORLD_WIDTH; x += gridSize) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, WORLD_HEIGHT);
  }
  for (let y = 0; y <= WORLD_HEIGHT; y += gridSize) {
    ctx.moveTo(0, y);
    ctx.lineTo(WORLD_WIDTH, y);
  }
  ctx.stroke();

  // Arena Neon Boundary
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, WORLD_WIDTH - 6, WORLD_HEIGHT - 6);

  // Hazards (Sunspots, Singularities, Black Holes, Arc Trails)
  for (const h of engine.hazards) {
    const alpha = Math.min(1, h.life / 0.8);
    ctx.save();
    ctx.globalAlpha = alpha * 0.32;
    ctx.fillStyle = h.color;
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = h.color;
    ctx.lineWidth = h.kind === 'black_hole' ? 4 : 2.5;
    ctx.setLineDash(h.kind === 'sunspot' ? [10, 6] : [6, 6]);
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.radius, engine.elapsedTime * 2, engine.elapsedTime * 2 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (h.kind === 'black_hole' || h.kind === 'singularity') {
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.kind === 'black_hole' ? 28 : 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Pickups
  for (const p of engine.pickups) {
    ctx.save();
    const bob = Math.sin(engine.elapsedTime * 6 + p.id) * 2.5;
    ctx.fillStyle = p.color;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (p.kind === 'loot_cache') {
      // Diamond loot cache
      ctx.moveTo(p.x, p.y - 11 + bob);
      ctx.lineTo(p.x + 11, p.y + bob);
      ctx.lineTo(p.x, p.y + 11 + bob);
      ctx.lineTo(p.x - 11, p.y + bob);
      ctx.closePath();
    } else if (p.kind === 'orb') {
      ctx.arc(p.x, p.y + bob, 7.5, 0, Math.PI * 2);
    } else {
      ctx.arc(p.x, p.y + bob, 5.5, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Player Dash Afterimages
  for (const img of engine.afterimages) {
    ctx.save();
    ctx.globalAlpha = (img.life / 0.22) * 0.45;
    ctx.fillStyle = img.color;
    ctx.beginPath();
    ctx.arc(img.x, img.y, engine.playerRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Enemies (Clean Stylized Arcade silhouettes with dark outlines & status badges)
  for (const e of engine.enemies) {
    ctx.save();
    ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.frozenTimer > 0 ? '#67e8f9' : e.color;
    ctx.strokeStyle = e.outlineColor;
    ctx.lineWidth = e.isBoss ? 4.5 : 3;

    ctx.beginPath();
    if (e.kind === 'charger') {
      // Aggressive diamond/triangle silhouette
      const ang = Math.atan2(e.vy, e.vx);
      ctx.translate(e.x, e.y);
      ctx.rotate(ang);
      ctx.moveTo(e.radius * 1.25, 0);
      ctx.lineTo(-e.radius, -e.radius * 0.85);
      ctx.lineTo(-e.radius * 0.6, 0);
      ctx.lineTo(-e.radius, e.radius * 0.85);
      ctx.closePath();
    } else if (e.kind === 'shielded_elite' || e.isBoss) {
      // Hexagon silhouette
      const sides = e.isBoss ? 8 : 6;
      for (let s = 0; s < sides; s++) {
        const a = (Math.PI * 2 * s) / sides + engine.elapsedTime * (e.isBoss ? 0.6 : 0);
        const px = e.x + Math.cos(a) * e.radius;
        const py = e.y + Math.sin(a) * e.radius;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else {
      ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Enemy Shield Ring
    if (e.shield > 0) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius + 5, 0, Math.PI * 2 * (e.shield / e.maxShield));
      ctx.stroke();
      ctx.restore();
    }

    // Status Auras (Volatile purple ring / Scorch orange glow)
    if (e.volatileTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (e.scorchStacks > 10) {
      ctx.save();
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius + 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, e.scorchStacks / 100));
      ctx.stroke();
      ctx.restore();
    }

    // Crisp mini HP bar for damaged non-boss enemies
    if (!e.isBoss && e.hp < e.maxHp) {
      const bw = e.radius * 2;
      const bx = e.x - bw / 2;
      const by = e.y - e.radius - 10;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(bx, by, bw, 4);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 4);
    }
  }

  // Player Body (Brotato-style crisp character + orbiting weapons)
  const frame = FRAMES[engine.loadout.frameId];
  ctx.save();
  // Pickup radius subtle ring
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(engine.playerX, engine.playerY, engine.stats.pickupRadius, 0, Math.PI * 2);
  ctx.stroke();

  // Player Shield aura
  if (engine.shield > 0) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(engine.playerX, engine.playerY, engine.playerRadius + 6, 0, Math.PI * 2 * (engine.shield / engine.stats.maxShield));
    ctx.stroke();
  }

  // Player Core
  ctx.fillStyle = engine.invulnTimer > 0 && Math.floor(engine.elapsedTime * 20) % 2 === 0 ? '#ffffff' : frame.color;
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(engine.playerX, engine.playerY, engine.playerRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Stylized visor eye
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(engine.playerX - 9, engine.playerY - 5, 18, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(engine.playerX - 5, engine.playerY - 3, 4, 3);
  ctx.fillRect(engine.playerX + 2, engine.playerY - 3, 4, 3);
  ctx.restore();

  // Orbiting Weapons (Brotato style!)
  const wCount = engine.stats.weapons.length;
  engine.stats.weapons.forEach((w, idx) => {
    const mountAngle = engine.orbitAngle + (Math.PI * 2 * idx) / Math.max(1, wCount);
    const wx = engine.playerX + Math.cos(mountAngle) * 34;
    const wy = engine.playerY + Math.sin(mountAngle) * 34;
    const aim = engine.weaponAngles[w.uid] ?? mountAngle;

    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(aim);
    ctx.fillStyle = w.color;
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-8, -4.5, 18, 9, 3);
    ctx.fill();
    ctx.stroke();
    // Barrel tip
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(7, -2, 4, 4);
    ctx.restore();
  });

  // Projectiles
  for (const p of engine.projectiles) {
    ctx.save();
    ctx.fillStyle = p.color;
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 1.8;
    if (p.isSawblade) {
      ctx.translate(p.x, p.y);
      ctx.rotate(engine.elapsedTime * 18);
      ctx.beginPath();
      for (let t = 0; t < 8; t++) {
        const a = (Math.PI * 2 * t) / 8;
        const r = t % 2 === 0 ? p.radius * 1.25 : p.radius * 0.65;
        if (t === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Jagged Lightning Arcs (Voltshot / Tempest Overdrive / Superconduct)
  for (const arc of engine.lightningArcs) {
    ctx.save();
    ctx.globalAlpha = arc.life / arc.maxLife;
    ctx.strokeStyle = arc.color;
    ctx.lineWidth = arc.width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < arc.points.length; i++) {
      const pt = arc.points[i];
      if (i === 0) {
        ctx.moveTo(pt.x, pt.y);
      } else {
        const prev = arc.points[i - 1];
        const midX = (prev.x + pt.x) / 2 + (Math.random() - 0.5) * 20;
        const midY = (prev.y + pt.y) / 2 + (Math.random() - 0.5) * 20;
        ctx.lineTo(midX, midY);
        ctx.lineTo(pt.x, pt.y);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  // Shockwave Rings
  for (const sw of engine.shockwaves) {
    ctx.save();
    ctx.globalAlpha = (sw.life / sw.maxLife) * 0.85;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Particles
  for (const pt of engine.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    ctx.restore();
  }

  // Floating Damage & Reaction Popups
  for (const ft of engine.floatingTexts) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
    const fontSize = Math.round(14 * ft.scale);
    ctx.font = `900 ${fontSize}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 3.5;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  // Manual Aim Reticle
  if (engine.manualAim) {
    const mx = engine.input.mouseWorldX;
    const my = engine.input.mouseWorldY;
    ctx.save();
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx, my, 12, 0, Math.PI * 2);
    ctx.moveTo(mx - 17, my);
    ctx.lineTo(mx - 7, my);
    ctx.moveTo(mx + 7, my);
    ctx.lineTo(mx + 17, my);
    ctx.moveTo(mx, my - 17);
    ctx.lineTo(mx, my - 7);
    ctx.moveTo(mx, my + 7);
    ctx.lineTo(mx, my + 17);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
  return { camX, camY };
}
