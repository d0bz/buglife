import { GRAVITY, MAX_FALL_SPEED, PLAYER_COLORS } from './config.js';
import { damageEnemy } from './enemies.js';

export class Player {
  constructor(index) {
    this.index = index;
    this.palette = PLAYER_COLORS[index];
    this.active = index === 0;
    this.isGameOver = false;
    this.stats = {
      foodsEaten: 0,
      flowersBloomed: 0,
      enemiesDefeated: 0,
      revives: 0,
      evolutions: 0,
      reincarnations: 0,
      actScores: {}, // actIndex -> weighted points earned in that bug form!
    };
    this.resetForAct(null, 140, 540);
  }

  addActScore(points) {
    if (!this.act) return;
    const idx = this.act.index;
    this.stats.actScores[idx] = (this.stats.actScores[idx] || 0) + points;
  }

  get totalScore() {
    return (
      this.stats.flowersBloomed * 3 +
      this.stats.foodsEaten * 1 +
      this.stats.enemiesDefeated * 4 +
      this.stats.evolutions * 3 +
      this.stats.revives * 5
    );
  }

  get bestActIndex() {
    let bestIdx = this.act ? this.act.index : 0;
    let bestPts = -1;
    for (const [idxStr, pts] of Object.entries(this.stats.actScores)) {
      if (pts > bestPts) {
        bestPts = pts;
        bestIdx = Number(idxStr);
      }
    }
    return bestIdx;
  }

  resetForAct(act, spawnX, spawnY) {
    this.act = act;
    this.phaseIndex = 0; // Start at Birth (Egg / Brood / Seed)
    this.phaseProgress = 0;
    const ph = act ? act.phases[0] : { w: 24, h: 26 };
    this.x = spawnX + this.index * 48;
    this.y = spawnY - ph.h;
    this.w = ph.w;
    this.h = ph.h;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.onGround = false;
    this.coyoteTimer = 0;

    this.maxHp = 4;
    if (this.isGameOver) {
      // Once respawns/hearts are empty, player stays Game Over — do NOT refill hearts!
      this.hp = 0;
      this.isSoul = true;
    } else {
      this.hp = 4;
      this.isSoul = false;
    }
    this.invulnTimer = 0.8;
    this.soulFloatT = 0;

    this.flightFuel = 1.0;
    this.actionCooldown = 0;
    this.specialCooldown = 0;
    this.dashTimer = 0;
    this.rollTimer = 0;
    this.tongueTimer = 0;
    this.tongueRange = 175;
    this.chompTimer = 0;
    this.gustTimer = 0;
    this.camouflaged = false;
    this.shellTucked = false;
    this.sipHits = 0;
    this.cheerBuffTimer = 0;
    this.wiggleTimer = 0;
    this.animT = this.index * 1.5;
    this.projectiles = [];
    this.bannerText = '';
    this.bannerTimer = 0;
  }

  get phase() {
    return this.act.phases[this.phaseIndex];
  }

  get cx() {
    return this.x + this.w / 2;
  }

  get cy() {
    return this.y + this.h / 2;
  }

