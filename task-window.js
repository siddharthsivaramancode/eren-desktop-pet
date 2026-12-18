/*
 * TASK DESK — renderer for task.html.
 * Talks to main.js only through window.taskBridge (task-preload.js).
 */
(function () {
  const BRIDGE = window.taskBridge;
  const $ = (id) => document.getElementById(id);
  const tagline = $('tagline');
  if (!BRIDGE || !BRIDGE.isDesktop) {
    tagline.textContent = 'Open this window from the desktop pet: right-click Eren → "Give Eren a task…".';
    return;
  }

  const providerRow = $('providerRow');
  const providerHint = $('providerHint');
  const cwdInput = $('cwdInput');
  const promptInput = $('promptInput');
  const autoApprove = $('autoApprove');
  const runBtn = $('runBtn');
  const stopBtn = $('stopBtn');
  const routeNote = $('routeNote');
  const statusPill = $('statusPill');
  const logView = $('logView');
  const logMeta = $('logMeta');
  const historyList = $('historyList');
  const DEFAULT_ORDER = ['opencode', 'claude', 'freebuff'];
  const PROVIDER_HINTS = {
    auto: 'Auto picks the first agent that is installed, in this order: OpenCode → Claude → Freebuff.',
    opencode: 'Runs headless: opencode run [--auto]. The prompt goes in on stdin and the answer streams into the live log.',
    claude: 'Runs headless: claude -p --output-format text. The prompt goes in on stdin and the answer streams into the live log.',
    freebuff: 'Freebuff only runs as an interactive terminal app. Eren opens a terminal in the working folder and copies your task to the clipboard — click the terminal, paste with Ctrl+V and press Enter.'
  };
  const STATUS_TEXT = { idle: 'Idle', running: 'Working…', done: 'Done', failed: 'Failed', stopped: 'Stopped', handoff: 'Handed off' };

  let providers = [];
  let autoOrder = DEFAULT_ORDER.slice();
  let terminal = '';
  let selected = 'auto';
  let runs = new Map();            // id -> summary
  const logs = new Map();          // id -> text
  let viewedRunId = '';
  let runningId = '';
  let latestRunId = '';

  // ---------------------------------------------------------------- helpers
  const byId = (id) => providers.find((p) => p.id === id) || null;
  function effectiveProvider() {
    if (selected !== 'auto') return byId(selected);
    for (const id of autoOrder) { const p = byId(id); if (p && p.available) return p; }
    return null;
  }
  function shortPath(p) {
    const s = String(p || '');
    return s.length > 42 ? '…' + s.slice(-41) : s;
  }
  function oneLine(s, n) {
    const t = String(s || '').replace(/\s+/g, ' ').trim();
    return t.length > n ? t.slice(0, n - 1) + '…' : t;
  }
  function formatTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    if (d.toDateString() === new Date().toDateString()) return hm;
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' + hm;
  }
  function save(partial) { BRIDGE.saveSettings(partial).catch(() => {}); }

  // ---------------------------------------------------------------- portrait
  const portrait = $('tdPortrait');
  const pctx = portrait.getContext('2d');
  function drawPortrait(name) {
    if (!window.PET_ART || !window.PET_ART.frames[name]) return;
    pctx.imageSmoothingEnabled = false;
    pctx.clearRect(0, 0, portrait.width, portrait.height);
    pctx.drawImage(window.PET_ART.frames[name], 0, 0);
  }
  let portraitFlip = false;
  drawPortrait('idle0');
  setInterval(() => { portraitFlip = !portraitFlip; drawPortrait(portraitFlip ? 'blink' : 'idle0'); }, 420);

  // ---------------------------------------------------------------- provider picker
  function renderProviders() {
    providerRow.textContent = '';
    const autoPick = effectiveProviderForAuto();
    const items = [{
      id: 'auto', label: 'Auto', available: !!autoPick,
      sub: autoPick ? 'picks ' + autoPick.label : 'no agents found'
    }].concat(providers.map((p) => ({
      id: p.id, label: p.label, available: p.available, sub: p.available ? 'ready' : 'not installed'
    })));
    for (const item of items) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'prov' + (item.available ? ' ready' : ' off');
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', selected === item.id ? 'true' : 'false');
      b.dataset.id = item.id;
      const name = document.createElement('b'); name.textContent = item.label;
      const sub = document.createElement('small'); sub.textContent = item.sub;
      b.append(name, sub);
      b.addEventListener('click', () => {
        selected = item.id;
        renderProviders();
        updateRoute();
        save({ provider: selected });
      });
      providerRow.append(b);
    }
  }
  function effectiveProviderForAuto() {
    for (const id of autoOrder) { const p = byId(id); if (p && p.available) return p; }
    return null;
  }

  function updateRoute() {
    const p = effectiveProvider();
    let hint = PROVIDER_HINTS[selected] || '';
    if (selected === 'auto') {
      hint = 'Auto picks the first installed agent, in this order: ' +
        autoOrder.map((id) => { const q = byId(id); return q ? q.label : id; }).join(' → ') + '.';
    }
    if (selected !== 'auto' && p && !p.available) {
      hint = p.label + ' was not found on your PATH. Install it and reopen this window, or pick another route.';
    }
    if (p && p.id === 'freebuff' && !terminal) {
      hint += ' Windows Terminal was not found, so Eren will open a plain console window instead.';
    }
    providerHint.textContent = hint;

    const handoff = !!(p && p.kind === 'handoff');
    runBtn.textContent = handoff ? 'Hand off to Freebuff' : 'Run task';
    runBtn.classList.toggle('handoff', handoff);
    if (!p) routeNote.textContent = 'No agent found — install OpenCode, Claude Code or Freebuff.';
    else routeNote.textContent = (selected === 'auto' ? 'Auto → ' : '') + p.label +
      (handoff ? ' (new terminal + clipboard) · ' : ' (headless) · ') + shortPath(cwdInput.value) +
      (selected !== 'auto' && !p.available ? ' · not installed' : '');
  }

  // ---------------------------------------------------------------- status pill
  function setPill(status, text) {
    statusPill.dataset.status = status;
    statusPill.textContent = text || STATUS_TEXT[status] || status;
  }
  function applyStatus(run) {
    if (run.id === latestRunId || !latestRunId) {
      latestRunId = run.id;
      if (run.status === 'running') setPill('running', 'Working…');
      else if (run.status === 'done') setPill('done', 'Done ✓');
      else if (run.status === 'failed') setPill('failed', 'Failed');
      else if (run.status === 'stopped') setPill('stopped', 'Stopped');
      else if (run.status === 'handoff') setPill('handoff', 'Handed to Freebuff');
    }
    if (run.status === 'running') { runningId = run.id; }
    else if (runningId === run.id) { runningId = ''; }
    runBtn.disabled = !!runningId;
    stopBtn.disabled = !runningId;
    if (run.id === viewedRunId) updateLogMeta();
  }
  function updateLogMeta() {
    const r = runs.get(viewedRunId);
    if (!r) { logMeta.textContent = ''; return; }
    const parts = [r.providerLabel || r.provider, STATUS_TEXT[r.status] || r.status];
    const when = formatTime(r.endedAt || r.startedAt);
    if (when) parts.push(when);
    logMeta.textContent = '· ' + parts.join(' · ');
  }

  // ---------------------------------------------------------------- log view
  function nearBottom() {
    return logView.scrollHeight - logView.scrollTop - logView.clientHeight < 48;
  }
  function viewLog(id, scrollToEnd) {
    viewedRunId = id || '';
    const text = id ? (logs.get(id) || '') : '';
    if (text) { logView.classList.remove('empty'); logView.textContent = text; }
    else {
      logView.classList.add('empty');
      logView.textContent = id
        ? (runningId === id ? 'Waiting for the agent to say something…' : 'No output was captured for this run.')
        : 'The live log will appear here. Pick a route, choose a folder, type a task and press Run task (Ctrl+Enter).';
    }
    if (scrollToEnd) logView.scrollTop = logView.scrollHeight;
    updateLogMeta();
  }
  function appendLog(id, text) {
    logs.set(id, (logs.get(id) || '') + text);
    if (id !== viewedRunId) return;
    const stick = nearBottom();
    if (logView.classList.contains('empty')) { logView.classList.remove('empty'); logView.textContent = ''; }
    logView.append(document.createTextNode(text));
    if (stick) logView.scrollTop = logView.scrollHeight;
  }

  // ---------------------------------------------------------------- history
  function applyHistory(list) {
    runs = new Map();
    for (const item of list || []) if (item && item.id) runs.set(item.id, item);
    renderHistory();
  }
  function renderHistory() {
    const list = Array.from(runs.values()).sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
    historyList.textContent = '';
    if (!list.length) {
      const p = document.createElement('p'); p.className = 'empty'; p.textContent = 'No tasks yet. Eren is waiting.';
      historyList.append(p);
      return;
    }
    for (const r of list) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'hist';
      b.dataset.id = r.id;
      if (r.id === viewedRunId) b.setAttribute('aria-current', 'true');
      const prov = document.createElement('span');
      prov.className = 'badge ' + (r.provider || 'opencode');
      prov.textContent = r.providerLabel || r.provider || 'agent';
      const st = document.createElement('span');
      st.className = 'badge st-' + (r.status || 'done');
      st.textContent = STATUS_TEXT[r.status] || r.status || '';
      const what = document.createElement('span');
      what.className = 'what'; what.textContent = oneLine(r.prompt, 120);
      what.title = r.prompt || '';
      const when = document.createElement('span');
      when.className = 'when'; when.textContent = formatTime(r.endedAt || r.startedAt);
      b.append(prov, st, what, when);
      b.addEventListener('click', () => selectRun(r.id));
      historyList.append(b);
    }
  }
  function selectRun(id) {
    const r = runs.get(id);
    if (!r) return;
    viewLog(id, true);
    promptInput.value = r.prompt || '';
    updateTitanHint();
    if (r.cwd) cwdInput.value = r.cwd;
    if (r.provider) selected = r.provider;
    autoApprove.checked = !!r.autoApprove;
    renderProviders(); updateRoute(); renderHistory();
    // Mirror the viewed run in the status pill, unless another task is still working.
    if (!runningId) {
      const st = r.status || 'idle';
      setPill(st, st === 'done' ? 'Done ✓' : st === 'handoff' ? 'Handed to Freebuff' : (STATUS_TEXT[st] || st));
    }
    save({ provider: selected, cwd: cwdInput.value, autoApprove: autoApprove.checked });
  }

  // ---------------------------------------------------------------- actions
  async function runTask() {
    if (runningId) return;
    const payload = {
      provider: selected,
      prompt: promptInput.value,
      cwd: cwdInput.value,
      autoApprove: autoApprove.checked
    };
    save({ provider: selected, cwd: cwdInput.value, autoApprove: autoApprove.checked });
    runBtn.disabled = true;
    let res;
    try {
      res = await BRIDGE.run(payload);
    } catch (err) {
      res = { ok: false, error: err && err.message ? err.message : String(err) };
    }
    if (!res || !res.ok) {
      runningId = '';
      runBtn.disabled = false;
      stopBtn.disabled = true;
      viewedRunId = '';
      logs.set('__error__', '! ' + ((res && res.error) || 'Could not start the task.') + '\n');
      viewLog('__error__', true);
      logMeta.textContent = '';
      setPill('failed', 'Not started');
      latestRunId = '';
      renderHistory();
      return;
    }
    const run = res.run;
    runs.set(run.id, run);
    if (!logs.has(run.id)) logs.set(run.id, '');
    latestRunId = run.id;
    viewLog(run.id, true);
    renderHistory();
    if (run.kind !== 'handoff') {
      runningId = run.id;
      runBtn.disabled = true;
      stopBtn.disabled = false;
      setPill('running', 'Working…');
      logView.focus();
    }
  }

  async function stopTask() {
    stopBtn.disabled = true;
    const res = await BRIDGE.stop().catch((e) => ({ ok: false, error: String(e) }));
    if (res && res.ok) setPill('stopped', 'Stopping…');
    else { stopBtn.disabled = false; appendLog(viewedRunId, '\n! ' + ((res && res.error) || 'Nothing to stop.') + '\n'); }
  }

  async function copyLog() {
    const text = logView.textContent || '';
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (_) { /* fall through */ }
    if (!ok) {
      const range = document.createRange();
      range.selectNodeContents(logView);
      const sel = window.getSelection();
      sel.removeAllRanges(); sel.addRange(range);
      try { ok = document.execCommand('copy'); } catch (__) { ok = false; }
      sel.removeAllRanges();
    }
    const btn = $('copyLogBtn');
    const old = btn.textContent;
    btn.textContent = ok ? 'Copied ✓' : 'Copy failed';
    setTimeout(() => { btn.textContent = old; }, 1300);
  }

  // ---------------------------------------------------------------- events
  BRIDGE.onEvent((ev) => {
    if (!ev || !ev.type) return;
    if (ev.type === 'log') {
      appendLog(ev.id, ev.text);
    } else if (ev.type === 'status') {
      runs.set(ev.run.id, ev.run);
      applyStatus(ev.run);
      renderHistory();
      if (ev.run.id === viewedRunId) updateLogMeta();
    } else if (ev.type === 'history') {
      applyHistory(ev.history);
      if (viewedRunId && !runs.has(viewedRunId) && viewedRunId !== '__error__') viewLog('', false);
    }
  });

  // ---------------------------------------------------------------- wiring
  // Live Titan prediction: which form Eren will spark as for this task.
  const titanHint = $('titanHint');
  function updateTitanHint() {
    if (!titanHint || !window.PET_CONFIG || !window.PET_CONFIG.titanForTask) return;
    const raw = promptInput.value || '';
    const form = window.PET_CONFIG.titanForTask(raw);
    const label = window.PET_CONFIG.TITAN_LABELS[form] || form;
    const hint = window.PET_CONFIG.TITAN_TASK_HINTS[form] || '';
    titanHint.textContent = raw.trim()
      ? `Titan spark: ${label} — good for ${hint}.`
      : 'Type a task to see which Titan Eren will become.';
  }
  promptInput.addEventListener('input', updateTitanHint);
  updateTitanHint();

  promptInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); runTask(); }
  });
  runBtn.addEventListener('click', runTask);
  stopBtn.addEventListener('click', stopTask);
  $('browseBtn').addEventListener('click', async () => {
    const dir = await BRIDGE.browse().catch(() => null);
    if (dir) { cwdInput.value = dir; updateRoute(); save({ cwd: dir }); }
  });
  $('openFolderBtn').addEventListener('click', () => { BRIDGE.reveal(cwdInput.value).catch(() => {}); });
  cwdInput.addEventListener('change', () => { updateRoute(); save({ cwd: cwdInput.value }); });
  autoApprove.addEventListener('change', () => save({ autoApprove: autoApprove.checked }));
  $('copyLogBtn').addEventListener('click', copyLog);
  $('clearLogBtn').addEventListener('click', () => {
    if (!viewedRunId) { viewLog('', false); return; }
    logs.set(viewedRunId, '');
    logView.classList.add('empty');
    logView.textContent = 'View cleared. New output will still appear here while the task runs.';
  });
  $('clearHistoryBtn').addEventListener('click', async () => {
    await BRIDGE.clearHistory().catch(() => {});
  });

  // ---------------------------------------------------------------- start
  (async function init() {
    viewLog('', false);
    try {
      const data = await BRIDGE.init();
      providers = data.providers || [];
      autoOrder = data.autoOrder || DEFAULT_ORDER.slice();
      terminal = data.terminal || '';
      const s = data.settings || {};
      selected = s.provider || 'auto';
      cwdInput.value = s.cwd || data.defaultCwd || '';
      autoApprove.checked = s.autoApprove !== false;
      applyHistory(data.history || []);
      renderProviders();
      updateRoute();
      setPill('idle', 'Idle');
    } catch (err) {
      providerHint.textContent = 'Could not load providers: ' + (err && err.message ? err.message : err);
    }
  })();
})();
