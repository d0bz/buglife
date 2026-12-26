import { ACTS } from './config.js';
import { createEnemy } from './enemies.js';

export const GROUND_Y = 600;

function makeFood(x, y, kind = 'leaf', value = 1) {
  return {
    id: `${kind}_${Math.round(x)}_${Math.round(y)}`,
    x,
    y,
    baseY: y,
    kind, // 'leaf' | 'berry' | 'nectar' | 'jelly' | 'pollen' | 'dew' | 'bud' | 'heart'
    value,
    collected: false,
    bobOffset: Math.random() * Math.PI * 2,
  };
}

function makeFlower(x, y, color = '#ff6b9d') {
  return {
    x,
    y,
    color,
    bloomed: false,
    bloomProgress: 0,
  };
}

function makeCheckpoint(x, y, label) {
  return {
    x,
    y,
    label,
    activated: false,
  };
}

function makeShrine(x, y, minPhase, label) {
  return {
    x,
    y,
    minPhase,
    label,
    usedBy: new Set(),
  };
}

function makePod(x, y, kind = 'pollenPod') {
  return {
    x,
    y,
    w: 44,
    h: 44,
    kind,
    broken: false,
  };
}

export function buildLevel(actIndex, difficulty = null) {
  const act = ACTS[actIndex];
  const level = {
    actIndex,
    act,
    length: act.levelLength,
    groundY: GROUND_Y,
    solids: [],       // solid ground blocks {x,y,w,h,style}
    platforms: [],    // one-way platforms {x,y,w,h,style}
    bouncers: [],     // bounce mushrooms / wax / ferns {x,y,w,h,power,style,squash}
    updrafts: [],     // wind columns {x,y,w,h,strength}
    foods: [],
    flowers: [],      // interactive pollinate/gust flowers
    pods: [],         // breakable pods
    checkpoints: [],
    shrines: [],      // metamorphosis milestones
    enemies: [],
    enemyShots: [],
    burrows: [],      // organic Mario-style secret portal entrances & exits
    secretRoom: null, // isolated underground/canopy bonus chamber { minX, maxX, title, style }
    decor: [],        // background/foreground trees, mushrooms, flowers, hives
    goal: { x: act.levelLength - 260, y: GROUND_Y - 120, w: 120, h: 120, reached: false, title: '' },
    spawn: { x: 140, y: GROUND_Y },
    wind: { active: false, timer: 4, strength: 0, warning: 0 },
    owl: { active: false, timer: 6, state: 'idle', scanX: 0, scanDir: 1, beamW: 190 },
    boss: null,
  };

  if (actIndex === 0) populateButterflyAct(level);
  else if (actIndex === 1) populateBeeAct(level);
  else if (actIndex === 2) populateBranchAct(level);
  else if (actIndex === 3) populateFrogAct(level);
  else if (actIndex === 4) populateLadybugAct(level);
  else if (actIndex === 5) populateSpiderAct(level);
  else if (actIndex === 6) populateMosquitoAct(level);
  else if (actIndex === 7) populateBirdAct(level);
  else if (actIndex === 8) populateScorpionAct(level);
  else if (actIndex === 9) populateSnailAct(level);
  else if (actIndex === 10) populateGrasshopperAct(level);
  else populateDragonflyAct(level);

  // 1. Add distinct architectural variations, hidden +3pt treasures & Living Secret Burrow Bonus Chamber!
  enrichLevelArchitectureAndSecrets(level);

  // 2. Apply noticeable adaptive difficulty: boss HP scaling + extra dynamic patrols!
  if (difficulty) {
    if (level.boss) {
      const adjusted = Math.max(3, Math.min(9, level.boss.maxHp + difficulty.bossHpBonus));
      level.boss.hp = adjusted;
      level.boss.maxHp = adjusted;
    }
    spawnAdaptiveExtraPatrols(level, difficulty.extraEnemiesCount);
  }

  return level;
}

function enrichLevelArchitectureAndSecrets(level) {
  const G = GROUND_Y;
  const id = level.act.id;

  // --- Distinct Level Layouts & Hidden Secret Stashes ---
  const highSkyActs = new Set(['bird', 'dragonfly', 'spider']);
  const ridgeActs = new Set(['bee', 'branch', 'scorpion', 'grasshopper']);
  const marshActs = new Set(['frog', 'mosquito']);

  if (highSkyActs.has(id)) {
    // High multi-tier sky islands with hidden golden treasures way up in the clouds!
    const style = id === 'bird' ? 'cloud' : id === 'spider' ? 'webBridge' : 'crystalRock';
    level.platforms.push(
      { x: 1120, y: G - 340, w: 170, h: 20, style },
      { x: 2680, y: G - 375, w: 190, h: 20, style },
      { x: 4040, y: G - 395, w: 180, h: 20, style }
    );
    level.updrafts.push({ x: 2540, y: G - 490, w: 110, h: 490, strength: 940 });
    level.foods.push(
      makeFood(1205, G - 385, 'goldenDrop', 3),
      makeFood(2775, G - 420, 'goldenDrop', 3),
      makeFood(4130, G - 440, 'goldenDrop', 3)
    );
  } else if (ridgeActs.has(id)) {
    // Elevated canyon ridges / stepped cliff ledges with secret treasures tucked high & low!
    const style = id === 'bee' ? 'wax' : id === 'scorpion' ? 'sandstone' : id === 'grasshopper' ? 'wheat' : 'branch';
    level.solids.push(
      { x: 1620, y: G - 78, w: 220, h: 78, style },
      { x: 3060, y: G - 92, w: 240, h: 92, style }
    );
    level.platforms.push(
      { x: 1650, y: G - 285, w: 150, h: 20, style },
      { x: 3670, y: G - 195, w: 135, h: 20, style },
      { x: 3820, y: G - 285, w: 165, h: 20, style }
    );
    level.foods.push(
      makeFood(1725, G - 325, 'goldenDrop', 3),
      makeFood(3180, G - 132, 'goldenDrop', 3),
      makeFood(3900, G - 325, 'goldenDrop', 3)
    );
  } else if (marshActs.has(id)) {
    // Stepping-stone spring bounce chains with hidden treasures right at the bounce apex!
    level.bouncers.push(
      { x: 1820, y: G - 34, w: 66, h: 34, power: 830, style: 'lotusPad', squash: 0 },
      { x: 3260, y: G - 34, w: 66, h: 34, power: 840, style: 'lotusPad', squash: 0 },
      { x: 4445, y: G - 34, w: 66, h: 34, power: 830, style: 'lotusPad', squash: 0 }
    );
    level.foods.push(
      makeFood(1853, G - 275, 'goldenDrop', 3),
      makeFood(3293, G - 285, 'goldenDrop', 3),
      makeFood(4478, G - 275, 'goldenDrop', 3)
    );
  } else if (id === 'snail') {
    // Gentle Mossy Snail Terraces (comfortable <=85px vertical steps for non-flying Snail!)
    level.platforms.push(
      { x: 825, y: G - 190, w: 130, h: 20, style: 'leaf' },
      { x: 950, y: G - 260, w: 155, h: 20, style: 'leaf' },
      { x: 2820, y: G - 295, w: 165, h: 20, style: 'leaf' },
      { x: 4215, y: G - 210, w: 135, h: 20, style: 'leaf' },
      { x: 4335, y: G - 280, w: 160, h: 20, style: 'leaf' }
    );
    level.foods.push(
      makeFood(1025, G - 300, 'goldenDrop', 3),
      makeFood(2900, G - 335, 'goldenDrop', 3),
      makeFood(4415, G - 320, 'goldenDrop', 3)
    );
  } else {
    // Cozy Secret Canopy Alcoves (Butterfly, Ladybug)
    const style = id === 'ladybug' ? 'roseLeaf' : 'leaf';
    level.platforms.push(
      { x: 830, y: G - 215, w: 120, h: 20, style },
      { x: 940, y: G - 295, w: 155, h: 20, style },
      { x: 2820, y: G - 335, w: 165, h: 20, style },
      { x: 4320, y: G - 345, w: 160, h: 20, style }
    );
    level.foods.push(
      makeFood(1015, G - 335, 'goldenDrop', 3),
      makeFood(2900, G - 375, 'goldenDrop', 3),
      makeFood(4400, G - 385, 'goldenDrop', 3)
    );
  }

  // --- Original Nature-Themed "Secret Burrow" (Super Mario Warp-Pipe Alternative!) ---
  const burrowMeta = {
    butterfly: { style: 'treeKnot', label: 'Hollow Oak Knot', chamber: 'Sunlit Root Vault' },
    bee: { style: 'honeyVault', label: 'Royal Honey Cell', chamber: 'Golden Honeycomb Vault' },
    branch: { style: 'treeKnot', label: 'Ancient Bark Hollow', chamber: 'Heartwood Sanctuary' },
    frog: { style: 'lotusWhirl', label: 'Lotus Whirlpool', chamber: 'Crystal Pond Grotto' },
    ladybug: { style: 'roseArch', label: 'Rose-Thorn Arch', chamber: 'Secret Petal Bower' },
    spider: { style: 'silkTunnel', label: 'Silver Silk Funnel', chamber: 'Dewdrop Silk Cavern' },
    mosquito: { style: 'lotusWhirl', label: 'Lantern Reed Hollow', chamber: 'Misty Firefly Hollow' },
    bird: { style: 'treeKnot', label: 'Cloud Pine Nest-Hole', chamber: 'Sky Feather Roost' },
    scorpion: { style: 'sandBurrow', label: 'Amber Sand Burrow', chamber: 'Hidden Oasis Cavern' },
    snail: { style: 'mossGrotto', label: 'Mossy Shell Grotto', chamber: 'Raindrop Crystal Cave' },
    grasshopper: { style: 'treeKnot', label: 'Harvest Hay Burrow', chamber: 'Golden Grain Den' },
    dragonfly: { style: 'lotusWhirl', label: 'Waterfall Mist Portal', chamber: 'Prism Waterfall Cavern' },
  }[id] || { style: 'treeKnot', label: 'Secret Hollow', chamber: 'Hidden Sanctuary' };

  // Pick a reachable mid-level platform for the Secret Burrow entrance!
  const midPlats = level.platforms.filter((p) => p.x >= 1650 && p.x <= 2850 && p.y >= G - 260);
  const hostPlat = midPlats[0] || { x: 2050, y: G - 135, w: 165 };
  const entX = hostPlat.x + hostPlat.w * 0.5 - 32;
  const entY = hostPlat.y - 54;

  // Build isolated Secret Bonus Chamber past the end of the main level!
  const roomMinX = level.length + 520;
  const roomW = 1080;
  const roomMaxX = roomMinX + roomW;
  const chamberStyle = level.solids[0]?.style || 'meadow';

  level.secretRoom = {
    minX: roomMinX,
    maxX: roomMaxX,
    title: burrowMeta.chamber,
    style: burrowMeta.style,
  };

  // Secret chamber solid floor + walls + bonus platforms & bouncers (reachable by all bugs incl. Snail!)
  level.solids.push({ x: roomMinX - 40, y: G, w: roomW + 80, h: 160, style: chamberStyle });
  const pStyle = level.platforms[0]?.style || 'leaf';
  level.platforms.push(
    { x: roomMinX + 190, y: G - 98, w: 200, h: 20, style: pStyle },
    { x: roomMinX + 450, y: G - 188, w: 230, h: 20, style: pStyle },
    { x: roomMinX + 730, y: G - 98, w: 190, h: 20, style: pStyle }
  );
  level.bouncers.push(
    { x: roomMinX + 110, y: G - 34, w: 64, h: 34, power: 760, style: 'mushroom', squash: 0 },
    { x: roomMinX + 695, y: G - 34, w: 64, h: 34, power: 760, style: 'mushroom', squash: 0 }
  );

  // Rich stash of hidden +3 pt Golden Treasures + Heart + Secret Blossom inside!
  level.foods.push(
    makeFood(roomMinX + 240, G - 142, 'goldenDrop', 3),
    makeFood(roomMinX + 330, G - 142, 'goldenDrop', 3),
    makeFood(roomMinX + 510, G - 235, 'goldenDrop', 3),
    makeFood(roomMinX + 565, G - 258, 'goldenDrop', 3),
    makeFood(roomMinX + 620, G - 235, 'goldenDrop', 3),
    makeFood(roomMinX + 820, G - 142, 'goldenDrop', 3),
    makeFood(roomMinX + 565, G - 305, 'heart', 1)
  );
  level.flowers.push(makeFlower(roomMinX + 565, G, '#ffe066'));

  // Return directly out of the exact same portal where the players entered!
  const returnX = entX + 14;
  const returnY = hostPlat.y - 4;

  level.burrows.push(
    {
      id: 'enter_secret',
      x: entX,
      y: entY,
      w: 64,
      h: 54,
      style: burrowMeta.style,
      label: burrowMeta.label,
      isExit: false,
      destX: roomMinX + 90,
      destY: G - 60,
      used: false,
    },
    {
      id: 'exit_secret',
      x: roomMaxX - 130,
      y: G - 68,
      w: 68,
      h: 68,
      style: burrowMeta.style,
      label: 'Return to Garden',
      isExit: true,
      destX: returnX,
      destY: returnY,
      used: false,
    }
  );
}

