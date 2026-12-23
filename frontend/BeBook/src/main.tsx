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

// APK-only native-style bottom navigation. Enabled by VITE_APK_BUILD in the Android workflow.
if (import.meta.env.VITE_APK_BUILD === 'true') {
  document.body.classList.add('apk-build');
  const style = document.createElement('style');
  style.textContent = `body.apk-build{padding-bottom:calc(76px + env(safe-area-inset-bottom))!important}body.apk-build #root nav{display:none!important}body.apk-build .apk-bottom-nav{position:fixed;z-index:9999;left:0;right:0;bottom:0;display:flex;justify-content:space-around;align-items:center;min-height:64px;padding:8px 6px calc(8px + env(safe-area-inset-bottom));background:rgba(15,23,42,.96);border-top:1px solid rgba(255,255,255,.15);backdrop-filter:blur(16px);font:600 11px system-ui,sans-serif}body.apk-build .apk-bottom-nav a{color:#e2e8f0;text-decoration:none;display:flex;flex-direction:column;align-items:center;gap:5px;min-width:54px}body.apk-build .apk-bottom-nav a:active{color:#38bdf8}body.apk-build iframe[src*=accounts\.google\.com],body.apk-build [id*=google-signin-button]{display:none!important}`;
  document.head.appendChild(style);
  const bar = document.createElement('nav'); bar.className = 'apk-bottom-nav'; bar.setAttribute('aria-label','Navegación principal');
  const links = [["Inicio", "/"], ["Sucursales", "/sucursales"], ["Catálogo", "/catalog"], ["Foro", "/foro"]];
  for (const [label, href] of links) { const a=document.createElement('a'); a.href=href; a.innerHTML=`<span aria-hidden="true">${href === '/' ? '⌂' : '◇'}</span><span>${label}</span>`; bar.appendChild(a); }
  document.body.appendChild(bar);
}

// Site entry point for the latest Android release.
if (import.meta.env.VITE_APK_BUILD !== 'true') {
  const style = document.createElement('style'); style.textContent = `.apk-site-download{position:fixed;z-index:9998;right:16px;bottom:16px;padding:12px 16px;border-radius:999px;background:#0f172a;color:#fff;text-decoration:none;font:700 13px system-ui,sans-serif;box-shadow:0 8px 24px #0003}.apk-site-download:hover{background:#1d4ed8}`; document.head.appendChild(style);
  const link=document.createElement('a');link.className='apk-site-download';link.href='https://github.com/agstudio98/BeBook/releases/download/v1.0.1/bebook-v1.0.1.apk';link.textContent='↓ Descargar APK 1.0.1';link.setAttribute('aria-label','Descargar aplicación Android versión 1.0.1');document.body.appendChild(link);
}
