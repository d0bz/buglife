export function createEnemy(type, x, y, minX, maxX) {
  const specs = {
    beetle: { w: 42, h: 28, speed: 75, hp: 1, flying: false, color: '#3b4a6b' },
    aphid: { w: 30, h: 22, speed: 55, hp: 1, flying: false, color: '#8ac926' },
    acorn: { w: 32, h: 32, speed: 135, hp: 1, flying: false, color: '#8d5524' },
    wasp: { w: 40, h: 26, speed: 120, hp: 1, flying: true, color: '#f4a261' },
    sparrow: { w: 56, h: 34, speed: 175, hp: 2, flying: true, color: '#8d6e63' },
    mite: { w: 34, h: 24, speed: 95, hp: 1, flying: false, color: '#b56576' },
    hornet: { w: 48, h: 30, speed: 145, hp: 2, flying: true, color: '#e76f51' },
    giantHornet: { w: 86, h: 56, speed: 165, hp: 5, flying: true, color: '#d62828', isBoss: true },
    frog: { w: 50, h: 36, speed: 60, hp: 2, flying: false, color: '#52b788', spotsMovement: true },
    mantis: { w: 52, h: 48, speed: 90, hp: 2, flying: false, color: '#70e000', spotsMovement: true },
    dragonfly: { w: 48, h: 24, speed: 165, hp: 1, flying: true, color: '#48cae4' },
    heron: { w: 68, h: 42, speed: 175, hp: 2, flying: true, color: '#e5e5e5' },
    ant: { w: 38, h: 24, speed: 115, hp: 1, flying: false, color: '#9b2226' },
    gardenSpider: { w: 46, h: 30, speed: 95, hp: 2, flying: false, color: '#3c096c' },
    bat: { w: 52, h: 30, speed: 160, hp: 1, flying: true, color: '#5a189a' },
    giantWasp: { w: 88, h: 56, speed: 170, hp: 5, flying: true, color: '#9d4edd', isBoss: true },
    crow: { w: 58, h: 36, speed: 175, hp: 1, flying: true, color: '#2b2d42' },
    hawk: { w: 72, h: 42, speed: 190, hp: 2, flying: true, color: '#8d5524' },
    desertBeetle: { w: 46, h: 30, speed: 105, hp: 2, flying: false, color: '#b5651d' },
    sandViper: { w: 58, h: 24, speed: 120, hp: 2, flying: false, color: '#d4a373' },
    giantMantis: { w: 84, h: 64, speed: 160, hp: 5, flying: true, color: '#70e000', isBoss: true },
  };
  const s = specs[type] || specs.beetle;
  return {
    type,
    x,
    y: s.flying ? y : y - s.h,
    baseY: s.flying ? y : y - s.h,
    w: s.w,
    h: s.h,
    vx: s.speed,
    vy: 0,
    speed: s.speed,
    minX,
    maxX,
    hp: s.hp,
    maxHp: s.hp,
    flying: s.flying,
    color: s.color,
    isBoss: Boolean(s.isBoss),
    spotsMovement: Boolean(s.spotsMovement),
    alive: true,
    stunTimer: 0,
    hurtTimer: 0,
    animT: Math.random() * 10,
    lungeTimer: 0,
    shootTimer: 1.5 + Math.random() * 1.8,
    facing: 1,
  };
}

