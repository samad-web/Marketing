import { Component, type ReactNode } from 'react';

interface Props { children: ReactNode; }
interface State { error: Error | null; }

/** Root error boundary — turns an otherwise-blank crash into a readable message. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack: string }) {
    // Surface it in the console for debugging.
    console.error('App crashed:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="app" style={{ gridTemplateColumns: '1fr', placeItems: 'center', padding: 24 }}>
        <div className="card" style={{ maxWidth: 520, padding: 28, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 20 }}>Something broke</h1>
          <div style={{ fontSize: 13.5, color: 'var(--ink-3)' }}>The view hit an unexpected error and stopped rendering.</div>
          <pre style={{ margin: 0, padding: 12, borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--line)', fontSize: 12, color: 'var(--err)', whiteSpace: 'pre-wrap', overflow: 'auto', maxHeight: 200 }}>
            {this.state.error.message}
          </pre>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-primary" onClick={() => window.location.reload()}>Reload</button>
            <button className="btn btn-ghost" onClick={() => this.setState({ error: null })}>Dismiss</button>
          </div>
        </div>
      </div>
    );
  }
}
