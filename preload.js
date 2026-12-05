/* 渲染进程安全桥接：仅暴露必要的本地数据接口。 */
'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('Bridge', {
  getApp: function () { return ipcRenderer.invoke('app:get'); },
  getState: function () { return ipcRenderer.invoke('state:get'); },
  saveState: function (state) { return ipcRenderer.invoke('state:save', { state: state }); },
  exportState: function () { return ipcRenderer.invoke('state:export'); },
  importState: function () { return ipcRenderer.invoke('state:import'); }
});
