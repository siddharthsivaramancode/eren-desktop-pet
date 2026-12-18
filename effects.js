/*
 * FRAMES, OVERLAYS + EXPORT
 * Poses are tiny parameter sets fed to the drawing functions in art.js and
 * titans.js. Add a frame here, then reference its name in PET_CONFIG.ANIMATIONS.
 */
(function () {
  const CFG = window.PET_CONFIG;
  const { P, Surface, drawCape, drawCollar, drawLeg, drawTorso, drawArms, drawHead, HANG_EXT, HANDLE_LOCAL_Y, SHORT } = window.PET_ART_PARTS;
  const drawTitan = window.PET_TITAN_ART.drawTitan;
  const W = CFG.GRID_W, H = CFG.GRID_H, OX = CFG.ORIGIN_X, GY = CFG.GROUND_Y;

  // ---------------------------------------------------------------- overlays
  function drawShadow(g, rx, lift) {
    const drop = Math.min(2, Math.max(0, Math.round(-(lift || 0) / 2)));
    for (let dx = -rx; dx <= rx; dx++) {
      g.setBase(dx, drop, P.shadow);
      if (Math.abs(dx) <= rx - 3) g.setBase(dx, drop + 1, P.shadow);
      if (Math.abs(dx) <= Math.max(0, rx - 8)) g.setBase(dx, drop + 2, P.shadowSoft);
    }
  }

  const Z_GLYPH = ['#####', '...#.', '..#..', '.#...', '#####'];
  function drawZ(g, x, y, sc, color, shade) {
    for (let pass = 0; pass < 2; pass++) {
      const c = pass === 0 ? shade : color;
      const off = pass === 0 ? 1 : 0;
      for (let r = 0; r < 5; r++) for (let q = 0; q < 5; q++) {
        if (Z_GLYPH[r][q] !== '#') continue;
        g.rect(x + q * sc + off, y + r * sc + off, x + q * sc + sc - 1 + off, y + r * sc + sc - 1 + off, c);
      }
    }
  }

  function drawSparkle(g, cx, cy, big) {
    const arm = big ? 2 : 1;
    for (let i = -arm; i <= arm; i++) {
      g.set(cx + i, cy, i === 0 ? P.boltHi : P.bolt);
      g.set(cx, cy + i, i === 0 ? P.boltHi : P.bolt);
    }
    if (big) for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.set(cx + dx, cy + dy, P.bolt);
  }

  function drawCrystalSparkle(g, cx, cy, big) {
    const arm = big ? 2 : 1;
    for (let i = -arm; i <= arm; i++) {
      g.set(cx + i, cy, i === 0 ? P.wCrystalHi : P.wCrystal);
      g.set(cx, cy + i, i === 0 ? P.wCrystalHi : P.wCrystal);
    }
    if (big) for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.set(cx + dx, cy + dy, P.wCrystalSh);
  }

  const PUFF = ['..LL..', '.LLLL.', 'LLLLLs', 'LLLLss', '.Lsss.'];
  function drawPuff(g, x, y) {
    for (let r = 0; r < PUFF.length; r++) for (let c = 0; c < 6; c++) {
      const ch = PUFF[r][c];
      if (ch === 'L') g.set(x + c, y + r, P.steam);
      else if (ch === 's') g.set(x + c, y + r, P.steamSh);
    }
    // detached wisps
    g.set(x + 4, y - 2, P.steam); g.set(x + 5, y - 3, P.steamSh);
    g.set(x - 2, y - 1, P.steamSh);
  }

  const BOLT = ['..yy', '.yy.', '.yy.', 'yy..', 'yy..', '.yy.', '..yy'];
  function drawBolt(g, x, y, flip) {
    for (let r = 0; r < BOLT.length; r++) for (let c = 0; c < 4; c++) {
      const ch = BOLT[r][c];
      if (ch !== 'y') continue;
      const px = flip ? x + 3 - c : x + c;
      g.set(px, y + r, c === 2 && r % 2 === 0 ? P.boltHi : P.bolt);
    }
  }

  function drawEffects(g, pose) {
    g.oy = GY; g.ox = OX;                   // effects stay in frame coordinates
    if (pose.zzz === 1) {
      drawZ(g, 13, -67 + SHORT, 1, P.zzz, P.zzzSh);
      g.set(17, -64 + SHORT, P.zzzSh); g.set(18, -66 + SHORT, P.zzzSh);
    } else if (pose.zzz === 2) {
      drawZ(g, 14, -66 + SHORT, 1, P.zzz, P.zzzSh);
      drawZ(g, 17, -79 + SHORT, 2, P.zzz, P.zzzSh);
    }
    if (pose.sparkle) {
      drawSparkle(g, -21, -66 + SHORT, true);
      drawSparkle(g, 22, -54 + SHORT, false);
      drawSparkle(g, 20, -74 + SHORT, false);
      drawSparkle(g, -23, -42 + SHORT, false);
    }
    const fx = pose.fx;
    if (fx === 'attackA') {
      drawPuff(g, -21, -44); drawPuff(g, 19, -27);
      drawBolt(g, -21, -33, false); drawBolt(g, 19, -51, true);
      for (const [x, y, c] of [[-16, -38, 'eyeGlow'], [-14, -40, 'eye'], [15, -33, 'eye'], [16, -31, 'eyeGlow']]) g.set(x, y, P[c]);
    } else if (fx === 'attackB') {
      drawPuff(g, -18, -23); drawPuff(g, 18, -41);
      drawBolt(g, -20, -47, true); drawBolt(g, 18, -45, false);
      for (const [x, y, c] of [[-14, -34, 'eye'], [-16, -32, 'eyeGlow'], [14, -42, 'eyeGlow'], [15, -40, 'eye']]) g.set(x, y, P[c]);
    } else if (fx === 'foundingA') {
      drawPuff(g, -20, -13); drawPuff(g, 19, -12);
      drawSparkle(g, -21, -46, false); drawSparkle(g, 21, -44, false);
      for (const [x, y, c] of [[-22, -36, 'fEye'], [-23, -34, 'fEyeDk'], [-21, -31, 'fEyeHi'], [22, -35, 'fEye'], [23, -33, 'fEyeDk'], [20, -29, 'fEyeHi'], [-20, -22, 'fEye'], [21, -21, 'fEyeDk']]) g.set(x, y, P[c]);
    } else if (fx === 'foundingB') {
      drawPuff(g, 18, -13); drawPuff(g, -19, -12);
      drawSparkle(g, 20, -47, false); drawSparkle(g, -21, -41, false);
      for (const [x, y, c] of [[-22, -43, 'fEye'], [-23, -41, 'fEyeDk'], [-20, -38, 'fEyeHi'], [22, -32, 'fEye'], [23, -30, 'fEyeDk'], [-21, -28, 'fEyeHi'], [20, -24, 'fEye'], [-19, -23, 'fEyeDk']]) g.set(x, y, P[c]);
    } else if (fx === 'warA') {
      drawPuff(g, -20, -13); drawPuff(g, 19, -14);
      drawCrystalSparkle(g, 11, -55, true); drawCrystalSparkle(g, 24, -51, false);
      drawCrystalSparkle(g, 20, -42, false); drawCrystalSparkle(g, -21, -42, false);
      drawCrystalSparkle(g, 13, -29, false);
      for (const [x, y, c] of [[9, -48, 'wCrystalSh'], [25, -47, 'wCrystal'], [22, -38, 'wCrystalHi'], [-20, -34, 'wCrystal'], [-22, -24, 'wCrystalSh']]) g.set(x, y, P[c]);
    } else if (fx === 'warB') {
      drawPuff(g, -18, -14); drawPuff(g, 18, -13);
      drawCrystalSparkle(g, 13, -57, true); drawCrystalSparkle(g, 25, -49, false);
      drawCrystalSparkle(g, 18, -39, false); drawCrystalSparkle(g, -21, -35, false);
      drawCrystalSparkle(g, 11, -27, false);
      for (const [x, y, c] of [[10, -52, 'wCrystal'], [24, -53, 'wCrystalSh'], [20, -35, 'wCrystal'], [-20, -26, 'wCrystalHi'], [14, -22, 'wCrystalSh']]) g.set(x, y, P[c]);
    }
  }

  // ---------------------------------------------------------------- pose list
  const FRAMES = {
    idle0:  { bob: 0, legK: [0, 0], sway: 0, eyes: 'open', mouth: 'neutral', shadow: 15, armOut: 0 },
    idle1:  { bob: -1, legK: [0, 0], sway: 1, eyes: 'open', mouth: 'neutral', shadow: 15, armOut: 0 },
    blink:  { bob: 0, legK: [0, 0], sway: 0, eyes: 'closed', mouth: 'neutral', shadow: 15, armOut: 0 },

    walk0:  { bob: 0, legK: [2, 0], footExtra: [0, 1], sway: -1, armSwing: [1, -1], eyes: 'open', mouth: 'neutral', shadow: 15, armOut: 0 },
    walk1:  { bob: -1, legK: [0, 0], sway: 0, armSwing: [0, 0], eyes: 'open', mouth: 'neutral', shadow: 15, armOut: 0 },
    walk2:  { bob: 0, legK: [0, 2], footExtra: [1, 0], sway: 1, armSwing: [-1, 1], eyes: 'open', mouth: 'neutral', shadow: 15, armOut: 0 },
    walk3:  { bob: -1, legK: [0, 0], sway: 0, armSwing: [0, 0], eyes: 'open', mouth: 'neutral', shadow: 15, armOut: 0 },

    climb0: { bob: 0, legK: [3, 0], footExtra: [0, 1], sway: -1, arms: 'up', armExt: [-2, 3], eyes: 'open', mouth: 'neutral', shadow: 0 },
    climb1: { bob: -1, legK: [0, 3], footExtra: [1, 0], sway: 1, arms: 'up', armExt: [3, -2], eyes: 'open', mouth: 'neutral', shadow: 0 },

    hang:   { bob: 0, legK: [2, 2], legOut: [-1, 1], sway: 1, arms: 'up', armExt: [HANG_EXT, HANG_EXT], handle: true, eyes: 'open', mouth: 'neutral', shadow: 0 },
    fall:   { bob: 0, legK: [3, 3], legOut: [-2, 2], sway: 3, arms: 'up', armExt: [-1, -1], armOut: 1, eyes: 'wide', mouth: 'open', shadow: 0 },
    drag:   { bob: 0, legK: [2, 2], legOut: [-1, 1], sway: 1, arms: 'up', armExt: [-2, -2], eyes: 'wide', mouth: 'open', shadow: 0 },

    happy0: { bob: 0, legK: [0, 0], sway: 1, arms: 'up', armExt: [2, 2], armOut: 0, eyes: 'happy', mouth: 'smile', shadow: 14 },
    happy1: { bob: 0, legK: [1, 1], sway: -1, lift: -3, arms: 'up', armExt: [0, 0], eyes: 'happy', mouth: 'smile', shadow: 12, sparkle: true },

    sleep0: { bob: 0, legK: [0, 0], sway: 0, headDy: 1, headDx: 1, eyes: 'sleep', mouth: 'sleep', shadow: 15, armOut: 0, zzz: 1 },
    sleep1: { bob: 0, legK: [0, 0], sway: 1, headDy: 2, headDx: 1, eyes: 'sleep', mouth: 'sleep', shadow: 15, armOut: 0, zzz: 2 },

    // ---- idle moods: neutral is the default; these flash up now and then
    idle_angry0: { bob: 0, legK: [0, 0], sway: 0, eyes: 'angry', brows: 'angry', mouth: 'pout', shadow: 15, armOut: 0 },
    idle_angry1: { bob: -1, legK: [0, 0], sway: 1, eyes: 'angry', brows: 'angry', mouth: 'pout', shadow: 15, armOut: 0 },
    blink_angry: { bob: 0, legK: [0, 0], sway: 0, eyes: 'closed', brows: 'angry', mouth: 'pout', shadow: 15, armOut: 0 },
    idle_happy0: { bob: 0, legK: [0, 0], sway: 0, eyes: 'happy', brows: 'happy', mouth: 'smile', shadow: 15, armOut: 0 },
    idle_happy1: { bob: -1, legK: [0, 0], sway: 1, eyes: 'happy', brows: 'happy', mouth: 'smile', shadow: 15, armOut: 0 },
    blink_happy: { bob: 0, legK: [0, 0], sway: 0, eyes: 'closed', brows: 'happy', mouth: 'smile', shadow: 15, armOut: 0 },
    idle_sad0:   { bob: 0, legK: [0, 0], sway: 0, eyes: 'sad', brows: 'sad', mouth: 'frown', shadow: 15, armOut: 0 },
    idle_sad1:   { bob: -1, legK: [0, 0], sway: 1, eyes: 'sad', brows: 'sad', mouth: 'frown', shadow: 15, armOut: 0 },
    blink_sad:   { bob: 0, legK: [0, 0], sway: 0, eyes: 'closed', brows: 'sad', mouth: 'frown', shadow: 15, armOut: 0 },

    // ---- Titan forms (Titan spark)
    attack0:    { titan: 'attack', phase: 0, bob: 0, shadow: 16, fx: 'attackA' },
    attack1:    { titan: 'attack', phase: 1, bob: -1, shadow: 16, fx: 'attackB' },
    founding0:  { titan: 'founding', phase: 0, bob: 0, shadow: 15, fx: 'foundingA' },
    founding1:  { titan: 'founding', phase: 1, bob: -1, shadow: 15, fx: 'foundingB' },
    warhammer0: { titan: 'warhammer', phase: 0, bob: 0, shadow: 16, fx: 'warA' },
    warhammer1: { titan: 'warhammer', phase: 1, bob: -1, shadow: 16, fx: 'warB' }
  };

  function buildFrame(pose) {
    const g = new Surface();
    const b = pose.bob || 0;
    g.oy = GY + (pose.lift || 0);
    if (pose.titan) {
      drawTitan(g, pose);
    } else {
      drawCape(g, pose);
      if (pose.legs !== 'none') {
        const k = pose.legK || [0, 0], out = pose.legOut || [0, 0], extra = pose.footExtra || [0, 0];
        drawLeg(g, -1, -36 + SHORT + b, k[0], out[0], extra[0]);
        drawLeg(g, 1, -36 + SHORT + b, k[1], out[1], extra[1]);
      }
      drawTorso(g, b);
      drawCollar(g, b);
      drawHead(g, pose);
      drawArms(g, pose, b);
    }
    g.outline(P.outline);
    if (pose.shadow) drawShadow(g, pose.shadow, pose.lift || 0);
    drawEffects(g, pose);
    return g.data;
  }

  // ---------------------------------------------------------------- palette -> RGBA
  const colorCache = {};
  function rgba(color) {
    if (colorCache[color]) return colorCache[color];
    let out = [0, 0, 0, 0];
    if (color[0] === '#') {
      if (color.length === 4) out = [parseInt(color[1] + color[1], 16), parseInt(color[2] + color[2], 16), parseInt(color[3] + color[3], 16), 255];
      else out = [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16), 255];
    } else {
      const m = color.match(/rgba?\(([^)]+)\)/);
      if (m) {
        const p = m[1].split(',').map(Number);
        out = [p[0], p[1], p[2], Math.round((p[3] === undefined ? 1 : p[3]) * 255)];
      }
    }
    colorCache[color] = out;
    return out;
  }

  function dataToCanvas(data) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(W, H);
    for (let i = 0; i < data.length; i++) {
      const color = data[i];
      if (!color) continue;
      const [r, g, b, a] = rgba(color);
      img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = a;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  const built = {};
  const masks = {};
  for (const name in FRAMES) {
    const data = buildFrame(FRAMES[name]);
    built[name] = dataToCanvas(data);
    const mask = new Uint8Array(W * H);
    for (let i = 0; i < data.length; i++) mask[i] = data[i] ? 1 : 0;
    masks[name] = mask;
  }

  function hitTest(frameName, dir, gx, gy, pad) {
    const mask = masks[frameName];
    if (!mask) return false;
    pad = pad === undefined ? 1 : pad;
    for (let oy = -pad; oy <= pad; oy++) for (let ox = -pad; ox <= pad; ox++) {
      let x = Math.round(gx) + ox;
      const y = Math.round(gy) + oy;
      if (dir < 0) x = W - 1 - x;
      if (x >= 0 && x < W && y >= 0 && y < H && mask[y * W + x]) return true;
    }
    return false;
  }

  // Swatches shown in the template's info panel.
  const SWATCHES = [
    ['Jacket', P.jacket], ['Cloak', P.cape], ['Hair', P.hair], ['Skin', P.skin],
    ['Eyes', P.eye], ['Trousers', P.pants], ['Boots', P.boot], ['Key', P.key],
    ['Attack skin', P.tSkin], ['Founding bone', P.fRib], ['Titan crystal', P.wCrystal], ['Steam', P.steam],
    ['Lightning', P.bolt], ['Outline', P.outline]
  ];

  window.PET_ART = {
    frames: built, frameNames: Object.keys(FRAMES), poses: FRAMES, hitTest,
    swatches: SWATCHES, W, H,
    handleGridY: GY + HANDLE_LOCAL_Y,       // cable ends at this art row (top of the overhead bar)
    cableX: OX - 1                          // 2px-wide cable, drawn at cableX and cableX+1
  };
})();
