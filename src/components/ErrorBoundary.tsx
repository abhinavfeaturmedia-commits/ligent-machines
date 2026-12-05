import React from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering issue occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[App ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main
        style={{
          minHeight: '100dvh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          background: '#fdfaf8',
          color: '#240d03',
          fontFamily: "'DM Sans', system-ui, sans-serif",
        }}
      >
        <div
          role="alert"
          style={{
            maxWidth: '480px',
            width: '100%',
            background: '#ffffff',
            border: '1px solid rgba(94, 32, 4, 0.14)',
            borderRadius: '20px',
            padding: '28px',
            boxShadow: '0 20px 50px -15px rgba(94, 32, 4, 0.14)',
          }}
        >
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              background: '#fef2f2',
              color: '#dc2626',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '14px',
            }}
          >
            <AlertTriangle size={22} aria-hidden="true" />
          </div>
          <h1 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 8px' }}>
            Something went wrong on this screen
          </h1>
          <p style={{ fontSize: '0.9rem', color: '#5c3a28', margin: '0 0 18px', lineHeight: 1.5 }}>
            {this.state.message}
          </p>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '10px 18px',
                borderRadius: '9999px',
                border: 'none',
                background: '#c2410c',
                color: '#ffffff',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <RefreshCw size={15} aria-hidden="true" />
              <span>Reload Page</span>
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.href = '/';
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '10px 18px',
                borderRadius: '9999px',
                border: '1px solid rgba(94, 32, 4, 0.16)',
                background: '#fffaf7',
                color: '#240d03',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Home size={15} aria-hidden="true" />
              <span>Return Home</span>
            </button>
          </div>
        </div>
      </main>
    );
  }
}
