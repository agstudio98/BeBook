import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import './i18n'
import { AuthProvider } from './context/AuthContext'

/**
 * Application entry point.
 * Renders the React component tree into the root DOM element.
 * Includes the internal Auth provider at the highest level.
 */
ReactDOM.createRoot(document.getElementById('root')!).render(
  <AuthProvider>
    <App />
  </AuthProvider>
)