function spawnAdaptiveExtraPatrols(level, extraCount) {
  if (!extraCount || extraCount <= 0) return;
  const G = GROUND_Y;
  const actPools = {
    butterfly: ['wasp', 'beetle', 'sparrow'],
    bee: ['hornet', 'mite', 'wasp'],
    branch: ['frog', 'mantis', 'sparrow'],
    frog: ['dragonfly', 'heron', 'beetle'],
    ladybug: ['ant', 'wasp', 'gardenSpider'],
    spider: ['bat', 'wasp', 'beetle'],
    mosquito: ['dragonfly', 'bat', 'frog'],
    bird: ['crow', 'hawk', 'wasp'],
    scorpion: ['desertBeetle', 'sandViper', 'hawk'],
    snail: ['frog', 'crow', 'beetle'],
    grasshopper: ['mantis', 'sparrow', 'beetle'],
    dragonfly: ['wasp', 'heron', 'hawk'],
  };
  const pool = actPools[level.act.id] || ['wasp', 'beetle'];

  for (let i = 0; i < extraCount; i++) {
    const type = pool[i % pool.length];
    const frac = 0.22 + ((i + 0.5) / (extraCount + 0.5)) * 0.62;
    const x = Math.round(level.length * frac);
    const isFlying = ['wasp', 'hornet', 'sparrow', 'dragonfly', 'heron', 'bat', 'crow', 'hawk'].includes(type);
    if (isFlying) {
      const y = G - 190 - (i % 3) * 65;
      level.enemies.push(createEnemy(type, x, y, Math.max(450, x - 260), Math.min(level.length - 500, x + 260)));
    } else {
      // Snap ground patrol safely onto a solid segment
      const solid = level.solids.find((s) => s.x < level.length && s.x + 80 <= x && s.x + s.w - 80 >= x);
      if (solid) {
        level.enemies.push(createEnemy(type, x, solid.y, solid.x + 40, solid.x + solid.w - 40));
      } else {
        level.enemies.push(createEnemy('wasp', x, G - 220, Math.max(450, x - 220), Math.min(level.length - 500, x + 220)));
      }
    }
  }
}

// =====================================================================
// ACT I: BUTTERFLY — Sunlit Meadow -> Chrysalis Glade -> Blossom Canopy
// =====================================================================
function populateButterflyAct(level) {
  const G = GROUND_Y;

  // Ground segments with scenic stream gaps
  const groundSegments = [
    [0, 1180],
    [1310, 950],
    [2390, 920],
    [3520, 760],
    [4520, 620],
    [5320, 780],
  ];
  for (const [x, w] of groundSegments) {
    level.solids.push({ x, y: G, w, h: 160, style: 'meadow' });
  }

  // Leaf & stem platforms (Mario-style jumping arcs)
  const plats = [
    [480, G - 95, 160, 'leaf'],
    [720, G - 175, 160, 'leaf'],
    [980, G - 115, 140, 'leaf'],
    [1190, G - 85, 110, 'leaf'], // bridge over stream 1
    [1520, G - 110, 170, 'leaf'],
    [1760, G - 205, 170, 'leaf'],
    [2030, G - 135, 160, 'leaf'],
    [2275, G - 95, 115, 'leaf'], // bridge over stream 2
    [2620, G - 125, 180, 'branch'],
    [2900, G - 220, 180, 'leaf'],
    [3190, G - 150, 170, 'leaf'],
    [3360, G - 230, 140, 'leaf'],
    [3640, G - 140, 170, 'leaf'],
    [3920, G - 260, 180, 'leaf'],
    [4220, G - 190, 160, 'leaf'],
    [4400, G - 280, 140, 'leaf'],
    [4680, G - 160, 170, 'leaf'],
    [4950, G - 285, 190, 'leaf'],
    [5180, G - 190, 140, 'leaf'],
    [5440, G - 130, 160, 'leaf'],
  ];
  for (const [x, y, w, style] of plats) {
    level.platforms.push({ x, y, w, h: 20, style });
  }

  // Bouncy mushrooms
  const bouncers = [
    [660, G - 34, 680],
    [1440, G - 34, 710],
    [2190, G - 34, 700],
    [2820, G - 34, 730],
    [3600, G - 34, 740],
    [4620, G - 34, 760],
  ];
  for (const [x, y, power] of bouncers) {
    level.bouncers.push({ x, y, w: 62, h: 34, power, style: 'mushroom', squash: 0 });
  }

  // Updrafts for butterfly fluttering
  level.updrafts.push(
    { x: 3320, y: G - 430, w: 120, h: 430, strength: 880 },
    { x: 4290, y: G - 470, w: 140, h: 470, strength: 920 },
    { x: 5130, y: G - 470, w: 145, h: 470, strength: 940 }
  );

  // Checkpoints
  level.checkpoints.push(
    makeCheckpoint(1380, G, 'Clover Meadow'),
    makeCheckpoint(2520, G, 'Chrysalis Glade'),
    makeCheckpoint(3760, G, 'Sunbeam Canopy'),
    makeCheckpoint(4780, G, 'Blossom Ridge')
  );

  // Metamorphosis shrines (guarantees progression)
  level.shrines.push(
    makeShrine(2480, G, 2, 'Chrysalis Branch'),
    makeShrine(3150, G, 3, 'Butterfly Emergence')
  );

  // Food trail (Leaves & Berries for Caterpillar, Nectar for Butterfly)
  const leafSpots = [
    [340, G - 38, 'leaf'], [410, G - 38, 'leaf'], [540, G - 135, 'leaf'],
    [770, G - 215, 'berry'], [830, G - 215, 'leaf'], [1040, G - 155, 'leaf'],
    [1240, G - 130, 'berry'], [1580, G - 150, 'leaf'], [1650, G - 150, 'leaf'],
    [1820, G - 245, 'berry'], [1880, G - 245, 'leaf'], [2090, G - 175, 'leaf'],
    [2320, G - 135, 'berry'],
    // Nectar rings in sky for Butterfly
    [2700, G - 170, 'nectar'], [2980, G - 270, 'nectar'], [3260, G - 210, 'nectar'],
    [3410, G - 330, 'nectar'], [3480, G - 370, 'nectar'], [3720, G - 190, 'nectar'],
    [3990, G - 310, 'nectar'], [4060, G - 310, 'nectar'], [4350, G - 370, 'nectar'],
    [4450, G - 400, 'nectar'], [4740, G - 210, 'nectar'], [5020, G - 335, 'nectar'],
    [5200, G - 360, 'nectar'], [5500, G - 180, 'nectar'],
    // Bonus hearts
    [1850, G - 320, 'heart'], [4030, G - 380, 'heart'],
  ];
  for (const [x, y, kind] of leafSpots) {
    level.foods.push(makeFood(x, y, kind, kind === 'berry' ? 2 : 1));
  }

  // Interactive giant flowers (Wing Gust or touch blooms them for bonus nectar!)
  const flowerSpots = [
    [2680, G, '#ff6b9d'],
    [3100, G, '#ffbe0b'],
    [3860, G, '#ff6b9d'],
    [4180, G, '#8338ec'],
    [4860, G, '#ff9f1c'],
    [5460, G, '#ff6b9d'],
  ];
  for (const [x, y, color] of flowerSpots) {
    level.flowers.push(makeFlower(x, y, color));
  }

  // Breakable berry pods
  level.pods.push(
    makePod(920, G - 44, 'berryPod'),
    makePod(1960, G - 44, 'berryPod'),
    makePod(3690, G - 44, 'pollenPod'),
    makePod(4920, G - 44, 'pollenPod')
  );

  // Enemies
  level.enemies.push(
    createEnemy('beetle', 820, G, 700, 1080),
    createEnemy('beetle', 1650, G, 1460, 1950),
    createEnemy('aphid', 1800, G - 205, 1765, 1920),
    createEnemy('acorn', 2150, G - 24, 1920, 2240),
    createEnemy('wasp', 2980, G - 260, 2760, 3260),
    createEnemy('sparrow', 3560, G - 360, 3250, 4050),
    createEnemy('wasp', 4150, G - 230, 3920, 4460),
    createEnemy('sparrow', 4880, G - 380, 4560, 5260),
    createEnemy('wasp', 5380, G - 210, 5220, 5580)
  );

  // Goal: Golden Elder Blossom
  level.goal = {
    x: level.length - 300,
    y: G - 150,
    w: 140,
    h: 150,
    reached: false,
    title: 'Golden Elder Blossom',
    kind: 'elderBlossom',
  };

  // Scenic decor
  for (let x = 80; x < level.length; x += 220) {
    level.decor.push({
      x: x + Math.random() * 90,
      y: G,
      kind: Math.random() < 0.5 ? 'giantFlower' : 'fern',
      scale: 0.75 + Math.random() * 0.7,
      hue: Math.floor(Math.random() * 360),
    });
  }
}

