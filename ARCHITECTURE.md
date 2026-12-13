# SILK · Architecture

## Runtime

Strict TypeScript, Vite, Three.js r180, WebGL2 and Web Audio run entirely in the browser. Keeping one renderer allows the offline build to use the same shaders and lighting as the development version. There is no backend. The visual and audio assets are either local or built at runtime. See [ASSETS.md](ASSETS.md).

`src/main.ts` loads the sky while constructing the plan, collision index, renderer and audio bank. A street-level warm-up includes skinning, tire materials, the suit and line materials before the camera moves to the main menu. The main loop has four states.

| State | Behavior |
| --- | --- |
| Home | A slow push frames the masked character on the skybridge. The city clock advances. |
| Intro | `render/opening.ts` directs the camera, the 12 fps character poses, glass shards and web. `render/flight.ts` moves the figure from the bridge through a time-adjusted fall, a fixed-length swing and a rooftop landing. Skip and natural completion share a reset to the launch platform. |
| Play | Read held input, advance physics, interpolate the camera, solve the limbs, stream the world, update audio and draw the film pass. |
| Paused | Clear held keys and pointer lock, fade and suspend audio, freeze simulation and refresh the background at reduced frequency. |

`src/input.ts` owns pointer lock and action state. `src/ui/` owns configuration, persistence, bindings, menu and HUD. The F3 overlay reports CPU frame intervals, render counters, physics cost, active detail cells, position, velocity, line load, anchor position and material, and JS heap if the browser exposes it. The development-only `?inspect` entry exposes a test hook. Production excludes it.

## Motion and contact

Coordinates are metres with Y up. North is −Z. Position denotes the eye, 1.7 m above the soles. Time is in seconds.

- `physics/settings.ts` defines the shared tuning and 120 Hz interval. `player.ts` buffers jump edges and handles catch and release before consuming accumulated steps. It interpolates the two latest simulations for rendering. The app caps elapsed simulation time per frame at 100 ms to limit catch-up work after a stall.
- `physics/world.ts` bins static axis-aligned solids into 48 m XZ cells. Slab intersection handles both unobstructed rays and swept body tests against expanded bounds. A sweep resolves up to six contacts, preserving the tangential component. Nearby vehicle hulls participate only in body collision. Rooftop recovery checks headroom on several potential ledges.
- `physics/target.ts` uses the last rendered eye and center ray for both HUD preview and web placement. A direct hit 2.8–205 m from the player with a clear line from the physical body takes priority for either hand. Only a miss with auto-targeting enabled triggers scoring of alternate points on visible faces. Handedness, view direction, velocity, estimated bottom clearance, time to street impact, distance and line length all matter. Fast travel favors a higher anchor when a short line would reverse direction. A final ray must hit the proposed point first. A held button checks direct hits each frame and retries assisted searches after 75 ms.
- `physics/web.ts` stores the paid-out length, ordered bend points and length beyond the closest pivot. Only positive extension develops radial tension. Spring, radial damping and winch speed contribute to the load, with two half kicks per step. Slack is unilateral. A winch stalls under excessive load. The two ropes are applied in opposite order on the second half step. Each route can contain up to five bends plus the anchor. Impossible routes release. A new line starts at the current separation, and releasing it leaves velocity intact.
- `render/camera.ts` uses raw look angles plus bounded acceleration feedback and speed-dependent lens effects. `body/` creates and skins the suit, solves each two-link limb, poses the digits and routes animated strands from the wrist sockets. The physical line starts at the player origin. Cosmetic deflection is independent of the constraint.

## City data and rendering

`world/plan.ts` generates 1,304 blocks and 8,668 lots, including setbacks, equipment, anchors and the launch platform. The nominal grid is 172 × 84 metres. Varying the row width gives the southern taper. `harbor.ts`, `park.ts` and `district.ts` add their solids before the player builds the static index. The plan includes 77 elevated bridges plus nine monorail lines. `world/transit.ts` renders the spans, runs 27 trains and supplies nearby body collision proxies. Webs can attach to the fixed tracks and the bridges. Keep geometry changes and colliders paired. The index does not rebuild when the detail tier changes.

`world/city.ts` keeps the main skyline as instanced shells grouped into two-by-four block clusters. `architecture.ts` adds trim, roof fittings, shops, service lanes and fire escapes around the camera. The scheduler considers the current eye and a 0.9 second velocity prediction. Distance thresholds have hysteresis. Nearby cells take precedence, then the rest share a 1.8 ms construction budget per frame, with a larger allowance after relocation. `batch.ts` recycles typed staging arrays across cells and disposes the old instance streams.

`world/facade.ts` projects per-window rooms and traces reflection rays against a 1,024 × 2,048 city height texture. Local roughness, metalness, grime, joints and window dimensions vary by material. `render/light.ts` uses a graded HDR panorama, hemisphere fill, distance haze and two shadow maps for one sun. The near map tracks the camera at a snapped texel scale. The wider map refreshes on significant movement or lighting changes. The shader modifies Three.js chunks. Recheck the shadow and fog injection points on any Three.js upgrade.

`render/film.ts` renders HDR color into a half-float target, preferring reversed depth with a float depth texture when available. A reduced-resolution separable bloom pass feeds a composite with radial blur, rain, vignette, ACES filmic tone mapping and grain. The final print treatment adds color separation, ink contours, rotated halftones, hatching and speed lines. Exposure responds to height and the selected atmosphere.

| Preset | Maximum linear scale | MSAA samples | Near / wide shadow sizes | Near / detail radii |
| --- | ---: | ---: | --- | --- |
| Performance | 75% | 0 | 1,024 / 1,024 | 161 / 340 m |
| Balanced | 90% | 2 | 1,536 / 2,048 | 195 / 490 m |
| High | 100% | 4 | 2,048 / 3,072 | 235 / 640 m |

Pixel ratio is capped at 1.5 before scaling. Adaptive resolution checks two-second windows and lowers scale below 52 FPS or raises it above 67 FPS, down to a 56% floor.

## Life and sound

`street/traffic.ts` maintains a moving window of lane queues with seeded arrivals, following distance, lights, intersection clearance and right turns. `vehicles.ts` batches the fleet, wheel motion, contact shading, light pools and local collision proxies. `people.ts` uses timed crossings, block paths, park paths, near animated instances and cheaper distant pedestrians. The street module also owns signs, paving, trees, steam and street furniture. `world/air.ts` shares a helicopter path with audio and animates rooftop activity. Distant agents are recycled when the player moves away.

`audio/bank.worker.ts` builds PCM buffers while the world loads. If it cannot run, the same generator is called locally on start. Starting the game creates the AudioContext. The embedded opening excerpt runs through an independent gain into the master bus. It pauses and resumes with the camera sequence. The simulation emits attachment, tautness, release, jump, landing and impact events. `audio/movement.ts` uses the surroundings and player motion to modulate wind, material sounds and line vibration. `audio/streets.ts` reserves five spatial engine voices by vehicle identity, applies occlusion and relative velocity, and blends location-specific beds and accents. `audio/mixer.ts` uses HRTF panning, interpolated parameters, a generated stereo convolution response and a high-ratio master compressor. Continuous control updates target up to 44 Hz. Transients are consumed every frame.

## Delivery

`npm run build` runs the strict type check, Vite and `tools/standalone.mjs`. The packer embeds CSS, fonts, vector artwork, JS, worker, MP3 and HDR data into `SILK.html`. A single JS chunk is intentional for this portable build. The ordinary `dist/` folder can also be served over HTTP. Re-run the offline test after modifying asset references or changing Vite.
