import { ACTS, CANVAS_W, CANVAS_H } from './config.js';
import { InputManager } from './input.js';
import { SoundEngine } from './audio.js';
import { ParticleSystem } from './particles.js';
import { buildLevel } from './levels.js';
import { updateEnemies } from './enemies.js';
import { Player } from './player.js';
import { Renderer } from './renderer.js';
import { DifficultyManager } from './difficulty.js';
import { ReplayRecorder, ReplayPlayer } from './replay.js';

const canvas = document.getElementById('game-canvas');
const renderer = new Renderer(canvas);
const input = new InputManager();
const sound = new SoundEngine();
const particles = new ParticleSystem();
const difficulty = new DifficultyManager();
const replayRecorder = new ReplayRecorder(canvas);
const replayCanvas = document.getElementById('replay-canvas');
const replayPlayer = new ReplayPlayer(replayCanvas);
sound.onRumble = (slot, pattern) => input.rumble(slot, pattern);
sound.onHighlight = (cat, pIdx, actTitle, caption, force) =>
  replayRecorder.markHighlight(cat, pIdx, actTitle, caption, force, state.players, state.camera);

// UI Elements
const titleOverlay = document.getElementById('title-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const gameoverOverlay = document.getElementById('gameover-overlay');
const gameoverSubtitle = document.getElementById('gameover-subtitle');
const btnGameoverRetry = document.getElementById('btn-gameover-retry');
const btnGameoverAwards = document.getElementById('btn-gameover-awards');
const btnGameoverTitle = document.getElementById('btn-gameover-title');
const victoryOverlay = document.getElementById('victory-overlay');
const replayActTag = document.getElementById('replay-act-tag');
const replayCaption = document.getElementById('replay-caption');
const victoryMvp = document.getElementById('victory-mvp');
const btnCeremonyNext = document.getElementById('btn-ceremony-next');
const btnNewCycle = document.getElementById('btn-new-cycle');
const btnVictoryTitle = document.getElementById('btn-victory-title');
const qrOverlay = document.getElementById('qr-overlay');
const qrImage = document.getElementById('qr-image');
const qrUrlText = document.getElementById('qr-url-text');
const qrRoomCodeEl = document.getElementById('qr-room-code');
const qrSlot0 = document.getElementById('qr-slot-0');
const qrSlot1 = document.getElementById('qr-slot-1');
const qrSlot0Text = document.getElementById('qr-slot-0-text');
const qrSlot1Text = document.getElementById('qr-slot-1-text');
const p1PadBox = document.getElementById('p1-pad-status');
const p2PadBox = document.getElementById('p2-pad-status');
const p1PadText = document.getElementById('p1-pad-text');
const p2PadText = document.getElementById('p2-pad-text');
const victoryStats = document.getElementById('victory-stats');
const victorySubtitle = document.getElementById('victory-subtitle');
const btnToggleSound = document.getElementById('btn-toggle-sound');
const btnFinishCeremony = document.getElementById('btn-finish-ceremony');

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

function computeLevelPossiblePoints(level, activePlayerCount) {
  const flowerPts = (level.flowers?.length || 0) * 3;
  // Exclude hearts & hidden goldenDrops from denominator so discovering hidden stashes genuinely rewards >90% mastery!
  const foodPts = (level.foods || []).filter((f) => f.kind !== 'heart' && f.kind !== 'goldenDrop').length * 1;
  const enemyPts = (level.enemies || []).reduce((sum, e) => sum + (e.isBoss ? 8 : 4), 0);
  const evoPts = Math.max(1, (level.act.phases.length - 1)) * 3 * Math.max(1, activePlayerCount);
  return Math.max(1, flowerPts + foodPts + enemyPts + evoPts);
}

const state = {
  mode: 'TITLE', // 'TITLE' | 'PLAYING' | 'SOUL_TRANSFER' | 'PAUSED' | 'VICTORY'
  actIndex: 0,
  startActChoice: 0,
  actsCompleted: 0,
  completedSnapshots: [null, null],
  levelHistory: [],
  actStartScores: [0, 0],
  levelMaxPoints: 50,
  inSecretRoom: false,
  burrowCooldown: 0,
  playerHadInputInAct: [false, false],
  eggIdleTime: [0, 0],
  level: buildLevel(0),
  players: [new Player(0), new Player(1)],
  particles,
  difficulty,
  camera: { x: 0, y: 0 },
  screenBlocked: false,
  time: 0,
  runElapsed: 0,
  gameOverElapsed: 0,
  cycleCount: 1,
  soulTransfer: null,
};

function startJourney(twoPlayers, startAct = state.startActChoice) {
  sound.unlock();
  state.actIndex = startAct;
  state.actsCompleted = 0;
  state.completedSnapshots = [null, null];
  state.levelHistory = [];
  state.actStartScores = [0, 0];
  state.runElapsed = 0;
  difficulty.reset(startAct);
  replayRecorder.reset();
  state.players = [new Player(0), new Player(1)];
  state.players[0].active = true;
  state.players[1].active = twoPlayers;
  loadAct(state.actIndex);
  setMode('PLAYING');
}

function loadAct(actIndex, prebuiltLevel = null) {
  state.actIndex = actIndex;
  state.level = prebuiltLevel || buildLevel(actIndex, difficulty);
  state.screenBlocked = false;
  state.inSecretRoom = false;
  state.burrowCooldown = 0;
  state.playerHadInputInAct = [false, false];
  state.eggIdleTime = [0, 0];
  input.p2ActivityDetected = false;
  particles.clear();
  const spawn = state.level.spawn;
  const activeCount = state.players.filter((p) => p.active && !p.isGameOver).length || 1;
  state.actStartScores = [state.players[0].totalScore, state.players[1].totalScore];
  state.levelMaxPoints = computeLevelPossiblePoints(state.level, activeCount);
  const diffNote = difficulty.level >= 1.12 ? ` • ${difficulty.label}: ${difficulty.flavorHint}` : '';
  for (const p of state.players) {
    p.resetForAct(state.level.act, spawn.x, spawn.y);
    if (p.active && !p.isGameOver) {
      p.setBanner(`${state.level.act.title}${diffNote}`, 5.0);
    }
  }
  state.camera.x = 0;
  state.camera.y = 0;
}

function setMode(newMode) {
  state.mode = newMode;
  titleOverlay.classList.toggle('active', newMode === 'TITLE');
  pauseOverlay.classList.toggle('active', newMode === 'PAUSED');
  if (gameoverOverlay) gameoverOverlay.classList.toggle('active', newMode === 'GAME_OVER');
  victoryOverlay.classList.toggle('active', newMode === 'VICTORY');
  // Only show "Finish & View Awards" once at least 1 bug life has actually been finished!
  if (btnFinishCeremony) {
    const canFinish = state.actsCompleted >= 1;
    btnFinishCeremony.classList.toggle('hidden', !canFinish);
    if (canFinish) {
      btnFinishCeremony.textContent = `Finish & View Awards (${state.actsCompleted} ${state.actsCompleted === 1 ? 'Life' : 'Lives'})`;
    }
  }
  if (newMode === 'PLAYING' && document.activeElement && typeof document.activeElement.blur === 'function') {
    document.activeElement.blur();
  }
}

function triggerGameOver() {
  state.gameOverElapsed = 0;
  state.inSecretRoom = false;
  const active = state.players.filter((p) => p.active);
  const mins = Math.floor(state.runElapsed / 60);
  const secs = Math.floor(state.runElapsed % 60).toString().padStart(2, '0');
  const scoreSummary = active
    .map((p) => `${p.index === 0 ? 'Aqua' : 'Rose'}: ${p.totalScore} pts`)
    .join(' • ');
  if (gameoverSubtitle) {
    gameoverSubtitle.textContent = `Fell in ${state.level.act.title} (${mins}m ${secs}s) — ${scoreSummary}`;
  }
  if (btnGameoverAwards) {
    btnGameoverAwards.classList.toggle('hidden', state.actsCompleted < 1);
  }
  setMode('GAME_OVER');
}

function triggerSoulTransfer() {
  sound.playSoulAscend();
  difficulty.onActComplete();
  state.actsCompleted++;
  replayRecorder.commitCompletedAct();
  for (const p of state.players) {
    if (p.active && !p.isGameOver) p.stats.reincarnations++;
  }
  // Snapshot stats strictly from completed acts so unfinished mid-act progress isn't mixed in!
  state.completedSnapshots = state.players.map((p) => ({
    active: p.active,
    index: p.index,
    palette: p.palette,
    foodsEaten: p.stats.foodsEaten,
    flowersBloomed: p.stats.flowersBloomed,
    enemiesDefeated: p.stats.enemiesDefeated,
    revives: p.stats.revives,
    evolutions: p.stats.evolutions,
    totalScore: p.totalScore,
    bestActIndex: p.bestActIndex,
  }));

  // Capture each player's exact screen location where they finished!
  const startPos = state.players.map((p) => ({
    x: Math.max(40, Math.min(CANVAS_W - 40, p.cx - state.camera.x)),
    y: Math.max(60, Math.min(CANVAS_H - 60, p.cy - state.camera.y)),
  }));

  // Departure burst at each living player's actual location
  state.players.forEach((p) => {
    if (!p.active || p.isGameOver) return;
    particles.emit(p.cx, p.cy, 24, {
      colors: [p.palette.soulPrimary, p.palette.soulGlow, '#ffffff'],
      speedMax: 180,
      gravity: -60,
      glow: true,
    });
  });

  // Compute this level's score breakdown & >90% mastery award!
  const p1ActPts = state.players[0].active
    ? Math.max(0, state.players[0].totalScore - state.actStartScores[0])
    : 0;
  const p2ActPts = state.players[1].active
    ? Math.max(0, state.players[1].totalScore - state.actStartScores[1])
    : 0;
  const teamActPts = p1ActPts + p2ActPts;
  const actPct = Math.min(100, Math.round((teamActPts / Math.max(1, state.levelMaxPoints)) * 100));
  const masteryAward = actPct >= 90;
  const twoPlayersActive = state.players[0].active && state.players[1].active;
  const soloPlayerIndex = state.players[0].active ? 0 : 1;

  if (masteryAward) {
    setTimeout(() => sound.playEvolve(), 500);
  }

  state.levelHistory.push({
    actIndex: state.actIndex,
    roman: ROMAN[state.actIndex] || String(state.actIndex + 1),
    label: state.level.act.id,
    p1Score: p1ActPts,
    p2Score: p2ActPts,
    p1Total: state.players[0].totalScore,
    p2Total: state.players[1].totalScore,
    pct: actPct,
    mastery: masteryAward,
  });

  const nextAct = state.actIndex + 1;
  if (nextAct >= ACTS.length) {
    // Final ascension into Victory screen (slower, serene glide!)
    const endPos = state.players.map((_, idx) => ({
      x: CANVAS_W / 2 + (idx === 0 ? -48 : 48),
      y: 295,
    }));
    state.soulTransfer = {
      elapsed: 0,
      duration: 7.4,
      nextAct: null,
      nextLevel: null,
      switchedLevel: false,
      landedBurst: false,
      startPos,
      endPos,
      actPct,
      masteryAward,
      twoPlayers: twoPlayersActive,
      soloPlayerIndex,
      history: [...state.levelHistory],
      headline: 'The Jewel Dragonfly Soars Into Rainbow Light...',
      subline: 'Your souls ascend in harmony — completing all 12 lives in the Great Cycle!',
    };
  } else {
    const nextLevel = buildLevel(nextAct, difficulty);
    const nextPh = nextLevel.act.phases[0];
    // Destination is each player's EXACT spawn egg location in the new world (camera at x=0)!
    const endPos = state.players.map((_, idx) => ({
      x: nextLevel.spawn.x + idx * 48 + nextPh.w / 2,
      y: nextLevel.spawn.y - nextPh.h / 2,
    }));

    const messages = [
      {
        headline: 'The Butterfly Fades in Golden Light...',
        subline: 'Your souls drift gently across the meadow into the Warm Honeycomb Nursery.',
      },
      {
        headline: 'The Elder Bee Rests as Sunset Falls...',
        subline: 'Your souls soar into the Twilight Redwood Forest to awaken as Branch Insects.',
      },
      {
        headline: 'The Canopy Elder Sheds Its Leafy Shell...',
        subline: 'Your souls ripple down to the Lotus Pond to awaken as Tree Frogs!',
      },
      {
        headline: 'The Tree Frog Sings Its Final Twilight Song...',
        subline: 'Your souls drift onto sunlit petals to awaken as Seven-Spot Ladybugs!',
      },
      {
        headline: 'The Ladybug Folds Its Spotted Wings...',
        subline: 'Your souls climb silver moonbeams to awaken as Orb-Weaver Spiders!',
      },
      {
        headline: 'The Orb-Weaver Rests in Silver Silk...',
        subline: 'Your souls glide over the misty lantern swamp to awaken as Mosquitoes!',
      },
      {
        headline: 'The Swamp Mosquito Vanishes in Mist...',
        subline: 'Your souls rise into alpine dawn clouds to awaken as Golden Songbirds!',
      },
      {
        headline: 'The Songbird Sings Its Farewell Note...',
        subline: 'Your souls sweep down across amber canyon dunes to awaken as Desert Scorpions!',
      },
      {
        headline: 'The Emperor Scorpion Rests Beneath the Stars...',
        subline: 'Your souls drift into a rain-kissed moss garden to awaken as Dew-Shell Snails!',
      },
      {
        headline: 'The Crystal Snail Shimmers in Gentle Rain...',
        subline: 'Your souls spring into golden harvest fields to awaken as Grasshoppers!',
      },
      {
        headline: 'The Harvest Grasshopper Leaps Into Mist...',
        subline: 'Your souls shimmer over crystal waterfalls to awaken as Jewel Dragonflies!',
      },
    ];
    const msg = messages[state.actIndex] || messages[0];
    state.soulTransfer = {
      elapsed: 0,
      duration: 7.8,
      nextAct,
      nextLevel,
      switchedLevel: false,
      landedBurst: false,
      startPos,
      endPos,
      actPct,
      masteryAward,
      twoPlayers: twoPlayersActive,
      soloPlayerIndex,
      history: [...state.levelHistory],
      headline: msg.headline,
      subline: msg.subline,
    };
  }
  setMode('SOUL_TRANSFER');
}

let ceremonyState = null;

function selectCeremonyReplay(awardIdx) {
  if (!ceremonyState) return;
  const award = ceremonyState.awards[awardIdx];
  if (!award) return;

  ceremonyState.showingChampion = false;
  victoryMvp.classList.remove('active-replay');
  document.querySelectorAll('.award-card').forEach((el, i) => {
    el.classList.toggle('active-replay', i === awardIdx);
  });

  const clip = replayRecorder.getClip(award.category, award.winnerIdx);
  replayPlayer.setClip(clip);
  if (clip) {
    replayActTag.textContent = `SLOW-MO REPLAY • ${clip.actTitle.toUpperCase()}`;
    replayCaption.textContent = clip.caption;
  } else {
    replayActTag.textContent = `HIGHLIGHT • ${award.label.toUpperCase()}`;
    replayCaption.textContent = 'Every soul left its mark on the garden!';
  }
}

let lastVictoryDanceIdx = -1;

function pickFreshVictoryDance() {
  const list = Renderer.VICTORY_DANCES;
  let idx = Math.floor(Math.random() * list.length);
  if (idx === lastVictoryDanceIdx) {
    idx = (idx + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
  }
  lastVictoryDanceIdx = idx;
  return list[idx];
}

function cycleChampionDance() {
  if (!ceremonyState || !ceremonyState.showingChampion) return;
  const list = Renderer.VICTORY_DANCES;
  const curIdx = list.findIndex((d) => d.id === ceremonyState.championInfo.dance.id);
  const nextIdx = (curIdx + 1) % list.length;
  lastVictoryDanceIdx = nextIdx;
  ceremonyState.championInfo.dance = list[nextIdx];
  sound.playCheer();
  replayActTag.textContent = `VICTORY JIG • ${list[nextIdx].name.toUpperCase()}`;
}

function showChampionShowcase() {
  if (!ceremonyState) return;
  ceremonyState.showingChampion = true;
  document.querySelectorAll('.award-card').forEach((el) => el.classList.remove('active-replay'));
  victoryMvp.classList.add('active-replay');
  replayActTag.textContent = `VICTORY JIG • ${ceremonyState.championInfo.dance.name.toUpperCase()}`;
  replayCaption.textContent = 'Click stage (or press Jump) for an Encore Dance! Click any award to re-watch.';
}

function revealNextCeremonyAward() {
  if (!ceremonyState) return;
  const idx = ceremonyState.revealedCount;
  if (idx >= ceremonyState.awards.length) return;

  const award = ceremonyState.awards[idx];
  const card = document.querySelector(`.award-card[data-award-idx="${idx}"]`);
  if (card) {
    card.classList.add('revealed');
    // Animate bars & count-up numbers smoothly!
    const maxVal = Math.max(1, award.v1, award.v2);
    card.querySelectorAll('.compare-row').forEach((row) => {
      const pIdx = Number(row.dataset.p);
      const targetVal = pIdx === 0 ? award.v1 : award.v2;
      const bar = row.querySelector('.compare-bar-fill');
      const valEl = row.querySelector('.compare-val');
      requestAnimationFrame(() => {
        bar.style.width = `${Math.round((targetVal / maxVal) * 100)}%`;
      });
      const startTs = performance.now();
      const dur = 680;
      const stepNum = (now) => {
        const u = Math.min(1, (now - startTs) / dur);
        const eased = 1 - Math.pow(1 - u, 3);
        valEl.textContent = String(Math.round(targetVal * eased));
        if (u < 1) requestAnimationFrame(stepNum);
      };
      requestAnimationFrame(stepNum);
    });

    setTimeout(() => {
      const pill = card.querySelector('.winner-pill');
      if (pill) pill.classList.add('pop');
    }, 480);
  }

  sound.playCollect(idx + 2);
  selectCeremonyReplay(idx);
  ceremonyState.revealedCount++;
  ceremonyState.autoTimer = 3.4;

  // After all 5 awards are revealed, unveil the animated Champion Bug Spotlight!
  if (ceremonyState.revealedCount >= ceremonyState.awards.length) {
    ceremonyState.championDelay = 2.8;
    setTimeout(() => {
      sound.playEvolve();
      victoryMvp.textContent = ceremonyState.mvpText;
      victoryMvp.classList.remove('hidden');
      btnCeremonyNext.classList.add('hidden');
      btnNewCycle.classList.remove('hidden');
      btnVictoryTitle.classList.remove('hidden');
    }, 650);
  }
}

function showVictory() {
  if (state.actsCompleted < 1) return;
  const mins = Math.floor(state.runElapsed / 60);
  const secs = Math.floor(state.runElapsed % 60).toString().padStart(2, '0');
  const lifeWord = state.actsCompleted === 1 ? 'Life' : 'Lives';
  victorySubtitle.textContent = `${state.actsCompleted} ${lifeWord} Completed in ${mins}m ${secs}s — Click any award to re-watch in slow-mo!`;

  const s1Snap = state.completedSnapshots[0];
  const s2Snap = state.completedSnapshots[1];
  const p1 = s1Snap || state.players[0];
  const p2 = s2Snap || state.players[1];
  const twoP = Boolean(p1.active && p2.active);
  const soloIdx = p1.active ? 0 : 1;

  const allAwards = [
    { category: 'pollinate', icon: '🌸', label: 'Flowers Pollinated (×3)', v1: p1.flowersBloomed ?? p1.stats.flowersBloomed, v2: p2.flowersBloomed ?? p2.stats.flowersBloomed },
    { category: 'food', icon: '🍓', label: 'Treats & Nectar (×1)', v1: p1.foodsEaten ?? p1.stats.foodsEaten, v2: p2.foodsEaten ?? p2.stats.foodsEaten },
    { category: 'combat', icon: '⚡', label: 'Predators Repelled (×4)', v1: p1.enemiesDefeated ?? p1.stats.enemiesDefeated, v2: p2.enemiesDefeated ?? p2.stats.enemiesDefeated },
    { category: 'evolve', icon: '✨', label: 'Life Evolutions (×3)', v1: p1.evolutions ?? p1.stats.evolutions, v2: p2.evolutions ?? p2.stats.evolutions },
    { category: 'revive', icon: '💫', label: 'Soul Revives (×5)', v1: p1.revives ?? p1.stats.revives, v2: p2.revives ?? p2.stats.revives },
  ];

  // Show ONLY award categories that actually have results from completed games!
  const nonEmpty = allAwards.filter((a) => (p1.active && a.v1 > 0) || (p2.active && a.v2 > 0));
  const rawAwards = nonEmpty.length > 0 ? nonEmpty : allAwards.slice(0, 1);

  const awards = rawAwards.map((a) => {
    let winnerIdx = soloIdx;
    let winnerLabel = `${soloIdx === 0 ? a.v1 : a.v2} Total`;
    let winnerClass = soloIdx === 0 ? 'p1' : 'p2';
    if (twoP) {
      if (a.v1 > a.v2) {
        winnerIdx = 0;
        winnerLabel = `👑 Aqua +${a.v1 - a.v2} More!`;
        winnerClass = 'p1';
      } else if (a.v2 > a.v1) {
        winnerIdx = 1;
        winnerLabel = `👑 Rose +${a.v2 - a.v1} More!`;
        winnerClass = 'p2';
      } else {
        winnerIdx = 0;
        winnerLabel = '🤝 Tied in Harmony!';
        winnerClass = '';
      }
    }
    return { ...a, winnerIdx, winnerLabel, winnerClass };
  });

  // Transparent Weighted Total Soul Score Calculation from completed acts ONLY!
  const s1 = p1.totalScore;
  const s2 = p2.totalScore;
  const bestAct1 = ACTS[p1.bestActIndex] || ACTS[state.actIndex];
  const bestAct2 = ACTS[p2.bestActIndex] || ACTS[state.actIndex];

  let winners;
  let headline;
  let mvpText;
  if (!twoP) {
    const soloScore = soloIdx === 0 ? s1 : s2;
    const soloBest = soloIdx === 0 ? bestAct1 : bestAct2;
    const soloName = soloIdx === 0 ? 'Aqua' : 'Rose';
    winners = [{ player: state.players[soloIdx], bestAct: soloBest, score: soloScore }];
    headline = 'SOLO CYCLE CHAMPION!';
    mvpText = `🏆 ${soloName} Soul • ${soloScore} Soul Pts (Click for Stage)`;
  } else if (s1 > s2) {
    winners = [{ player: state.players[0], bestAct: bestAct1, score: s1 }];
    headline = 'CYCLE CHAMPION: AQUA (PLAYER 1)!';
    mvpText = `🏆 Champion: Aqua (${s1} vs ${s2} pts) — View Bug`;
  } else if (s2 > s1) {
    winners = [{ player: state.players[1], bestAct: bestAct2, score: s2 }];
    headline = 'CYCLE CHAMPION: ROSE (PLAYER 2)!';
    mvpText = `🏆 Champion: Rose (${s2} vs ${s1} pts) — View Bug`;
  } else {
    winners = [
      { player: state.players[0], bestAct: bestAct1, score: s1 },
      { player: state.players[1], bestAct: bestAct2, score: s2 },
    ];
    headline = 'PERFECT HARMONY TIE!';
    mvpText = `🌟 Tied Champions (${s1} pts each) — View Bugs`;
  }

  const championInfo = {
    winners,
    dance: pickFreshVictoryDance(),
    headline,
    scoreLine: twoP
      ? `Total Soul Score: Aqua ${s1} pts  vs  Rose ${s2} pts`
      : `Total Soul Score: ${soloIdx === 0 ? s1 : s2} pts`,
    formulaLine: 'Score = Flowers×3 + Treats×1 + Predators×4 + Evolutions×3 + Revives×5',
  };

  victoryStats.innerHTML = awards
    .map(
      (a, idx) => `
      <div class="award-card" data-award-idx="${idx}">
        <div class="award-top">
          <span class="award-title">${a.icon} ${a.label}</span>
          <span class="winner-pill ${a.winnerClass}">${a.winnerLabel}</span>
        </div>
        <div class="compare-rows">
          ${
            twoP || soloIdx === 0
              ? `<div class="compare-row" data-p="0">
                   <span style="color:#62f5ff;font-weight:800">● Aqua</span>
                   <div class="compare-bar-bg"><div class="compare-bar-fill p1"></div></div>
                   <span class="compare-val" style="color:#62f5ff">0</span>
                 </div>`
              : ''
          }
          ${
            twoP || soloIdx === 1
              ? `<div class="compare-row" data-p="1">
                   <span style="color:#ff77c8;font-weight:800">● Rose</span>
                   <div class="compare-bar-bg"><div class="compare-bar-fill p2"></div></div>
                   <span class="compare-val" style="color:#ff77c8">0</span>
                 </div>`
              : ''
          }
        </div>
      </div>`
    )
    .join('');

  victoryStats.querySelectorAll('.award-card').forEach((card) => {
    card.addEventListener('click', () => {
      if (!card.classList.contains('revealed')) return;
      selectCeremonyReplay(Number(card.dataset.awardIdx));
    });
  });

  victoryMvp.classList.add('hidden');
  victoryMvp.classList.remove('active-replay');
  btnCeremonyNext.classList.remove('hidden');
  btnNewCycle.classList.add('hidden');
  btnVictoryTitle.classList.add('hidden');

  ceremonyState = {
    awards,
    mvpText,
    championInfo,
    revealedCount: 0,
    autoTimer: 0.45,
    championDelay: -1,
    showingChampion: false,
  };

  setMode('VICTORY');
}

function updateEnvironmentHazards(dt) {
  const level = state.level;

  const hazMult = difficulty.hazardIntervalMult;

  // Act 3 Canopy Wind Gusts
  if (level.wind.active) {
    level.wind.timer -= dt;
    if (level.wind.timer <= 1.6 && level.wind.timer > 0 && level.wind.strength === 0) {
      level.wind.warning = level.wind.timer;
    } else if (level.wind.timer <= 0 && level.wind.strength === 0) {
      level.wind.warning = 0;
      level.wind.strength = -420 * difficulty.enemySpeedMult; // Pushes left unless frozen as a stick!
      level.wind.timer = 2.4;
      sound.playGust();
    } else if (level.wind.timer <= 0 && level.wind.strength !== 0) {
      level.wind.strength = 0;
      level.wind.timer = 7.5 * hazMult;
    }
  }

  // Act 3 Night Owl Gaze Spotlight
  if (level.owl.active) {
    const owl = level.owl;
    const leadX = Math.max(...state.players.filter((p) => p.active).map((p) => p.cx), 200);

    // Only patrol once players leave the starting moss area
    if (leadX > 1050) {
      owl.timer -= dt;
      if (owl.state === 'idle' && owl.timer <= 0) {
        owl.state = 'warning';
        owl.timer = 1.8 * Math.max(0.85, hazMult * 0.9);
        owl.scanX = Math.max(state.camera.x + 120, Math.min(state.camera.x + CANVAS_W - 120, leadX + 180));
        sound.playOwlWarning();
      } else if (owl.state === 'warning' && owl.timer <= 0) {
        owl.state = 'scanning';
        owl.timer = 3.2;
        owl.scanDir = -1;
      } else if (owl.state === 'scanning') {
        owl.scanX += owl.scanDir * 170 * difficulty.enemySpeedMult * dt;
        if (owl.scanX < state.camera.x + 100) owl.scanDir = 1;
        if (owl.scanX > state.camera.x + CANVAS_W - 100) owl.scanDir = -1;

        // Check if any moving (non-camouflaged) player is inside the Owl's gaze!
        for (const p of state.players) {
          if (!p.active || p.isSoul || p.camouflaged) continue;
          if (Math.abs(p.cx - owl.scanX) < owl.beamW * 0.44) {
            p.takeDamage(1, -p.facing, particles, sound, difficulty);
            particles.addText(p.cx, p.y - 18, 'SPOTTED! HOLD ACTION!', '#ff6b6b', 1.0);
          }
        }

        if (owl.timer <= 0) {
          owl.state = 'idle';
          owl.timer = 8.5 * hazMult;
        }
      }
    }
  }
}

function updatePlaying(dt) {
  state.runElapsed += dt;
  difficulty.update(dt);
  const level = state.level;
  const [p1, p2] = state.players;
  const inps = [input.getPlayer(0), input.getPlayer(1)];

  // Instant Drop-In anytime for whichever player is currently inactive!
  for (let i = 0; i < 2; i++) {
    const p = state.players[i];
    const partner = state.players[1 - i];
    if (!p.active && partner.active && inps[i].anyPressed) {
      p.active = true;
      state.playerHadInputInAct[i] = true;
      state.eggIdleTime[i] = 0;
      p.resetForAct(level.act, partner.x - 24, partner.y);
      p.evolveTo(partner.phaseIndex, particles, sound, true);
      p.setBanner(`Player ${i + 1} Soul Joined the Journey!`, 3.2);
      state.levelMaxPoints = computeLevelPossiblePoints(level, 2);
      sound.playRevive();
      particles.emit(p.cx, p.cy, 20, { colors: [p.palette.soulPrimary, '#ffffff'], glow: true });
    }
  }

  // Track real player activity for smart idle-egg auto-drop
  for (let i = 0; i < 2; i++) {
    const p = state.players[i];
    if (!p.active) continue;
    const inp = inps[i];
    const movingOrActing =
      inp.anyPressed ||
      Math.abs(inp.moveX) > 0.25 ||
      Math.abs(inp.moveY) > 0.25 ||
      inp.jump ||
      inp.action ||
      inp.special;
    if (movingOrActing) {
      state.playerHadInputInAct[i] = true;
      state.eggIdleTime[i] = 0;
    }
  }

  // Smart Co-op Auto-Drop: if one player hatches and starts playing while the other never plays & stays an egg,
  // smoothly drop the idle egg so it never blocks the camera, portals, or finish sanctuary!
  if (p1.active && p2.active) {
    for (const [mover, egg] of [[p1, p2], [p2, p1]]) {
      if (egg.phaseIndex === 0 && mover.phaseIndex > 0) {
        state.eggIdleTime[egg.index] += dt;
        const distAhead = Math.abs(mover.x - egg.x);
        const neverTouched = !state.playerHadInputInAct[egg.index];
        const shouldDrop =
          (neverTouched && (distAhead >= 340 || state.eggIdleTime[egg.index] >= 6.5)) ||
          (state.eggIdleTime[egg.index] >= 4.5 && distAhead >= 520);
        if (shouldDrop) {
          egg.active = false;
          state.eggIdleTime[egg.index] = 0;
          if (egg.index === 1) input.p2ActivityDetected = false;
          state.levelMaxPoints = computeLevelPossiblePoints(level, 1);
          particles.emit(egg.cx, egg.cy, 18, {
            colors: [egg.palette.soulPrimary, '#fff3b0', '#ffffff'],
            speedMax: 130,
            gravity: -40,
            glow: true,
          });
          particles.addText(egg.cx, egg.y - 18, `P${egg.index + 1} EGG RESTING`, egg.palette.soulPrimary, 0.95);
          mover.setBanner(
            `Player ${egg.index + 1} stayed an egg — Solo mode! Press any P${egg.index + 1} button to join anytime.`,
            4.0
          );
          break;
        }
      }
    }
  }

  // Pause check
  if (inps[0].pausePressed || inps[1].pausePressed) {
    setMode('PAUSED');
    return;
  }

  // Update both players
  if (state.burrowCooldown > 0) state.burrowCooldown -= dt;
  p1.update(dt, inps[0], level, p2, particles, sound, difficulty);
  p2.update(dt, inps[1], level, p1, particles, sound, difficulty);

  const activePlayers = state.players.filter((p) => p.active);
  const livingPlayers = activePlayers.filter((p) => !p.isGameOver && !p.isSoul);

  // If ALL active players ran out of hearts/respawns -> GAME OVER! Do NOT refill hearts!
  if (activePlayers.length > 0 && livingPlayers.length === 0) {
    triggerGameOver();
    return;
  }

  // Check Living Secret Burrow Warps (ALL living active players must be on the hole to enter/exit!)
  if (level.burrows && level.burrows.length > 0) {
    for (const b of level.burrows) {
      b.arrivedCount = 0;
      b.requiredCount = livingPlayers.length;
      b.waitingFor = [];
      if (state.burrowCooldown > 0) continue;
      if (b.isExit && !state.inSecretRoom) continue;
      if (!b.isExit && state.inSecretRoom) continue;

      const isAtBurrow = (p) =>
        p.x + p.w > b.x - 28 &&
        p.x < b.x + b.w + 28 &&
        p.y + p.h > b.y - 16 &&
        p.y < b.y + b.h + 20;

      const atBurrow = livingPlayers.filter((p) => isAtBurrow(p));
      b.arrivedCount = atBurrow.length;
      b.waitingFor = livingPlayers
        .filter((p) => !isAtBurrow(p))
        .map((p) => `P${p.index + 1}`);

      // Require ALL living active players on the portal hole before warping!
      if (livingPlayers.length === 0 || atBurrow.length < livingPlayers.length) continue;

      const pressedEnter =
        b.isExit ||
        atBurrow.some((p) => {
          const inp = input.getPlayer(p.index);
          return inp.moveY > 0.45 || inp.actionPressed;
        });

      if (pressedEnter) {
        state.burrowCooldown = b.isExit ? 1.6 : 1.1;
        state.inSecretRoom = !b.isExit;
        sound.playEvolve();
        livingPlayers.forEach((p, idx) => {
          const offset = b.isExit
            ? (idx - (livingPlayers.length - 1) * 0.5) * 32
            : idx * 46;
          p.x = b.destX + offset;
          p.y = b.destY - p.h;
          p.vx = 0;
          p.vy = b.isExit ? -340 : -120;
          p.invulnTimer = Math.max(p.invulnTimer, 1.2);
          particles.emit(p.cx, p.cy, 22, {
            colors: ['#ffe066', p.palette.soulPrimary, '#ffffff'],
            speedMax: 210,
            shape: 'spark',
            glow: true,
          });
        });
        const lead = livingPlayers[0] || p1;
        if (state.inSecretRoom && level.secretRoom) {
          state.camera.x = Math.max(level.secretRoom.minX - 100, level.secretRoom.minX - (CANVAS_W - (level.secretRoom.maxX - level.secretRoom.minX)) * 0.5);
          lead.setBanner(`✨ SECRET BURROW: ${level.secretRoom.title}! Grab the Hidden Treasures!`, 4.0);
        } else {
          state.camera.x = Math.max(0, Math.min(level.length - CANVAS_W, b.destX - CANVAS_W * 0.35));
          lead.setBanner('✨ Emerged Back Into the Garden!', 2.5);
        }
        break;
      }
    }
  }

  // Co-op Screen-Blocking Camera Tether (tracks living players only so a fallen partner never blocks!)
  const living = livingPlayers;
  const targets = living.length > 0 ? living : activePlayers;
  const minX = Math.min(...targets.map((p) => p.x));
  const maxX = Math.max(...targets.map((p) => p.x + p.w));
  const midX = (minX + maxX) * 0.5;

  if (state.inSecretRoom && level.secretRoom) {
    const roomW = level.secretRoom.maxX - level.secretRoom.minX;
    const targetCamX = level.secretRoom.minX - Math.max(0, (CANVAS_W - roomW) * 0.5);
    state.camera.x += (targetCamX - state.camera.x) * Math.min(1, dt * 8.0);
    state.screenBlocked = false;
  } else {
    let desiredCamX = midX - CANVAS_W * 0.45;
    if (living.length > 1) {
      const maxSafeCamForTrailer = minX - 90;
      desiredCamX = Math.min(desiredCamX, maxSafeCamForTrailer);
    }
    const targetCamX = Math.max(0, Math.min(level.length - CANVAS_W, desiredCamX));
    state.camera.x += (targetCamX - state.camera.x) * Math.min(1, dt * 7.0);

    state.screenBlocked = false;
    if (living.length > 1) {
      const leftBound = state.camera.x + 18;
      const rightBound = state.camera.x + CANVAS_W - 28;
      for (const p of living) {
        if (p.x < leftBound) {
          p.x = leftBound;
          if (p.vx < 0) p.vx = 0;
        }
        if (p.x + p.w > rightBound) {
          p.x = rightBound - p.w;
          if (p.vx > 0) p.vx = 0;
          if (maxX - minX > CANVAS_W - 220) {
            state.screenBlocked = true;
          }
        }
      }
    }
  }

  // Update enemies & act-specific hazards (with fluent adaptive difficulty)
  updateEnemies(level, state.players, dt, particles, sound, difficulty);
  updateEnvironmentHazards(dt);
  particles.update(dt);

  // Check Goal reached: ALL living active players must arrive at the finish to finalize!
  const bossBlocking = level.boss && level.boss.alive;
  const g = level.goal;
  g.arrivedCount = 0;
  g.requiredCount = livingPlayers.length;
  g.waitingFor = [];

  if (!bossBlocking && !g.reached && livingPlayers.length > 0) {
    const isAtGoal = (p) =>
      p.x + p.w > g.x - 40 &&
      p.x < g.x + g.w + 40 &&
      p.y + p.h > g.y - 40 &&
      p.y < g.y + g.h + 25;

    const arrived = livingPlayers.filter((p) => isAtGoal(p));
    g.arrivedCount = arrived.length;
    g.waitingFor = livingPlayers
      .filter((p) => !isAtGoal(p))
      .map((p) => `P${p.index + 1}`);

    if (arrived.length === livingPlayers.length) {
      g.reached = true;
      triggerSoulTransfer();
      return;
    }
  }

  sound.updateMusic(dt, state.actIndex, true);
}

function updateSoulTransfer(dt) {
  const st = state.soulTransfer;
  if (!st) return;
  st.elapsed += dt;
  particles.update(dt);

  const t = Math.min(1, st.elapsed / st.duration);

  // Midpoint: swap seamlessly to the new Act world underneath the cosmic veil so the souls fly right into each player's actual egg!
  if (t >= 0.46 && !st.switchedLevel && st.nextLevel) {
    st.switchedLevel = true;
    loadAct(st.nextAct, st.nextLevel);
  }

  // Arrival burst right when the souls enter each player's exact new egg location!
  if (t >= 0.88 && !st.landedBurst) {
    st.landedBurst = true;
    sound.playRevive();
    state.players.forEach((p, idx) => {
      if (!p.active || p.isGameOver) return;
      const target = st.switchedLevel ? { x: p.cx, y: p.cy } : st.endPos[idx];
      particles.emit(target.x, target.y, 26, {
        colors: [p.palette.soulPrimary, p.palette.soulGlow, '#ffffff'],
        speedMax: 210,
        shape: 'spark',
        glow: true,
      });
    });
  }

  const skipRequested =
    st.elapsed > 2.2 &&
    (input.getPlayer(0).jumpPressed ||
      input.getPlayer(0).actionPressed ||
      input.getPlayer(1).jumpPressed ||
      input.getPlayer(1).actionPressed);

  if (st.elapsed >= st.duration || skipRequested) {
    if (st.nextAct === null) {
      showVictory();
    } else {
      if (!st.switchedLevel) {
        loadAct(st.nextAct, st.nextLevel);
      }
      state.soulTransfer = null;
      setMode('PLAYING');
    }
  }
}

function updateControllerUI() {
  const p1Pad = input.getPadLabel(0);
  const p2Pad = input.getPadLabel(1);
  const p1Phone = input.getPhoneLabel(0);
  const p2Phone = input.getPhoneLabel(1);

  p1PadBox.classList.toggle('connected', Boolean(p1Pad || p1Phone));
  p1PadText.textContent = p1Phone
    ? `Phone Joystick: ${p1Phone} (WiFi Vibrate ON)`
    : p1Pad
    ? `Joystick Connected: ${p1Pad} (+ WASD)`
    : 'Keyboard: WASD + Space + F / G • Or scan QR / plug Joystick 1';

  p2PadBox.classList.toggle('connected', Boolean(p2Pad || p2Phone));
  p2PadText.textContent = p2Phone
    ? `Phone Joystick: ${p2Phone} (WiFi Vibrate ON)`
    : p2Pad
    ? `Joystick Connected: ${p2Pad} (+ Arrows)`
    : 'Keyboard: Arrows + Shift / / • Or scan QR / plug Joystick 2';

  // Live update inside QR modal too!
  qrSlot0.classList.toggle('connected', Boolean(p1Phone));
  qrSlot0Text.textContent = p1Phone ? `P1: ${p1Phone} Connected!` : 'P1: Waiting for phone...';
  qrSlot1.classList.toggle('connected', Boolean(p2Phone));
  qrSlot1Text.textContent = p2Phone ? `P2: ${p2Phone} Connected!` : 'P2: Waiting for phone...';
}

let cachedBaseUrl = '';
let selectedQrSlot = 'auto';

async function refreshQrModal(slotChoice = selectedQrSlot) {
  selectedQrSlot = slotChoice;
  try {
    if (!cachedBaseUrl) {
      const res = await fetch('/api/network-info');
      const info = await res.json();
      cachedBaseUrl = info.baseUrl;
    }
  } catch {
    cachedBaseUrl = window.location.origin;
  }
  const room = input.getRoomCode();
  if (qrRoomCodeEl) qrRoomCodeEl.textContent = room || '----';
  const qs = new URLSearchParams();
  if (room) qs.set('room', room);
  if (slotChoice === '0' || slotChoice === '1') qs.set('slot', slotChoice);
  const query = qs.toString();
  const url = `${cachedBaseUrl}/controller.html${query ? `?${query}` : ''}`;
  qrUrlText.textContent = url;
  qrImage.src = `/api/qr?${query ? `${query}&` : ''}t=${Date.now()}`;
}

function openQrModal(slotChoice = 'auto') {
  document.querySelectorAll('.qr-slot-tabs .chip').forEach((c) => {
    c.classList.toggle('active', c.dataset.qrSlot === slotChoice);
  });
  qrOverlay.classList.add('active');
  refreshQrModal(slotChoice);
}

document.getElementById('btn-qr-open').addEventListener('click', () => openQrModal('auto'));
document.getElementById('btn-qr-close').addEventListener('click', () => qrOverlay.classList.remove('active'));
p1PadBox.style.cursor = 'pointer';
p2PadBox.style.cursor = 'pointer';
p1PadBox.addEventListener('click', () => openQrModal('0'));
p2PadBox.addEventListener('click', () => openQrModal('1'));

document.querySelectorAll('.qr-slot-tabs .chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.qr-slot-tabs .chip').forEach((c) => c.classList.remove('active'));
    chip.classList.add('active');
    refreshQrModal(chip.dataset.qrSlot);
  });
});

