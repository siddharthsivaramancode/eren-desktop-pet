// Electron main process: a tiny transparent, always-on-top window that walks,
// climbs, drops and naps around the usable area of the screen. It can also
// hide on a triple-click (and snooze for a while) and hand tasks to an agent
// CLI through the Task Desk window.
const { app, BrowserWindow, Menu, ipcMain, screen, dialog, shell, clipboard, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
const CFG = require('./config.js');
const { createTaskManager } = require('./tasks.js');

// Tiny 168x192 pixel-art window: software rendering is plenty for it and
// avoids the large private GPU memory overhead of hardware compositing.
app.disableHardwareAcceleration();

const W = CFG.GRID_W * CFG.SCALE;     // 168 px
const H = CFG.GRID_H * CFG.SCALE;     // 192 px
const rand = (lo, hi) => lo + Math.random() * (hi - lo);

let win = null;
let taskWin = null;
let taskManager = null;
let activeMenu = null;
let timer = null;
let x = 0, y = 0;
let dir = 1;              // 1 = facing right, -1 = facing left
let mode = 'fall';
let titanForm = 'attack';   // which Titan the next "rage" spark shows
let msLeft = 0;
let fallSpeed = 0;
let grabOffset = { x: 0, y: 0 };
let dragStartCursor = null;
let dragMoved = false;
let lastBounds = '';

// ---- hiding / snoozing
let hidden = false;
let hiddenReason = '';
let hiddenAt = 0;
let snoozeUntil = 0;
let snoozeTimer = null;
let watcher = null;
let watcherRetry = null;
let watchBuf = '';
let quadClicks = [];
const QUAD_GAP_MS = 300;    // max gap between fast clicks in a row
const QUAD_WINDOW_MS = 850; // all 4 clicks must land inside this window
const QUAD_GRACE_MS = 500;  // ignore the tail of the triple-click that hid him
let keepOnTopTimer = null;

// ---- persisted settings (calm mode, task defaults, start-up)
let settings = null;
const DEFAULT_SETTINGS = { calm: false, autoApprove: true, cwd: '', provider: 'auto', startWithWindows: true };
const settingsPath = () => path.join(app.getPath('userData'), 'settings.json');

function loadSettings() {
  try {
    const raw = JSON.parse(fs.readFileSync(settingsPath(), 'utf8'));
    return Object.assign({}, DEFAULT_SETTINGS, raw && typeof raw === 'object' ? raw : {});
  } catch (_) {
    return Object.assign({}, DEFAULT_SETTINGS);
  }
}
function saveSettings() {
  try {
    fs.mkdirSync(path.dirname(settingsPath()), { recursive: true });
    fs.writeFileSync(settingsPath(), JSON.stringify(settings, null, 2));
  } catch (_) { /* best effort */ }
}
function updateSettings(partial) {
  Object.assign(settings, partial);
  saveSettings();
}

// Keep Eren around after a reboot: register him to start with Windows (or
// remove the entry when the user unticks "Start with Windows" in the menu).
function applyStartupSetting() {
  if (process.platform !== 'win32' || process.env.PET_TEST === '1') return;
  try {
    const enabled = settings.startWithWindows !== false;
    const opts = app.isPackaged
      ? { openAtLogin: enabled }
      : { openAtLogin: enabled, path: process.execPath, args: [app.getAppPath()] };
    app.setLoginItemSettings(opts);
  } catch (_) { /* registry may be locked down; the pet still runs */ }
}

// Some fullscreen apps try to shove everything else down. Re-assert topmost
// periodically and whenever he reappears so he really stays on screen.
function keepOnTop() {
  if (!win || win.isDestroyed() || hidden || mode === 'drag') return;
  try {
    win.setAlwaysOnTop(true, 'screen-saver');
    win.moveTop();
  } catch (_) { /* window may be closing */ }
}

function currentArea() {
  return screen.getDisplayNearestPoint({
    x: Math.round(x + W / 2),
    y: Math.round(y + H / 2)
  }).workArea;
}

function floorFor(a) {
  // The lowest shadow row lands exactly on the bottom of the work area,
  // with the final art row hanging invisibly below it.
  return a.y + a.height - (CFG.GRID_H - 1) * CFG.SCALE;
}

function edges(a) {
  return {
    left: a.x,
    right: a.x + a.width - W,
    top: a.y,
    floor: floorFor(a)
  };
}

function startTimer() {
  if (!timer) timer = setInterval(step, CFG.TICK);
}
function stopTimer() {
  if (timer) { clearInterval(timer); timer = null; }
}

function pickTitanForm() {
  const forms = CFG.TITAN_FORMS;
  return forms[Math.floor(Math.random() * forms.length)];
}

function sendState() {
  if (win && !win.isDestroyed()) win.webContents.send('state', { mode, dir, titan: titanForm });
}

function setMode(next, seconds, titan) {
  mode = next;
  if (titan && CFG.TITAN_FORMS.includes(titan)) titanForm = titan;
  msLeft = Math.round((seconds || 0) * 1000);
  if (next === 'fall') fallSpeed = 0;
  sendState();
}

function chooseNext() {
  // "Stay put" keeps him on the floor and calm: only idle animations.
  if (settings && settings.calm) {
    setMode('idle', rand(CFG.IDLE_MIN, CFG.IDLE_MAX));
    return;
  }
  const r = Math.random();
  if (r < CFG.CHANCE_WALK) {
    if (Math.random() < 0.45) dir = -dir;
    setMode('walk', rand(CFG.WALK_MIN, CFG.WALK_MAX));
  } else if (r < CFG.CHANCE_WALK + CFG.CHANCE_SLEEP) {
    setMode('sleep', rand(CFG.SLEEP_MIN, CFG.SLEEP_MAX));
  } else if (r < CFG.CHANCE_WALK + CFG.CHANCE_SLEEP + CFG.CHANCE_RAGE) {
    setMode('rage', rand(CFG.RAGE_MIN, CFG.RAGE_MAX), pickTitanForm());
  } else {
    setMode('idle', rand(CFG.IDLE_MIN, CFG.IDLE_MAX));
  }
}

function startClimb(a) {
  const e = edges(a);
  // Climb the nearest wall so the pet is always touching a "wall" when it starts.
  x = (x + W / 2 < a.x + a.width / 2) ? e.left : e.right;
  y = e.floor;
  setMode('climb', 40);
}

function step() {
  if (!win || win.isDestroyed() || hidden) return;
  const a = currentArea();
  const e = edges(a);

  if (mode === 'drag') {
    const c = screen.getCursorScreenPoint();
    x = c.x - grabOffset.x;
    y = c.y - grabOffset.y;
    if (!dragMoved && dragStartCursor && Math.hypot(c.x - dragStartCursor.x, c.y - dragStartCursor.y) > 4) dragMoved = true;
  } else if (mode === 'fall') {
    fallSpeed = Math.min(CFG.MAX_FALL, fallSpeed + CFG.GRAVITY * 3);
    y += fallSpeed;
    if (y >= e.floor) {
      y = e.floor;
      setMode('idle', 1.1 + Math.random());
    }
  } else if (mode === 'climb') {
    y -= CFG.CLIMB;
    msLeft -= CFG.TICK;
    if (y <= e.top) {
      y = e.top;
      dir = (x + W / 2 > a.x + a.width / 2) ? -1 : 1;
      setMode('ceiling', rand(1.4, 3.2));
    } else if (msLeft <= 0) {
      setMode('fall');
    }
  } else if (mode === 'ceiling') {
    y = e.top;
    x += CFG.ZIP * dir;
    msLeft -= CFG.TICK;
    if (x <= e.left || x >= e.right) {
      x = Math.max(e.left, Math.min(e.right, x));
      setMode('lower');
    } else if (msLeft <= 0) {
      setMode('lower');
    }
  } else if (mode === 'lower') {
    y += CFG.LOWER;
    if (y >= e.floor) {
      y = e.floor;
      setMode('idle', 1.2 + Math.random());
    }
  } else {
    y = e.floor;
    if (mode === 'walk') {
      x += CFG.WALK * dir;
      if (x <= e.left || x >= e.right) {
        x = Math.max(e.left, Math.min(e.right, x));
        if (Math.abs(e.right - e.left) > 20 && Math.random() < 0.45) {
          setMode('climb', 40);
        } else {
          dir = -dir;
          msLeft = 1400;
          sendState();
        }
      }
    }
    msLeft -= CFG.TICK;
    if (msLeft <= 0) chooseNext();
  }

  if (mode !== 'drag') x = Math.max(e.left, Math.min(e.right, x));
  // Drop back to the floor on the new display if a monitor disappears.
  if (!['drag', 'fall', 'climb', 'ceiling', 'lower'].includes(mode)) y = e.floor;

  // Always pass the fixed size. On Windows at fractional display scaling
  // (125% here), win.setPosition() grows the window by about 1px on every
  // call, so a walking pet slowly balloons into a giant transparent window.
  // setBounds keeps it pinned to 168x192. (At worst the reported DIP width
  // alternates by 1 transparent pixel; the canvas itself never scales.)
  const bx = Math.round(x), by = Math.round(y);
  const key = `${bx},${by}`;
  if (key !== lastBounds) {
    lastBounds = key;
    win.setBounds({ x: bx, y: by, width: W, height: H }, false);
  }

  // Forwarded mouse-move events aren't reliable when the window is click-
  // through, so feed the cursor position to the page ourselves. The renderer
  // does the pixel-accurate hit test and asks for mouse control when the
  // cursor is actually over Eren. This is what makes him grabbable.
  const c = screen.getCursorScreenPoint();
  win.webContents.send('cursor', {
    x: c.x - bx, y: c.y - by,
    inside: c.x >= bx && c.x < bx + W && c.y >= by && c.y < by + H
  });
}

// ================================================================ HIDE / SNOOZE
function clearSnooze() {
  if (snoozeTimer) { clearTimeout(snoozeTimer); snoozeTimer = null; }
  snoozeUntil = 0;
}

function hidePet(reason, minutes) {
  if (!win || win.isDestroyed() || hidden) return;
  hidden = true;
  hiddenReason = reason || 'manual';
  hiddenAt = Date.now();
  stopTimer();
  clearSnooze();
  closeActiveMenu();
  if (mode === 'drag') mode = 'idle';
  dragStartCursor = null; dragMoved = false;
  win.hide();
  startClickWatch();
  if (minutes && minutes > 0) {
    snoozeUntil = Date.now() + minutes * 60000;
    snoozeTimer = setTimeout(() => { snoozeTimer = null; showPet('snooze'); }, minutes * 60000);
  }
  win.webContents.send('hidden-changed', { hidden: true, reason: hiddenReason, until: snoozeUntil });
}

function showPet(reason) {
  if (!hidden) return;
  hidden = false;
  hiddenReason = '';
  hiddenAt = 0;
  clearSnooze();
  stopClickWatch();
  quadClicks = [];
  if (!win || win.isDestroyed()) return;
  const a = currentArea();
  const e = edges(a);
  x = Math.max(e.left, Math.min(e.right, x));
  y = e.floor;
  fallSpeed = 0;
  lastBounds = '';
  const celebrate = reason === 'snooze' || reason === 'quad-click' || reason === 'second-instance';
  mode = celebrate ? 'happy' : 'idle';
  msLeft = celebrate ? Math.round(CFG.HAPPY_TIME * 1000) : 2000;
  win.setBounds({ x: Math.round(x), y: Math.round(y), width: W, height: H });
  win.setIgnoreMouseEvents(true, { forward: true });
  sendState();
  win.showInactive();
  keepOnTop();
  startTimer();
  win.webContents.send('hidden-changed', { hidden: false, reason });
}

// ---- global left-click watcher (only while hiding)
function startClickWatch() {
  if (watcher) return;
  if (watcherRetry) { clearTimeout(watcherRetry); watcherRetry = null; }
  const script = path.join(__dirname, 'click-watch.ps1');
  watchBuf = '';
  quadClicks = [];
  try {
    const child = spawn('powershell.exe', [
      '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', script
    ], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
    watcher = child;
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      watchBuf += chunk;
      let i;
      while ((i = watchBuf.indexOf('\n')) >= 0) {
        const line = watchBuf.slice(0, i).trim();
        watchBuf = watchBuf.slice(i + 1);
        if (line.startsWith('DOWN')) handleGlobalClick();
      }
    });
    child.on('error', () => { if (watcher === child) watcher = null; });
    child.on('exit', () => {
      if (watcher !== child) return;
      watcher = null;
      // Restart if it ever dies while the pet is still hiding (retry, not a tight loop).
      if (hidden && !watcherRetry) {
        watcherRetry = setTimeout(() => { watcherRetry = null; if (hidden) startClickWatch(); }, 2500);
      }
    });
  } catch (_) {
    watcher = null;
  }
}

