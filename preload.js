// Safe bridge between the pet page and Electron's main process.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('petBridge', {
  isDesktop: true,
  onState: (callback) => ipcRenderer.on('state', (_event, state) => callback(state)),
  onHidden: (callback) => ipcRenderer.on('hidden-changed', (_event, info) => callback(info)),
  onCursor: (callback) => ipcRenderer.on('cursor', (_event, point) => callback(point)),
  grab: () => ipcRenderer.send('grab'),
  release: (wasClick) => ipcRenderer.send('release', wasClick),
  menu: (reason) => ipcRenderer.send('menu', reason || 'context'),
  setInteractive: (on) => ipcRenderer.send('interactive', on),
  hide: (reason) => ipcRenderer.send('hide', reason || 'manual'),
  hideFor: (minutes) => ipcRenderer.send('hide-for', minutes),
  openTask: () => ipcRenderer.send('open-task')
});
