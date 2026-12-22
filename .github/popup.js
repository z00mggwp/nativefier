const { app, BrowserWindow } = require('electron');
const http = require('http');
const path = require('path');
app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  const s = http.createServer((q, r) => { r.setHeader('Content-Type', 'text/html'); r.end('<p>x'); }).listen(0, '127.0.0.1');
  await new Promise((r) => s.once('listening', r));
  const url = `http://127.0.0.1:${s.address().port}/`;
  const preload = path.join(__dirname, '..', 'app', 'lib', 'preload.js');
  const cases = {
    plain: {},
    noIsolation: { contextIsolation: false },
    noSandbox: { sandbox: false },
    noSandboxOverride: { sandbox: false, override: { sandbox: false } },
    noSandboxOverrideFull: { sandbox: false, contextIsolation: false, preload, override: { sandbox: false, contextIsolation: false, preload } },
    both: { contextIsolation: false, sandbox: false },
    bothPlugins: { contextIsolation: false, sandbox: false, plugins: true },
    bothPreload: { contextIsolation: false, sandbox: false, preload },
    all: { contextIsolation: false, sandbox: false, preload, plugins: true, nodeIntegration: false, webSecurity: true, zoomFactor: 1 },
  };
  for (const [name, { override, ...webPreferences }] of Object.entries(cases)) {
    for (const gesture of [false, true]) {
      const w = new BrowserWindow({ webPreferences });
      w.webContents.setWindowOpenHandler(() => (override ? { action: 'allow', overrideBrowserWindowOptions: { webPreferences: override } } : { action: 'allow' }));
      let made = 0;
      w.webContents.on('did-create-window', () => made++);
      await w.loadURL(url);
      const r = await w.webContents.executeJavaScript(`(() => { const c = window.open('about:blank'); if (!c) return 'null'; try { c.document.write('<b>hi</b>'); return 'ok ' + c.document.body.textContent; } catch (e) { return String(e); } })()`, gesture).catch(String);
      console.log('RESULT', name, 'gesture', gesture, '->', r, 'windows', made);
      for (const x of BrowserWindow.getAllWindows()) x.destroy();
    }
  }
  app.exit(0);
});
