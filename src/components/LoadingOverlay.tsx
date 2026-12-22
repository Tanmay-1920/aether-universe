interface LoadingOverlayProps {
  visible: boolean;
}

export function LoadingOverlay({ visible }: LoadingOverlayProps) {
  return (
    <div
      className={`aether-loader${visible ? ' is-visible' : ' is-hidden'}`}
      role="status"
      aria-live="polite"
      aria-hidden={!visible}
      data-testid="loading-overlay"
    >
      <div className="aether-loader-inner">
        <div className="aether-orbital-mark" aria-hidden="true">
          <span className="aether-ring aether-ring-outer" />
          <span className="aether-ring aether-ring-inner" />
          <span className="aether-core-dot" />
        </div>
        <p className="aether-loader-wordmark">AETHER</p>
        <p className="aether-loader-status">Initializing cosmic field</p>
      </div>
    </div>
  );
}
