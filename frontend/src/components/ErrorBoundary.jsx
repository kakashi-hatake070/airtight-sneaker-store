import React from 'react'

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error('AIRTIGHT Application Error:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
          background: '#e9e9ef',
          color: '#0d0d0f',
          textAlign: 'center',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}>
          <h1 style={{ fontSize: 32, marginBottom: 12 }}>AIRTIGHT</h1>
          <p style={{ color: '#71717a', maxWidth: 460, marginBottom: 24 }}>
            {this.state.error?.message || 'An error occurred while rendering.'}
          </p>
          <div style={{ display: 'flex', gap: 12 }}>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                padding: '12px 24px',
                borderRadius: 999,
                background: '#0d0d0f',
                color: '#fff',
                border: 0,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Refresh Page
            </button>
            <button
              type="button"
              onClick={() => { localStorage.clear(); window.location.href = '/' }}
              style={{
                padding: '12px 24px',
                borderRadius: 999,
                background: '#fff',
                color: '#0d0d0f',
                border: '1px solid rgba(0,0,0,0.15)',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Reset Cache &amp; Home
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
