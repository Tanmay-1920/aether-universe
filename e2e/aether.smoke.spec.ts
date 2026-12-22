import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR = 'e2e/screenshots';

test.describe('AETHER Cosmic Foundation & Gravity Engine', () => {
  test('renders real WebGL galaxy, nebula arms, and dismisses loader', async ({
    page,
  }, testInfo) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/');

    const loader = page.getByTestId('loading-overlay');
    await expect(loader).toHaveAttribute('aria-hidden', 'true', { timeout: 20_000 });

    const canvas = page.locator('canvas');
    await expect(canvas).toBeVisible({ timeout: 25_000 });
    await expect
      .poll(async () => (await canvas.boundingBox())?.width ?? 0, { timeout: 10_000 })
      .toBeGreaterThan(300);
    await expect
      .poll(async () => (await canvas.boundingBox())?.height ?? 0, { timeout: 10_000 })
      .toBeGreaterThan(300);

    await expect(page.getByRole('button', { name: /AETHER/i })).toBeVisible();
    await expect(page.getByTestId('nav-overview')).toHaveAttribute('aria-current', 'true');

    await page.waitForTimeout(3200);

    // Measure actual browser frame-time sample via rAF (software WebGL in headless CI).
    const perfSample = await page.evaluate(async () => {
      return await new Promise<{ frames: number; avgMs: number; approxFps: number }>((resolve) => {
        const deltas: number[] = [];
        let last = performance.now();
        let count = 0;
        const step = (now: number) => {
          deltas.push(now - last);
          last = now;
          count++;
          if (count >= 20) {
            const avgMs = deltas.reduce((a, b) => a + b, 0) / deltas.length;
            resolve({
              frames: count,
              avgMs: Math.round(avgMs * 10) / 10,
              approxFps: Math.round((1000 / Math.max(1, avgMs)) * 10) / 10,
            });
          } else {
            requestAnimationFrame(step);
          }
        };
        requestAnimationFrame(step);
      });
    });
    console.log(`[perf:${testInfo.project.name}]`, JSON.stringify(perfSample));

    await page.screenshot({
      path: `${SCREENSHOT_DIR}/${testInfo.project.name}-m2-overview.png`,
    });

    expect(consoleErrors).toEqual([]);
  });

  test('supports black-hole mode, gravity wells, and adjustable parameters', async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page.getByTestId('loading-overlay')).toHaveAttribute('aria-hidden', 'true', {
      timeout: 20_000,
    });
    await page.waitForTimeout(1800);

    // Toggle central Black Hole Mode (Singularity).
    const bhBtn = page.getByTestId('toggle-blackhole');
    await bhBtn.click();
    await expect(bhBtn).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(1400);

    if (testInfo.project.name === 'desktop-chromium') {
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/desktop-chromium-m2-blackhole.png`,
      });
    }

    // Open Gravity drawer and spawn binary pair preset.
    await page.getByTestId('toggle-gravity').click();
    const gravityPanel = page.getByTestId('gravity-panel');
    await expect(gravityPanel).toBeVisible();

    await page.getByTestId('spawn-binary-btn').click();
    await expect(gravityPanel).toContainText('Cygnus A');
    await expect(gravityPanel).toContainText('Vela B');
    await page.waitForTimeout(900);

    // Adjust strength slider on selected well.
    const strengthSlider = page.getByTestId('gravity-strength-slider');
    await strengthSlider.fill('2.2');
    await expect(gravityPanel).toContainText('2.20×');

    if (testInfo.project.name === 'desktop-chromium') {
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/desktop-chromium-m2-gravity-wells.png`,
      });
    }

    // Verify Milestone 2.5 persistent orbital trails & physics backend controls.
    await expect(page.getByTestId('physics-backend-label')).toBeVisible();
    await expect(page.getByTestId('toggle-trails-btn')).toHaveAttribute('aria-pressed', 'true');

    // Let persistent orbital trajectories & trails develop around the binary pair.
    await page.waitForTimeout(1800);

    if (testInfo.project.name === 'desktop-chromium') {
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/desktop-chromium-m25-trails.png`,
      });
    }

    // Verify Pause / Resume freezes & resumes cleanly via HUD button and label.
    await page.getByRole('button', { name: /Pause motion/i }).click();
    await expect(page.getByTestId('physics-backend-label')).toContainText('Paused');
    await page.getByRole('button', { name: /Resume motion/i }).click();
    await expect(page.getByTestId('physics-backend-label')).toContainText('Live');

    // Verify Trails toggle and Reset Orbits button work cleanly.
    await page.getByTestId('toggle-trails-btn').click();
    await expect(page.getByTestId('toggle-trails-btn')).toHaveAttribute('aria-pressed', 'false');
    await page.getByTestId('toggle-trails-btn').click();
    await expect(page.getByTestId('toggle-trails-btn')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('reset-sim-btn').click();
    await page.waitForTimeout(300);

    // Test interactive placement mode banner & cancel.
    await page.getByTestId('place-well-btn').click();
    await expect(page.getByTestId('placement-banner')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('placement-banner')).toBeHidden();

    // Reopen gravity drawer and remove all wells.
    await page.getByTestId('toggle-gravity').click();
    await page.getByTestId('clear-wells').click();
    await expect(gravityPanel).toContainText('0/6');

    expect(errors).toEqual([]);
  });

  test('navigates selectable star clusters and galaxy sectors', async ({
    page,
  }, testInfo) => {
    await page.goto('/');
    await expect(page.getByTestId('loading-overlay')).toHaveAttribute('aria-hidden', 'true', {
      timeout: 20_000,
    });

    await page.getByTestId('toggle-sectors').click();
    const sectorsPanel = page.getByTestId('sectors-panel');
    await expect(sectorsPanel).toBeVisible();

    await page.getByTestId('sector-cygnus-veil').click();
    await expect(page.getByTestId('sector-cygnus-veil')).toHaveAttribute('aria-current', 'true');
    await page.waitForTimeout(1900);

    if (testInfo.project.name === 'desktop-chromium') {
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/desktop-chromium-m2-sector.png`,
      });
    }
  });

  test('honors prefers-reduced-motion accessibility setting', async ({
    page,
  }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.getByTestId('loading-overlay')).toHaveAttribute('aria-hidden', 'true', {
      timeout: 20_000,
    });

    if (testInfo.project.name === 'desktop-chromium') {
      await expect(page.getByTestId('reduced-motion-badge')).toBeVisible();
    }

    await page.getByRole('button', { name: /Toggle cosmic tuning panel/i }).click();
    await expect(page.getByTestId('tune-panel')).toBeVisible();
    await expect(page.getByTestId('tune-panel').locator('input[type="range"]').first()).toBeDisabled();
  });

  test('runs Planet Forge across all five planet archetypes with save/restore', async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page.getByTestId('loading-overlay')).toHaveAttribute('aria-hidden', 'true', {
      timeout: 20_000,
    });

    // Enter Planet Forge mode.
    await page.getByTestId('toggle-forge').click();
    const forgePanel = page.getByTestId('forge-panel');
    await expect(forgePanel).toBeVisible();
    await page.waitForTimeout(700);

    const types = ['terrestrial', 'ocean', 'volcanic', 'frozen', 'gas-giant'] as const;
    for (const type of types) {
      await page.getByTestId(`planet-type-${type}`).click();
      await expect(page.getByTestId(`planet-type-${type}`)).toHaveAttribute('aria-checked', 'true');
      await page.waitForTimeout(550);

      if (testInfo.project.name === 'desktop-chromium') {
        await page.screenshot({
          path: `${SCREENSHOT_DIR}/desktop-chromium-m3-planet-${type}.png`,
        });
      }
    }

    // Mobile screenshot of ringed gas giant in Planet Forge.
    if (testInfo.project.name === 'mobile-chromium') {
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/mobile-chromium-m3-forge.png`,
      });
    }

    // Save gas giant locally, regenerate a new seed, then verify saved library persists across reload.
    const savedName = (await page.getByTestId('forge-planet-name').textContent()) ?? '';
    await page.getByTestId('forge-save-btn').click();
    await expect(page.getByTestId('forge-saved-list')).toBeVisible();

    const seedBefore = await page.getByTestId('forge-seed-label').textContent();
    await page.getByTestId('forge-new-seed-btn').click();
    await expect(page.getByTestId('forge-seed-label')).not.toHaveText(seedBefore ?? '');

    // Adjust terrain, atmosphere color & rings cleanly.
    await page.getByTestId('forge-terrain-slider').fill('2.4');
    await page.getByTestId('forge-atmo-cyan').click();
    await expect(page.getByTestId('forge-atmo-cyan')).toHaveAttribute('aria-checked', 'true');
    await page.getByTestId('forge-ring-toggle').click();
    await expect(page.getByTestId('forge-ring-toggle')).toHaveAttribute('aria-pressed', 'false');

    // Full browser refresh must preserve locally saved planets and restore the saved planet.
    await page.reload();
    await expect(page.getByTestId('loading-overlay')).toHaveAttribute('aria-hidden', 'true', {
      timeout: 20_000,
    });
    await page.getByTestId('toggle-forge').click();
    await expect(page.getByTestId('forge-panel')).toBeVisible();
    await expect(page.getByTestId('forge-saved-list')).toBeVisible();
    await page.getByTestId('forge-saved-list').locator('button.aether-well-select').first().click();
    await expect(page.getByTestId('forge-planet-name')).toHaveText(savedName);
    await expect(page.getByTestId('planet-type-gas-giant')).toHaveAttribute('aria-checked', 'true');

    // Return to Galaxy view smoothly.
    await page.getByTestId('toggle-forge').click();
    await expect(page.getByTestId('forge-panel')).toBeHidden();
    await expect(page.getByTestId('nav-overview')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('runs Universe Editor with planet placement, moons, and save/restore', async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page.getByTestId('loading-overlay')).toHaveAttribute('aria-hidden', 'true', {
      timeout: 20_000,
    });

    await page.getByTestId('toggle-editor').click();
    const editorPanel = page.getByTestId('editor-panel');
    await expect(editorPanel).toBeVisible();
    await page.waitForTimeout(900);

    await page.screenshot({
      path: `${SCREENSHOT_DIR}/${testInfo.project.name}-m4-editor.png`,
    });

    // Place current Planet Forge world into the solar system.
    await page.getByTestId('editor-add-forge-btn').click();
    await expect(editorPanel).toContainText('5/8');

    // Add a moon to the newly selected planet and save the system.
    await page.getByTestId('editor-add-moon-btn').click();
    await expect(page.getByTestId('editor-add-moon-btn')).toContainText('(1)');
    await page.getByTestId('editor-save-btn').click();
    await expect(page.getByTestId('editor-saved-list')).toBeVisible();

    // Reload and verify saved system persists locally and restores exact planet count.
    await page.reload();
    await expect(page.getByTestId('loading-overlay')).toHaveAttribute('aria-hidden', 'true', {
      timeout: 20_000,
    });
    await page.getByTestId('toggle-editor').click();
    await expect(page.getByTestId('editor-saved-list')).toBeVisible();
    await page.getByTestId('editor-saved-list').locator('button.aether-well-select').first().click();
    await expect(editorPanel).toContainText('5/8');

    // Verify central star selection & Reset restores the default 4-planet system.
    await page.getByTestId('editor-select-star').click();
    await expect(editorPanel).toContainText('Star Size');
    await page.getByTestId('editor-reset-btn').click();
    await expect(editorPanel).toContainText('4/8');

    // Return to Galaxy view smoothly.
    await page.getByTestId('toggle-editor').click();
    await expect(page.getByTestId('editor-panel')).toBeHidden();
    await expect(page.getByTestId('nav-overview')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('supports Star Map, nebula themes, hyperspace travel, flyby, cinematic mode, and audio toggle', async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page.getByTestId('loading-overlay')).toHaveAttribute('aria-hidden', 'true', {
      timeout: 20_000,
    });

    // Open Star Map, switch nebula theme to Violet Nebula, capture screenshot.
    await page.getByTestId('toggle-starmap').click();
    const mapModal = page.getByTestId('star-map-modal');
    await expect(mapModal).toBeVisible();
    await page.getByTestId('nebula-theme-violet-veil').click();
    await expect(page.getByTestId('nebula-theme-violet-veil')).toHaveAttribute('aria-checked', 'true');

    if (testInfo.project.name === 'desktop-chromium') {
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/desktop-chromium-m5-starmap.png`,
      });
    }

    // Launch hyperspace travel to Helios System.
    await page.getByTestId('starmap-node-dest-helios').click();
    await expect(page.getByTestId('hyperspace-banner')).toBeVisible();

    // Capture mid-warp hyperspace transition on desktop.
    if (testInfo.project.name === 'desktop-chromium') {
      await page.waitForTimeout(450);
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/desktop-chromium-m5-hyperspace.png`,
      });
    }

    // Wait for hyperspace jump to finish and arrival at Universe Editor.
    await expect(page.getByTestId('hyperspace-banner')).toBeHidden({ timeout: 10_000 });
    await expect(page.getByTestId('editor-panel')).toBeVisible({ timeout: 10_000 });

    // Start Planet Flyby and verify return banner.
    await page.getByTestId('editor-flyby-btn').click();
    await expect(page.getByTestId('flyby-banner')).toBeVisible();
    await page.waitForTimeout(800);

    if (testInfo.project.name === 'desktop-chromium') {
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/desktop-chromium-m5-flyby.png`,
      });
    }

    await page.getByTestId('flyby-return-btn').click();
    await expect(page.getByTestId('editor-panel')).toBeVisible();

    // Toggle Audio opt-in on and off cleanly.
    const audioBtn = page.getByTestId('toggle-audio');
    await audioBtn.click();
    await expect(audioBtn).toHaveAttribute('aria-pressed', 'true');
    await audioBtn.click();
    await expect(audioBtn).toHaveAttribute('aria-pressed', 'false');

    // Enter Cinematic Mode and exit via Escape.
    await page.getByTestId('toggle-cinematic').click();
    await expect(page.getByTestId('cinematic-hud')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('hud-overlay')).toBeVisible();

    expect(errors).toEqual([]);
  });
});
