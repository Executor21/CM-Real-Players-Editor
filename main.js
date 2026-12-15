const { app, BrowserWindow, Menu, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

const ICON = path.join(__dirname, 'icon.png');
const WEBPREFS = { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.js') };
let mainWin = null;
let mainDirty = false;
let quitting = false;           // main window confirmed exit -> child editors close without asking again
let allowMainClose = false;     // the in-app "unsaved work" dialog said yes
let theme = 'dark';
const BG = { dark: '#0f1626', light: '#f2f5fa' };
const editors = new Map();      // webContents.id -> { init, parentId, dirty }
const editorByUid = new Map();  // player uid -> BrowserWindow
const backedUp = new Set();

function dirtyEditorCount() { let n = 0; for (const e of editors.values()) if (e.dirty) n++; return n; }

function createMain() {
  mainWin = new BrowserWindow({
    width: 1500, height: 920, minWidth: 1050, minHeight: 600, backgroundColor: BG.dark,
    title: 'CM Real Players Editor (Bosman Edition)', icon: ICON, autoHideMenuBar: true, webPreferences: WEBPREFS
  });
  mainWin.loadFile(path.join(__dirname, 'index.html'));
  // Unsaved work: the window shows its own dialog (same look as the app) and answers with 'close-confirmed'
  mainWin.on('close', (ev) => {
    const openEd = dirtyEditorCount();
    if (allowMainClose || (!mainDirty && !openEd) || mainWin.webContents.isCrashed()) { quitting = true; return; }
    ev.preventDefault();
    if (mainWin.isMinimized()) mainWin.restore();
    mainWin.focus();
    mainWin.webContents.send('confirm-close', { mainDirty, editors: openEd });
  });
  mainWin.on('closed', () => { mainWin = null; });
}

ipcMain.handle('open-file', async (e) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showOpenDialog(win, {
    title: 'Open real_players.tsv', properties: ['openFile'],
    filters: [{ name: 'Real players (*.tsv, *.txt)', extensions: ['tsv', 'txt'] }, { name: 'All files', extensions: ['*'] }]
  });
  if (r.canceled || !r.filePaths.length) return null;
  try {
    const p = r.filePaths[0];
    return { path: p, name: path.basename(p), data: new Uint8Array(fs.readFileSync(p)) };
  } catch (err) { return { error: String(err.message || err) }; }
});

ipcMain.handle('pick-save-path', async (e, suggestedName) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showSaveDialog(win, {
    title: 'Save real_players.tsv', defaultPath: suggestedName || 'real_players.tsv',
    filters: [{ name: 'Real players (*.tsv)', extensions: ['tsv'] }, { name: 'All files', extensions: ['*'] }]
  });
  return (r.canceled || !r.filePath) ? null : r.filePath;
});

ipcMain.handle('save-file', async (_e, { data, path: target }) => {
  try {
    if (!target) return { error: 'No target file chosen.' };
    // One-time safety copy per session before overwriting an existing file
    if (fs.existsSync(target) && !backedUp.has(target)) { try { fs.copyFileSync(target, target + '.bak'); } catch {} backedUp.add(target); }
    fs.writeFileSync(target, Buffer.from(data));
    return { path: target, name: path.basename(target) };
  } catch (err) { return { error: String(err.message || err) }; }
});

ipcMain.on('set-dirty', (_e, v) => { mainDirty = !!v; });

ipcMain.handle('open-editor', (e, init) => {
  const parent = BrowserWindow.fromWebContents(e.sender);
  const existing = editorByUid.get(init.uid);
  if (existing && !existing.isDestroyed()) { if (existing.isMinimized()) existing.restore(); existing.focus(); return true; }
  const w = new BrowserWindow({
    parent, width: 740, height: 660, minWidth: 680, minHeight: 580, backgroundColor: BG[theme] || BG.dark,
    title: init.isNew ? 'Add Player' : 'Edit Player', icon: ICON, autoHideMenuBar: true, webPreferences: WEBPREFS
  });
  w.setMenu(null);
  const wcId = w.webContents.id;
  const info = { init, parentId: parent.webContents.id, dirty: false, allowClose: false };
  editors.set(wcId, info);
  editorByUid.set(init.uid, w);
  w.on('close', (ev) => {
    if (quitting || !info.dirty || info.allowClose || w.webContents.isCrashed()) return;
    ev.preventDefault();
    w.focus();
    w.webContents.send('confirm-close', {});
  });
  w.on('closed', () => { editors.delete(wcId); if (editorByUid.get(info.init.uid) === w) editorByUid.delete(info.init.uid); });
  w.loadFile(path.join(__dirname, 'player.html'));
  return true;
});
ipcMain.handle('editor-init', (e) => (editors.get(e.sender.id) || {}).init || null);
ipcMain.on('editor-dirty', (e, v) => { const info = editors.get(e.sender.id); if (info) info.dirty = !!v; });
ipcMain.handle('editor-save', (e, data) => {
  const info = editors.get(e.sender.id); if (!info) return false;
  const parent = BrowserWindow.getAllWindows().find(w => !w.isDestroyed() && w.webContents.id === info.parentId);
  if (!parent) return false;
  // "Save & Add Another" switches the window to a new uid: keep the uid -> window map in sync
  if (data.uid && data.uid !== info.init.uid) {
    const w = BrowserWindow.fromWebContents(e.sender);
    if (editorByUid.get(info.init.uid) === w) editorByUid.delete(info.init.uid);
    info.init = { ...info.init, uid: data.uid, isNew: false };
    editorByUid.set(data.uid, w);
  }
  parent.webContents.send('player-saved', data);
  return true;
});
ipcMain.on('close-self', (e) => { const w = BrowserWindow.fromWebContents(e.sender); if (w) w.close(); });
ipcMain.on('close-confirmed', (e) => {
  const w = BrowserWindow.fromWebContents(e.sender); if (!w) return;
  if (w === mainWin) allowMainClose = true;
  else { const info = editors.get(e.sender.id); if (info) info.allowClose = true; }
  w.close();
});
ipcMain.on('set-theme', (_e, t) => {
  theme = BG[t] ? t : 'dark';
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.setBackgroundColor(BG[theme]);
});

app.whenReady().then(() => { Menu.setApplicationMenu(null); createMain(); });
app.on('window-all-closed', () => app.quit());
