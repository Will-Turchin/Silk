# SILK · Design

## The first leap

A masked figure crouches on a skybridge pylon 328 metres above Midtown. A close-up cuts to the leap, a view down the avenue and the inverted skyline. The web catches an east-side tower and carries the character back to the rooftop. Skipping goes to the same position with both webs released.

A maintenance platform projects from a Midtown office roof, 148 metres above the road. The yellow lip, bolts, nearby facade, feet and small moving cars establish scale. The starting direction looks a little toward the open avenue. The player can stay on the platform, step off or jump. The world has no scoring, authored route, missions or failure screen.

In a dive the fingers spread, peripheral blur builds and the wind rises. A catch closes one hand. The line straightens, the sound changes under load and the camera yields slightly to acceleration. On the rising side, letting go carries the body along the tangent. The lower the catch, the less room there is to redirect the fall. Let the reticle and sound convey this. Keep prompts brief.

## How to shape a swing

- Use the cyan dot to place either web at the exact point under the crosshair on a reachable surface. The range is 2.8–205 m. A held button retries when a valid point comes into reach.
- Look along an open avenue to bias the hands toward opposite facades. Small white ticks mark the assisted points. Disable **Auto-target when aim misses** in Physics to require a direct hit.
- Keep forward input aligned with travel for help holding the avenue. Ease off to let a side anchor carry you around its corner. A second anchor pulls independently.
- Release early to carry speed down the street. Wait until the climb to exchange speed for height. Reel with E to tighten a turn or rise from a low catch. A jump during a catch adds a limited pull.
- If a route runs out of anchors, land and run or press R. Street and wall contacts slide and recover without damage. Water contact returns the player to a roof.

### Default tuning

| Control | Starting value | Design purpose |
| --- | ---: | --- |
| Gravity | 19 m/s² | Shorten the fall through a tall street canyon |
| Dive | 1.72 × gravity, 0.46 × drag | Increase descent and preserve high speed |
| Quadratic drag | 0.00135 m⁻¹ | Bound speed without a hard limiter |
| Forward acceleration | 13 m/s² | Let the player work into an arc, taper at speed |
| Steering, assist | 1, 1 | Turn perpendicular to travel and compensate for small clearance errors |
| Elasticity, damping | 1, 1 | Soften the catch and dissipate radial bounce |
| Retraction | 17 m/s | Shorten under power with a load limit |
| Vertical field of view | 70° | Maintain a readable horizon and peripheral hand space |

The default traversal deliberately adds energy through input, assisted take-up and retraction. Use the unpowered tests in [TESTING.md](TESTING.md) when evaluating physical energy conservation. The camera never steers the player's yaw toward an anchor.

## Identity and geography

The black suit has scarlet fingertips, lens surrounds and a spray-painted chest emblem. Cyan and crimson rim light separate the figure from the blue-violet skyline. The city uses halftones, ink edges, offset colors and motion lines. Window materials use projected rooms, reflections and different lighting temperatures. Service doors, grates and utility runs distinguish the backs of shops from avenue fronts.

The island compresses the distance between districts. The two stepped crowns frame the first runs through Midtown. The park breaks the grid in the north. The theater district concentrates animated signs south of the start. Staggered corner towers provide overhead catches through residential blocks. Elevated trains and illuminated bridges add cross-street routes at different heights. Bridges give long, exposed crossings. Anchor scarcity deliberately changes the rhythm over open water and lawns.

## Sound and comfort

Wind, line noise and city ambience have separate controls. The web uses a launch transient, a surface-dependent catch, load vibration, reel and release. At street height individual engines, footsteps and pass-bys emerge from the distant city bed. Only the opening has music. First launch respects the browser's reduced-motion preference. Settings are saved locally when available. No accounts or remote services are needed.
