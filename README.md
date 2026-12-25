# Bugs Life: Cycle of Souls

A 2-player local co-op side-scrolling platformer built with HTML5 Canvas, Web Audio, Gamepad API, and zero-dependency Node.js WebSockets — live through 12 creatures' complete life-cycles from birth to soul reincarnation!

## Features

- **12 Playable Creatures (Acts I–XII):**
  1. **Butterfly** — Egg → Caterpillar → Chrysalis → Monarch (flutter flight & Wing Gust)
  2. **Honeybee** — Brood → Larva → Forager → Elder Guardian (Buzz Dash, Waggle Boost & Sting-Burst)
  3. **Branch Insect** — Seed → Nymph → Branch Mimic → Canopy Leaf-Elder (Stick Camouflage against Owl Gaze & Wind, Co-op Branch Boost)
  4. **Tree Frog** — Frogspawn → Tadpole → Froglet → Emerald Tree Frog (Sticky Tongue Lash & Croak Shockwave)
  5. **Ladybug** — Egg → Spiky Larva → Pupa → Seven-Spot Ladybug (invincible Shell Roll & Lucky Aura)
  6. **Orb-Weaver Spider** — Egg Sac → Spiderling → Web-Weaver → Moonlit Orb-Weaver (Web Snare & Bouncy Silk Web weaving)
  7. **Mosquito** — Water Raft → Wriggler → Tumbler → Swamp Ace (Needle Dart drain-heal & Sonic Buzz)
  8. **Songbird** — Nest Egg → Hatchling → Fledgling → Golden Songbird (Soaring Flight, Sky Dive & Dawn Melody)
  9. **Desert Scorpion** — Burrow → Scorpling → Dune Hunter → Emperor Scorpion (Armored Sand Dash & Twin Venom Bolts)
  10. **Garden Snail** — Pearl Egg → Baby Snail → Spiral Snail → Crystal Dew-Shell (Invincible Shell Tuck, Co-op Shell Bounce & Turbo Shell Spin)
  11. **Grasshopper** — Pod → Nymph → Meadow Leaper → Golden Harvest Hopper (Mega-Leap, Spring Kick & Chirp Symphony)
  12. **Dragonfly** — Reed Egg → Naiad Nymph → Teneral → Jewel Dragonfly Ace (360° Omni-Zip Dash & Prism Burst)
- **2-Player Co-op (USB/Bluetooth Joysticks, WiFi Phone Joysticks & Keyboard):**
  - **Phone-as-a-Joystick:** Scan the Home Screen QR code (or open `/pad` on the same WiFi) to turn any smartphone into a vibrating multi-touch gamepad with live gameplay rumble!
  - **Screen-Blocking Camera Tether:** Faster players wait cleanly at the screen edge so neither player is pushed off-screen.
  - **Co-op Soul Orb Revive & Shared Finish:** Both players meet at the sanctuary to reincarnate into the next life.
- **Fluent Adaptive Difficulty:** Scales smoothly upward across levels and eases gently after tough acts.
- **Soul Transition Progress Graph & 90%+ Mastery Award:** Tracks Aqua (P1) vs Rose (P2) level-by-level with a Golden Harvest Award for 90%+ level mastery.
- **Animated End-of-Journey Award Ceremony & Slow-Mo Highlight Replays:** Action-zoomed slow-mo replays of your best moments + 6 randomized Champion Victory Dances.

## Quick Start

Requires **Node.js 18+** (zero npm dependencies). Optional: `qrencode` (or Python `qrcode`) for live SVG QR codes.

```bash
npm start
```

Open **http://localhost:3456** in your browser.

### Controls

- **Joysticks / Phone Pad:** Left Stick or D-Pad = Move • **A** = Jump/Flap • **X / B** = Bug Action (Hold for Camouflage/Shell) • **Y** = Special/Co-op • **Start** = Pause
- **Keyboard:**
  - **Player 1 (Aqua):** `WASD` move, `Space`/`W` jump, `F` action, `G` special, `Esc` pause
  - **Player 2 (Rose):** `Arrow Keys` move/jump, `Right Shift`/`/` action, `.` special
