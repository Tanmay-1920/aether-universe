import { Component, type ErrorInfo, type ReactNode } from 'react';
import { WebGLFallback } from './WebGLFallback';

interface SceneErrorBoundaryProps {
  children: ReactNode;
}

interface SceneErrorBoundaryState {
  hasError: boolean;
  message?: string;
}

export class SceneErrorBoundary extends Component<
  SceneErrorBoundaryProps,
  SceneErrorBoundaryState
> {
  state: SceneErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(error: Error): SceneErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'The 3D renderer encountered an unexpected error.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('AETHER scene error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return <WebGLFallback reason={this.state.message} />;
    }

    return this.props.children;
  }
}
