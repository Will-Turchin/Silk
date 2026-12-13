# SILK · Development status

**13 December 2026 · Night build**

Open [SILK.html](SILK.html) directly in desktop Chrome. The [gameplay capture](SILK-gameplay.mp4) shows the opening and four swings. The [six-view gallery](SILK-screenshots.jpg) shows the current build. There is also a web distribution under `dist/`. No deployment or account setup is required.

## Implemented and exercised

| Area | Current build |
| --- | --- |
| Opening | Skippable 12-second bridge leap, inverted skyline, web catch, swing and landing in the playable city. Audio from the supplied reference, pause and resume, automatic skip for reduced motion |
| Traversal | 120 Hz simulation, interpolation, gravity, drag, dive, air steering, jump and pull-up, two independent elastic lines, geometry queries, corner bends, assisted take-up, powered reel, high-speed sweeps, landing and rooftop recovery |
| Aiming | Center-screen hits take priority for either hand. A cyan dot shows a direct hit, white ticks show assisted candidates and a Physics setting switches off targeting on misses. |
| View | Mouse look and pointer lock, dynamic field of view, bounded bank, lag and vibration, pose-driven arms and legs, flexing fingers, reactive strands, reduced motion |
| Environment | Seeded island with 1,304 blocks and 8,668 lots, 2,299 buildings at least 150 m high, 77 skybridges, nine monorail lines, Midtown launch, stepped landmark towers, theater district, residential blocks, a continuous northern park, southern commercial core, docks, bridges and boats |
| Street life | Signal-controlled nearby traffic, parked vehicles, cycling, moving pedestrians, joggers, crossings, storefronts, street signs, steam, vegetation, rooftop birds, wind-driven laundry and a helicopter |
| Lighting | Night by default with six alternate presets. Halftone print, colored outlines, motion lines, blue haze and neon accents. Two shadow scales, view-dependent glass, projected rooms, wet paving, haze, bloom and filmic tone mapping |
| Sound | Generated sample bank, stereo wind layers, line and landing events, nearby engines and brakes, spatial ambience, filtering, convolution, independent volume controls and output compression |
| UI | Live menu, pause, camera and physics controls, remapping, local preferences, graphics and accessibility controls, contextual reticle, optional speed and altitude, F3 diagnostics |
| Delivery | Type-checked source, lockfile, standalone offline HTML, web build, credits, automation, test reports, screenshots and video |

## Night build checks

The browser crosshair test fired at both sides of an avenue while descending. All six web anchors projected within 0.01 pixels of the center of the screen at the instant of the click. The test also confirmed that firing into open sky with auto-targeting disabled leaves the hand free. The 20-second launch test traveled 1,188.19 m north with nine catches and zero contacts. See [verification](TESTING.md).

## Earlier playtests on 12 December

- Added the projecting launch platform to open the view down the avenue and let a short forward jump clear the roof. Adjusted the first catch for a low pass over traffic.
- A repeatable high-speed catch selected a short line that reversed the player near a rooftop. Candidate scoring now considers line length at cruising speed and offers a higher point on the same wall. The 20-second route advanced from 746.99 to 1,245.44 m and went from one collision to zero. The test now checks for that regression.
- Street-level captures exposed missing pavement markings and unstable depth at long range. Revised the road surface and depth handling. Replaced duplicate shop fronts in service alleys with a different wall treatment, shutters, utilities and drains.
- Separated park footpaths and trees from the normal street grid. Added lake recovery. Made nearby vehicle bodies support swept collision while excluding them from web targeting.
- Reworked the lighting around the HDR sky, warmed street, suit and line shaders before play, reduced distant leaf work, reused instance staging buffers and limited nonessential detail work after relocations.
- Added offline playback tests, isolated stereo capture and multi-region profiling. The previous build passed the 15 automated tests, offline flow, screenshot suite, audio regression and two 1440p traversals. See [measurements and methodology](TESTING.md).

## Scope and known gaps

The city uses a compressed, straightened grid, authored landmarks and procedural buildings. It has no surveyed map data or explorable room interiors. The geometry and materials remain stylized at close range. There is visible repetition in window patterns, roof equipment and street furniture. Trim, tree canopies, railings and many small objects are decorative. Rounded or angled structures use approximate collision shapes. Some close views can show intersection or detail changes.

Traffic and pedestrians are local simulations. Crossings, group behaviors and turns are simplified. Moving vehicles have collision proxies without full rigid-body response. Reflections use a city height texture, sky sampling and material approximations. Atmospheres are selectable presets. Crowd and machinery sounds are synthesized. The moving trains participate in collision. Only the fixed track and supports accept webs.

The browser tests used Chrome on the target machine. The current evidence supports high average frame rates there. Occasional long frames, forced-relocation spikes and variations with background load remain. Long unattended browser sessions, additional hardware and independent human comfort testing are still open. See the [roadmap](ROADMAP.md) for the next changes.
