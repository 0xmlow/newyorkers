"use strict";
/* MOSH LAB film runner.
   Usage: npx electron headless/main-film.js /abs/path/to/film_job.json
   Moshes a frame sequence through the app's own effect shaders, one frame at a
   time, with u_prev feedback carried across consecutive frames (real datamosh
   bleed across a cut). Each frame names its own chain and params, so a caller
   can drive strength with an envelope. Writes JPEGs, then exits. */
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

const jobFile = process.argv[process.argv.length - 1];
if (!jobFile || !fs.existsSync(jobFile) || !jobFile.endsWith('.json')) {
  console.error('usage: electron headless/main-film.js /abs/path/to/film_job.json');
  process.exit(2);
}
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.whenReady().then(() => {
  const win = new BrowserWindow({ show: false, width: 1400, height: 900,
    webPreferences: { nodeIntegration: true, contextIsolation: false, backgroundThrottling: false, webSecurity: false } });
  win.webContents.on('render-process-gone', (e, d) => { console.error('renderer gone: ' + d.reason); app.exit(1); });
  win.loadFile(path.join(__dirname, 'film.html'), { query: { job: jobFile } });
});
ipcMain.on('log', (e, msg) => console.log(msg));
ipcMain.on('fatal', (e, msg) => { console.error('FATAL: ' + msg); app.exit(1); });
ipcMain.on('done', (e, s) => { console.log('DONE ' + s); app.exit(0); });
process.on('uncaughtException', (err) => { console.error(err); app.exit(1); });