function stopClickWatch() {
  if (watcherRetry) { clearTimeout(watcherRetry); watcherRetry = null; }
  if (watcher) {
    const child = watcher;
    watcher = null;
    try { child.kill(); } catch (_) { /* already gone */ }
  }
  watchBuf = '';
  quadClicks = [];
}

function handleGlobalClick() {
  if (!hidden) return;
  const now = Date.now();
  if (now - hiddenAt < QUAD_GRACE_MS) return;
  const last = quadClicks[quadClicks.length - 1];
  // Only four fast clicks in a row count: each click must follow the previous
  // one quickly, and the whole burst has to fit inside the window. A slower
  // click (or any pause) starts the streak over, so casual clicking never
  // wakes him up.
  const fastGap = last && now - last <= QUAD_GAP_MS;
  const inWindow = quadClicks.length > 0 && now - quadClicks[0] <= QUAD_WINDOW_MS;
  if (fastGap && inWindow) quadClicks.push(now);
  else quadClicks = [now];
  if (quadClicks.length >= 4) {
    quadClicks = [];
    showPet('quad-click');
  }
}

// ================================================================ PET REACTIONS
function react(kind, info) {
  if (!win || win.isDestroyed() || hidden) return;
  if (['drag', 'fall', 'climb', 'ceiling', 'lower'].includes(mode)) return;
  // A task calls the matching Titan: starting a job shows it for a moment,
  // a failure makes him rage in that form, success leaves him happy.
  if (kind === 'start') {
    const form = (info && info.titan) || CFG.titanForTask(info && info.prompt);
    setMode('rage', 3.2, form);
  } else if (kind === 'failed') {
    const form = (info && info.titan) || CFG.titanForTask(info && info.prompt);
    setMode('rage', Math.min(2.4, CFG.RAGE_MIN), form);
  } else {
    setMode('happy', CFG.HAPPY_TIME);
  }
}