// --- Button Event Wiring ---
document.getElementById('btn-start-2p').addEventListener('click', () => startJourney(true));
document.getElementById('btn-start-1p').addEventListener('click', () => startJourney(false));

// Clicking any animal card on Title Screen highlights & selects that starting Act!
document.querySelectorAll('.species-pill[data-act]').forEach((pill) => {
  pill.addEventListener('click', () => {
    const actIdx = Number(pill.dataset.act);
    state.startActChoice = actIdx;
    document.querySelectorAll('.species-pill[data-act]').forEach((el) => {
      el.classList.toggle('selected', Number(el.dataset.act) === actIdx);
    });
  });
});

document.getElementById('btn-resume').addEventListener('click', () => setMode('PLAYING'));
document.getElementById('btn-restart-act').addEventListener('click', () => {
  loadAct(state.actIndex);
  setMode('PLAYING');
});
document.getElementById('btn-toggle-p2').addEventListener('click', () => {
  const [p1, p2] = state.players;
  if (!p1.active) {
    p1.active = true;
    p1.resetForAct(state.level.act, p2.x - 24, p2.y);
    p1.evolveTo(p2.phaseIndex, particles, sound, true);
  } else {
    p2.active = !p2.active;
    if (p2.active) {
      p2.resetForAct(state.level.act, p1.x - 24, p1.y);
      p2.evolveTo(p1.phaseIndex, particles, sound, true);
    }
  }
  state.levelMaxPoints = computeLevelPossiblePoints(
    state.level,
    state.players.filter((p) => p.active).length || 1
  );
  setMode('PLAYING');
});
btnToggleSound.addEventListener('click', () => {
  const on = sound.toggle();
  btnToggleSound.textContent = `Sound: ${on ? 'ON' : 'OFF'}`;
});
document.getElementById('btn-finish-ceremony').addEventListener('click', () => showVictory());
document.getElementById('btn-quit-title').addEventListener('click', () => setMode('TITLE'));