  setBanner(text, duration = 2.6) {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  evolveTo(newIndex, particles, sound, silent = false) {
    if (!this.act || newIndex <= this.phaseIndex || newIndex >= this.act.phases.length) return;
    const oldBottom = this.y + this.h;
    this.phaseIndex = newIndex;
    this.phaseProgress = 0;
    const ph = this.phase;
    this.w = ph.w;
    this.h = ph.h;
    this.y = oldBottom - this.h - 4;
    this.vy = -220;
    this.flightFuel = ph.maxFlightFuel || 1.0;
    this.hp = Math.min(this.maxHp, this.hp + 1);
    this.stats.evolutions++;
    this.addActScore(3);

    if (!silent) {
      sound.playEvolve();
      if (sound.rumble) sound.rumble(this.index, [22, 30, 22, 30, 55]);
      if (sound.highlight) {
        sound.highlight(
          'evolve',
          this.index,
          this.act.title,
          `Player ${this.index + 1} evolved into ${ph.label}!`,
          newIndex === this.act.phases.length - 1
        );
      }
      particles.emit(this.cx, this.cy, 26, {
        colors: [this.palette.soulPrimary, this.palette.soulGlow, '#ffffff'],
        speedMax: 240,
        lifeMax: 0.95,
        shape: 'spark',
        glow: true,
      });
      particles.addText(this.cx, this.y - 18, `EVOLVED: ${ph.label.toUpperCase()}!`, '#fff4a3', 1.15);
      this.setBanner(`${ph.label}: ${ph.prompt}`, 4.2);
    }
  }

  takeDamage(amount, knockDir, particles, sound, difficulty = null) {
    if (this.invulnTimer > 0 || this.isSoul || this.isGameOver) return;
    this.hp -= amount;
    this.invulnTimer = difficulty ? difficulty.playerInvulnSeconds : 1.4;
    this.vx = knockDir * 240;
    this.vy = -300;
    sound.playHurt();
    if (sound.rumble) sound.rumble(this.index, [45, 30, 75]);
    if (difficulty) difficulty.onPlayerHit();
    particles.emit(this.cx, this.cy, 14, {
      colors: ['#ff595e', '#ffca3a', '#ffffff'],
      speedMax: 200,
    });

    if (this.hp <= 0) {
      this.hp = 0;
      this.isSoul = true;
      this.isGameOver = true;
      this.soulFloatT = 0;
      if (difficulty) difficulty.onPlayerDeath(false);
      if (sound.playGameOver) sound.playGameOver();
      if (sound.rumble) sound.rumble(this.index, [90, 40, 120]);
      particles.emit(this.cx, this.cy, 28, {
        colors: ['#ff595e', this.palette.soulPrimary, '#ffffff'],
        speedMax: 190,
        gravity: -40,
        glow: true,
      });
      particles.addText(this.cx, this.y - 16, `GAME OVER — P${this.index + 1} OUT!`, '#ff595e', 1.15);
    }
  }

  revive(x, y, particles, sound, reviver) {
    this.isSoul = false;
    this.hp = Math.max(2, Math.ceil(this.maxHp * 0.6));
    this.invulnTimer = 2.0;
    this.x = x;
    this.y = y - this.h - 10;
    this.vx = 0;
    this.vy = -260;
    if (reviver && reviver !== this) {
      reviver.stats.revives++;
      reviver.addActScore(5);
      if (sound.highlight && this.act) {
        sound.highlight(
          'revive',
          reviver.index,
          this.act.title,
          `Player ${reviver.index + 1} rescued Player ${this.index + 1}'s Soul!`,
          true
        );
      }
    }
    sound.playRevive();
    if (sound.rumble) sound.rumble(this.index, [20, 25, 35]);
    particles.emit(this.cx, this.cy, 22, {
      colors: [this.palette.soulPrimary, '#ffffff', '#8de086'],
      speedMax: 200,
      glow: true,
    });
    particles.addText(this.cx, this.y - 16, 'SOUL RESTORED!', this.palette.soulPrimary, 1.1);
  }

  update(dt, input, level, otherPlayer, particles, sound, difficulty = null) {
    if (!this.active) return;
    this._difficulty = difficulty;

    this.animT += dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.actionCooldown > 0) this.actionCooldown -= dt;
    if (this.specialCooldown > 0) this.specialCooldown -= dt;
    if (this.dashTimer > 0) this.dashTimer -= dt;
    if (this.rollTimer > 0) this.rollTimer -= dt;
    if (this.tongueTimer > 0) this.tongueTimer -= dt;
    if (this.chompTimer > 0) this.chompTimer -= dt;
    if (this.gustTimer > 0) this.gustTimer -= dt;
    if (this.cheerBuffTimer > 0) this.cheerBuffTimer -= dt;
    if (this.wiggleTimer > 0) this.wiggleTimer -= dt;
    if (this.bannerTimer > 0) this.bannerTimer -= dt;

    // Expire player-woven temporary silk bounce pads
    for (let i = level.bouncers.length - 1; i >= 0; i--) {
      const b = level.bouncers[i];
      if (b.ttl !== undefined) {
        b.ttl -= dt;
        if (b.ttl <= 0) level.bouncers.splice(i, 1);
      }
    }

    // Update projectiles (Silk Spit / Sting-Burst / Twig Snap)
    this._updateProjectiles(dt, level, particles, sound);

    // Out of hearts/respawns -> Game Over for this player (do NOT refill hearts or auto-revive!)
    if (this.isGameOver) {
      this.hp = 0;
      return;
    }

    // If knocked out into Soul Orb mid-act: gently float toward living partner!
    if (this.isSoul) {
      this.soulFloatT += dt;
      if (otherPlayer && otherPlayer.active && !otherPlayer.isSoul) {
        const tx = otherPlayer.cx - Math.sign(otherPlayer.facing || 1) * 60 + input.moveX * 90;
        const ty = otherPlayer.cy - 65 + Math.sin(this.soulFloatT * 3.5) * 18 + input.moveY * 70;
        this.x += (tx - this.cx) * Math.min(1, dt * 4.5);
        this.y += (ty - this.cy) * Math.min(1, dt * 4.5);

        // Partner touches soul orb -> instant revive!
        if (Math.hypot(this.cx - otherPlayer.cx, this.cy - otherPlayer.cy) < 48) {
          this.revive(otherPlayer.cx, otherPlayer.y, particles, sound, otherPlayer);
        }
      } else {
        this.x += input.moveX * 160 * dt;
        this.y += (input.moveY * 140 + Math.sin(this.soulFloatT * 3) * 20) * dt;
      }
      return;
    }

    const ph = this.phase;
    const isEggPhase = this.phaseIndex === 0;
    const isChrysalis =
      (this.act.id === 'butterfly' && ph.id === 'chrysalis') ||
      (this.act.id === 'ladybug' && ph.id === 'ladyPupa') ||
      (this.act.id === 'mosquito' && ph.id === 'tumbler');

    // Camouflage for Branch Insect (Nymph, Branch Mimic, Canopy Elder)
    const canCamo = this.act.id === 'branch' && this.phaseIndex >= 1;
    const wasCamo = this.camouflaged;
    this.camouflaged = canCamo && input.action && this.onGround;
    if (this.camouflaged && !wasCamo) {
      sound.playCamo();
      particles.emit(this.cx, this.cy, 7, { color: '#8ab17d', shape: 'leaf', speedMax: 70 });
    }

    // Armored Shell Retreat for Snail (Spiral & Crystal Dew-Shell)
    const canShellTuck = this.act.id === 'snail' && this.phaseIndex >= 2;
    const wasTucked = this.shellTucked;
    this.shellTucked = canShellTuck && input.action && this.rollTimer <= 0;
    if (this.shellTucked && !wasTucked) {
      sound.playCamo();
      particles.emit(this.cx, this.cy, 6, { color: '#72efdd', speedMax: 65 });
    }

    // --- Egg Hatching & Chrysalis Metamorphosis Interaction ---
    if (isEggPhase || isChrysalis) {
      if (input.actionPressed || input.jumpPressed || (Math.abs(input.moveX) > 0.6 && this.wiggleTimer <= 0)) {
        this.phaseProgress += 1;
        this.wiggleTimer = 0.28;
        this.vy = -120;
        sound.playChomp();
        particles.emit(this.cx, this.cy, 8, {
          colors: ['#fff6b8', this.palette.soulPrimary],
          speedMax: 130,
        });
        const remaining = Math.max(0, ph.threshold - this.phaseProgress);
        if (remaining > 0) {
          particles.addText(
            this.cx,
            this.y - 10,
            isEggPhase ? `Crack! (${remaining})` : `Transform! (${remaining})`,
            '#fff4a3',
            0.9
          );
        } else {
          sound.playHatch();
          this.evolveTo(this.phaseIndex + 1, particles, sound);
        }
      }
    }

    // --- Horizontal Movement ---
    const speedMult = this.cheerBuffTimer > 0 ? 1.24 : 1.0;
    if (this.camouflaged || this.shellTucked) {
      this.vx *= 0.6;
    } else if (this.dashTimer > 0 || this.rollTimer > 0) {
      // Maintain dash / shell roll velocity
    } else {
      const targetVx = input.moveX * ph.speed * speedMult;
      const accel = this.onGround ? 18 : 10;
      this.vx += (targetVx - this.vx) * Math.min(1, accel * dt);
      if (Math.abs(input.moveX) > 0.12) {
        this.facing = input.moveX > 0 ? 1 : -1;
      }
    }

    // Act 3 Wind Gust pushes non-camouflaged players!
    if (level.wind.active && Math.abs(level.wind.strength) > 10 && !this.camouflaged) {
      this.vx += level.wind.strength * dt * 1.15;
    }

    // --- Jumping & Flight ---
    if (this.onGround) {
      this.coyoteTimer = 0.12;
      this.flightFuel = Math.min(ph.maxFlightFuel || 1.0, this.flightFuel + dt * 2.2);
    } else {
      this.coyoteTimer -= dt;
    }

    if (input.jumpPressed && !this.camouflaged && !this.shellTucked) {
      if (this.coyoteTimer > 0) {
        this.vy = -ph.jump;
        this.onGround = false;
        this.coyoteTimer = 0;
        sound.playJump(false);
        particles.emit(this.cx, this.y + this.h, 6, { color: '#d8f3dc', speedMax: 90, gravity: 90 });
      } else if (ph.canFly && this.flightFuel > 0.08) {
        // Wing flutter / hover flap!
        this.vy = Math.min(this.vy, 0) * 0.25 - (this.act.id === 'bee' ? 355 : 330);
        this.flightFuel = Math.max(0, this.flightFuel - 0.16);
        sound.playJump(true);
        particles.emit(this.cx, this.y + this.h * 0.7, 5, {
          color: this.palette.soulGlow,
          speedMax: 80,
          gravity: 30,
        });
      }
    }

    // Gentle glide when holding jump while airborne in flying forms
    let gravScale = 1.0;
    if (ph.canFly && input.jump && this.vy > 0 && this.flightFuel > 0.02) {
      gravScale = ph.flightGravityScale || 0.38;
      this.flightFuel = Math.max(0, this.flightFuel - dt * 0.22);
      this.vy = Math.min(this.vy, 130);
    } else if (!this.onGround && ph.canFly) {
      // Slight air recharge when not gliding so flight feels fun & breezy
      this.flightFuel = Math.min(ph.maxFlightFuel || 1.0, this.flightFuel + dt * 0.12);
    }

    // --- Updrafts ---
    for (const u of level.updrafts) {
      if (this.cx >= u.x && this.cx <= u.x + u.w && this.cy >= u.y && this.cy <= u.y + u.h) {
        const lift = ph.canFly ? u.strength : u.strength * 0.52;
        this.vy -= lift * dt;
        this.vy = Math.max(this.vy, -460);
        this.flightFuel = Math.min(ph.maxFlightFuel || 1.0, this.flightFuel + dt * 1.4);
      }
    }

    // --- Primary Bug Action (X / B / F) ---
    if (input.actionPressed && this.actionCooldown <= 0 && !isEggPhase && !isChrysalis && !canCamo && !canShellTuck) {
      this._performPrimaryAction(level, particles, sound, input);
    }

    // --- Special / Co-op Action (Y / RB / G) ---
    if (input.specialPressed && this.specialCooldown <= 0 && !isEggPhase) {
      this._performSpecialAction(level, otherPlayer, particles, sound);
    }

    // --- Gravity & Physics Integration ---
    if (this.dashTimer <= 0) {
      this.vy += GRAVITY * gravScale * dt;
      if (this.vy > MAX_FALL_SPEED) this.vy = MAX_FALL_SPEED;
    }

    const prevBottom = this.y + this.h;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // World bounds (supports both main level AND isolated Secret Burrow Bonus Chamber!)
    if (level.secretRoom && this.x >= level.secretRoom.minX - 80) {
      if (this.x < level.secretRoom.minX + 10) { this.x = level.secretRoom.minX + 10; this.vx = 0; }
      if (this.x + this.w > level.secretRoom.maxX - 10) { this.x = level.secretRoom.maxX - 10 - this.w; this.vx = 0; }
    } else {
      if (this.x < 20) { this.x = 20; this.vx = 0; }
      if (this.x + this.w > level.length - 20) { this.x = level.length - 20 - this.w; this.vx = 0; }
    }

    // --- Collisions ---
    this.onGround = false;

    // 1. Solid ground blocks
    for (const s of level.solids) {
      if (this.x + this.w > s.x && this.x < s.x + s.w) {
        if (prevBottom <= s.y + 14 && this.y + this.h >= s.y && this.vy >= 0) {
          this.y = s.y - this.h;
          this.vy = 0;
          this.onGround = true;
        }
      }
    }

    // 2. One-way platforms (jump through from below, drop down with Down + Jump? Keep simple: land from above)
    if (this.vy >= 0) {
      for (const pl of level.platforms) {
        if (this.x + this.w > pl.x + 4 && this.x < pl.x + pl.w - 4) {
          if (prevBottom <= pl.y + 14 && this.y + this.h >= pl.y) {
            this.y = pl.y - this.h;
            this.vy = 0;
            this.onGround = true;
          }
        }
      }
    }

    // 3. Co-op Stick Bridge (Act 3) & Snail Shell Bounce (Act 10)!
    if (otherPlayer && otherPlayer.active && !otherPlayer.isSoul && (otherPlayer.camouflaged || otherPlayer.shellTucked) && this.vy >= 0) {
      if (this.x + this.w > otherPlayer.x - 6 && this.x < otherPlayer.x + otherPlayer.w + 6) {
        if (prevBottom <= otherPlayer.y + 14 && this.y + this.h >= otherPlayer.y) {
          this.y = otherPlayer.y - this.h;
          this.vy = -680; // Super co-op spring boost!
          this.onGround = false;
          sound.playJump(false);
          const msg = otherPlayer.shellTucked ? 'SHELL BOUNCE!' : 'BRANCH BOOST!';
          particles.addText(this.cx, this.y - 12, msg, '#95f9c3', 0.95);
          particles.emit(otherPlayer.cx, otherPlayer.y, 10, { color: '#95f9c3', shape: 'leaf' });
        }
      }
    }

    // 4. Bouncers (mushrooms / wax pads / ferns)
    for (const b of level.bouncers) {
      if (b.squash > 0) b.squash = Math.max(0, b.squash - dt * 5);
      if (
        this.vy >= 0 &&
        this.x + this.w > b.x &&
        this.x < b.x + b.w &&
        prevBottom <= b.y + 20 &&
        this.y + this.h >= b.y
      ) {
        this.y = b.y - this.h;
        this.vy = -b.power;
        this.onGround = false;
        this.flightFuel = ph.maxFlightFuel || 1.0;
        b.squash = 1.0;
        sound.playJump(false);
        if (sound.rumble) sound.rumble(this.index, 18);
        particles.emit(b.x + b.w / 2, b.y, 10, { color: '#fff3a8', speedMax: 160 });
      }
    }

    // 5. Fall into ravine/stream recovery
    if (this.y > 760) {
      this.takeDamage(1, -this.facing, particles, sound, difficulty);
      if (!this.isSoul) {
        // Bubble back up safely onto nearest left ground or partner
        if (otherPlayer && otherPlayer.active && !otherPlayer.isSoul) {
          this.x = otherPlayer.x;
          this.y = otherPlayer.y - 60;
        } else {
          this.x = Math.max(100, this.x - 140);
          this.y = level.groundY - 180;
        }
        this.vy = -260;
      }
    }

    // 6. Breakable pods (touch while dashing, rolling, or chomping)
    for (const pod of level.pods) {
      if (pod.broken) continue;
      if (this._overlaps(pod.x, pod.y, pod.w, pod.h)) {
        if (this.dashTimer > 0 || this.rollTimer > 0 || this.chompTimer > 0 || this.gustTimer > 0) {
          this._breakPod(pod, level, particles, sound);
        }
      }
    }

    // 7. Collectibles (Food, Nectar, Royal Jelly, Dew, Hearts)
    for (const f of level.foods) {
      if (f.collected) continue;
      if (Math.hypot(this.cx - f.x, this.cy - f.y) < 34) {
        f.collected = true;
        if (f.kind === 'heart') {
          this.hp = Math.min(this.maxHp, this.hp + 1);
          sound.playRevive();
          if (sound.rumble) sound.rumble(this.index, [20, 25, 35]);
          particles.addText(f.x, f.y - 12, '+1 HEART', '#ff758f', 1.0);
        } else if (f.kind === 'goldenDrop') {
          this.stats.foodsEaten += 3;
          this.addActScore(3);
          this.phaseProgress += 2;
          this.flightFuel = Math.min(ph.maxFlightFuel || 1.0, this.flightFuel + 0.65);
          sound.playEvolve();
          if (sound.rumble) sound.rumble(this.index, [18, 22, 32]);
          particles.emit(f.x, f.y, 18, {
            colors: ['#ffe066', '#ffffff', this.palette.soulPrimary],
            speedMax: 195,
            shape: 'spark',
            glow: true,
          });
          particles.addText(f.x, f.y - 16, 'HIDDEN ★ +3!', '#ffe58f', 1.15);
          if (!isEggPhase && !isChrysalis && this.phaseIndex < this.act.phases.length - 1) {
            if (this.phaseProgress >= ph.threshold) {
              this.evolveTo(this.phaseIndex + 1, particles, sound);
            }
          }
        } else {
          this.stats.foodsEaten++;
          this.addActScore(1);
          this.phaseProgress += f.value;
          this.flightFuel = Math.min(ph.maxFlightFuel || 1.0, this.flightFuel + 0.35);
          sound.playCollect(this.phaseProgress);
          if (sound.highlight && this.stats.foodsEaten % 3 === 1) {
            sound.highlight(
              'food',
              this.index,
              this.act.title,
              `Player ${this.index + 1} feasted as ${ph.label}!`,
              false
            );
          }
          particles.emit(f.x, f.y, 10, {
            colors: ['#ffe066', '#95f9c3', '#ffffff'],
            speedMax: 150,
          });
          // Check automatic evolution!
          if (!isEggPhase && !isChrysalis && this.phaseIndex < this.act.phases.length - 1) {
            if (this.phaseProgress >= ph.threshold) {
              this.evolveTo(this.phaseIndex + 1, particles, sound);
            }
          }
        }
      }
    }

    // 8. Interactive Flowers (bloom on touch or wing gust!)
    for (const fl of level.flowers) {
      if (fl.bloomed) {
        fl.bloomProgress = Math.min(1, fl.bloomProgress + dt * 3);
        continue;
      }
      if (Math.hypot(this.cx - fl.x, this.cy - (fl.y - 45)) < (this.gustTimer > 0 ? 110 : 48)) {
        fl.bloomed = true;
        this.stats.flowersBloomed++;
        this.addActScore(3);
        this.phaseProgress += 1;
        this.flightFuel = Math.min(ph.maxFlightFuel || 1.0, this.flightFuel + 0.5);
        sound.playCollect(5);
        if (sound.highlight) {
          sound.highlight(
            'pollinate',
            this.index,
            this.act.title,
            `Player ${this.index + 1} pollinated a blossom in ${this.act.subtitle}!`,
            true
          );
        }
        particles.emit(fl.x, fl.y - 50, 18, {
          colors: [fl.color, '#fff3a8', '#ffffff'],
          speedMax: 190,
          shape: 'spark',
          glow: true,
        });
        particles.addText(
          fl.x,
          fl.y - 72,
          this.act.id === 'bee' ? 'POLLINATED!' : 'BLOOMED!',
          fl.color,
          1.0
        );
        if (!isEggPhase && !isChrysalis && this.phaseIndex < this.act.phases.length - 1) {
          if (this.phaseProgress >= ph.threshold) {
            this.evolveTo(this.phaseIndex + 1, particles, sound);
          }
        }
      }
    }

    // 9. Metamorphosis Shrines (guarantees players reach later phases!)
    for (const sh of level.shrines) {
      if (sh.usedBy.has(this.index)) continue;
      if (Math.abs(this.cx - sh.x) < 62 && Math.abs(this.cy - (sh.y - 55)) < 85) {
        sh.usedBy.add(this.index);
        if (this.phaseIndex < sh.minPhase) {
          this.evolveTo(sh.minPhase, particles, sound);
        } else {
          this.hp = Math.min(this.maxHp, this.hp + 1);
          sound.playCheer();
          particles.addText(sh.x, sh.y - 80, `${sh.label} Blessing!`, '#fff4a3', 0.95);
        }
      }
    }

    // 10. Checkpoints
    for (const cp of level.checkpoints) {
      if (!cp.activated && Math.abs(this.cx - cp.x) < 55) {
        cp.activated = true;
        sound.playCheer();
        particles.emit(cp.x, cp.y - 50, 20, {
          colors: ['#ffe066', '#62f5ff', '#ffffff'],
          speedMax: 180,
          glow: true,
        });
        particles.addText(cp.x, cp.y - 85, `CHECKPOINT: ${cp.label}`, '#62f5ff', 1.0);
        // Do not revive a player who is already Game Over (0 hearts)
        if (otherPlayer && otherPlayer.active && otherPlayer.isSoul && !otherPlayer.isGameOver) {
          otherPlayer.revive(cp.x, cp.y, particles, sound, this);
        }
      }
    }

    // 11. Enemy collisions (Mario stomp OR Dash/Chomp attack!)
    for (const e of level.enemies) {
      if (!e.alive) continue;
      if (!this._overlaps(e.x, e.y, e.w, e.h)) continue;

      // Stick camouflage protects from Frogs & Mantises; Snail shell tuck blocks ALL enemy damage!
      if (e.spotsMovement && this.camouflaged) continue;
      if (this.shellTucked) {
        e.stunTimer = Math.max(e.stunTimer, 0.5);
        continue;
      }

      const stomping = this.vy > 40 && prevBottom <= e.y + e.h * 0.55;
      if (stomping || this.dashTimer > 0 || this.rollTimer > 0) {
        damageEnemy(e, this.dashTimer > 0 || this.rollTimer > 0 ? 2 : 1, this.facing, particles, sound, this);
        // Mosquito Needle Dart drains energy and heals +1 heart every 2 hits!
        if (this.act.id === 'mosquito' && this.phase.id === 'mosquitoAdult' && this.dashTimer > 0) {
          this.sipHits++;
          if (this.sipHits % 2 === 0 && this.hp < this.maxHp) {
            this.hp++;
            particles.addText(this.cx, this.y - 18, '+1 SIP HEART!', '#ff758f', 0.95);
          }
        }
        this.vy = -410;
        this.flightFuel = ph.maxFlightFuel || 1.0;
        this.invulnTimer = Math.max(this.invulnTimer, 0.35);
      } else if (e.stunTimer <= 0) {
        const knock = this.cx < e.x + e.w / 2 ? -1 : 1;
        this.takeDamage(1, knock, particles, sound, difficulty);
      }
    }
  }

