# SILK · Verification

Results recorded 12–13 December 2026 on Windows with a Ryzen 5 5600X, Radeon RX 6900 XT, 32 GB RAM and Chrome reporting ANGLE Direct3D 11. Node 24 ran the deterministic tests. Playwright Core drove the installed desktop Chrome in headless mode. All performance numbers below are local measurements.

## Reproduce

From the project root, install Node.js 24 and run `npm ci` if dependencies are absent. On this workstation npm was absent from PATH. The local npm CLI is available as `node .cache/package/bin/npm-cli.js` in this working directory. Commands below use the standard npm spelling.

| Command | What it exercises |
| --- | --- |
| `npm test` | 21 physics, targeting, opening, structural clearance and traversal tests |
| `npm run benchmark` | Deterministic launch sweep with 13 headings and six catch timings |
| `npm run build` | TypeScript, production bundle, notices and standalone packing |
| `npm run offline` | Opens the standalone file with HTTP networking disabled in Chrome |
| `npm run inspect` | Starts a Vite instance, plays through launch, rescue, pause, resume and F3, then captures camera poses and console errors |
| `npm run inspect -- aim` | Projects six moving web anchors back onto the camera at mousedown, then checks a sky miss with auto-targeting off |
| `npm run inspect -- perf` | Replays approximately 14 seconds of jump, dive and alternating catches, logging intervals between animation frames |
| `npm run inspect -- regions` | Samples seven views for four seconds each after a settling period and checks lake recovery |
| `npm run audio` | Records the post-compressor stereo mix and analyzes amplitude, events, channel differences, pause and resume |
| `npm run capture` | Records a raw MP4 with the canvas video and stereo mix on Chrome with AVC/AAC recording support |

The inspection scripts start and close their own servers. Use `CHANNEL` to select an installed Chromium channel. `SILK_URL` can point the inspection script at an existing development server. The production build excludes the inspection API. The following PowerShell examples keep the reports separate.

```powershell
$env:SIZE = '2560x1440'
$env:OUTPUT = 'artifacts/check/traverse'
npm run inspect -- perf
$env:OUTPUT = 'artifacts/check/regions'
npm run inspect -- regions
$env:SIZE = '1280x720'
$env:OUTPUT = 'artifacts/check/ui'
npm run inspect
$env:OUTPUT = 'artifacts/check/audio'
npm run audio
Remove-Item Env:OUTPUT, Env:SIZE
```

## Night build · 13 December

- **Web aim** — Each of six moving mouse shots at low, level and high surfaces on both sides of the avenue landed within 0.01 pixels of center at click time. Aiming at empty sky with auto-targeting off left the web unattached. The direct range is 2.8–205 m. See the [crosshair report](artifacts/night/aim/report.json).
- **City** — 248 of 250 sampled intersections offered at least one anchor above 158 m with a horizontal northward view from 150 m and default fallback targeting. Each of the 77 skybridges and nine elevated rail routes passed a test of underside targeting and flight clearance below. The opening path cleared the solids, stayed at fixed length during the swing and reached the rooftop. The test sampled the flight at 120 Hz.
- **Playback** — The 7.64 MiB offline build passed full playback, pause, resume, keyboard skip, mouse skip, keymap persistence, graphics changes, dual webs and reel with no HTTP requests or browser errors. Reduced-motion startup went straight to the HUD. The [camera suite](artifacts/night/ui/report.json) also passed.
- **Performance** — A [2560 × 1440 traversal](artifacts/night/perf/report.json) with High quality and adaptive resolution off averaged 119.04 FPS over 1,680 frames. The median was 6.1 ms, the 95th percentile was 12.2 ms and the longest interval was 90.9 ms near the first swing. These results apply to this machine.
- **Sound and preview** — The [stereo test](artifacts/night/audio/audio.json) found zero clipped or invalid samples and verified pause and resume. The [gameplay clip](SILK-gameplay.mp4) runs 25.48 seconds at 1440 × 810 and 60 FPS with 48 kHz stereo AAC. Its [input log](artifacts/video/events.json) records four catches, four releases and a minimum eye height of 9.03 m. The opening 2.2 seconds were rendered again in the game to replace frames lost during recording.

## Simulation results

All 21 tests passed. The suite checks impulse-free attachment, tangential momentum, unilateral slack, release, opposite hand targets, sightline rejection, wrapping and unwrapping, moving vehicle proxies, step clearance, jumping, ledge recovery, late dive catches, bridge traversal and water recovery. An unpowered 100-second pendulum stays within the 0.3% mechanical energy drift bound. A two-web load case runs ten simulated minutes. Identical timed inputs produced identical states in the 24, 30, 60, 120 and 144 Hz comparison. Synthetic sweeps include a 0.025 m beam, 2,000 m/s horizontal approach and 4,000 m/s vertical impact.

The canonical test repeats the same 2,400 fixed steps twice and requires exact result equality. It uses the static plan without live traffic. Jump at tick 10, dive after tick 110, first left catch at tick 380, switch hands every 240 ticks and hold for 180 ticks. Aim slightly toward the avenue center for the first second, then straight north. Distances measure the player's eye, including the low point.

