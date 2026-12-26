// Fluent & Noticeable Dynamic Difficulty Adjustment (DDA)
// Escalates clearly with each completed level (enemy speed, extra patrols, swoop AI,
// stinger projectiles, tighter invuln frames), lowers smoothly when players die often,
// and dampens future climb speed after a tough level so recovery feels fluent & fair.

export class DifficultyManager {
  constructor() {
    this.reset();
  }

  reset(startActIndex = 0) {
    // Continuous difficulty level in [0.60, 2.35]
    this.level = Math.min(1.65, 0.85 + startActIndex * 0.09);
    this.targetLevel = this.level;
    // Asymmetric growth pace: 1.0 = full climb, drops to ~0.32 after deaths so climb back is gentle
    this.growthPace = 1.0;
    this.deathsThisAct = 0;
    this.hitsThisAct = 0;
    this.cleanActStreak = 0;
    this.totalDeaths = 0;
  }

  update(dt) {
    const rate = this.targetLevel < this.level ? 1.1 : 0.45;
    this.level += (this.targetLevel - this.level) * Math.min(1, dt * rate);
  }

  onPlayerHit() {
    this.hitsThisAct++;
    if (this.hitsThisAct >= 4) {
      this.targetLevel = Math.max(0.60, this.targetLevel - 0.045);
      this.growthPace = Math.max(0.35, this.growthPace * 0.90);
    }
  }

  onPlayerDeath(isTeamWipe = false) {
    this.deathsThisAct++;
    this.totalDeaths++;
    this.cleanActStreak = 0;

    if (isTeamWipe) {
      this.targetLevel = Math.max(0.60, this.targetLevel - 0.24);
      this.growthPace = Math.max(0.30, this.growthPace * 0.60);
    } else if (this.deathsThisAct >= 2) {
      this.targetLevel = Math.max(0.60, this.targetLevel - 0.14);
      this.growthPace = Math.max(0.34, this.growthPace * 0.72);
    } else {
      this.targetLevel = Math.max(0.60, this.targetLevel - 0.05);
      this.growthPace = Math.max(0.45, this.growthPace * 0.86);
    }
  }

  onActComplete() {
    if (this.deathsThisAct === 0 && this.hitsThisAct <= 2) {
      // Breezed through -> noticeably raise difficulty for the next level!
      this.cleanActStreak++;
      const baseStep = 0.24;
      this.targetLevel = Math.min(2.35, this.targetLevel + baseStep * this.growthPace);
      this.growthPace = Math.min(1.0, this.growthPace + (this.cleanActStreak >= 2 ? 0.16 : 0.09));
    } else if (this.deathsThisAct <= 1) {
      // Solid completion -> steady noticeable raise scaled by dampened growthPace
      const baseStep = 0.15;
      this.targetLevel = Math.min(2.35, this.targetLevel + baseStep * this.growthPace);
      this.growthPace = Math.min(1.0, this.growthPace + 0.06);
    } else {
      // Struggled -> ease slightly and keep upcoming climb gentle & slow
      this.targetLevel = Math.max(0.60, this.targetLevel - 0.06);
      this.growthPace = Math.max(0.30, this.growthPace * 0.78);
    }

    this.deathsThisAct = 0;
    this.hitsThisAct = 0;
    // Immediately advance level most of the way to targetLevel on act transition
    // so the very next act's banner, enemy speed, and spawns feel noticeably stepped up!
    this.level += (this.targetLevel - this.level) * 0.78;
  }

  // --- Noticeable Gameplay Tuning Multipliers ---
  get enemySpeedMult() {
    // 0.60 -> 0.78x (Gentle), 1.0 -> 1.12x, 1.5 -> 1.54x, 2.35 -> 2.15x (Master!)
    return 0.78 + ((this.level - 0.60) / 1.75) * 1.37;
  }

  get extraEnemiesCount() {
    // Use targetLevel so buildLevel(nextAct, difficulty) spawns the next tier's patrols immediately
    const lvl = this.targetLevel;
    if (lvl < 0.98) return 0;
    if (lvl < 1.25) return 2;
    if (lvl < 1.58) return 4;
    if (lvl < 1.92) return 6;
    return 8;
  }

  get enemiesSwoopAtPlayers() {
    // Flying predators actively dive/track players once difficulty reaches Lively+
    return this.level >= 1.12;
  }

  get enemiesShootSpikes() {
    // Tough predators & bosses fire dodgeable thorn/stinger bolts at Fierce+
    return this.level >= 1.42;
  }

  get enemyShootCooldown() {
    return Math.max(1.5, 3.4 - (this.level - 1.4) * 1.4);
  }

  get bossHpBonus() {
    const lvl = this.targetLevel;
    if (lvl < 0.85) return -1;
    if (lvl < 1.20) return 0;
    if (lvl < 1.55) return 2;
    if (lvl < 1.90) return 3;
    return 4;
  }

  get hazardIntervalMult() {
    return Math.max(0.55, 1.35 - ((this.level - 0.60) / 1.75) * 0.78);
  }

  get playerInvulnSeconds() {
    return Math.max(0.85, 1.80 - ((this.level - 0.60) / 1.75) * 0.92);
  }

  get podHeartDropChance() {
    return this.level < 0.90 ? 0.50 : this.level < 1.20 ? 0.22 : 0.08;
  }

  get label() {
    if (this.level < 0.82) return 'Gentle';
    if (this.level < 1.12) return 'Balanced';
    if (this.level < 1.42) return 'Lively';
    if (this.level < 1.78) return 'Fierce';
    return 'Master';
  }

  get flavorHint() {
    if (this.level < 0.82) return 'Calm breeze & extra healing drops';
    if (this.level < 1.12) return 'Balanced garden patrols';
    if (this.level < 1.42) return 'Faster foes & swooping aerial hunters!';
    if (this.level < 1.78) return 'Extra patrols & predator stinger bolts!';
    return 'Relentless swarm & rapid boss attacks!';
  }

  get normalized() {
    return Math.max(0, Math.min(1, (this.level - 0.60) / 1.75));
  }
}
