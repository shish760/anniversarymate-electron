/* 拾光纪念日 Electron 主进程：负责窗口与本地数据读写。 */
'use strict';

const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

const APP_VERSION = '1.0.0';
const ARGV = process.argv.slice(1);
const SELFTEST = ARGV.indexOf('--selftest') >= 0;
let mainWindow = null;

function argValue(name) {
  for (let i = 0; i < ARGV.length; i += 1) {
    if (ARGV[i].indexOf(name + '=') === 0) { return ARGV[i].slice(name.length + 1); }
  }
  return '';
}

if (SELFTEST) {
  const dir = argValue('--selftest-dir');
  if (dir) { app.setPath('userData', path.resolve(dir)); }
}

function dataFile() {
  return path.join(app.getPath('userData'), 'data.json');
}

function normalizeState(raw) {
  const state = { schema: 1, start_date: null, events: [], settings: { remind_days: 7 } };
  if (!raw || typeof raw !== 'object') { return state; }

  if (typeof raw.start_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.start_date)) {
    state.start_date = raw.start_date;
  }
  if (Array.isArray(raw.events)) {
    raw.events.forEach(function (item) {
      if (!item || typeof item !== 'object') { return; }
      if (typeof item.title !== 'string' || !item.title.trim()) { return; }
      if (typeof item.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(item.date)) { return; }
      state.events.push({
        id: String(item.id || ('e' + Date.now() + Math.floor(Math.random() * 1000))),
        title: item.title.trim().slice(0, 40),
        date: item.date,
        kind: ['纪念日', '生日', '节日', '其他'].indexOf(item.kind) >= 0 ? item.kind : '纪念日',
        repeat_yearly: !!item.repeat_yearly,
        remind_days: Number.isInteger(item.remind_days) ? item.remind_days : 7,
        note: String(item.note || '').trim().slice(0, 200)
      });
    });
  }
  if (raw.settings && Number.isInteger(raw.settings.remind_days)) {
    state.settings.remind_days = raw.settings.remind_days;
  }
  return state;
}

function readState() {
  const target = dataFile();
  if (!fs.existsSync(target)) { return normalizeState(null); }
  try {
    const content = fs.readFileSync(target, 'utf8');
    return normalizeState(JSON.parse(content));
  } catch (e) {
    try {
      fs.renameSync(target, target + '.corrupt-' + Date.now());
    } catch (renameError) { /* 备份失败不影响启动 */ }
    return normalizeState(null);
  }
}

function writeState(state) {
  const target = dataFile();
  const clean = normalizeState(state);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const temp = target + '.tmp';
  fs.writeFileSync(temp, JSON.stringify(clean, null, 2), 'utf8');
  fs.renameSync(temp, target);
  return clean;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 980,
    height: 760,
    minWidth: 720,
    minHeight: 560,
    title: '拾光纪念日',
    backgroundColor: '#f7f6f3',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.on('closed', function () { mainWindow = null; });
}