export function updateEnemies(level, players, dt, particles, sound, difficulty = null) {
  const spdMult = difficulty ? difficulty.enemySpeedMult : 1.0;
  const swoopActive = difficulty ? difficulty.enemiesSwoopAtPlayers : false;
  const shootActive = difficulty ? difficulty.enemiesShootSpikes : false;
  const shootCd = difficulty ? difficulty.enemyShootCooldown : 2.8;

  if (!level.enemyShots) level.enemyShots = [];

  // Update active enemy projectiles (thorn / stinger bolts at Fierce+ difficulty!)
  for (let i = level.enemyShots.length - 1; i >= 0; i--) {
    const s = level.enemyShots[i];
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.life <= 0) {
      level.enemyShots.splice(i, 1);
      continue;
    }
    let hitPlayer = false;
    for (const p of players) {
      if (!p.active || p.isSoul || p.shellTucked || p.camouflaged) continue;
      if (Math.hypot(p.cx - s.x, p.cy - s.y) < 20) {
        p.takeDamage(1, Math.sign(s.vx) || 1, particles, sound, difficulty);
        hitPlayer = true;
        break;
      }
    }
    if (hitPlayer) level.enemyShots.splice(i, 1);
  }

  for (const e of level.enemies) {
    if (!e.alive) continue;
    e.animT += dt;
    if (e.hurtTimer > 0) e.hurtTimer -= dt;
    if (e.stunTimer > 0) {
      e.stunTimer -= dt;
      continue;
    }

    // Find closest visible (non-camouflaged, non-soul) player
    let target = null;
    let bestDist = Infinity;
    for (const p of players) {
      if (!p.active || p.isSoul) continue;
      if (e.spotsMovement && p.camouflaged) continue; // Stick camouflage fools frogs & mantises!
      const dx = p.cx - (e.x + e.w / 2);
      const dy = p.cy - (e.y + e.h / 2);
      const d = Math.hypot(dx, dy);
      if (d < bestDist) {
        bestDist = d;
        target = p;
      }
    }

    if (e.isBoss) {
      // Giant Boss: swoops toward players in arena, fires stinger bolts at higher difficulty!
      if (target && bestDist < 540) {
        const tx = Math.max(e.minX, Math.min(e.maxX, target.cx - e.w / 2));
        const ty = Math.max(210, Math.min(level.groundY - 120, target.cy - 65 + Math.sin(e.animT * 3.2) * 55));
        const dx = tx - e.x;
        const dy = ty - e.y;
        const dist = Math.hypot(dx, dy) || 1;
        e.vx = (dx / dist) * e.speed * spdMult;
        e.vy = (dy / dist) * e.speed * spdMult;

        if (shootActive) {
          e.shootTimer -= dt;
          if (e.shootTimer <= 0) {
            e.shootTimer = shootCd * 0.85;
            const ang = Math.atan2(target.cy - (e.y + e.h / 2), target.cx - (e.x + e.w / 2));
            level.enemyShots.push({
              x: e.x + e.w / 2,
              y: e.y + e.h / 2,
              vx: Math.cos(ang) * 320 * Math.min(1.35, spdMult),
              vy: Math.sin(ang) * 320 * Math.min(1.35, spdMult),
              radius: 7,
              life: 2.2,
              color: '#ff4d6d',
            });
          }
        }
      } else {
        e.vx = Math.cos(e.animT * 1.4) * e.speed * spdMult;
        e.vy = Math.sin(e.animT * 2.3) * 70 * spdMult;
        if (e.x < e.minX) e.vx = Math.abs(e.speed * spdMult);
        if (e.x > e.maxX) e.vx = -Math.abs(e.speed * spdMult);
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.facing = e.vx >= 0 ? 1 : -1;
      continue;
    }

    if (e.type === 'frog') {
      // Hops occasionally, lunges faster if it spots a moving (non-camouflaged) player!
      e.lungeTimer -= dt;
      if (e.lungeTimer <= 0) {
        if (target && bestDist < 280) {
          e.facing = target.cx >= e.x + e.w / 2 ? 1 : -1;
          e.vx = e.facing * 230 * spdMult;
          e.vy = -440;
          e.lungeTimer = 1.45 / spdMult;
          particles.addText(e.x + e.w / 2, e.y - 10, '!', '#ff6b6b', 0.95);
        } else {
          e.facing = e.x <= e.minX + 10 ? 1 : e.x >= e.maxX - 10 ? -1 : e.facing;
          e.vx = e.facing * 95 * spdMult;
          e.vy = -300;
          e.lungeTimer = 1.9 / spdMult;
        }
      }
      e.vy += 1200 * dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.y >= e.baseY) {
        e.y = e.baseY;
        e.vy = 0;
        e.vx *= 0.65;
      }
      if (e.x < e.minX) { e.x = e.minX; e.facing = 1; }
      if (e.x > e.maxX) { e.x = e.maxX; e.facing = -1; }
      continue;
    }

    if (e.type === 'mantis') {
      // Stalks if it spots a non-camouflaged player!
      if (target && bestDist < 310) {
        e.facing = target.cx >= e.x + e.w / 2 ? 1 : -1;
        e.vx = e.facing * 175 * spdMult;
      } else {
        if (e.x <= e.minX) e.facing = 1;
        if (e.x >= e.maxX) e.facing = -1;
        e.vx = e.facing * e.speed * spdMult;
      }
      e.x += e.vx * dt;
      if (e.x < e.minX) e.x = e.minX;
      if (e.x > e.maxX) e.x = e.maxX;
      continue;
    }

    if (e.flying) {
      e.x += e.vx * spdMult * dt;
      if (e.x < e.minX) { e.x = e.minX; e.vx = Math.abs(e.speed); }
      if (e.x > e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.speed); }
      const amp = e.type === 'sparrow' || e.type === 'hawk' ? 74 : 36;
      const freq = e.type === 'sparrow' ? 2.1 : 3.4;
      let targetY = e.baseY + Math.sin(e.animT * freq * spdMult) * amp;

      // Noticeable difficulty jump: at Lively+, flying predators actively swoop toward nearby players!
      if (swoopActive && target && bestDist < 340) {
        targetY = Math.max(140, Math.min(level.groundY - 40, target.cy - 18));
        e.x += Math.sign(target.cx - (e.x + e.w / 2)) * 55 * (spdMult - 0.85) * dt;
      }
      e.y += (targetY - e.y) * Math.min(1, dt * 4.5);
      e.facing = e.vx >= 0 ? 1 : -1;

      // At Fierce+, wasps & hornets launch dodgeable stingers!
      if (shootActive && target && bestDist < 380 && (e.type === 'wasp' || e.type === 'hornet' || e.type === 'dragonfly')) {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          e.shootTimer = shootCd;
          const ang = Math.atan2(target.cy - (e.y + e.h / 2), target.cx - (e.x + e.w / 2));
          level.enemyShots.push({
            x: e.x + e.w / 2,
            y: e.y + e.h / 2,
            vx: Math.cos(ang) * 280,
            vy: Math.sin(ang) * 280,
            radius: 6,
            life: 2.0,
            color: '#ffbe0b',
          });
        }
      }
    } else {
      e.x += e.vx * spdMult * dt;
      if (e.x < e.minX) { e.x = e.minX; e.vx = Math.abs(e.speed); }
      if (e.x > e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.speed); }
      e.facing = e.vx >= 0 ? 1 : -1;
    }
  }
}

