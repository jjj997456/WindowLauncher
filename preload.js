const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  login: () => ipcRenderer.invoke('login'),
  play: o => ipcRenderer.invoke('play', o),
  mods: id => ipcRenderer.invoke('mods', id),
  openMods: id => ipcRenderer.invoke('openMods', id),
  window: a => ipcRenderer.send('window', a),
  onStatus: f => ipcRenderer.on('status', (_e, t) => f(t))
});
