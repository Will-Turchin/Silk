# SILK for Unity

Open this folder in Unity Hub with **6000.7.0f1** and an activated editor license. Load **Assets/Silk.unity** and press Play. The edit-mode scene contains a bootstrap that builds the district meshes, player, camera, opening and interface at runtime.

Select **SILK → Build Windows** to create `Build/SILK.exe`. Keep the entire player directory together. The build processor copies the playlist from the parent repository's `public/songs` and includes the font license. See [asset credits](../ASSETS.md) before distributing media.

## First flight

Press Enter to start. Space, Enter or a click skips the opening. Move with WASD, jump with Space and aim with the mouse. Hold either mouse button to attach a line. Release to coast. Shift dives, E reels and Space pulls up. R recovers to a roof. The arrow keys change songs. Esc pauses and F3 shows speed, altitude and tension.

## Art and animation

- [SilkKit.blend](../SilkKit.blend) contains four editable models in metres. [printshop.py](../tools/printshop.py) generates the scene, a Y-up mesh library with per-face colors, and a seamless three-channel pigment map. Run the script through Blender Core with `--empty` to regenerate them. Regeneration replaces the generated source file, so save hand edits separately first.
- [plates.py](../tools/plates.py) bakes the costume, posters, lettering and fonts using Python with resvg-py, fonttools and the Barlow Condensed files in the archived web dependencies. The baked resources ship with the project.
- [City.cs](Assets/City.cs) reads the existing Manhattan layout, generates face coordinates and builds district meshes. [RoofKit.cs](Assets/RoofKit.cs) instances the Blender meshes and [Street.cs](Assets/Street.cs) generates street furniture, fire escapes and pedestrians. The camera renders these through the built-in pipeline. The instanced material in Resources keeps the shader variant in standalone builds.
- The city, sky and suit shaders share [Print.cginc](Assets/Resources/Print.cginc). Pigment follows the surfaces. The camera pass uses logarithmic distance in alpha to draw edges, then applies halftone, dry hatching, print offsets and light bleed.
- [Opening.cs](Assets/Opening.cs) drives an articulated figure in the live city. Joint poses sample at 12 Hz while camera travel and the swing arc remain continuous. The controller still simulates traversal at 120 Hz. The short audio excerpt is bundled separately from the playlist.

## Verification

Run [check-unity.ps1](../tools/check-unity.ps1) from the repository root for player/editor compilation and managed tests. The script accepts `-EditorData` to select a different editor Data directory.

For visual checks, invoke the editor in batch mode with `-projectPath Unity -executeMethod SilkBuild.Proof -quit` from the repository root. Run `Build/Proof/SilkProof.exe` inside this folder. This special build uses isolated defaults and writes camera frames to `artifacts/unity` in the parent repository. It exits after the test sequence and is separate from the playable build. Camera captures exclude the immediate-mode GUI.

The [original layout generator](../tools/unity.ts) is archived with the deprecated browser code. Only layout changes require rebuilding `Assets/Resources/Manhattan.bytes`. The checked-in resource is enough for playing, editing and building the current game.