/*
 * TASK DESK — main-process half.
 *
 * Routes a task typed by the user to one of the coding agents installed on
 * this PC:
 *   opencode  headless  ->  `opencode run [--auto]`  (prompt on stdin, streamed)
 *   claude    headless  ->  `claude -p --output-format text [--permission-mode bypassPermissions]`
 *   freebuff  interactive only -> prompt goes to the clipboard and a terminal
 *                                 window is opened in the chosen folder
 *
 * "auto" picks the first available provider in the order opencode, claude,
 * freebuff. Everything is streamed back to the task window as plain text
 * events so the renderer never sees a child process.
 */
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const CFG = require('./config.js');

const PROVIDERS = [
  { id: 'opencode', label: 'OpenCode', cmd: 'opencode', kind: 'stream' },
  { id: 'freebuff', label: 'Freebuff', cmd: 'freebuff', kind: 'handoff' },
  { id: 'claude', label: 'Claude', cmd: 'claude', kind: 'stream' }
];
const AUTO_ORDER = ['opencode', 'claude', 'freebuff'];
const MAX_LOG = 200000;
const MAX_HISTORY = 15;

// Matches CSI / OSC / single-char escape sequences plus stray control bytes.
const ANSI_RE = /[\u001B\u009B][[\]()#;?]*(?:(?:(?:[a-zA-Z\d]*(?:;[-a-zA-Z\d/#&.:=?%@~_]+)*)?\u0007)|(?:(?:\d{1,4}(?:[;:]\d{0,4})*)?[\dA-PR-TZcf-nq-uy=><~]))/g;
function stripAnsi(s) {
  return String(s).replace(ANSI_RE, '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
}

function findOnPath(cmd) {
  try {
    const r = spawnSync('where.exe', [cmd], { encoding: 'utf8', windowsHide: true, timeout: 4000 });
    if (r.status === 0 && r.stdout) {
      const lines = r.stdout.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const native = lines.find((l) => /\.(exe|cmd|bat)$/i.test(l));
      if (native || lines[0]) return native || lines[0];
    }
  } catch (_) { /* fall through */ }
  return null;
}

function commandFor(id, autoApprove) {
  if (id === 'opencode') return 'opencode run' + (autoApprove ? ' --auto' : '');
  if (id === 'claude') return 'claude -p --output-format text' + (autoApprove ? ' --permission-mode bypassPermissions' : '');
  return null;
}

function createTaskManager(opts) {
  const { app, clipboard, Notification } = opts;
  const onEvent = opts.onEvent || (() => {});
  const onReact = opts.onReact || (() => {});
  const historyFile = path.join(app.getPath('userData'), 'task-history.json');

  let seq = 0;
  let current = null;             // the running record (stream providers only)
  const records = new Map();      // id -> record (logs included)
  const history = [];             // newest first, summary + log
  let historyDirty = false;

  // ---------------------------------------------------------------- providers
  let cached = null;
  function detectProviders() {
    const list = PROVIDERS.map((p) => {
      const exe = findOnPath(p.cmd);
      return {
        id: p.id, label: p.label, kind: p.kind, cmd: p.cmd,
        available: !!exe, path: exe || '', version: ''
      };
    });
    const wt = findOnPath('wt.exe');
    cached = { list, terminal: wt || '' };
    return cached;
  }
  function providerList() {
    const c = cached || detectProviders();
    return {
      providers: c.list.map((p) => ({ ...p })),
      terminal: c.terminal,
      autoOrder: AUTO_ORDER.slice()
    };
  }

  function pickProvider(requested) {
    const c = cached || detectProviders();
    const byId = (id) => c.list.find((p) => p.id === id);
    if (requested && requested !== 'auto') {
      const p = byId(requested);
      if (!p) return { error: `Unknown provider "${requested}".` };
      if (!p.available) {
        return { error: `${p.label} was not found on your PATH. Install it (or pick another provider) and try again.` };
      }
      return { provider: p };
    }
    for (const id of AUTO_ORDER) {
      const p = byId(id);
      if (p && p.available) return { provider: p };
    }
    return { error: 'No agent CLI was found on your PATH. Install OpenCode, Claude Code or Freebuff first.' };
  }

  // ---------------------------------------------------------------- history
  function loadHistory() {
    try {
      const raw = fs.readFileSync(historyFile, 'utf8');
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        for (const item of arr.slice(0, MAX_HISTORY)) {
          if (!item || !item.id) continue;
          history.push(item);
          records.set(item.id, item);
        }
      }
    } catch (_) { /* first run */ }
  }
  // Only plain data goes to disk: records also carry a live ChildProcess in
  // `proc`, which is not serialisable and should never end up in history.
  function persistedRecord(r) {
    const out = summary(r);
    out.log = (r.log || '').slice(-60000);
    return out;
  }
  function writeHistoryNow() {
    try {
      const slim = history.slice(0, MAX_HISTORY).map(persistedRecord);
      fs.mkdirSync(path.dirname(historyFile), { recursive: true });
      fs.writeFileSync(historyFile, JSON.stringify(slim, null, 2));
    } catch (_) { /* best effort */ }
  }
  function saveHistory() {
    historyDirty = true;
    clearTimeout(saveHistory._t);
    saveHistory._t = setTimeout(() => {
      historyDirty = false;
      writeHistoryNow();
    }, 250);
  }
  function summary(r) {
    return {
      id: r.id, provider: r.provider, providerLabel: r.providerLabel, kind: r.kind,
      status: r.status, exitCode: r.exitCode, startedAt: r.startedAt, endedAt: r.endedAt,
      prompt: r.prompt, cwd: r.cwd, autoApprove: r.autoApprove, titan: r.titan || '', detail: r.detail || '',
      excerpt: (r.log || '').trim().split(/\r?\n/).slice(-1)[0] || ''
    };
  }
  function historySummaries() { return history.slice(0, MAX_HISTORY).map(summary); }

  function notify(title, body) {
    try {
      if (!Notification || (Notification.isSupported && !Notification.isSupported())) return;
      new Notification({ title, body: String(body || '').slice(0, 220), silent: false }).show();
    } catch (_) { /* notifications are optional */ }
  }

  // ---------------------------------------------------------------- runs
  function resolveCwd(cwd) {
    const fallback = os.homedir();
    const dir = (cwd && String(cwd).trim()) || fallback;
    try {
      if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) return { cwd: path.resolve(dir) };
    } catch (_) { /* invalid */ }
    return { error: `That folder does not exist: ${dir}` };
  }

  function makeRun(fields) {
    seq += 1;
    const id = 'r' + Date.now().toString(36) + '-' + seq;
    const record = Object.assign({
      id, status: 'running', exitCode: null, startedAt: Date.now(), endedAt: 0,
      prompt: '', cwd: '', autoApprove: false, detail: '', log: '', pid: null
    }, fields);
    records.set(id, record);
    history.unshift(record);
    while (history.length > MAX_HISTORY) {
      const dropped = history.pop();
      if (dropped && dropped !== current) records.delete(dropped.id);
    }
    return record;
  }

  function emitLog(run, text) {
    if (!text) return;
    run.log = (run.log + text).slice(-MAX_LOG);
    onEvent({ type: 'log', id: run.id, text });
  }

  function finishRun(run, status, exitCode, detail) {
    if (!run || run.finished) return;
    run.finished = true;
    run.status = status;
    run.exitCode = exitCode === undefined ? null : exitCode;
    run.endedAt = Date.now();
    if (detail) run.detail = detail;
    if (current === run) current = null;
    onEvent({ type: 'status', run: summary(run) });
    onEvent({ type: 'history', history: historySummaries() });
    saveHistory();
    const info = { prompt: run.prompt, titan: run.titan };
    if (status === 'done') {
      onReact('done', info);
      notify('Eren finished the task', (run.providerLabel || 'The agent') + ' wrapped it up: ' + oneLine(run.prompt));
    } else if (status === 'failed') {
      onReact('failed', info);
      notify('Eren hit a snag', (run.detail || ((run.providerLabel || 'The agent') + ' stopped with an error.')) + ' — ' + oneLine(run.prompt));
    }
  }
  function oneLine(s) { return String(s || '').replace(/\s+/g, ' ').trim().slice(0, 90); }

  function startStream(run) {
    const command = commandFor(run.provider, run.autoApprove);
    let proc;
    try {
      proc = spawn(command, [], {
        cwd: run.cwd,
        shell: true,
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
        env: Object.assign({}, process.env, { NO_COLOR: '1', FORCE_COLOR: '0', TERM: 'dumb' })
      });
    } catch (err) {
      emitLog(run, `Could not start ${run.providerLabel}: ${err.message}\n`);
      finishRun(run, 'failed', null, err.message);
      return;
    }
    run.proc = proc;
    run.pid = proc.pid || null;

    // Line buffer that also copes with \r progress spinners.
    let buf = '';
    function emitLine(raw) {
      let line = stripAnsi(raw);
      const parts = line.split('\r');
      line = parts[parts.length - 1].replace(/\s+$/, '');
      if (!line.trim()) return;
      emitLog(run, line + '\n');
    }
    const cleaner = {
      push(text) {
        buf += text.replace(/\r\n/g, '\n');
        let i;
        while ((i = buf.indexOf('\n')) >= 0) { emitLine(buf.slice(0, i)); buf = buf.slice(i + 1); }
        if (buf.length > 8192) { emitLine(buf); buf = ''; }
      },
      flush() { if (buf.length) { emitLine(buf); buf = ''; } }
    };

    proc.stdout.on('data', (d) => cleaner.push(d.toString('utf8')));
    proc.stderr.on('data', (d) => cleaner.push(d.toString('utf8')));
    proc.stdin.on('error', () => { /* the agent may exit before reading stdin */ });

    proc.on('error', (err) => {
      cleaner.flush();
      emitLog(run, `Could not run ${run.providerLabel}: ${err.message}\n`);
      finishRun(run, 'failed', null, err.message);
    });
    proc.on('close', (code) => {
      cleaner.flush();
      if (run.finished) return;
      if (run.stopped) { finishRun(run, 'stopped', code, 'Stopped by you.'); return; }
      if (code === 0) {
        if (!run.log.trim()) emitLog(run, '(finished with no output)\n');
        finishRun(run, 'done', 0, '');
      } else {
        const detail = `Exited with code ${code}.`;
        if (!run.log.trim()) emitLog(run, detail + '\n');
        finishRun(run, 'failed', code, detail);
      }
    });

    try {
      proc.stdin.write(run.prompt + '\n');
      proc.stdin.end();
    } catch (_) { /* handled by the exit events above */ }
  }

  function launchFreebuffTerminal(cwd) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (ok, detail) => { if (done) return; done = true; resolve({ ok, detail }); };
      const fallback = () => {
        try {
          const c = spawn('cmd.exe', ['/c', 'start', '', 'cmd.exe', '/k', 'freebuff'], {
            cwd, detached: true, stdio: 'ignore', windowsHide: false
          });
          c.on('error', (err) => finish(false, 'Could not open a terminal: ' + err.message));
          c.unref();
          setTimeout(() => finish(true, 'Opened a new console window with Freebuff'), 500);
        } catch (err) { finish(false, 'Could not open a terminal: ' + err.message); }
      };
      try {
        const w = spawn('wt.exe', ['-d', cwd, 'cmd.exe', '/k', 'freebuff'], {
          cwd, detached: true, stdio: 'ignore', windowsHide: false
        });
        w.on('error', fallback);
        w.unref();
        setTimeout(() => finish(true, 'Opened Windows Terminal with Freebuff'), 600);
      } catch (_) { fallback(); }
    });
  }

  async function startHandoff(run) {
    try { clipboard.writeText(run.prompt); } catch (_) { /* ignore */ }
    const res = await launchFreebuffTerminal(run.cwd);
    const lines = [];
    lines.push(res.ok
      ? 'Eren handed this task to Freebuff.'
      : 'Could not open Freebuff: ' + res.detail);
    if (res.ok) {
      lines.push('');
      lines.push(res.detail + ' in:');
      lines.push('  ' + run.cwd);
      lines.push('');
      lines.push('Freebuff only runs as an interactive terminal app, so it cannot be');
      lines.push('streamed into this window. Your task is on the clipboard:');
      lines.push('  1. Click the Freebuff terminal window.');
      lines.push('  2. Press Ctrl+V to paste the task, then Enter.');
      lines.push('');
      lines.push('Task copied to clipboard:');
      lines.push(run.prompt.split(/\r?\n/).map((l) => '  | ' + l).join('\n'));
    }
    emitLog(run, lines.join('\n') + '\n');
    if (res.ok) {
      run.finished = true;
      run.status = 'handoff';
      run.endedAt = Date.now();
      run.detail = res.detail;
      onEvent({ type: 'status', run: summary(run) });
      onEvent({ type: 'history', history: historySummaries() });
      saveHistory();
      onReact('done', { prompt: run.prompt, titan: run.titan });
    } else {
      finishRun(run, 'failed', null, res.detail);
    }
  }

  // ---------------------------------------------------------------- public API
  function startTask(payload) {
    const req = payload || {};
    const prompt = String(req.prompt || '').trim();
    if (!prompt) return { ok: false, error: 'Type a task for Eren first.' };
    if (current && !current.finished) {
      return { ok: false, error: `${current.providerLabel} is still working on a task. Stop it first (or wait for it to finish).` };
    }
    const dir = resolveCwd(req.cwd);
    if (dir.error) return { ok: false, error: dir.error };

    detectProviders();
    const pick = pickProvider(req.provider || 'auto');
    if (pick.error) return { ok: false, error: pick.error };
    const p = pick.provider;

    const run = makeRun({
      provider: p.id, providerLabel: p.label, kind: p.kind,
      prompt, cwd: dir.cwd, autoApprove: !!req.autoApprove,
      titan: CFG.titanForTask(prompt)
    });
    onEvent({ type: 'status', run: summary(run) });
    onEvent({ type: 'history', history: historySummaries() });

    const info = { prompt, titan: run.titan };
    if (p.kind === 'handoff') {
      onReact('start', info);
      startHandoff(run);
    } else {
      current = run;
      onReact('start', info);
      startStream(run);
    }
    return { ok: true, run: summary(run) };
  }

  function stopTask() {
    const run = current;
    if (!run || run.finished) return { ok: false, error: 'Nothing is running right now.' };
    run.stopped = true;
    const pid = run.pid;
    if (pid) {
      try {
        if (process.platform === 'win32') {
          spawn('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
        } else {
          run.proc.kill('SIGTERM');
        }
      } catch (_) { try { run.proc.kill(); } catch (__) { /* ignore */ } }
    }
    // Safety net: if the process tree refuses to die quickly, report stopped anyway.
    setTimeout(() => { if (!run.finished) finishRun(run, 'stopped', null, 'Stopped by you.'); }, 3500);
    return { ok: true };
  }

  function dispose() {
    if (current && !current.finished) stopTask();
    clearTimeout(saveHistory._t);
    if (historyDirty) { historyDirty = false; writeHistoryNow(); }
  }

  loadHistory();

  return {
    detectProviders, providerList, startTask, stopTask, dispose,
    getLog: (id) => (records.get(id) ? records.get(id).log || '' : ''),
    historySummaries,
    clearHistory: () => {
      for (const r of history) { if (r !== current) records.delete(r.id); }
      history.length = 0;
      if (current) history.push(current);
      saveHistory();
      onEvent({ type: 'history', history: historySummaries() });
    },
    get currentId() { return current && !current.finished ? current.id : ''; }
  };
}

module.exports = { createTaskManager, stripAnsi };