async function runSelftest() {
  const outDir = path.resolve(argValue('--selftest-out') || path.join(__dirname, '..', 'dist'));
  fs.mkdirSync(outDir, { recursive: true });
  const report = { steps: [], ok: true };
  function step(name, extra) {
    report.steps.push(Object.assign({ name: name, ok: true }, extra || {}));
  }
  function fail(name, error) {
    report.ok = false;
    report.steps.push({ name: name, ok: false, error: String(error && error.message ? error.message : error) });
  }

  try {
    const seed = {
      start_date: '2025-05-20',
      events: [
        { id: 'st1', title: '第一次见面', date: '2025-05-20', kind: '纪念日', repeat_yearly: true, remind_days: 7, note: '今天天气很好' },
        { id: 'st2', title: '妈妈生日', date: '1965-03-08', kind: '生日', repeat_yearly: true, remind_days: 3, note: '' }
      ],
      settings: { remind_days: 7 }
    };
    const saved = writeState(seed);
    step('write', { events: saved.events.length, start_date: saved.start_date });

    const back = readState();
    if (back.events.length !== 2 || back.start_date !== '2025-05-20') {
      throw new Error('回读数据不一致');
    }
    step('readback', { events: back.events.length });

    if (!fs.existsSync(dataFile())) { throw new Error('数据文件未落盘'); }
    step('file', { path: dataFile(), size: fs.statSync(dataFile()).size });

    await new Promise(function (resolve, reject) {
      if (mainWindow.webContents.isLoading()) {
        mainWindow.webContents.once('did-finish-load', resolve);
        mainWindow.webContents.once('did-fail-load', function (e, code, desc) { reject(new Error('页面加载失败 ' + code + ' ' + desc)); });
      } else { resolve(); }
    });
    step('load');

    const probe = await mainWindow.webContents.executeJavaScript(
      '(async function(){' +
      '  var bridge = window.Bridge || null;' +
      '  if (!bridge) { return { bridge: false }; }' +
      '  var app = await bridge.getApp();' +
      '  var state = await bridge.getState();' +
      '  return { bridge: true, version: app.version, events: state.state.events.length, days: (document.querySelector("#daysNumber") || {}).textContent || "", title: document.title };' +
      '})()'
    );
    if (!probe.bridge) { throw new Error('Bridge 未注入'); }
    step('bridge', probe);

    await new Promise(function (r) { setTimeout(r, 1200); });
    const image = await mainWindow.webContents.capturePage();
    const shot = path.join(outDir, 'electron-selftest.png');
    fs.writeFileSync(shot, image.toPNG());
    step('screenshot', { path: shot, bytes: fs.statSync(shot).size });
  } catch (e) {
    fail('exception', e);
  }

  const reportPath = path.join(outDir, 'electron-selftest.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8');
  process.stdout.write('SELFTEST ' + JSON.stringify(report) + '\n');
  app.exit(report.ok ? 0 : 1);
}

app.whenReady().then(function () {
  ipcMain.handle('app:get', function () {
    return { ok: true, version: APP_VERSION, data_path: dataFile() };
  });

  ipcMain.handle('state:get', function () {
    return { ok: true, state: readState() };
  });

  ipcMain.handle('state:save', function (event, payload) {
    try {
      const clean = writeState(payload && payload.state ? payload.state : payload);
      return { ok: true, state: clean };
    } catch (e) {
      return { ok: false, error: String(e && e.message ? e.message : e) };
    }
  });

  ipcMain.handle('state:export', async function () {
    if (!mainWindow) { return { ok: false, error: '窗口不可用' }; }
    const result = await dialog.showSaveDialog(mainWindow, {
      title: '导出备份',
      defaultPath: '拾光纪念日-备份-' + new Date().toISOString().slice(0, 10) + '.json',
      filters: [{ name: 'JSON 文件', extensions: ['json'] }]
    });
    if (result.canceled || !result.filePath) { return { ok: false, canceled: true }; }
    try {
      fs.writeFileSync(result.filePath, JSON.stringify(readState(), null, 2), 'utf8');
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String(e && e.message ? e.message : e) };
    }
  });

  ipcMain.handle('state:import', async function () {
    if (!mainWindow) { return { ok: false, error: '窗口不可用' }; }
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '导入备份',
      filters: [{ name: 'JSON 文件', extensions: ['json'] }],
      properties: ['openFile']
    });
    if (result.canceled || !result.filePaths.length) { return { ok: false, canceled: true }; }
    try {
      const raw = JSON.parse(fs.readFileSync(result.filePaths[0], 'utf8'));
      const clean = writeState(raw);
      return { ok: true, state: clean };
    } catch (e) {
      return { ok: false, error: String(e && e.message ? e.message : e) };
    }
  });

  createWindow();

  if (SELFTEST) {
    runSelftest();
    return;
  }

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) { createWindow(); }
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') { app.quit(); }
});