// =====================================================================
// ACT II: HONEYBEE — Warm Hive Nursery -> Wildflower Valley -> Great Hive
// =====================================================================
function populateBeeAct(level) {
  const G = GROUND_Y;

  const groundSegments = [
    [0, 1280],
    [1420, 1020],
    [2590, 940],
    [3720, 820],
    [4740, 1460], // Wide arena at end for Giant Hornet Scout + Great Hive!
  ];
  for (const [x, w] of groundSegments) {
    level.solids.push({ x, y: G, w, h: 160, style: 'hive' });
  }

  const plats = [
    [420, G - 95, 160, 'wax'],
    [680, G - 175, 170, 'wax'],
    [960, G - 120, 160, 'wax'],
    [1260, G - 95, 150, 'wax'],
    [1600, G - 140, 170, 'wax'],
    [1880, G - 230, 180, 'leaf'],
    [2180, G - 150, 170, 'leaf'],
    [2440, G - 105, 150, 'wax'],
    [2760, G - 165, 170, 'leaf'],
    [3060, G - 265, 180, 'leaf'],
    [3360, G - 180, 170, 'wax'],
    [3560, G - 240, 150, 'wax'],
    [3880, G - 160, 180, 'leaf'],
    [4180, G - 280, 180, 'wax'],
    [4480, G - 190, 170, 'wax'],
    [4960, G - 155, 180, 'wax'],
    [5260, G - 245, 190, 'wax'],
    [5540, G - 155, 170, 'wax'],
  ];
  for (const [x, y, w, style] of plats) {
    level.platforms.push({ x, y, w, h: 22, style });
  }

  // Elastic wax bouncers
  const bouncers = [
    [600, G - 34, 700],
    [1520, G - 34, 730],
    [2680, G - 34, 730],
    [3810, G - 34, 750],
    [4860, G - 34, 750],
  ];
  for (const [x, y, power] of bouncers) {
    level.bouncers.push({ x, y, w: 64, h: 34, power, style: 'waxPad', squash: 0 });
  }

  level.updrafts.push(
    { x: 2450, y: G - 420, w: 120, h: 420, strength: 840 },
    { x: 3560, y: G - 450, w: 130, h: 450, strength: 880 },
    { x: 4580, y: G - 450, w: 130, h: 450, strength: 900 }
  );

  level.checkpoints.push(
    makeCheckpoint(1480, G, 'Wax Nursery'),
    makeCheckpoint(2650, G, 'Clover Meadow'),
    makeCheckpoint(3820, G, 'Golden Orchard'),
    makeCheckpoint(4800, G, 'Great Hive Gate')
  );

  level.shrines.push(
    makeShrine(1920, G, 2, 'Forager Wing-Bloom'),
    makeShrine(4020, G, 3, 'Elder Guardian Crown')
  );

  const foodSpots = [
    [320, G - 38, 'jelly'], [480, G - 135, 'jelly'], [740, G - 215, 'jelly'],
    [820, G - 215, 'jelly'], [1030, G - 160, 'jelly'], [1320, G - 140, 'jelly'],
    [1680, G - 180, 'jelly'], [1950, G - 275, 'pollen'], [2010, G - 275, 'pollen'],
    [2250, G - 195, 'pollen'], [2500, G - 260, 'pollen'], [2830, G - 215, 'pollen'],
    [3130, G - 315, 'pollen'], [3200, G - 315, 'pollen'], [3430, G - 230, 'pollen'],
    [3620, G - 330, 'pollen'], [3950, G - 210, 'pollen'], [4250, G - 330, 'pollen'],
    [4320, G - 330, 'pollen'], [4540, G - 240, 'pollen'], [5040, G - 210, 'pollen'],
    [5340, G - 300, 'pollen'], [5600, G - 210, 'pollen'],
    [2200, G - 330, 'heart'], [4260, G - 400, 'heart'], [5340, G - 375, 'heart'],
  ];
  for (const [x, y, kind] of foodSpots) {
    level.foods.push(makeFood(x, y, kind, kind === 'jelly' ? 1 : 1));
  }

  // Wildflowers to pollinate!
  const flowers = [
    [2120, G, '#ffd166'],
    [2860, G, '#ff6b9d'],
    [3260, G, '#f77f00'],
    [3920, G, '#ffbe0b'],
    [4380, G, '#e056fd'],
    [5080, G, '#ffd166'],
  ];
  for (const [x, y, color] of flowers) {
    level.flowers.push(makeFlower(x, y, color));
  }

  // Breakable pollen pods (smash with Buzz Dash!)
  level.pods.push(
    makePod(1120, G - 44, 'pollenPod'),
    makePod(2320, G - 44, 'pollenPod'),
    makePod(3000, G - 44, 'pollenPod'),
    makePod(4100, G - 44, 'pollenPod'),
    makePod(5140, G - 44, 'pollenPod')
  );

  level.enemies.push(
    createEnemy('mite', 860, G, 700, 1140),
    createEnemy('mite', 1760, G, 1540, 2080),
    createEnemy('wasp', 2380, G - 220, 2140, 2660),
    createEnemy('hornet', 3100, G - 230, 2820, 3440),
    createEnemy('mite', 3960, G, 3760, 4280),
    createEnemy('hornet', 4320, G - 250, 4050, 4640)
  );

  // Mini-Boss at Great Hive Gate: Giant Hornet Scout!
  level.boss = createEnemy('giantHornet', 5420, G - 210, 4920, 5780);
  level.enemies.push(level.boss);

  level.goal = {
    x: level.length - 280,
    y: G - 170,
    w: 150,
    h: 170,
    reached: false,
    title: 'Sunset Great Hive',
    kind: 'greatHive',
  };

  for (let x = 100; x < level.length; x += 240) {
    level.decor.push({
      x: x + Math.random() * 80,
      y: G,
      kind: Math.random() < 0.45 ? 'honeycomb' : 'sunflower',
      scale: 0.8 + Math.random() * 0.6,
      hue: 40 + Math.floor(Math.random() * 30),
    });
  }
}

