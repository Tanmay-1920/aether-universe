import { useMemo } from 'react';
import { buildStarMapNodes, NEBULA_THEME_ORDER, NEBULA_THEMES } from '../core/explorer';
import { useAetherStore } from '../store/useAetherStore';

export function StarMapOverlay() {
  const savedSystems = useAetherStore((state) => state.savedSystems);
  const nebulaTheme = useAetherStore((state) => state.nebulaTheme);
  const setNebulaTheme = useAetherStore((state) => state.setNebulaTheme);
  const travelToStarMapNode = useAetherStore((state) => state.travelToStarMapNode);
  const setStarMapOpen = useAetherStore((state) => state.setStarMapOpen);

  const nodes = useMemo(() => buildStarMapNodes(savedSystems), [savedSystems]);

  return (
    <div
      className="aether-starmap-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Interactive Star Map"
      data-testid="star-map-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) setStarMapOpen(false);
      }}
    >
      <div className="aether-starmap-card">
        <div className="aether-drawer-header">
          <div>
            <span className="aether-eyebrow">Interstellar Navigation</span>
            <h2 className="aether-starmap-title">Star Map</h2>
          </div>
          <button
            type="button"
            className="aether-mini-btn"
            onClick={() => setStarMapOpen(false)}
            data-testid="star-map-close"
            aria-label="Close star map"
          >
            Esc
          </button>
        </div>

        {/* SVG Constellation Network */}
        <div className="aether-starmap-viewport">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="xMidYMid meet"
            className="aether-starmap-svg"
            aria-hidden="true"
          >
            {/* Subtle orbital grid rings */}
            <circle cx="50" cy="50" r="18" className="aether-starmap-grid" />
            <circle cx="50" cy="50" r="34" className="aether-starmap-grid" />
            <circle cx="50" cy="50" r="46" className="aether-starmap-grid" />

            {/* Route links from Galaxy hub to destinations */}
            {nodes.slice(1).map((node) => (
              <line
                key={`link-${node.id}`}
                x1={nodes[0].x}
                y1={nodes[0].y}
                x2={node.x}
                y2={node.y}
                className="aether-starmap-link"
              />
            ))}
          </svg>

          {nodes.map((node) => (
            <button
              key={node.id}
              type="button"
              className="aether-starmap-node"
              style={{ left: `${node.x}%`, top: `${node.y}%` }}
              onClick={() => travelToStarMapNode(node)}
              data-testid={`starmap-node-${node.id}`}
              title={`Travel to ${node.label}`}
            >
              <span
                className="aether-starmap-dot"
                style={{
                  backgroundColor: node.accentHex,
                  boxShadow: `0 0 14px ${node.accentHex}`,
                }}
              />
              <span className="aether-starmap-label">{node.label}</span>
              <span className="aether-starmap-sub">{node.subtitle}</span>
            </button>
          ))}
        </div>

        {/* Nebula Environment Switcher */}
        <div className="aether-starmap-footer">
          <span className="aether-eyebrow">Environment</span>
          <div className="aether-tier-group" role="radiogroup" aria-label="Nebula environment">
            {NEBULA_THEME_ORDER.map((id) => {
              const t = NEBULA_THEMES[id];
              const active = nebulaTheme === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`aether-tier-btn${active ? ' is-active' : ''}`}
                  onClick={() => setNebulaTheme(id)}
                  data-testid={`nebula-theme-${id}`}
                  title={t.description}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
