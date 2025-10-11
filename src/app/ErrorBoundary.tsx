import React from 'react'

type State = { hasError: boolean; error?: any }

export default class ErrorBoundary extends React.Component<React.PropsWithChildren<{}>, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error }
  }

  componentDidCatch(error: any, info: any) {
    console.error('ErrorBoundary caught:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6">
          <h1 className="text-xl font-semibold mb-2">Algo salió mal</h1>
          <p className="text-white/70 text-sm">Recarga la página o vuelve al inicio.</p>
          <a href="/" className="btn mt-4 inline-block">Ir al Dashboard</a>
        </div>
      )
    }
    return this.props.children
  }
}
