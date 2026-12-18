/*
 * PIXEL ART ENGINE + SPRITE DATA
 * Human Eren (end of S3 / S4 flashback look): slim young scout with short dark
 * brown-black parted hair, a fringe swept over the brow, grey-green eyes, an
 * olive Survey Corps jacket over a white shirt and a deep green cloak bunched
 * around the neck and flowing behind the shoulders, pinned by a silver clasp.
 * White trousers and tall brown boots. Everything is drawn from code, one
 * blocky pixel at a time.
 * Local coordinates: x = 0 is the middle of the pet, y = 0 is the ground
 * line under the boots (so the head lives at negative y).
 * Edit the palette first, then the draw functions, then the FRAMES poses.
 */
(function () {
  const CFG = window.PET_CONFIG;
  const W = CFG.GRID_W, H = CFG.GRID_H;
  // How far the whole upper body sits lower. Bigger = shorter pet (shorter legs).
  const SHORT = 14;

  const P = {
    outline: '#18131a',
    // Eren's hair: dark brown-black with a warm grey-brown sheen.
    hair: '#2f2427', hairHi: '#6e5653', hairDk: '#1e1619', hairDk2: '#130e11',
    brow: '#1c1417',
    skin: '#efbf95', skinHi: '#ffdfbc', skinSh: '#c68a63', skinNose: '#cf9570',
    // Calm grey-green eyes: soft rim, muted iris light, pupil and a white glint.
    eyeWhite: '#f4efe4', eye: '#57877d', eyeDk: '#33564f', eyeLight: '#9dc2b8',
    eyePupil: '#16302e', eyeGlint: '#ffffff',
    eyeGlow: '#8fffe0', eyeHot: '#ffe36a', eyeWhiteHot: '#f2fffb',
    mouth: '#84493d', mouthDk: '#562b27', teeth: '#fff8ec', blush: '#e39a85',
    // Olive Survey Corps jacket, off-white shirt, white trousers.
    jacket: '#5f6848', jacketHi: '#8a9468', jacketSh: '#454d32', jacketDk: '#2f3522',
    shirt: '#efe8d6', shirtHi: '#fbf6ea', shirtSh: '#c6bda6',
    pants: '#e8e2d2', pantsSh: '#bdb5a0', pantsHi: '#f8f4e8',
    leather: '#4a2d20', leatherHi: '#7a4e37', leatherDk: '#2f1c13',
    metal: '#a9b4ba', metalHi: '#eef4f6', metalDk: '#657179',
    // Deep green scout cloak.
    cape: '#33513a', capeHi: '#4e7555', capeDk: '#22392a', capeDk2: '#16261c',
    boot: '#4a3126', bootHi: '#73503c', bootDk: '#2e1e17',
    key: '#e8b93c', keyHi: '#fff0a8', keyDk: '#9d7420', chain: '#b5a37c',
    crestBlue: '#3d78b8', crestBlueDk: '#2a5a90', crestWhite: '#f1f6fa',
    shadow: 'rgba(16,12,24,0.34)', shadowSoft: 'rgba(16,12,24,0.18)',
    zzz: '#d9f5f0', zzzSh: '#3b6f69',
    steam: '#e9f7f3', steamSh: '#a9cfc9',
    bolt: '#ffe36a', boltHi: '#fffbd6',

    // ---- Attack Titan: warm red-tan skin, dark wild hair, teal glowing eyes.
    tSkin: '#d48d62', tSkinHi: '#f0b98e', tSkinSh: '#a35f3d', tSkinDk: '#733d26',
    tHair: '#3b261e', tHairHi: '#6c4a37', tHairDk: '#241511',
    tTeeth: '#fff6e3', tMouth: '#5c2b26', tMouthDk: '#381717',

    // ---- Founding Titan: pale bone skin, long dark hair, exposed ribcage, gold glow.
    fSkin: '#d9c9ad', fSkinHi: '#f4e8cc', fSkinSh: '#a89878', fSkinDk: '#75664f',
    fHair: '#2f2029', fHairHi: '#573a4c', fHairDk: '#1a1018',
    fMuscle: '#5a2528', fMuscleDk: '#361619',
    fRib: '#f2e5c6', fRibSh: '#c3b190', fRibHi: '#fff7e2',
    fEye: '#ffe36a', fEyeHi: '#fffbd6', fEyeDk: '#c28b22',

    // ---- Warhammer Titan: ivory skin, crystal armour + crystal war hammer, gold eyes.
    wSkin: '#edf2f8', wSkinHi: '#ffffff', wSkinSh: '#b9c9de', wSkinDk: '#8095b3',
    wHair: '#dbe8f5', wHairSh: '#9fb6cf',
    wCrystal: '#8fd4ff', wCrystalHi: '#e9fbff', wCrystalSh: '#4f8fbf',
    wGlow: '#ffd761', wGlowHi: '#fff7c9', wGlowDk: '#b7851f',
    wMouth: '#243a55'
  };

  // ---------------------------------------------------------------- surface
  class Surface {
    constructor() {
      this.data = new Array(W * H).fill(null);
      this.ox = CFG.ORIGIN_X;
      this.oy = CFG.GROUND_Y;
    }
    index(lx, ly) {
      const x = this.ox + lx, y = this.oy + ly;
      return (x < 0 || x >= W || y < 0 || y >= H) ? -1 : y * W + x;
    }
    set(lx, ly, color) {
      const i = this.index(lx, ly);
      if (i >= 0) this.data[i] = color || null;
    }
    get(lx, ly) {
      const i = this.index(lx, ly);
      return i >= 0 ? this.data[i] : null;
    }
    setBase(lx, ly, color) {
      // Ignores the current lift offset. Used for the ground shadow.
      const x = CFG.ORIGIN_X + lx, y = CFG.GROUND_Y + ly;
      if (x >= 0 && x < W && y >= 0 && y < H) this.data[y * W + x] = color;
    }
    rect(x0, y0, x1, y1, color) {
      const xa = Math.min(x0, x1), xb = Math.max(x0, x1);
      const ya = Math.min(y0, y1), yb = Math.max(y0, y1);
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) this.set(x, y, color);
    }
    hline(x0, x1, y, color) { this.rect(x0, y, x1, y, color); }
    vline(x, y0, y1, color) { this.rect(x, y0, x, y1, color); }
    outline(color) {
      const add = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (this.data[y * W + x]) continue;
        const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
          const nx = x + dx, ny = y + dy;
          return nx >= 0 && nx < W && ny >= 0 && ny < H && this.data[ny * W + nx];
        });
        if (n) add.push(y * W + x);
      }
      for (const i of add) this.data[i] = color;
    }
  }

  // ---------------------------------------------------------------- hair maps
  // One entry per column, from local x = -9 to x = +9 (19 columns).
  // TOP = highest hair row, LINE = lowest row of the front hair.
  // S4 Eren hair: centre part with a small forehead notch, straight bangs
  // lying on the brow with pointed tips, and long straight side locks that
  // frame the cheeks down to the jaw.
  const HAIR_X0 = -9;
  const HAIR_TOP = [
    -73, -75, -77, -78, -79, -80, -80, -81, -80, -80, -80, -81, -80, -80, -79, -78, -77, -75, -73
  ];
  const HAIR_LINE = [
    -58, -68, -68, -72, -70, -72, -70, -72, -71, -71, -71, -72, -70, -72, -70, -72, -68, -68, -58
  ];
  // Small cowlick spikes that break the top silhouette.
  const HAIR_TUFTS = [[-2, -82], [2, -82]];
  // Extra spikes for the raging / Titan-spark frames: [x, highest y].
  const RAGE_SPIKES = [[-9, -76], [-7, -80], [-5, -82], [-3, -83], [-1, -83], [1, -83], [3, -83], [5, -80], [7, -79], [9, -76]];

  function hairAt(g, x, y) { return g.get(x, y) === P.hair; }
  function hi(g, x, y) { if (hairAt(g, x, y)) g.set(x, y, P.hairHi); }
  function sh(g, x, y) { if (hairAt(g, x, y)) g.set(x, y, P.hairDk); }

  // ---------------------------------------------------------------- cloak back
  function drawCape(g, pose) {
    const b = pose.bob || 0, sway = pose.sway || 0;
    const flare = pose.hair === 'rage' ? 1 : 0;
    const topY = -55 + SHORT, botY = -17 + SHORT;
    const rows = botY - topY + 1;
    for (let i = 0; i < rows; i++) {
      const y = topY + b + i, t = i / (rows - 1);
      const shift = Math.round(sway * t * 1.5);
      const half = 10 + Math.round(t * 2) + flare;       // 10 -> 12, slim drape
      for (let x = -half + shift; x <= half + shift; x++) {
        let c = P.cape;
        const lx = x - shift;
        if (lx <= -half + 2) c = P.capeHi;               // left edge catches light
        else if (lx >= half - 1) c = P.capeDk;           // right side in shade
        else if (i >= 4) {
          // long soft drape folds running down the cloak
          const fold = ((lx + 64) + Math.round(i * 0.7)) % 12;
          if (fold === 0) c = P.capeDk;
          else if ((fold === 6 || fold === 7) && lx < 0) c = P.capeHi;
        }
        if (i === rows - 1) c = P.capeDk2;
        else if (i === rows - 2) c = P.capeDk;
        g.set(x, y, c);
      }
    }
    // softly pointed hem hanging below the drape, kept clear of the legs
    for (let x = -13; x <= 13; x++) {
      const lx = x - Math.round(sway);
      if (Math.abs(lx) < 5) continue;
      const m = (lx + 96) % 5;
      if (m !== 0) g.set(x, botY + 1 + b, P.capeDk);
      if (m === 2 || m === 3) g.set(x, botY + 2 + b, P.capeDk2);
    }
  }

  // ---------------------------------------------------------------- cowl / clasp
  function drawCollar(g, b) {
    // Cloak bunched around the neck and draped over the shoulders, open at the
    // throat so the neck, white shirt and olive collar show. Pinned by a round
    // silver clasp just below the opening.
    // Row profiles: [y, half-span, half-gap].
    const rows = [
      [-58, 8, 4], [-57, 9, 4], [-56, 10, 5], [-55, 11, 5], [-54, 11, 6],
      [-53, 11, 6], [-52, 10, 7], [-51, 10, 7], [-50, 10, 7], [-49, 10, 7], [-48, 10, 7]
    ];
    for (const [y0, span, gap] of rows) {
      const y = y0 + SHORT;
      for (let x = -span; x <= span; x++) {
        if (Math.abs(x) <= gap) continue;
        let c = P.cape;
        if (x <= -span + 2) c = P.capeHi;                               // light from upper left
        else if (x >= span - 1) c = P.capeDk;                           // shaded right shoulder
        else if (y0 <= -56 && x > -span + 2 && x <= 0) c = P.capeHi;    // lit shoulder top
        const fold = (x - y0 + 120) % 9;
        if (Math.abs(x) > gap + 1 && y0 >= -55 && (fold === 0 || fold === 1)) c = P.capeDk;
        if (Math.abs(x) === gap + 1 && y0 >= -52) c = P.capeDk;         // opening edge
        if (y0 === -48) c = P.capeDk;
        g.set(x, y + b, c);
      }
    }
    // Round silver clasp at the throat.
    const clasp = [
      [-1, -50, 'metal'], [0, -50, 'metalHi'], [1, -50, 'metalDk'],
      [-1, -49, 'metalHi'], [0, -49, 'metalHi'], [1, -49, 'metal'],
      [-1, -48, 'metalDk'], [0, -48, 'metal'], [1, -48, 'metalDk']
    ];
    for (const [x, y, c] of clasp) g.set(x, y + SHORT + b, P[c]);
  }

  // ---------------------------------------------------------------- legs / boots
  function drawLeg(g, side, topY, k, outShift, footExtra) {
    const s = side, sh = outShift || 0;
    const r = (a, b, y0, y1, c) => g.rect(Math.min(a, b) + sh, y0, Math.max(a, b) + sh, y1, c);
    const p = (a, b, c) => g.set(a + sh, b, c);
    const outerPants = 6 * s, inner = 3 * s;
    const cuffOuter = 7 * s, shaftOuter = 6 * s, shaftInner = 2 * s;
    const footOuter = (8 + (footExtra || 0)) * s;

    // white trousers: bright outer edge, shaded inner edge against the gap
    r(outerPants, inner, topY, -12 - k, P.pants);
    g.vline(outerPants + sh, topY, -12 - k, P.pantsHi);
    g.vline(inner + sh, topY, -12 - k, P.pantsSh);
    // knee fold
    p(5 * s, -18 - k, P.pantsSh); p(4 * s, -17 - k, P.pantsSh);

    // tall brown boot: folded cuff, shaft, foot
    r(cuffOuter, inner, -11 - k, -10 - k, P.boot);
    p(cuffOuter, -11 - k, P.bootHi); p(cuffOuter - s, -11 - k, P.bootHi);
    p(cuffOuter, -10 - k, P.bootHi);
    p(inner, -10 - k, P.bootDk);

    const topShaft = -9 - k, botShaft = -4 - k;
    r(shaftOuter, shaftInner, topShaft, botShaft, P.boot);
    g.vline(shaftOuter + sh, topShaft, botShaft - 1, P.bootHi);
    g.vline(inner + sh, topShaft, botShaft, P.bootDk);
    p(4 * s, -8 - k, P.bootDk); p(4 * s, -7 - k, P.bootDk);   // front crease
    // small buckle on the outer ankle
    p(shaftOuter, -6 - k, P.metal); p(shaftOuter - s, -6 - k, P.metalHi);

    r(footOuter, shaftInner, -3 - k, -1 - k, P.boot);
    g.hline(Math.min(footOuter, shaftInner) + sh, Math.max(footOuter, shaftInner) + sh, -1 - k, P.bootDk);
    p(footOuter, -3 - k, P.bootHi);
    p(footOuter - s, -3 - k, P.bootHi);
    p(footOuter - s, -2 - k, P.boot);
  }

  // ---------------------------------------------------------------- torso
  function drawTorso(g, b) {
    const Y = y => y + b + SHORT;
    // olive jacket: narrow shoulders and chest, tapering to a slim waist
    const wRows = [
      [-55, 8], [-54, 9], [-53, 9], [-52, 10], [-51, 10], [-50, 9], [-49, 9], [-48, 9], [-47, 9],
      [-46, 9], [-45, 9], [-44, 8], [-43, 8], [-42, 8], [-41, 8], [-40, 8], [-39, 7], [-38, 7],
      [-37, 7], [-36, 7], [-35, 6]
    ];
    for (const [y, w] of wRows) {
      for (let x = -w; x <= w; x++) {
        let c = P.jacket;
        if (x === -w) c = P.jacketHi;                     // lit left edge
        else if (x >= w - 1) c = P.jacketSh;              // shaded right side
        if (x === w) c = P.jacketDk;
        if (y === -35) c = P.jacketDk;                    // hem
        // shoulder seam
        if (y === -52 && Math.abs(x) >= 8) c = P.jacketSh;
        g.set(x, Y(y), c);
      }
    }
    // lit left shoulder top
    g.hline(-6, -1, Y(-55), P.jacketHi);
    g.set(-9, Y(-54), P.jacketHi); g.set(-9, Y(-53), P.jacketHi);
    g.set(-10, Y(-52), P.jacketHi); g.set(-10, Y(-51), P.jacketHi);

    // open white shirt: wide at the collar, narrowing down the chest
    const shirtRows = {
      '-55': 1, '-54': 2, '-53': 2, '-52': 3, '-51': 3, '-50': 2, '-49': 2, '-48': 2,
      '-47': 1, '-46': 1, '-45': 1, '-44': 1, '-43': 1, '-42': 1, '-41': 1
    };
    for (let y = -55; y <= -41; y++) {
      const w = shirtRows[y];
      for (let x = -w; x <= w; x++) {
        let c = P.shirt;
        if (x === w) c = P.shirtSh;
        g.set(x, Y(y), c);
      }
      // dark jacket edge framing the shirt opening
      g.set(-(w + 1), Y(y), P.jacketDk);
      g.set(w + 1, Y(y), P.jacketDk);
    }

    // shirt collar flaps folded open at the throat
    for (const [x, y, c] of [
      [-4, -54, 'shirtHi'], [-4, -53, 'shirtHi'], [-3, -53, 'shirt'], [-4, -52, 'shirt'], [-3, -52, 'shirtHi'], [-2, -51, 'shirt'],
      [4, -54, 'shirtHi'], [4, -53, 'shirt'], [3, -53, 'shirtHi'], [4, -52, 'shirtHi'], [3, -52, 'shirt'], [2, -51, 'shirtSh']
    ]) g.set(x, Y(y), P[c]);

    // standing olive jacket collar either side of the neck
    for (const [x, y, c] of [
      [-6, -55, 'jacketHi'], [-5, -55, 'jacketHi'], [-5, -54, 'jacketHi'], [-5, -53, 'jacket'], [-4, -52, 'jacket'],
      [6, -55, 'jacketSh'], [5, -55, 'jacketSh'], [5, -54, 'jacket'], [5, -53, 'jacketSh'], [4, -52, 'jacketSh']
    ]) g.set(x, Y(y), P[c]);

    // shoulder seams and chest pocket lines
    g.set(-8, Y(-49), P.jacketSh); g.set(-8, Y(-48), P.jacketSh); g.set(-8, Y(-47), P.jacketSh);
    g.set(8, Y(-49), P.jacketDk); g.set(8, Y(-48), P.jacketDk); g.set(8, Y(-47), P.jacketDk);
    for (const [x, y, c] of [[-7, -45, 'jacketSh'], [-6, -46, 'jacketSh'], [-5, -47, 'jacketSh'], [-6, -45, 'jacketSh'],
      [7, -45, 'jacketDk'], [6, -46, 'jacketDk'], [5, -47, 'jacketDk'], [6, -45, 'jacketDk']]) g.set(x, Y(y), P[c]);

    // neck (the chin shadow falls across the top)
    g.rect(-2, Y(-57), 1, Y(-54), P.skin);
    g.vline(1, Y(-57), Y(-54), P.skinSh);
    g.hline(-1, 1, Y(-57), P.skinSh);
    g.vline(-2, Y(-56), Y(-55), P.skinHi);
  }

  // ---------------------------------------------------------------- arms
  function drawArmDown(g, side, b, dy, dx, outward, fist) {
    const s = side;
    const ox = (dx || 0) + s * (outward || 0), oy = (dy || 0);
    const yTop = -53 + b + SHORT + oy, yBot = -35 + b + SHORT + oy;        // sleeve rows
    const lo = Math.min(10 * s, 13 * s) + ox, hi = Math.max(10 * s, 13 * s) + ox;
    // shoulder cap
    for (let x = Math.min(10 * s, 13 * s); x <= Math.max(10 * s, 13 * s); x++) g.set(x + ox, yTop, P.jacket);
    g.rect(lo, yTop + 1, hi, yBot, P.jacket);
    // sleeve shading: light from the upper left
    g.vline(lo, yTop + 1, yBot - 1, P.jacketHi);
    g.vline(hi, yTop + 1, yBot, P.jacketSh);
    g.hline(lo, hi, yBot, P.jacketDk);                     // cuff
    const creaseX = s < 0 ? lo + 2 : hi - 2;
    g.set(creaseX, yTop + 7, P.jacketSh); g.set(creaseX, yTop + 8, P.jacketSh);

    // hand: slim mitten hanging below the cuff
    const hy = yBot + 1;
    g.rect(lo, hy, hi, hy + 2, P.skin);
    g.hline(lo, hi, hy + 2, P.skinSh);                     // finger underside
    g.set(lo, hy, P.skinHi); g.set(lo, hy + 1, P.skinHi);
    g.vline(hi, hy, hy + 1, P.skinSh);
    const thumbX = s < 0 ? hi + 1 : lo - 1;                // thumb toward the body
    g.set(thumbX, hy + 1, P.skin); g.set(thumbX, hy + 2, P.skinSh);
    if (fist) { g.set(lo + 1, hy + 2, P.skinSh); g.set(hi - 1, hy + 2, P.skinSh); }
  }

  const UP_TOP = -72 + SHORT;       // top of a raised hand before armExt is added
  const HANG_EXT = -10;             // extra reach for hanging from the bar

  function drawArmUp(g, side, b, ext, outward) {
    const s = side, ox = s * (outward || 0);
    const lo = Math.min(11 * s, 14 * s) + ox, hi = Math.max(11 * s, 14 * s) + ox;
    const handTop = UP_TOP + b + ext;
    const yCuff = handTop + 3;                             // jacket cuff row
    const sy = b + SHORT;
    g.rect(lo, yCuff + 1, hi, -52 + sy, P.jacket);
    // rounded shoulder join
    g.set(10 * s + ox, -53 + sy, P.jacket); g.set(10 * s + ox, -52 + sy, P.jacket);
    g.set(10 * s + ox, -51 + sy, P.jacketSh);
    g.vline(lo, yCuff + 1, -52 + sy, P.jacketHi);          // lit edge
    g.vline(hi, yCuff + 1, -51 + sy, P.jacketSh);          // shade edge
    g.hline(lo, hi, yCuff, P.jacketDk);

    // raised hand: slim mitten with a finger tip on top
    g.rect(lo, handTop, hi, handTop + 2, P.skin);
    g.set(lo + 1, handTop - 1, P.skin); g.set(lo + 2, handTop - 1, P.skin);
    g.hline(lo, hi, handTop + 2, P.skinSh);
    g.vline(lo, handTop, handTop + 1, P.skinHi);
    g.vline(hi, handTop, handTop + 1, P.skinSh);
  }

  const HANDLE_LOCAL_Y = UP_TOP + HANG_EXT - 3;   // overhead bar the pet hangs from

  function drawArms(g, pose, b) {
    if (pose.arms === 'up') {
      if (pose.handle) {
        g.hline(-14, 14, HANDLE_LOCAL_Y + b, P.metalDk);
        g.hline(-14, 14, HANDLE_LOCAL_Y + 1 + b, P.metal);
        g.hline(-11, 11, HANDLE_LOCAL_Y + 1 + b, P.metalHi);
        g.set(-14, HANDLE_LOCAL_Y + 1 + b, P.metalDk); g.set(14, HANDLE_LOCAL_Y + 1 + b, P.metalDk);
      }
      const ext = pose.armExt || [0, 0];
      const out = pose.armOut || 0;
      drawArmUp(g, -1, b, ext[0], out);
      drawArmUp(g, 1, b, ext[1], out);
    } else {
      const sw = pose.armSwing || [0, 0];
      const dx = pose.armDx || [0, 0];
      const out = pose.armOut || 0;
      drawArmDown(g, -1, b, sw[0], dx[0], out, pose.fist);
      drawArmDown(g, 1, b, sw[1], dx[1], out, pose.fist);
    }
  }

  // ---------------------------------------------------------------- head
  // Brows are drawn before the front hair so the fringe tucks over their outer ends.
  function drawBrows(g, pose, X, Y) {
    const style = pose.brows || (pose.eyes === 'glow' ? 'rage' : pose.eyes === 'happy' ? 'happy' : pose.eyes === 'wide' ? 'raised' : 'firm');
    const sets = {
      // firm: soft, gently arched brows (friendly, not angry)
      firm: {
        L: [[-6, -70], [-5, -70], [-5, -71], [-4, -71], [-3, -70], [-2, -70], [-6, -69], [-3, -69]],
        R: [[6, -70], [5, -70], [5, -71], [4, -71], [3, -70], [2, -70], [6, -69], [3, -69]]
      },
      // rage: steeper, pressing down on the eyes
      rage: {
        L: [[-6, -69], [-6, -68], [-5, -68], [-4, -68], [-4, -67], [-3, -67], [-2, -67], [-5, -67], [-3, -66]],
        R: [[6, -69], [6, -68], [5, -68], [4, -68], [4, -67], [3, -67], [2, -67], [5, -67], [3, -66]]
      },
      // raised: high, open arcs
      raised: {
        L: [[-6, -69], [-5, -70], [-4, -70], [-3, -69], [-2, -69], [-5, -69], [-4, -69]],
        R: [[6, -69], [5, -70], [4, -70], [3, -69], [2, -69], [5, -69], [4, -69]]
      },
      // happy: soft lifted brows
      happy: {
        L: [[-6, -68], [-5, -69], [-4, -69], [-3, -68], [-2, -68], [-5, -68], [-4, -68]],
        R: [[6, -68], [5, -69], [4, -69], [3, -68], [2, -68], [5, -68], [4, -68]]
      },
      // calm: relaxed, nearly flat
      calm: {
        L: [[-6, -68], [-5, -68], [-4, -68], [-3, -68], [-2, -68]],
        R: [[6, -68], [5, -68], [4, -68], [3, -68], [2, -68]]
      },
      // angry (tsundere): inner ends pulled down toward the nose
      angry: {
        L: [[-6, -70], [-6, -69], [-5, -69], [-4, -69], [-4, -68], [-3, -69], [-3, -68], [-2, -68]],
        R: [[6, -70], [6, -69], [5, -69], [4, -69], [4, -68], [3, -69], [3, -68], [2, -68]]
      },
      // sad: inner ends raised, outer ends drooping
      sad: {
        L: [[-2, -71], [-2, -70], [-3, -70], [-3, -69], [-4, -69], [-5, -69], [-5, -68], [-6, -68]],
        R: [[2, -71], [2, -70], [3, -70], [3, -69], [4, -69], [5, -69], [5, -68], [6, -68]]
      }
    };
    const s = sets[style] || sets.firm;
    for (const [x, y] of s.L.concat(s.R)) g.set(X(x), Y(y), P.brow);
  }

  // 5 wide x 4 tall calm anime eyes. Col 0 is the OUTER corner (mirrored for
  // the right eye): thin soft upper lash, grey-green iris that fills most of
  // the eye, a white glint, dark pupil and a soft lower rim.
  const EYES = {
    open: [
      '.ooo.',
      'Wlglw',
      'wlpiw',
      '.iDD.'
    ],
    happy: [
      '.ooo.',
      'Wgglw',
      'wlpiw',
      '.iDD.'
    ],
    glow: [
      '.ooo.',
      'Wgggw',
      'wGpGw',
      '.iDD.'
    ],
    // angry: 3 rows tall, narrowed glare
    angry: [
      '.ooo.',
      'wlpiw',
      '.iDD.'
    ]
  };
  function drawOneEye(g, outerX, dir, X, Y, style) {
    const col = c => outerX + dir * c;
    const top = -67;
    if (style === 'closed') {           // blink: soft downward lid
      for (let c = 0; c < 5; c++) g.set(X(col(c)), Y(-65), P.outline);
      g.set(X(col(0)), Y(-66), P.outline);
      return;
    }
    if (style === 'sleep') {
      for (let c = 0; c < 5; c++) g.set(X(col(c)), Y(-64), P.outline);
      g.set(X(col(0)), Y(-65), P.outline);
      return;
    }
    const key = style === 'glow' ? 'glow' : style === 'happy' ? 'happy' : style === 'angry' ? 'angry' : 'open';
    const map = style === 'glow'
      ? { o: P.outline, W: P.eyeWhiteHot, w: P.eyeWhiteHot, g: P.eyeGlow, l: P.eyeGlow, i: P.eye, G: P.eyeGlow, D: P.eyeDk, p: P.eyePupil }
      : { o: P.brow, W: P.eyeWhite, w: P.eyeWhite, g: P.eyeGlint, l: P.eyeLight, i: P.eye, D: P.eyeDk, p: P.eyePupil };
    const rows = EYES[key];
    const rowTop = (style === 'angry' || style === 'sad') ? top + 1 : top;
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < 5; c++) {
        const ch = rows[r][c];
        if (ch !== '.') g.set(X(col(c)), Y(rowTop + r), map[ch]);
      }
    }
  }

  function drawEyes(g, pose, X, Y) {
    const style = pose.eyes || 'open';
    drawOneEye(g, -6, 1, X, Y, style);
    drawOneEye(g, 6, -1, X, Y, style);
  }

  function drawMouth(g, style, X, Y) {
    if (style === 'smile') {
      // gentle closed-mouth smile: soft upturned corners, no toothy grin
      g.set(X(-3), Y(-59), P.mouth); g.set(X(3), Y(-59), P.mouth);
      g.set(X(-2), Y(-58), P.mouth); g.set(X(-1), Y(-58), P.mouth); g.set(X(0), Y(-58), P.mouth);
      g.set(X(1), Y(-58), P.mouth); g.set(X(2), Y(-58), P.mouth);
      g.set(X(0), Y(-57), P.skinSh);
      return;
    }
    if (style === 'pout') {
      // tight little frown: corners pulled down (tsundere)
      g.hline(X(-2), X(2), Y(-59), P.mouthDk);
      g.set(X(-3), Y(-58), P.mouth); g.set(X(-2), Y(-58), P.mouth);
      g.set(X(2), Y(-58), P.mouth); g.set(X(3), Y(-58), P.mouth);
      g.set(X(0), Y(-58), P.skinSh);
      return;
    }
    if (style === 'frown') {
      // sad down-turned mouth
      g.set(X(-3), Y(-59), P.mouth); g.set(X(-2), Y(-60), P.mouth); g.set(X(-1), Y(-60), P.mouthDk);
      g.set(X(0), Y(-60), P.mouthDk); g.set(X(1), Y(-60), P.mouthDk); g.set(X(2), Y(-60), P.mouth); g.set(X(3), Y(-59), P.mouth);
      g.set(X(0), Y(-58), P.skinSh);
      return;
    }
    if (style === 'neutral' || !style) {
      // calm flat mouth: relaxed and friendly
      g.hline(X(-2), X(2), Y(-59), P.mouth);
      g.set(X(0), Y(-59), P.mouthDk);
      g.set(X(0), Y(-58), P.skinSh);
      return;
    }
    if (style === 'grit') {
      for (let x = -3; x <= 3; x++) g.set(X(x), Y(-59), P.mouthDk);
      for (let x = -3; x <= 3; x++) g.set(X(x), Y(-58), x % 2 === 0 ? P.teeth : P.mouthDk);
      g.hline(X(-3), X(3), Y(-57), P.mouth);
      g.set(X(-4), Y(-59), P.mouthDk); g.set(X(4), Y(-59), P.mouthDk);
      return;
    }
    if (style === 'open') {
      g.rect(X(-1), Y(-58), X(0), Y(-57), P.mouthDk);
      g.set(X(0), Y(-59), P.mouth);
      return;
    }
    if (style === 'sleep') {
      g.set(X(-1), Y(-58), P.mouth); g.set(X(0), Y(-58), P.mouth); g.set(X(1), Y(-58), P.mouth);
      return;
    }
    // fallback: same calm flat neutral mouth
    g.hline(X(-2), X(2), Y(-59), P.mouth);
    g.set(X(0), Y(-59), P.mouthDk);
    g.set(X(0), Y(-58), P.skinSh);
  }

  function drawHead(g, pose) {
    const b = pose.bob || 0;
    const hx = pose.headDx || 0, hy = b + (pose.headDy || 0) + SHORT;
    const X = x => x + hx, Y = y => y + hy;

    // 0. nape hair tucked behind the face, falling to the collar
    for (let x = -8; x <= 8; x++) {
      const ax = Math.abs(x);
      const bot = ax >= 7 ? -56 : ax >= 5 ? -58 : -60;
      for (let y = -70; y <= bot; y++) g.set(X(x), Y(y), P.hairDk);
    }

    // 1. face: slim, long enough to read as a young adult, sharp jaw,
    //    shaded on the right with the light on the left cheekbone
    const faceRows = [
      [-73, 5], [-72, 6], [-71, 6], [-70, 7], [-69, 7], [-68, 7], [-67, 7], [-66, 7], [-65, 7],
      [-64, 7], [-63, 7], [-62, 6], [-61, 6], [-60, 6], [-59, 5], [-58, 5], [-57, 4], [-56, 2]
    ];
    for (const [y, w] of faceRows) {
      for (let x = -w; x <= w; x++) {
        let c = P.skin;
        if (x === w) c = P.skinSh;                                 // right edge in shade
        if (x === -w && y <= -62 && y >= -70) c = P.skinHi;        // left cheekbone catches light
        if (x >= w - 1 && x >= 3 && y <= -58) c = P.skinSh;        // shaded right jaw
        if (x >= 4 && x <= 5 && y === -62) c = P.skinSh;           // plane under the right eye
        if (y === -57 && x >= 1) c = P.skinSh;
        if (y === -56) c = P.skinSh;                               // chin underside
        g.set(X(x), Y(y), c);
      }
    }
    g.set(X(-5), Y(-59), P.skinSh);                                // left jaw hint

    // 2. brows + eyes, nose, mouth
    drawBrows(g, pose, X, Y);
    drawEyes(g, pose, X, Y);
    g.set(X(0), Y(-64), P.skinNose); g.set(X(0), Y(-63), P.skinSh); g.set(X(1), Y(-63), P.skinSh);
    drawMouth(g, pose.mouth, X, Y);
    if (pose.mouth === 'smile' || pose.mouth === 'pout') for (const [x, y] of [[-5, -62], [-5, -61], [5, -62], [5, -61]]) g.set(X(x), Y(y), P.blush);

    // 3. front hair: parted left of centre, fringe swept over the brow,
    //    short sideburns framing the cheeks
    for (let i = 0; i < HAIR_TOP.length; i++) {
      const x = HAIR_X0 + i;
      for (let y = HAIR_TOP[i]; y <= HAIR_LINE[i]; y++) g.set(X(x), Y(y), P.hair);
    }
    for (const [x, y] of HAIR_TUFTS) g.set(X(x), Y(y), P.hair);

    // 4. highlights (light from the upper left) as clean streaks, plus dark
    //    strand separations
    const H = [
      // crown shine arc over the top-left of the head
      [-9, -74], [-9, -75], [-8, -76], [-8, -77], [-7, -78], [-6, -79], [-5, -79], [-4, -80], [-3, -80], [-2, -81],
      // softer right-hand sheen
      [2, -81], [3, -80], [4, -80], [5, -79], [6, -79], [7, -78], [8, -77], [9, -76],
      // straight strands beside the centre part
      [-2, -77], [-2, -76], [-2, -75], [-2, -74], [-2, -73],
      [2, -77], [2, -76], [2, -75], [2, -74], [2, -73],
      // fringe sheen across the brow
      [-4, -76], [-4, -75], [-4, -74], [-5, -73], [-3, -73],
      [4, -76], [4, -75], [4, -74], [5, -73], [3, -73],
      // long side locks catch a little light
      [-9, -63], [-9, -62], [-9, -61], [-9, -60],
      [9, -63], [9, -62], [9, -61], [9, -60]
    ];
    for (const [x, y] of H) hi(g, X(x), Y(y));
    const S = [
      // shadow side of the centre part
      [1, -77], [1, -76], [1, -75], [1, -74], [-1, -76], [-1, -75],
      // thin dark gaps between the straight strands
      [-6, -73], [-6, -72], [-5, -71], [-4, -72], [-3, -71], [-2, -72],
      [6, -73], [6, -72], [5, -71], [4, -72], [3, -71], [2, -72],
      // shaded edges of the side locks and their ends
      [-8, -70], [-8, -69], [-8, -68], [8, -70], [8, -69], [8, -68],
      [-9, -59], [-9, -58], [9, -59], [9, -58]
    ];
    for (const [x, y] of S) sh(g, X(x), Y(y));

    // 5. rage / Titan-spark extras: wild spikes, shifter marks under the eyes
    if (pose.hair === 'rage') {
      for (const [x, yTop] of RAGE_SPIKES) {
        if (x < HAIR_X0 || x > HAIR_X0 + HAIR_TOP.length - 1) continue;
        const i = x - HAIR_X0;
        for (let y = yTop; y <= HAIR_TOP[i] + 1; y++) g.set(X(x), Y(y), P.hair);
        g.set(X(x), Y(yTop), P.hairHi); g.set(X(x), Y(yTop + 1), P.hairHi);
        if (x + 1 <= HAIR_X0 + HAIR_TOP.length - 1) g.set(X(x + 1), Y(yTop + 3), P.hairHi);
      }
      for (const [x, y, c] of [[-5, -61, 'eyeGlow'], [-4, -60, 'eyeGlow'], [-5, -60, 'eye'], [5, -61, 'eyeGlow'], [4, -60, 'eyeGlow'], [5, -60, 'eye']]) g.set(X(x), Y(y), P[c]);
    }
  }

  // expose palette + helpers for effects.js
  window.PET_ART_PARTS = { P, Surface, drawCape, drawCollar, drawLeg, drawTorso, drawArms, drawHead, HANG_EXT, HANDLE_LOCAL_Y, SHORT };
})();