// =====================================================================
// ACT III: BRANCH INSECT — Mossy Floor -> Redwood Twigs -> Moonlit Crown
// =====================================================================
function populateBranchAct(level) {
  const G = GROUND_Y;

  const groundSegments = [
    [0, 1260],
    [1400, 1080],
    [2640, 1020],
    [3820, 960],
    [4960, 1440],
  ];
  for (const [x, w] of groundSegments) {
    level.solids.push({ x, y: G, w, h: 160, style: 'redwood' });
  }

  const plats = [
    [440, G - 100, 170, 'branch'],
    [710, G - 190, 175, 'branch'],
    [1000, G - 130, 165, 'branch'],
    [1250, G - 95, 155, 'branch'],
    [1580, G - 140, 180, 'branch'],
    [1860, G - 245, 190, 'branch'],
    [2160, G - 165, 170, 'branch'],
    [2470, G - 115, 165, 'branch'],
    [2800, G - 155, 185, 'branch'],
    [3100, G - 265, 195, 'branch'],
    [3400, G - 180, 180, 'branch'],
    [3650, G - 230, 165, 'branch'],
    [3960, G - 155, 185, 'branch'],
    [4260, G - 275, 195, 'branch'],
    [4580, G - 190, 180, 'branch'],
    [4810, G - 250, 165, 'branch'],
    [5140, G - 165, 190, 'branch'],
    [5440, G - 275, 200, 'branch'],
    [5740, G - 165, 180, 'branch'],
  ];
  for (const [x, y, w, style] of plats) {
    level.platforms.push({ x, y, w, h: 20, style });
  }

  // Springy mossy ferns
  const bouncers = [
    [620, G - 34, 740],
    [1500, G - 34, 750],
    [2720, G - 34, 760],
    [3900, G - 34, 770],
    [5060, G - 34, 780],
  ];
  for (const [x, y, power] of bouncers) {
    level.bouncers.push({ x, y, w: 64, h: 34, power, style: 'fernPad', squash: 0 });
  }

  level.updrafts.push(
    { x: 3650, y: G - 450, w: 120, h: 450, strength: 850 },
    { x: 4780, y: G - 470, w: 140, h: 470, strength: 900 }
  );

  level.checkpoints.push(
    makeCheckpoint(1480, G, 'Mossy Roots'),
    makeCheckpoint(2710, G, 'Whispering Boughs'),
    makeCheckpoint(3880, G, 'Owl Watch Ridge'),
    makeCheckpoint(5020, G, 'Moonlit Canopy')
  );

  level.shrines.push(
    makeShrine(2150, G, 2, 'Molting Branch'),
    makeShrine(4120, G, 3, 'Leaf-Wing Crown')
  );

  const foodSpots = [
    [330, G - 38, 'dew'], [500, G - 140, 'dew'], [780, G - 235, 'bud'],
    [840, G - 235, 'dew'], [1070, G - 170, 'dew'], [1320, G - 140, 'bud'],
    [1650, G - 185, 'dew'], [1930, G - 290, 'bud'], [2000, G - 290, 'dew'],
    [2230, G - 210, 'dew'], [2540, G - 160, 'bud'], [2880, G - 200, 'dew'],
    [3180, G - 310, 'bud'], [3240, G - 310, 'dew'], [3470, G - 225, 'dew'],
    [3720, G - 280, 'bud'], [4040, G - 200, 'dew'], [4340, G - 320, 'bud'],
    [4410, G - 320, 'dew'], [4650, G - 235, 'dew'], [4880, G - 300, 'bud'],
    [5220, G - 210, 'dew'], [5520, G - 320, 'bud'], [5800, G - 210, 'dew'],
    [1960, G - 360, 'heart'], [4360, G - 390, 'heart'], [5540, G - 390, 'heart'],
  ];
  for (const [x, y, kind] of foodSpots) {
    level.foods.push(makeFood(x, y, kind, kind === 'bud' ? 2 : 1));
  }

  // Glowing forest lanterns/blossoms
  const flowers = [
    [1820, G, '#7bf1a8'],
    [2940, G, '#62f5ff'],
    [4160, G, '#a8e6cf'],
    [5320, G, '#c084fc'],
  ];
  for (const [x, y, color] of flowers) {
    level.flowers.push(makeFlower(x, y, color));
  }

  level.pods.push(
    makePod(950, G - 44, 'pinecone'),
    makePod(2350, G - 44, 'pinecone'),
    makePod(3520, G - 44, 'pinecone'),
    makePod(4680, G - 44, 'pinecone')
  );

  // Predators that react to Stick Camouflage!
  level.enemies.push(
    createEnemy('frog', 940, G, 760, 1180),
    createEnemy('frog', 1780, G, 1560, 2120),
    createEnemy('mantis', 2980, G, 2760, 3440),
    createEnemy('frog', 4160, G, 3920, 4560),
    createEnemy('mantis', 5240, G, 5040, 5660),
    createEnemy('sparrow', 4620, G - 360, 4240, 5120)
  );

  // Wind & Night Owl Gaze active in Act 3!
  level.wind = { active: true, timer: 5.5, strength: 0, warning: 0 };
  level.owl = { active: true, timer: 8.0, state: 'idle', scanX: 0, scanDir: 1, beamW: 185 };

  level.goal = {
    x: level.length - 300,
    y: G - 180,
    w: 160,
    h: 180,
    reached: false,
    title: 'Moonlit Heart-Tree',
    kind: 'heartTree',
  };

  for (let x = 90; x < level.length; x += 220) {
    level.decor.push({
      x: x + Math.random() * 90,
      y: G,
      kind: Math.random() < 0.55 ? 'redwood' : 'glowMushroom',
      scale: 0.8 + Math.random() * 0.7,
      hue: 160 + Math.floor(Math.random() * 60),
    });
  }
}

// =====================================================================
// ACT IV: TREE FROG — Lotus Pond & Lilypad Marsh
// =====================================================================
function populateFrogAct(level) {
  const G = GROUND_Y;

  // Pond banks separated by shimmering lotus water stretches
  const groundSegments = [
    [0, 1020],
    [1220, 880],
    [2320, 860],
    [3400, 840],
    [4460, 940],
  ];
  for (const [x, w] of groundSegments) {
    level.solids.push({ x, y: G, w, h: 160, style: 'marsh' });
  }

  // Floating lilypads & reeds!
  const plats = [
    [430, G - 95, 155, 'lilypad'],
    [680, G - 185, 160, 'lilypad'],
    [940, G - 115, 130, 'lilypad'],
    [1060, G - 65, 145, 'lilypad'], // water bridge 1
    [1420, G - 125, 165, 'lilypad'],
    [1700, G - 235, 175, 'lilypad'],
    [1980, G - 145, 155, 'lilypad'],
    [2140, G - 70, 160, 'lilypad'], // water bridge 2
    [2520, G - 135, 165, 'lilypad'],
    [2820, G - 255, 175, 'lilypad'],
    [3100, G - 165, 155, 'lilypad'],
    [3230, G - 75, 155, 'lilypad'], // water bridge 3
    [3600, G - 150, 170, 'lilypad'],
    [3880, G - 275, 180, 'lilypad'],
    [4160, G - 175, 160, 'lilypad'],
    [4290, G - 75, 155, 'lilypad'], // water bridge 4
    [4640, G - 150, 170, 'lilypad'],
    [4920, G - 245, 175, 'lilypad'],
  ];
  for (const [x, y, w, style] of plats) {
    level.platforms.push({ x, y, w, h: 20, style });
  }

  // Bouncy lotus pads!
  const bouncers = [
    [600, G - 34, 760],
    [1340, G - 34, 780],
    [2440, G - 34, 800],
    [3520, G - 34, 810],
    [4560, G - 34, 820],
  ];
  for (const [x, y, power] of bouncers) {
    level.bouncers.push({ x, y, w: 66, h: 34, power, style: 'lotusPad', squash: 0 });
  }

  level.checkpoints.push(
    makeCheckpoint(1290, G, 'Tadpole Shallows'),
    makeCheckpoint(2390, G, 'Lilypad Lagoon'),
    makeCheckpoint(3470, G, 'Firefly Reeds'),
    makeCheckpoint(4530, G, 'Lotus Sanctuary')
  );

  level.shrines.push(
    makeShrine(1920, G, 2, 'Spring-Leg Lotus'),
    makeShrine(3540, G, 3, 'Emerald Crown')
  );

  // Pond algae, juicy gnats/flies & dew
  const foodSpots = [
    [310, G - 38, 'algae'], [480, G - 140, 'algae'], [740, G - 230, 'fly'],
    [810, G - 230, 'algae'], [1120, G - 115, 'fly'], [1490, G - 175, 'algae'],
    [1760, G - 285, 'fly'], [1840, G - 285, 'fly'], [2050, G - 195, 'algae'],
    [2210, G - 130, 'fly'], [2590, G - 185, 'fly'], [2890, G - 305, 'fly'],
    [2960, G - 305, 'fly'], [3160, G - 215, 'algae'], [3300, G - 145, 'fly'],
    [3670, G - 200, 'fly'], [3950, G - 325, 'fly'], [4020, G - 325, 'fly'],
    [4220, G - 225, 'fly'], [4360, G - 140, 'fly'], [4710, G - 200, 'fly'],
    [4990, G - 295, 'fly'],
    [1800, G - 355, 'heart'], [3990, G - 395, 'heart'],
  ];
  for (const [x, y, kind] of foodSpots) {
    level.foods.push(makeFood(x, y, kind, kind === 'fly' ? 1 : 1));
  }

  // Pink water lotuses to bloom!
  const flowers = [
    [1580, G, '#ff8fab'],
    [2680, G, '#ffb3c6'],
    [3760, G, '#ff8fab'],
    [4740, G, '#ffd166'],
  ];
  for (const [x, y, color] of flowers) {
    level.flowers.push(makeFlower(x, y, color));
  }

  level.pods.push(
    makePod(860, G - 44, 'bubblePod'),
    makePod(1880, G - 44, 'bubblePod'),
    makePod(3020, G - 44, 'bubblePod'),
    makePod(4100, G - 44, 'bubblePod')
  );

  level.enemies.push(
    createEnemy('beetle', 760, G, 620, 980),
    createEnemy('dragonfly', 1660, G - 210, 1380, 2040),
    createEnemy('beetle', 2620, G, 2380, 2940),
    createEnemy('heron', 2980, G - 340, 2560, 3440),
    createEnemy('dragonfly', 3820, G - 240, 3520, 4180),
    createEnemy('heron', 4680, G - 350, 4460, 5120)
  );

  level.goal = {
    x: level.length - 280,
    y: G - 160,
    w: 150,
    h: 160,
    reached: false,
    title: 'Great Golden Lotus',
    kind: 'goldenLotus',
  };

  for (let x = 80; x < level.length; x += 210) {
    level.decor.push({
      x: x + Math.random() * 80,
      y: G,
      kind: Math.random() < 0.55 ? 'cattail' : 'giantFlower',
      scale: 0.8 + Math.random() * 0.65,
      hue: 330 + Math.floor(Math.random() * 40),
    });
  }
}

