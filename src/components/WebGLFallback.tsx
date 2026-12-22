interface WebGLFallbackProps {
  reason?: string;
}

export function WebGLFallback({ reason }: WebGLFallbackProps) {
  return (
    <main className="aether-fallback" data-testid="webgl-fallback">
      <div className="aether-fallback-bg" aria-hidden="true" />
      <div className="aether-fallback-content">
        <p className="aether-loader-wordmark">AETHER</p>
        <h1>WebGL is unavailable on this device</h1>
        <p className="aether-fallback-copy">
          {reason ||
            'AETHER renders a real-time 3D galaxy using WebGL. Please enable hardware acceleration or open this experience in a modern WebGL-capable browser.'}
        </p>
        <button
          type="button"
          className="aether-icon-btn"
          onClick={() => window.location.reload()}
        >
          Retry initialization
        </button>
      </div>
    </main>
  );
}
