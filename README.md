# Screensaver City

A free, browser-based 3D exploration game: wander a twilight Art Deco city in first or third person and find the easter eggs hidden around it. Desktop and mobile touch.

## Run

```bash
npm install
npm run dev      # http://localhost:5173 (also on your LAN for phone testing)
npm run build    # static site in dist/
```

URL params for testing: `?play` skips the title screen, `?fp` starts in first person, `?at=x,z,yawDeg` sets the spawn (e.g. `?play&at=0,-85,0` = waterfront).

## Controls

- Desktop: WASD move, mouse look (click to lock), Shift run, Space jump, V or scroll wheel to switch first/third person, G guidebook.
- Touch: left thumb joystick, right thumb drag to look, on-screen Jump and 1P/3P buttons.

## Layout

- `src/config.ts`: game name and palette (rename the game here).
- `src/engine/`: input (keyboard, mouse, touch) and toon materials.
- `src/world/`: city generator, landmarks, colliders.
- `src/game/`: player controller + camera, discovery/guidebook.
- `src/content/eggs.ts`: easter egg data. Add an entry + a landmark with the same id.
- `assets/blender/build_assets.py`: builds every 3D model procedurally in Blender and exports `.glb` files. Run it in Blender, then copy the output into `public/models/`.

## Status

Phase 0 done: Main Street, waterfront and far shore built from Blender models (6 Art Deco building variants, lamps, 9 landmark models, player character), 9 easter eggs, saves to localStorage.

## Rebuilding the models

1. Open Blender (5.x), Scripting tab, run `exec(open('assets/blender/build_assets.py').read())` with `OUT_DIR` set to a folder of your choice.
2. Copy the exported `.glb` files into `public/models/`.

Material names drive in-game shading: `pal_<key>` becomes toon-shaded, `emit_<key>` becomes unlit glow. Object names listed in `src/world/landmarks.ts` are animated by the game, so keep them when editing.
