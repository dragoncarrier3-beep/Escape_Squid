# Test Report — Singapore Dash preview

**Date:** 2026-12-23 · **Environment:** Windows 11, Node.js 26, Chromium (Playwright, headed) and Google Chrome,
Intel UHD Graphics 770 (integrated GPU) via ANGLE/Direct3D 11, 1280×720 viewport.

## Update, 2026-12-24: camera ride, vouchers, rank and giveaways, scenery

Unit tests: 38 / 38 pass. End-to-end tests: 17 / 17 pass (camera-ride tests run separately from the others).

Camera pedalling was tested with the real pose model on a photo of a person moved by software:

| Movement | Reading |
|---|---|
| Pedalling at 50 / 75 / 95 RPM | 49.8 / 74.8 / 95.0 RPM |
| Sitting still, or shaking the camera | No pedalling |
| Moving only the head | Rejected |

**Not tested:** a real rider on a real bike, a real phone, steering by leaning, and poor lighting. Shaking the camera is only detected
when the background has visible detail. Someone who rocks their shoulders in a steady rhythm without pedalling
would be counted. The sections below describe the previous round.

## Summary

| Area | Result |
|---|---|
| Production build (`npm run build`: shared, server, client) | Pass, no type errors |
| Production server (`NODE_ENV=production npm start`) | Pass: serves game, `/health`, SPA fallback |
| Unit tests (`npm test`) | **12 / 12 pass** |
| End-to-end tests (`npm run test:e2e`) | **14 / 14 pass** (covering 25 spec scenarios) |
| Two-browser multiplayer | Pass, identical final rankings on both clients |
| Physical webcam with a real person | **Not tested** (see below) |
| Load / concurrency testing | **Not performed** |

## Automated tests

### Unit tests (Vitest), `packages/shared/src/config.test.ts`

Covers: the five Marina Bay sections in order; speed and difficulty never decrease along the route; lane layout;
the agreed scoring values (10 / 25 / 40 / 40 / 100 / 150 / 200 / −20 / 500); combo thresholds; the 5-minute
default and the 1 / 5 / 10-minute modes; contiguous section timing for every mode; Singapore as the only
playable destination with official Brompton links; no links on future regions.

> Before this round, the shared package's `src/` folder contained stale compiled `.js` files that the test
> runner resolved instead of the TypeScript sources, so earlier "passing" unit tests were testing outdated code.
> Those files were removed and the suite now runs against the real sources.

### End-to-end tests (Playwright), `tests/game.spec.ts`

| Spec # | Scenario | Result |
|---|---|---|
| 1 | Application loads with no console or page errors | Pass |
| 2 | Main menu: title, subtitle, Run / Ride, secondary options, 3D canvas | Pass |
| 3–5 | Run starts with a countdown (clock frozen during it); lane change, jump and duck respond | Pass |
| 6–7 | Collision costs 20 points, resets the combo, and invincibility prevents double counting | Pass |
| 8 | Section transitions through all five Marina Bay sections, with HUD names updated | Pass |
| 9–11 | Full 5-minute race (time-accelerated) reaches the finish, results appear with the +500 finish bonus, replay resets score, clock and section | Pass |
| 12–13 | Ride starts; holding W raises cadence above 40 RPM and speed above 10 km/h; braking cuts speed by more than 30% | Pass |
| 14–16 | Ride checkpoints accrue; finish shows results and the Brompton card; links verified (target `_blank`, `noopener`); the link opens a bromptonexperiences.com tab; results stay on screen; passport stamp is awarded | Pass |
| 17 | Camera permission denied: message shown and keyboard play offered | Pass |
| 18 | Camera stream stays live from calibration into gameplay and its tracks end when returning to the menu (fake camera device) | Pass |
| 19–21 | Two isolated browser sessions: create/join room, ready, shared countdown, both connected mid-race, identical final rankings | Pass |
| 22 | Sound toggle mutes and unmutes | Pass |
| 23 | Phone-width viewport (390×844): primary buttons visible, no horizontal scroll | Pass |
| 24 | Fullscreen button enters fullscreen | Pass |
| 25 | Production build succeeds | Pass (verified separately via `npm run build`) |

