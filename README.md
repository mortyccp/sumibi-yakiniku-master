# 炭火焼肉道 — Sumibi Yakiniku Master

A mobile-first portrait 2D top-down Japanese yakiniku cooking physics & culinary learning game. Pack the circular charcoal grill, read real-world sweating & browning cues, manage tare caramelization and fat flare-ups, keep raw tongs separate from serving chopsticks, and master carryover cooking on a live 3-second resting plate.

## Key Features

- **Deep Thermal Physics (~4× proportional speed)**
  - Continuous radial binchotan heat map: hot center (`265–295°C`), medium middle ring (`215–265°C`), gentle outer rim (`155–215°C`).
  - Multi-layer per-cut heat transfer (`bottomTemp`, `topTemp`, `coreTemp`), Maillard browning vs. charring, moisture evaporation & shrinkage, curling, and glistening top-surface juice **sweating** as the real flip cue.
  - **Shio vs. Tare**: salt sears cleanly while sweet soy tare caramelizes and chars 3.5× faster and fouls the grate.
  - **Fat-Drip Flare-Ups & Ice Cube**: fatty cuts drip grease onto glowing embers causing radiant flame spikes; douse locally with an Ice Cube.
  - **Clear-First Grate Swap**: replace charred grates only once the grill is empty — teaching the real Shio → Swap → Tare course rhythm.
  - **Live 3-Second Resting Plate**: thick cuts visibly climb the final 2–4°C via carryover momentum before popping their final grade & cross-section report.
- **8 Authentic Cut Categories (9 Specs)**
  - 牛タン Gyutan (Shio, thin, fast curl)
  - カルビ Kalbi (Tare, high fat, flare-ups)
  - ハラミ Harami (Tare, thick, carryover +3.5°C)
  - 和牛サーロイン Wagyu Sirloin (Shio, narrow medium-rare window)
  - 豚バラ Butabara (Shio, **safe core ≥ 71°C**)
  - 鶏もも Tori Momo (Tare, **safe core ≥ 74°C**, slow conduction)
  - ホルモン Horumon (Tare, **skin-side down ~75% first**, safe core ≥ 74°C)
  - ネギ Negi & しいたけ Shiitake (outer-rim space fillers; **no-flip gill-up broth pooling** for Shiitake)
- **Hygiene & Food Safety**: dedicated **Raw Tongs / Serving Chopsticks** thumb switch prevents cross-contamination penalties.
- **Modes**
  - **Yakiniku Academy**: 7 bite-sized guided lessons with toggleable X-Ray thermal HUD and post-round SVG meat cross-section Report Cards.
  - **Daily Challenge & Score Attack**: 2.5-minute seeded 3-wave courses. **Ranked / Daily** enforces **Purist Mode** (X-Ray HUD disabled); toggle **Unranked Practice** to learn with X-Ray ON.
  - **Free Grill Sandbox**: no timer, experiment freely with all 9 cuts and live thermal readouts.
  - **v2 Friends Table (Architected)**: `src/engine/friendsContract.ts` defines clean plugin seams for *Premature Flipper*, *Plate Dumper*, and *Picky Connoisseur* AI diners with hand-blocking and appeasement feeding hooks.
- **Dynamic Web Audio Sizzle**: procedural crackle and pitch react live to surface moisture, fat rendering, and flare-ups. Fully playable muted.

## Running Locally

```bash
bun install
bun test
bun run build
npm start
```

By default the server listens on `http://localhost:8080` and persists local leaderboards, Academy progress, and custom challenge seeds to `data/store.json`.
For live development with HMR:

```bash
# Terminal 1
npm start
# Terminal 2
bun run dev
```

## Cloud-Ready Architecture

- `server.js` honors `PORT` and binds `0.0.0.0` when `K_SERVICE` is set (Cloud Run compatible).
- `src/services/storage.ts` abstracts persistence behind a clean `StorageAdapter` interface so swapping from the local Express JSON store to Firestore / Firebase Auth later requires zero changes to the physics engine or UI components.