  _performPrimaryAction(level, particles, sound, input = null) {
    const id = this.act.id;
    const ph = this.phase;

    if (id === 'butterfly' && ph.id === 'caterpillar') {
      // Leaf Chomp!
      this.chompTimer = 0.24;
      this.actionCooldown = 0.35;
      sound.playChomp();
      particles.emit(this.cx + this.facing * 26, this.cy, 8, {
        color: '#8de086',
        shape: 'leaf',
        speedMax: 120,
      });
      this._hitEnemiesInRange(this.cx + this.facing * 28, this.cy, 54, 1, level, particles, sound);
      this._hitPodsInRange(this.cx + this.facing * 28, this.cy, 56, level, particles, sound);
    } else if (id === 'butterfly' && ph.id === 'butterfly') {
      // Wing Gust! Pushes away enemies & blooms nearby flowers!
      this.gustTimer = 0.32;
      this.actionCooldown = 0.55;
      sound.playGust();
      particles.emit(this.cx + this.facing * 24, this.cy, 16, {
        colors: ['#fff3a8', this.palette.wingTint, '#ffffff'],
        angleMin: this.facing > 0 ? -0.6 : Math.PI - 0.6,
        angleMax: this.facing > 0 ? 0.6 : Math.PI + 0.6,
        speedMin: 160,
        speedMax: 340,
        gravity: 0,
        shape: 'ring',
      });
      this._hitEnemiesInRange(this.cx + this.facing * 68, this.cy, 95, 1, level, particles, sound);
      this._hitPodsInRange(this.cx + this.facing * 68, this.cy, 95, level, particles, sound);
    } else if (id === 'bee' && ph.id === 'larva') {
      // Jelly Roll forward!
      this.dashTimer = 0.22;
      this.actionCooldown = 0.5;
      this.vx = this.facing * 430;
      this.vy = -120;
      sound.playBuzzDash();
      particles.emit(this.cx, this.cy, 10, { color: '#ffd166', speedMax: 150 });
    } else if (id === 'bee') {
      // Buzz Dash! (Forager & Elder Guardian)
      const isElder = ph.id === 'guardian';
      this.dashTimer = isElder ? 0.24 : 0.19;
      this.actionCooldown = isElder ? 0.45 : 0.55;
      this.vx = this.facing * (isElder ? 590 : 510);
      this.vy = 0;
      sound.playBuzzDash();
      particles.emit(this.cx, this.cy, 14, {
        colors: ['#ffd166', '#ff9f1c', '#ffffff'],
        speedMax: 180,
        gravity: 0,
        glow: true,
      });
    } else if (id === 'frog' && ph.id === 'tadpole') {
      // Tadpole Tail Dash!
      this.dashTimer = 0.22;
      this.actionCooldown = 0.48;
      this.vx = this.facing * 450;
      this.vy = -100;
      sound.playJump(true);
      particles.emit(this.cx, this.cy, 10, { color: '#72efdd', speedMax: 150 });
    } else if (id === 'frog') {
      // Froglet / Tree Frog Sticky Tongue Lash!
      const range = ph.id === 'treefrog' ? 210 : 155;
      this.tongueRange = range;
      this.tongueTimer = 0.22;
      this.actionCooldown = 0.42;
      sound.playTongue();
      const tipX = this.cx + this.facing * range;
      const tipY = this.cy - 6;
      particles.emit(tipX, tipY, 8, { color: '#ff8fab', speedMax: 110, gravity: 40 });

      // Snatch any food along the tongue line!
      for (const f of level.foods) {
        if (f.collected) continue;
        const dx = (f.x - this.cx) * this.facing;
        const dy = Math.abs(f.y - tipY);
        if (dx >= 0 && dx <= range + 28 && dy <= 48) {
          f.collected = true;
          if (f.kind === 'heart') {
            this.hp = Math.min(this.maxHp, this.hp + 1);
            sound.playRevive();
    if (sound.rumble) sound.rumble(this.index, [20, 25, 35]);
            particles.addText(f.x, f.y - 12, '+1 HEART', '#ff758f', 1.0);
          } else {
            this.stats.foodsEaten++;
          this.addActScore(1);
            this.phaseProgress += f.value;
            sound.playCollect(this.phaseProgress);
            particles.addText(f.x, f.y - 12, 'SLURP!', '#ff8fab', 0.9);
            if (this.phaseIndex < this.act.phases.length - 1 && this.phaseProgress >= ph.threshold) {
              this.evolveTo(this.phaseIndex + 1, particles, sound);
            }
          }
        }
      }
      // Hit enemies & pods along tongue line
      for (const e of level.enemies) {
        if (!e.alive) continue;
        const dx = (e.x + e.w / 2 - this.cx) * this.facing;
        const dy = Math.abs(e.y + e.h / 2 - tipY);
        if (dx >= 0 && dx <= range + e.w * 0.5 && dy <= 52) {
          damageEnemy(e, ph.id === 'treefrog' ? 2 : 1, this.facing, particles, sound, this);
        }
      }
      for (const pod of level.pods) {
        if (pod.broken) continue;
        const dx = (pod.x + pod.w / 2 - this.cx) * this.facing;
        const dy = Math.abs(pod.y + pod.h / 2 - tipY);
        if (dx >= 0 && dx <= range + 24 && dy <= 52) {
          this._breakPod(pod, level, particles, sound);
        }
      }
    } else if (id === 'ladybug' && ph.id === 'ladyLarva') {
      // Spiky Larva Aphid Chomp!
      this.chompTimer = 0.24;
      this.actionCooldown = 0.34;
      sound.playChomp();
      particles.emit(this.cx + this.facing * 26, this.cy, 8, { color: '#ff9f1c', speedMax: 130 });
      this._hitEnemiesInRange(this.cx + this.facing * 30, this.cy, 58, 1, level, particles, sound);
      this._hitPodsInRange(this.cx + this.facing * 30, this.cy, 58, level, particles, sound);
    } else if (id === 'ladybug') {
      // Seven-Spot Ladybug Shell Roll!
      this.rollTimer = 0.32;
      this.actionCooldown = 0.56;
      this.vx = this.facing * 540;
      sound.playShellRoll();
      particles.emit(this.cx, this.cy, 14, {
        colors: ['#e63946', '#ffbe0b', '#ffffff'],
        speedMax: 170,
        shape: 'spark',
      });
    } else if (id === 'spider') {
      // Web Snare Shot!
      this.actionCooldown = 0.42;
      sound.playWebShot();
      this.projectiles.push({
        x: this.cx + this.facing * 20,
        y: this.cy - 2,
        vx: this.facing * 540,
        vy: -30,
        radius: 11,
        life: 0.85,
        color: '#e0fbfc',
        dmg: ph.id === 'orbWeaver' ? 2 : 1,
        isWeb: true,
      });
    } else if (id === 'mosquito') {
      // Wriggle Zip / Needle Dart!
      const isAdult = ph.id === 'mosquitoAdult';
      this.dashTimer = isAdult ? 0.22 : 0.19;
      this.actionCooldown = isAdult ? 0.44 : 0.5;
      this.vx = this.facing * (isAdult ? 590 : 450);
      this.vy = isAdult ? 0 : -110;
      sound.playBuzzDash();
      particles.emit(this.cx, this.cy, 12, {
        colors: ['#72efdd', '#ff758f', '#ffffff'],
        speedMax: 180,
        gravity: 0,
      });
    } else if (id === 'bird' && ph.id === 'hatchling') {
      // Hatchling Quick Peck!
      this.chompTimer = 0.22;
      this.actionCooldown = 0.34;
      sound.playChomp();
      particles.emit(this.cx + this.facing * 24, this.cy, 8, { color: '#ffd166', speedMax: 130 });
      this._hitEnemiesInRange(this.cx + this.facing * 28, this.cy, 56, 1, level, particles, sound);
      this._hitPodsInRange(this.cx + this.facing * 28, this.cy, 56, level, particles, sound);
    } else if (id === 'bird') {
      // Wing Swoop / Sky Dive!
      const isSky = ph.id === 'skyBird';
      this.dashTimer = isSky ? 0.26 : 0.21;
      this.actionCooldown = isSky ? 0.46 : 0.54;
      this.vx = this.facing * (isSky ? 610 : 510);
      this.vy = this.onGround ? -120 : 60;
      sound.playGust();
      particles.emit(this.cx, this.cy, 14, {
        colors: ['#ffd166', '#7cc4fa', '#ffffff'],
        speedMax: 190,
        gravity: 0,
        glow: true,
      });
    } else if (id === 'scorpion' && ph.id === 'scorpling') {
      // Scorpling Claw Pinch!
      this.chompTimer = 0.24;
      this.actionCooldown = 0.34;
      sound.playChomp();
      particles.emit(this.cx + this.facing * 26, this.cy, 10, { color: '#ff9f1c', speedMax: 140 });
      this._hitEnemiesInRange(this.cx + this.facing * 32, this.cy, 62, 1, level, particles, sound);
      this._hitPodsInRange(this.cx + this.facing * 32, this.cy, 62, level, particles, sound);
    } else if (id === 'scorpion') {
      // Pincer Charge / Armored Sand Dash!
      const isEmp = ph.id === 'emperorScorp';
      this.dashTimer = isEmp ? 0.28 : 0.22;
      this.actionCooldown = isEmp ? 0.48 : 0.55;
      this.vx = this.facing * (isEmp ? 560 : 490);
      sound.playShellRoll();
      particles.emit(this.cx, this.cy + 8, 14, { color: '#f7c873', speedMax: 170 });
    } else if (id === 'snail' && ph.id === 'babySnail') {
      // Baby Snail Slime Glide burst!
      this.dashTimer = 0.24;
      this.actionCooldown = 0.48;
      this.vx = this.facing * 420;
      sound.playGust();
      particles.emit(this.cx, this.y + this.h, 10, { color: '#72efdd', speedMax: 120 });
    } else if (id === 'grasshopper') {
      // Explosive Spring Kick!
      const isGold = ph.id === 'goldenHopper';
      this.dashTimer = 0.26;
      this.actionCooldown = isGold ? 0.46 : 0.54;
      this.vx = this.facing * (isGold ? 560 : 480);
      this.vy = isGold ? -380 : -320;
      this.onGround = false;
      sound.playJump(false);
      particles.emit(this.cx, this.y + this.h, 14, {
        colors: ['#ffd166', '#9bbf3b', '#ffffff'],
        speedMax: 200,
      });
    } else if (id === 'dragonfly') {
      // Water Naiad Jet Snap OR 360° Omni-Zip Dash!
      const isAce = ph.id === 'dragonflyAdult';
      const isNymph = ph.id === 'dragonNymph';
      this.dashTimer = isAce ? 0.24 : 0.20;
      this.actionCooldown = isAce ? 0.40 : 0.48;
      let dx = input && Math.abs(input.moveX) > 0.15 ? input.moveX : this.facing;
      let dy = !isNymph && input && Math.abs(input.moveY) > 0.15 ? input.moveY : 0;
      const len = Math.hypot(dx, dy) || 1;
      const speed = isAce ? 650 : isNymph ? 470 : 560;
      this.vx = (dx / len) * speed;
      this.vy = isNymph ? -110 : (dy / len) * speed;
      sound.playBuzzDash();
      particles.emit(this.cx, this.cy, 16, {
        colors: [this.palette.bodyLight, '#ffffff', '#ffd166'],
        speedMax: 210,
        gravity: 0,
        shape: 'spark',
        glow: true,
      });
    }
  }

