import type { ElementType } from '../types/items';

class ArcadeAudio {
  private ctx: AudioContext | null = null;
  public muted = false;
  private lastShotAt = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playShoot(element: ElementType) {
    const now = performance.now();
    if (now - this.lastShotAt < 45) return; // rate limit so rapid fire stays crisp
    this.lastShotAt = now;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = ctx.currentTime;

    const baseFreq: Record<ElementType, number> = {
      arc: 680,
      solar: 260,
      void: 340,
      cryo: 840,
      kinetic: 420,
    };

    osc.type = element === 'arc' ? 'sawtooth' : element === 'void' ? 'triangle' : 'square';
    osc.frequency.setValueAtTime(baseFreq[element] * (0.94 + Math.random() * 0.12), t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.065);

    gain.gain.setValueAtTime(0.055, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.075);
  }

  public playExplosion(heavy = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(heavy ? 140 : 190, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + (heavy ? 0.28 : 0.16));

    gain.gain.setValueAtTime(heavy ? 0.14 : 0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.3 : 0.18));

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + (heavy ? 0.31 : 0.19));
  }

  public playCrit(tier: 1 | 2 | 3) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const freq = tier === 3 ? 1320 : tier === 2 ? 990 : 740;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.35, t + 0.06);

    gain.gain.setValueAtTime(tier === 3 ? 0.08 : 0.04, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.075);
  }

  public playAbility(isUlt = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isUlt ? 220 : 320, t);
    osc.frequency.exponentialRampToValueAtTime(isUlt ? 880 : 620, t + (isUlt ? 0.32 : 0.16));

    gain.gain.setValueAtTime(isUlt ? 0.14 : 0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (isUlt ? 0.35 : 0.18));

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + (isUlt ? 0.36 : 0.19));
  }

  public playUpgrade() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const start = t + idx * 0.05;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.07, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.15);
    });
  }
}

export const arcadeAudio = new ArcadeAudio();
