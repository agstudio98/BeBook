const { app, BrowserWindow, nativeImage, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const appUrl = 'https://bebook-frontend.onrender.com';
const loadTimeoutMs = 45_000;
const appRoot = app.getAppPath();
const iconPath = path.join(appRoot, 'public', 'favicon.svg');
const iconSvg = fs.readFileSync(iconPath, 'utf8');
const icon = nativeImage.createFromDataURL(`data:image/svg+xml;base64,${Buffer.from(iconSvg).toString('base64')}`);

function createSplash({ failed = false } = {}) {
  const svg = `data:image/svg+xml;base64,${Buffer.from(iconSvg).toString('base64')}`;
  const message = failed
    ? 'No pudimos conectar con BeBook. Revisá tu conexión e intentá de nuevo.'
    : 'Conectando con BeBook… El primer inicio puede tardar unos segundos.';
  const action = failed
    ? `<a href="${appUrl}">Reintentar</a>`
    : '<div class="spinner" aria-hidden="true"></div>';
  return `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>BeBook</title><style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(ellipse at center,#291345,#110a1d 70%);color:#fff;font:500 15px system-ui,sans-serif}.box{text-align:center;max-width:420px;padding:24px}.box img{width:72px;height:72px;filter:drop-shadow(0 10px 24px #863bff66)}p{margin:22px 0 0;color:#d7c9ec;line-height:1.6}.spinner{width:20px;height:20px;margin:18px auto 0;border:2px solid #ffffff33;border-top-color:#b88cff;border-radius:50%;animation:spin .8s linear infinite}a{display:inline-block;margin-top:22px;padding:10px 18px;border-radius:999px;background:#b88cff;color:#21152f;text-decoration:none;font-weight:700}@keyframes spin{to{transform:rotate(360deg)}}</style><main class="box"><img src="${svg}" alt="BeBook"><p>${message}</p>${action}</main></html>`;
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 960,
    minHeight: 640,
    title: 'BeBook',
    icon,
    show: false,
    backgroundColor: '#110a1d',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });

  let loadTimer;
  const showConnectionError = () => {
    clearTimeout(loadTimer);
    if (!window.isDestroyed()) window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(createSplash({ failed: true }))}`);
  };
  const loadSite = () => {
    clearTimeout(loadTimer);
    loadTimer = setTimeout(showConnectionError, loadTimeoutMs);
    window.loadURL(appUrl).catch(showConnectionError);
  };

  window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(createSplash())}`);
  window.once('ready-to-show', () => window.show());
  window.webContents.on('did-finish-load', () => {
    if (window.webContents.getURL().startsWith(appUrl)) clearTimeout(loadTimer);
  });
  window.webContents.on('did-fail-load', (_event, errorCode, _description, validatedURL, isMainFrame) => {
    if (isMainFrame && errorCode !== -3 && validatedURL.startsWith(appUrl)) showConnectionError();
  });
  window.webContents.on('did-start-navigation', (_event, url, _isInPlace, isMainFrame) => {
    if (isMainFrame && url.startsWith(appUrl)) {
      clearTimeout(loadTimer);
      loadTimer = setTimeout(showConnectionError, loadTimeoutMs);
    }
  });
  window.on('closed', () => clearTimeout(loadTimer));

  window.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
  window.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file:') && !url.startsWith('data:') && new URL(url).origin !== new URL(appUrl).origin) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  setTimeout(loadSite, 650);
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
