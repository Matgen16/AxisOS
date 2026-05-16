const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('axisAPI', {
  launchApp:     (path)  => ipcRenderer.invoke('launch-app', path),
  listApps:      ()      => ipcRenderer.invoke('list-apps'),
  getSteamGames: ()      => ipcRenderer.invoke('get-steam-games'),
  getVolume:     ()      => ipcRenderer.invoke('get-volume'),
  setVolume:     (level) => ipcRenderer.invoke('set-volume', level),
  toggleMute:    ()      => ipcRenderer.invoke('toggle-mute'),
});