// =====================================================================
// ACT V: LADYBUG — Sunlit Rose Garden & Berry Briars
// =====================================================================
function populateLadybugAct(level) {
  const G = GROUND_Y;

  const groundSegments = [
    [0, 1180],
    [1320, 960],
    [2440, 920],
    [3540, 880],
    [4600, 860],
  ];
  for (const [x, w] of groundSegments) {
    level.solids.push({ x, y: G, w, h: 160, style: 'meadow' });
  }

  const plats = [
    [450, G - 95, 160, 'roseLeaf'],
    [710, G - 180, 165, 'roseLeaf'],
    [980, G - 120, 150, 'roseLeaf'],
    [1190, G - 85, 125, 'roseLeaf'],
    [1520, G - 130, 170, 'roseLeaf'],
    [1800, G - 230, 175, 'roseLeaf'],
    [2080, G - 145, 160, 'roseLeaf'],
    [2290, G - 95, 145, 'roseLeaf'],
    [2640, G - 150, 175, 'roseLeaf'],
    [2940, G - 255, 180, 'roseLeaf'],
    [3220, G - 165, 165, 'roseLeaf'],
    [3390, G - 105, 145, 'roseLeaf'],
    [3740, G - 155, 175, 'roseLeaf'],
    [4040, G - 265, 180, 'roseLeaf'],
    [4320, G - 175, 165, 'roseLeaf'],
    [4450, G - 105, 145, 'roseLeaf'],
    [4780, G - 150, 170, 'roseLeaf'],
  ];
  for (const [x, y, w, style] of plats) {
    level.platforms.push({ x, y, w, h: 20, style });
  }

  const bouncers = [
    [620, G - 34, 700],
    [1440, G - 34, 720],
    [2560, G - 34, 740],
    [3660, G - 34, 750],
    [4680, G - 34, 750],
  ];
  for (const [x, y, power] of bouncers) {
    level.bouncers.push({ x, y, w: 62, h: 34, power, style: 'mushroom', squash: 0 });
  }

  level.updrafts.push(
    { x: 3360, y: G - 440, w: 120, h: 440, strength: 860 },
    { x: 4440, y: G - 450, w: 130, h: 450, strength: 880 }
  );

  level.checkpoints.push(
    makeCheckpoint(1390, G, 'Dewdrop Stem'),
    makeCheckpoint(2520, G, 'Spotted Pupa Arch'),
    makeCheckpoint(3610, G, 'Crimson Trellis'),
    makeCheckpoint(4660, G, 'Royal Rose Terrace')
  );

  level.shrines.push(
    makeShrine(2490, G, 2, 'Rose Pupa Leaf'),
    makeShrine(3050, G, 3, 'Seven-Spot Wing Bloom')
  );

  const foodSpots = [
    [320, G - 38, 'aphidTreat'], [400, G - 38, 'aphidTreat'], [510, G - 140, 'berry'],
    [770, G - 225, 'aphidTreat'], [840, G - 225, 'berry'], [1040, G - 165, 'aphidTreat'],
    [1250, G - 130, 'berry'], [1590, G - 175, 'aphidTreat'], [1870, G - 275, 'berry'],
    [1940, G - 275, 'aphidTreat'], [2140, G - 190, 'aphidTreat'], [2350, G - 140, 'berry'],
    [2710, G - 195, 'berry'], [3010, G - 305, 'nectar'], [3080, G - 305, 'nectar'],
    [3290, G - 210, 'berry'], [3440, G - 290, 'nectar'], [3810, G - 205, 'nectar'],
    [4110, G - 315, 'berry'], [4180, G - 315, 'nectar'], [4380, G - 225, 'nectar'],
    [4840, G - 195, 'nectar'],
    [1900, G - 345, 'heart'], [4140, G - 385, 'heart'],
  ];
  for (const [x, y, kind] of foodSpots) {
    level.foods.push(makeFood(x, y, kind, kind === 'berry' ? 2 : 1));
  }

  const flowers = [
    [1680, G, '#e63946'],
    [2780, G, '#ff4d6d'],
    [3880, G, '#ff758f'],
    [4760, G, '#e63946'],
  ];
  for (const [x, y, color] of flowers) {
    level.flowers.push(makeFlower(x, y, color));
  }

  level.pods.push(
    makePod(900, G - 44, 'berryPod'),
    makePod(2020, G - 44, 'berryPod'),
    makePod(3140, G - 44, 'berryPod'),
    makePod(4220, G - 44, 'berryPod')
  );

  level.enemies.push(
    createEnemy('aphid', 740, G, 600, 1040),
    createEnemy('ant', 1640, G, 1420, 2060),
    createEnemy('acorn', 2160, G - 24, 1900, 2240),
    createEnemy('ant', 2820, G, 2540, 3260),
    createEnemy('wasp', 3320, G - 230, 3060, 3640),
    createEnemy('gardenSpider', 3940, G, 3680, 4280),
    createEnemy('wasp', 4740, G - 220, 4560, 5020)
  );

  level.goal = {
    x: level.length - 280,
    y: G - 165,
    w: 150,
    h: 165,
    reached: false,
    title: 'Royal Rose Crown',
    kind: 'roseCrown',
  };

  for (let x = 90; x < level.length; x += 220) {
    level.decor.push({
      x: x + Math.random() * 80,
      y: G,
      kind: Math.random() < 0.6 ? 'roseBush' : 'fern',
      scale: 0.8 + Math.random() * 0.6,
      hue: 350,
    });
  }
}

// =====================================================================
// ACT VI: SPIDER — Moonlit Dew-Web Canopy
// =====================================================================
function populateSpiderAct(level) {
  const G = GROUND_Y;

  const groundSegments = [
    [0, 1140],
    [1300, 940],
    [2400, 920],
    [3500, 880],
    [4540, 1080], // Arena for Giant Twilight Wasp + Starlight Web!
  ];
  for (const [x, w] of groundSegments) {
    level.solids.push({ x, y: G, w, h: 160, style: 'webBark' });
  }

  const plats = [
    [440, G - 105, 165, 'webBridge'],
    [700, G - 200, 175, 'webBridge'],
    [980, G - 130, 155, 'webBridge'],
    [1160, G - 90, 135, 'webBridge'],
    [1500, G - 140, 175, 'webBridge'],
    [1790, G - 245, 185, 'webBridge'],
    [2080, G - 155, 165, 'webBridge'],
    [2250, G - 95, 145, 'webBridge'],
    [2600, G - 155, 180, 'webBridge'],
    [2900, G - 265, 185, 'webBridge'],
    [3190, G - 175, 170, 'webBridge'],
    [3360, G - 105, 140, 'webBridge'],
    [3700, G - 165, 180, 'webBridge'],
    [4000, G - 275, 185, 'webBridge'],
    [4290, G - 180, 170, 'webBridge'],
    [4740, G - 160, 185, 'webBridge'],
    [5040, G - 255, 190, 'webBridge'],
  ];
  for (const [x, y, w, style] of plats) {
    level.platforms.push({ x, y, w, h: 18, style });
  }

  // Bouncy dew-web trampolines!
  const bouncers = [
    [610, G - 34, 750],
    [1420, G - 34, 760],
    [2520, G - 34, 780],
    [3620, G - 34, 790],
    [4660, G - 34, 800],
  ];
  for (const [x, y, power] of bouncers) {
    level.bouncers.push({ x, y, w: 66, h: 34, power, style: 'silkPad', squash: 0 });
  }

  level.updrafts.push(
    { x: 2260, y: G - 450, w: 120, h: 450, strength: 880 },
    { x: 3360, y: G - 460, w: 130, h: 460, strength: 900 },
    { x: 4410, y: G - 470, w: 130, h: 470, strength: 920 }
  );

  level.checkpoints.push(
    makeCheckpoint(1370, G, 'Silver Silk Thread'),
    makeCheckpoint(2480, G, 'Dewdrop Loom'),
    makeCheckpoint(3570, G, 'Lantern Boughs'),
    makeCheckpoint(4600, G, 'Starlight Web Gate')
  );

  level.shrines.push(
    makeShrine(1960, G, 2, 'Silver Loom Shrine'),
    makeShrine(3640, G, 3, 'Orb-Weaver Crown')
  );

  const foodSpots = [
    [320, G - 38, 'moth'], [500, G - 150, 'dew'], [770, G - 245, 'moth'],
    [840, G - 245, 'dew'], [1040, G - 175, 'moth'], [1220, G - 140, 'dew'],
    [1570, G - 185, 'moth'], [1860, G - 290, 'moth'], [1930, G - 290, 'dew'],
    [2140, G - 200, 'moth'], [2320, G - 280, 'moth'], [2680, G - 205, 'moth'],
    [2970, G - 315, 'moth'], [3040, G - 315, 'dew'], [3260, G - 220, 'moth'],
    [3420, G - 310, 'moth'], [3780, G - 210, 'moth'], [4070, G - 325, 'moth'],
    [4140, G - 325, 'dew'], [4350, G - 225, 'moth'], [4820, G - 210, 'moth'],
    [5110, G - 305, 'moth'],
    [1900, G - 360, 'heart'], [4110, G - 395, 'heart'], [5100, G - 370, 'heart'],
  ];
  for (const [x, y, kind] of foodSpots) {
    level.foods.push(makeFood(x, y, kind, 1));
  }

  // Moonlit dew-lanterns to light up!
  const flowers = [
    [1640, G, '#a8dadc'],
    [2740, G, '#c77dff'],
    [3840, G, '#72efdd'],
    [4800, G, '#ffe066'],
  ];
  for (const [x, y, color] of flowers) {
    level.flowers.push(makeFlower(x, y, color));
  }

  level.pods.push(
    makePod(880, G - 44, 'silkPod'),
    makePod(2020, G - 44, 'silkPod'),
    makePod(3100, G - 44, 'silkPod'),
    makePod(4180, G - 44, 'silkPod')
  );

  level.enemies.push(
    createEnemy('beetle', 780, G, 620, 1040),
    createEnemy('bat', 1720, G - 240, 1400, 2120),
    createEnemy('wasp', 2740, G - 220, 2480, 3160),
    createEnemy('bat', 3820, G - 270, 3540, 4240)
  );

  // Final Mini-Boss guarding the Starlight Grand Web!
  level.boss = createEnemy('giantWasp', 5060, G - 220, 4640, 5360);
  level.enemies.push(level.boss);

  level.goal = {
    x: level.length - 260,
    y: G - 180,
    w: 160,
    h: 180,
    reached: false,
    title: 'Starlight Grand Web',
    kind: 'starlightWeb',
  };

  for (let x = 90; x < level.length; x += 220) {
    level.decor.push({
      x: x + Math.random() * 80,
      y: G,
      kind: Math.random() < 0.55 ? 'silkWeb' : 'glowMushroom',
      scale: 0.8 + Math.random() * 0.7,
      hue: 220,
    });
  }
}

