# Test report: Milestone 01 preview

24 December 2026. Windows 10, Intel UHD Graphics 630 (integrated), Chromium in windowless mode.

## Results

| Check | Result |
|---|---|
| Course, pace and gesture rules (`npm test`) | 31 of 31 pass |
| Browser tests (`npm run test:e2e`) | 18 of 18 pass |
| Production build | Works. Contacts no other site |
| Three quick runs and three rides in a row, and one full five-minute run | Pass, with no leftover score, clock or graphics memory |

The browser tests cover the menu, Retry after a failed load, keyboard controls, all three obstacle types, scoring, pause, losing
focus, restart, pace bands, both checkpoints, the stamp, the tour link, camera refusal, a missing camera, camera shut-off, and
the layout at 1280 × 720, 1366 × 768 and 1920 × 1080. These playthroughs are sped up. A full five-minute run was also played in real time by an
automatic player after the latest visual update: all 421 coins collected and no hits. The local development server stopped during
that run, so the browser logged failed reconnect attempts. The run itself was not affected.

## Speed

| Measure | Target | Measured |
|---|---|---|
| Full Run at 1280 × 720, all 5 minutes in real time | 30 fps | 51 fps average. Longest single frame 0.17 s |
| Full Run at 1280 × 720 with the new runner, Merlion, hotel and museum, sampled at 3 and 20 seconds | 30 fps | Usually 45 to 58 fps. Three measurements close together fell to 26 to 39 fps. The cause was not found, and later repeats were normal |
| Ride at 1280 × 720, sampled at two points | 30 fps | 51 to 58 fps |
| Run at 1280 × 720 with webcam tracking | 30 fps | 31 fps with the new runner (44 fps in an earlier check) |
| 1920 × 1080 | 60 fps preferred | Not measured since the rebuild. Expect less than at 720p |
| First load, production build, same computer | under 10 s | 5.2 s |
| Data for first load | under 30 MB | 5.4 MB. The camera model loads only if used |

Load time over a real internet connection has not been measured. Before the rebuild, one 1080p ride froze once for a second. It did not happen again in
three more full rides, and the cause was not found.

## Webcam

Tested with the real tracking model, using computer-rendered footage of a person as the webcam picture.

| Movement | Result |
|---|---|
| Lean left or right, held | One lane change each. 0.35 to 0.55 s from the start of the movement |
| Small shift | Ignored |
| Crouch, jump | Recognised in under 0.2 s |
| Leaving the picture and returning | Keyboard keeps working, and tracking resumes |
| Leaving the game | Camera switches off |

## Not tested

- **A real person at a real webcam**, including poor light, loose clothing and small rooms.
- **How the sound feels.** Loudness was measured and evened out, but nobody has listened to it yet.
- Chrome's normal window on the client's laptop. Safari, Firefox, phones and tablets.
- The live Brompton page. The test checks the address and uses a stand-in page.

## Rebuild to match the proposal artwork, 24 December 2026

| In the artwork | In the game now |
|---|---|
| Golden sun low over the bay | New sky, sun glare, long shadows and a warm colour grade |
| Landmarks grouped around a curving bay | One continuous lap laid out like the real Marina Bay, compressed |
| Large Marina Bay Sands, Helix Bridge beside the track | Hotel enlarged, and the bridge runs alongside the fifth section |
| Terrace café with a timber canopy | Cafés beside the track, one next to the Merlion |
| Orchids, red heliconia, broad leaves | New plants in stone planters |
| Pale paving, steel railing, lanterns | Added along both routes |
| Rounded orange barriers, teal arrows, runner in yellow | Added |
| Slanted navy labels | Menus and in-game labels restyled |

## Earlier quality audit, 24 December 2026

Every screen was compared with the proposal artwork, improved, and photographed again.

| Found | Changed |
|---|---|
| Runner in baggy cargo trousers | Fitted leggings with a teal side stripe |
| Little energy at the finish | Arms-raised victory animation |
| Empty promenade | Spectators who clap, wave and cheer, plus shade trees |
| Flat midday light | Low, warm afternoon sun with longer shadows, and a richer sky |
| Merlion's spiky mane and pipe-like waves | Flowing mane, sculpted wave base and a slimmer water jet |
| Marina Barrage and hotel base were blank blocks | Slimmer gates set further off, a glazed base and shoreline palms |
| Tiled-looking towers, blank café walls, plain planters and palm trunks | New facades, café windows and greenery, timber planters and ringed trunks |
| Teal lane arrows from the artwork missing | Added before each lane change |
| Blurry coin sparkles, washed-out finish banner | Crisp glints and a solid banner |
| Menu cyclist balancing on the spot | Rides past instead, and the runner waves |
| Ride camera looked down too far | Raised, with a lower and wider pace gauge |
| Small menus at 1920 × 1080 | Scaled up 30% |
| Barely audible buttons and weak impacts | Levels raised |
| Added detail slowed the game | About 40% less geometry than before trimming, with little visible change |

## Known limitations

- Characters are realistic but not custom made. Spectators repeat six looks, and each
  loops a single movement.
- Landmarks are simplified, and distances are compressed.
- The camera needs head, shoulders and hips in view. It is labelled an early preview in the game.
- The preview has no multiplayer, accounts, payments, vouchers, saved scores or bike tracking.
