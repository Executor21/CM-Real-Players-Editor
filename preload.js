const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('api', {
  openFile: () => ipcRenderer.invoke('open-file'),
  pickSavePath: (name) => ipcRenderer.invoke('pick-save-path', name),
  saveFile: (o) => ipcRenderer.invoke('save-file', o),
  companions: (file) => ipcRenderer.invoke('companions', file),
  setEditorDirty: (v) => ipcRenderer.send('editor-dirty', !!v),
  getPathForFile: (f) => { try { return webUtils ? webUtils.getPathForFile(f) : f.path; /* Electron 22 (the Windows 7 build) has no webUtils */ } catch { return null; } },
  setDirty: (v) => ipcRenderer.send('set-dirty', !!v),
  version: () => ipcRenderer.invoke('app-version'),
  dirtyEditors: () => ipcRenderer.invoke('dirty-editors'),
  closeEditors: () => ipcRenderer.send('close-editors'),
  openEditor: (o) => ipcRenderer.invoke('open-editor', o),
  getInit: () => ipcRenderer.invoke('editor-init'),
  savePlayer: (o) => ipcRenderer.invoke('editor-save', o),
  closeSelf: () => ipcRenderer.send('close-self'),
  onPlayerSaved: (cb) => ipcRenderer.on('player-saved', (_e, d) => cb(d)),
  onConfirmClose: (cb) => ipcRenderer.on('confirm-close', (_e, d) => cb(d)),
  closeConfirmed: () => ipcRenderer.send('close-confirmed'),
  setTheme: (t) => ipcRenderer.send('set-theme', String(t)),
  onMenu: (cb) => ipcRenderer.on('menu', (_e, a) => cb(String(a))),
  openLink: (u) => ipcRenderer.send('open-link', String(u)),
  setMenuState: (st) => ipcRenderer.send('menu-state', st)
});