// =====================================================================
// ACT VII: MOSQUITO — Misty Lantern Swamp
// =====================================================================
function populateMosquitoAct(level) {
  const G = GROUND_Y;
  const groundSegments = [
    [0, 1040],
    [1220, 880],
    [2280, 860],
    [3320, 820],
    [4320, 920],
  ];
  for (const [x, w] of groundSegments) {
    level.solids.push({ x, y: G, w, h: 160, style: 'marsh' });
  }

  const plats = [
    [420, G - 100, 155, 'lilypad'],
    [680, G - 190, 165, 'lilypad'],
    [950, G - 120, 145, 'lilypad'],
    [1080, G - 75, 130, 'lilypad'],
    [1420, G - 135, 165, 'branch'],
    [1700, G - 235, 175, 'branch'],
    [1980, G - 150, 155, 'lilypad'],
    [2140, G - 85, 135, 'lilypad'],
    [2480, G - 150, 170, 'branch'],
    [2770, G - 260, 175, 'branch'],
    [3060, G - 170, 160, 'lilypad'],
    [3200, G - 95, 135, 'lilypad'],
    [3520, G - 165, 170, 'branch'],
    [3820, G - 275, 175, 'branch'],
    [4120, G - 175, 160, 'lilypad'],
    [4520, G - 160, 175, 'branch'],
    [4780, G - 250, 170, 'branch'],
  ];
  for (const [x, y, w, style] of plats) level.platforms.push({ x, y, w, h: 20, style });

  for (const [x, y, power] of [[600, G - 34, 730], [1340, G - 34, 740], [2400, G - 34, 750], [3440, G - 34, 760], [4440, G - 34, 760]]) {
    level.bouncers.push({ x, y, w: 64, h: 34, power, style: 'lotusPad', squash: 0 });
  }

  level.updrafts.push(
    { x: 2150, y: G - 440, w: 120, h: 440, strength: 880 },
    { x: 3190, y: G - 450, w: 125, h: 450, strength: 900 },
    { x: 4180, y: G - 460, w: 130, h: 460, strength: 920 }
  );

  level.checkpoints.push(
    makeCheckpoint(1290, G, 'Swamp Shallows'),
    makeCheckpoint(2360, G, 'Tumbler Reed'),
    makeCheckpoint(3400, G, 'Lantern Marsh'),
    makeCheckpoint(4400, G, 'Willow Spire')
  );

  level.shrines.push(
    makeShrine(2340, G, 2, 'Tumbler Pool'),
    makeShrine(2960, G, 3, 'Swamp Wing Bloom')
  );

  const foods = [
    [310, G - 38, 'dew'], [480, G - 145, 'algae'], [740, G - 235, 'dew'],
    [810, G - 235, 'algae'], [1140, G - 125, 'dew'], [1490, G - 180, 'algae'],
    [1760, G - 280, 'dew'], [1830, G - 280, 'dew'], [2050, G - 195, 'algae'],
    [2210, G - 260, 'nectar'], [2550, G - 195, 'nectar'], [2840, G - 310, 'nectar'],
    [2910, G - 310, 'dew'], [3120, G - 215, 'nectar'], [3260, G - 300, 'nectar'],
    [3590, G - 210, 'nectar'], [3890, G - 325, 'nectar'], [3960, G - 325, 'dew'],
    [4190, G - 220, 'nectar'], [4590, G - 210, 'nectar'], [4850, G - 300, 'nectar'],
    [1800, G - 350, 'heart'], [3920, G - 390, 'heart'],
  ];
  for (const [x, y, kind] of foods) level.foods.push(makeFood(x, y, kind, 1));

  for (const [x, y, color] of [[1560, G, '#72efdd'], [2640, G, '#ffd166'], [3700, G, '#a8dadc'], [4660, G, '#ffe066']]) {
    level.flowers.push(makeFlower(x, y, color));
  }

  for (const x of [860, 1900, 2980, 4020]) level.pods.push(makePod(x, G - 44, 'bubblePod'));

  level.enemies.push(
    createEnemy('frog', 760, G, 600, 990),
    createEnemy('dragonfly', 1660, G - 220, 1380, 2040),
    createEnemy('bat', 2740, G - 250, 2420, 3140),
    createEnemy('frog', 3620, G, 3380, 3980),
    createEnemy('bat', 4600, G - 260, 4340, 4960)
  );

  level.goal = { x: level.length - 270, y: G - 170, w: 150, h: 170, reached: false, title: 'Lantern Reed Spire', kind: 'lanternSpire' };

  for (let x = 80; x < level.length; x += 210) {
    level.decor.push({ x: x + Math.random() * 80, y: G, kind: Math.random() < 0.6 ? 'cattail' : 'glowMushroom', scale: 0.8 + Math.random() * 0.6, hue: 175 });
  }
}

// =====================================================================
// ACT VIII: BIRD — Dawn Sky Peaks & Cloud Nest
// =====================================================================
function populateBirdAct(level) {
  const G = GROUND_Y;
  const groundSegments = [
    [0, 1100],
    [1300, 920],
    [2440, 900],
    [3580, 880],
    [4680, 960],
  ];
  for (const [x, w] of groundSegments) level.solids.push({ x, y: G, w, h: 160, style: 'meadow' });

  const plats = [
    [430, G - 105, 165, 'branch'],
    [700, G - 205, 170, 'cloud'],
    [980, G - 140, 160, 'branch'],
    [1160, G - 95, 135, 'cloud'],
    [1500, G - 155, 175, 'cloud'],
    [1790, G - 265, 185, 'cloud'],
    [2080, G - 180, 170, 'branch'],
    [2280, G - 115, 150, 'cloud'],
    [2640, G - 180, 180, 'cloud'],
    [2940, G - 295, 190, 'cloud'],
    [3240, G - 205, 175, 'cloud'],
    [3420, G - 130, 155, 'cloud'],
    [3780, G - 190, 180, 'cloud'],
    [4080, G - 310, 195, 'cloud'],
    [4380, G - 220, 175, 'cloud'],
    [4540, G - 135, 155, 'cloud'],
    [4880, G - 195, 185, 'cloud'],
    [5140, G - 285, 185, 'cloud'],
  ];
  for (const [x, y, w, style] of plats) level.platforms.push({ x, y, w, h: 22, style });

  for (const [x, y, power] of [[610, G - 34, 740], [1420, G - 34, 760], [2560, G - 34, 770], [3700, G - 34, 780], [4780, G - 34, 780]]) {
    level.bouncers.push({ x, y, w: 64, h: 34, power, style: 'mushroom', squash: 0 });
  }

  level.updrafts.push(
    { x: 1180, y: G - 450, w: 120, h: 450, strength: 900 },
    { x: 2290, y: G - 470, w: 130, h: 470, strength: 940 },
    { x: 3420, y: G - 480, w: 135, h: 480, strength: 960 },
    { x: 4530, y: G - 490, w: 135, h: 490, strength: 980 }
  );

  level.checkpoints.push(
    makeCheckpoint(1380, G, 'Pine Perch'),
    makeCheckpoint(2520, G, 'Thermal Ridge'),
    makeCheckpoint(3660, G, 'Cloud Summit'),
    makeCheckpoint(4740, G, 'Dawn Aerie')
  );

  level.shrines.push(
    makeShrine(1920, G, 2, 'Feather Wind Arch'),
    makeShrine(3720, G, 3, 'Golden Songbird Spire')
  );

  const foods = [
    [320, G - 38, 'berry'], [490, G - 150, 'berry'], [760, G - 250, 'fly'],
    [830, G - 250, 'berry'], [1040, G - 185, 'berry'], [1230, G - 270, 'fly'],
    [1570, G - 200, 'berry'], [1860, G - 310, 'fly'], [1930, G - 310, 'berry'],
    [2140, G - 225, 'berry'], [2350, G - 320, 'fly'], [2710, G - 230, 'fly'],
    [3010, G - 345, 'fly'], [3080, G - 345, 'berry'], [3310, G - 255, 'fly'],
    [3480, G - 340, 'fly'], [3850, G - 240, 'fly'], [4150, G - 360, 'fly'],
    [4220, G - 360, 'berry'], [4450, G - 270, 'fly'], [4950, G - 245, 'fly'],
    [5200, G - 335, 'fly'],
    [1900, G - 380, 'heart'], [4180, G - 420, 'heart'],
  ];
  for (const [x, y, kind] of foods) level.foods.push(makeFood(x, y, kind, kind === 'berry' ? 2 : 1));

  for (const [x, y, color] of [[1640, G, '#ffd166'], [2760, G, '#7cc4fa'], [3900, G, '#ff9f1c'], [4920, G, '#fff3b0']]) {
    level.flowers.push(makeFlower(x, y, color));
  }

  for (const x of [900, 2000, 3160, 4300]) level.pods.push(makePod(x, G - 44, 'pinecone'));

  level.enemies.push(
    createEnemy('beetle', 780, G, 620, 1020),
    createEnemy('crow', 1760, G - 250, 1420, 2140),
    createEnemy('hawk', 2920, G - 320, 2520, 3360),
    createEnemy('crow', 3980, G - 270, 3660, 4420),
    createEnemy('hawk', 4940, G - 330, 4680, 5320)
  );

  level.goal = { x: level.length - 270, y: G - 170, w: 155, h: 170, reached: false, title: 'Sunlit Cloud Nest', kind: 'cloudNest' };

  for (let x = 90; x < level.length; x += 220) {
    level.decor.push({ x: x + Math.random() * 80, y: G, kind: Math.random() < 0.55 ? 'pineTree' : 'giantFlower', scale: 0.8 + Math.random() * 0.65, hue: 48 });
  }
}

