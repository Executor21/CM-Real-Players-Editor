const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const tables = require('./tables.js');
const EL = require('./lang_el.js');

const APP_NAME = 'CM Real Players Editor';
app.setName(APP_NAME);
// settings in %APPDATA%\CM Real Players Editor (1.2.0 and older used %APPDATA%\cm0102-real-players-editor: copied over once)
{
  const dest = path.join(app.getPath('appData'), APP_NAME), old = path.join(app.getPath('appData'), 'cm0102-real-players-editor');
  try { if (!fs.existsSync(dest) && fs.existsSync(old)) fs.cpSync(old, dest, { recursive: true }); } catch (e) {}
  app.setPath('userData', dest);
}
const ICON = path.join(__dirname, 'icon.png');
const WEBPREFS = { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.js') };
let mainWin = null;
let mainDirty = false;
let quitting = false;           // main window confirmed exit -> child editors close without asking again
let allowMainClose = false;     // the in-app "unsaved work" dialog said yes
let theme = 'dark';
let lang = 'en';
const T = s => (lang === 'el' && EL.text[s]) || s;
const BG = { dark: '#0f1626', light: '#f2f5fa' };
const editors = new Map();      // webContents.id -> { init, parentId, dirty }
const editorByUid = new Map();  // player uid -> BrowserWindow
const backedUp = new Set();

function dirtyEditorCount() { let n = 0; for (const e of editors.values()) if (e.dirty) n++; return n; }

function createMain() {
  mainWin = new BrowserWindow({
    width: 1500, height: 920, minWidth: 1050, minHeight: 600, backgroundColor: BG.dark,
    title: APP_NAME, icon: ICON, webPreferences: WEBPREFS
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
    title: T('Open real_players.tsv'), properties: ['openFile'],
    filters: [{ name: T('Real players') + ' (*.tsv, *.txt)', extensions: ['tsv', 'txt'] }, { name: T('All files'), extensions: ['*'] }]
  });
  if (r.canceled || !r.filePaths.length) return null;
  try {
    const p = r.filePaths[0];
    return { path: p, name: path.basename(p), data: new Uint8Array(fs.readFileSync(p)) };
  } catch (err) { return { error: String(err.message || err) }; }
});

/* The game reads real_players.tsv only together with real_player_clubs.tsv and real_player_nations.tsv from the same
   folder (Bosman real_players.c load_list): if one of them is missing, no real player joins. */
function companions(file) {
  const dir = path.dirname(file), out = { dir, clubs: null, nations: null };
  try { out.clubs = new Uint8Array(fs.readFileSync(path.join(dir, 'real_player_clubs.tsv'))); } catch {}
  try { out.nations = new Uint8Array(fs.readFileSync(path.join(dir, 'real_player_nations.tsv'))); } catch {}
  return out;
}
ipcMain.handle('companions', (_e, file) => (file ? companions(String(file)) : null));