  _performSpecialAction(level, otherPlayer, particles, sound) {
    this.specialCooldown = 0.85;
    const id = this.act.id;
    const ph = this.phase;

    // 1. Co-op Cheer / Waggle Dance if partner is close!
    if (otherPlayer && otherPlayer.active) {
      const dist = Math.hypot(this.cx - otherPlayer.cx, this.cy - otherPlayer.cy);
      if (otherPlayer.isSoul && dist < 130) {
        otherPlayer.revive(this.cx, this.y, particles, sound, this);
        return;
      }
      if (!otherPlayer.isSoul && dist < 160) {
        this.cheerBuffTimer = 4.0;
        otherPlayer.cheerBuffTimer = 4.0;
        sound.playCheer();
        particles.emit((this.cx + otherPlayer.cx) / 2, (this.cy + otherPlayer.cy) / 2, 18, {
          colors: ['#62f5ff', '#ff77c8', '#ffe066'],
          shape: 'spark',
          glow: true,
        });
        particles.addText(
          (this.cx + otherPlayer.cx) / 2,
          Math.min(this.y, otherPlayer.y) - 20,
          id === 'bee' ? 'WAGGLE BOOST!' : 'SOUL HARMONY!',
          '#fff4a3',
          1.0
        );
        // Help partner metamorphose faster if they are in Chrysalis / Pupa / Tumbler!
        if (
          otherPlayer.phase.id === 'chrysalis' ||
          otherPlayer.phase.id === 'ladyPupa' ||
          otherPlayer.phase.id === 'tumbler'
        ) {
          otherPlayer.phaseProgress += 2;
          if (otherPlayer.phaseProgress >= otherPlayer.phase.threshold) {
            otherPlayer.evolveTo(otherPlayer.phaseIndex + 1, particles, sound);
          }
        }
      }
    }

    // 2. Species Special Projectile / Burst
    if (id === 'butterfly' && ph.id === 'caterpillar') {
      // Silk Spit
      sound.playGust();
      this.projectiles.push({
        x: this.cx + this.facing * 20,
        y: this.cy,
        vx: this.facing * 480,
        vy: -40,
        radius: 9,
        life: 0.75,
        color: '#f1faee',
        dmg: 1,
      });
    } else if (id === 'bee' && ph.id === 'guardian') {
      // Elder Guardian Sting-Burst (radial honey-energy shockwave!)
      sound.playBuzzDash();
      particles.emit(this.cx, this.cy, 22, {
        colors: ['#ffd166', '#ff6b6b', '#ffffff'],
        speedMin: 140,
        speedMax: 320,
        gravity: 0,
        shape: 'spark',
        glow: true,
      });
      this._hitEnemiesInRange(this.cx, this.cy, 130, 2, level, particles, sound);
      this._hitPodsInRange(this.cx, this.cy, 130, level, particles, sound);
    } else if (id === 'branch' && this.phaseIndex >= 1) {
      // Twig Snap projectile (knocks pinecones & stuns predators)
      sound.playChomp();
      this.projectiles.push({
        x: this.cx + this.facing * 24,
        y: this.cy - 4,
        vx: this.facing * 520,
        vy: -55,
        radius: 10,
        life: 0.7,
        color: '#a3b18a',
        dmg: 1,
      });
    } else if (id === 'frog' && this.phaseIndex >= 2) {
      // Croak Shockwave! Stuns & knocks back nearby predators!
      sound.playCroak();
      particles.emit(this.cx, this.cy, 20, {
        colors: ['#72efdd', '#95f9c3', '#ffffff'],
        speedMin: 120,
        speedMax: 290,
        gravity: 0,
        shape: 'ring',
        glow: true,
      });
      particles.addText(this.cx, this.y - 18, 'RIBBIT WAVE!', '#72efdd', 1.0);
      this._hitEnemiesInRange(this.cx, this.cy, 145, ph.id === 'treefrog' ? 2 : 1, level, particles, sound);
      this._hitPodsInRange(this.cx, this.cy, 145, level, particles, sound);
    } else if (id === 'ladybug' && ph.id === 'ladybugAdult') {
      // Lucky Seven-Spot Aura!
      sound.playCheer();
      this.cheerBuffTimer = 4.5;
      particles.emit(this.cx, this.cy, 22, {
        colors: ['#ff4d6d', '#ffe066', '#ffffff'],
        speedMin: 100,
        speedMax: 260,
        gravity: 0,
        shape: 'spark',
        glow: true,
      });
      particles.addText(this.cx, this.y - 18, 'LUCKY AURA!', '#ffe066', 1.0);
      this._hitEnemiesInRange(this.cx, this.cy, 120, 1, level, particles, sound);
    } else if (id === 'spider' && this.phaseIndex >= 2) {
      // Weave a temporary bouncy Silk Web Trampoline right under you (great for co-op!)
      sound.playWebShot();
      const myPads = level.bouncers.filter((b) => b.owner === this.index);
      if (myPads.length >= 2) {
        const idx = level.bouncers.indexOf(myPads[0]);
        if (idx >= 0) level.bouncers.splice(idx, 1);
      }
      level.bouncers.push({
        x: this.cx - 38,
        y: this.y + this.h - 4,
        w: 76,
        h: 22,
        power: 790,
        style: 'silkPad',
        squash: 0.8,
        ttl: 11.0,
        owner: this.index,
      });
      this.vy = -520; // Instant bounce up off your newly woven web!
      particles.emit(this.cx, this.y + this.h, 14, { color: '#e0fbfc', speedMax: 150, glow: true });
      particles.addText(this.cx, this.y - 14, 'BOUNCE WEB!', '#e0fbfc', 0.95);
    } else if (id === 'mosquito' && ph.id === 'mosquitoAdult') {
      // High-Pitch Buzz Wave!
      sound.playBuzzDash();
      particles.emit(this.cx, this.cy, 20, {
        colors: ['#72efdd', '#ffd166', '#ffffff'],
        speedMin: 120,
        speedMax: 280,
        gravity: 0,
        shape: 'ring',
        glow: true,
      });
      particles.addText(this.cx, this.y - 16, 'SONIC BUZZ!', '#72efdd', 1.0);
      this._hitEnemiesInRange(this.cx, this.cy, 145, 1, level, particles, sound);
      this._hitPodsInRange(this.cx, this.cy, 145, level, particles, sound);
    } else if (id === 'bird' && ph.id === 'skyBird') {
      // Dawn Melody! Blooms nearby flowers & boosts speed!
      sound.playBirdSong();
      this.cheerBuffTimer = 4.5;
      particles.emit(this.cx, this.cy, 22, {
        colors: ['#fff3b0', '#7cc4fa', '#ffd166'],
        speedMin: 110,
        speedMax: 260,
        gravity: -40,
        shape: 'spark',
        glow: true,
      });
      particles.addText(this.cx, this.y - 18, 'DAWN MELODY!', '#fff3b0', 1.0);
      this._hitEnemiesInRange(this.cx, this.cy, 140, 2, level, particles, sound);
      this._hitPodsInRange(this.cx, this.cy, 140, level, particles, sound);
    } else if (id === 'scorpion' && this.phaseIndex >= 2) {
      // Venom Tail Bolt! (Emperor fires twin bolts!)
      sound.playVenomBolt();
      const bolts = ph.id === 'emperorScorp' ? [-70, -10] : [-40];
      for (const vy of bolts) {
        this.projectiles.push({
          x: this.cx + this.facing * 18,
          y: this.cy - 10,
          vx: this.facing * 560,
          vy,
          radius: 10,
          life: 0.85,
          color: '#ffbe0b',
          dmg: 2,
          isWeb: true,
        });
      }
      particles.addText(this.cx, this.y - 16, 'VENOM BOLT!', '#ffbe0b', 0.95);
    } else if (id === 'snail' && this.phaseIndex >= 2) {
      // Turbo Shell Spin! (Slides forward like a Mario Koopa shell!)
      this.shellTucked = false;
      this.rollTimer = ph.id === 'elderSnail' ? 0.55 : 0.42;
      this.vx = this.facing * (ph.id === 'elderSnail' ? 580 : 490);
      sound.playShellRoll();
      particles.emit(this.cx, this.cy + 6, 16, {
        colors: ['#72efdd', '#c77dff', '#ffffff'],
        speedMax: 190,
        glow: true,
      });
      particles.addText(this.cx, this.y - 16, 'TURBO SHELL!', '#72efdd', 1.0);
    } else if (id === 'grasshopper' && this.phaseIndex >= 2) {
      // Chirping Symphony!
      sound.playChirpWave();
      this.cheerBuffTimer = 4.5;
      particles.emit(this.cx, this.cy, 22, {
        colors: ['#ffd166', '#9bbf3b', '#ffffff'],
        speedMin: 120,
        speedMax: 290,
        gravity: 0,
        shape: 'ring',
        glow: true,
      });
      particles.addText(this.cx, this.y - 18, 'CHIRP SYMPHONY!', '#ffd166', 1.0);
      this._hitEnemiesInRange(this.cx, this.cy, 155, 2, level, particles, sound);
      this._hitPodsInRange(this.cx, this.cy, 155, level, particles, sound);
    } else if (id === 'dragonfly' && this.phaseIndex >= 2) {
      // Prism Sonic Burst! Rainbow shockwave + refills partner's wing stamina!
      sound.playBirdSong();
      this.cheerBuffTimer = 4.5;
      this.flightFuel = ph.maxFlightFuel || 1.2;
      if (otherPlayer && otherPlayer.active && !otherPlayer.isSoul) {
        otherPlayer.flightFuel = otherPlayer.phase.maxFlightFuel || 1.2;
        otherPlayer.cheerBuffTimer = 4.5;
      }
      particles.emit(this.cx, this.cy, 26, {
        colors: ['#62f5ff', '#ff77c8', '#ffe066', '#7ef3eb', '#ffffff'],
        speedMin: 130,
        speedMax: 320,
        gravity: 0,
        shape: 'spark',
        glow: true,
      });
      particles.addText(this.cx, this.y - 18, 'PRISM BURST!', '#7ef3eb', 1.05);
      this._hitEnemiesInRange(this.cx, this.cy, 160, 2, level, particles, sound);
      this._hitPodsInRange(this.cx, this.cy, 160, level, particles, sound);
    }
  }

