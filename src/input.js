// Handles up to 2 Joysticks (HTML5 Gamepad API) + 2-Player Keyboard simultaneously.

const DEADZONE = 0.22;

export class InputManager {
  constructor() {
    this.keys = new Set();
    this.prevKeys = new Set();

    // Gamepad slot assignment: padIndex[0] for P1, padIndex[1] for P2
    this.padSlots = [null, null];
    this.prevPadButtons = [[], []];
    this.padNames = ['', ''];

    // WiFi Phone Joystick slots (via WebSocket /ws)
    this.roomCode = '';
    this.phoneSlots = [
      { connected: false, name: '', moveX: 0, moveY: 0, jump: false, action: false, special: false, pause: false, prevPause: false },
      { connected: false, name: '', moveX: 0, moveY: 0, jump: false, action: false, special: false, pause: false, prevPause: false },
    ];
    this.ws = null;
    this._connectPhoneHost();

    this.state = [this._emptyState(), this._emptyState()];
    this.anyStartPressed = false;
    this.p2ActivityDetected = false;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
    });

    window.addEventListener('gamepadconnected', (e) => {
      this._assignGamepad(e.gamepad.index, e.gamepad.id);
    });

    window.addEventListener('gamepaddisconnected', (e) => {
      for (let i = 0; i < 2; i++) {
        if (this.padSlots[i] === e.gamepad.index) {
          this.padSlots[i] = null;
          this.padNames[i] = '';
        }
      }
    });
  }

  _connectPhoneHost() {
    if (typeof WebSocket === 'undefined' || !window.location.host) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.addEventListener('open', () => {
        ws.send(JSON.stringify({ type: 'register_host', roomCode: this.roomCode || undefined }));
      });

      ws.addEventListener('message', (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'room_ready' && msg.roomCode) {
            this.roomCode = msg.roomCode;
          } else if (msg.type === 'phone_status' && Array.isArray(msg.slots)) {
            if (msg.roomCode) this.roomCode = msg.roomCode;
            msg.slots.forEach((s, idx) => {
              if (!this.phoneSlots[idx]) return;
              this.phoneSlots[idx].connected = Boolean(s.connected);
              this.phoneSlots[idx].name = s.name || '';
              if (!s.connected) {
                this.phoneSlots[idx].moveX = 0;
                this.phoneSlots[idx].moveY = 0;
                this.phoneSlots[idx].jump = false;
                this.phoneSlots[idx].action = false;
                this.phoneSlots[idx].special = false;
                this.phoneSlots[idx].pause = false;
              }
            });
          } else if (msg.type === 'phone_input') {
            const slot = this.phoneSlots[msg.slot];
            if (!slot) return;
            slot.connected = true;
            slot.moveX = Math.max(-1, Math.min(1, Number(msg.moveX) || 0));
            slot.moveY = Math.max(-1, Math.min(1, Number(msg.moveY) || 0));
            slot.jump = Boolean(msg.jump);
            slot.action = Boolean(msg.action);
            slot.special = Boolean(msg.special);
            slot.pause = Boolean(msg.pause);
          }
        } catch {
          // ignore malformed ws message
        }
      });

      ws.addEventListener('close', () => {
        this.ws = null;
        setTimeout(() => this._connectPhoneHost(), 2000);
      });

      ws.addEventListener('error', () => {
        try {
          ws.close();
        } catch {}
      });
    } catch {
      // ignore if offline/file://
    }
  }

  rumble(slot, pattern = 25) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    if (!this.phoneSlots[slot]?.connected) return;
    try {
      this.ws.send(JSON.stringify({ type: 'rumble', slot, pattern }));
    } catch {}
  }

  _emptyState() {
    return {
      moveX: 0,
      moveY: 0,
      jump: false,
      jumpPressed: false,
      action: false,
      actionPressed: false,
      special: false,
      specialPressed: false,
      pausePressed: false,
      anyPressed: false,
    };
  }

  _assignGamepad(index, id) {
    if (this.padSlots[0] === index || this.padSlots[1] === index) return;
    if (this.padSlots[0] === null) {
      this.padSlots[0] = index;
      this.padNames[0] = this._shortName(id);
    } else if (this.padSlots[1] === null) {
      this.padSlots[1] = index;
      this.padNames[1] = this._shortName(id);
    }
  }

  _shortName(id) {
    if (!id) return 'Joystick';
    return id.replace(/\(.*?\)/g, '').trim().slice(0, 28) || 'Joystick';
  }

  update() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];

    // Auto-discover any connected pads that didn't fire event yet
    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (gp && gp.connected) {
        this._assignGamepad(gp.index, gp.id);
      }
    }

    this.anyStartPressed = false;
    this.p2ActivityDetected = false;

    for (let p = 0; p < 2; p++) {
      const prev = this.state[p];
      const next = this._emptyState();

      // 1. Keyboard input
      if (p === 0) {
        if (this.keys.has('KeyA')) next.moveX -= 1;
        if (this.keys.has('KeyD')) next.moveX += 1;
        if (this.keys.has('KeyW')) next.moveY -= 1;
        if (this.keys.has('KeyS')) next.moveY += 1;
        next.jump = this.keys.has('Space') || this.keys.has('KeyW');
        next.action = this.keys.has('KeyF') || this.keys.has('KeyJ') || this.keys.has('KeyE');
        next.special = this.keys.has('KeyG') || this.keys.has('KeyK') || this.keys.has('KeyQ');
        if (this._keyJustPressed('Escape') || this._keyJustPressed('KeyP')) {
          next.pausePressed = true;
        }
      } else {
        if (this.keys.has('ArrowLeft')) next.moveX -= 1;
        if (this.keys.has('ArrowRight')) next.moveX += 1;
        if (this.keys.has('ArrowUp')) next.moveY -= 1;
        if (this.keys.has('ArrowDown')) next.moveY += 1;
        next.jump = this.keys.has('ArrowUp') || this.keys.has('Numpad0');
        next.action =
          this.keys.has('ShiftRight') ||
          this.keys.has('Slash') ||
          this.keys.has('Enter') ||
          this.keys.has('KeyL');
        next.special =
          this.keys.has('Period') ||
          this.keys.has('ControlRight') ||
          this.keys.has('Semicolon');
      }

      // 2. Gamepad input (merges seamlessly with keyboard)
      const slot = this.padSlots[p];
      const gp = slot !== null ? pads[slot] : null;
      const prevBtns = this.prevPadButtons[p];
      const curBtns = [];

      if (gp && gp.connected) {
        this.padNames[p] = this._shortName(gp.id);
        for (let b = 0; b < gp.buttons.length; b++) {
          curBtns[b] = Boolean(gp.buttons[b]?.pressed || gp.buttons[b]?.value > 0.5);
        }

        // Left stick
        let ax = gp.axes[0] || 0;
        let ay = gp.axes[1] || 0;
        if (Math.abs(ax) < DEADZONE) ax = 0;
        if (Math.abs(ay) < DEADZONE) ay = 0;

        // D-pad buttons (standard mapping 12..15)
        if (curBtns[14]) ax = -1;
        if (curBtns[15]) ax = 1;
        if (curBtns[12]) ay = -1;
        if (curBtns[13]) ay = 1;

        // Linux evdev hat-switch fallback (axes 6/7)
        if (gp.axes.length >= 8) {
          if (Math.abs(gp.axes[6]) > 0.5) ax = Math.sign(gp.axes[6]);
          if (Math.abs(gp.axes[7]) > 0.5) ay = Math.sign(gp.axes[7]);
        }

        if (Math.abs(ax) > Math.abs(next.moveX)) next.moveX = Math.max(-1, Math.min(1, ax));
        if (Math.abs(ay) > Math.abs(next.moveY)) next.moveY = Math.max(-1, Math.min(1, ay));

        // Button 0 (A / Cross) = Jump / Flap
        if (curBtns[0]) next.jump = true;
        // Button 1 (B / Circle) or 2 (X / Square) or 7 (RT) = Primary Action
        if (curBtns[1] || curBtns[2] || curBtns[7]) next.action = true;
        // Button 3 (Y / Triangle) or 4 (LB) or 5 (RB) or 6 (LT) = Special / Co-op
        if (curBtns[3] || curBtns[4] || curBtns[5] || curBtns[6]) next.special = true;

        // Start (9) or Select (8)
        if ((curBtns[9] && !prevBtns[9]) || (curBtns[8] && !prevBtns[8])) {
          next.pausePressed = true;
          this.anyStartPressed = true;
        }
      }

      this.prevPadButtons[p] = curBtns;

      // 3. WiFi Phone Joystick input (merges seamlessly alongside USB Gamepad & Keyboard)
      const phone = this.phoneSlots[p];
      if (phone && phone.connected) {
        if (Math.abs(phone.moveX) > Math.abs(next.moveX)) next.moveX = phone.moveX;
        if (Math.abs(phone.moveY) > Math.abs(next.moveY)) next.moveY = phone.moveY;
        if (phone.jump) next.jump = true;
        if (phone.action) next.action = true;
        if (phone.special) next.special = true;
        if (phone.pause && !phone.prevPause) {
          next.pausePressed = true;
          this.anyStartPressed = true;
        }
        phone.prevPause = phone.pause;
      }

      // Edge triggers
      next.jumpPressed = next.jump && !prev.jump;
      next.actionPressed = next.action && !prev.action;
      next.specialPressed = next.special && !prev.special;
      next.anyPressed =
        next.jumpPressed ||
        next.actionPressed ||
        next.specialPressed ||
        Math.abs(next.moveX) > 0.5;

      if (p === 1 && (next.jumpPressed || next.actionPressed || next.specialPressed || Math.abs(next.moveX) > 0.5)) {
        this.p2ActivityDetected = true;
      }

      this.state[p] = next;
    }

    this.prevKeys = new Set(this.keys);
  }

  _keyJustPressed(code) {
    return this.keys.has(code) && !this.prevKeys.has(code);
  }

  getPlayer(index) {
    return this.state[index];
  }

  isPadConnected(index) {
    const slot = this.padSlots[index];
    if (slot === null) return false;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    return Boolean(pads[slot] && pads[slot].connected);
  }

  getPadLabel(index) {
    return this.isPadConnected(index) ? this.padNames[index] || `Joystick ${index + 1}` : null;
  }

  isPhoneConnected(index) {
    return Boolean(this.phoneSlots[index]?.connected);
  }

  getPhoneLabel(index) {
    return this.isPhoneConnected(index) ? this.phoneSlots[index].name || `Phone ${index + 1}` : null;
  }

  getRoomCode() {
    return this.roomCode || '';
  }
}
