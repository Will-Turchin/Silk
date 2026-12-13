# SILK · Next priorities

Updated 12 December 2026. The playable build covers the traversal loop and a continuous island. The priorities below reflect the latest playtests. The game remains focused on free movement.

## 1. Traversal and camera

- Preserve the clean northbound line in the 20-second benchmark. Add fixed routes for a 90-degree side-street turn, an oblique two-line catch and recovery from a short anchor behind a roof edge. In the current timing sweep some diagonal starts still hit a wall. Compare contacts, reversal time and distance with the current build before changing assistance.
- Test unprompted first jumps with human players using low and high sensitivities. Measure whether they see the cues, learn rising-side releases and find the comfort settings. Automated input cannot evaluate nausea or enjoyment.
- Improve wrist and elbow clearance near projecting balconies and steep overhead anchors. Match the round tank and angled bridge members with tighter physical shapes. Review line bends frame by frame at high load.

## 2. Midtown and the living city

- Add individually authored intersections to break the repeated grid. Start with the billboard district, a residential street and a station entrance. Add more close-range materials and window interiors. Preserve the wide launch avenue and sightlines that make the first dive readable.
- Replace remaining generic side walls, repetitive roof equipment and distant block silhouettes. Test with light from both ends of the street. Improve shadows on small props and fade the transition between decoration tiers.
- Extend pedestrian routing with obstacle avoidance and more contextual actions. Expand vehicle turns, merge handling, bicycle motion and contact with moving vehicles. Avoid visible recycling near the camera.
- Evaluate a local, attributable street and footprint dataset for the next geography pass. Keep a deterministic export and validate any license requirements before including data. Preserve the tuned launch as a separate test fixture.

## 3. Rendering and sound

- Improve glancing reflections and occlusion at the base of towers. Compare screen-space contact shading, local probes and temporal filtering with the current height texture. Preserve clear highlights and shadow detail in golden hour.
- Add more variation to nearby voices, ventilation and wet-road tire noise. Check the mix on speakers and multiple headphone setups. Capture several minutes of stationary ambience to find perceptible loops.
- Add more wind interaction to fine foliage and suit fabric. Keep the visual rotor and audio source aligned across the flight path reset.

## 4. Stability and release

- Profile 30 minutes of continuous traversal with repeated re-entry into earlier cells. Collect heap and GPU resource counts, inspect disposal and distinguish shader compilation from garbage collection. Large inspection warps still cause spikes.
- Extend the existing automated runs to a second browser engine, integrated graphics, different display scaling factors and browser focus loss during a loaded swing. Include a context-loss and restore check.
- Retest the standalone file offline after all asset and bundler changes. Re-run the full viewpoint set, listen to the captured mix, update the measurements in [TESTING.md](TESTING.md) and record a new clip if the launch changes.
