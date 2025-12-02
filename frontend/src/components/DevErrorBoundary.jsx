// src/components/DevErrorBoundary.jsx
import { Component } from 'react'

export class DevErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }
  static getDerivedStateFromError(error) {
    return { error }
  }
  componentDidCatch(error, info) {
    // Ver en consola también
    // eslint-disable-next-line no-console
    console.error('[ErrorBoundary]', error, info)
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 16, fontFamily: 'ui-sans-serif, system-ui' }}>
          <h2 style={{ color: '#b91c1c', marginBottom: 8 }}>⚠️ Error en la UI</h2>
          <pre style={{ whiteSpace: 'pre-wrap', background: '#fee2e2', padding: 12, borderRadius: 8 }}>
            {String(this.state.error?.stack || this.state.error?.message || this.state.error)}
          </pre>
          <p style={{ color: '#374151', marginTop: 8 }}>
            Abre la consola (F12 → Console) para ver la línea exacta y el archivo.
          </p>
        </div>
      )
    }
    return this.props.children
  }
}