if (btnGameoverRetry) {
  btnGameoverRetry.addEventListener('click', () => {
    const wasTwoP = state.players[0].active && state.players[1].active;
    startJourney(wasTwoP, state.startActChoice);
  });
}
if (btnGameoverAwards) {
  btnGameoverAwards.addEventListener('click', () => showVictory());
}
if (btnGameoverTitle) {
  btnGameoverTitle.addEventListener('click', () => setMode('TITLE'));
}

btnCeremonyNext.addEventListener('click', () => revealNextCeremonyAward());
victoryMvp.style.cursor = 'pointer';
victoryMvp.addEventListener('click', () => {
  if (ceremonyState?.showingChampion) cycleChampionDance();
  else showChampionShowcase();
});
replayCanvas.style.cursor = 'pointer';
replayCanvas.addEventListener('click', () => {
  if (ceremonyState?.showingChampion) cycleChampionDance();
});

document.getElementById('btn-new-cycle').addEventListener('click', () => {
  state.cycleCount++;
  const wasTwoP = state.players[0].active && state.players[1].active;
  startJourney(wasTwoP, 0);
});
document.getElementById('btn-victory-title').addEventListener('click', () => setMode('TITLE'));

// Initialize starting act & players so title backdrop & entities are always valid
loadAct(0);