Long races are time-accelerated in the tests by stepping the game clock in 50 ms increments through the same
update function the renderer uses. The multiplayer test runs a real 60-second race in real time against the
server's own clock.

### Additional scripted checks

- **Rematch and disconnects** (two-browser script): rematch starts a new race for both players. When one browser
  closes mid-race, the other is told immediately and the race continues.
- **Score consistency:** each player's official server score equals their local score plus the server's
  +500 finish bonus. Duplicate or unknown score events are rejected server-side.
- **MediaPipe:** pose detection initializes from the game's own files (runtime 0.10.35 plus the bundled Lite
  model) and runs inference on a live camera stream. The only external runtime request is Google Fonts.

## Visual inspection

Screenshots were captured from the running game and reviewed: [docs/screenshots/](docs/screenshots/).

| Screenshot | Shows |
|---|---|
| 01-menu | Daylight Marina Bay menu scene, left-hand menu panel |
| 03-run-actions, 04-merlion, 05-artscience, 07-finish-arch | Running sections, landmarks, finish arch and stands |
| 08-run-results | Results with passport stamp |
| 09-destination | Ride destination selection |
| 10-cycling | Cycling gameplay with speed / cadence / distance HUD |
| 11-ride-results, 12-brompton-card | Ride results and Brompton discovery card |
| 13-passport | Passport with both Singapore stamps |
| mp-01 … mp-04 | Multiplayer lobby, both racers' views, server-validated results |

Defects found during visual review and fixed in this round:
- The running track never followed the runner. After about 40 seconds there was no track underfoot. The
  cycling road had the same problem.
- The chase camera fell behind at low frame rates.
- Water waves showed through the track.
- The combo counter overlapped the timer.
- The menu title was clipped at 720 px height.
- The results screen could not scroll.
- Night-time and twilight palettes contradicted the daylight art direction.

## Performance

Measured on the Intel UHD 770 integrated GPU at 1280×720:

| Scene | FPS |
|---|---|
| Blank page, same browser window (ceiling of this test setup) | 33 |
| Main menu | 32 |
| Running, start | 32 |
| Running, after 60 s | 32 |
| Cycling | 32 |

- Gameplay holds the test environment's frame-rate ceiling, so true headroom above 32 FPS was not measurable here.
- **Before this round, gameplay ran at 2.7 FPS on this GPU.** The cause was about 100 dynamic point lights, one
  per pooled coin plus lamps and buildings. They were removed.
- JS heap grew from 78 to 88 MB over 60 s of play. There is no evidence of a leak, but a 10-minute profiling
  session is recommended.
- Webcam pose inference is capped at about 20 Hz to protect rendering. Its frame-rate impact with a real
  person in frame was not measured.
- Production bundle: 1.15 MB JS (320 kB gzipped), plus 136 kB for MediaPipe, which loads only in webcam mode.

## Not verified (needs real hardware or a further session)

- **Webcam gestures with a real person:** lean, jump, hands-up jump, squat, calibration quality, sensitivity
  and tracking-loss behavior. Automated tests used a synthetic camera without a person.
- **Stationary-bike camera cadence:** not implemented in this preview. Cycling uses keyboard or touch simulation only.
- **Browsers other than Chromium/Chrome:** Safari, Firefox and Edge were not tested. iOS Safari webcam and
  audio behavior especially need checking.
- **Real phones and tablets:** only an emulated phone viewport was tested. Touch controls exist for running
  (swipes) and riding (on-screen buttons) but were not exercised on a device.
- **Multiplayer across the internet:** tested on one machine. Behavior with real latency, mobile networks and
  HTTPS/WSS was not tested.
- **Concurrency:** no load test, so no claim is made about 500 users (see DEPLOYMENT.md).
- **Audio quality:** levels and mix were reviewed in code only and should be listened to on speakers.
- **Hosted deployment:** not deployed.
