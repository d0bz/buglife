// Touch-optimized Phone Joystick Controller with WebSocket relay & hardware vibrations!

const connDot = document.getElementById('conn-dot');
const connLabel = document.getElementById('conn-label');
const btnSlot = document.getElementById('btn-slot');
const btnPause = document.getElementById('btn-pause');
const btnMode = document.getElementById('btn-mode');
const btnVibe = document.getElementById('btn-vibe');
const btnFs = document.getElementById('btn-fs');
const stickArea = document.getElementById('stick-area');
const stickNub = document.getElementById('stick-nub');
const dpadArea = document.getElementById('dpad-area');
const feedbackBadge = document.getElementById('feedback-badge');
const roomJoinBox = document.getElementById('room-join-box');
const roomCodeInput = document.getElementById('room-code-input');
const btnRoomJoin = document.getElementById('btn-room-join');
const btnWifiRetry = document.getElementById('btn-wifi-retry');

const urlParams = new URLSearchParams(window.location.search);
const requestedSlot = urlParams.has('slot') ? Number(urlParams.get('slot')) : null;
let targetRoomCode = (urlParams.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

let ws = null;
let currentSlot = requestedSlot === 1 ? 1 : 0;
let vibeEnabled = true;
let dpadMode = false;
let audioCtx = null;

// Live gamepad state sent to game host
const padState = {
  moveX: 0,
  moveY: 0,
  jump: false,
  action: false,
  special: false,
  pause: false,
};

// Track active pointers per button so multi-touch (e.g. X + A + Stick) never interferes!
const btnPointerCounts = { jump: 0, action: 0, special: 0, pause: 0 };
const dpadActive = { up: false, down: false, left: false, right: false };

// --- Tactile Vibration + Subtle Audio-Haptic Fallback for iOS ---
function haptic(pattern = 18, toneFreq = 180) {
  if (!vibeEnabled) return;
  let vibrated = false;
  if (typeof navigator.vibrate === 'function') {
    try {
      vibrated = navigator.vibrate(pattern);
    } catch {
      vibrated = false;
    }
  }
  // Soft tactile click fallback for devices without navigator.vibrate (e.g., iOS Safari)
  if (!vibrated && audioCtx && audioCtx.state === 'running') {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(toneFreq, now);
    g.gain.setValueAtTime(0.05, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
    osc.connect(g);
    g.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.03);
  }
}

function unlockAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
}

function flashFeedback(text) {
  feedbackBadge.textContent = text;
  feedbackBadge.classList.add('rumble');
  clearTimeout(flashFeedback._t);
  flashFeedback._t = setTimeout(() => feedbackBadge.classList.remove('rumble'), 190);
}

function applySlotUI(slot) {
  currentSlot = slot;
  document.body.classList.toggle('slot-0', slot === 0);
  document.body.classList.toggle('slot-1', slot === 1);
  btnSlot.textContent = slot === 0 ? 'P1 • Aqua Soul' : 'P2 • Rose Soul';
}

