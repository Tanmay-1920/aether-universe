import { useCallback, useEffect, useState } from 'react';
import { HudOverlay } from './components/HudOverlay';
import { LoadingOverlay } from './components/LoadingOverlay';
import { SceneErrorBoundary } from './components/SceneErrorBoundary';
import { WebGLFallback } from './components/WebGLFallback';
import {
  detectDeviceCapabilities,
  detectWebGLSupport,
  resolveQualityTier,
  type WebGLSupportResult,
} from './core/deviceTier';
import { useReducedMotionSync } from './hooks/useReducedMotion';
import { GalaxyScene } from './scene/GalaxyScene';
import { useAetherStore } from './store/useAetherStore';

export function App() {
  useReducedMotionSync();

  const isSceneReady = useAetherStore((state) => state.isSceneReady);
  const setQualityTier = useAetherStore((state) => state.setQualityTier);
  const setSceneReady = useAetherStore((state) => state.setSceneReady);

  const [webglSupport, setWebglSupport] = useState<WebGLSupportResult | null>(null);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const support = detectWebGLSupport();
    setWebglSupport(support);

    if (support.supported) {
      const capabilities = detectDeviceCapabilities();
      const tier = resolveQualityTier({
        ...capabilities,
        maxTextureSize: support.maxTextureSize,
      });
      setQualityTier(tier);
    } else {
      setSceneReady(true);
    }
  }, [setQualityTier, setSceneReady]);

  const handleContextLost = useCallback(() => {
    setContextLost(true);
  }, []);

  if (webglSupport && (!webglSupport.supported || contextLost)) {
    return (
      <WebGLFallback
        reason={
          contextLost
            ? 'The graphics context was interrupted. Reload to re-enter the galaxy.'
            : webglSupport.reason
        }
      />
    );
  }

  return (
    <main className="aether-root">
      <h1 className="sr-only">AETHER — Interactive 3D Universe</h1>

      <SceneErrorBoundary>
        {webglSupport?.supported && (
          <GalaxyScene onContextLost={handleContextLost} />
        )}
      </SceneErrorBoundary>

      <HudOverlay />
      <LoadingOverlay visible={!isSceneReady} />
    </main>
  );
}

export default App;