ipcMain.handle('pick-save-path', async (e, suggestedName) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showSaveDialog(win, {
    title: T('Save real_players.tsv'), defaultPath: suggestedName || 'real_players.tsv',
    filters: [{ name: T('Real players') + ' (*.tsv)', extensions: ['tsv'] }, { name: T('All files'), extensions: ['*'] }]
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

/* ---- tables: import and export of players ---- */
async function readTable(file) {
  try { return { path: file, name: tables.nameOf(file), ...(await tables.readTable(file)) }; } catch (err) { return { error: String(err.message || err), name: tables.nameOf(file) }; }
}
ipcMain.handle('open-table', async (e) => {
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), {
    title: T('Import Players'), properties: ['openFile'],
    filters: [{ name: T('Tables') + ' (*.xlsx, *.csv, *.tsv)', extensions: ['xlsx', 'csv', 'tsv', 'txt'] }, { name: T('All files'), extensions: ['*'] }]
  });
  return r.canceled || !r.filePaths.length ? null : readTable(r.filePaths[0]);
});
ipcMain.handle('read-table', (_e, file) => readTable(String(file)));
ipcMain.handle('save-table', async (e, { name, title, format, table, help, text }) => {
  const xlsx = format === 'xlsx';
  const r = await dialog.showSaveDialog(BrowserWindow.fromWebContents(e.sender), {
    title: T(title), defaultPath: name, filters: [xlsx ? { name: 'Excel (*.xlsx)', extensions: ['xlsx'] } : { name: 'CSV (*.csv)', extensions: ['csv'] }]
  });
  if (r.canceled || !r.filePath) return null;
  const ext = xlsx ? '.xlsx' : '.csv', file = r.filePath.toLowerCase().endsWith(ext) ? r.filePath : r.filePath + ext;
  try { if (xlsx) await tables.writeXlsx(file, table, help); else tables.writeText(file, text); return { path: file }; }
  catch (err) { return { error: /EBUSY|EPERM|EACCES/.test(err.code || '') ? T('The file is open in another program, or this folder cannot be written.') : String(err.message || err) }; }
});

ipcMain.on('set-dirty', (_e, v) => { mainDirty = !!v; });

ipcMain.handle('open-editor', (e, init) => {
  const parent = BrowserWindow.fromWebContents(e.sender);
  const existing = editorByUid.get(init.uid);
  if (existing && !existing.isDestroyed()) { if (existing.isMinimized()) existing.restore(); existing.focus(); return true; }
  const w = new BrowserWindow({
    parent, width: 740, height: 660, minWidth: 680, minHeight: 580, backgroundColor: BG[theme] || BG.dark,
    title: T(init.isNew ? 'Add Player' : 'Edit Player'), icon: ICON, autoHideMenuBar: true, webPreferences: WEBPREFS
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
ipcMain.handle('app-version', () => app.getVersion().replace(/\.0$/, ''));
ipcMain.handle('dirty-editors', () => dirtyEditorCount());
// another file was opened: the player windows of the old one close (the window asked first when they had edits)
ipcMain.on('close-editors', () => { for (const w of [...editorByUid.values()]) if (!w.isDestroyed()) w.destroy(); });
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
  const m = Menu.getApplicationMenu(), mi = m && m.getMenuItemById(theme === 'light' ? 'themeLight' : 'themeDark');
  if (mi) mi.checked = true;
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.setBackgroundColor(BG[theme]);
});

/* Menu bar of the main window (player windows have none). The shortcuts are shown in the menu but handled by the
   window itself (registerAccelerator: false), so they keep working exactly as before, e.g. Delete inside a text field. */
const MENU_ITEMS = ['export', 'undo', 'redo', 'dups', 'save', 'saveAs', 'edit', 'dup', 'del', 'sort', 'selAll'];
function sendMenu(action) { if (mainWin && !mainWin.isDestroyed()) { mainWin.webContents.send('menu', action); } }
function buildMenu() {
  const it = (id, label, accel, extra) => ({ id, label: T(label), accelerator: accel || undefined, registerAccelerator: false, click: () => sendMenu(id), ...extra });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: T('&File'), submenu: [
      it('open', '&Open…', 'CmdOrCtrl+O'),
      it('save', '&Save', 'CmdOrCtrl+S', { enabled: false }),
      it('saveAs', 'Save &As…', 'CmdOrCtrl+Shift+S', { enabled: false }),
      { type: 'separator' },
      it('import', '&Import Players…', 'CmdOrCtrl+I'),
      it('export', '&Export Players…', 'CmdOrCtrl+E', { enabled: false }),
      it('template', 'Save Import &Template…'),
      { type: 'separator' },
      { label: T('E&xit'), click: () => { if (mainWin && !mainWin.isDestroyed()) mainWin.close(); else app.quit(); } }
    ] },
    { label: T('&Edit'), submenu: [
      it('undo', '&Undo', 'CmdOrCtrl+Z', { enabled: false }),
      it('redo', '&Redo', 'CmdOrCtrl+Y', { enabled: false }),
      { type: 'separator' },
      it('add', '&Add Player…', 'CmdOrCtrl+N'),
      it('edit', '&Edit Player…', 'Enter', { enabled: false }),
      it('dup', '&Duplicate Player…', 'CmdOrCtrl+D', { enabled: false }),
      it('del', 'De&lete Player', 'Delete', { enabled: false }),
      { type: 'separator' },
      it('selAll', 'Select A&ll', 'CmdOrCtrl+A', { enabled: false }),
      it('find', '&Find…', 'CmdOrCtrl+F'),
      { type: 'separator' },
      it('dups', 'Find Du&plicates…', 'CmdOrCtrl+Shift+D', { enabled: false }),
      it('sort', '&Sort && Renumber', null, { enabled: false })
    ] },
    { label: T('&View'), submenu: [
      it('problems', 'Only Players With &Problems'),
      it('resetFilters', '&Reset Filters'),
      { type: 'separator' },
      it('themeDark', '&Dark Theme', null, { type: 'radio', checked: theme === 'dark' }),
      it('themeLight', '&Light Theme', null, { type: 'radio', checked: theme === 'light' }),
      { type: 'separator' },
      it('langEn', 'English', null, { type: 'radio', checked: lang === 'en' }),
      it('langEl', 'Ελληνικά', null, { type: 'radio', checked: lang === 'el' })
    ] },
    { label: T('&Help'), submenu: [
      it('about', '&About CM Real Players Editor', 'F1')
    ] }
  ]));
}
function setMenuState(st) {
  const m = Menu.getApplicationMenu(); if (!m || !st) return;
  for (const id of MENU_ITEMS) { const mi = m.getMenuItemById(id); if (mi) mi.enabled = !!st[id]; }
}
ipcMain.on('open-link', (_e, u) => { if (/^https:\/\/github\.com\/Executor21\//.test(String(u))) shell.openExternal(String(u)); });
let menuState = null;
ipcMain.on('menu-state', (_e, st) => { menuState = st; setMenuState(st); });
ipcMain.on('set-lang', (_e, l) => { const v = l === 'el' ? 'el' : 'en'; if (v === lang) return; lang = v; buildMenu(); setMenuState(menuState); });

app.whenReady().then(() => { buildMenu(); createMain(); });
app.on('window-all-closed', () => app.quit());