function setCalm(on) {
  updateSettings({ calm: !!on });
  if (settings.calm && win && !win.isDestroyed() && !hidden) {
    if (!['drag', 'fall', 'climb', 'ceiling', 'lower'].includes(mode)) setMode('idle', 3);
  }
}

// ================================================================ MENU
function closeActiveMenu() {
  if (!activeMenu) return;
  const menu = activeMenu;
  activeMenu = null;
  try { menu.closePopup(win || undefined); } catch (_) { /* already closed */ }
}


// ---- Your day: read from the task world sync (~\Website business\HUD task world\sync.json)
const TASK_WORLD = path.join(os.homedir(), 'Website business', 'HUD task world');
function readDay() {
  try { return JSON.parse(require('fs').readFileSync(require('path').join(TASK_WORLD, 'sync.json'), 'utf8')); } catch { return null; }
}
function refreshDay() {   // re-run the sync in the background; the next menu shows the fresh day
  try { require('child_process').execFile('node', ['sync.mjs'], { cwd: TASK_WORLD, windowsHide: true }, () => {}); } catch {}
}
function openTaskWorld() {
  const url = 'http://localhost:5310/viewer.html';
  require('http').get(url, (res) => { res.resume(); shell.openExternal(url); }).on('error', () => {
    try {
      require('child_process').spawn('python', ['-m', 'http.server', '5310', '--bind', '127.0.0.1', '--directory', TASK_WORLD], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    } catch {}
    setTimeout(() => shell.openExternal(url), 1200);
  });
}
function dayMenu() {
  const sync = readDay();
  if (!sync) return { label: 'Your day', submenu: [{ label: 'No sync yet', enabled: false }, { label: 'Sync now', click: refreshDay }] };
  const d = sync.day, items = [{ label: d.line, enabled: false }, { type: 'separator' }];
  if (d.reports.length) { items.push({ label: 'Read', enabled: false }); for (const r of d.reports) items.push({ label: '   ' + r.name, click: () => shell.openPath(r.path) }); }
  if (d.needs.length) { items.push({ label: 'Needs you', enabled: false }); for (const n of d.needs) items.push({ label: `   ${n.name}: ${n.why}`, click: () => shell.openPath(n.path) }); }
  items.push({ type: 'separator' }, { label: 'Open the task world', click: openTaskWorld }, { label: 'Sync now', click: refreshDay });
  return { label: 'Your day', submenu: items };
}
function popupMenu(reason) {
  if (!win || win.isDestroyed() || hidden) return;
  closeActiveMenu();
  const a = currentArea();
  // Position relative to the pet window so the menu stays under the cursor
  // even on scaled displays, and let Electron keep it inside the work area.
  const c = screen.getCursorScreenPoint();
  const relX = Math.max(4, Math.min(W - 4, Math.round(c.x - x)));
  const relY = Math.max(4, Math.min(H - 4, Math.round(c.y - y)));
  const hideChoices = [15, 30, 60, 180].map((m) => ({
    label: m < 60 ? `${m} minutes` : m === 60 ? '1 hour' : `${m / 60} hours`,
    click: () => hidePet('snooze', m)
  }));
  const untilQuad = { label: 'Until I quadruple-click', click: () => hidePet('manual') };
  const petActions = [
    { label: 'Pet', click: () => setMode('happy', CFG.HAPPY_TIME) },
    { label: 'Take a walk', click: () => { if (Math.random() < 0.5) dir = -dir; setMode('walk', 7); } },
    { label: 'Climb the wall', click: () => startClimb(a) },
    { label: 'Take a nap', click: () => setMode('sleep', 14) },
    { label: 'Titan spark (random form)', click: () => setMode('rage', 5, pickTitanForm()) }
  ];
  const taskItem = { label: 'Give Eren a task…', click: () => openTaskWindow() };
  const stayPut = { label: "Stay put (don't wander)", type: 'checkbox', checked: !!settings.calm, click: (item) => setCalm(item.checked) };
  const startWithWindows = {
    label: 'Start with Windows', type: 'checkbox', checked: settings.startWithWindows !== false,
    click: (item) => { updateSettings({ startWithWindows: item.checked }); applyStartupSetting(); }
  };
  const recentre = { label: 'Recentre on this screen', click: () => { x = a.x + (a.width - W) / 2; y = floorFor(a); setMode('idle', 2); } };
  const quit = { label: 'Quit', click: () => app.quit() };

  let template;
  if (reason === 'double') {
    // Double-click: the "off screen for a while" choices come first.
    template = [
      { label: 'Put Eren off screen for a while', enabled: false },
      ...hideChoices,
      untilQuad,
      { type: 'separator' },
      dayMenu(),
      taskItem,
      { type: 'separator' },
      ...petActions,
      { type: 'separator' },
      recentre,
      startWithWindows,
      { type: 'separator' },
      quit
    ];
  } else {
    template = [
      dayMenu(),
      { type: 'separator' },
      ...petActions,
      { type: 'separator' },
      taskItem,
      { type: 'separator' },
      { label: 'Hide now (or triple-click him)', click: () => hidePet('manual') },
      { label: 'Put him off screen for a while…', submenu: [...hideChoices, { type: 'separator' }, untilQuad] },
      stayPut,
      startWithWindows,
      { type: 'separator' },
      recentre,
      { type: 'separator' },
      quit
    ];
  }
  const menu = Menu.buildFromTemplate(template);
  activeMenu = menu;
  menu.once('menu-will-close', () => { if (activeMenu === menu) activeMenu = null; });
  menu.popup({ window: win, x: relX, y: relY });
}

// ================================================================ TASK DESK WINDOW
function openTaskWindow() {
  if (taskWin && !taskWin.isDestroyed()) {
    if (taskWin.isMinimized()) taskWin.restore();
    taskWin.show();
    taskWin.focus();
    return;
  }
  taskWin = new BrowserWindow({
    width: 780, height: 760, minWidth: 560, minHeight: 560,
    title: "Eren — Task Desk", backgroundColor: '#14101d', autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'task-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false
    }
  });
  taskWin.setMenuBarVisibility(false);
  taskWin.loadFile('task.html');
  taskWin.once('ready-to-show', () => {
    if (taskWin && !taskWin.isDestroyed()) { taskWin.show(); taskWin.focus(); }
  });
  taskWin.on('closed', () => { taskWin = null; });
  taskWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  taskWin.webContents.on('will-navigate', (e) => e.preventDefault());
}

