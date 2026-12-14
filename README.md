# SILK

For the native Unity 6 desktop port, open [Unity](Unity/) in Unity Hub, load [Silk.unity](Unity/Assets/Silk.unity) and press Play. See [Unity setup, build and differences](Unity/README.md).

Open [SILK.html](SILK.html) in desktop Chrome with hardware acceleration enabled. The game and all its assets are bundled in that file. A keyboard, mouse and headphones work well. [Watch the gameplay capture](SILK-gameplay.mp4) or [browse six views](SILK-screenshots.jpg).

## Night flight

**Start** plays a 12-second bridge leap, inverted skyline and web catch before control passes to you on the launch platform. **Space**, **Enter** or a click skips the sequence. **Esc** pauses it. Starting again from the main menu replays it. **Reduce motion and skip opening** bypasses it automatically.

Night is the default. The first launch after the update keeps saved bindings and other settings and switches the atmosphere to Night. Change it under **Settings → Graphics**. The opening uses a short soundtrack excerpt from the supplied movie clip. Adjust it under **Settings → Audio → Opening music**.

## Web aiming

A **cyan dot** means either hand will attach at the crosshair. Aim at a visible wall, roof, bridge or rail beam 2.8–205 m away. To set two different anchors, keep holding the first button, turn and fire with the other hand. Moving trains and small decorative details do not provide anchors.

When you aim into open air, white ticks preview assisted catches. For crosshair-only play, switch off **Settings → Physics → Auto-target when aim misses**. The separate **Swing assistance** slider controls how much help you get during a swing.

## First swing

On the rooftop, hold **W**, tap **Space** and look along the avenue. Once you clear the ledge, hold **Shift** briefly to dive. Release Shift and hold **left mouse** while the street is still well below you. Let go as the line carries you upward. Catch the opposite side with **right mouse**. You can also hold both buttons.

| Input | Action |
| --- | --- |
| Mouse | Look and aim the next web |
| W A S D | Run, steer or lean into a turn |
| Left / right mouse | Hold an independent line, release to coast |
| Space | Jump or apply a short pull while attached |
| Left Shift | Dive |
| E | Reel in attached lines |
| R | Recover on a nearby rooftop |
| Esc | Pause and change settings |
| F3 | Toggle performance and web data |

**Settings** includes remapping, camera comfort, seven lighting and weather choices, three graphics presets, independent audio levels and physics tuning. Each tab has its own reset. Use **Accessibility → Reduce motion and skip opening** to suppress banking, shake, speed zoom, bob and blur. Enable speed and altitude there if you want to compare swings.

The launch faces north. Follow the avenue for the park, turn around for the billboard district and continue south for the waterfront towers. Look east for the river bridges. Swing over or under the enclosed skybridges and elevated trains. Webs can catch the fixed beams and towers. The first elevated crossing is three blocks north of the launch. The layout is a compressed, procedurally authored interpretation of Manhattan.

## Source and builds

Use Node.js 24 and npm. Run `npm ci`, then `npm run dev` for the development server. Run `npm run build` to type-check, generate the web distribution in `dist/` and replace the standalone game. Use the standalone file for direct opening. The source `index.html` needs Vite.

- [Design and controls](DESIGN.md)
- [Architecture](ARCHITECTURE.md)
- [Development status](PROGRESS.md)
- [Next priorities](ROADMAP.md)
- [Credits and licensing](ASSETS.md)
- [Tests, benchmarks and limitations](TESTING.md)
