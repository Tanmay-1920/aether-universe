# AGENTS.md — AETHER Development Rules

Guidelines for all coding agents working on the AETHER interactive 3D universe project.

## Core Principles

1. **Real-Time WebGL First**
   - Always render actual Three.js / React Three Fiber geometry and GLSL shaders. Never substitute static background images or videos for 3D elements.
   - Prefer `BufferGeometry` or `InstancedMesh` for high-count elements (stars, dust, particles).

2. **Performance & Memory Hygiene**
   - Never call React `setState` or trigger React re-renders inside `useFrame` or `requestAnimationFrame` loops.
   - Read live simulation parameters inside `useFrame` via `useAetherStore.getState()` or mutable refs.
   - Always dispose created `BufferGeometry`, `ShaderMaterial`, and textures inside `useEffect` cleanup handlers.
   - Always remove DOM and WebGL event listeners on unmount.
   - Adapt particle budgets and pixel ratio caps to device capabilities (`src/core/deviceTier.ts`).
   - Preserve graceful fallback behaviour (`WebGLFallback`, `SceneErrorBoundary`, `webglcontextlost`).

3. **Accessibility & Responsiveness**
   - Respect `prefers-reduced-motion` in both CSS and 3D animation/camera transitions.
   - Maintain keyboard navigability and visible `:focus-visible` states for all HUD controls.
   - Ensure full-viewport responsiveness across desktop and mobile aspect ratios.

4. **Design Direction**
   - Deep black (`#020309`), midnight navy (`#060d24`), electric blue (`#38bdf8`), indigo (`#6366f1`), and violet (`#8b5cf6`).
   - Restrained, cinematic typography and minimal floating controls. Avoid generic dashboard cards.

5. **Code Organization**
   - `src/core/`: Pure deterministic TypeScript logic (PRNG, galaxy math, camera presets, device tiers). Must remain testable in Node without a browser DOM.
   - `src/scene/`: React Three Fiber components and GLSL shaders (`src/scene/shaders/`).
   - `src/store/`: Zustand global state.
   - `src/components/`: Minimal UI overlays, loader, error boundary, and fallback.
   - `src/__tests__/`: Vitest unit tests covering deterministic core logic and state transitions.
   - `e2e/`: Playwright smoke tests verifying real browser rendering, navigation, and responsive layout.

6. **Verification Discipline**
   - Work in complete milestones. Wait for approval before major architectural changes.
   - Before finishing a milestone: run `npm run build`, `npm test`, `npm run test:e2e`, and visually inspect real browser screenshots.
   - Do not add backend services, external AI APIs, or copyrighted assets/music.
   - Do not claim performance numbers without running actual benchmarks.
   - Do not deploy or publish unless explicitly requested.
