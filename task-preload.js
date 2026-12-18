// Safe bridge for the Task Desk window (no Node access in the page itself).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('taskBridge', {
  isDesktop: true,
  init: () => ipcRenderer.invoke('task:init'),
  run: (payload) => ipcRenderer.invoke('task:run', payload),
  stop: () => ipcRenderer.invoke('task:stop'),
  browse: () => ipcRenderer.invoke('task:browse'),
  reveal: (dir) => ipcRenderer.invoke('task:reveal', dir),
  saveSettings: (partial) => ipcRenderer.invoke('task:settings', partial),
  getLog: (id) => ipcRenderer.invoke('task:log', id),
  clearHistory: () => ipcRenderer.invoke('task:clearHistory'),
  onEvent: (callback) => { ipcRenderer.on('task:event', (_event, ev) => callback(ev)); }
});
