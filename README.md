# AETHER

An immersive, browser-based interactive 3D cosmic sandbox rendered in real time with WebGL, Three.js, React Three Fiber, and custom GLSL shaders.

> **Simulation Note:** AETHER uses physics-inspired, simplified gravitational and orbital models designed for real-time interactivity and visual clarity, not scientifically validated N-body astrophysics.

## Features

- **Galaxy Explorer (Milestone 1)**: Procedural spiral galaxy with animated stars, nebula ribbons, core glow, deep starfield, 4 camera viewpoints (`Overview`, `Core`, `Outer Rim`, `Zenith`), smooth GSAP transitions, adaptive quality tiers, loading overlay, reduced-motion support, and graceful WebGL fallback.
- **Gravity Engine (Milestone 2)**: Place up to 6 gravity wells or mini black holes directly onto the tilted galactic plane, spawn a binary black-hole pair, adjust strength & influence radius, convert wells between Gravity Well and Black Hole, or toggle central **Singularity** mode.
- **Persistent Orbital Physics (Milestone 2.5)**: Continuous gravitational integration with persistent particle positions & velocities, GPU ping-pong simulation with automatic CPU fallback, orbital tracer trails, pause/resume, and reset orbits.
- **Planet Forge (Milestone 3)**: Seeded procedural generation across 5 archetypes (`Terrestrial`, `Oceanic`, `Volcanic`, `Frozen`, `Gas Giant`) with terrain relief, clouds, atmosphere scattering, planetary rings, axial tilt, live lighting, and local browser saving.
- **Universe Editor (Milestone 4)**: Custom central star, up to 8 orbiting planets, moons, rings, interactive drag-to-reposition orbits, object inspector, local solar-system save/restore, and **versioned JSON export/import** with safe validation.
- **Cinematic Universe Explorer (Milestone 5)**:
  - **Nebula Environments**: 3 procedural shader themes (`Azure Expanse`, `Violet Nebula`, `Crimson Dawn`).
  - **Hyperspace Travel**: Real-time GPU line-streak warp transition with blue/violet glow, acceleration/deceleration curve, skip button, and reduced-motion alternative.
  - **Planet Flybys**: Smooth camera approach and close-up orbit around any planet's actual procedural model in the Universe Editor, with seamless return to the system.
  - **Cinematic Mode**: Clean HUD-free automatic camera choreography with Pause/Resume, PNG Snapshot capture, and Escape exit.
  - **Interactive Star Map**: SVG constellation navigation linking the Galaxy, Planet Forge, Helios System, and all locally saved solar systems.
  - **Ambient Audio**: Opt-in procedural Web Audio API ambience and subtle hyperspace whoosh effects with volume & mute controls (zero downloaded audio files; disabled until enabled by the user).

## Tech Stack

- React 19 + TypeScript + Vite 8 (Rolldown code splitting)
- Three.js + React Three Fiber + `@react-three/drei` + custom GLSL shaders
- GSAP (camera choreography)
- Zustand (simulation & UI state)
- Web Audio API (procedural ambient synthesis)
- Vitest (unit & regression tests)
- Playwright (desktop & mobile Chromium smoke tests)

## Getting Started

Use Node.js 22.12 or later in the 22.x series and npm. Run these commands from the project root, then open the local URL printed by Vite.

```bash
npm ci
npm run dev
```

On Windows PowerShell where script execution policies restrict `npm.ps1`, use `npm.cmd`.

### Available Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check (`tsc -b`) and build production bundle to `dist/` |
| `npm run preview` | Serve the production build locally on port `4173` |
| `npm run typecheck` | Run TypeScript strict type-checking without emitting files |
| `npm test` | Execute Vitest unit & regression tests |
| `npm run test:e2e` | Run Playwright smoke tests (desktop & mobile Chromium) |

## Testing

