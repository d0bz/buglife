// Cinematic Slow-Mo & Action-Zoomed Highlight Replay Recorder
// Captures 60 frames at 20 FPS (~3.0s real-time: ~2.1s lead-in + ~0.9s after the action),
// tracks where each player is on screen so playback zooms smoothly onto the action with ZERO black bars,
// and slows down to 0.35x speed right during the key action moment!

const CLIP_W = 640;
const CLIP_H = 360;
const SAMPLE_INTERVAL = 0.05; // 20 FPS smooth capture
const MAX_FRAMES = 60;        // 3.0 seconds real-time per clip
const POST_FRAMES = 18;       // ~0.9s after the action (so ~2.1s lead-in before it!)

export class ReplayRecorder {
  constructor(sourceCanvas) {
    this.source = sourceCanvas;
    this.ring = []; // { canvas, p0x, p0y, p1x, p1y }
    this.timer = 0;
    this.clips = {};
    this.committedClips = {}; // Only clips from finished acts!
    this.pending = [];
  }

  reset() {
    this.ring = [];
    this.timer = 0;
    this.clips = {};
    this.committedClips = {};
    this.pending = [];
  }

  _snapFrame(players, camera) {
    const c = document.createElement('canvas');
    c.width = CLIP_W;
    c.height = CLIP_H;
    const g = c.getContext('2d');
    g.drawImage(this.source, 0, 0, CLIP_W, CLIP_H);

    // Record normalized [0..1] screen position of both players so playback zooms cleanly onto the action!
    const norm = (p) => {
      if (!p || !p.active) return { x: 0.5, y: 0.55 };
      const sx = (p.cx - camera.x) / Math.max(1, this.source.width);
      const sy = (p.cy - camera.y) / Math.max(1, this.source.height);
      return {
        x: Math.max(0.15, Math.min(0.85, sx)),
        y: Math.max(0.22, Math.min(0.82, sy)),
      };
    };
    const p0 = norm(players?.[0]);
    const p1 = norm(players?.[1]);

    return { canvas: c, p0x: p0.x, p0y: p0.y, p1x: p1.x, p1y: p1.y };
  }

  update(dt, players, camera) {
    this.timer += dt;
    if (this.timer < SAMPLE_INTERVAL) return;
    this.timer = 0;

    const frame = this._snapFrame(players, camera);
    this.ring.push(frame);
    if (this.ring.length > MAX_FRAMES) {
      this.ring.shift();
    }

    for (let i = this.pending.length - 1; i >= 0; i--) {
      const job = this.pending[i];
      job.frames.push(frame);
      job.remaining--;
      if (job.remaining <= 0) {
        this._commitClip(job);
        this.pending.splice(i, 1);
      }
    }
  }

  _commitClip(job) {
    const frames = job.frames.slice(-MAX_FRAMES);
    const actionFrameIdx = Math.max(0, frames.length - POST_FRAMES - 1);
    const clip = {
      frames,
      actionFrameIdx,
      actTitle: job.actTitle,
      playerIndex: job.playerIndex,
      caption: job.caption,
    };
    this.clips[job.key] = clip;
    this.clips[job.category] = clip;
  }

  markHighlight(category, playerIndex, actTitle, caption, forceOverwrite = false, players = null, camera = null) {
    const key = `${category}_${playerIndex}`;
    if (this.clips[key] && !forceOverwrite && Math.random() > 0.4) return;
    if (this.pending.some((j) => j.key === key)) return;

    const preFrames = this.ring.slice(-(MAX_FRAMES - POST_FRAMES));
    if (preFrames.length === 0 && players && camera) {
      preFrames.push(this._snapFrame(players, camera));
    }
    this.pending.push({
      key,
      category,
      playerIndex,
      actTitle,
      caption,
      frames: [...preFrames],
      remaining: POST_FRAMES,
    });
  }

  finalizePending() {
    for (const job of this.pending) {
      if (job.frames.length > 0) this._commitClip(job);
    }
    this.pending = [];

    if (!this.clips.journey && this.ring.length > 0) {
      const frames = [...this.ring];
      this.clips.journey = {
        frames,
        actionFrameIdx: Math.floor(frames.length * 0.65),
        actTitle: 'Final Moments',
        playerIndex: 0,
        caption: 'Soaring together through the garden!',
      };
    }
  }

  // Commit all clips from a finished act so unfinished mid-act clips never leak into awards!
  commitCompletedAct() {
    this.finalizePending();
    Object.assign(this.committedClips, this.clips);
  }

  getClip(category, preferredPlayerIndex = null, completedOnly = true) {
    const store = completedOnly && Object.keys(this.committedClips).length > 0 ? this.committedClips : this.clips;
    if (preferredPlayerIndex !== null && store[`${category}_${preferredPlayerIndex}`]) {
      return store[`${category}_${preferredPlayerIndex}`];
    }
    return store[category] || store.journey || Object.values(store)[0] || null;
  }
}