function registerTaskIpc() {
  ipcMain.handle('task:init', () => {
    taskManager.detectProviders();
    const info = taskManager.providerList();
    return Object.assign({
      settings: {
        provider: settings.provider || 'auto',
        cwd: settings.cwd || os.homedir(),
        autoApprove: settings.autoApprove !== false
      },
      defaultCwd: os.homedir(),
      history: taskManager.historySummaries()
    }, info);
  });

  ipcMain.handle('task:run', (_event, payload) => {
    if (payload && typeof payload === 'object') {
      const patch = {};
      if (typeof payload.provider === 'string') patch.provider = payload.provider;
      if (typeof payload.cwd === 'string') patch.cwd = payload.cwd;
      if (typeof payload.autoApprove === 'boolean') patch.autoApprove = payload.autoApprove;
      updateSettings(patch);
    }
    return taskManager.startTask(payload);
  });

  ipcMain.handle('task:stop', () => taskManager.stopTask());

  ipcMain.handle('task:browse', async () => {
    const opts = {
      title: 'Pick the folder Eren should work in',
      defaultPath: (settings.cwd && fs.existsSync(settings.cwd)) ? settings.cwd : os.homedir(),
      properties: ['openDirectory', 'createDirectory']
    };
    const res = (taskWin && !taskWin.isDestroyed())
      ? await dialog.showOpenDialog(taskWin, opts)
      : await dialog.showOpenDialog(opts);
    return (!res.canceled && res.filePaths && res.filePaths[0]) ? res.filePaths[0] : null;
  });

  ipcMain.handle('task:reveal', (_event, dir) => {
    const d = String(dir || settings.cwd || os.homedir());
    if (!fs.existsSync(d)) return 'Folder not found';
    return shell.openPath(d);
  });

  ipcMain.handle('task:settings', (_event, partial) => {
    if (partial && typeof partial === 'object') {
      const patch = {};
      for (const k of ['provider', 'cwd', 'autoApprove']) if (k in partial) patch[k] = partial[k];
      updateSettings(patch);
    }
    return settings;
  });

  ipcMain.handle('task:log', (_event, id) => taskManager.getLog(String(id || '')));
  ipcMain.handle('task:clearHistory', () => { taskManager.clearHistory(); return true; });
}

