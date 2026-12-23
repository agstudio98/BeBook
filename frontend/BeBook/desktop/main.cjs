const { app, BrowserWindow, nativeImage, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const appUrl = 'https://bebook-frontend.onrender.com';
const appRoot = app.getAppPath();
const iconPath = path.join(appRoot, 'public', 'favicon.svg');
const iconSvg = fs.readFileSync(iconPath, 'utf8');
const icon = nativeImage.createFromDataURL(`data:image/svg+xml;base64,${Buffer.from(iconSvg).toString('base64')}`);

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

  const svg = `data:image/svg+xml;base64,${Buffer.from(iconSvg).toString('base64')}`;
  const splash = `<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>BeBook</title><style>*{box-sizing:border-box}body{margin:0;height:100vh;display:grid;place-items:center;background:radial-gradient(ellipse at center,#291345,#110a1d 70%);color:#fff;font:500 15px system-ui,sans-serif}.box{text-align:center}.box img{width:72px;height:72px;filter:drop-shadow(0 10px 24px #863bff66)}p{margin:22px 0 0;color:#d7c9ec}.spinner{width:20px;height:20px;margin:18px auto 0;border:2px solid #ffffff33;border-top-color:#b88cff;border-radius:50%;animation:spin .8s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}</style><div class="box"><img src="${svg}" alt="BeBook"><p>Cargando BeBook…</p><div class="spinner"></div></div></html>`;
  window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(splash)}`);
  window.once('ready-to-show', () => window.show());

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
  setTimeout(() => window.loadURL(appUrl), 650);
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