// Plays back a recorded highlight clip with smooth Action-Zoom + 0.35x Slow-Mo right on the action!
export class ReplayPlayer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.clip = null;
    this.frameFloat = 0;
    this.smoothFx = 0.5;
    this.smoothFy = 0.55;
    this.smoothZoom = 1.2;
  }

  setClip(clip) {
    this.clip = clip;
    this.frameFloat = 0;
    if (clip && clip.frames.length > 0) {
      const f0 = clip.frames[0];
      this.smoothFx = clip.playerIndex === 1 ? f0.p1x : f0.p0x;
      this.smoothFy = clip.playerIndex === 1 ? f0.p1y : f0.p0y;
      this.smoothZoom = 1.25;
    }
    this._drawCurrent(false);
  }

  update(dt) {
    if (!this.clip || !this.clip.frames.length) return;
    const total = this.clip.frames.length;
    const actionIdx = this.clip.actionFrameIdx ?? Math.floor(total * 0.68);
    const curIdx = Math.floor(this.frameFloat);

    // Slow-Mo Window: from 8 frames before the action through 12 frames after it -> 0.32x speed!
    const distFromAction = curIdx - actionIdx;
    const inSlowMo = distFromAction >= -8 && distFromAction <= 12;
    const playbackSpeed = inSlowMo ? 0.32 : 0.92;

    this.frameFloat += (dt / SAMPLE_INTERVAL) * playbackSpeed;
    if (this.frameFloat >= total) {
      this.frameFloat = 0;
    }

    // Smooth camera tracking & dramatic zoom-in on the player during slow-mo!
    const f = this.clip.frames[Math.min(total - 1, Math.floor(this.frameFloat))];
    const targetFx = this.clip.playerIndex === 1 ? f.p1x : f.p0x;
    const targetFy = this.clip.playerIndex === 1 ? f.p1y : f.p0y;
    const targetZoom = inSlowMo ? 1.82 : 1.38;

    this.smoothFx += (targetFx - this.smoothFx) * Math.min(1, dt * 6);
    this.smoothFy += (targetFy - this.smoothFy) * Math.min(1, dt * 6);
    this.smoothZoom += (targetZoom - this.smoothZoom) * Math.min(1, dt * 4.5);

    this._drawCurrent(inSlowMo);
  }

  _drawCurrent(inSlowMo) {
    const { ctx, canvas } = this;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!this.clip || !this.clip.frames.length) {
      ctx.fillStyle = '#0e1d17';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#8fa892';
      ctx.font = '700 18px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('No scene recorded for this moment', canvas.width / 2, canvas.height / 2);
      return;
    }

    const total = this.clip.frames.length;
    const idx = Math.min(total - 1, Math.floor(this.frameFloat));
    const frame = this.clip.frames[idx];
    const src = frame.canvas;

    // Crop source frame around the player's action at exact canvas aspect ratio (ZERO black bars!)
    const dstAspect = canvas.width / canvas.height;
    const zoom = this.smoothZoom;

    let cropH = src.height / zoom;
    let cropW = cropH * dstAspect;
    if (cropW > src.width) {
      cropW = src.width;
      cropH = cropW / dstAspect;
    }

    const centerX = this.smoothFx * src.width;
    const centerY = this.smoothFy * src.height;
    const sx = Math.max(0, Math.min(src.width - cropW, centerX - cropW / 2));
    // Avoid cropping into top HUD area too much by clamping sy gently
    const sy = Math.max(18, Math.min(src.height - cropH, centerY - cropH / 2));

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, sx, sy, cropW, cropH, 0, 0, canvas.width, canvas.height);

    // Subtle dramatic vignette during slow-mo
    if (inSlowMo) {
      const vig = ctx.createRadialGradient(
        canvas.width / 2,
        canvas.height / 2,
        canvas.height * 0.3,
        canvas.width / 2,
        canvas.height / 2,
        canvas.width * 0.65
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(5,14,18,0.42)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Crisp SLOW-MO pill in top-left of replay video
      ctx.save();
      ctx.fillStyle = 'rgba(10, 22, 16, 0.78)';
      ctx.beginPath();
      ctx.roundRect(14, 14, 118, 28, 999);
      ctx.fill();
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.font = '800 12px "Segoe UI", sans-serif';
      ctx.fillStyle = '#fff3b0';
      ctx.textAlign = 'center';
      ctx.fillText('⏱ SLOW-MO', 73, 32);
      ctx.restore();
    }

    // Playback timeline bar along bottom
    const pct = (this.frameFloat + 1) / total;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, canvas.height - 6, canvas.width, 6);
    ctx.fillStyle = inSlowMo ? '#ffe066' : this.clip.playerIndex === 1 ? '#ff77c8' : '#62f5ff';
    ctx.fillRect(0, canvas.height - 6, canvas.width * Math.min(1, pct), 6);
  }
}
