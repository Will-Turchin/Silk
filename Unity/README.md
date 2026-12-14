# SILK for Unity

Open this directory in Unity Hub with **6000.7.0f1** and an activated editor license. Keep it inside the repository. Open **Assets/Silk.unity** and press **Play**. The bootstrap creates the city, player, camera and UI at runtime. The edit-mode scene contains just the bootstrap.

Select **SILK → Build Windows** to create `Build/SILK.exe`. Keep the whole build directory together. The editor reads the playlist and recording from the parent repository. The build processor adds them to StreamingAssets for offline playback. See [asset notes](../ASSETS.md) before distributing media.

## First flight

Press Enter to start. Space, Enter or a click skips the opening. Run with WASD, jump with Space and aim with the mouse. Hold either mouse button to attach a web. Release to coast. Shift dives, E reels, and Space pulls up while attached. R recovers to a roof. The arrow keys change songs. Esc pauses and F3 shows speed, altitude and tension.

## Implementation and differences

The desktop game runs in C# with the built-in render pipeline and legacy mouse input. The original city plan and harbor solids are baked into a binary resource with north mapped to positive Z. Native meshes, procedural facade shaders and nearby box colliders use that resource. The 120 Hz movement solver uses Unity CharacterController collision, two independently routed elastic webs and assisted ray targeting.

The opening plays the first 11.92 seconds of the supplied gameplay capture. Live traversal starts at the launch platform. Character geometry, weather, lighting, traffic, audio effects and menus are simplified. This version omits the detailed pedestrian and air simulations, the full-body rig and the browser post-processing stack. Target selection and collision response can differ. Settings are stored separately in PlayerPrefs.

## Development

- After changing the shared city generator, run `npm ci` and `node --import tsx tools/unity.ts` from the repository root. The baked resource is included so playing does not require Node.
- On Windows, `./tools/check-unity.ps1` from the repository root compiles the player and editor paths against installed Unity assemblies and runs standalone managed checks. Use `-EditorData` for a different editor Data path.
- In Play mode, check opening skip and pause, launch, single and dual catches, edge wrapping, reeling, landings, recovery, playlist changes and settings persistence. Repeat in the built player to verify media packaging and shader inclusion. The standalone checks do not run Unity's import, rendering or collision systems.
