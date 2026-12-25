// Fluent Dynamic Difficulty Adjustment (DDA)
// Raises gradually with each completed level, lowers smoothly when players die often,
// and dampens future climb speed after a tough level so difficulty returns much more slowly.

export class DifficultyManager {
  constructor() {
    this.reset();
  }

  reset(startActIndex = 0) {
    // Continuous difficulty level in [0.55, 2.15]
    this.level = Math.min(1.35, 0.82 + startActIndex * 0.055);
    this.targetLevel = this.level;
    // Asymmetric growth pace: 1.0 = normal climb, drops to ~0.32 after deaths so recovery is gentle & slow
    this.growthPace = 1.0;
    this.deathsThisAct = 0;
    this.hitsThisAct = 0;
    this.cleanActStreak = 0;
    this.totalDeaths = 0;
  }

  // Smoothly interpolates live difficulty toward target so changes feel fluent mid-play
  update(dt) {
    const rate = this.targetLevel < this.level ? 0.9 : 0.35; // lowers gently, raises even more slowly
    this.level += (this.targetLevel - this.level) * Math.min(1, dt * rate);
  }

  onPlayerHit() {
    this.hitsThisAct++;
    // Tiny fluent easing if taking lots of damage
    if (this.hitsThisAct >= 5) {
      this.targetLevel = Math.max(0.55, this.targetLevel - 0.03);
      this.growthPace = Math.max(0.35, this.growthPace * 0.92);
    }
  }

  onPlayerDeath(isTeamWipe = false) {
    this.deathsThisAct++;
    this.totalDeaths++;
    this.cleanActStreak = 0;

    // Lower difficulty fluently when dying too often
    if (isTeamWipe) {
      this.targetLevel = Math.max(0.55, this.targetLevel - 0.16);
      this.growthPace = Math.max(0.28, this.growthPace * 0.62);
    } else if (this.deathsThisAct >= 2) {
      this.targetLevel = Math.max(0.55, this.targetLevel - 0.10);
      this.growthPace = Math.max(0.32, this.growthPace * 0.72);
    } else {
      // First death gives a tiny cushion and slows upcoming climb slightly
      this.targetLevel = Math.max(0.55, this.targetLevel - 0.035);
      this.growthPace = Math.max(0.45, this.growthPace * 0.88);
    }
  }

  onActComplete() {
    if (this.deathsThisAct === 0 && this.hitsThisAct <= 2) {
      // Breezed through cleanly -> raise difficulty gently, paced by growthPace
      this.cleanActStreak++;
      const baseStep = 0.13;
      this.targetLevel = Math.min(2.15, this.targetLevel + baseStep * this.growthPace);
      // Gradually restore growthPace ONLY after consecutive clean levels
      this.growthPace = Math.min(1.0, this.growthPace + (this.cleanActStreak >= 2 ? 0.16 : 0.09));
    } else if (this.deathsThisAct <= 1) {
      // Normal completion -> modest raise scaled by dampened growthPace
      const baseStep = 0.075;
      this.targetLevel = Math.min(2.15, this.targetLevel + baseStep * this.growthPace);
      this.growthPace = Math.min(1.0, this.growthPace + 0.06);
    } else {
      // Struggled in this act -> keep difficulty comfortable & climb super slowly next time
      this.targetLevel = Math.max(0.55, this.targetLevel - 0.04);
      this.growthPace = Math.max(0.28, this.growthPace * 0.8);
    }

    this.deathsThisAct = 0;
    this.hitsThisAct = 0;
  }

  // --- Gameplay Tuning Multipliers ---
  get enemySpeedMult() {
    // 0.55 -> 0.72x, 1.0 -> 1.0x, 2.15 -> 1.42x
    return 0.72 + ((this.level - 0.55) / 1.6) * 0.70;
  }

  get bossHpBonus() {
    if (this.level < 0.78) return -2;
    if (this.level < 1.15) return 0;
    if (this.level < 1.55) return 1;
    return 2;
  }

  get hazardIntervalMult() {
    // Higher number = more breathing room between wind/owl waves when difficulty is low
    return 1.38 - ((this.level - 0.55) / 1.6) * 0.58;
  }

  get playerInvulnSeconds() {
    return 1.85 - ((this.level - 0.55) / 1.6) * 0.65;
  }

  get podHeartDropChance() {
    // Struggling players get helpful healing hearts out of broken pods
    return this.level < 0.85 ? 0.45 : this.level < 1.1 ? 0.2 : 0.08;
  }

  get label() {
    if (this.level < 0.75) return 'Gentle';
    if (this.level < 1.02) return 'Balanced';
    if (this.level < 1.35) return 'Lively';
    if (this.level < 1.72) return 'Fierce';
    return 'Master';
  }

  get normalized() {
    return Math.max(0, Math.min(1, (this.level - 0.55) / 1.6));
  }
}