| Same 20-second input | 12 December | 13 December |
| --- | ---: | ---: |
| Successful attachments | 9 | 9 |
| Wall or landing events | 0 | 0 |
| Net northward travel | 1,245.44 m | 1,188.19 m |
| Peak speed | 99.17 m/s | 89.89 m/s |
| First arc minimum height | 4.97 m | 9.02 m |
| First arc rise in two seconds | 33.29 m | 49.80 m |
| Airborne ticks | 2,390 | 2,390 |

The new test requires at least 1,100 m of progress with no contacts on this route. The wider benchmark still produces contacts on some diagonal starts. It prints rounded values, and the no-turn columns average six separate ten-second trials. These trials test sensitivity to timing and aim. They are separate from the canonical run.

## Historical browser results · 12 December

The previous 7.30 MiB standalone file passed the offline flow with zero HTTP requests and zero console or page errors. The test rebound forward movement, reloaded, verified persistence, restored defaults, changed graphics and sky, obtained pointer lock, jumped, attached both lines, held reel, paused and returned to the title. The development flow separately verified pause, resume and visibility of populated F3 data. The 1280 × 720 camera suite captured golden hour, midday, sunset, blue hour, night, overcast and light rain without browser errors.

Frames were inspected at the stationary platform, looking down, on the avenue, along the side street, in a six-metre service alley, at a facade, above the skyline, in a fast injected freefall, during the swing and release, at the park, on the waterfront and through the theater district. Camera poses for distant views are diagnostic relocations. The launch and clip use actual input and physics.

### 2560 × 1440 performance

High preset, render scale 1, device pixel ratio 1, adaptive scaling off. The two final traversal passes used the development renderer with live traffic, audio, lighting and streaming. Timing uses requestAnimationFrame after startup. It measures browser frame delivery and includes scheduling delays. It does not isolate GPU execution.

| Run | Frames | Mean FPS | Median | 95th percentile | 99th percentile | Slowest | Over 17 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2,256 | 160.20 | 6.1 ms | 6.2 ms | 12.1 ms | 24.3 ms | 7 |
| B | 2,246 | 159.42 | 6.1 ms | 6.2 ms | 12.2 ms | 18.3 ms | 1 |

Navigation to the inspection hook took 4.02 and 4.29 seconds. Each launch included initialization and shader warm-up before sampling. The player reached approximately 125 m altitude on the first run and 123 m on the second at the last check. Logged mean physics time was around 0.02 ms per rendered frame. A sampled scene approached two million triangles.

| Settled view, 4 seconds | Mean FPS | Slowest frame |
| --- | ---: | ---: |
| Midtown avenue | 164.21 | 12.2 ms |
| Theater district at night | 164.95 | 6.2 ms |
| Wet avenue | 164.21 | 12.2 ms |
| Park terrace | 164.95 | 6.2 ms |
| Bridge | 164.96 | 6.2 ms |
| Financial district | 164.46 | 12.1 ms |
| Return to launch | 164.96 | 6.2 ms |

An earlier regional run recorded a 139.4 ms interval at the return to launch. After staging array reuse and limiting detail work on relocation, that interval did not recur in the settled samples. A 90.9 ms maximum was still recorded across the full sequence including forced relocations and screenshots. These short tests establish headroom on the target PC. They cannot establish hour-long stability, a guaranteed frame rate or behavior on other GPUs.

### Audio and footage

The separate Web Audio test exercises a real player against controlled nearby vehicle sources. The 48 kHz recording returned zero invalid or clipped samples. RMS rose from −29.0 dBFS in the half-second window ending at 1.5 s to −20.3 dBFS at 4 s. Highest measured sample peak was −3.9 dBFS. Startup took 69.4 ms with the sample bank ready. The run recorded attach, load, hit and release events and verified pause and resume. The captured sound was also auditioned. Randomized sound variations can change these measurements.

### Local evidence

Generated files are ignored by Git. In the current workspace see [traversal A](artifacts/check/traverse/report.json), [traversal B](artifacts/check/repeat/report.json), [regional report](artifacts/check/regions/report.json), [camera suite](artifacts/check/ui/report.json), [audio report](artifacts/check/audio/audio.json) and [stereo recording](artifacts/check/audio/audio.wav).

## Hands-on regression

1. Start from a clean profile. Watch the opening, then return to the menu and skip it on replay. Check that both paths end in the same position. Walk the platform, look at the boots and turn toward the city. Confirm the line indicator responds independently for each hand.
2. Jump facing down the avenue. Listen for increasing pressure, catch during the fall, release as the road drops away, then alternate. Repeat with two lines and E. Check the wrist socket, slack, camera banking and release velocity.
3. Move into a side street. Watch a line wrap around a corner, then clear it. Try to catch empty sky above the skyline. Drop onto a roof and run off the edge. Recover with R.
4. Stand at an intersection for a full signal cycle. Check brake lights, traffic queues, pedestrians and engine location. Repeat in light rain and night. Compare park, river and street ambience.
5. Pause, change the movement and motion settings, resume and compare. Toggle F3. Watch heap, draw counts and cell count while returning to a previously visited street.