// =====================================================================
// ACT IX: SCORPION — Amber Canyon Dunes
// =====================================================================
function populateScorpionAct(level) {
  const G = GROUND_Y;
  const groundSegments = [
    [0, 1180],
    [1340, 960],
    [2480, 940],
    [3600, 880],
    [4660, 800],
  ];
  for (const [x, w] of groundSegments) level.solids.push({ x, y: G, w, h: 160, style: 'sandstone' });

  const plats = [
    [440, G - 95, 165, 'sandstone'],
    [710, G - 185, 170, 'sandstone'],
    [990, G - 125, 155, 'sandstone'],
    [1200, G - 85, 130, 'sandstone'],
    [1540, G - 135, 175, 'sandstone'],
    [1830, G - 235, 180, 'sandstone'],
    [2120, G - 150, 165, 'sandstone'],
    [2330, G - 95, 145, 'sandstone'],
    [2680, G - 150, 175, 'sandstone'],
    [2980, G - 255, 185, 'sandstone'],
    [3280, G - 165, 165, 'sandstone'],
    [3450, G - 105, 145, 'sandstone'],
    [3800, G - 160, 175, 'sandstone'],
    [4100, G - 265, 185, 'sandstone'],
    [4380, G - 175, 165, 'sandstone'],
    [4520, G - 105, 140, 'sandstone'],
    [4840, G - 155, 175, 'sandstone'],
  ];
  for (const [x, y, w, style] of plats) level.platforms.push({ x, y, w, h: 22, style });

  for (const [x, y, power] of [[620, G - 34, 730], [1460, G - 34, 750], [2600, G - 34, 760], [3720, G - 34, 770], [4740, G - 34, 770]]) {
    level.bouncers.push({ x, y, w: 64, h: 34, power, style: 'waxPad', squash: 0 });
  }

  level.checkpoints.push(
    makeCheckpoint(1410, G, 'Red Mesa'),
    makeCheckpoint(2550, G, 'Cactus Arch'),
    makeCheckpoint(3670, G, 'Dusk Canyon'),
    makeCheckpoint(4720, G, 'Starlit Oasis')
  );

  level.shrines.push(
    makeShrine(1980, G, 2, 'Dune Molt Stone'),
    makeShrine(3740, G, 3, 'Emperor Amber Pillar')
  );

  const foods = [
    [320, G - 38, 'cactusFruit'], [500, G - 140, 'cactusFruit'], [780, G - 230, 'cactusFruit'],
    [850, G - 230, 'dew'], [1050, G - 170, 'cactusFruit'], [1260, G - 130, 'dew'],
    [1610, G - 180, 'cactusFruit'], [1900, G - 280, 'cactusFruit'], [1970, G - 280, 'dew'],
    [2190, G - 195, 'cactusFruit'], [2390, G - 140, 'cactusFruit'], [2750, G - 195, 'cactusFruit'],
    [3050, G - 300, 'cactusFruit'], [3120, G - 300, 'dew'], [3350, G - 210, 'cactusFruit'],
    [3510, G - 150, 'dew'], [3870, G - 205, 'cactusFruit'], [4170, G - 310, 'cactusFruit'],
    [4240, G - 310, 'dew'], [4450, G - 220, 'cactusFruit'], [4910, G - 200, 'cactusFruit'],
    [1930, G - 350, 'heart'], [4200, G - 380, 'heart'],
  ];
  for (const [x, y, kind] of foods) level.foods.push(makeFood(x, y, kind, kind === 'cactusFruit' ? 1 : 1));

  for (const [x, y, color] of [[1680, G, '#ff6b6b'], [2820, G, '#ffbe0b'], [3940, G, '#fb5607'], [4840, G, '#ffd166']]) {
    level.flowers.push(makeFlower(x, y, color));
  }

  for (const x of [910, 2040, 3180, 4280]) level.pods.push(makePod(x, G - 44, 'pollenPod'));

  level.enemies.push(
    createEnemy('desertBeetle', 780, G, 620, 1080),
    createEnemy('sandViper', 1720, G, 1460, 2140),
    createEnemy('hawk', 2740, G - 270, 2460, 3260),
    createEnemy('desertBeetle', 3100, G, 2720, 3360),
    createEnemy('sandViper', 3960, G, 3680, 4340),
    createEnemy('hawk', 4780, G - 280, 4560, 5120)
  );

  level.goal = { x: level.length - 270, y: G - 165, w: 155, h: 165, reached: false, title: 'Starlit Oasis Stone', kind: 'oasisStone' };

  for (let x = 90; x < level.length; x += 220) {
    level.decor.push({ x: x + Math.random() * 80, y: G, kind: 'cactus', scale: 0.8 + Math.random() * 0.65, hue: 120 });
  }
}

// =====================================================================
// ACT X: SNAIL — Rainy Moss & Dewdrop Garden
// =====================================================================
function populateSnailAct(level) {
  const G = GROUND_Y;
  const groundSegments = [
    [0, 1140],
    [1270, 920],
    [2320, 900],
    [3360, 860],
    [4340, 720],
  ];
  for (const [x, w] of groundSegments) level.solids.push({ x, y: G, w, h: 160, style: 'moss' });

  const plats = [
    [410, G - 90, 165, 'leaf'],
    [660, G - 170, 170, 'leaf'],
    [930, G - 115, 160, 'leaf'],
    [1135, G - 80, 140, 'leaf'],
    [1460, G - 125, 175, 'leaf'],
    [1740, G - 215, 180, 'leaf'],
    [2020, G - 135, 165, 'leaf'],
    [2190, G - 85, 140, 'leaf'],
    [2520, G - 135, 175, 'leaf'],
    [2810, G - 230, 185, 'leaf'],
    [3100, G - 145, 165, 'leaf'],
    [3235, G - 90, 140, 'leaf'],
    [3560, G - 140, 175, 'leaf'],
    [3850, G - 235, 185, 'leaf'],
    [4140, G - 145, 165, 'leaf'],
    [4235, G - 85, 130, 'leaf'],
    [4520, G - 135, 170, 'leaf'],
  ];
  for (const [x, y, w, style] of plats) level.platforms.push({ x, y, w, h: 20, style });

  for (const [x, y, power] of [[580, G - 34, 710], [1380, G - 34, 720], [2440, G - 34, 730], [3480, G - 34, 740], [4420, G - 34, 740]]) {
    level.bouncers.push({ x, y, w: 64, h: 34, power, style: 'mushroom', squash: 0 });
  }

  level.checkpoints.push(
    makeCheckpoint(1340, G, 'Clover Puddle'),
    makeCheckpoint(2390, G, 'Spiral Arch'),
    makeCheckpoint(3430, G, 'Misty Ferns'),
    makeCheckpoint(4400, G, 'Dewdrop Terrace')
  );

  level.shrines.push(
    makeShrine(1860, G, 2, 'Spiral Shell Shrine'),
    makeShrine(3500, G, 3, 'Crystal Dew Arch')
  );

  const foods = [
    [300, G - 38, 'leaf'], [470, G - 135, 'dew'], [720, G - 215, 'leaf'],
    [790, G - 215, 'dew'], [990, G - 160, 'leaf'], [1195, G - 125, 'dew'],
    [1530, G - 170, 'leaf'], [1810, G - 260, 'dew'], [1880, G - 260, 'leaf'],
    [2090, G - 180, 'dew'], [2255, G - 130, 'leaf'], [2590, G - 180, 'dew'],
    [2880, G - 275, 'dew'], [2950, G - 275, 'leaf'], [3170, G - 190, 'dew'],
    [3300, G - 135, 'leaf'], [3630, G - 185, 'dew'], [3920, G - 280, 'dew'],
    [3990, G - 280, 'leaf'], [4210, G - 190, 'dew'], [4590, G - 180, 'dew'],
    [1840, G - 325, 'heart'], [3950, G - 345, 'heart'],
  ];
  for (const [x, y, kind] of foods) level.foods.push(makeFood(x, y, kind, 1));

  for (const [x, y, color] of [[1600, G, '#72efdd'], [2660, G, '#a8e6cf'], [3700, G, '#bde0fe'], [4540, G, '#72efdd']]) {
    level.flowers.push(makeFlower(x, y, color));
  }

  for (const x of [860, 1940, 3000, 4040]) level.pods.push(makePod(x, G - 44, 'bubblePod'));

  level.enemies.push(
    createEnemy('beetle', 740, G, 580, 1020),
    createEnemy('frog', 1640, G, 1400, 2060),
    createEnemy('acorn', 2680, G - 24, 2400, 3060),
    createEnemy('crow', 3100, G - 260, 2760, 3560),
    createEnemy('frog', 3760, G, 3500, 4120)
  );

  level.goal = { x: level.length - 260, y: G - 165, w: 150, h: 165, reached: false, title: 'Crystal Raindrop Stone', kind: 'crystalStone' };

  for (let x = 80; x < level.length; x += 200) {
    level.decor.push({ x: x + Math.random() * 75, y: G, kind: Math.random() < 0.55 ? 'glowMushroom' : 'fern', scale: 0.8 + Math.random() * 0.65, hue: 185 });
  }
}

