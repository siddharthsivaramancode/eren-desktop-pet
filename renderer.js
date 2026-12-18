/*
 * RENDERER — one file, two jobs:
 *   1. Desktop mode (?pet=1 inside Electron): animate the transparent window,
 *      handle pixel-accurate hover / click / drag, and talk to main.js.
 *   2. Showcase mode (normal browser page): play with the pet on a mock desktop
 *      stage, show the sprite sheet, and export files.
 */
(function () {
  const CFG = window.PET_CONFIG;
  const ART = window.PET_ART;
  const BRIDGE = window.petBridge || null;
  const params = new URLSearchParams(location.search);
  const isPet = params.get('pet') === '1' && !!(BRIDGE && BRIDGE.isDesktop);

  // If someone opens ?pet=1 in a plain browser, just show the showcase.
  if (params.get('pet') === '1' && !isPet) history.replaceState(null, '', location.pathname);

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  const ANIM_KEY = { ceiling: 'hang', lower: 'hang' };

  function frameFor(mode, age, titan, mood) {
    const key = ANIM_KEY[mode] || mode;
    // "rage" is the shared state; the chosen Titan decides which frames play.
    const animName = (key === 'rage' && CFG.TITAN_FORMS.indexOf(titan) >= 0) ? titan : key;
    const anim = CFG.ANIMATIONS[animName] || CFG.ANIMATIONS.idle;
    const step = Math.floor(Math.max(0, age) / anim.ms);
    let name = anim.frames[((step % anim.frames.length) + anim.frames.length) % anim.frames.length];
    // Idle frames swap to the mood version when a mood is active.
    if (mood && mood !== 'neutral') {
      const alt = name === 'idle0' ? 'idle_' + mood + '0'
        : name === 'idle1' ? 'idle_' + mood + '1'
        : name === 'blink' ? 'blink_' + mood : '';
      if (alt && ART.frames[alt]) name = alt;
    }
    return name;
  }

  // Idle mood: neutral by default; every few seconds it flashes another face.
  function moodDelay(name) {
    return name === 'neutral' ? rand(CFG.MOOD_NEUTRAL_MIN, CFG.MOOD_NEUTRAL_MAX)
      : rand(CFG.MOOD_HOLD_MIN, CFG.MOOD_HOLD_MAX);
  }
  function tickMood(mood, mode, dtSec) {
    if (mode !== 'idle') {
      mood.name = 'neutral';
      mood.left = moodDelay('neutral');
      return;
    }
    mood.left -= dtSec;
    if (mood.left > 0) return;
    if (mood.name !== 'neutral') mood.name = 'neutral';
    else {
      const list = CFG.MOODS;
      mood.name = list[Math.floor(Math.random() * list.length)];
    }
    mood.left = moodDelay(mood.name);
  }

  // ---------------------------------------------------------------- shared drawing
  function drawSprite(ctx, scale, frameName, dir, cable) {
    const W = CFG.GRID_W * scale, H = CFG.GRID_H * scale;
    ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = false;
    if (cable) {
      // Pixel cable from the top of the window down to the overhead handle.
      ctx.fillStyle = '#3a2b26';
      ctx.fillRect(ART.cableX * scale, 0, scale, ART.handleGridY * scale);
      ctx.fillStyle = '#907b6d';
      ctx.fillRect((ART.cableX + 1) * scale, 0, scale, ART.handleGridY * scale);
    }
    ctx.save();
    if (dir < 0) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    ctx.drawImage(ART.frames[frameName], 0, 0, W, H);
    ctx.restore();
  }

  // ================================================================ DESKTOP PET
  if (isPet) {
    document.documentElement.classList.add('pet-mode');
    const canvas = document.getElementById('petSolo');
    const ctx = canvas.getContext('2d');
    const scale = CFG.SCALE;
    canvas.width = CFG.GRID_W * scale;
    canvas.height = CFG.GRID_H * scale;
    canvas.style.width = canvas.width + 'px';
    canvas.style.height = canvas.height + 'px';

    let mode = 'fall', dir = 1, titan = 'attack', age = 0, frameName = 'fall';
    const mood = { name: 'neutral', left: moodDelay('neutral') };
    let interactive = false, drag = null, lastInteractiveRequest = 0;
    let hiddenNow = false, rafId = 0, lastDrawKey = '', lastDraw = performance.now();

    // ---- click gestures on Eren
    //   1 click  -> pet him (happy hop)
    //   2 clicks -> "off screen for a while" menu (after a short wait so a
    //               third click can still turn it into a triple-click)
    //   3 clicks -> hide until four fast clicks in a row anywhere on the screen
    const CLICK_GAP_MS = 600;       // max gap between consecutive clicks
    const TRIPLE_WINDOW_MS = 1200;  // max time from the first to the third click
    const DOUBLE_DELAY_MS = 420;    // wait this long after click #2 before opening the menu
    let clickChain = [];
    let doubleTimer = null;

    function clearClickChain() {
      clickChain = [];
      if (doubleTimer) { clearTimeout(doubleTimer); doubleTimer = null; }
    }

    function handlePetClick() {
      const now = performance.now();
      clickChain = clickChain.filter((t, i, arr) =>
        now - t <= TRIPLE_WINDOW_MS && (i === 0 || t - arr[i - 1] <= CLICK_GAP_MS));
      clickChain.push(now);

      if (clickChain.length >= 3) {
        // Triple-click: vanish. He stays off until four fast clicks on screen.
        clearClickChain();
        BRIDGE.release(false);
        BRIDGE.hide('triple');
        return;
      }
      if (clickChain.length === 2) {
        // Keep him happy, but give a possible third click time to arrive.
        BRIDGE.release(true);
        if (doubleTimer) clearTimeout(doubleTimer);
        doubleTimer = setTimeout(() => {
          doubleTimer = null;
          if (clickChain.length === 2) {
            clickChain = [];
            BRIDGE.menu('double');
          }
        }, DOUBLE_DELAY_MS);
        return;
      }
      BRIDGE.release(true);
    }

    BRIDGE.onState((state) => {
      if (mode !== state.mode || (state.mode === 'rage' && state.titan && state.titan !== titan)) age = 0;
      mode = state.mode;
      dir = state.dir;
      if (state.titan) titan = state.titan;
    });

    // The window was hidden or shown again: drop stale pointer state so the
    // first hover after returning asks for mouse control cleanly. While hidden
    // the animation loop sleeps instead of burning CPU in the background.
    BRIDGE.onHidden((info) => {
      drag = null;
      interactive = false;
      clearClickChain();
      canvas.style.cursor = 'default';
      hiddenNow = !!(info && info.hidden);
      if (hiddenNow) {
        if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      } else if (!rafId) {
        lastDraw = performance.now();
        lastDrawKey = '';
        rafId = requestAnimationFrame(loop);
      }
    });

    function hitFromEvent(e) {
      const r = canvas.getBoundingClientRect();
      return ART.hitTest(frameName, dir, (e.clientX - r.left) / scale, (e.clientY - r.top) / scale, 2);
    }
    function setInteractive(on) {
      if (on === interactive) return;
      interactive = on;
      const now = performance.now();
      if (now - lastInteractiveRequest > 16 || !on) {
        lastInteractiveRequest = now;
        BRIDGE.setInteractive(on);
      }
      canvas.style.cursor = on ? 'grab' : 'default';
    }

    // Cursor position polled by the main process (works even while the window
    // is click-through, where forwarded mousemove events may never arrive).
    BRIDGE.onCursor((p) => {
      if (hiddenNow || drag) return;
      if (!p || !p.inside) { setInteractive(false); return; }
      setInteractive(ART.hitTest(frameName, dir, p.x / scale, p.y / scale, 2));
    });

    canvas.addEventListener('pointermove', (e) => {
      if (drag) return;
      setInteractive(hitFromEvent(e));
    });
    canvas.addEventListener('pointerleave', () => { if (!drag) setInteractive(false); });

    window.addEventListener('pointermove', (e) => {
      if (!drag) return;
      // Fallback for a missed pointerup: a mouse move with no button held
      // means the drag has ended.
      if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) { finishDrag(false); return; }
      if (!drag.moved && Math.hypot(e.screenX - drag.sx, e.screenY - drag.sy) > 4) drag.moved = true;
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (!hitFromEvent(e)) return;
      e.preventDefault();
      // No explicit pointer capture: Windows already captures the mouse to the
      // window while the button is held, and moving the window can cancel
      // Chromium's explicit capture mid-drag.
      drag = { id: e.pointerId, sx: e.screenX, sy: e.screenY, moved: false };
      canvas.style.cursor = 'grabbing';
      mode = 'drag'; age = 0;
      BRIDGE.grab();
    });

    function finishDrag(cancelled) {
      if (!drag) return;
      const wasClick = !cancelled && !drag.moved;
      drag = null;
      canvas.style.cursor = 'default';
      interactive = false;
      BRIDGE.setInteractive(false);
      if (wasClick) {
        handlePetClick();
      } else {
        // A real drag cancels any pending click gesture.
        clearClickChain();
        BRIDGE.release(false);
      }
    }
    // Window-level listeners keep receiving the release even if the moving
    // window is no longer under the cursor when the mouse button comes up.
    window.addEventListener('pointerup', (e) => {
      if (drag && (e.pointerId === drag.id || e.pointerId === undefined)) finishDrag(false);
    });
    window.addEventListener('pointercancel', (e) => {
      if (drag && (e.pointerId === drag.id || e.pointerId === undefined)) finishDrag(true);
    });

    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (hitFromEvent(e)) {
        clearClickChain();
        BRIDGE.menu('context');
      }
    });

    function loop(now) {
      rafId = 0;
      if (hiddenNow) return;
      const dt = Math.max(0, Math.min(100, now - lastDraw));
      lastDraw = now;
      age += dt;
      tickMood(mood, mode, dt / 1000);
      frameName = frameFor(mode, age, titan, mood.name);
      // Only repaint when the visible frame or facing actually changes. The
      // idle loop used to redraw the same pixels 60 times a second.
      const key = frameName + '|' + (dir < 0 ? 'L' : 'R');
      if (key !== lastDrawKey) {
        lastDrawKey = key;
        drawSprite(ctx, scale, frameName, dir, ANIM_KEY[mode] === 'hang');
      }
      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);
    return;
  }

  // ================================================================ SHOWCASE PAGE
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initShowcase);
  else initShowcase();

  function initShowcase() {
    const $ = (sel) => document.querySelector(sel);
    const hero = $('#heroPet');
    const stageBox = $('#stageBox');
    const canvas = $('#previewPet');
    const ctx = canvas.getContext('2d');
    const menu = $('#previewMenu');
    const modeLabel = $('#modeLabel');
    const stageHidden = $('#stageHidden');
    const hiddenNote = $('#hiddenNote');
    const s = CFG.PREVIEW_SCALE;                 // preview stage scale (4x)
    const unit = s / CFG.SCALE;                  // keeps movement proportions matching desktop
    const petW = CFG.GRID_W * s, petH = CFG.GRID_H * s;
    const taskbarH = 34;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    canvas.width = petW; canvas.height = petH;
    canvas.style.width = petW + 'px'; canvas.style.height = petH + 'px';

    const SPEED = {
      walk: CFG.WALK * (1000 / CFG.TICK) * unit,
      climb: CFG.CLIMB * (1000 / CFG.TICK) * unit,
      zip: CFG.ZIP * (1000 / CFG.TICK) * unit,
      lower: CFG.LOWER * (1000 / CFG.TICK) * unit
    };
    const GRAVITY = 2100 * unit, MAX_FALL = 980 * unit;
    const stageW = () => stageBox.clientWidth;
    const stageH = () => stageBox.clientHeight;
    const floorY = () => stageH() - taskbarH - (CFG.GRID_H - 1) * s;
    const rightX = () => Math.max(0, stageW() - petW);
    const animKeyOf = (m) => ANIM_KEY[m] || m;

    let x = 0, y = 0, dir = 1, mode = 'idle', titan = 'attack', age = 0, msLeft = 0, vy = 0, frameName = 'idle0';
    const mood = { name: 'neutral', left: moodDelay('neutral') };
    let hiddenState = false, hiddenAt = 0, hiddenUntil = 0, hiddenTick = -1;
    let quadChain = [];

    // Same click gestures as the desktop pet: 1 = pet, 2 = off-screen menu,
    // 3 = hide until four fast clicks in a row anywhere on the page.
    const CLICK_GAP_MS = 600, TRIPLE_WINDOW_MS = 1200, DOUBLE_DELAY_MS = 420;
    const QUAD_GAP_MS = 300, QUAD_WINDOW_MS = 850, QUAD_GRACE_MS = 500;
    let clickChain = [], doubleTimer = null;
    function clearClickChain() {
      clickChain = [];
      if (doubleTimer) { clearTimeout(doubleTimer); doubleTimer = null; }
    }
    function handlePreviewClick(clientX, clientY) {
      const now = performance.now();
      clickChain = clickChain.filter((t, i, arr) =>
        now - t <= TRIPLE_WINDOW_MS && (i === 0 || t - arr[i - 1] <= CLICK_GAP_MS));
      clickChain.push(now);
      if (clickChain.length >= 3) {
        clearClickChain();
        hidePreview('triple', 0);
        return;
      }
      if (clickChain.length === 2) {
        go('happy', CFG.HAPPY_TIME * 1000);
        if (doubleTimer) clearTimeout(doubleTimer);
        doubleTimer = setTimeout(() => {
          doubleTimer = null;
          if (clickChain.length === 2 && !hiddenState) {
            clickChain = [];
            showMenu(clientX, clientY);
          }
        }, DOUBLE_DELAY_MS);
        return;
      }
      go('happy', CFG.HAPPY_TIME * 1000);
    }

    // ---- labels / modes
    const LABELS = { idle: 'idle', walk: 'walking', climb: 'climbing', ceiling: 'zipping', lower: 'lowering', fall: 'falling', drag: 'carried', happy: 'happy', sleep: 'napping' };
    function pickTitan() {
      const forms = CFG.TITAN_FORMS;
      return forms[Math.floor(Math.random() * forms.length)];
    }
    function updateLabel() {
      if (hiddenState) modeLabel.textContent = 'hiding';
      else if (mode === 'rage') modeLabel.textContent = (CFG.TITAN_LABELS[titan] || 'Titan') + ' SPARK';
      else modeLabel.textContent = LABELS[mode] || mode;
    }

    function go(next, ms, form) {
      mode = next;
      if (form && CFG.TITAN_FORMS.indexOf(form) >= 0) titan = form;
      msLeft = ms === undefined ? Infinity : ms;
      age = 0; vy = 0;
      updateLabel();
    }

    function choose() {
      if (still) return go('idle', 4000);
      const r = Math.random();
      const a = CFG.CHANCE_WALK, b = a + CFG.CHANCE_SLEEP, c = b + CFG.CHANCE_RAGE;
      if (r < a) { if (Math.random() < 0.45) dir = -dir; go('walk', rand(CFG.WALK_MIN, CFG.WALK_MAX) * 1000); }
      else if (r < b) go('sleep', rand(CFG.SLEEP_MIN, CFG.SLEEP_MAX) * 1000);
      else if (r < c) go('rage', rand(CFG.RAGE_MIN, CFG.RAGE_MAX) * 1000, pickTitan());
      else go('idle', rand(CFG.IDLE_MIN, CFG.IDLE_MAX) * 1000);
    }

    function startClimb() {
      const goLeft = (x + petW / 2) < stageW() / 2;
      x = goLeft ? 0 : rightX();
      y = floorY();
      go('climb', 30000);
    }

    // ---- hiding (same rules as the desktop pet, in-page)
    function formatLeft(ms) {
      const total = Math.max(0, Math.ceil(ms / 1000));
      const m = Math.floor(total / 60), r = total % 60;
      return m ? `${m}m ${String(r).padStart(2, '0')}s` : `${r}s`;
    }
    function updateHiddenOverlay() {
      if (!hiddenState) return;
      if (hiddenUntil) {
        hiddenNote.textContent = 'Snoozed — he wanders back on his own in ' + formatLeft(hiddenUntil - Date.now()) + ', or quadruple-click anywhere (4 fast clicks in a row).';
      } else {
        hiddenNote.textContent = 'Quadruple-click anywhere on this page — 4 fast clicks in a row — to bring him back.';
      }
    }
    function hidePreview(reason, minutes) {
      if (hiddenState) return;
      hiddenState = true;
      hiddenAt = performance.now();
      hiddenUntil = minutes > 0 ? Date.now() + minutes * 60000 : 0;
      clearClickChain(); quadChain = [];
      press = null; dragging = false; stageBox.style.cursor = 'default';
      hideMenu();
      canvas.style.display = 'none';
      stageHidden.hidden = false;
      hiddenTick = -1;
      updateHiddenOverlay();
      updateLabel();
    }
    function restorePreview() {
      if (!hiddenState) return;
      hiddenState = false; hiddenUntil = 0; quadChain = []; hiddenTick = -1;
      canvas.style.display = 'block';
      stageHidden.hidden = true;
      x = clamp(x, 0, rightX());
      y = floorY();
      go('happy', CFG.HAPPY_TIME * 1000);
    }

    function command(cmd) {
      hideMenu();
      if (cmd === 'hide') { hidePreview('menu', 0); return; }
      if (cmd === 'hide15') { hidePreview('snooze', 15); return; }
      if (cmd === 'hide30') { hidePreview('snooze', 30); return; }
      if (cmd === 'hide60') { hidePreview('snooze', 60); return; }
      if (cmd === 'hide180') { hidePreview('snooze', 180); return; }
      if (cmd === 'restore') { restorePreview(); return; }
      if (hiddenState) restorePreview();
      if (cmd === 'walk') { if (Math.random() < 0.5) dir = -dir; go('walk', 6500); }
      else if (cmd === 'climb') startClimb();
      else if (cmd === 'pet') go('happy', CFG.HAPPY_TIME * 1000);
      else if (cmd === 'nap') go('sleep', 9000);
      else if (cmd === 'rage') go('rage', 5000, pickTitan());
      else if (cmd === 'reset') { x = rightX() / 2; y = floorY(); dir = 1; go('idle', 1800); }
    }

    // ---- physics, mirrors main.js but in CSS pixels per second
    function step(dt) {
      const sec = dt / 1000;
      const W = stageW(), floor = floorY(), right = rightX(), top = 0;
      age += dt;

      if (mode === 'drag') {
        // position is written by the pointer handler
      } else if (mode === 'fall') {
        vy = Math.min(MAX_FALL, vy + GRAVITY * sec);
        y += vy * sec;
        if (y >= floor) { y = floor; go('idle', 1100 + Math.random() * 1000); }
      } else if (mode === 'climb') {
        y -= SPEED.climb * sec; msLeft -= dt;
        if (y <= top) {
          y = top;
          dir = (x + petW / 2 > W / 2) ? -1 : 1;
          go('ceiling', rand(1400, 3200));
        } else if (msLeft <= 0) go('fall');
      } else if (mode === 'ceiling') {
        y = top; x += SPEED.zip * dir * sec; msLeft -= dt;
        if (x <= 0 || x >= right) { x = clamp(x, 0, right); go('lower'); }
        else if (msLeft <= 0) go('lower');
      } else if (mode === 'lower') {
        y += SPEED.lower * sec;
        if (y >= floor) { y = floor; go('idle', 1200 + Math.random() * 1000); }
      } else {
        y = floor;
        if (mode === 'walk') {
          x += SPEED.walk * dir * sec;
          if (x <= 0 || x >= right) {
            x = clamp(x, 0, right);
            if (right > 20 && Math.random() < 0.45) go('climb', 30000);
            else { dir = -dir; msLeft = 1400; }
          }
        }
        msLeft -= dt;
        if (msLeft <= 0) choose();
      }

      if (mode !== 'drag' && mode !== 'fall') x = clamp(x, 0, right);
      if (!['drag', 'fall', 'climb', 'ceiling', 'lower'].includes(mode)) y = floor;
    }

    // ---- pointer + menu
    function eventPos(e) {
      const r = stageBox.getBoundingClientRect();
      return { cx: e.clientX - r.left, cy: e.clientY - r.top, r };
    }
    function petHit(e) {
      const p = eventPos(e);
      return ART.hitTest(frameName, dir, (p.cx - x) / s, (p.cy - y) / s, 2);
    }
    let press = null, dragging = false;

    stageBox.addEventListener('pointerdown', (e) => {
      hideMenu();
      if (hiddenState) return;
      if (e.button !== 0 || !petHit(e)) return;
      const p = eventPos(e);
      press = { id: e.pointerId, ox: p.cx - x, oy: p.cy - y, sx: e.clientX, sy: e.clientY, cx: e.clientX, cy: e.clientY };
      dragging = false;
      try { stageBox.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      e.preventDefault();
    });
    stageBox.addEventListener('pointermove', (e) => {
      const r = stageBox.getBoundingClientRect();
      if (press && press.id === e.pointerId) {
        if (!dragging) {
          if (Math.hypot(e.clientX - press.sx, e.clientY - press.sy) < 5) return;
          dragging = true;
          clearClickChain();
          go('drag');
        }
        x = clamp(e.clientX - r.left - press.ox, -petW * 0.35, stageW() - petW * 0.65);
        y = clamp(e.clientY - r.top - press.oy, -petH * 0.15, stageH() - petH * 0.45);
        stageBox.style.cursor = 'grabbing';
      } else if (!press) {
        stageBox.style.cursor = petHit(e) ? 'grab' : 'default';
      }
    });
    function finishPress(cancelled) {
      if (!press) return;
      const wasDragging = dragging;
      const cx = press.cx, cy = press.cy;
      press = null; dragging = false;
      stageBox.style.cursor = 'default';
      if (cancelled) { if (wasDragging) { clearClickChain(); go('fall'); } return; }
      if (wasDragging) { clearClickChain(); go('fall'); return; }
      handlePreviewClick(cx, cy);
    }
    stageBox.addEventListener('pointerup', () => finishPress(false));
    stageBox.addEventListener('pointercancel', () => finishPress(true));
    stageBox.addEventListener('pointerleave', () => { if (!press) stageBox.style.cursor = 'default'; });

    function hideMenu() { menu.hidden = true; }
    function showMenu(clientX, clientY) {
      menu.hidden = false;
      menu.style.left = '0px'; menu.style.top = '0px';
      const m = menu.getBoundingClientRect();
      menu.style.left = Math.max(8, Math.min(clientX, innerWidth - m.width - 8)) + 'px';
      menu.style.top = Math.max(8, Math.min(clientY, innerHeight - m.height - 8)) + 'px';
    }
    stageBox.addEventListener('contextmenu', (e) => {
      if (!petHit(e)) { hideMenu(); return; }
      e.preventDefault();
      clearClickChain();
      showMenu(e.clientX, e.clientY);
    });
    document.addEventListener('pointerdown', (e) => {
      if (!menu.hidden && !menu.contains(e.target)) hideMenu();
    });
    // Four fast clicks in a row anywhere on the page bring the hidden pet back.
    // Slower clicks or a pause reset the streak.
    document.addEventListener('pointerdown', () => {
      if (!hiddenState) return;
      const now = performance.now();
      if (now - hiddenAt < QUAD_GRACE_MS) return;    // tail of the triple-click
      const lastClick = quadChain[quadChain.length - 1];
      const fastGap = lastClick && now - lastClick <= QUAD_GAP_MS;
      const inWindow = quadChain.length > 0 && now - quadChain[0] <= QUAD_WINDOW_MS;
      if (fastGap && inWindow) quadChain.push(now);
      else quadChain = [now];
      if (quadChain.length >= 4) restorePreview();
    }, true);
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideMenu(); });
    window.addEventListener('blur', hideMenu);
    window.addEventListener('resize', hideMenu);

    document.querySelectorAll('[data-cmd]').forEach((btn) => {
      btn.addEventListener('click', () => command(btn.dataset.cmd));
    });

    // ---- render loop (pet + hero portrait)
    const heroCtx = hero.getContext('2d');
    heroCtx.imageSmoothingEnabled = false;
    const HERO_SEQ = CFG.ANIMATIONS.idle.frames;
    let last = performance.now(), heroStep = -1;

    function loop(now) {
      const dt = Math.max(0, Math.min(50, now - last));
      last = now;
      if (hiddenState) {
        // While hiding: tick the snooze countdown and auto-return when it runs out.
        if (hiddenUntil && Date.now() >= hiddenUntil) {
          restorePreview();
        } else {
          const tick = Math.floor(now / 250);
          if (tick !== hiddenTick) { hiddenTick = tick; updateHiddenOverlay(); }
        }
      } else {
        step(dt);
        tickMood(mood, mode, dt / 1000);
        frameName = frameFor(mode, age, titan, mood.name);
        drawSprite(ctx, s, frameName, dir, animKeyOf(mode) === 'hang');
        canvas.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      }

      const hi = Math.floor(now / 430) % HERO_SEQ.length;
      if (hi !== heroStep) {
        heroStep = hi;
        heroCtx.clearRect(0, 0, hero.width, hero.height);
        heroCtx.drawImage(ART.frames[HERO_SEQ[hi]], 0, 0, hero.width, hero.height);
      }
      requestAnimationFrame(loop);
    }

    // ---- build sprite sheet gallery, palette, exports
    const grid = $('#frameGrid');
    ART.frameNames.forEach((name) => {
      const fig = document.createElement('figure');
      const c = document.createElement('canvas');
      c.width = CFG.GRID_W * 2; c.height = CFG.GRID_H * 2;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(ART.frames[name], 0, 0, c.width, c.height);
      const cap = document.createElement('figcaption');
      cap.textContent = name;
      fig.append(c, cap);
      grid.append(fig);
    });

    const swatches = $('#swatchGrid');
    ART.swatches.forEach(([label, hex]) => {
      const item = document.createElement('div');
      item.className = 'swatch';
      const chip = document.createElement('div');
      chip.className = 'chip'; chip.style.background = hex;
      const text = document.createElement('div');
      const b = document.createElement('b'); b.textContent = label;
      const sp = document.createElement('span'); sp.textContent = hex;
      text.append(b, sp);
      item.append(chip, text);
      swatches.append(item);
    });

    function download(blob, filename) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }
    const EXPORT_SCALE = 4;
    $('#savePng').addEventListener('click', () => {
      const names = ART.frameNames, fw = CFG.GRID_W * EXPORT_SCALE, fh = CFG.GRID_H * EXPORT_SCALE;
      const sheet = document.createElement('canvas');
      sheet.width = fw * names.length; sheet.height = fh;
      const g = sheet.getContext('2d');
      g.imageSmoothingEnabled = false;
      names.forEach((name, i) => g.drawImage(ART.frames[name], i * fw, 0, fw, fh));
      sheet.toBlob((blob) => { if (blob) download(blob, 'eren-scout-spritesheet.png'); }, 'image/png');
    });
    $('#saveJson').addEventListener('click', () => {
      const palette = {};
      ART.swatches.forEach(([label, hex]) => { palette[label] = hex; });
      const data = {
        name: CFG.NAME, fanMadeTemplate: true,
        gridWidth: CFG.GRID_W, gridHeight: CFG.GRID_H,
        sheetScale: EXPORT_SCALE, frameWidth: CFG.GRID_W * EXPORT_SCALE, frameHeight: CFG.GRID_H * EXPORT_SCALE,
        order: ART.frameNames, animations: CFG.ANIMATIONS,
        attachment: { handleGridY: ART.handleGridY, cableX: ART.cableX },
        palette
      };
      download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'eren-scout-frames.json');
    });

    // ---- start
    x = rightX() / 2;
    y = floorY();
    dir = 1;
    go('idle', still ? 4000 : rand(CFG.IDLE_MIN, CFG.IDLE_MAX) * 1000);
    requestAnimationFrame(loop);
  }
})();
