import React from 'react'
import ReactDOM from 'react-dom/client'
import './styles/theme.css'
import './styles/layout.css'
import { App } from './App'
import { ErrorBoundary } from './components/common/ErrorBoundary'

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
)