// =====================================================================
// ACT XI: GRASSHOPPER — Golden Harvest Meadow (Grand Finale!)
// =====================================================================
function populateGrasshopperAct(level) {
  const G = GROUND_Y;
  const groundSegments = [
    [0, 1140],
    [1320, 960],
    [2480, 940],
    [3620, 900],
    [4700, 1140], // Wide Golden Finale Arena!
  ];
  for (const [x, w] of groundSegments) level.solids.push({ x, y: G, w, h: 160, style: 'harvest' });

  const plats = [
    [430, G - 115, 165, 'wheat'],
    [710, G - 225, 175, 'wheat'],
    [1000, G - 145, 160, 'wheat'],
    [1180, G - 95, 135, 'wheat'],
    [1520, G - 160, 175, 'wheat'],
    [1820, G - 280, 185, 'wheat'],
    [2120, G - 180, 170, 'wheat'],
    [2320, G - 105, 150, 'wheat'],
    [2680, G - 175, 180, 'wheat'],
    [2990, G - 300, 190, 'wheat'],
    [3290, G - 195, 175, 'wheat'],
    [3460, G - 115, 150, 'wheat'],
    [3820, G - 185, 180, 'wheat'],
    [4130, G - 310, 195, 'wheat'],
    [4430, G - 200, 175, 'wheat'],
    [4880, G - 175, 190, 'wheat'],
    [5180, G - 275, 195, 'wheat'],
  ];
  for (const [x, y, w, style] of plats) level.platforms.push({ x, y, w, h: 20, style });

  for (const [x, y, power] of [[610, G - 34, 780], [1440, G - 34, 800], [2600, G - 34, 820], [3740, G - 34, 830], [4800, G - 34, 840]]) {
    level.bouncers.push({ x, y, w: 66, h: 34, power, style: 'fernPad', squash: 0 });
  }

  level.updrafts.push(
    { x: 3460, y: G - 470, w: 130, h: 470, strength: 900 },
    { x: 4540, y: G - 480, w: 135, h: 480, strength: 920 }
  );

  level.checkpoints.push(
    makeCheckpoint(1390, G, 'Barley Field'),
    makeCheckpoint(2550, G, 'Sunlit Stalks'),
    makeCheckpoint(3690, G, 'Golden Ridge'),
    makeCheckpoint(4760, G, 'Sun-Tree Gate')
  );

  level.shrines.push(
    makeShrine(1960, G, 2, 'Spring Stalk Shrine'),
    makeShrine(3760, G, 3, 'Golden Harvest Crown')
  );

  const foods = [
    [320, G - 38, 'wheatGrain'], [500, G - 160, 'wheatGrain'], [780, G - 270, 'wheatGrain'],
    [850, G - 270, 'leaf'], [1060, G - 190, 'wheatGrain'], [1240, G - 140, 'wheatGrain'],
    [1590, G - 205, 'wheatGrain'], [1890, G - 325, 'wheatGrain'], [1960, G - 325, 'berry'],
    [2190, G - 225, 'wheatGrain'], [2390, G - 150, 'wheatGrain'], [2750, G - 220, 'wheatGrain'],
    [3060, G - 345, 'wheatGrain'], [3130, G - 345, 'berry'], [3360, G - 240, 'wheatGrain'],
    [3520, G - 310, 'wheatGrain'], [3890, G - 230, 'wheatGrain'], [4200, G - 355, 'wheatGrain'],
    [4270, G - 355, 'berry'], [4500, G - 245, 'wheatGrain'], [4960, G - 220, 'wheatGrain'],
    [5260, G - 320, 'wheatGrain'],
    [1920, G - 395, 'heart'], [4230, G - 425, 'heart'], [5250, G - 390, 'heart'],
  ];
  for (const [x, y, kind] of foods) level.foods.push(makeFood(x, y, kind, 1));

  for (const [x, y, color] of [[1660, G, '#ffd166'], [2820, G, '#ff9f1c'], [3960, G, '#ffbe0b'], [4940, G, '#ffd166']]) {
    level.flowers.push(makeFlower(x, y, color));
  }

  for (const x of [900, 2040, 3180, 4300]) level.pods.push(makePod(x, G - 44, 'pollenPod'));

  level.enemies.push(
    createEnemy('beetle', 780, G, 620, 1060),
    createEnemy('sparrow', 1760, G - 270, 1420, 2140),
    createEnemy('mantis', 2840, G, 2560, 3260),
    createEnemy('sparrow', 3980, G - 290, 3660, 4440)
  );

  // Final Cycle Boss: Giant Harvest Mantis!
  level.boss = createEnemy('giantMantis', 5180, G - 180, 4800, 5480);
  level.enemies.push(level.boss);

  level.goal = { x: level.length - 270, y: G - 185, w: 165, h: 185, reached: false, title: 'Eternal Golden Sun-Tree', kind: 'sunTree' };

  for (let x = 80; x < level.length; x += 200) {
    level.decor.push({ x: x + Math.random() * 75, y: G, kind: Math.random() < 0.65 ? 'wheatStalk' : 'sunflower', scale: 0.85 + Math.random() * 0.65, hue: 46 });
  }
}

// =====================================================================
// ACT XII: DRAGONFLY — Crystal Waterfall & Rainbow Gorge
// =====================================================================
function populateDragonflyAct(level) {
  const G = GROUND_Y;
  const groundSegments = [
    [0, 1100],
    [1300, 940],
    [2460, 920],
    [3600, 880],
    [4680, 1140], // Waterfall Rainbow Gorge Arena
  ];
  for (const [x, w] of groundSegments) level.solids.push({ x, y: G, w, h: 160, style: 'crystalRock' });

  const plats = [
    [430, G - 105, 165, 'lilypad'],
    [700, G - 210, 175, 'crystalRock'],
    [980, G - 135, 160, 'lilypad'],
    [1160, G - 90, 135, 'lilypad'],
    [1500, G - 150, 175, 'crystalRock'],
    [1800, G - 265, 185, 'crystalRock'],
    [2100, G - 170, 170, 'lilypad'],
    [2300, G - 105, 150, 'lilypad'],
    [2660, G - 170, 180, 'crystalRock'],
    [2970, G - 290, 190, 'crystalRock'],
    [3270, G - 190, 175, 'lilypad'],
    [3440, G - 115, 150, 'lilypad'],
    [3800, G - 180, 180, 'crystalRock'],
    [4110, G - 305, 195, 'crystalRock'],
    [4410, G - 195, 175, 'lilypad'],
    [4860, G - 175, 190, 'crystalRock'],
    [5160, G - 275, 195, 'crystalRock'],
  ];
  for (const [x, y, w, style] of plats) level.platforms.push({ x, y, w, h: 20, style });

  for (const [x, y, power] of [[610, G - 34, 750], [1420, G - 34, 770], [2580, G - 34, 780], [3720, G - 34, 790], [4780, G - 34, 800]]) {
    level.bouncers.push({ x, y, w: 66, h: 34, power, style: 'lotusPad', squash: 0 });
  }

  // Waterfall mist updrafts!
  level.updrafts.push(
    { x: 1170, y: G - 450, w: 120, h: 450, strength: 900 },
    { x: 2300, y: G - 470, w: 130, h: 470, strength: 940 },
    { x: 3440, y: G - 480, w: 135, h: 480, strength: 960 },
    { x: 4530, y: G - 490, w: 135, h: 490, strength: 980 }
  );

  level.checkpoints.push(
    makeCheckpoint(1380, G, 'River Shallows'),
    makeCheckpoint(2540, G, 'Mist Cascade'),
    makeCheckpoint(3680, G, 'Prism Rapids'),
    makeCheckpoint(4750, G, 'Rainbow Falls')
  );

  level.shrines.push(
    makeShrine(1920, G, 2, 'Teneral Mist Arch'),
    makeShrine(3720, G, 3, 'Crystal Prism Spire')
  );

  const foods = [
    [310, G - 38, 'fly'], [490, G - 150, 'dew'], [770, G - 255, 'fly'],
    [840, G - 255, 'dew'], [1040, G - 180, 'fly'], [1230, G - 270, 'dew'],
    [1570, G - 195, 'fly'], [1870, G - 310, 'fly'], [1940, G - 310, 'dew'],
    [2170, G - 215, 'fly'], [2370, G - 320, 'dew'], [2730, G - 215, 'fly'],
    [3040, G - 335, 'fly'], [3110, G - 335, 'dew'], [3340, G - 235, 'fly'],
    [3510, G - 330, 'dew'], [3870, G - 225, 'fly'], [4180, G - 350, 'fly'],
    [4250, G - 350, 'dew'], [4480, G - 240, 'fly'], [4940, G - 220, 'fly'],
    [5240, G - 320, 'dew'],
    [1910, G - 380, 'heart'], [4210, G - 415, 'heart'], [5230, G - 390, 'heart'],
  ];
  for (const [x, y, kind] of foods) level.foods.push(makeFood(x, y, kind, 1));

  for (const [x, y, color] of [[1640, G, '#72efdd'], [2800, G, '#48cae4'], [3940, G, '#ff8fab'], [4920, G, '#ffd166']]) {
    level.flowers.push(makeFlower(x, y, color));
  }

  for (const x of [900, 2020, 3160, 4280]) level.pods.push(makePod(x, G - 44, 'bubblePod'));

  level.enemies.push(
    createEnemy('frog', 780, G, 620, 1020),
    createEnemy('wasp', 1740, G - 240, 1420, 2120),
    createEnemy('heron', 2920, G - 310, 2520, 3360),
    createEnemy('hawk', 3980, G - 290, 3660, 4440)
  );

  // Grand Waterfall Guardian Boss!
  level.boss = createEnemy('giantWasp', 5180, G - 220, 4780, 5480);
  level.enemies.push(level.boss);

  level.goal = { x: level.length - 270, y: G - 185, w: 165, h: 185, reached: false, title: 'Rainbow Waterfall Crown', kind: 'rainbowCrown' };

  for (let x = 80; x < level.length; x += 210) {
    level.decor.push({ x: x + Math.random() * 80, y: G, kind: Math.random() < 0.55 ? 'cattail' : 'glowMushroom', scale: 0.85 + Math.random() * 0.6, hue: 190 });
  }
}
