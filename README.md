# CHRONOS — The Lost Observatory

[![CHRONOS — The Lost Observatory](docs/preview.png)](https://chronos-observatory.pages.dev/)

**▶ Play: [chronos-observatory.pages.dev](https://chronos-observatory.pages.dev/)**

A 2D puzzle adventure in a Greek sanctuary beneath a Renaissance villa. Syracuse, 1589: the astronomer Lucia Varenna has vanished after restoring an ancient bronze engine, the Sphaira. Follow her journal through three sealed chambers and find out where she went.

Built with **PixiJS 8**, **TypeScript** and **Vite**. All art is drawn procedurally with PixiJS Graphics, and all sound is synthesised with the Web Audio API, so the game ships no image or audio files.

## Gameplay

| Chamber                 | What the player does                                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **Hall of the Sphaira** | Find the drive wheel in a wine amphora, fit it to the gear train, open the bronze iris, align three geared rings, open the carved relief.  |
| **Mirror Gallery**      | Read a painted pinax, open a dial-locked pyxis, light a taper at the brazier and then the lamp, drain the fountain for the missing mirror. |
| **Orrery Dome**         | Trace a constellation remembered from the first chamber, solve a sliding sun mosaic, then align three planets with coupled levers.         |

The **Atrium** connects the chambers, which unlock one after another. Journal pages, an inventory and contextual hints carry the story; progress is saved automatically.

### Controls

- **Drag** a ring to turn it, or **click** it to advance one notch
- **Click** objects to examine or use them; select an inventory item, then click where to use it
- **M** toggles sound, **Esc** returns to the Atrium
- **Hint** in each chamber gives progressively stronger hints

## Getting started

Requires Node.js 22.12+ (Vitest 5 does not support Node 20).

```bash
npm install
npm run dev        # development server with HMR
npm test           # unit tests (Vitest)
npm run build      # type-check and production build into dist/
npm run preview    # serve the production build locally
```

## Architecture

```
src/
├── main.ts            Entry point: loads web fonts, starts the game
├── config.ts          Design resolution (1920×1080), palette, fonts
├── core/              Game shell: Application, scene manager, tweens, save data
├── puzzles/           Pure puzzle logic with no rendering, fully unit-tested
├── scenes/            Title, Atrium, three rooms and the finale
├── entities/          Interactive objects: rings, mirrors, levers, inspectables
├── art/               Procedural architecture, ornaments, starfield
├── fx/                Glow textures, beams, sparks, dust
├── ui/                Buttons, captions, HUD, text styles
└── audio/             Synthesised Web Audio sound engine
```

Key decisions:

- **Fixed design resolution with letterboxing.** The whole world lives in 1920×1080 design space and a single `world` container is scaled to fit the screen, so no object needs to know the window size.
- **Logic separated from presentation.** `puzzles/` contains plain TypeScript classes such as `RingPuzzle`, `traceBeam` and `OrreryPuzzle`. Scenes only translate input into puzzle calls and puzzle state into visuals. This keeps the rules testable without a browser, and the tests prove each puzzle is solvable.
- **One game loop.** Only `Game` subscribes to the PixiJS ticker. The `SceneManager` forwards updates to the active scene, so destroyed scenes can never keep receiving frames.
- **Explicit lifecycle.** Each scene owns its `Tweener` and clears it before calling `view.destroy({ children: true, context: true })`, which also frees `GraphicsContext` geometry.
- **Cheap glow.** Soft lights are additive sprites that share one generated radial-gradient texture, so they batch into a single draw call instead of running blur filters every frame.
- **Validated saves.** Progress is stored in `localStorage` and validated on load. Corrupt or foreign data is ignored, and blocked storage simply falls back to an in-memory save.

## Deployment (Cloudflare Pages)

| Setting                | Value           |
| ---------------------- | --------------- |
| Build command          | `npm run build` |
| Build output directory | `dist`          |
| Node version           | 22              |

## License

[MIT](LICENSE) © 2026 Yehor Hukov