export function damageEnemy(e, amount, knockDir, particles, sound, attacker) {
  if (!e.alive || e.hurtTimer > 0) return false;
  e.hp -= amount;
  e.hurtTimer = 0.35;
  e.stunTimer = e.isBoss ? 0.45 : 0.7;
  e.x += knockDir * 24;
  particles.emit(e.x + e.w / 2, e.y + e.h / 2, e.isBoss ? 18 : 10, {
    colors: ['#ffe066', '#ff8c42', '#ffffff'],
    speedMax: 210,
    shape: 'spark',
  });
  sound.playChomp();
  if (e.hp <= 0) {
    e.alive = false;
    if (attacker) {
      attacker.stats.enemiesDefeated++;
      if (attacker.addActScore) attacker.addActScore(e.isBoss ? 8 : 4);
      if (sound.highlight) {
        sound.highlight(
          'combat',
          attacker.index,
          attacker.act ? attacker.act.title : 'Garden Battle',
          e.isBoss
            ? `Player ${attacker.index + 1} defeated the Guardian Boss!`
            : `Player ${attacker.index + 1} repelled a ${e.type}!`,
          e.isBoss
        );
      }
    }
    particles.emit(e.x + e.w / 2, e.y + e.h / 2, e.isBoss ? 38 : 16, {
      colors: ['#ffe066', '#8de086', '#ffffff'],
      speedMax: 260,
      lifeMax: 0.9,
      glow: true,
    });
    particles.addText(
      e.x + e.w / 2,
      e.y - 12,
      e.isBoss ? 'HIVE DEFENDED!' : 'BONK!',
      '#ffe066',
      e.isBoss ? 1.4 : 1.0
    );
    if (e.isBoss) sound.playEvolve();
    return true;
  } else if (e.isBoss) {
    particles.addText(e.x + e.w / 2, e.y - 14, `HP ${e.hp}/${e.maxHp}`, '#ffb4a2', 1.1);
  }
  return false;
}