// ================================================================ APP LIFECYCLE
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.whenReady().then(() => {
    settings = loadSettings();
    applyStartupSetting();
    taskManager = createTaskManager({
      app, clipboard, Notification,
      onEvent: (ev) => { if (taskWin && !taskWin.isDestroyed()) taskWin.webContents.send('task:event', ev); },
      onReact: (kind, info) => react(kind, info)
    });
    registerTaskIpc();

    // Once a day, Eren tells you your day (from the task world sync)
    refreshDay();
    setTimeout(() => {
      const today = new Date().toDateString(), sync = readDay();
      if (!sync || settings.dayShown === today || !Notification.isSupported()) return;
      updateSettings({ dayShown: today });
      const n = new Notification({ title: 'Your day', body: sync.day.line + (sync.day.reports.length ? `. Read: ${sync.day.reports.map((r) => r.name).join(', ')}` : '') });
      n.on('click', openTaskWorld); n.show(); react && react('happy');
    }, 6000);

    const a = screen.getPrimaryDisplay().workArea;
    x = a.x + (a.width - W) / 2;
    y = a.y;

    win = new BrowserWindow({
      x: Math.round(x), y: Math.round(y), width: W, height: H,
      transparent: true, frame: false, resizable: false, hasShadow: false,
      alwaysOnTop: true, skipTaskbar: true, focusable: false,
      fullscreenable: false, maximizable: false, minimizable: false,
      show: false,
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        spellcheck: false,
        backgroundThrottling: false
      }
    });

    win.setAlwaysOnTop(true, 'screen-saver');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    // Let clicks fall through the transparent corners. The renderer asks for
    // mouse control back whenever the cursor is actually over the character.
    win.setIgnoreMouseEvents(true, { forward: true });
    win.once('ready-to-show', () => {
      if (win && !win.isDestroyed() && !hidden) { win.showInactive(); keepOnTop(); }
    });
    win.on('show', () => keepOnTop());

    win.loadFile('pet.html', { query: { pet: '1' } });
    win.webContents.once('did-finish-load', () => {
      setMode('fall');
      startTimer();
      // Stay above other windows all the time, even ones opened later.
      if (keepOnTopTimer) clearInterval(keepOnTopTimer);
      keepOnTopTimer = setInterval(keepOnTop, 8000);
      keepOnTop();
    });
    win.on('closed', () => {
      win = null; stopTimer();
      if (keepOnTopTimer) { clearInterval(keepOnTopTimer); keepOnTopTimer = null; }
    });

    screen.on('display-removed', () => {
      if (!win || win.isDestroyed() || hidden) return;
      const next = screen.getPrimaryDisplay().workArea;
      const e = edges(next);
      x = Math.max(e.left, Math.min(e.right, next.x + (next.width - W) / 2));
      y = e.floor; setMode('idle', 2);
    });
  });

  app.on('second-instance', () => {
    if (!win || win.isDestroyed()) return;
    const a = screen.getPrimaryDisplay().workArea;
    x = a.x + (a.width - W) / 2; y = floorFor(a);
    if (hidden) { showPet('second-instance'); return; }
    setMode('idle', 2);
  });

  app.on('before-quit', () => {
    closeActiveMenu();
    stopClickWatch();
    clearSnooze();
    stopTimer();
    if (keepOnTopTimer) { clearInterval(keepOnTopTimer); keepOnTopTimer = null; }
    if (taskManager) taskManager.dispose();
  });

  ipcMain.on('grab', () => {
    const c = screen.getCursorScreenPoint();
    grabOffset = { x: c.x - x, y: c.y - y };
    dragStartCursor = { x: c.x, y: c.y };
    dragMoved = false;
    if (win && !win.isDestroyed()) win.setIgnoreMouseEvents(false);
    setMode('drag');
  });

  ipcMain.on('release', (_event, wasClick) => {
    if (hidden) return;
    // Main is authoritative about whether he moved: even if the renderer
    // missed pointermove events while the window followed the cursor, a
    // real drag must end with a drop (fall), never snap back as a click.
    const dropped = !wasClick || dragMoved;
    dragStartCursor = null;
    dragMoved = false;
    if (dropped) setMode('fall');
    else setMode('happy', CFG.HAPPY_TIME);
    if (win && !win.isDestroyed()) win.setIgnoreMouseEvents(true, { forward: true });
  });

  ipcMain.on('interactive', (_event, on) => {
    if (!win || win.isDestroyed() || hidden) return;
    if (mode === 'drag') return; // keep the mouse while the pet is being carried
    win.setIgnoreMouseEvents(!on, { forward: true });
  });

  ipcMain.on('menu', (_event, reason) => { if (win && !win.isDestroyed()) popupMenu(reason === 'double' ? 'double' : 'context'); });

  ipcMain.on('hide', (_event, reason) => { hidePet(reason === 'snooze' ? 'snooze' : reason === 'triple' ? 'triple' : 'manual'); });
  ipcMain.on('hide-for', (_event, minutes) => { hidePet('snooze', Math.max(1, Number(minutes) || 30)); });
  ipcMain.on('open-task', () => openTaskWindow());

  app.on('window-all-closed', () => app.quit());
}

