export class ParticleSystem {
  constructor() {
    this.items = [];
    this.floatingTexts = [];
  }

  clear() {
    this.items = [];
    this.floatingTexts = [];
  }

  emit(x, y, count, opts = {}) {
    const {
      color = '#fff4a3',
      colors = null,
      speedMin = 40,
      speedMax = 180,
      angleMin = 0,
      angleMax = Math.PI * 2,
      sizeMin = 3,
      sizeMax = 7,
      lifeMin = 0.35,
      lifeMax = 0.8,
      gravity = 180,
      shape = 'circle',
      glow = false,
    } = opts;

    for (let i = 0; i < count; i++) {
      const ang = angleMin + Math.random() * (angleMax - angleMin);
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const life = lifeMin + Math.random() * (lifeMax - lifeMin);
      this.items.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        life,
        maxLife: life,
        gravity,
        color: colors ? colors[Math.floor(Math.random() * colors.length)] : color,
        shape,
        glow,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 8,
      });
    }
  }

  addText(x, y, text, color = '#fff7c2', scale = 1) {
    this.floatingTexts.push({
      x,
      y,
      vy: -55,
      text,
      color,
      scale,
      life: 1.25,
      maxLife: 1.25,
    });
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.items.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= 0.96;
    }
  }

  draw(ctx, camX, camY) {
    for (const p of this.items) {
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      const sx = p.x - camX;
      const sy = p.y - camY;
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.glow) {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 12;
      }
      ctx.fillStyle = p.color;
      ctx.translate(sx, sy);
      ctx.rotate(p.rot);

      if (p.shape === 'leaf') {
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.3, p.size * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (1.8 - alpha), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'spark') {
        ctx.beginPath();
        ctx.moveTo(0, -p.size * 1.4);
        ctx.lineTo(p.size * 0.45, -p.size * 0.45);
        ctx.lineTo(p.size * 1.4, 0);
        ctx.lineTo(p.size * 0.45, p.size * 0.45);
        ctx.lineTo(0, p.size * 1.4);
        ctx.lineTo(-p.size * 0.45, p.size * 0.45);
        ctx.lineTo(-p.size * 1.4, 0);
        ctx.lineTo(-p.size * 0.45, -p.size * 0.45);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const t of this.floatingTexts) {
      const alpha = Math.max(0, Math.min(1, t.life / t.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${Math.round(18 * t.scale)}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(10, 20, 14, 0.85)';
      ctx.strokeText(t.text, t.x - camX, t.y - camY);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x - camX, t.y - camY);
      ctx.restore();
    }
  }
}