  _updateProjectiles(dt, level, particles, sound) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.vy += 180 * dt;

      let hit = false;
      for (const e of level.enemies) {
        if (!e.alive) continue;
        if (
          pr.x + pr.radius > e.x &&
          pr.x - pr.radius < e.x + e.w &&
          pr.y + pr.radius > e.y &&
          pr.y - pr.radius < e.y + e.h
        ) {
          damageEnemy(e, pr.dmg, Math.sign(pr.vx), particles, sound, this);
          if (pr.isWeb && e.alive) {
            e.stunTimer = Math.max(e.stunTimer, 2.2); // Web snare wraps foes longer!
            particles.addText(e.x + e.w / 2, e.y - 12, 'WEBBED!', '#e0fbfc', 0.9);
          }
          hit = true;
          break;
        }
      }
      if (!hit) {
        for (const pod of level.pods) {
          if (pod.broken) continue;
          if (
            pr.x + pr.radius > pod.x &&
            pr.x - pr.radius < pod.x + pod.w &&
            pr.y + pr.radius > pod.y &&
            pr.y - pr.radius < pod.y + pod.h
          ) {
            this._breakPod(pod, level, particles, sound);
            hit = true;
            break;
          }
        }
      }
      if (hit) this.projectiles.splice(i, 1);
    }
  }

  _hitEnemiesInRange(x, y, radius, dmg, level, particles, sound) {
    for (const e of level.enemies) {
      if (!e.alive) continue;
      if (Math.hypot(x - (e.x + e.w / 2), y - (e.y + e.h / 2)) <= radius + e.w * 0.4) {
        damageEnemy(e, dmg, this.facing, particles, sound, this);
      }
    }
  }

  _hitPodsInRange(x, y, radius, level, particles, sound) {
    for (const pod of level.pods) {
      if (pod.broken) continue;
      if (Math.hypot(x - (pod.x + pod.w / 2), y - (pod.y + pod.h / 2)) <= radius + 24) {
        this._breakPod(pod, level, particles, sound);
      }
    }
  }

  _breakPod(pod, level, particles, sound) {
    pod.broken = true;
    sound.playChomp();
    particles.emit(pod.x + pod.w / 2, pod.y + pod.h / 2, 16, {
      colors: ['#ffe066', '#8de086', '#f4a261'],
      speedMax: 220,
    });
    // Spawn 2 bonus treats (plus adaptive healing heart if struggling!)
    const kind =
      this.act.id === 'butterfly' ? 'berry' :
      this.act.id === 'bee' ? 'pollen' :
      this.act.id === 'branch' ? 'bud' :
      this.act.id === 'frog' ? 'fly' :
      this.act.id === 'ladybug' ? 'aphidTreat' :
      this.act.id === 'spider' ? 'moth' :
      this.act.id === 'mosquito' ? 'nectar' :
      this.act.id === 'bird' ? 'berry' :
      this.act.id === 'scorpion' ? 'cactusFruit' :
      this.act.id === 'snail' ? 'dew' :
      this.act.id === 'grasshopper' ? 'wheatGrain' : 'fly';
    const dropHeart = this._difficulty && Math.random() < this._difficulty.podHeartDropChance;
    level.foods.push(
      { id: `drop1_${pod.x}`, x: pod.x + 8, y: pod.y - 18, baseY: pod.y - 18, kind, value: 1, collected: false, bobOffset: 0 },
      { id: `drop2_${pod.x}`, x: pod.x + 36, y: pod.y - 26, baseY: pod.y - 26, kind: dropHeart ? 'heart' : kind, value: 1, collected: false, bobOffset: 1.5 }
    );
  }

  _overlaps(x, y, w, h) {
    return this.x < x + w && this.x + this.w > x && this.y < y + h && this.y + this.h > y;
  }
}
