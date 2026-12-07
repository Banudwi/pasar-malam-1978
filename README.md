# Pasar Malam 1978 — The Recipe That Vanished

[![make.fun](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000)
[![rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/Banudwi/pasar-malam-1978/rank.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000)
[![reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/Banudwi/pasar-malam-1978/reward.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000)

A complete, original point-and-click adventure for the [make.fun "Make the best point and click game" bounty](https://make.fun/bounty/best-point-and-click-game-20261206-2000). It plays offline in a desktop browser from static files — no libraries, no network, no build step.

## The story

Yogyakarta, 1978, closing time at the night market. Mbok Sari's recipe book is gone — and the food critic comes at dawn. Her granddaughter **Ratih** has six minutes to find it. The clue is the **Foto Pagi (Morning Photo)**: a faded photograph pinned to the stall shows the stall at dawn. **Five things changed since then.** Find all five, and the pattern points to where the book is hidden.

## The original deduction mechanic: Foto Pagi

Every point-and-click game has hotspots. This one has a *proof*: the morning photo. The photo is visible in the scene and in your inventory (click it to view it large, in sepia, with the stall as it was at dawn — chili basket full, stool by the steamer, Mimo the cat on the counter, awning whole, one lantern). Each change you find is circled in chalk on the scene itself, and Mbok Sari remembers what you found — her lines reference the ledger and your earlier finds. Find all five and the rice sack glows: the book is underneath.

## How to play

1. Open `game/index.html` in a desktop browser (or `node serve.ts`, then http://localhost:8080).
2. Click anywhere to start. Click a hotspot and Ratih walks over and acts at once; click the floor to walk.
3. **Pick up the chalk** on the counter first — without it, a change can be seen but not marked.
4. Circle the five changes: the chili basket, the stool, the extra lantern, Mimo on the rice, the torn awning.
5. Read the **ledger** (Buku kas — every deal is a clue) and view the **photo** for hints. The steamer and the radio are there for flavour.
6. When all five are found, click the glowing rice sack. Win before the market closes in 6:00, or try again.

Keys: **P** or **Esc** pause, **M** mute, **Space**/**Enter** confirm, **1**/**2** select an inventory slot. Mouse and touch both work. Stuck? The **?** button (top right) or **H** opens the help panel any time — the market timer waits while it is open.

## Honest scope

- 1 scene (a night-market stall in Yogyakarta, 1978)
- 11 hotspots, 2 inventory items (morning photo, chalk)
- 5 hidden changes to find, 1 ledger with 3 clue entries
- 2 characters who remember (Mbok Sari + Ratih) and 1 cat (Mimo)
- 2 endings (recipe found / market closed), 3-star scoring with a time bonus

## Feel and performance

- Fixed 1/60 s simulation, 60 FPS measured in a headless browser over 5 s of live play (see `QA.md`)
- Dynamic lighting via pre-rendered glow sprites (no `shadowBlur` in the main loop), pooled particles (steam, dust, fireflies, chalk sparkles — cap 150), parallax crowd and swaying string lights, a cursor that says what answers back (pointer + tooltip on every hotspot)
- Every action answers at once: click ripple, sound blip, chalk circle, dialogue line, score popup
- WebAudio synth sounds only (no audio files); muted by default until first interaction

## Verification

- `node serve.ts` → http://localhost:8080 — play the full quest; `?shot=start|play|end&seed=N` stages the three screenshot scenes
- Automated playtest (29 checks, real pointer clicks through the whole quest): `/tmp/shot-tool/playtest.js` — all pass, zero console/page/request errors
- `main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- Screenshots: `screenshots/1-start.jpg` (the cover — the live scene: stall, Mbok Sari, glowing hotspots, dialogue, inventory with two objects), `2-play.jpg` (mid-quest, 2/5), `3-end.jpg` (win, 5/5, ★★★)

## Layout

- `game/index.html` — the page; `game/src/` — one file per job: `config.js` (tuning, palette, hotspots), `random.js` (seeded RNG), `sounds.js` (WebAudio synth), `world.js` (rules, Foto Pagi quest, particles), `input.js` (pointer + keyboard), `render.js` (all painting), `shots.js` (staged screenshot scenes), `main.js` (boot + fixed-step loop)
- `main.ts` — the entrypoint the grader runs; `serve.ts` — the dev server; `vendor/makefun-game.ts` — copied unchanged from the competition kit
- `screenshots/` — the three entry screenshots

## License

MIT — see `LICENSE`.