Run `npm run typecheck` and `npm test` for local checks. For desktop and mobile smoke tests, install Chromium once with `npx playwright install chromium`, then run `npm run build` and `npm run test:e2e`. Playwright serves the production build on port 4173. Generated screenshots stay in `e2e/screenshots/`.

## Keyboard Shortcuts

- `1` / `2` / `3` / `4` — Overview / Core / Outer Rim / Zenith viewpoints
- `M` — Toggle Interactive Star Map
- `P` — Toggle Planet Forge
- `E` — Toggle Universe Editor
- `C` — Toggle Cinematic Mode
- `B` — Toggle central Black-Hole (`Singularity`) mode
- `G` — Toggle Gravity Engine drawer
- `S` — Toggle Star Clusters & Sectors drawer
- `Space` — Pause / resume simulation
- `R` — Reset camera and simulation defaults
- `Esc` — Exit flyby / cinematic mode / star map / placement mode / drawers

## Screenshots

These Chromium captures show the live WebGL scenes.

| Galaxy Explorer | Gravity Engine |
| --- | --- |
| ![?Galaxy Explorer](docs/screenshots/galaxy-explorer.webp) | ![?Gravity Engine](docs/screenshots/gravity-engine.webp) |

| Planet Forge | Universe Editor |
| --- | --- |
| ![?Planet Forge](docs/screenshots/planet-forge.webp) | ![?Universe Editor](docs/screenshots/universe-editor.webp) |

| Hyperspace Travel | Cinematic Mode |
| --- | --- |
| ![?Hyperspace Travel](docs/screenshots/hyperspace-travel.webp) | ![?Cinematic Mode](docs/screenshots/cinematic-mode.webp) |

## Architecture

- `src/core/` — Pure deterministic TypeScript logic (PRNG, galaxy math, camera presets, device tiers, plane raycasting, gravity math, particle physics, planet forge, universe editor + JSON import/export, explorer themes/star map, procedural Web Audio).
- `src/scene/` — React Three Fiber 3D scenes (`GalaxyScene`, `GalaxyPoints`, `GravityWellsLayer`, `OrbitalTrailsLayer`, `PlanetForgeScene`, `UniverseEditorScene`, `NebulaBackdrop`, `HyperspaceLayer`, `CameraRig`) and GLSL shaders in `src/scene/shaders/`.
- `src/store/` — Zustand global state (`useAetherStore.ts`).
- `src/components/` — Floating HUD overlays, drawers, Star Map, loader, error boundary, and WebGL fallback.
- `src/__tests__/` — Vitest unit & regression tests (including screen-space reprojection tests for galaxy-plane placement).
- `e2e/` — Playwright desktop & mobile Chromium smoke tests.

## Known Limitations

- **Software WebGL Benchmarks:** Automated Playwright frame-rate samples (`~6–14 FPS`) run on headless Chromium SwiftShader software rendering and do **not** represent physical GPU performance.
- **Bundle Size:** The isolated `three-core` vendor chunk is `~753 kB` (`~190 kB` gzipped), standard for Three.js WebGL core. Application code (`index`) is `~173 kB` (`~46 kB` gzipped).
- **Local Persistence:** Planets and solar systems are stored locally in `localStorage` (no cloud accounts or backend required) and can be backed up or shared via JSON Export/Import.

## GitHub Pages deployment

For a project site hosted at `/<repository-name>/`, use the included [Pages workflow](.github/workflows/deploy-pages.yml).

1. In the GitHub repository, open **Settings ? Pages** and choose **GitHub Actions** as the source.
2. Once ready to publish, run **Deploy AETHER to GitHub Pages** from **Actions** or push to `main`. Every push to `main` triggers the workflow.
3. Check the deploy job for the published URL. The workflow sets `VITE_BASE_PATH` to the repository path and publishes `dist/`. For a root site, change the base to `/` before deploying.

## Portfolio

See [docs/PORTFOLIO.md](docs/PORTFOLIO.md) for the concise project description and 60–90 second cinematic demo sequence.

## License

Private project. No external copyrighted media or audio assets are included.