// --- WebSocket Connection (Auto-Reconnects on WiFi hiccups) ---
function connect() {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${proto}//${window.location.host}/ws`;
  connDot.className = 'status-dot';
  connLabel.textContent = 'Connecting...';

  ws = new WebSocket(wsUrl);

  function registerPhone(roomCodeOverride = targetRoomCode) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(
      JSON.stringify({
        type: 'register_phone',
        roomCode: roomCodeOverride || undefined,
        slot: requestedSlot,
        name: /iPhone|iPad/i.test(navigator.userAgent)
          ? 'iPhone Pad'
          : /Android/i.test(navigator.userAgent)
          ? 'Android Pad'
          : 'Phone Pad',
      })
    );
  }

  ws.addEventListener('open', () => {
    connDot.className = 'status-dot connected';
    connLabel.textContent = targetRoomCode ? `Joining ${targetRoomCode}...` : 'Finding WiFi Game...';
    registerPhone(targetRoomCode);
    sendState();
  });

  ws.addEventListener('message', (ev) => {
    try {
      const msg = JSON.parse(ev.data);
      if (msg.type === 'assigned') {
        targetRoomCode = msg.roomCode || targetRoomCode;
        roomJoinBox.classList.add('hidden');
        connDot.className = 'status-dot connected';
        connLabel.textContent = msg.viaWifi ? `Same WiFi • ${msg.roomCode}` : `Room ${msg.roomCode}`;
        applySlotUI(msg.slot);
        flashFeedback(msg.viaWifi ? `Auto-Paired P${msg.slot + 1} on WiFi!` : `Connected as Player ${msg.slot + 1}!`);
        haptic([20, 30, 25], 320);
      } else if (msg.type === 'need_room') {
        connDot.className = 'status-dot';
        connLabel.textContent = 'Enter Code / WiFi';
        roomJoinBox.classList.remove('hidden');
        flashFeedback('Open game on PC or enter code');
      } else if (msg.type === 'full') {
        connDot.className = 'status-dot error';
        connLabel.textContent = '2 Players Full';
        flashFeedback('Slots full (Max 2)');
      } else if (msg.type === 'rumble') {
        haptic(msg.pattern || [30, 25, 45], 120);
        flashFeedback('Rumble!');
      }
    } catch {
      // ignore
    }
  });

  btnRoomJoin.onclick = () => {
    unlockAudio();
    const code = roomCodeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (!code) return;
    targetRoomCode = code;
    haptic(18, 280);
    registerPhone(code);
  };

  btnWifiRetry.onclick = () => {
    unlockAudio();
    targetRoomCode = '';
    haptic(14, 240);
    flashFeedback('Scanning Same WiFi...');
    registerPhone('');
  };

  ws.addEventListener('close', () => {
    connDot.className = 'status-dot error';
    connLabel.textContent = 'Reconnecting...';
    setTimeout(connect, 1200);
  });

  ws.addEventListener('error', () => {
    try {
      ws.close();
    } catch {}
  });
}

function sendState() {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify({ type: 'input', ...padState }));
}

// --- Analog Thumbstick (Multi-touch Pointer Capture) ---
let stickPointerId = null;
let lastStickDir = '';

function updateStickFromEvent(e) {
  const rect = stickArea.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.36;

  let dx = e.clientX - cx;
  let dy = e.clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }

  stickNub.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;

  const nx = Math.abs(dx / maxR) < 0.16 ? 0 : Math.max(-1, Math.min(1, dx / maxR));
  const ny = Math.abs(dy / maxR) < 0.16 ? 0 : Math.max(-1, Math.min(1, dy / maxR));

  // Subtle tactile micro-tick when engaging left/right/up/down!
  const dirKey = `${Math.sign(nx)},${Math.sign(ny)}`;
  if (dirKey !== lastStickDir && dirKey !== '0,0') {
    haptic(8, 220);
  }
  lastStickDir = dirKey;

  padState.moveX = Number(nx.toFixed(2));
  padState.moveY = Number(ny.toFixed(2));
  sendState();
}

function releaseStick() {
  stickPointerId = null;
  lastStickDir = '';
  stickNub.style.transform = 'translate(0px, 0px)';
  padState.moveX = 0;
  padState.moveY = 0;
  sendState();
}

stickArea.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  unlockAudio();
  if (stickPointerId !== null) return;
  stickPointerId = e.pointerId;
  stickArea.setPointerCapture(e.pointerId);
  haptic(10, 210);
  updateStickFromEvent(e);
});

stickArea.addEventListener('pointermove', (e) => {
  if (e.pointerId !== stickPointerId) return;
  e.preventDefault();
  updateStickFromEvent(e);
});

stickArea.addEventListener('pointerup', (e) => {
  if (e.pointerId !== stickPointerId) return;
  releaseStick();
});

stickArea.addEventListener('pointercancel', (e) => {
  if (e.pointerId !== stickPointerId) return;
  releaseStick();
});

// --- Optional D-Pad Buttons ---
function syncDpad() {
  padState.moveX = (dpadActive.right ? 1 : 0) - (dpadActive.left ? 1 : 0);
  padState.moveY = (dpadActive.down ? 1 : 0) - (dpadActive.up ? 1 : 0);
  sendState();
}