// --- Main Animation Loop ---
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  state.time += dt;

  input.update();

  if (state.mode === 'TITLE') {
    updateControllerUI();
    // Allow starting directly with Joystick / Phone Start button (auto-closes QR modal too!)
    if (input.anyStartPressed) {
      qrOverlay.classList.remove('active');
      startJourney(true);
    }
    // Gentle scenic camera drift behind title screen
    state.camera.x = (state.time * 28) % 1200;
  } else if (state.mode === 'PLAYING') {
    updatePlaying(dt);
  } else if (state.mode === 'SOUL_TRANSFER') {
    updateSoulTransfer(dt);
  } else if (state.mode === 'PAUSED') {
    if (input.getPlayer(0).pausePressed || input.getPlayer(1).pausePressed) {
      setMode('PLAYING');
    }
  } else if (state.mode === 'GAME_OVER') {
    state.gameOverElapsed += dt;
    particles.update(dt);
    if (state.gameOverElapsed > 0.9 && input.anyStartPressed) {
      const wasTwoP = state.players[0].active && state.players[1].active;
      startJourney(wasTwoP, state.startActChoice);
    }
  } else if (state.mode === 'VICTORY') {
    if (ceremonyState?.showingChampion) {
      renderer.renderChampionStage(replayCanvas, ceremonyState.championInfo, state.time);
      if (input.getPlayer(0).jumpPressed || input.getPlayer(1).jumpPressed) {
        cycleChampionDance();
      }
    } else {
      replayPlayer.update(dt);
    }
    if (ceremonyState && ceremonyState.revealedCount < ceremonyState.awards.length) {
      ceremonyState.autoTimer -= dt;
      const fastFwd = input.getPlayer(0).jumpPressed || input.getPlayer(1).jumpPressed;
      if (ceremonyState.autoTimer <= 0 || fastFwd) {
        revealNextCeremonyAward();
      }
    } else if (ceremonyState && ceremonyState.championDelay > 0 && !ceremonyState.showingChampion) {
      ceremonyState.championDelay -= dt;
      if (ceremonyState.championDelay <= 0) {
        showChampionShowcase();
      }
    }
  }

  renderer.renderGame(state);

  // Record rolling 20fps highlight frames + player screen positions right after rendering!
  if (state.mode === 'PLAYING') {
    replayRecorder.update(dt, state.players, state.camera);
  }

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