// TEMP TEST HOOK
if (process.env.PET_TEST === '1') {
  global.__petTest = {
    state: () => ({ x, y, dir, mode, titan: titanForm, msLeft, fallSpeed, dragMoved, hidden, hiddenReason, snoozeUntil, hiddenAt, watcher: !!watcher, quadClicks: quadClicks.slice(), bounds: win && !win.isDestroyed() ? win.getBounds() : null, visible: !!(win && !win.isDestroyed() && win.isVisible()), top: !!(win && !win.isDestroyed() && win.isAlwaysOnTop()) }),
    setMode, step, startClimb, pickTitanForm,
    stop: () => { if (timer) clearInterval(timer); timer = null; },
    restart: () => { if (!timer) timer = setInterval(step, CFG.TICK); },
    place: (xx, yy, d, m, sec) => { x = xx; y = yy; dir = d || 1; lastBounds = ''; dragStartCursor = null; dragMoved = false; setMode(m || 'idle', sec === undefined ? 30 : sec); },
    hidePet, showPet, handleGlobalClick, react, setCalm, openTaskWindow, popupMenu, closeMenu: closeActiveMenu, keepOnTop,
    quadRules: () => ({ gap: QUAD_GAP_MS, window: QUAD_WINDOW_MS, grace: QUAD_GRACE_MS }),
    getSettings: () => settings,
    getTaskManager: () => taskManager,
    getTaskWin: () => (taskWin && !taskWin.isDestroyed() ? taskWin : null),
    getWin: () => (win && !win.isDestroyed() ? win : null)
  };
}
