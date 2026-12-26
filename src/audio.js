// Zero-dependency procedural Web Audio SFX & gentle atmospheric synth

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.musicTimer = 0;
    this.noteIdx = 0;
    this.onRumble = null;
    this.onHighlight = null;
  }

  rumble(slot, pattern = 25) {
    if (typeof this.onRumble === 'function') {
      this.onRumble(slot, pattern);
    }
  }

  highlight(category, playerIndex, actTitle, caption, forceOverwrite = false) {
    if (typeof this.onHighlight === 'function') {
      this.onHighlight(category, playerIndex, actTitle, caption, forceOverwrite);
    }
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  _tone(freq, endFreq, duration, type = 'sine', vol = 0.12, delay = 0) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playJump(isWing = false) {
    if (isWing) {
      this._tone(320, 490, 0.09, 'triangle', 0.08);
    } else {
      this._tone(240, 520, 0.13, 'sine', 0.11);
    }
  }

  playChomp() {
    this._tone(190, 110, 0.07, 'square', 0.07);
    this._tone(280, 160, 0.07, 'triangle', 0.08, 0.05);
  }

  playCollect(combo = 0) {
    const base = 520 + Math.min(combo, 8) * 45;
    this._tone(base, base * 1.25, 0.11, 'sine', 0.1);
    this._tone(base * 1.5, base * 1.5, 0.14, 'triangle', 0.07, 0.05);
  }

  playHatch() {
    this._tone(300, 420, 0.08, 'triangle', 0.1);
    this._tone(450, 680, 0.14, 'sine', 0.11, 0.07);
    this._tone(780, 980, 0.22, 'sine', 0.1, 0.15);
  }

  playEvolve() {
    const notes = [392, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((n, i) => {
      this._tone(n, n * 1.02, 0.28, 'triangle', 0.1, i * 0.075);
    });
  }

  playGust() {
    this._tone(220, 620, 0.18, 'sine', 0.09);
    this._tone(340, 180, 0.2, 'triangle', 0.07, 0.04);
  }

  playBuzzDash() {
    this._tone(145, 220, 0.18, 'sawtooth', 0.07);
    this._tone(290, 420, 0.14, 'triangle', 0.06, 0.03);
  }

  playCamo() {
    this._tone(380, 260, 0.09, 'sine', 0.06);
  }

  playCheer() {
    this._tone(523, 659, 0.12, 'triangle', 0.1);
    this._tone(659, 784, 0.15, 'triangle', 0.1, 0.09);
  }

  playHurt() {
    this._tone(260, 95, 0.22, 'sawtooth', 0.11);
    this._tone(180, 75, 0.24, 'square', 0.06, 0.05);
  }

  playGameOver() {
    const notes = [392, 329.63, 261.63, 196];
    notes.forEach((n, i) => {
      this._tone(n, n * 0.94, 0.34, 'triangle', 0.13, i * 0.16);
      this._tone(n * 0.5, n * 0.48, 0.36, 'sine', 0.08, i * 0.16);
    });
  }

  playRevive() {
    this._tone(440, 660, 0.16, 'sine', 0.1);
    this._tone(660, 880, 0.22, 'sine', 0.1, 0.1);
  }

  playSoulAscend() {
    const chord = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
    chord.forEach((n, i) => {
      this._tone(n, n * 1.01, 0.9, 'sine', 0.08, i * 0.11);
    });
  }

  playOwlWarning() {
    this._tone(420, 310, 0.25, 'sine', 0.09);
    this._tone(310, 270, 0.32, 'sine', 0.08, 0.22);
  }

  playTongue() {
    this._tone(260, 680, 0.09, 'triangle', 0.1);
    this._tone(680, 340, 0.08, 'sine', 0.08, 0.06);
  }

  playCroak() {
    this._tone(130, 195, 0.16, 'sawtooth', 0.09);
    this._tone(195, 110, 0.18, 'triangle', 0.1, 0.1);
  }

  playShellRoll() {
    this._tone(220, 480, 0.18, 'triangle', 0.1);
    this._tone(340, 560, 0.14, 'sine', 0.08, 0.05);
  }

  playWebShot() {
    this._tone(580, 920, 0.1, 'sine', 0.09);
    this._tone(740, 480, 0.11, 'triangle', 0.06, 0.05);
  }

  playBirdSong() {
    this._tone(660, 880, 0.11, 'sine', 0.1);
    this._tone(880, 1046, 0.14, 'triangle', 0.09, 0.09);
    this._tone(987, 1318, 0.18, 'sine', 0.08, 0.19);
  }

  playVenomBolt() {
    this._tone(360, 170, 0.14, 'sawtooth', 0.08);
    this._tone(520, 280, 0.11, 'triangle', 0.07, 0.04);
  }

  playChirpWave() {
    this._tone(780, 1180, 0.08, 'triangle', 0.09);
    this._tone(980, 1380, 0.1, 'sine', 0.09, 0.07);
    this._tone(880, 1280, 0.12, 'triangle', 0.08, 0.14);
  }

  // Gentle procedural pentatonic arpeggio during gameplay
  updateMusic(dt, actIndex, active) {
    if (!this.enabled || !this.ctx || !active) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;

    const scales = [
      [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 392.0, 329.63], // Butterfly: bright C major
      [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 440.0, 369.99], // Bee: warm D major
      [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 329.63, 261.63], // Branch: mystical A minor
      [196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 293.66, 246.94], // Frog: bouncy G major pond
      [329.63, 369.99, 415.30, 493.88, 554.37, 659.25, 493.88, 415.30], // Ladybug: sunny E major
      [246.94, 293.66, 329.63, 369.99, 440.0, 493.88, 369.99, 293.66], // Spider: starlit B minor
      [233.08, 261.63, 311.13, 349.23, 392.0, 466.16, 349.23, 311.13], // Mosquito: misty swamp
      [349.23, 392.0, 440.0, 523.25, 587.33, 698.46, 523.25, 440.0],   // Bird: soaring F major
      [220.0, 246.94, 293.66, 329.63, 369.99, 440.0, 329.63, 293.66],  // Scorpion: desert canyon
      [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66],   // Snail: gentle rainy garden
      [293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 493.88, 440.0],   // Grasshopper: bright harvest
      [329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 587.33, 493.88],  // Dragonfly: crystal waterfall
    ];
    const scale = scales[actIndex % scales.length];
    const freq = scale[this.noteIdx % scale.length];
    this.noteIdx++;
    this._tone(freq, freq, 0.45, 'sine', 0.024);
    this.musicTimer = actIndex === 1 || actIndex === 4 ? 0.42 : actIndex === 2 || actIndex === 5 ? 0.6 : 0.5;
  }
}
