import { CANVAS_W, CANVAS_H } from './config.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  renderGame(state) {
    const { ctx } = this;
    const { level, players, particles, camera, time, runElapsed, mode, soulTransfer, difficulty, screenBlocked, inSecretRoom } = state;

    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    // 1. Sky & Parallax Backdrop (or Cozy Secret Burrow Chamber Backdrop!)
    if (inSecretRoom && level.secretRoom) {
      this._drawSecretRoomBackdrop(ctx, level, time);
    } else {
      this._drawBackdrop(ctx, level, camera.x, time);
    }

    // 2. World space
    ctx.save();
    ctx.translate(-Math.round(camera.x), -Math.round(camera.y));

    this._drawDecor(ctx, level, camera.x, time);
    this._drawUpdrafts(ctx, level, time);
    this._drawSolids(ctx, level);
    this._drawPlatforms(ctx, level);
    this._drawBouncers(ctx, level);
    this._drawBurrows(ctx, level, time);
    this._drawShrines(ctx, level, time);
    this._drawCheckpoints(ctx, level, time);
    this._drawFlowers(ctx, level, time);
    this._drawPods(ctx, level);
    this._drawGoal(ctx, level, time);
    this._drawFoods(ctx, level, time);
    this._drawEnemies(ctx, level, time);
    this._drawEnemyShots(ctx, level);

    // Projectiles & Players (skip drawing players on Title backdrop)
    if (mode !== 'TITLE') {
      for (const p of players) {
        if (!p.active || !p.act) continue;
        this._drawProjectiles(ctx, p);
        this._drawPlayer(ctx, p, time);
      }
    }

    // Act 3 Owl Gaze spotlight beam
    if (level.owl.active && level.owl.state !== 'idle') {
      this._drawOwlGaze(ctx, level, camera.x, time);
    }

    ctx.restore();

    // 3. Particles (handles camera offset internally)
    particles.draw(ctx, camera.x, camera.y);

    // 4. Act 3 Wind streaks overlay
    if (level.wind.active && (level.wind.warning > 0 || Math.abs(level.wind.strength) > 10)) {
      this._drawWindOverlay(ctx, level, time);
    }

    // 5. HUD (only when playing)
    if (mode === 'PLAYING' || mode === 'PAUSED') {
      this._drawHUD(ctx, level, players, runElapsed, time, difficulty, screenBlocked);
    }

    // 6. Soul Reincarnation Cinematic Overlay
    if (mode === 'SOUL_TRANSFER' && soulTransfer) {
      this._drawSoulTransfer(ctx, soulTransfer, players, time);
    }
  }

  _drawSecretRoomBackdrop(ctx, level, time) {
    // Cozy glowing subterranean root / crystal bonus chamber!
    const bg = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H * 0.45, 40, CANVAS_W / 2, CANVAS_H * 0.5, CANVAS_W * 0.72);
    bg.addColorStop(0, '#27453e');
    bg.addColorStop(0.55, '#132528');
    bg.addColorStop(1, '#080e14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Organic curved root/stone vault arches
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 224, 125, 0.14)';
    ctx.lineWidth = 18;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(CANVAS_W / 2, CANVAS_H + 40, 290 + i * 145, Math.PI, 0);
      ctx.stroke();
    }
    // Floating golden fireflies
    for (let i = 0; i < 32; i++) {
      const fx = ((i * 157 + Math.sin(time * 1.4 + i) * 35) % CANVAS_W + CANVAS_W) % CANVAS_W;
      const fy = 90 + ((i * 83 + Math.cos(time * 1.1 + i) * 20) % 460);
      ctx.fillStyle = i % 2 === 0 ? '#ffe066' : '#72efdd';
      ctx.globalAlpha = 0.35 + 0.55 * Math.abs(Math.sin(time * 3 + i));
      ctx.beginPath();
      ctx.arc(fx, fy, 3 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Chamber Banner
    ctx.textAlign = 'center';
    ctx.font = '800 18px "Segoe UI", sans-serif';
    ctx.fillStyle = '#ffe58f';
    ctx.fillText(`✦ SECRET CHAMBER: ${level.secretRoom.title.toUpperCase()} ✦`, CANVAS_W / 2, 108);
    ctx.restore();
  }

  _drawBurrows(ctx, level, time) {
    if (!level.burrows) return;
    for (const b of level.burrows) {
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      const pulse = 0.85 + 0.15 * Math.sin(time * 5);

      ctx.save();
      ctx.translate(cx, cy);

      // Soft magic aura
      const aura = ctx.createRadialGradient(0, 0, 6, 0, 0, 46 * pulse);
      aura.addColorStop(0, b.isExit ? 'rgba(114, 239, 221, 0.72)' : 'rgba(255, 224, 102, 0.65)');
      aura.addColorStop(1, 'rgba(255, 224, 102, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 46 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Organic portal frame (NO pipes — living nature doorway!)
      if (b.style === 'honeyVault') {
        ctx.fillStyle = '#d48a1f';
        this._hex(ctx, 0, 0, 29);
        ctx.fill();
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (b.style === 'lotusWhirl') {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + time * 1.1;
          ctx.fillStyle = i % 2 === 0 ? '#72efdd' : '#ff8fab';
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * 20, Math.sin(a) * 16, 12, 7, a, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (b.style === 'roseArch' || b.style === 'silkTunnel') {
        ctx.strokeStyle = b.style === 'roseArch' ? '#e63946' : '#e0fbfc';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(0, 6, 26, Math.PI, 0);
        ctx.stroke();
      } else {
        // Hollow Oak Knot / Sand Burrow / Moss Grotto arch
        ctx.fillStyle = b.style === 'sandBurrow' ? '#b5651d' : b.style === 'mossGrotto' ? '#3a7d44' : '#5c3a21';
        ctx.beginPath();
        ctx.ellipse(0, 4, 30, 26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#95d5b2';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Swirling dark-gold inner portal spiral!
      ctx.fillStyle = '#0c1821';
      ctx.beginPath();
      ctx.ellipse(0, 4, 17, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = b.isExit ? '#72efdd' : '#ffe066';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 4, 10, time * 4, time * 4 + Math.PI * 1.35);
      ctx.stroke();

      // Subtle prompt above portal (+ co-op waiting indicator when 1/2 players is on the hole!)
      ctx.font = '800 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = b.isExit ? '#72efdd' : '#fff3b0';
      ctx.fillText(b.isExit ? '✨ Exit Portal' : `↓ ${b.label}`, 0, -32);

      if (b.requiredCount > 1 && b.arrivedCount > 0 && b.arrivedCount < b.requiredCount) {
        const waitColor = b.waitingFor?.[0] === 'P2' ? '#ff77c8' : '#62f5ff';
        ctx.font = '800 12px "Segoe UI", sans-serif';
        ctx.fillStyle = waitColor;
        ctx.fillText(
          `Waiting for ${b.waitingFor.join(' & ')}! (${b.arrivedCount}/${b.requiredCount})`,
          0,
          -48 - Math.sin(time * 6) * 2
        );
      } else if (b.requiredCount > 1 && b.arrivedCount >= b.requiredCount && !b.isExit) {
        ctx.font = '800 12px "Segoe UI", sans-serif';
        ctx.fillStyle = '#ffe066';
        ctx.fillText('↓ Press Down / Action Together! (2/2)', 0, -48 - Math.sin(time * 6) * 2);
      }
      ctx.restore();
    }
  }

  _drawEnemyShots(ctx, level) {
    if (!level.enemyShots) return;
    for (const s of level.enemyShots) {
      ctx.save();
      ctx.fillStyle = s.color || '#ff4d6d';
      ctx.shadowColor = s.color || '#ff4d6d';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius || 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawBackdrop(ctx, level, camX, time) {
    const th = level.act.theme;
    const id = level.act.id;
    const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    sky.addColorStop(0, th.skyTop);
    sky.addColorStop(0.55, th.skyMid);
    sky.addColorStop(1, th.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Sun / Moon & Life Arc across the sky!
    const progress = Math.max(0, Math.min(1, camX / Math.max(1, level.length - CANVAS_W)));
    const sunX = 160 + progress * (CANVAS_W - 320);
    const sunY = 190 - Math.sin(progress * Math.PI) * 115;

    ctx.save();
    const glow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 130);
    glow.addColorStop(0, th.sunColor);
    glow.addColorStop(0.4, th.sunColor + '66');
    glow.addColorStop(1, th.sunColor + '00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 130, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = th.sunColor;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
    // Crescent moon carve for Spider Act
    if (id === 'spider') {
      ctx.fillStyle = th.skyTop;
      ctx.beginPath();
      ctx.arc(sunX + 12, sunY - 6, 28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // --- Per-Creature Unique Background Schema (12 Distinct Worlds!) ---
    if (id === 'butterfly') {
      // 1. BUTTERFLY: Sunlit Meadow — golden sunbeams, fluffy clouds, rolling wildflower hills & floating dandelion seeds
      ctx.save();
      ctx.fillStyle = 'rgba(255, 252, 210, 0.12)';
      for (let i = 0; i < 4; i++) {
        const bx = sunX - 240 + i * 165;
        ctx.beginPath();
        ctx.moveTo(sunX, sunY);
        ctx.lineTo(bx - 40, CANVAS_H);
        ctx.lineTo(bx + 70, CANVAS_H);
        ctx.closePath();
        ctx.fill();
      }
      this._drawClouds(ctx, camX, time, 'rgba(255,255,255,0.48)', 6);
      this._drawRollingHills(ctx, camX, th.hillFar, 465, 46, 0.18);
      this._drawRollingHills(ctx, camX, th.hillNear, 525, 36, 0.35);
      // Floating dandelion seeds
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      for (let i = 0; i < 18; i++) {
        const dx = ((i * 137 + time * 24 - camX * 0.25) % CANVAS_W + CANVAS_W) % CANVAS_W;
        const dy = 140 + ((i * 67 + Math.sin(time * 2 + i) * 18) % 360);
        ctx.beginPath();
        ctx.arc(dx, dy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (id === 'bee') {
      // 2. HONEYBEE: Golden Hive Lattice — giant parallax honeycomb walls & dripping amber honey at top!
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 224, 125, 0.26)';
      ctx.fillStyle = 'rgba(224, 159, 62, 0.16)';
      ctx.lineWidth = 2;
      const ox = -((camX * 0.18) % 90);
      for (let r = 0; r < 8; r++) {
        for (let c = -1; c < 16; c++) {
          const hx = ox + c * 90 + (r % 2) * 45;
          const hy = 55 + r * 76;
          this._hex(ctx, hx, hy, 44);
          if ((r + c) % 3 === 0) ctx.fill();
          ctx.stroke();
        }
      }
      // Dripping golden honey canopy along top edge
      ctx.fillStyle = 'rgba(245, 176, 40, 0.42)';
      for (let i = 0; i < 14; i++) {
        const hx = ((i * 110 - camX * 0.28) % (CANVAS_W + 120) + (CANVAS_W + 120)) % (CANVAS_W + 120) - 60;
        const drip = 34 + (i % 4) * 18 + Math.sin(time * 2 + i) * 5;
        ctx.beginPath();
        ctx.roundRect(hx, -10, 32, drip, 16);
        ctx.fill();
      }
      this._drawRollingHills(ctx, camX, th.hillFar, 485, 34, 0.2);
      this._drawRollingHills(ctx, camX, th.hillNear, 540, 26, 0.38);
      ctx.restore();
    } else if (id === 'branch') {
      // 3. BRANCH INSECT: Twilight Redwood Forest — starry sky, giant towering redwood trunks & mist shafts
      this._drawStars(ctx, camX, time, 46);
      this._drawRollingHills(ctx, camX, th.hillFar, 490, 38, 0.16);
      ctx.fillStyle = 'rgba(14, 26, 22, 0.62)';
      for (let i = 0; i < 10; i++) {
        const tx = ((i * 195 - camX * 0.28) % (CANVAS_W + 240) + (CANVAS_W + 240)) % (CANVAS_W + 240) - 100;
        const tw = 48 + (i % 3) * 24;
        ctx.fillRect(tx, 0, tw, CANVAS_H);
        // Silhouetted boughs
        ctx.fillRect(tx - 38, 130 + (i % 4) * 75, tw + 76, 14);
      }
      this._drawRollingHills(ctx, camX, th.hillNear, 540, 28, 0.36);
    } else if (id === 'frog') {
      // 4. TREE FROG: Misty Lotus Pond — distant willow arches, calm reflective pond water horizon & ripples
      this._drawClouds(ctx, camX, time, 'rgba(220, 255, 245, 0.32)', 5);
      this._drawRollingHills(ctx, camX, th.hillFar, 440, 36, 0.16);
      // Shimmering reflective marsh horizon
      const waterGrad = ctx.createLinearGradient(0, 470, 0, CANVAS_H);
      waterGrad.addColorStop(0, 'rgba(42, 157, 143, 0.58)');
      waterGrad.addColorStop(1, 'rgba(20, 62, 58, 0.85)');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, 470, CANVAS_W, CANVAS_H - 470);
      // Water ripples
      ctx.strokeStyle = 'rgba(200, 255, 245, 0.28)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const rx = ((i * 130 - camX * 0.25 + Math.sin(time + i) * 14) % CANVAS_W + CANVAS_W) % CANVAS_W;
        const ry = 492 + (i % 5) * 26;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + 46 + (i % 3) * 22, ry);
        ctx.stroke();
      }
    } else if (id === 'ladybug') {
      // 5. LADYBUG: Ornate Rose Garden — parallax wooden garden trellis lattice, stone arches & drifting petals
      this._drawClouds(ctx, camX, time, 'rgba(255, 232, 214, 0.42)', 5);
      // Parallax garden trellis diamond lattice
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 240, 225, 0.2)';
      ctx.lineWidth = 3;
      const to = -((camX * 0.2) % 80);
      for (let x = to - 400; x < CANVAS_W + 400; x += 80) {
        ctx.beginPath(); ctx.moveTo(x, 220); ctx.lineTo(x + 360, CANVAS_H); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 360, 220); ctx.lineTo(x, CANVAS_H); ctx.stroke();
      }
      // Stone garden arches
      ctx.strokeStyle = 'rgba(92, 64, 51, 0.35)';
      ctx.lineWidth = 14;
      for (let i = 0; i < 6; i++) {
        const ax = ((i * 290 - camX * 0.26) % (CANVAS_W + 300) + (CANVAS_W + 300)) % (CANVAS_W + 300) - 140;
        ctx.beginPath();
        ctx.arc(ax, 540, 120, Math.PI, 0);
        ctx.stroke();
      }
      this._drawRollingHills(ctx, camX, th.hillNear, 520, 32, 0.35);
      // Drifting rose petals
      ctx.fillStyle = 'rgba(255, 107, 157, 0.65)';
      for (let i = 0; i < 16; i++) {
        const px = ((i * 155 - time * 35 - camX * 0.22) % CANVAS_W + CANVAS_W) % CANVAS_W;
        const py = ((i * 89 + time * 26) % 520);
        ctx.beginPath();
        ctx.ellipse(px, py, 6, 3.5, time + i, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (id === 'spider') {
      // 6. SPIDER: Starlit Dew-Web Canopy — giant hanging radial cobwebs spanning across midnight boughs
      this._drawStars(ctx, camX, time, 54);
      ctx.save();
      ctx.strokeStyle = 'rgba(210, 240, 255, 0.2)';
      ctx.lineWidth = 1.6;
      for (let w = 0; w < 5; w++) {
        const wx = ((w * 340 - camX * 0.22) % (CANVAS_W + 340) + (CANVAS_W + 340)) % (CANVAS_W + 340) - 160;
        const wy = 160 + (w % 2) * 110;
        for (let r = 36; r <= 150; r += 36) {
          ctx.beginPath(); ctx.arc(wx, wy, r, 0, Math.PI * 2); ctx.stroke();
        }
        for (let s = 0; s < 10; s++) {
          const a = (s / 10) * Math.PI * 2;
          ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.cos(a) * 165, wy + Math.sin(a) * 165); ctx.stroke();
        }
      }
      ctx.restore();
      this._drawRollingHills(ctx, camX, th.hillFar, 500, 36, 0.18);
      this._drawRollingHills(ctx, camX, th.hillNear, 550, 26, 0.34);
    } else if (id === 'mosquito') {
      // 7. MOSQUITO: Misty Lantern Swamp — crooked cypress silhouettes, hanging moss & floating glowing orbs
      this._drawStars(ctx, camX, time, 32);
      ctx.fillStyle = 'rgba(18, 38, 42, 0.65)';
      for (let i = 0; i < 8; i++) {
        const cx = ((i * 230 - camX * 0.25) % (CANVAS_W + 260) + (CANVAS_W + 260)) % (CANVAS_W + 260) - 120;
        ctx.beginPath();
        ctx.moveTo(cx - 28, CANVAS_H);
        ctx.lineTo(cx - 8, 120);
        ctx.lineTo(cx + 12, 120);
        ctx.lineTo(cx + 34, CANVAS_H);
        ctx.closePath();
        ctx.fill();
        // Hanging swamp moss curtains
        ctx.fillStyle = 'rgba(45, 88, 76, 0.42)';
        ctx.fillRect(cx - 50, 120, 100, 18);
        for (let m = -40; m <= 40; m += 20) {
          ctx.fillRect(cx + m, 138, 6, 55 + ((i + m) % 3) * 18);
        }
        ctx.fillStyle = 'rgba(18, 38, 42, 0.65)';
      }
      // Floating glowing swamp willow-wisps
      for (let i = 0; i < 12; i++) {
        const fx = ((i * 150 - camX * 0.3 + Math.sin(time + i) * 20) % CANVAS_W + CANVAS_W) % CANVAS_W;
        const fy = 260 + (i % 4) * 70 + Math.cos(time * 1.5 + i) * 15;
        ctx.fillStyle = 'rgba(255, 232, 125, 0.55)';
        ctx.beginPath(); ctx.arc(fx, fy, 4.5, 0, Math.PI * 2); ctx.fill();
      }
      this._drawRollingHills(ctx, camX, th.hillNear, 540, 24, 0.35);
    } else if (id === 'bird') {
      // 8. BIRD: Alpine Dawn Sky Peaks — two jagged snow-capped mountain ranges & soaring cloud banks!
      ctx.save();
      // Far snow peaks
      ctx.fillStyle = th.hillFar;
      ctx.beginPath();
      ctx.moveTo(0, CANVAS_H);
      for (let i = -1; i <= 10; i++) {
        const px = i * 180 - ((camX * 0.14) % 180);
        const peakY = 250 + ((i * 53) & 63);
        ctx.lineTo(px, 490);
        ctx.lineTo(px + 90, peakY);
        ctx.lineTo(px + 180, 490);
      }
      ctx.lineTo(CANVAS_W, CANVAS_H);
      ctx.closePath();
      ctx.fill();
      // Snow caps
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      for (let i = -1; i <= 10; i++) {
        const px = i * 180 - ((camX * 0.14) % 180);
        const peakY = 250 + ((i * 53) & 63);
        ctx.beginPath();
        ctx.moveTo(px + 90, peakY);
        ctx.lineTo(px + 62, peakY + 52);
        ctx.lineTo(px + 118, peakY + 52);
        ctx.closePath();
        ctx.fill();
      }
      this._drawClouds(ctx, camX, time, 'rgba(255,255,255,0.58)', 8);
      this._drawRollingHills(ctx, camX, th.hillNear, 530, 30, 0.35);
      ctx.restore();
    } else if (id === 'scorpion') {
      // 9. SCORPION: Amber Canyon Dunes — flat-topped desert mesas, canyon arches & dusk stars
      this._drawStars(ctx, camX, time, 28);
      ctx.fillStyle = th.hillFar;
      for (let i = -1; i < 7; i++) {
        const mx = i * 260 - ((camX * 0.16) % 260);
        const mh = 150 + (i % 3) * 45;
        ctx.beginPath();
        ctx.moveTo(mx, CANVAS_H);
        ctx.lineTo(mx + 35, CANVAS_H - mh - 120);
        ctx.lineTo(mx + 175, CANVAS_H - mh - 120);
        ctx.lineTo(mx + 215, CANVAS_H);
        ctx.closePath();
        ctx.fill();
      }
      // Rolling desert sand dunes
      this._drawRollingHills(ctx, camX, th.hillNear, 515, 42, 0.32);
    } else if (id === 'snail') {
      // 10. SNAIL: Rainy Botanical Greenhouse — glass arch frames, giant misty ferns & silver rain!
      ctx.save();
      // Distant botanical conservatory glass ribs
      ctx.strokeStyle = 'rgba(220, 245, 255, 0.16)';
      ctx.lineWidth = 4;
      const go = -((camX * 0.18) % 160);
      for (let x = go; x < CANVAS_W + 160; x += 160) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CANVAS_H); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(0, 170); ctx.lineTo(CANVAS_W, 170); ctx.stroke();
      this._drawRollingHills(ctx, camX, th.hillFar, 470, 38, 0.18);
      this._drawRollingHills(ctx, camX, th.hillNear, 530, 30, 0.35);
      // Silver diagonal rain streaks
      ctx.strokeStyle = 'rgba(210, 244, 255, 0.36)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 55; i++) {
        const rx = ((i * 97 - time * 140) % CANVAS_W + CANVAS_W) % CANVAS_W;
        const ry = ((i * 73 + time * 560) % CANVAS_H);
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 7, ry + 20); ctx.stroke();
      }
      ctx.restore();
    } else if (id === 'grasshopper') {
      // 11. GRASSHOPPER: Golden Harvest Meadow — sweeping golden wheat hills & distant spinning wooden windmill!
      this._drawClouds(ctx, camX, time, 'rgba(255, 250, 220, 0.45)', 5);
      this._drawRollingHills(ctx, camX, th.hillFar, 460, 42, 0.16);
      // Distant rustic harvest windmill
      const wx = ((620 - camX * 0.16) % (CANVAS_W + 400) + (CANVAS_W + 400)) % (CANVAS_W + 400) - 120;
      const wy = 410;
      ctx.save();
      ctx.fillStyle = '#6e4e2e';
      ctx.beginPath(); ctx.moveTo(wx - 22, wy + 85); ctx.lineTo(wx - 12, wy); ctx.lineTo(wx + 12, wy); ctx.lineTo(wx + 22, wy + 85); ctx.closePath(); ctx.fill();
      ctx.translate(wx, wy + 6);
      ctx.rotate(time * 0.8);
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = 4;
      for (let b = 0; b < 4; b++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -52); ctx.stroke();
      }
      ctx.restore();
      this._drawRollingHills(ctx, camX, th.hillNear, 520, 32, 0.34);
    } else {
      // 12. DRAGONFLY: Crystal Waterfall & Rainbow Gorge — cliff ledges, cascading whitewater falls & rainbow arc!
      ctx.save();
      // Shimmering pastel rainbow arc across the gorge!
      const rbColors = ['rgba(255,107,107,0.18)', 'rgba(255,209,102,0.18)', 'rgba(114,239,221,0.2)', 'rgba(168,85,247,0.18)'];
      rbColors.forEach((col, i) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.arc(CANVAS_W * 0.52, 540, 360 - i * 15, Math.PI, 0);
        ctx.stroke();
      });
      // Cliff silhouettes
      ctx.fillStyle = th.hillFar;
      for (let i = -1; i < 6; i++) {
        const cx = i * 310 - ((camX * 0.18) % 310);
        ctx.fillRect(cx, 250 + (i % 2) * 55, 190, CANVAS_H);
        // Cascading animated waterfall ribbon between cliffs!
        const fx = cx + 190;
        const wfGrad = ctx.createLinearGradient(fx, 260, fx, CANVAS_H);
        wfGrad.addColorStop(0, 'rgba(210, 255, 255, 0.65)');
        wfGrad.addColorStop(1, 'rgba(114, 239, 221, 0.28)');
        ctx.fillStyle = wfGrad;
        ctx.fillRect(fx, 265, 62, CANVAS_H - 265);
        // Falling foam streaks
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        for (let s = 0; s < 5; s++) {
          const sy = 270 + ((time * 260 + s * 95 + i * 40) % 360);
          ctx.fillRect(fx + 8 + s * 10, sy, 4, 28);
        }
        ctx.fillStyle = th.hillFar;
      }
      this._drawRollingHills(ctx, camX, th.hillNear, 535, 26, 0.34);
      ctx.restore();
    }
  }

  _drawStars(ctx, camX, time, count) {
    ctx.fillStyle = '#e8f4ff';
    for (let i = 0; i < count; i++) {
      const sx = ((i * 197 - camX * 0.05) % CANVAS_W + CANVAS_W) % CANVAS_W;
      const sy = 25 + ((i * 83) % 245);
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 2 + i));
      ctx.globalAlpha = tw * 0.85;
      ctx.fillRect(sx, sy, 2.5, 2.5);
    }
    ctx.globalAlpha = 1;
  }

  _drawClouds(ctx, camX, time, color, count) {
    ctx.fillStyle = color;
    for (let i = 0; i < count; i++) {
      const cx = ((i * 250 - camX * 0.12 + time * 9) % (CANVAS_W + 260) + (CANVAS_W + 260)) % (CANVAS_W + 260) - 130;
      const cy = 78 + (i % 3) * 52;
      ctx.beginPath();
      ctx.arc(cx, cy, 32, 0, Math.PI * 2);
      ctx.arc(cx + 30, cy - 10, 38, 0, Math.PI * 2);
      ctx.arc(cx + 66, cy, 28, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawRollingHills(ctx, camX, color, baseY, amp, parallax) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, CANVAS_H);
    for (let x = 0; x <= CANVAS_W; x += 36) {
      const wx = x + camX * parallax;
      const y = baseY + Math.sin(wx * 0.004) * amp + Math.cos(wx * 0.009) * (amp * 0.42);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(CANVAS_W, CANVAS_H);
    ctx.closePath();
    ctx.fill();
  }

  _drawDecor(ctx, level, camX, time) {
    for (const d of level.decor) {
      if (d.x < camX - 180 || d.x > camX + CANVAS_W + 180) continue;
      const sway = Math.sin(time * 1.6 + d.x * 0.02) * 5;
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.scale(d.scale, d.scale);

      if (d.kind === 'giantFlower' || d.kind === 'sunflower') {
        ctx.strokeStyle = '#3b7a3e';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(sway, -50, sway * 1.4, -95);
        ctx.stroke();

        ctx.fillStyle = d.kind === 'sunflower' ? '#ffd166' : `hsla(${d.hue}, 80%, 72%, 0.78)`;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + sway * 0.02;
          ctx.beginPath();
          ctx.ellipse(sway * 1.4 + Math.cos(a) * 16, -95 + Math.sin(a) * 16, 12, 7, a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#6f4518';
        ctx.beginPath();
        ctx.arc(sway * 1.4, -95, 11, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'honeycomb') {
        ctx.fillStyle = 'rgba(232, 168, 56, 0.35)';
        ctx.strokeStyle = 'rgba(255, 224, 125, 0.5)';
        ctx.lineWidth = 2;
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 2; c++) {
            this._hex(ctx, c * 28 + (r % 2) * 14, -22 - r * 24, 15);
            ctx.fill();
            ctx.stroke();
          }
        }
      } else if (d.kind === 'glowMushroom') {
        ctx.fillStyle = '#d8f3dc';
        ctx.fillRect(-6, -34, 12, 34);
        ctx.fillStyle = 'rgba(114, 239, 221, 0.72)';
        ctx.beginPath();
        ctx.arc(0, -34, 22, Math.PI, 0);
        ctx.fill();
      } else if (d.kind === 'cattail') {
        ctx.strokeStyle = '#2d6a4f';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(sway, -55, sway * 1.2, -105);
        ctx.stroke();
        ctx.fillStyle = '#6c4932';
        ctx.beginPath();
        ctx.roundRect(sway * 1.1 - 6, -95, 12, 28, 6);
        ctx.fill();
      } else if (d.kind === 'roseBush') {
        ctx.fillStyle = 'rgba(56, 102, 65, 0.82)';
        ctx.beginPath();
        ctx.arc(0, -24, 28, 0, Math.PI * 2);
        ctx.arc(-20, -16, 20, 0, Math.PI * 2);
        ctx.arc(20, -16, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e63946';
        ctx.beginPath();
        ctx.arc(-10, -30, 8, 0, Math.PI * 2);
        ctx.arc(12, -24, 7, 0, Math.PI * 2);
        ctx.arc(0, -14, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'silkWeb') {
        ctx.strokeStyle = 'rgba(210, 235, 255, 0.34)';
        ctx.lineWidth = 1.5;
        for (let r = 18; r <= 54; r += 18) {
          ctx.beginPath();
          ctx.arc(0, -56, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        for (let a = 0; a < 8; a++) {
          const ang = (a / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(0, -56);
          ctx.lineTo(Math.cos(ang) * 58, -56 + Math.sin(ang) * 58);
          ctx.stroke();
        }
      } else if (d.kind === 'pineTree') {
        ctx.fillStyle = '#5c4033';
        ctx.fillRect(-7, -30, 14, 30);
        ctx.fillStyle = 'rgba(42, 92, 65, 0.85)';
        for (let t = 0; t < 3; t++) {
          ctx.beginPath();
          ctx.moveTo(0, -110 + t * 24);
          ctx.lineTo(-26 - t * 6, -65 + t * 22);
          ctx.lineTo(26 + t * 6, -65 + t * 22);
          ctx.closePath();
          ctx.fill();
        }
      } else if (d.kind === 'cactus') {
        ctx.fillStyle = '#3a7d44';
        ctx.beginPath();
        ctx.roundRect(-10, -86, 20, 86, 9);
        ctx.roundRect(-28, -62, 18, 12, 6);
        ctx.roundRect(-28, -80, 12, 26, 6);
        ctx.roundRect(10, -50, 18, 12, 6);
        ctx.roundRect(16, -72, 12, 30, 6);
        ctx.fill();
      } else if (d.kind === 'wheatStalk') {
        ctx.strokeStyle = '#d4a017';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(sway, -48, sway * 1.5, -92);
        ctx.stroke();
        ctx.fillStyle = '#ffd166';
        for (let g = 0; g < 4; g++) {
          ctx.beginPath();
          ctx.ellipse(sway * 1.4 - 6, -70 - g * 8, 6, 3.5, -0.4, 0, Math.PI * 2);
          ctx.ellipse(sway * 1.4 + 6, -72 - g * 8, 6, 3.5, 0.4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Fern / Redwood bush
        ctx.fillStyle = level.actIndex === 2 ? 'rgba(34, 72, 54, 0.75)' : 'rgba(56, 128, 62, 0.7)';
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.ellipse(i * 12 + sway * 0.5, -24 - Math.abs(i) * 4, 10, 28, i * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  _drawUpdrafts(ctx, level, time) {
    for (const u of level.updrafts) {
      const grad = ctx.createLinearGradient(u.x, u.y + u.h, u.x, u.y);
      grad.addColorStop(0, 'rgba(220, 255, 250, 0.02)');
      grad.addColorStop(0.5, 'rgba(220, 255, 250, 0.16)');
      grad.addColorStop(1, 'rgba(220, 255, 250, 0.02)');
      ctx.fillStyle = grad;
      ctx.fillRect(u.x, u.y, u.w, u.h);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const lx = u.x + ((i + 0.5) / 4) * u.w;
        const offset = ((time * 180 + i * 95) % u.h);
        const ly = u.y + u.h - offset;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.quadraticCurveTo(lx + Math.sin(time * 5 + i) * 10, ly - 24, lx, ly - 48);
        ctx.stroke();
      }
    }
  }

  _drawSolids(ctx, level) {
    const th = level.act.theme;
    for (const s of level.solids) {
      // Earth / trunk body
      ctx.fillStyle = th.groundBody;
      ctx.fillRect(s.x, s.y, s.w, s.h);

      // Decorative subsurface texture
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      for (let gx = s.x + 18; gx < s.x + s.w - 20; gx += 64) {
        ctx.beginPath();
        ctx.arc(gx, s.y + 42 + (gx % 30), 10, 0, Math.PI * 2);
        ctx.fill();
      }

      // Top turf / honeycomb crust / moss
      ctx.fillStyle = th.groundTop;
      ctx.fillRect(s.x, s.y, s.w, 18);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(s.x, s.y, s.w, 5);
    }
  }

  _drawPlatforms(ctx, level) {
    for (const pl of level.platforms) {
      ctx.save();
      if (pl.style === 'leaf' || pl.style === 'roseLeaf') {
        ctx.fillStyle = pl.style === 'roseLeaf' ? '#386641' : '#40916c';
        ctx.beginPath();
        ctx.roundRect(pl.x, pl.y, pl.w, pl.h, 12);
        ctx.fill();
        ctx.strokeStyle = '#95d5b2';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pl.x + 10, pl.y + pl.h / 2);
        ctx.lineTo(pl.x + pl.w - 10, pl.y + pl.h / 2);
        ctx.stroke();
      } else if (pl.style === 'lilypad') {
        ctx.fillStyle = '#52b788';
        ctx.beginPath();
        ctx.roundRect(pl.x, pl.y, pl.w, pl.h, 14);
        ctx.fill();
        ctx.fillStyle = '#b7e4c7';
        ctx.fillRect(pl.x + 8, pl.y + 3, pl.w - 16, 4);
      } else if (pl.style === 'webBridge') {
        ctx.strokeStyle = 'rgba(224, 251, 252, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(pl.x, pl.y + 4);
        ctx.lineTo(pl.x + pl.w, pl.y + 4);
        ctx.moveTo(pl.x + 6, pl.y + 13);
        ctx.lineTo(pl.x + pl.w - 6, pl.y + 13);
        ctx.stroke();
        ctx.lineWidth = 1.5;
        for (let wx = pl.x + 12; wx < pl.x + pl.w - 8; wx += 22) {
          ctx.beginPath();
          ctx.moveTo(wx, pl.y + 3);
          ctx.lineTo(wx + 8, pl.y + 13);
          ctx.stroke();
        }
      } else if (pl.style === 'cloud') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.beginPath();
        ctx.roundRect(pl.x, pl.y, pl.w, pl.h, 14);
        ctx.fill();
        ctx.fillStyle = 'rgba(180, 220, 250, 0.45)';
        ctx.fillRect(pl.x + 12, pl.y + pl.h - 6, pl.w - 24, 5);
      } else if (pl.style === 'sandstone') {
        ctx.fillStyle = '#c8763e';
        ctx.beginPath();
        ctx.roundRect(pl.x, pl.y, pl.w, pl.h, 6);
        ctx.fill();
        ctx.fillStyle = '#f2b866';
        ctx.fillRect(pl.x + 4, pl.y + 2, pl.w - 8, 6);
      } else if (pl.style === 'wheat') {
        ctx.fillStyle = '#d4a017';
        ctx.beginPath();
        ctx.roundRect(pl.x, pl.y, pl.w, pl.h, 10);
        ctx.fill();
        ctx.fillStyle = '#ffe58f';
        ctx.fillRect(pl.x + 6, pl.y + 3, pl.w - 12, 5);
      } else if (pl.style === 'crystalRock') {
        ctx.fillStyle = '#2c6e7a';
        ctx.beginPath();
        ctx.roundRect(pl.x, pl.y, pl.w, pl.h, 8);
        ctx.fill();
        ctx.fillStyle = '#9bf6ff';
        ctx.fillRect(pl.x + 6, pl.y + 2, pl.w - 12, 5);
      } else if (pl.style === 'wax') {
        ctx.fillStyle = '#e09f3e';
        ctx.beginPath();
        ctx.roundRect(pl.x, pl.y, pl.w, pl.h, 7);
        ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(pl.x + 4, pl.y + 3, pl.w - 8, 6);
      } else {
        // Wooden branch platform
        ctx.fillStyle = '#6c4932';
        ctx.beginPath();
        ctx.roundRect(pl.x, pl.y, pl.w, pl.h, 8);
        ctx.fill();
        ctx.fillStyle = '#4f772d';
        ctx.fillRect(pl.x + 6, pl.y, pl.w - 12, 6);
      }
      ctx.restore();
    }
  }

  _drawBouncers(ctx, level) {
    for (const b of level.bouncers) {
      const sq = b.squash * 10;
      ctx.save();
      ctx.translate(b.x + b.w / 2, b.y + b.h);
      if (b.style === 'mushroom') {
        ctx.fillStyle = '#f8edeb';
        ctx.fillRect(-10, -22 + sq, 20, 22 - sq);
        ctx.fillStyle = '#e63946';
        ctx.beginPath();
        ctx.ellipse(0, -20 + sq, b.w / 2 + sq * 0.4, 16 - sq * 0.3, 0, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-14, -27 + sq, 4, 0, Math.PI * 2);
        ctx.arc(4, -30 + sq, 5, 0, Math.PI * 2);
        ctx.arc(17, -25 + sq, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.style === 'waxPad') {
        ctx.fillStyle = '#ffbe0b';
        ctx.beginPath();
        ctx.roundRect(-b.w / 2, -24 + sq, b.w, 24 - sq, 10);
        ctx.fill();
        ctx.strokeStyle = '#fff3b0';
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (b.style === 'lotusPad') {
        ctx.fillStyle = '#2d6a4f';
        ctx.beginPath();
        ctx.ellipse(0, -10 + sq, b.w / 2, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff8fab';
        ctx.beginPath();
        ctx.ellipse(0, -18 + sq, b.w * 0.36, 12 - sq * 0.3, 0, Math.PI, 0);
        ctx.fill();
      } else if (b.style === 'silkPad') {
        ctx.strokeStyle = '#e0fbfc';
        ctx.shadowColor = '#72efdd';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, -12 + sq, b.w / 2, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-b.w / 2, -12 + sq);
        ctx.lineTo(b.w / 2, -12 + sq);
        ctx.stroke();
      } else {
        // Springy fern curl
        ctx.fillStyle = '#52b788';
        ctx.beginPath();
        ctx.ellipse(0, -16 + sq, b.w / 2, 16 - sq * 0.3, 0, Math.PI, 0);
        ctx.fill();
        ctx.strokeStyle = '#b7e4c7';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, -14 + sq, 10, 0, Math.PI * 1.5);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawShrines(ctx, level, time) {
    for (const sh of level.shrines) {
      const pulse = 0.75 + 0.25 * Math.sin(time * 4);
      ctx.save();
      ctx.translate(sh.x, sh.y);

      // Glowing arch
      ctx.strokeStyle = `rgba(255, 240, 150, ${0.45 * pulse})`;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(0, -52, 42, Math.PI, 0);
      ctx.stroke();

      ctx.strokeStyle = '#8de086';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-42, 0);
      ctx.lineTo(-42, -52);
      ctx.arc(0, -52, 42, Math.PI, 0);
      ctx.lineTo(42, 0);
      ctx.stroke();

      ctx.font = '700 12px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff5b8';
      ctx.fillText(sh.label, 0, -104);
      ctx.restore();
    }
  }

  _drawCheckpoints(ctx, level, time) {
    for (const cp of level.checkpoints) {
      ctx.save();
      ctx.translate(cp.x, cp.y);
      ctx.strokeStyle = '#5c4033';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -76);
      ctx.stroke();

      const col = cp.activated ? '#62f5ff' : '#9ca3af';
      ctx.fillStyle = col;
      if (cp.activated) {
        ctx.shadowColor = '#62f5ff';
        ctx.shadowBlur = 16;
      }
      ctx.beginPath();
      ctx.arc(0, -78 + Math.sin(time * 3) * 3, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawFlowers(ctx, level, time) {
    for (const fl of level.flowers) {
      const open = fl.bloomed ? 0.4 + 0.6 * fl.bloomProgress : 0.25;
      ctx.save();
      ctx.translate(fl.x, fl.y);
      ctx.strokeStyle = '#2d6a4f';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -52);
      ctx.stroke();

      ctx.translate(0, -56);
      if (fl.bloomed) {
        ctx.shadowColor = fl.color;
        ctx.shadowBlur = 14;
      }
      ctx.fillStyle = fl.color;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + (fl.bloomed ? time * 0.6 : 0);
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 18 * open, Math.sin(a) * 18 * open, 13 * open + 4, 8 * open + 3, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawPods(ctx, level) {
    for (const pod of level.pods) {
      if (pod.broken) continue;
      ctx.save();
      ctx.translate(pod.x + pod.w / 2, pod.y + pod.h / 2);
      ctx.fillStyle = pod.kind === 'pinecone' ? '#7f5539' : pod.kind === 'berryPod' ? '#9d4edd' : '#f4a261';
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff3b0';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawGoal(ctx, level, time) {
    const g = level.goal;
    const pulse = 1 + Math.sin(time * 3.5) * 0.06;
    const bossAlive = level.boss && level.boss.alive;

    ctx.save();
    ctx.translate(g.x + g.w / 2, g.y + g.h);

    // Radiant aura
    const aura = ctx.createRadialGradient(0, -85, 10, 0, -85, 125 * pulse);
    aura.addColorStop(0, bossAlive ? 'rgba(255,120,120,0.45)' : 'rgba(255, 240, 145, 0.72)');
    aura.addColorStop(1, 'rgba(255, 240, 145, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -85, 125 * pulse, 0, Math.PI * 2);
    ctx.fill();

    if (g.kind === 'elderBlossom') {
      // Giant Golden Elder Blossom
      ctx.strokeStyle = '#3a7d44';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -90);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + time * 0.4;
        ctx.fillStyle = i % 2 === 0 ? '#ffd166' : '#ff9f1c';
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 34, -95 + Math.sin(a) * 34, 24, 13, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -95, 16, 0, Math.PI * 2);
      ctx.fill();
    } else if (g.kind === 'greatHive') {
      // Sunset Great Hive Sanctuary
      ctx.fillStyle = '#e09f3e';
      ctx.beginPath();
      ctx.ellipse(0, -85, 62, 74, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff3b0';
      ctx.lineWidth = 4;
      for (let y = -130; y <= -40; y += 22) {
        ctx.beginPath();
        ctx.moveTo(-48, y);
        ctx.lineTo(48, y);
        ctx.stroke();
      }
      ctx.fillStyle = '#3d220f';
      ctx.beginPath();
      ctx.arc(0, -45, 20, Math.PI, 0);
      ctx.lineTo(20, -25);
      ctx.lineTo(-20, -25);
      ctx.closePath();
      ctx.fill();
    } else if (g.kind === 'goldenLotus') {
      // Great Golden Lotus on Pond
      ctx.fillStyle = '#2d6a4f';
      ctx.beginPath();
      ctx.ellipse(0, -14, 76, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let i = -3; i <= 3; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#ff8fab' : '#ffd166';
        ctx.beginPath();
        ctx.ellipse(i * 15, -52 + Math.abs(i) * 5, 18, 36, i * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(0, -68, 16, 0, Math.PI * 2);
      ctx.fill();
    } else if (g.kind === 'roseCrown') {
      // Royal Sunlit Rose Crown
      ctx.strokeStyle = '#386641';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -88);
      ctx.stroke();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + time * 0.3;
        ctx.fillStyle = i % 2 === 0 ? '#e63946' : '#ff4d6d';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 26, -98 + Math.sin(a) * 24, 22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(0, -98, 14, 0, Math.PI * 2);
      ctx.fill();
    } else if (g.kind === 'starlightWeb') {
      // Starlight Grand Web
      ctx.strokeStyle = '#e0fbfc';
      ctx.shadowColor = '#72efdd';
      ctx.shadowBlur = 16;
      ctx.lineWidth = 2.5;
      for (let r = 20; r <= 76; r += 18) {
        ctx.beginPath();
        ctx.arc(0, -92, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + time * 0.2;
        ctx.beginPath();
        ctx.moveTo(0, -92);
        ctx.lineTo(Math.cos(a) * 82, -92 + Math.sin(a) * 82);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -92, 12, 0, Math.PI * 2);
      ctx.fill();
    } else if (g.kind === 'lanternSpire') {
      ctx.strokeStyle = '#3b6e57';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(0, -110);
      ctx.stroke();
      ctx.fillStyle = '#ffe066';
      ctx.shadowColor = '#ffe066';
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.roundRect(-24, -148, 48, 56, 16);
      ctx.fill();
    } else if (g.kind === 'cloudNest') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-32, -45, 32, 0, Math.PI * 2);
      ctx.arc(0, -58, 40, 0, Math.PI * 2);
      ctx.arc(34, -45, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8d5524';
      ctx.beginPath();
      ctx.ellipse(0, -76, 44, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.ellipse(-10, -84, 10, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(10, -84, 10, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (g.kind === 'oasisStone') {
      ctx.fillStyle = '#48cae4';
      ctx.beginPath();
      ctx.ellipse(0, -10, 74, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e09f3e';
      ctx.beginPath();
      ctx.moveTo(-36, -14); ctx.lineTo(0, -135); ctx.lineTo(36, -14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(0, -88, 16, 0, Math.PI * 2);
      ctx.fill();
    } else if (g.kind === 'crystalStone') {
      ctx.fillStyle = '#72efdd';
      ctx.shadowColor = '#72efdd';
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.moveTo(-34, 0); ctx.lineTo(-16, -120); ctx.lineTo(0, -148);
      ctx.lineTo(22, -110); ctx.lineTo(34, 0);
      ctx.closePath();
      ctx.fill();
    } else if (g.kind === 'sunTree') {
      ctx.fillStyle = '#6c4932';
      ctx.fillRect(-24, -120, 48, 120);
      ctx.fillStyle = '#ffbe0b';
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.arc(0, -130, 68, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -130, 24, 0, Math.PI * 2);
      ctx.fill();
    } else if (g.kind === 'rainbowCrown') {
      // Rainbow Waterfall Crown
      const cols = ['#ff6b6b', '#ffd166', '#72efdd', '#a855f7'];
      cols.forEach((col, i) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(0, -64, 64 - i * 8, Math.PI, 0);
        ctx.stroke();
      });
      ctx.fillStyle = '#72efdd';
      ctx.shadowColor = '#72efdd';
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.moveTo(-22, 0); ctx.lineTo(0, -108); ctx.lineTo(22, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      // Moonlit Heart-Tree
      ctx.fillStyle = '#4a3222';
      ctx.fillRect(-26, -120, 52, 120);
      ctx.fillStyle = '#2d6a4f';
      ctx.beginPath();
      ctx.arc(0, -130, 68, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#62f5ff';
      ctx.shadowColor = '#62f5ff';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(0, -76, 18, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.shadowBlur = 0;
    ctx.font = '800 14px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = bossAlive ? '#ffb4a2' : '#fff6b8';
    ctx.fillText(bossAlive ? 'Defeat Guardian Boss First!' : g.title, 0, -182);

    // 2-Player co-op finish indicator: show when 1 player is waiting for partner!
    if (!bossAlive && g.requiredCount > 1 && g.arrivedCount > 0 && g.arrivedCount < g.requiredCount) {
      const waitPulse = 0.75 + 0.25 * Math.sin(time * 7);
      ctx.globalAlpha = waitPulse;
      ctx.font = '800 15px "Segoe UI", sans-serif';
      ctx.fillStyle = '#62f5ff';
      ctx.fillText(`Waiting for ${g.waitingFor.join(' & ')}! (${g.arrivedCount}/${g.requiredCount})`, 0, -204);
      ctx.globalAlpha = 1;
    } else if (!bossAlive && g.requiredCount > 1) {
      ctx.font = '600 12px "Segoe UI", sans-serif';
      ctx.fillStyle = '#cde3cc';
      ctx.fillText('Both players meet here to ascend', 0, -202);
    }
    ctx.restore();
  }

  _drawFoods(ctx, level, time) {
    for (const f of level.foods) {
      if (f.collected) continue;
      const y = f.baseY + Math.sin(time * 3.5 + f.bobOffset) * 5;
      ctx.save();
      ctx.translate(f.x, y);

      if (f.kind === 'leaf') {
        ctx.fillStyle = '#70e000';
        ctx.beginPath();
        ctx.ellipse(0, 0, 13, 8, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#d8f3dc';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-9, 3);
        ctx.lineTo(9, -3);
        ctx.stroke();
      } else if (f.kind === 'berry') {
        ctx.fillStyle = '#c77dff';
        ctx.beginPath();
        ctx.arc(-4, 2, 7, 0, Math.PI * 2);
        ctx.arc(5, 2, 7, 0, Math.PI * 2);
        ctx.arc(0, -4, 7, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.kind === 'nectar' || f.kind === 'pollen' || f.kind === 'jelly') {
        ctx.fillStyle = f.kind === 'jelly' ? '#fff3b0' : '#ffd166';
        ctx.shadowColor = '#ffd166';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.kind === 'dew') {
        ctx.fillStyle = '#72efdd';
        ctx.shadowColor = '#72efdd';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.quadraticCurveTo(10, 2, 0, 11);
        ctx.quadraticCurveTo(-10, 2, 0, -12);
        ctx.fill();
      } else if (f.kind === 'bud' || f.kind === 'algae') {
        ctx.fillStyle = f.kind === 'algae' ? '#52b788' : '#95f9c3';
        ctx.beginPath();
        ctx.ellipse(0, 0, 9, 12, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.kind === 'fly' || f.kind === 'moth') {
        const wing = Math.sin(time * 28) * 5;
        ctx.fillStyle = f.kind === 'moth' ? '#e0fbfc' : '#bde0fe';
        ctx.beginPath();
        ctx.ellipse(-6, -4 + wing * 0.4, 7, 4, -0.4, 0, Math.PI * 2);
        ctx.ellipse(6, -4 - wing * 0.4, 7, 4, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = f.kind === 'moth' ? '#ffd166' : '#3a5a40';
        ctx.beginPath();
        ctx.arc(0, 1, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.kind === 'aphidTreat') {
        ctx.fillStyle = '#aacc00';
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2b2d42';
        ctx.beginPath();
        ctx.arc(5, -2, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.kind === 'cactusFruit') {
        ctx.fillStyle = '#ff4d6d';
        ctx.beginPath();
        ctx.ellipse(0, 0, 9, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(-2, -14, 4, 5);
      } else if (f.kind === 'wheatGrain') {
        ctx.fillStyle = '#ffd166';
        ctx.shadowColor = '#ffd166';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.ellipse(0, 0, 12, 7, -0.35, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.kind === 'goldenDrop') {
        // Gleaming Hidden +3 pt Star-Crystal!
        const spin = Math.sin(time * 5 + f.bobOffset) * 0.25;
        ctx.rotate(spin);
        ctx.fillStyle = '#ffe066';
        ctx.shadowColor = '#ffe066';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const r = i % 2 === 0 ? 14 : 6;
          const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.kind === 'heart') {
        ctx.fillStyle = '#ff4d6d';
        ctx.shadowColor = '#ff4d6d';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(0, 10);
        ctx.bezierCurveTo(-14, 0, -14, -12, 0, -4);
        ctx.bezierCurveTo(14, -12, 14, 0, 0, 10);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawEnemies(ctx, level, time) {
    for (const e of level.enemies) {
      if (!e.alive) continue;
      ctx.save();
      ctx.translate(e.x + e.w / 2, e.y + e.h / 2);
      if (e.hurtTimer > 0 && Math.floor(time * 24) % 2 === 0) {
        ctx.globalAlpha = 0.5;
      }
      ctx.scale(e.facing, 1);

      if (e.type === 'beetle' || e.type === 'mite' || e.type === 'desertBeetle') {
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.ellipse(0, 2, e.w / 2, e.h / 2, 0, Math.PI, 0);
        ctx.lineTo(e.w / 2, e.h / 2 - 2);
        ctx.lineTo(-e.w / 2, e.h / 2 - 2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(e.w * 0.25, -2, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.arc(e.w * 0.28, -2, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'acorn') {
        ctx.rotate(time * 6);
        ctx.fillStyle = '#8d5524';
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#5c3317';
        ctx.beginPath();
        ctx.arc(0, -4, 15, Math.PI, 0);
        ctx.fill();
      } else if (e.type === 'wasp' || e.type === 'hornet' || e.type === 'giantHornet' || e.type === 'giantWasp') {
        const wingY = Math.sin(time * 36) * 8;
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath();
        ctx.ellipse(-4, -e.h * 0.35 + wingY, e.w * 0.28, e.h * 0.25, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = e.type === 'giantWasp' ? '#9d4edd' : e.isBoss ? '#ffb703' : '#f4a261';
        ctx.beginPath();
        ctx.ellipse(0, 0, e.w * 0.46, e.h * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1d1d1d';
        ctx.fillRect(-e.w * 0.25, -e.h * 0.3, e.w * 0.12, e.h * 0.6);
        ctx.fillRect(0, -e.h * 0.32, e.w * 0.12, e.h * 0.64);
        ctx.fillStyle = '#ff0033';
        ctx.beginPath();
        ctx.arc(e.w * 0.3, -4, e.isBoss ? 6 : 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'dragonfly') {
        const w = Math.sin(time * 38) * 6;
        ctx.fillStyle = 'rgba(180, 245, 255, 0.72)';
        ctx.beginPath();
        ctx.ellipse(0, -8 + w * 0.4, 15, 5, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#00b4d8';
        ctx.fillRect(-20, -3, 38, 6);
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(17, -2, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'heron' || e.type === 'bat' || e.type === 'crow' || e.type === 'hawk') {
        const flap = Math.sin(time * 14) * 16;
        ctx.fillStyle =
          e.type === 'bat' ? '#5a189a' :
          e.type === 'crow' ? '#2b2d42' :
          e.type === 'hawk' ? '#8d5524' : '#e5e5e5';
        ctx.beginPath();
        ctx.ellipse(0, 0, e.w * 0.36, e.h * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-6, -4);
        ctx.lineTo(-22, -26 + flap);
        ctx.lineTo(12, -6);
        ctx.fill();
        ctx.fillStyle = e.type === 'bat' ? '#ff4d6d' : '#ff9f1c';
        ctx.beginPath();
        ctx.moveTo(e.w * 0.3, -3);
        ctx.lineTo(e.w * 0.55, 2);
        ctx.lineTo(e.w * 0.3, 6);
        ctx.fill();
      } else if (e.type === 'sandViper') {
        ctx.strokeStyle = '#d4a373';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-24, 4);
        ctx.quadraticCurveTo(-8, -8 + Math.sin(time * 10) * 4, 8, 4);
        ctx.quadraticCurveTo(18, 10, 24, -2);
        ctx.stroke();
        ctx.fillStyle = '#ff0033';
        ctx.beginPath();
        ctx.arc(24, -4, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'giantMantis') {
        ctx.fillStyle = '#70e000';
        ctx.fillRect(-16, -30, 26, 52);
        ctx.beginPath();
        ctx.arc(10, -28, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffbe0b';
        ctx.beginPath();
        ctx.arc(15, -30, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#38b000';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(12, -10);
        ctx.lineTo(38, -22 + Math.sin(time * 8) * 6);
        ctx.lineTo(44, 6);
        ctx.stroke();
      } else if (e.type === 'ant') {
        ctx.fillStyle = '#9b2226';
        ctx.beginPath();
        ctx.arc(-10, 2, 7, 0, Math.PI * 2);
        ctx.arc(0, 2, 6, 0, Math.PI * 2);
        ctx.arc(10, 0, 7, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'gardenSpider') {
        ctx.fillStyle = '#3c096c';
        ctx.beginPath();
        ctx.ellipse(-6, 0, 12, 10, 0, 0, Math.PI * 2);
        ctx.arc(9, 2, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#240046';
        ctx.lineWidth = 2.5;
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 6, 4);
          ctx.lineTo(i * 12, 15);
          ctx.stroke();
        }
      } else if (e.type === 'sparrow') {
        const flap = Math.sin(time * 16) * 14;
        ctx.fillStyle = '#8d6e63';
        ctx.beginPath();
        ctx.ellipse(0, 0, 24, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-6, -4);
        ctx.lineTo(-18, -22 + flap);
        ctx.lineTo(8, -6);
        ctx.fill();
        ctx.fillStyle = '#ffb703';
        ctx.beginPath();
        ctx.moveTo(22, -2);
        ctx.lineTo(34, 2);
        ctx.lineTo(22, 6);
        ctx.fill();
      } else if (e.type === 'frog') {
        ctx.fillStyle = '#40916c';
        ctx.beginPath();
        ctx.ellipse(0, 4, 24, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d8f3dc';
        ctx.beginPath();
        ctx.arc(10, -10, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.arc(12, -10, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'mantis') {
        ctx.fillStyle = '#70e000';
        ctx.fillRect(-8, -20, 14, 34);
        ctx.beginPath();
        ctx.arc(6, -18, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#38b000';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(6, -6);
        ctx.lineTo(22, -14);
        ctx.lineTo(26, 2);
        ctx.stroke();
      } else {
        // Aphid
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Boss health bar
      if (e.isBoss) {
        ctx.scale(e.facing, 1); // unflip text/bar
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(-40, -e.h / 2 - 20, 80, 9);
        ctx.fillStyle = '#ff4d6d';
        ctx.fillRect(-38, -e.h / 2 - 18, 76 * (e.hp / e.maxHp), 5);
      }

      // Stunned stars
      if (e.stunTimer > 0) {
        ctx.fillStyle = '#ffe066';
        ctx.beginPath();
        ctx.arc(Math.cos(time * 8) * 14, -e.h / 2 - 8, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawProjectiles(ctx, p) {
    for (const pr of p.projectiles) {
      ctx.save();
      ctx.fillStyle = pr.color;
      ctx.shadowColor = pr.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawPlayer(ctx, p, time) {
    if (!p.act || p.isGameOver) return;
    const pal = p.palette;
    ctx.save();
    ctx.translate(p.cx, p.cy);

    // Invulnerability blink
    if (p.invulnTimer > 0 && !p.isSoul && Math.floor(time * 18) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    // Floating Soul Orb when knocked out mid-act
    if (p.isSoul) {
      this._drawSoulOrb(ctx, 0, 0, pal, time, 1.0);
      ctx.restore();
      return;
    }

    // Subtle non-text defensive shimmer when camouflaged or tucked in shell
    if (p.camouflaged || p.shellTucked) {
      ctx.strokeStyle = pal.bodyLight;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.4 + 0.25 * Math.sin(time * 7);
      ctx.beginPath();
      ctx.arc(0, 2, Math.max(p.w, p.h) * 0.56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Cheer / Harmony aura
    if (p.cheerBuffTimer > 0) {
      ctx.strokeStyle = pal.soulPrimary;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(p.w, p.h) * 0.72 + Math.sin(time * 10) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Wiggle rotation when hatching or pulsing
    if (p.wiggleTimer > 0) {
      ctx.rotate(Math.sin(time * 45) * 0.28);
    }

    ctx.scale(p.facing, 1);

    const actId = p.act.id;
    const phId = p.phase.id;

    if (
      phId === 'egg' ||
      phId === 'brood' ||
      phId === 'seed' ||
      phId === 'frogspawn' ||
      phId === 'ladyEgg' ||
      phId === 'eggSac' ||
      phId === 'mosqEgg' ||
      phId === 'birdEgg' ||
      phId === 'scorpEgg' ||
      phId === 'snailEgg' ||
      phId === 'hopperEgg' ||
      phId === 'dragonEgg'
    ) {
      this._drawEggStage(ctx, phId, pal, p.phaseProgress);
    } else if (actId === 'butterfly') {
      if (phId === 'caterpillar') this._drawCaterpillar(ctx, p, pal, time);
      else if (phId === 'chrysalis') this._drawChrysalis(ctx, pal, time, p.phaseProgress);
      else this._drawButterfly(ctx, p, pal, time);
    } else if (actId === 'bee') {
      if (phId === 'larva') this._drawBeeLarva(ctx, p, pal, time);
      else this._drawBee(ctx, p, pal, time, phId === 'guardian');
    } else if (actId === 'branch') {
      this._drawBranchBug(ctx, p, pal, time, phId);
    } else if (actId === 'frog') {
      this._drawFrogPlayer(ctx, p, pal, time, phId);
    } else if (actId === 'ladybug') {
      this._drawLadybugPlayer(ctx, p, pal, time, phId);
    } else if (actId === 'spider') {
      this._drawSpiderPlayer(ctx, p, pal, time, phId);
    } else if (actId === 'mosquito') {
      this._drawMosquitoPlayer(ctx, p, pal, time, phId);
    } else if (actId === 'bird') {
      this._drawBirdPlayer(ctx, p, pal, time, phId);
    } else if (actId === 'scorpion') {
      this._drawScorpionPlayer(ctx, p, pal, time, phId);
    } else if (actId === 'snail') {
      this._drawSnailPlayer(ctx, p, pal, time, phId);
    } else if (actId === 'grasshopper') {
      this._drawGrasshopperPlayer(ctx, p, pal, time, phId);
    } else {
      this._drawDragonflyPlayer(ctx, p, pal, time, phId);
    }

    ctx.restore();
  }

  _drawEggStage(ctx, phId, pal, cracks) {
    if (phId === 'brood') {
      ctx.fillStyle = pal.bodyLight;
      this._hex(ctx, 0, 0, 14);
      ctx.fill();
      ctx.strokeStyle = pal.bodyDark;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (phId === 'seed') {
      ctx.fillStyle = pal.bodyDark;
      ctx.beginPath();
      ctx.ellipse(0, 1, 10, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.bodyLight;
      ctx.beginPath();
      ctx.ellipse(4, -12, 6, 3, -0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (phId === 'frogspawn') {
      ctx.fillStyle = pal.bodyLight + 'bb';
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.bodyDark;
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (phId === 'ladyEgg') {
      ctx.fillStyle = pal.body;
      ctx.beginPath();
      ctx.ellipse(-4, 2, 6, 9, -0.1, 0, Math.PI * 2);
      ctx.ellipse(5, 1, 6, 9, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(-5, -2, 2, 0, Math.PI * 2);
      ctx.arc(4, -3, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (phId === 'eggSac') {
      ctx.fillStyle = pal.secondary;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.bodyMid;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-8, -5); ctx.lineTo(8, 5);
      ctx.moveTo(-8, 5); ctx.lineTo(8, -5);
      ctx.stroke();
    } else if (phId === 'birdEgg') {
      ctx.fillStyle = pal.secondary;
      ctx.beginPath();
      ctx.ellipse(0, 1, 12, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.bodyDark;
      ctx.beginPath();
      ctx.arc(-4, -3, 2, 0, Math.PI * 2);
      ctx.arc(4, 2, 2.5, 0, Math.PI * 2);
      ctx.arc(-1, 6, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (phId === 'scorpEgg') {
      ctx.fillStyle = pal.bodyMid;
      ctx.beginPath();
      ctx.ellipse(0, 2, 12, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.bodyLight;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (phId === 'snailEgg') {
      ctx.fillStyle = pal.bodyLight + 'dd';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-3, -3, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (phId === 'mosqEgg') {
      ctx.fillStyle = pal.bodyDark;
      ctx.beginPath();
      ctx.roundRect(-11, -3, 22, 12, 5);
      ctx.fill();
      ctx.fillStyle = pal.bodyLight;
      ctx.fillRect(-7, -2, 14, 3);
    } else if (phId === 'hopperEgg') {
      ctx.fillStyle = pal.body;
      ctx.beginPath();
      ctx.ellipse(0, 1, 10, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#f8f9fa';
      ctx.beginPath();
      ctx.ellipse(0, 1, 11, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.body;
      ctx.beginPath();
      ctx.arc(-3, -2, 2.8, 0, Math.PI * 2);
      ctx.arc(4, 3, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (cracks > 0) {
      ctx.strokeStyle = '#1b1b2f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, -2);
      ctx.lineTo(0, 3);
      ctx.lineTo(6, -3);
      ctx.stroke();
    }
  }

  _drawCaterpillar(ctx, p, pal, time) {
    const crawl = Math.abs(p.vx) > 10 ? time * 12 : time * 3;
    for (let i = 3; i >= 0; i--) {
      const sx = -14 + i * 9;
      const sy = Math.sin(crawl + i * 1.1) * 2.5;
      ctx.fillStyle = i === 3 ? pal.bodyMid : i % 2 === 0 ? pal.body : pal.bodyLight;
      ctx.beginPath();
      ctx.arc(sx, sy, i === 3 ? 10 : 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.arc(sx - 2, sy - 3, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Cute eyes & antennae
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(17, -3, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(18.5, -3, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.bodyDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(14, -9);
    ctx.lineTo(20, -16);
    ctx.stroke();
  }

  _drawChrysalis(ctx, pal, time, prog) {
    const glow = 0.5 + 0.5 * Math.sin(time * 6);
    ctx.shadowColor = pal.soulPrimary;
    ctx.shadowBlur = 10 + prog * 3;
    ctx.fillStyle = pal.bodyMid;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.bodyLight;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 245, 190, ${0.45 + glow * 0.45})`;
    ctx.beginPath();
    ctx.arc(-2, -6, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  _drawButterfly(ctx, p, pal, time) {
    const flap = Math.sin(time * (p.onGround ? 6 : 22));
    const wingScaleY = 0.35 + Math.abs(flap) * 0.75;

    // Elegant patterned wings in player's jewel hue
    ctx.save();
    ctx.fillStyle = pal.wingTint;
    ctx.strokeStyle = pal.bodyDark;
    ctx.lineWidth = 2;

    // Upper wing
    ctx.beginPath();
    ctx.ellipse(-8, -10 * wingScaleY, 19, 14 * wingScaleY, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Lower wing
    ctx.fillStyle = pal.secondary;
    ctx.beginPath();
    ctx.ellipse(-10, 7 * wingScaleY, 14, 10 * wingScaleY, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Natural delicate wing spots
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-15, -11 * wingScaleY, 3, 0, Math.PI * 2);
    ctx.arc(-6, -13 * wingScaleY, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Dark slender butterfly body
    ctx.fillStyle = '#1f2033';
    ctx.beginPath();
    ctx.ellipse(2, 0, 13, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eye & Antennae
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(12, -2, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.bodyLight;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(13, -3);
    ctx.quadraticCurveTo(19, -13, 23, -10);
    ctx.stroke();
  }

  _drawBeeLarva(ctx, p, pal, time) {
    const sq = Math.sin(time * 9) * 1.8;
    for (let i = -1; i <= 1; i++) {
      ctx.fillStyle = i === 1 ? pal.bodyLight : pal.secondary;
      ctx.beginPath();
      ctx.arc(i * 9, i === 0 ? -sq : sq * 0.5, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = pal.bodyDark;
    ctx.beginPath();
    ctx.arc(11, -2, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawBee(ctx, p, pal, time, isElder) {
    const flap = Math.sin(time * 42) * 7;
    // Translucent iridescent wings
    ctx.fillStyle = 'rgba(235, 250, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(-4, -12 + flap * 0.4, 12, 8, -0.3, 0, Math.PI * 2);
    ctx.ellipse(4, -13 - flap * 0.4, 10, 7, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Fuzzy striped bee body painted cleanly in player hue
    ctx.fillStyle = isElder ? pal.bodyLight : pal.body;
    ctx.beginPath();
    ctx.ellipse(0, 1, isElder ? 19 : 16, isElder ? 13 : 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Classic dark bee stripes
    ctx.fillStyle = '#1d1d24';
    ctx.fillRect(-9, -9, 5, 20);
    ctx.fillRect(0, -10, 5, 22);

    // Subtle sheen highlight
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(4, -5, 6, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Elder golden crown
    if (isElder) {
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.moveTo(6, -12);
      ctx.lineTo(10, -20);
      ctx.lineTo(14, -12);
      ctx.fill();
    }

    // Eye & Stinger
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(11, -3, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-16, 1);
    ctx.lineTo(-23, 2);
    ctx.lineTo(-16, 5);
    ctx.fill();
  }

  _drawBranchBug(ctx, p, pal, time, phId) {
    const isCamo = p.camouflaged;
    const isElder = phId === 'elder';
    const len = phId === 'nymph' ? 16 : phId === 'subadult' ? 23 : 26;
    const walk = isCamo ? 0 : Math.sin(time * 14) * (Math.abs(p.vx) > 10 ? 5 : 1);

    // Elegant player-tinted wooden bark twig
    ctx.strokeStyle = isCamo ? pal.bodyDark : pal.bodyMid;
    ctx.lineWidth = isCamo ? 6 : 5;
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(-len, isCamo ? 4 : 0);
    ctx.lineTo(len, isCamo ? 4 : -2);
    ctx.stroke();

    // Articulated stick legs
    ctx.strokeStyle = pal.bodyDark;
    ctx.lineWidth = 2.5;
    for (let i = -1; i <= 1; i++) {
      const lx = i * (len * 0.55);
      const footOffset = isCamo ? 0 : (i % 2 === 0 ? walk : -walk);
      ctx.beginPath();
      ctx.moveTo(lx, 2);
      ctx.lineTo(lx + footOffset, 13);
      ctx.stroke();
    }

    // Leaf buds / leaf-wings in player's luminous shade
    ctx.fillStyle = isCamo ? pal.body : pal.bodyLight;
    if (isElder) {
      const flutter = p.onGround ? 0 : Math.sin(time * 20) * 6;
      ctx.beginPath();
      ctx.ellipse(-4, -9 + flutter * 0.3, 16, 7, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.body;
      ctx.beginPath();
      ctx.ellipse(6, -8 - flutter * 0.3, 13, 6, 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(-4, -4, 7, 3.5, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Eye & Antennae (tucked away when camouflaged!)
    if (!isCamo) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(len - 2, -4, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(len - 1, -4, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.bodyLight;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(len, -4);
      ctx.lineTo(len + 10, -12);
      ctx.stroke();
    }
  }

  _drawFrogPlayer(ctx, p, pal, time, phId) {
    // Sticky Tongue Lash animation!
    if (p.tongueTimer > 0) {
      const ext = Math.sin((p.tongueTimer / 0.22) * Math.PI);
      const tLen = (p.tongueRange || 170) * ext;
      ctx.strokeStyle = '#ff758f';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(14, -4);
      ctx.lineTo(14 + tLen, -6);
      ctx.stroke();
      ctx.fillStyle = '#ff4d6d';
      ctx.beginPath();
      ctx.arc(14 + tLen, -6, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    if (phId === 'tadpole') {
      const wag = Math.sin(time * 22) * 5;
      ctx.strokeStyle = pal.bodyMid;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.quadraticCurveTo(-16, wag, -25, -wag * 0.6);
      ctx.stroke();
      ctx.fillStyle = pal.body;
      ctx.beginPath();
      ctx.ellipse(4, 0, 13, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(11, -3, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(12, -3, 1.4, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    const isAdult = phId === 'treefrog';
    const hopStretch = p.onGround ? 0 : -4;
    // Hind spring leg
    ctx.fillStyle = pal.bodyDark;
    ctx.beginPath();
    ctx.ellipse(-10, 9 - hopStretch * 0.5, isAdult ? 12 : 9, 6, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Jewel Tree-Frog body in player's color
    ctx.fillStyle = isAdult ? pal.body : pal.bodyLight;
    ctx.beginPath();
    ctx.ellipse(0, 2, isAdult ? 20 : 16, isAdult ? 14 : 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft pale belly & subtle back spots
    ctx.fillStyle = pal.secondary;
    ctx.beginPath();
    ctx.ellipse(2, 7, isAdult ? 12 : 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.bodyMid;
    ctx.beginPath();
    ctx.arc(-6, -4, 3, 0, Math.PI * 2);
    ctx.arc(1, -6, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Big perched frog eyes
    ctx.fillStyle = '#fff8dc';
    ctx.beginPath();
    ctx.arc(10, -10, isAdult ? 6.5 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(12, -10, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawLadybugPlayer(ctx, p, pal, time, phId) {
    if (phId === 'ladyLarva') {
      const crawl = Math.abs(p.vx) > 10 ? time * 14 : time * 3;
      for (let i = 3; i >= 0; i--) {
        ctx.fillStyle = i % 2 === 0 ? '#1f2436' : pal.body;
        ctx.beginPath();
        ctx.arc(-13 + i * 9, Math.sin(crawl + i) * 2, i === 3 ? 9 : 7.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(17, -3, 3, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (phId === 'ladyPupa') {
      ctx.shadowColor = pal.soulPrimary;
      ctx.shadowBlur = 10 + p.phaseProgress * 3;
      ctx.fillStyle = pal.body;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1b1b1b';
      ctx.beginPath();
      ctx.arc(-4, -4, 3, 0, Math.PI * 2);
      ctx.arc(4, 3, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      return;
    }

    // Adult Seven-Spot Ladybug!
    if (p.rollTimer > 0) {
      ctx.rotate(time * 24);
    }

    // Fluttering wings when airborne
    if (!p.onGround && p.rollTimer <= 0) {
      const flap = Math.sin(time * 34) * 7;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.ellipse(-4, -14 + flap * 0.4, 14, 7, -0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gleaming jewel dome shell in player's color
    ctx.fillStyle = pal.body;
    ctx.beginPath();
    ctx.arc(0, 4, 16, Math.PI, 0);
    ctx.lineTo(16, 8);
    ctx.lineTo(-16, 8);
    ctx.closePath();
    ctx.fill();

    // Glossy shell highlight
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(-4, -5, 7, 3, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Classic black head & spots!
    ctx.fillStyle = '#1b1b24';
    ctx.beginPath();
    ctx.arc(13, 2, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-8, -3, 3.2, 0, Math.PI * 2);
    ctx.arc(0, -6, 3.2, 0, Math.PI * 2);
    ctx.arc(4, 1, 2.8, 0, Math.PI * 2);
    ctx.arc(-4, 3, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Cute white eye
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(16, -1, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawSpiderPlayer(ctx, p, pal, time, phId) {
    const isElder = phId === 'orbWeaver';
    const scale = phId === 'spiderling' ? 0.78 : isElder ? 1.15 : 0.96;

    // Silk Balloon thread floating upward when gliding!
    if (!p.onGround && p.vy > -10) {
      ctx.strokeStyle = 'rgba(224, 251, 252, 0.75)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.quadraticCurveTo(Math.sin(time * 8) * 10, -45, 0, -82);
      ctx.stroke();
    }

    ctx.save();
    ctx.scale(scale, scale);
    const scurry = Math.abs(p.vx) > 10 ? Math.sin(time * 22) * 5 : 0;

    // 4 articulated legs visible on side
    ctx.strokeStyle = isElder ? pal.bodyLight : pal.body;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const lx = -10 + i * 7;
      const lift = i % 2 === 0 ? scurry : -scurry;
      ctx.beginPath();
      ctx.moveTo(lx, 2);
      ctx.lineTo(lx + (i < 2 ? -6 : 6), -6 + lift * 0.3);
      ctx.lineTo(lx + (i < 2 ? -10 : 10), 13 + lift * 0.4);
      ctx.stroke();
    }

    // Abdomen with elegant orb-weaver jewel pattern
    ctx.fillStyle = pal.bodyDark;
    ctx.beginPath();
    ctx.ellipse(-8, 0, 13, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isElder ? pal.bodyLight : pal.body;
    ctx.beginPath();
    ctx.ellipse(-8, -1, 6.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head + cute glistening spider eyes
    ctx.fillStyle = '#1b1b2f';
    ctx.beginPath();
    ctx.arc(9, 2, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.bodyLight;
    ctx.beginPath();
    ctx.arc(13, 0, 2.4, 0, Math.PI * 2);
    ctx.arc(11, -3.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawMosquitoPlayer(ctx, p, pal, time, phId) {
    if (phId === 'wriggler') {
      const wag = Math.sin(time * 24) * 4;
      ctx.strokeStyle = pal.bodyMid;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-16, wag);
      ctx.quadraticCurveTo(0, -wag, 14, 0);
      ctx.stroke();
      ctx.fillStyle = pal.bodyLight;
      ctx.beginPath();
      ctx.arc(14, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (phId === 'tumbler') {
      ctx.shadowColor = pal.soulPrimary;
      ctx.shadowBlur = 10;
      ctx.fillStyle = pal.body;
      ctx.beginPath();
      ctx.arc(0, -4, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.bodyLight;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(-4, 7, 7, 0, Math.PI);
      ctx.stroke();
      ctx.shadowBlur = 0;
      return;
    }
    // Adult Swamp Mosquito Ace!
    const flap = Math.sin(time * 48) * 7;
    ctx.fillStyle = 'rgba(225, 248, 255, 0.65)';
    ctx.beginPath();
    ctx.ellipse(-3, -10 + flap * 0.4, 13, 5, -0.25, 0, Math.PI * 2);
    ctx.fill();
    // Slender banded body
    ctx.fillStyle = pal.bodyDark;
    ctx.beginPath();
    ctx.ellipse(-6, 2, 13, 4.5, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.bodyLight;
    ctx.fillRect(-10, -1, 4, 6);
    ctx.fillRect(-2, -1, 4, 6);
    ctx.fillStyle = pal.bodyMid;
    ctx.beginPath();
    ctx.arc(10, -1, 5.5, 0, Math.PI * 2);
    ctx.fill();
    // Needle proboscis
    ctx.strokeStyle = pal.bodyLight;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(27, 4);
    ctx.stroke();
    // Dangling slender legs
    ctx.strokeStyle = pal.body;
    ctx.lineWidth = 1.6;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 6, 4);
      ctx.lineTo(i * 8 - 4, 14);
      ctx.stroke();
    }
  }

  _drawBirdPlayer(ctx, p, pal, time, phId) {
    if (phId === 'hatchling') {
      ctx.fillStyle = pal.bodyLight;
      ctx.beginPath();
      ctx.arc(0, 2, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff9f1c';
      ctx.beginPath();
      ctx.moveTo(11, -1); ctx.lineTo(20, 2); ctx.lineTo(11, 5);
      ctx.fill();
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(7, -3, 2.6, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const isSky = phId === 'skyBird';
    const flap = p.onGround ? Math.sin(time * 5) * 2 : Math.sin(time * 22) * 14;
    // Tail feathers
    ctx.fillStyle = pal.bodyDark;
    ctx.beginPath();
    ctx.moveTo(-14, 2); ctx.lineTo(-27, -4); ctx.lineTo(-25, 7);
    ctx.closePath();
    ctx.fill();
    // Plump songbird body in player's jewel plumage
    ctx.fillStyle = isSky ? pal.body : pal.bodyMid;
    ctx.beginPath();
    ctx.ellipse(0, 2, isSky ? 18 : 15, isSky ? 12 : 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // Soft breast highlight
    ctx.fillStyle = pal.secondary;
    ctx.beginPath();
    ctx.ellipse(4, 6, isSky ? 10 : 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Flapping Wing
    ctx.fillStyle = pal.bodyLight;
    ctx.beginPath();
    ctx.moveTo(-6, -2);
    ctx.lineTo(-14, -18 + flap);
    ctx.lineTo(10, -3);
    ctx.closePath();
    ctx.fill();
    // Head, eye & warm golden beak
    ctx.fillStyle = isSky ? pal.body : pal.bodyMid;
    ctx.beginPath();
    ctx.arc(13, -6, isSky ? 9 : 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fb8500';
    ctx.beginPath();
    ctx.moveTo(20, -8); ctx.lineTo(30, -5); ctx.lineTo(20, -2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(16, -8, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawScorpionPlayer(ctx, p, pal, time, phId) {
    const isEmp = phId === 'emperorScorp';
    const scale = phId === 'scorpling' ? 0.78 : isEmp ? 1.15 : 0.96;
    ctx.save();
    ctx.scale(scale, scale);

    // Segmented curving stinger tail
    ctx.strokeStyle = isEmp ? pal.body : pal.bodyMid;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, 2);
    ctx.bezierCurveTo(-28, -4, -26, -26, -6, -22 + Math.sin(time * 7) * 2);
    ctx.stroke();
    // Glowing stinger tip
    ctx.fillStyle = pal.bodyLight;
    ctx.beginPath();
    ctx.arc(-3, -21 + Math.sin(time * 7) * 2, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Armored carapace
    ctx.fillStyle = pal.bodyDark;
    ctx.beginPath();
    ctx.ellipse(0, 4, 18, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.body;
    ctx.beginPath();
    ctx.ellipse(-2, 1, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs
    const walk = Math.abs(p.vx) > 10 ? Math.sin(time * 20) * 4 : 0;
    ctx.strokeStyle = pal.bodyMid;
    ctx.lineWidth = 2.5;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 8, 8);
      ctx.lineTo(i * 8 + (i % 2 === 0 ? walk : -walk), 16);
      ctx.stroke();
    }

    // Twin Pincer Claws
    ctx.fillStyle = isEmp ? pal.bodyLight : pal.body;
    ctx.beginPath();
    ctx.arc(21, -2, 7, 0.4, Math.PI * 1.7);
    ctx.lineTo(21, -2);
    ctx.fill();

    // Eye
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(12, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawSnailPlayer(ctx, p, pal, time, phId) {
    const isElder = phId === 'elderSnail';
    const scale = phId === 'babySnail' ? 0.78 : isElder ? 1.15 : 0.96;
    ctx.save();
    ctx.scale(scale, scale);

    if (p.rollTimer > 0) {
      ctx.rotate(time * 24);
    }

    // Soft snail foot & eye-stalks (hidden when tucked in Armored Shell or spinning!)
    if (!p.shellTucked && p.rollTimer <= 0) {
      ctx.fillStyle = pal.secondary;
      ctx.beginPath();
      ctx.roundRect(-18, 6, 36, 9, 5);
      ctx.fill();
      ctx.strokeStyle = pal.bodyMid;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(14, 6); ctx.lineTo(20, -6);
      ctx.moveTo(11, 6); ctx.lineTo(14, -7);
      ctx.stroke();
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(20, -7, 2.2, 0, Math.PI * 2);
      ctx.arc(14, -8, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Iridescent Spiral Shell in player's color
    const shellY = p.shellTucked || p.rollTimer > 0 ? 2 : -3;
    ctx.fillStyle = isElder ? pal.bodyLight : pal.body;
    if (isElder) {
      ctx.shadowColor = pal.soulPrimary;
      ctx.shadowBlur = 10;
    }
    ctx.beginPath();
    ctx.arc(-2, shellY, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Classic dark spiral swirl
    ctx.strokeStyle = pal.bodyDark;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(-2, shellY, 9, 0, Math.PI * 1.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-2, shellY, 4, 0, Math.PI * 1.4);
    ctx.stroke();
    ctx.restore();
  }

  _drawGrasshopperPlayer(ctx, p, pal, time, phId) {
    const isGold = phId === 'goldenHopper';
    const scale = phId === 'hopperNymph' ? 0.8 : isGold ? 1.12 : 0.96;
    ctx.save();
    ctx.scale(scale, scale);

    // Translucent gliding wings in Elder phase
    if (isGold && !p.onGround) {
      const flap = Math.sin(time * 28) * 6;
      ctx.fillStyle = pal.secondary + 'bb';
      ctx.beginPath();
      ctx.ellipse(-4, -12 + flap * 0.4, 16, 6, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Powerful springy Z-shaped hind leg
    const bend = p.onGround ? 0 : 8;
    ctx.strokeStyle = pal.bodyDark;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, 2);
    ctx.lineTo(-14, -10 + bend * 0.4);
    ctx.lineTo(-18, 12 + bend * 0.3);
    ctx.stroke();

    // Sleek elongated grasshopper body in player's color
    ctx.fillStyle = isGold ? pal.bodyLight : pal.body;
    ctx.beginPath();
    ctx.ellipse(0, 1, 20, 8, -0.08, 0, Math.PI * 2);
    ctx.fill();

    // Head, big eye & long swept antennae
    ctx.fillStyle = pal.bodyMid;
    ctx.beginPath();
    ctx.arc(17, -3, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(20, -5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(21, -5, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = pal.bodyLight;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(19, -9);
    ctx.quadraticCurveTo(26, -20, 10, -22);
    ctx.stroke();
    ctx.restore();
  }

  _drawDragonflyPlayer(ctx, p, pal, time, phId) {
    if (phId === 'dragonNymph') {
      const walk = Math.abs(p.vx) > 10 ? Math.sin(time * 18) * 4 : 0;
      ctx.strokeStyle = pal.bodyDark;
      ctx.lineWidth = 2.2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 7, 3);
        ctx.lineTo(i * 8 + (i % 2 === 0 ? walk : -walk), 12);
        ctx.stroke();
      }
      ctx.fillStyle = pal.bodyMid;
      ctx.beginPath();
      ctx.ellipse(-2, 1, 16, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.bodyLight;
      ctx.beginPath();
      ctx.arc(13, -1, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(15, -2, 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    const isAce = phId === 'dragonflyAdult';
    const scale = isAce ? 1.08 : 0.92;
    ctx.save();
    ctx.scale(scale, scale);

    // 4 rapid translucent shimmering wings (double-pair dragonfly silhouette!)
    const f1 = Math.sin(time * 48) * 7;
    const f2 = Math.cos(time * 48) * 7;
    ctx.fillStyle = 'rgba(225, 252, 255, 0.7)';
    ctx.strokeStyle = pal.bodyLight + 'aa';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(-3, -10 + f1 * 0.45, 18, 5, -0.22, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(5, -11 + f2 * 0.45, 16, 4.5, 0.18, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Long slender jeweled segmented tail
    ctx.strokeStyle = isAce ? pal.bodyLight : pal.body;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-26, 2);
    ctx.lineTo(6, 0);
    ctx.stroke();
    // Delicate dark tail rings
    ctx.fillStyle = pal.bodyDark;
    ctx.fillRect(-20, -0.5, 3, 5);
    ctx.fillRect(-12, -1, 3, 5);
    ctx.fillRect(-4, -1.5, 3, 5);

    // Metallic thorax & large jewel compound eyes
    ctx.fillStyle = pal.body;
    ctx.beginPath();
    ctx.ellipse(8, 0, 8, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.bodyLight;
    ctx.beginPath();
    ctx.arc(17, -2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(19, -4, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawSoulOrb(ctx, x, y, pal, time, scale = 1) {
    const r = (15 + Math.sin(time * 6) * 2) * scale;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r * 2.2);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, pal.soulPrimary);
    grad.addColorStop(0.7, pal.soulGlow + '88');
    grad.addColorStop(1, pal.soulGlow + '00');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawOwlGaze(ctx, level, camX, time) {
    const owl = level.owl;
    ctx.save();
    if (owl.state === 'warning') {
      ctx.fillStyle = `rgba(255, 224, 102, ${0.12 + 0.1 * Math.sin(time * 16)})`;
      ctx.fillRect(owl.scanX - owl.beamW / 2, 0, owl.beamW, CANVAS_H);
      ctx.font = '800 18px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe066';
      ctx.fillText('OWL GAZE INCOMING — HOLD ACTION TO FREEZE!', owl.scanX, 130);
    } else if (owl.state === 'scanning') {
      const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
      grad.addColorStop(0, 'rgba(255, 235, 130, 0.55)');
      grad.addColorStop(1, 'rgba(255, 120, 90, 0.25)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(owl.scanX - 35, 0);
      ctx.lineTo(owl.scanX + 35, 0);
      ctx.lineTo(owl.scanX + owl.beamW / 2, CANVAS_H);
      ctx.lineTo(owl.scanX - owl.beamW / 2, CANVAS_H);
      ctx.closePath();
      ctx.fill();

      // Glowing Owl Eyes at top of screen
      ctx.fillStyle = '#ffbe0b';
      ctx.shadowColor = '#ffbe0b';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(owl.scanX - 18, 52, 10, 0, Math.PI * 2);
      ctx.arc(owl.scanX + 18, 52, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(owl.scanX - 18, 52, 4, 0, Math.PI * 2);
      ctx.arc(owl.scanX + 18, 52, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawWindOverlay(ctx, level, time) {
    ctx.save();
    if (level.wind.warning > 0) {
      ctx.font = '800 16px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#b8f2e6';
      ctx.fillText('CANOPY WIND GUST — HOLD ACTION TO GRIP BRANCH!', CANVAS_W / 2, 112);
    } else {
      ctx.strokeStyle = 'rgba(210, 245, 255, 0.35)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 16; i++) {
        const y = ((i * 53 + time * 40) % CANVAS_H);
        const x = CANVAS_W - (((time * 750 + i * 190) % (CANVAS_W + 220)));
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 90, y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawHUD(ctx, level, players, runElapsed, time, difficulty = null, screenBlocked = false) {
    ctx.save();

    // Top-center Act, Lifespan & Smart Flow Difficulty Bar
    const barW = 360;
    const barX = CANVAS_W / 2 - barW / 2;
    ctx.fillStyle = 'rgba(10, 22, 16, 0.72)';
    ctx.beginPath();
    ctx.roundRect(barX - 24, 12, barW + 48, 56, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = '800 14px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3b0';
    ctx.fillText(level.act.title, CANVAS_W / 2, 31);

    // Distance / Life-journey progress bar
    const maxX = Math.max(...players.filter((p) => p.active).map((p) => p.x), 0);
    const pct = Math.max(0, Math.min(1, maxX / (level.length - 300)));
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.roundRect(barX, 41, barW, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#70e000';
    ctx.beginPath();
    ctx.roundRect(barX, 41, Math.max(10, barW * pct), 10, 5);
    ctx.fill();

    // Timer + Adaptive Difficulty Flow label
    const mins = Math.floor(runElapsed / 60);
    const secs = Math.floor(runElapsed % 60).toString().padStart(2, '0');
    const diffLabel = difficulty ? `  |  Flow: ${difficulty.label}` : '';
    ctx.font = '600 11px "Segoe UI", sans-serif';
    ctx.fillStyle = '#cde3cc';
    ctx.fillText(`Birth ── Prime ── Ascension  |  ${mins}:${secs}${diffLabel}`, CANVAS_W / 2, 64);

    // Screen-blocked co-op edge cue (when faster player is waiting for partner to catch up)
    if (screenBlocked) {
      const pulse = 0.65 + 0.35 * Math.sin(time * 8);
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = 'rgba(10, 22, 16, 0.78)';
      ctx.beginPath();
      ctx.roundRect(CANVAS_W - 210, CANVAS_H / 2 - 22, 192, 40, 12);
      ctx.fill();
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = '800 13px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff3b0';
      ctx.fillText('← Wait for Partner', CANVAS_W - 114, CANVAS_H / 2 + 3);
      ctx.restore();
    }

    // Player HUD Cards (Left for P1, Right for P2)
    players.forEach((p, idx) => {
      const cardW = 290;
      const cardX = idx === 0 ? 16 : CANVAS_W - cardW - 16;
      const cardY = 12;

      ctx.fillStyle = 'rgba(10, 22, 16, 0.74)';
      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardW, 74, 12);
      ctx.fill();
      ctx.strokeStyle = p.active ? p.palette.soulPrimary + '99' : 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (!p.active) {
        ctx.font = '700 13px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#bfd6c1';
        ctx.fillText(
          idx === 0 ? 'Player 1 — Press Any Button / WASD' : 'Player 2 — Press Any Button / Arrow',
          cardX + cardW / 2,
          cardY + 34
        );
        ctx.font = '600 11px "Segoe UI", sans-serif';
        ctx.fillStyle = '#8fa892';
        ctx.fillText('to Drop In Anytime!', cardX + cardW / 2, cardY + 54);
        return;
      }

      // Name & Life Phase
      ctx.textAlign = 'left';
      ctx.font = '800 13px "Segoe UI", sans-serif';
      ctx.fillStyle = p.isGameOver ? '#ff758f' : p.palette.soulPrimary;
      ctx.fillText(`P${idx + 1} • ${p.isGameOver ? 'GAME OVER' : p.phase.label}`, cardX + 12, cardY + 22);

      // Hearts (always empty when Game Over — never refilled!)
      for (let h = 0; h < p.maxHp; h++) {
        const filled = !p.isGameOver && h < p.hp;
        ctx.fillStyle = filled ? '#ff4d6d' : 'rgba(255,255,255,0.14)';
        ctx.beginPath();
        ctx.arc(cardX + cardW - 18 - h * 18, cardY + 18, 6, 0, Math.PI * 2);
        ctx.fill();
      }

      if (p.isGameOver) {
        ctx.font = '800 12px "Segoe UI", sans-serif';
        ctx.fillStyle = '#ff758f';
        ctx.fillText('✖ OUT OF HEARTS — GAME OVER', cardX + 12, cardY + 44);
        ctx.font = '600 10.5px "Segoe UI", sans-serif';
        ctx.fillStyle = 'rgba(255, 190, 195, 0.78)';
        ctx.fillText('No respawns left for this run', cardX + 12, cardY + 62);
        return;
      }

      // Growth / Metamorphosis bar OR Flight fuel
      const ph = p.phase;
      const hasNext = p.phaseIndex < p.act.phases.length - 1;
      if (hasNext) {
        const gp = Math.min(1, p.phaseProgress / ph.threshold);
        ctx.font = '600 11px "Segoe UI", sans-serif';
        ctx.fillStyle = '#d8f3dc';
        ctx.fillText(`Growth: ${Math.min(p.phaseProgress, ph.threshold)}/${ph.threshold}`, cardX + 12, cardY + 42);
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(cardX + 105, cardY + 34, 170, 8);
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(cardX + 105, cardY + 34, 170 * gp, 8);
      } else {
        const fp = Math.min(1, p.flightFuel / (ph.maxFlightFuel || 1));
        ctx.font = '600 11px "Segoe UI", sans-serif';
        ctx.fillStyle = '#d8f3dc';
        ctx.fillText('Wing Stamina', cardX + 12, cardY + 42);
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(cardX + 105, cardY + 34, 170, 8);
        ctx.fillStyle = p.palette.soulPrimary;
        ctx.fillRect(cardX + 105, cardY + 34, 170 * fp, 8);
      }

      // Ability hint
      ctx.font = '600 11px "Segoe UI", sans-serif';
      ctx.fillStyle = '#a8c6ad';
      ctx.fillText(`Ability: ${ph.ability}`, cardX + 12, cardY + 62);
    });

    // Contextual Phase Banner at bottom center
    const activeBanner = players.find((p) => p.active && p.bannerTimer > 0);
    if (activeBanner) {
      const alpha = Math.min(1, activeBanner.bannerTimer);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(10, 22, 16, 0.84)';
      ctx.beginPath();
      ctx.roundRect(CANVAS_W / 2 - 360, CANVAS_H - 64, 720, 44, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 240, 145, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.font = '700 14px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff6b8';
      ctx.fillText(activeBanner.bannerText, CANVAS_W / 2, CANVAS_H - 37);
    }

    ctx.restore();
  }

  _drawSoulTransfer(ctx, st, players, time) {
    const t = Math.min(1, st.elapsed / st.duration);
    ctx.save();

    // Smooth veil: darkens as souls lift from old bodies, peaks during world swap, then fades clear as souls arrive into each player's exact new egg!
    let veilAlpha;
    if (st.nextAct === null) {
      veilAlpha = Math.min(0.86, t * 1.9);
    } else if (t < 0.46) {
      veilAlpha = (t / 0.46) * 0.84;
    } else if (t < 0.56) {
      veilAlpha = 0.84;
    } else {
      veilAlpha = Math.max(0.06, 0.84 * (1 - (t - 0.56) / 0.36));
    }

    ctx.fillStyle = `rgba(7, 13, 22, ${veilAlpha})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Starlight particles scaled with veil
    if (veilAlpha > 0.12) {
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 60; i++) {
        const sx = (i * 173 + time * 18) % CANVAS_W;
        const sy = (i * 97) % CANVAS_H;
        ctx.globalAlpha = veilAlpha * (0.25 + 0.55 * Math.abs(Math.sin(time * 2 + i)));
        ctx.fillRect(sx, sy, 2.5, 2.5);
      }
      ctx.globalAlpha = 1;
    }

    // Arc each living active player's soul from their exact departure location directly into their exact arrival location!
    const activePlayers = players.filter((p) => p.active && !p.isGameOver);
    const flightU = Math.max(0, Math.min(1, (t - 0.05) / 0.84));
    // Smooth, dreamy cubic ease-in-out for a slower, graceful soul journey
    const ease = flightU < 0.5
      ? 4 * flightU * flightU * flightU
      : 1 - Math.pow(-2 * flightU + 2, 3) / 2;

    activePlayers.forEach((p, idx) => {
      const sp = (st.startPos && st.startPos[p.index]) || { x: 240 + idx * 45, y: 470 };
      const ep = (st.endPos && st.endPos[p.index]) || { x: 160 + idx * 48, y: 520 };

      // Graceful high parabolic control point across the sky
      const ctrlX = (sp.x + ep.x) * 0.5 + (idx === 0 ? -90 : 90);
      const ctrlY = Math.min(sp.y, ep.y) - (290 + idx * 55);

      const qPos = (s) => {
        const inv = 1 - s;
        return {
          x: inv * inv * sp.x + 2 * inv * s * ctrlX + s * s * ep.x,
          y: inv * inv * sp.y + 2 * inv * s * ctrlY + s * s * ep.y,
        };
      };

      const cur = qPos(ease);

      // Highlight ring directly at this player's exact destination egg once the new world is revealed
      if (st.switchedLevel || st.nextAct === null) {
        const ringAlpha = Math.max(0, Math.min(1, (t - 0.48) * 3)) * (1 - Math.max(0, (t - 0.9) * 8));
        ctx.save();
        ctx.globalAlpha = ringAlpha;
        ctx.strokeStyle = p.palette.soulPrimary;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ep.x, ep.y, 26 + Math.sin(time * 8 + idx) * 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Luminous fading comet tail behind the soul orb
      const tailStart = Math.max(0, ease - 0.34);
      const orbFade = t > 0.91 ? Math.max(0, 1 - (t - 0.91) / 0.09) : 1;
      if (orbFade > 0.02) {
        ctx.save();
        ctx.globalAlpha = orbFade;
        ctx.strokeStyle = p.palette.soulPrimary + '99';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let step = 0; step <= 20; step++) {
          const s = tailStart + (ease - tailStart) * (step / 20);
          const pt = qPos(s);
          if (step === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();

        this._drawSoulOrb(ctx, cur.x, cur.y, p.palette, time, 1.35 * (0.7 + 0.3 * orbFade));
        ctx.restore();
      }
    });

    // Poetic narration, >90% Mastery Award & Subtle Starlight Level Progress Graph
    const textAlpha = t < 0.80 ? Math.min(1, t * 3.5) : Math.max(0, 1 - (t - 0.80) / 0.18);
    if (textAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = textAlpha;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(7, 13, 22, 0.85)';

      ctx.font = '800 30px "Segoe UI", sans-serif';
      ctx.strokeText(st.headline, CANVAS_W / 2, 118);
      ctx.fillStyle = '#fff3b0';
      ctx.fillText(st.headline, CANVAS_W / 2, 118);

      ctx.font = '600 17px "Segoe UI", sans-serif';
      ctx.strokeText(st.subline, CANVAS_W / 2, 154);
      ctx.fillStyle = '#cde3cc';
      ctx.fillText(st.subline, CANVAS_W / 2, 154);

      // 90%+ Level Mastery Award Ribbon (only shown when >90% of possible level points were collected!)
      if (st.masteryAward) {
        const shimmer = 0.85 + 0.15 * Math.sin(time * 6);
        ctx.save();
        ctx.globalAlpha = textAlpha * shimmer;
        const bw = 540;
        const bx = CANVAS_W / 2 - bw / 2;
        const by = 176;
        ctx.fillStyle = 'rgba(255, 214, 70, 0.16)';
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, 46, 999);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 224, 102, 0.78)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.font = '800 16px "Segoe UI", sans-serif';
        ctx.fillStyle = '#ffe58f';
        ctx.fillText(`★ GOLDEN HARVEST AWARD — ${st.actPct}% OF LEVEL MASTERED! ★`, CANVAS_W / 2, by + 29);
        ctx.restore();
      }

      // Subtle, low-contrast Starlight Progress Graph showing how each level is going!
      if (st.history && st.history.length > 0) {
        this._drawTransitionGraph(ctx, st, textAlpha, time);
      }

      ctx.font = '600 13px "Segoe UI", sans-serif';
      ctx.fillStyle = 'rgba(155, 224, 145, 0.85)';
      ctx.fillText('Press Jump / Action to continue when ready...', CANVAS_W / 2, CANVAS_H - 26);
      ctx.restore();
    }

    ctx.restore();
  }

  // Clean starlight progress bar-chart: ONLY played levels (zero future unplayed bugs!),
  // with separate matching player-colored columns (Aqua for P1, Rose for P2) + 90%★ Mastery line!
  _drawTransitionGraph(ctx, st, alpha, time) {
    const hist = st.history;
    const latest = hist[hist.length - 1];
    const shortNames = [
      'Butterfly', 'Bee', 'Branch', 'Frog', 'Ladybug', 'Spider',
      'Mosquito', 'Bird', 'Scorpion', 'Snail', 'Hopper', 'Dragonfly',
    ];

    const playedCount = hist.length;
    const gw = Math.min(720, Math.max(420, 170 + playedCount * 86));
    const gh = 136;
    const gx = CANVAS_W / 2 - gw / 2;
    const gy = CANVAS_H - gh - 44;

    ctx.save();
    ctx.globalAlpha = alpha * 0.92;

    // Soft glass backdrop blending gently into the starry transition
    ctx.fillStyle = 'rgba(8, 16, 26, 0.56)';
    ctx.beginPath();
    ctx.roundRect(gx, gy, gw, gh, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Header: Played act % + player-colored running totals
    ctx.textAlign = 'left';
    ctx.font = '700 11.5px "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(220, 240, 228, 0.9)';
    ctx.fillText(
      `PLAYED LEVELS • ${shortNames[latest.actIndex]?.toUpperCase() || `ACT ${latest.roman}`}: ${latest.pct}%`,
      gx + 14,
      gy + 20
    );

    const soloP2 = !st.twoPlayers && st.soloPlayerIndex === 1;
    ctx.textAlign = 'right';
    ctx.font = '800 11.5px "Segoe UI", sans-serif';
    if (st.twoPlayers) {
      ctx.fillStyle = '#62f5ff';
      ctx.fillText(`■ Aqua: ${latest.p1Score} (${latest.p1Total})`, gx + gw - 148, gy + 20);
      ctx.fillStyle = '#ff77c8';
      ctx.fillText(`■ Rose: ${latest.p2Score} (${latest.p2Total})`, gx + gw - 14, gy + 20);
    } else if (soloP2) {
      ctx.fillStyle = '#ff77c8';
      ctx.fillText(`■ Rose: ${latest.p2Score} (${latest.p2Total})`, gx + gw - 14, gy + 20);
    } else {
      ctx.fillStyle = '#62f5ff';
      ctx.fillText(`■ Aqua: ${latest.p1Score} (${latest.p1Total})`, gx + gw - 14, gy + 20);
    }

    // Plot area with 0% / 50% / 90%★ guide lines
    const px = gx + 48;
    const py = gy + 36;
    const pw = gw - 66;
    const ph = gh - 62;

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px, py + ph); ctx.lineTo(px + pw, py + ph);
    ctx.moveTo(px, py + ph * 0.5); ctx.lineTo(px + pw, py + ph * 0.5);
    ctx.stroke();

    const y90 = py + ph * 0.1;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 224, 102, 0.45)';
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(px, y90); ctx.lineTo(px + pw, y90);
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = 'right';
    ctx.font = '700 10px "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(255, 224, 102, 0.85)';
    ctx.fillText('90%★', px - 6, y90 + 3);
    ctx.fillStyle = 'rgba(200, 224, 212, 0.55)';
    ctx.fillText('50%', px - 6, py + ph * 0.5 + 3);
    ctx.fillText('0%', px - 6, py + ph + 3);

    // Draw ONLY the played levels — with each player's own color column!
    const slotW = pw / Math.max(1, playedCount);
    const maxPlayerScore = Math.max(
      12,
      ...hist.map((h) => Math.max(h.p1Score, st.twoPlayers ? h.p2Score : 0))
    );

    hist.forEach((entry, i) => {
      const cx = px + (i + 0.5) * slotW;
      const isLatest = i === playedCount - 1;

      if (st.twoPlayers) {
        // Two side-by-side columns in exact player colors: Aqua (left) & Rose (right)!
        const colW = Math.min(22, slotW * 0.30);
        const gap = 4;
        const h1 = Math.max(4, (entry.p1Score / maxPlayerScore) * ph);
        const h2 = Math.max(4, (entry.p2Score / maxPlayerScore) * ph);

        ctx.save();
        if (isLatest) {
          ctx.shadowColor = '#62f5ff';
          ctx.shadowBlur = 8;
        }
        ctx.fillStyle = '#38c6d9';
        ctx.beginPath();
        ctx.roundRect(cx - colW - gap / 2, py + ph - h1, colW, h1, [4, 4, 2, 2]);
        ctx.fill();

        if (isLatest) {
          ctx.shadowColor = '#ff77c8';
          ctx.shadowBlur = 8;
        }
        ctx.fillStyle = '#ff77c8';
        ctx.beginPath();
        ctx.roundRect(cx + gap / 2, py + ph - h2, colW, h2, [4, 4, 2, 2]);
        ctx.fill();
        ctx.restore();

        // Player-colored score numbers right above each player's column!
        ctx.textAlign = 'center';
        ctx.font = '800 10px "Segoe UI", sans-serif';
        ctx.fillStyle = '#62f5ff';
        ctx.fillText(`${entry.p1Score}`, cx - colW / 2 - gap / 2, Math.max(py + 8, py + ph - h1 - 4));
        ctx.fillStyle = '#ff77c8';
        ctx.fillText(`${entry.p2Score}`, cx + colW / 2 + gap / 2, Math.max(py + 8, py + ph - h2 - 4));
      } else {
        // 1-Player mode: column in the active player's color (Aqua for P1, Rose for P2)!
        const colW = Math.min(38, slotW * 0.45);
        const barH = Math.max(6, (entry.pct / 100) * ph);
        const soloColor = soloP2 ? '#ff77c8' : '#38c6d9';
        const soloGlow = soloP2 ? '#ff77c8' : '#62f5ff';
        const soloText = soloP2 ? '#ffb3e1' : '#9bf6ff';
        ctx.save();
        if (isLatest) {
          ctx.shadowColor = soloGlow;
          ctx.shadowBlur = 10 + Math.sin(time * 5) * 2;
        }
        ctx.fillStyle = soloColor;
        ctx.beginPath();
        ctx.roundRect(cx - colW / 2, py + ph - barH, colW, barH, [5, 5, 2, 2]);
        ctx.fill();
        ctx.restore();

        ctx.textAlign = 'center';
        ctx.font = '800 10.5px "Segoe UI", sans-serif';
        ctx.fillStyle = soloText;
        ctx.fillText(`${entry.pct}%`, cx, Math.max(py + 9, py + ph - barH - 5));
      }

      // Bug short name + gold ★ crown if 90%+ mastered!
      ctx.textAlign = 'center';
      ctx.font = isLatest ? '800 11px "Segoe UI", sans-serif' : '700 10.5px "Segoe UI", sans-serif';
      ctx.fillStyle = entry.mastery ? '#ffe066' : isLatest ? '#fff3b0' : 'rgba(220, 240, 228, 0.85)';
      const name = shortNames[entry.actIndex] || `Act ${entry.roman}`;
      ctx.fillText(entry.mastery ? `★ ${name}` : name, cx, gy + gh - 8);
    });

    ctx.restore();
  }

  _hex(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const hx = x + Math.cos(a) * r;
      const hy = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
  }

  // 6 Distinct Celebratory Victory Dances for the Champion Bug Showcase!
  static VICTORY_DANCES = [
    { id: 'discoBounce', name: 'Disco Boogie Jig' },
    { id: 'victoryBackflip', name: 'Acrobatic Backflip Fiesta' },
    { id: 'moonwalkSlide', name: 'Smooth Moonwalk Glide' },
    { id: 'twirlWaltz', name: 'Sky Ribbon Waltz' },
    { id: 'joyfulHopscotch', name: 'Bouncy Polka & Crown Toss' },
    { id: 'heroicSpinDash', name: 'Supersonic Victory Tornado' },
  ];

  // Draws the Grand Champion(s) live & animated in their most successful bug species with a Victory Dance!
  renderChampionStage(targetCanvas, championInfo, time) {
    const ctx = targetCanvas.getContext('2d');
    const W = targetCanvas.width;
    const H = targetCanvas.height;
    ctx.clearRect(0, 0, W, H);

    const winners = championInfo.winners;
    const primaryAct = winners[0].bestAct;
    const th = primaryAct.theme;
    const dance = championInfo.dance || Renderer.VICTORY_DANCES[0];

    // 1. Rich sky backdrop from the Champion's signature world
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, th.skyTop);
    sky.addColorStop(0.6, th.skyMid);
    sky.addColorStop(1, th.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Dance-specific stage background effects!
    if (dance.id === 'discoBounce') {
      // Sweeping colorful disco spotlights + hanging mini disco ball!
      const spotCols = ['rgba(98,245,255,0.2)', 'rgba(255,119,200,0.2)', 'rgba(255,224,102,0.2)'];
      for (let i = 0; i < 3; i++) {
        const ang = Math.sin(time * 2.4 + i * 2.1) * 0.45;
        ctx.save();
        ctx.translate(W * (0.25 + i * 0.25), 0);
        ctx.rotate(ang);
        ctx.fillStyle = spotCols[i];
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-95, H);
        ctx.lineTo(95, H);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      // Sparkling disco ball at top center
      ctx.save();
      ctx.strokeStyle = '#fff5c0';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, 118); ctx.stroke();
      ctx.fillStyle = '#e0fbfc';
      ctx.beginPath(); ctx.arc(W / 2, 128, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe066';
      for (let d = 0; d < 6; d++) {
        const a = time * 3 + d;
        ctx.fillRect(W / 2 + Math.cos(a) * 10 - 2, 128 + Math.sin(d * 1.3) * 10 - 2, 4, 4);
      }
      ctx.restore();
    } else {
      // Celebratory radial sunbeams behind the Champion
      ctx.save();
      ctx.translate(W / 2, H * 0.48);
      ctx.rotate(time * (dance.id === 'heroicSpinDash' ? 0.85 : 0.25));
      for (let i = 0; i < 12; i++) {
        ctx.rotate(Math.PI / 6);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 245, 180, 0.14)' : 'rgba(255, 255, 255, 0.05)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-42, -W);
        ctx.lineTo(42, -W);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Orbiting celebration confetti / sparkles / music notes
    for (let i = 0; i < 36; i++) {
      const sx = ((i * 131 + Math.sin(time * 1.4 + i) * 35) % W + W) % W;
      const sy = ((i * 79 + time * (dance.id === 'joyfulHopscotch' ? 75 : 42)) % H);
      ctx.fillStyle = i % 3 === 0 ? '#ffe066' : i % 3 === 1 ? '#62f5ff' : '#ff77c8';
      ctx.globalAlpha = 0.5 + 0.45 * Math.abs(Math.sin(time * 3 + i));
      if (dance.id === 'moonwalkSlide' || dance.id === 'twirlWaltz') {
        if (i % 5 === 0) {
          ctx.font = '700 20px "Segoe UI", sans-serif';
          ctx.fillText(i % 2 === 0 ? '♪' : '♫', sx, sy);
          continue;
        }
      }
      ctx.beginPath();
      ctx.arc(sx, sy, 3 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 2. Golden Victory Podium
    const podY = H * 0.72;
    const podGrad = ctx.createLinearGradient(0, podY, 0, H);
    podGrad.addColorStop(0, '#ffe066');
    podGrad.addColorStop(0.25, '#d4a017');
    podGrad.addColorStop(1, '#3d2a12');
    ctx.fillStyle = podGrad;
    ctx.beginPath();
    ctx.roundRect(W * 0.18, podY, W * 0.64, H - podY + 20, 22);
    ctx.fill();
    ctx.strokeStyle = '#fff5c0';
    ctx.lineWidth = 3;
    ctx.stroke();

    // 3. Draw the Champion Bug(s) performing the chosen Victory Dance!
    winners.forEach((w, idx) => {
      const baseCx = winners.length === 1 ? W * 0.5 : W * (idx === 0 ? 0.37 : 0.63);
      const baseCy = podY - 76;
      const dtPhase = time + idx * 0.65;
      const adultPhase = w.bestAct.phases[w.bestAct.phases.length - 1];

      // Compute dance choreography transforms: offset, rotation, squash/stretch, facing, crown toss!
      let offX = 0;
      let offY = 0;
      let rot = 0;
      let scaleX = 1;
      let scaleY = 1;
      let facing = 1;
      let crownOffY = 0;
      let crownRot = 0;
      let danceSpeedTime = time * 1.4;

      if (dance.id === 'discoBounce') {
        // 1. Disco Boogie Jig: funky beat bounces + squash/stretch + rhythmic flips!
        const beat = dtPhase * 5.2;
        const hop = Math.abs(Math.sin(beat));
        offX = Math.sin(dtPhase * 2.6) * 58;
        offY = -hop * 38;
        scaleX = 1 + (1 - hop) * 0.18 - hop * 0.08;
        scaleY = 1 - (1 - hop) * 0.14 + hop * 0.12;
        rot = Math.sin(beat * 0.5) * 0.18;
        facing = Math.cos(dtPhase * 2.6) >= 0 ? 1 : -1;
        crownOffY = -hop * 14;
      } else if (dance.id === 'victoryBackflip') {
        // 2. Acrobatic Backflip Fiesta: crouch -> high leap -> full 360° flip -> superhero landing!
        const cycle = (dtPhase * 0.55) % 1;
        if (cycle < 0.18) {
          // Anticipation crouch
          const c = cycle / 0.18;
          offY = c * 16;
          scaleX = 1 + c * 0.24;
          scaleY = 1 - c * 0.22;
        } else if (cycle < 0.72) {
          // Soaring 360° backflip!
          const u = (cycle - 0.18) / 0.54;
          offY = -Math.sin(u * Math.PI) * 145;
          offX = Math.sin(u * Math.PI * 2) * 28;
          rot = -u * Math.PI * 2;
          scaleX = 1.05;
          scaleY = 1.05;
          crownOffY = -22;
          crownRot = Math.sin(u * Math.PI) * 0.35;
        } else {
          // Landing shockwave bounce!
          const u = (cycle - 0.72) / 0.28;
          const damp = Math.exp(-u * 4) * Math.cos(u * Math.PI * 2);
          offY = damp * 14;
          scaleX = 1 + damp * 0.2;
          scaleY = 1 - damp * 0.18;
          // Shockwave ring on podium
          ctx.save();
          ctx.strokeStyle = `rgba(255, 240, 140, ${Math.max(0, 1 - u * 1.4)})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.ellipse(baseCx, podY + 4, 30 + u * 120, 10 + u * 20, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      } else if (dance.id === 'moonwalkSlide') {
        // 3. Smooth Moonwalk Glide: slides smoothly while facing OPPOSITE the travel direction!
        const slideVel = Math.cos(dtPhase * 1.7);
        offX = Math.sin(dtPhase * 1.7) * 135;
        facing = slideVel >= 0 ? -1 : 1; // Classic moonwalk backward facing!
        offY = -Math.abs(Math.sin(dtPhase * 7.5)) * 12;
        rot = facing * -0.14 + Math.sin(dtPhase * 7.5) * 0.08;
        scaleX = 1.06;
        scaleY = 0.96 + Math.abs(Math.sin(dtPhase * 7.5)) * 0.08;
        danceSpeedTime = time * 2.2;
      } else if (dance.id === 'twirlWaltz') {
        // 4. Sky Ribbon Waltz: graceful glowing figure-8 ribbon loop in the air!
        const wT = dtPhase * 1.85;
        offX = Math.sin(wT) * 120;
        offY = -48 + Math.sin(wT * 2) * 48;
        rot = Math.cos(wT) * 0.26;
        facing = Math.cos(wT) >= 0 ? 1 : -1;
        // Draw luminous silk ribbon trail behind the waltzing bug!
        ctx.save();
        ctx.strokeStyle = w.player.palette.soulPrimary + 'aa';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let s = 0; s <= 18; s++) {
          const bt = wT - s * 0.08;
          const rx = baseCx + Math.sin(bt) * 120;
          const ry = baseCy - 48 + Math.sin(bt * 2) * 48;
          if (s === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.stroke();
        ctx.restore();
      } else if (dance.id === 'joyfulHopscotch') {
        // 5. Bouncy Polka & Crown Toss: playful hops left-center-right + joyful crown flip!
        const step = (dtPhase * 1.45) % 4;
        const hopU = step % 1;
        const hopH = Math.sin(hopU * Math.PI);
        const targetX = step < 1 ? -95 : step < 2 ? 0 : step < 3 ? 95 : 0;
        const prevX = step < 1 ? 0 : step < 2 ? -95 : step < 3 ? 0 : 95;
        offX = prevX + (targetX - prevX) * hopU;
        offY = -hopH * 58;
        rot = Math.sin(dtPhase * 11) * 0.16;
        facing = targetX >= prevX ? 1 : -1;
        scaleX = 1 - hopH * 0.1 + (1 - hopH) * 0.14;
        scaleY = 1 + hopH * 0.16 - (1 - hopH) * 0.1;
        // Crown tosses high into the air & spins!
        crownOffY = -hopH * 54;
        crownRot = hopU * Math.PI * 2 * (step >= 3 ? 1 : 0);
      } else {
        // 6. Supersonic Victory Tornado: whirlwind spin + rainbow vortex -> hero pose flash!
        const cyc = (dtPhase * 0.5) % 1;
        if (cyc < 0.62) {
          const u = cyc / 0.62;
          const spin = u * Math.PI * 10;
          offY = -28 - Math.sin(u * Math.PI) * 55;
          scaleX = Math.cos(spin) * 1.05; // 3D turntable twirl!
          scaleY = 1.08;
          // Swirling tornado rings around the champion
          ctx.save();
          for (let r = 0; r < 4; r++) {
            ctx.strokeStyle = r % 2 === 0 ? w.player.palette.soulPrimary : '#ffe066';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(
              baseCx,
              baseCy + offY + 35 - r * 24,
              40 + r * 20 + Math.sin(time * 16 + r) * 10,
              11,
              0,
              0,
              Math.PI * 2
            );
            ctx.stroke();
          }
          ctx.restore();
        } else {
          // Dramatic superhero strike pose!
          const u = (cyc - 0.62) / 0.38;
          const pop = 1 + Math.sin(Math.min(1, u * 3) * Math.PI) * 0.25;
          offY = -36;
          scaleX = pop;
          scaleY = pop;
          rot = -0.14;
        }
      }

      const cx = baseCx + offX;
      const cy = baseCy + offY;

      const mockPlayer = {
        index: w.player.index,
        palette: w.player.palette,
        act: w.bestAct,
        phase: adultPhase,
        phaseIndex: w.bestAct.phases.length - 1,
        phaseProgress: 0,
        cx: 0,
        cy: 0,
        w: adultPhase.w,
        h: adultPhase.h,
        vx: 80,
        vy: 0,
        facing,
        onGround: false,
        isSoul: false,
        invulnTimer: 0,
        cheerBuffTimer: 1,
        wiggleTimer: 0,
        camouflaged: false,
        shellTucked: false,
        rollTimer: 0,
        tongueTimer: 0,
      };

      // Radiant Champion Aura behind the dancing bug
      const aura = ctx.createRadialGradient(cx, cy, 12, cx, cy, 130);
      aura.addColorStop(0, w.player.palette.soulPrimary + '77');
      aura.addColorStop(1, w.player.palette.soulPrimary + '00');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, 130, 0, Math.PI * 2);
      ctx.fill();

      // Render bug scaled 3.4x with victory jig transform!
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.scale(3.4 * (scaleX === 0 ? 0.05 : scaleX), 3.4 * scaleY);
      this._drawPlayer(ctx, mockPlayer, danceSpeedTime);
      ctx.restore();

      // Floating Golden Crown dancing right above the Champion!
      ctx.save();
      ctx.translate(cx, cy - 92 + crownOffY + Math.sin(time * 4.5 + idx) * 4);
      ctx.rotate(crownRot + rot * 0.4);
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = '#7c4a03';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-26, 12);
      ctx.lineTo(-30, -14);
      ctx.lineTo(-10, -2);
      ctx.lineTo(0, -22);
      ctx.lineTo(10, -2);
      ctx.lineTo(30, -14);
      ctx.lineTo(26, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Signature Species Subtitle on Podium
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = '800 18px "Segoe UI", sans-serif';
      ctx.fillStyle = w.player.palette.soulPrimary;
      ctx.fillText(
        `Player ${w.player.index + 1} (${w.player.index === 0 ? 'Aqua' : 'Rose'}) • ${adultPhase.label}`,
        baseCx,
        podY + 34 + (winners.length > 1 ? idx * 24 : 0)
      );
      ctx.restore();
    });

    // 4. Headline, Dance Pill & Fair Weighted Score Breakdown!
    ctx.save();
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(8, 16, 14, 0.85)';

    ctx.font = '900 30px "Segoe UI", sans-serif';
    ctx.strokeText(championInfo.headline, W / 2, 48);
    ctx.fillStyle = '#fff3b0';
    ctx.fillText(championInfo.headline, W / 2, 48);

    ctx.font = '700 15px "Segoe UI", sans-serif';
    ctx.strokeText(championInfo.scoreLine, W / 2, 78);
    ctx.fillStyle = '#e0fbfc';
    ctx.fillText(championInfo.scoreLine, W / 2, 78);

    // Victory Jig Name Badge on Podium!
    ctx.fillStyle = 'rgba(10, 22, 16, 0.72)';
    ctx.beginPath();
    ctx.roundRect(W / 2 - 220, podY + 62, 440, 30, 999);
    ctx.fill();
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = '700 13px "Segoe UI", sans-serif';
    ctx.fillStyle = '#fff3b0';
    ctx.fillText(`🕺 Victory Jig: ${dance.name}  •  Click Stage for Encore!`, W / 2, podY + 82);

    ctx.font = '600 12px "Segoe UI", sans-serif';
    ctx.fillStyle = '#fff6cf';
    ctx.fillText(championInfo.formulaLine, W / 2, H - 14);
    ctx.restore();
  }
}