document.querySelectorAll('.dpad-btn').forEach((btn) => {
  const dir = btn.dataset.dir;
  const down = (e) => {
    e.preventDefault();
    unlockAudio();
    btn.setPointerCapture(e.pointerId);
    btn.classList.add('pressed');
    dpadActive[dir] = true;
    haptic(12, 220);
    syncDpad();
  };
  const up = () => {
    btn.classList.remove('pressed');
    dpadActive[dir] = false;
    syncDpad();
  };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
});

// --- Classic ABXY Buttons (Multi-touch + Distinct Tactile Vibrations!) ---
const buttonVibes = {
  jump: { pattern: 18, freq: 300, label: 'JUMP / FLAP' },
  action: { pattern: 24, freq: 210, label: 'BUG ACTION' },
  special: { pattern: [16, 20, 26], freq: 380, label: 'SPECIAL / CO-OP' },
};

document.querySelectorAll('.pad-btn').forEach((btn) => {
  const key = btn.dataset.btn;
  const activePointers = new Set();

  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    unlockAudio();
    btn.setPointerCapture(e.pointerId);
    if (!activePointers.has(e.pointerId)) {
      activePointers.add(e.pointerId);
      btnPointerCounts[key]++;
      btn.classList.add('pressed');
      padState[key] = btnPointerCounts[key] > 0;
      const v = buttonVibes[key];
      haptic(v.pattern, v.freq);
      flashFeedback(v.label);
      sendState();
    }
  });

  const release = (e) => {
    if (activePointers.delete(e.pointerId)) {
      btnPointerCounts[key] = Math.max(0, btnPointerCounts[key] - 1);
      if (activePointers.size === 0) btn.classList.remove('pressed');
      padState[key] = btnPointerCounts[key] > 0;
      sendState();
    }
  };

  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
});

// --- START / PAUSE Button ---
btnPause.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  unlockAudio();
  btnPause.classList.add('pressed');
  padState.pause = true;
  haptic(30, 260);
  flashFeedback('START / PAUSE');
  sendState();
});

const releasePause = () => {
  btnPause.classList.remove('pressed');
  padState.pause = false;
  sendState();
};
btnPause.addEventListener('pointerup', releasePause);
btnPause.addEventListener('pointercancel', releasePause);

// --- Utility Controls ---
btnSlot.addEventListener('click', () => {
  unlockAudio();
  const next = currentSlot === 0 ? 1 : 0;
  haptic(18, 280);
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'switch_slot', slot: next }));
  } else {
    applySlotUI(next);
  }
});

btnMode.addEventListener('click', () => {
  unlockAudio();
  dpadMode = !dpadMode;
  btnMode.textContent = dpadMode ? 'D-Pad' : 'Stick';
  stickArea.classList.toggle('hidden', dpadMode);
  dpadArea.classList.toggle('hidden', !dpadMode);
  padState.moveX = 0;
  padState.moveY = 0;
  haptic(14, 240);
  sendState();
});

btnVibe.addEventListener('click', () => {
  unlockAudio();
  vibeEnabled = !vibeEnabled;
  btnVibe.textContent = vibeEnabled ? 'Vibe ON' : 'Vibe OFF';
  btnVibe.classList.toggle('active', vibeEnabled);
  if (vibeEnabled) haptic([15, 25, 20], 300);
});

btnFs.addEventListener('click', async () => {
  unlockAudio();
  haptic(14, 250);
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      if (screen.orientation && screen.orientation.lock) {
        screen.orientation.lock('landscape').catch(() => {});
      }
    } else {
      await document.exitFullscreen();
    }
  } catch {
    // Fullscreen not supported on this browser
  }
});

// Clear inputs safely if user switches apps
window.addEventListener('blur', () => {
  padState.moveX = 0;
  padState.moveY = 0;
  padState.jump = false;
  padState.action = false;
  padState.special = false;
  padState.pause = false;
  sendState();
});

connect();
