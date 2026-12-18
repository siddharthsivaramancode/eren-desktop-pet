/*
 * TITAN SPRITES — Attack, Founding and Warhammer forms for Titan spark.
 * Same 56x64 grid and helpers as art.js; effects.js calls drawTitan(g, pose).
 */
(function () {
  const { P, Surface } = window.PET_ART_PARTS;

  // Small shared limb painter: base fill with a left highlight column and a
  // right shade column (light comes from the upper left).
  function fillLimb(g, x0, x1, y0, y1, base, hi, sh) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      let c = base;
      if (x === x0) c = hi;
      else if (x >= x1 - 1) c = sh;
      g.set(x, y, c);
    }
  }

  // ================================================================ ATTACK TITAN
  // Muscular, warm red-tan skin, long wild dark hair falling past the jaw,
  // pointed ears, heavy brows, glowing teal eyes and a wide toothy grin.
  function drawAttackTitan(g, pose) {
    const ph = pose.phase || 0, b = pose.bob || 0;
    const Y = y => y + b;
    const skin = P.tSkin, hi = P.tSkinHi, sh = P.tSkinSh, dk = P.tSkinDk;
    const ao = ph;
    const L = (x0, x1, y0, y1, base, hi, sh) => fillLimb(g, x0, x1, Y(y0), Y(y1), base, hi, sh);

    // legs + bare feet
    for (const s of [-1, 1]) {
      const tx0 = s < 0 ? -12 : 4, tx1 = s < 0 ? -4 : 12;
      L(tx0, tx1, -21, -12, skin, hi, sh);
      g.hline(tx0, tx1, Y(-12), sh);
      const cx0 = s < 0 ? -11 : 5, cx1 = s < 0 ? -5 : 11;
      L(cx0, cx1, -11, -3, skin, hi, sh);
      g.set(cx0 + (s < 0 ? 1 : 0), Y(-7), sh); g.set(cx1 - (s < 0 ? 1 : 0), Y(-7), sh);
      const fx0 = s < 0 ? -13 : 3, fx1 = s < 0 ? -3 : 13;
      for (let y = -2; y <= -1; y++) for (let x = fx0; x <= fx1; x++) {
        let c = y === -1 ? sh : skin;
        if (x === fx0) c = hi;
        if (y === -2 && x > fx0 + 1 && (x + 20) % 3 === 0) c = sh; // toes
        g.set(x, Y(y), c);
      }
    }

    // torso: broad chest, tapering waist
    const chest = { '-39': 12, '-38': 14, '-37': 15, '-36': 15, '-35': 15, '-34': 15, '-33': 14, '-32': 14, '-31': 13, '-30': 13, '-29': 12, '-28': 12, '-27': 12, '-26': 11, '-25': 11, '-24': 11, '-23': 10, '-22': 10, '-21': 10, '-20': 10, '-19': 10, '-18': 9 };
    for (let y = -39; y <= -18; y++) {
      const w = chest[y];
      for (let x = -w; x <= w; x++) {
        let c = skin;
        if (x === -w) c = hi;
        else if (x >= w - 1) c = sh;
        if (y === -18) c = dk;
        g.set(x, Y(y), c);
      }
    }
    // pectorals, abs and collarbone shading
    g.hline(-11, -3, Y(-31), sh); g.hline(3, 11, Y(-31), sh);
    g.hline(-10, -3, Y(-32), hi); g.hline(3, 10, Y(-32), hi);
    g.vline(0, Y(-36), Y(-29), sh);
    g.hline(-4, 4, Y(-29), sh); g.hline(-4, 4, Y(-26), sh); g.hline(-4, 4, Y(-23), sh);
    g.vline(0, Y(-29), Y(-21), sh);
    g.vline(-7, Y(-28), Y(-23), sh); g.vline(7, Y(-28), Y(-23), sh);
    g.hline(-9, 9, Y(-37), sh);

    // neck
    g.rect(-4, Y(-41), 4, Y(-38), skin);
    g.vline(-4, Y(-41), Y(-38), hi); g.vline(3, Y(-41), Y(-39), sh); g.set(4, Y(-41), sh);

    // shoulders + arms (clenched fists, flexing with the second frame)
    for (const s of [-1, 1]) {
      const sx0 = s < 0 ? -17 : 13, sx1 = s < 0 ? -13 : 17;
      L(sx0, sx1, -38, -32, skin, hi, sh);
      g.hline(sx0 + 1, sx1 - 1, Y(-38), hi);
    }
    for (const s of [-1, 1]) {
      const ax0 = s < 0 ? -21 - ao : 16 + ao, ax1 = s < 0 ? -16 - ao : 21 + ao;
      L(ax0, ax1, -35, -23, skin, hi, sh);
      g.hline(ax0 + 1, ax1 - 1, Y(-29), sh);
      // fist
      const fx0 = s < 0 ? ax0 - 1 : ax0, fx1 = s < 0 ? ax1 : ax1 + 1;
      L(fx0, fx1, -22, -18, skin, hi, sh);
      g.hline(fx0 + 1, fx1 - 1, Y(-18), dk);
      g.vline(fx0 + 2, Y(-22), Y(-20), sh); g.vline(fx1 - 2, Y(-22), Y(-20), sh);
      if (ph) { g.set(fx0 + (s < 0 ? 0 : 1), Y(-23), skin); g.set(fx0 + (s < 0 ? 1 : 2), Y(-23), hi); }
    }

    // long back hair: a dark mane that falls behind the shoulders, with the
    // outer columns streaming down past the jaw while the centre stays short
    // so the face and chest still read clearly.
    const backTop = [-50, -52, -53, -55, -56, -57, -58, -58, -58, -58, -58, -58, -58, -58, -58, -58, -58, -57, -56, -55, -53, -52, -50, -48, -46];
    for (let x = -12; x <= 12; x++) {
      const ax = Math.abs(x), i = x + 12;
      const bottom = ax >= 11 ? -30 : ax >= 9 ? -34 : ax >= 7 ? -38 : -44;
      for (let y = backTop[i]; y <= bottom; y++) {
        let c = y <= -46 ? P.tHairDk : P.tHair;
        if (y === bottom) c = P.tHairDk;
        g.set(x, Y(y), c);
      }
    }
    // pointed ears
    g.rect(-12, Y(-50), -10, Y(-47), skin);
    g.set(-13, Y(-51), hi); g.set(-12, Y(-51), skin); g.set(-11, Y(-50), sh); g.set(-11, Y(-49), sh);
    g.rect(10, Y(-50), 12, Y(-47), skin);
    g.set(13, Y(-51), sh); g.set(12, Y(-51), skin); g.set(11, Y(-50), sh); g.set(11, Y(-49), sh);
    g.set(-12, Y(-50), hi);

    // face
    const face = { '-52': 7, '-51': 8, '-50': 9, '-49': 9, '-48': 9, '-47': 9, '-46': 9, '-45': 10, '-44': 10, '-43': 9, '-42': 8, '-41': 6 };
    for (let y = -52; y <= -41; y++) {
      const w = face[y];
      for (let x = -w; x <= w; x++) {
        let c = skin;
        if (x === w) c = sh;
        else if (x === -w && w >= 8) c = hi;
        if (x >= 2 && x <= w - 1 && y >= -45 && y <= -42) c = sh;
        if (y === -41) c = dk;
        g.set(x, Y(y), c);
      }
    }

    // heavy angled brows
    for (const [x, y] of [[-9, -52], [-8, -52], [-7, -52], [-6, -51], [-5, -51], [-4, -50], [-3, -50], [-2, -49], [9, -52], [8, -52], [7, -52], [6, -51], [5, -51], [4, -50], [3, -50], [2, -49]]) g.set(x, Y(y), P.tHairDk);
    for (const [x, y] of [[-9, -51], [-8, -51], [-7, -51], [9, -51], [8, -51], [7, -51]]) g.set(x, Y(y), P.tHair);

    // glowing teal eyes (5 wide x 3 tall), mirrored
    for (const s of [-1, 1]) {
      const ox = s < 0 ? -8 : 8, d = s < 0 ? 1 : -1;
      const rows = ['.GGG.', 'eGHGe', '.eGe.'];
      const map = { G: P.eyeGlow, H: P.eyeWhiteHot, e: P.eye };
      for (let r = 0; r < rows.length; r++) for (let c = 0; c < 5; c++) {
        const ch = rows[r][c];
        if (ch !== '.') g.set(ox + d * c, Y(-49 + r), map[ch]);
      }
      g.set(s * 6, Y(-45), P.eyeDk); g.set(s * 6, Y(-44), P.eye); // shifter mark
    }

    // nose
    g.hline(-1, 1, Y(-47), sh); g.set(0, Y(-46), dk);
    g.set(-1, Y(-45), sh); g.set(0, Y(-45), dk); g.set(1, Y(-45), sh);

    // friendly toothy grin: dark lip, clean white teeth with a few gaps
    g.hline(-6, 6, Y(-44), P.tMouthDk);
    for (let x = -6; x <= 6; x++) g.set(x, Y(-43), (x === -4 || x === 0 || x === 4) ? P.tMouthDk : P.tTeeth);
    g.hline(-5, 5, Y(-42), P.tMouth);
    g.hline(-3, 3, Y(-42), P.tMouthDk);
    g.hline(-4, 4, Y(-41), sh);

    // front hair: jagged fringe over the forehead with long side locks that
    // frame the face and fall past the jaw. Eyes stay clear: the long columns
    // are outside x = +-8, where the irises sit.
    const fTop = { '-12': -48, '-11': -52, '-10': -53, '-9': -55, '-8': -56, '-7': -57, '-6': -58, '-5': -58, '-4': -58, '-3': -58, '-2': -58, '-1': -58, '0': -58, '1': -58, '2': -58, '3': -58, '4': -58, '5': -58, '6': -58, '7': -57, '8': -56, '9': -55, '10': -53, '11': -52, '12': -48 };
    const fringe = { '-12': -30, '-11': -33, '-10': -38, '-9': -43, '-8': -47, '-7': -51, '-6': -50, '-5': -50, '-4': -52, '-3': -52, '-2': -51, '-1': -50, '0': -51, '1': -52, '2': -51, '3': -50, '4': -51, '5': -50, '6': -49, '7': -50, '8': -47, '9': -42, '10': -37, '11': -33, '12': -30 };
    for (let x = -12; x <= 12; x++) {
      for (let y = fTop[x]; y <= fringe[x]; y++) {
        let c = P.tHair;
        if (y >= -40) c = Math.abs(x) % 3 === 0 ? P.tHairDk : P.tHair;
        if (y === fringe[x]) c = P.tHairDk;
        g.set(x, Y(y), c);
      }
    }
    // wispy tips on the longest locks
    for (const [x, y] of [[-12, -29], [-11, -32], [-10, -37], [12, -29], [11, -32], [10, -37]]) g.set(x, Y(y), P.tHairDk);
    // hair highlights + shadows
    for (const [x, y] of [[-8, -54], [-7, -56], [-6, -57], [-5, -57], [-4, -57], [-4, -56], [-3, -56], [-2, -57], [-6, -55], [-5, -56], [-3, -55], [-1, -55], [1, -56], [2, -57], [3, -57], [4, -56], [5, -55], [6, -54], [-7, -48], [-6, -49], [-8, -46], [7, -49], [8, -47], [9, -46], [-4, -53], [2, -53],
      [-10, -36], [-10, -34], [-11, -32], [-9, -40], [-9, -38], [10, -36], [10, -34], [11, -32], [9, -40], [9, -38]]) {
      if (g.get(x, Y(y)) === P.tHair) g.set(x, Y(y), P.tHairHi);
    }
    for (const [x, y] of [[0, -57], [0, -56], [0, -55], [0, -54], [0, -53], [0, -52], [0, -51], [-1, -52], [1, -52], [6, -51], [7, -51], [8, -50], [9, -49], [10, -47], [-9, -47], [-8, -48],
      [-9, -35], [-10, -31], [9, -35], [10, -31], [-12, -33], [12, -33]]) {
      if (g.get(x, Y(y)) === P.tHair || g.get(x, Y(y)) === P.tHairHi) g.set(x, Y(y), P.tHairDk);
    }
  }

  // ================================================================ FOUNDING TITAN
  // Tall skeletal Titan: pale bone skin, very long dark hair, exposed dark
  // ribcage with pale rib bars, glowing gold eyes and bone spikes fanning out
  // behind the shoulders.
  function drawFoundingTitan(g, pose) {
    const ph = pose.phase || 0, b = pose.bob || 0;
    const Y = y => y + b;
    const sk = P.fSkin, hi = P.fSkinHi, sh = P.fSkinSh, dk = P.fSkinDk;
    const armOff = ph;
    const L = (x0, x1, y0, y1, base, hi, sh) => fillLimb(g, x0, x1, Y(y0), Y(y1), base, hi, sh);

    // bone spikes radiating from the back (behind everything)
    function bone(x0, y0, x1, y1) {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let i = 0; i <= n; i++) {
        const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n);
        g.set(x, Y(y), P.fRib);
        g.set(x, Y(y + 1), P.fRibSh);
        if (i % 4 === 1 && y - 1 >= -59) g.set(x, Y(y - 1), P.fRibHi);
      }
    }
    const tw = ph;
    bone(-16, -41, -23 - tw, -51 - tw);
    bone(-17, -38, -25 - tw, -43 - tw);
    bone(-16, -34, -23 - tw, -35);
    bone(16, -41, 23 + tw, -51 - tw);
    bone(17, -38, 25 + tw, -43 - tw);
    bone(16, -34, 23 + tw, -35);

    // long back hair mass
    const backHW = { '-58': 5, '-57': 7, '-56': 8, '-55': 9, '-54': 10, '-53': 10, '-52': 10, '-51': 10, '-50': 11, '-49': 11, '-48': 11, '-47': 12, '-46': 12, '-45': 12, '-44': 12, '-43': 12, '-42': 12, '-41': 12, '-40': 12, '-39': 12, '-38': 12, '-37': 12, '-36': 12, '-35': 12, '-34': 12 };
    for (let y = -58; y <= -34; y++) {
      const w = backHW[y];
      for (let x = -w; x <= w; x++) g.set(x, Y(y), y <= -54 ? P.fHair : P.fHairDk);
    }
    // long ragged strands falling over the shoulders
    for (let x = -15; x <= 15; x++) {
      const ax = Math.abs(x);
      let bot = -34;
      if (ax >= 8) bot = [-34, -31, -32, -29, -25, -27, -24, -27][Math.min(7, ax - 8)];
      if (x < 0) bot -= 1;
      if (ph && ax >= 9) bot += (ax % 2 === 0 ? 1 : -1);
      bot = Math.max(-31, bot);
      for (let y = -34; y <= bot; y++) {
        let c = (ax >= 13) ? P.fHair : P.fHairDk;
        if (y === bot) c = P.fHairDk;
        if (y <= -32 && ax >= 9 && ax <= 12) c = P.fHair;
        g.set(x, Y(y), c);
      }
    }

    // long thin legs with knobbly knees
    for (const s of [-1, 1]) {
      const tx0 = s < 0 ? -8 : 4, tx1 = s < 0 ? -4 : 8;
      L(tx0, tx1, -21, -12, sk, hi, sh);
      g.hline(tx0, tx1, Y(-12), sh);
      g.set(s * 9, Y(-12), hi); g.set(s * 9, Y(-11), sh);
      const cx0 = s < 0 ? -7 : 4, cx1 = s < 0 ? -4 : 7;
      L(cx0, cx1, -11, -3, sk, hi, sh);
      const fx0 = s < 0 ? -12 : 4, fx1 = s < 0 ? -4 : 12;
      for (let y = -2; y <= -1; y++) for (let x = fx0; x <= fx1; x++) {
        let c = y === -1 ? sh : sk;
        if (x === fx0) c = hi;
        if (y === -2 && (x === fx0 + 2 || x === fx0 + 4 || x === fx0 + 6)) c = sh;
        g.set(x, Y(y), c);
      }
    }
    // pelvis: dark core with pale hip bones
    g.rect(-9, Y(-20), 9, Y(-18), P.fMuscleDk);
    for (const s of [-1, 1]) for (let x = 6; x <= 9; x++) {
      g.set(s * x, Y(-19), P.fRibSh); g.set(s * x, Y(-18), P.fMuscle);
    }

    // torso silhouette: pale border around the exposed ribcage
    const torso = { '-40': 13, '-39': 14, '-38': 14, '-37': 14, '-36': 14, '-35': 13, '-34': 13, '-33': 12, '-32': 12, '-31': 11, '-30': 11, '-29': 10, '-28': 10, '-27': 10, '-26': 9, '-25': 9, '-24': 9, '-23': 8, '-22': 8, '-21': 8 };
    for (let y = -40; y <= -21; y++) {
      const w = torso[y];
      for (let x = -w; x <= w; x++) {
        let c = sk;
        if (x === -w) c = hi;
        else if (x >= w - 1) c = sh;
        if (y === -21) c = dk;
        g.set(x, Y(y), c);
      }
    }
    const ribWin = {};
    for (let y = -38; y <= -22; y++) {
      const w = Math.min(8, torso[y] - 4);
      ribWin[y] = w;
      for (let x = -w; x <= w; x++) g.set(x, Y(y), P.fMuscle);
    }
    // rib bars with curved ends + shadows underneath
    for (const ry of [-36, -33, -30, -27, -24]) {
      const w = ribWin[ry];
      g.hline(-w, w, Y(ry), P.fRib);
      for (let x = -w; x <= w; x += 4) g.set(x + 1, Y(ry), P.fRibSh);
      g.set(-w - 1, Y(ry - 1), P.fRibSh); g.set(w + 1, Y(ry - 1), P.fRibSh);
      g.set(-w, Y(ry - 1), P.fRib); g.set(w, Y(ry - 1), P.fRib);
      if (ry + 1 <= -22) g.hline(-ribWin[ry + 1], ribWin[ry + 1], Y(ry + 1), P.fMuscleDk);
    }
    // sternum
    g.vline(0, Y(-38), Y(-22), P.fRibHi);
    g.set(-1, Y(-38), P.fRib); g.set(1, Y(-38), P.fRib);
    g.hline(-9, -4, Y(-39), hi); g.hline(4, 9, Y(-39), hi);

    // bony shoulder caps
    for (const s of [-1, 1]) {
      const sx0 = s < 0 ? -15 : 11, sx1 = s < 0 ? -11 : 15;
      L(sx0, sx1, -40, -35, sk, hi, sh);
      g.hline(sx0 + 1, sx1 - 1, Y(-40), hi);
      g.set(s * 12, Y(-36), sh); g.set(s * 13, Y(-36), sh);
    }

    // neck
    g.rect(-2, Y(-42), 2, Y(-39), sk);
    g.vline(-2, Y(-42), Y(-39), hi); g.vline(2, Y(-42), Y(-39), sh);

    // long thin arms + clawed hands
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? -18 - armOff : 14 + armOff;
      const x1 = s < 0 ? -14 - armOff : 18 + armOff;
      L(x0, x1, -37, -27, sk, hi, sh);
      g.hline(x0 + 1, x1 - 1, Y(-27), sh);
      const fx0 = s < 0 ? x0 + 1 : x0, fx1 = s < 0 ? x1 : x1 - 1;
      L(fx0, fx1, -26, -19, sk, hi, sh);
      // palm
      L(x0, x1, -18, -15, sk, hi, sh);
      // three long claws
      for (let i = 0; i < 3; i++) {
        const cx = x0 + i * 2;
        const len = (i === 1 ? -12 : -11) - ((ph && i === 0) ? 1 : 0);
        for (let y = -14; y <= len; y++) g.set(cx, Y(y), P.fSkin);
        g.set(cx, Y(len), sh); g.set(cx + 1, Y(-14), sh);
      }
    }

    // small pale ears
    g.rect(-9, Y(-50), -8, Y(-48), sk); g.set(-9, Y(-50), hi);
    g.rect(8, Y(-50), 9, Y(-48), sk); g.set(9, Y(-50), sh);

    // gaunt long face
    const face = { '-54': 5, '-53': 6, '-52': 7, '-51': 7, '-50': 7, '-49': 7, '-48': 7, '-47': 7, '-46': 8, '-45': 8, '-44': 7, '-43': 6, '-42': 4 };
    for (let y = -54; y <= -42; y++) {
      const w = face[y];
      for (let x = -w; x <= w; x++) {
        let c = sk;
        if (x === w && w >= 5) c = sh;
        if (y === -42) c = sh;
        if (x >= -5 && x <= -2 && (y === -53 || y === -52)) c = hi;
        g.set(x, Y(y), c);
      }
    }
    // sunken cheeks
    for (const s of [-1, 1]) {
      g.set(s * 5, Y(-47), sh); g.set(s * 5, Y(-46), sh); g.set(s * 6, Y(-45), sh);
    }

    // glowing gold eyes: dark sockets, bright gold iris, tiny white-hot core
    for (const s of [-1, 1]) {
      const ox = s < 0 ? -7 : 7, d = s < 0 ? 1 : -1;
      const rows = ['KKKKK', '.GGG.', 'GGHGG', '.GGG.', '.gGg.'];
      const map = { K: P.fHairDk, G: P.fEye, H: P.fEyeHi, g: P.fEyeDk };
      for (let r = 0; r < rows.length; r++) for (let c = 0; c < 5; c++) {
        const ch = rows[r][c];
        if (ch !== '.') g.set(ox + d * c, Y(-51 + r), map[ch]);
      }
    }

    // nose + grim mouth
    g.set(0, Y(-46), dk);
    g.set(-1, Y(-45), sh); g.set(0, Y(-45), dk); g.set(1, Y(-45), sh);
    g.hline(-3, 3, Y(-43), P.fHairDk);
    g.hline(-2, 2, Y(-42), P.fMuscleDk);
    g.set(-3, Y(-42), sh); g.set(3, Y(-42), sh);

    // front hair: arched crown and long side curtains framing the face
    const fTop = [-53, -55, -56, -57, -58, -58, -58, -58, -58, -58, -58, -58, -58, -58, -58, -57, -56, -55, -53];
    const fLine = [-35, -38, -51, -52, -52, -53, -54, -54, -54, -54, -54, -54, -54, -53, -52, -52, -51, -38, -35];
    for (let i = 0; i < 19; i++) {
      const x = -9 + i;
      for (let y = fTop[i]; y <= fLine[i]; y++) g.set(x, Y(y), P.fHair);
    }
    // stray front locks on the shoulders
    for (const s of [-1, 1]) {
      const bx = s < 0 ? -11 : 10;
      for (let y = -36; y <= -29 + (ph ? (s < 0 ? 1 : -1) : 0); y++) g.set(bx + (s < 0 ? 0 : 1), Y(y), P.fHair);
      for (let y = -34; y <= -28; y++) g.set(bx - (s < 0 ? 1 : 0), Y(y), P.fHairDk);
    }
    // hair highlights and shadows
    for (const [x, y] of [[-7, -54], [-6, -56], [-5, -57], [-4, -57], [-3, -57], [-4, -56], [-5, -56], [-2, -56], [-1, -57], [0, -56], [2, -57], [3, -57], [4, -56], [5, -55], [6, -54], [-8, -50], [-8, -47], [-8, -43], [-9, -38], [-9, -36], [8, -49], [8, -45], [8, -41]]) {
      if (g.get(x, Y(y)) === P.fHair) g.set(x, Y(y), P.fHairHi);
    }
    for (const [x, y] of [[0, -57], [0, -56], [0, -55], [0, -54], [-1, -54], [1, -54], [7, -51], [7, -50], [7, -49], [7, -48], [8, -39], [8, -37], [9, -36], [-8, -38], [-9, -37], [-9, -35], [10, -34], [-10, -34]]) {
      if (g.get(x, Y(y)) === P.fHair) g.set(x, Y(y), P.fHairDk);
    }
  }

  // ================================================================ WARHAMMER TITAN
  // Ivory-skinned Titan with a silver crystal crest, crystal shoulder pads
  // and chest core, golden glowing eyes, a toothy grin and a huge crystal
  // war hammer held in its right hand (viewer's right).
  function drawWarhammerTitan(g, pose) {
    const ph = pose.phase || 0, b = pose.bob || 0;
    const Y = y => y + b;
    const dx = -4, X = x => x + dx;
    const sk = P.wSkin, hi = P.wSkinHi, sh = P.wSkinSh, dk = P.wSkinDk;
    const C = P.wCrystal, CH = P.wCrystalHi, CS = P.wCrystalSh;
    const L = (x0, x1, y0, y1, base, h, s) => fillLimb(g, x0 + dx, x1 + dx, Y(y0), Y(y1), base, h, s);

    // ---- crystal war hammer (absolute coords on the right)
    // shaft
    for (let y = -48; y <= -20; y++) {
      g.set(16, Y(y), CS); g.set(17, Y(y), CH); g.set(18, Y(y), C);
    }
    for (const gy of [-35, -27]) { g.set(16, Y(gy), C); g.set(17, Y(gy), CS); g.set(18, Y(gy), CS); }
    // pommel
    g.hline(15, 19, Y(-19), CS); g.set(17, Y(-19), C);
    g.set(16, Y(-20), C); g.set(17, Y(-20), CH); g.set(18, Y(-20), CS);
    g.set(17, Y(-18), CS);
    // hammer head: chunky faceted crystal cross
    const head = [[-57, 15, 21], [-56, 12, 24], [-55, 10, 26], [-54, 10, 26], [-53, 11, 25], [-52, 12, 24], [-51, 14, 22], [-50, 15, 21], [-49, 16, 20], [-48, 16, 18]];
    for (const [y, x0, x1] of head) {
      for (let x = x0; x <= x1; x++) {
        let c = C;
        if (x <= x0 + 2) c = CH;
        else if (x >= x1 - 2) c = CS;
        if (y === -57) c = CH;
        if (y >= -49) c = x <= 16 ? CH : (x >= 18 ? CS : C);
        g.set(x, Y(y), c);
      }
    }
    // facets + cracks
    for (const [x, y, c] of [[13, -55, CH], [14, -54, CS], [12, -53, CS], [17, -55, CS], [16, -53, CH], [18, -53, CS], [22, -55, CS], [23, -54, CS], [20, -52, CH], [15, -51, CS], [11, -54, CH], [25, -54, CS], [19, -50, CH], [17, -50, CS], [11, -55, CS], [24, -55, CH]]) g.set(x, Y(y), c);

    // ---- legs + feet
    for (const s of [-1, 1]) {
      const lx0 = s < 0 ? -9 : 3, lx1 = s < 0 ? -3 : 9;
      L(lx0, lx1, -21, -12, sk, hi, sh);
      g.hline(X(lx0), X(lx1), Y(-12), sh);
      L(s < 0 ? -8 : 4, s < 0 ? -4 : 8, -11, -3, sk, hi, sh);
      g.set(X(s < 0 ? -9 : 9), Y(-12), C); g.set(X(s < 0 ? -9 : 9), Y(-11), CS);
      const fx0 = X(s < 0 ? -12 : 3), fx1 = X(s < 0 ? -3 : 12);
      for (let y = -2; y <= -1; y++) for (let x = fx0; x <= fx1; x++) {
        let c = y === -1 ? sh : sk;
        if (x === fx0) c = hi;
        if (y === -2 && (x - fx0) % 3 === 2) c = sh;
        g.set(x, Y(y), c);
      }
    }
    // pelvis
    g.rect(X(-9), Y(-20), X(9), Y(-18), sk);
    g.vline(X(-9), Y(-20), Y(-18), hi);
    for (let y = -20; y <= -18; y++) { g.set(X(6), Y(y), sh); g.set(X(7), Y(y), sh); g.set(X(8), Y(y), sh); g.set(X(9), Y(y), sh); }
    g.hline(X(-4), X(4), Y(-18), dk);

    // ---- torso: sleek ivory muscles
    const torso = { '-39': 11, '-38': 13, '-37': 14, '-36': 14, '-35': 14, '-34': 13, '-33': 13, '-32': 12, '-31': 12, '-30': 12, '-29': 11, '-28': 11, '-27': 11, '-26': 10, '-25': 10, '-24': 10, '-23': 9, '-22': 9, '-21': 9 };
    for (let y = -39; y <= -21; y++) {
      const w = torso[y];
      for (let lx = -w; lx <= w; lx++) {
        let c = sk;
        if (lx === -w) c = hi;
        else if (lx >= w - 1) c = sh;
        if (y === -21) c = dk;
        g.set(X(lx), Y(y), c);
      }
    }
    g.hline(X(-9), X(-2), Y(-31), sh); g.hline(X(2), X(9), Y(-31), sh);
    g.hline(X(-8), X(-3), Y(-32), hi); g.hline(X(3), X(8), Y(-32), hi);
    g.vline(X(0), Y(-36), Y(-29), sh);
    g.hline(X(-3), X(3), Y(-28), sh); g.hline(X(-3), X(3), Y(-25), sh); g.hline(X(-3), X(3), Y(-22), sh);
    g.vline(X(0), Y(-28), Y(-22), sh);
    g.hline(X(-8), X(8), Y(-37), sh);

    // golden-crystal core on the chest
    for (const [ly, off, cc] of [[-35, 0, C], [-34, -1, C], [-34, 0, CH], [-34, 1, C], [-33, -2, CS], [-33, -1, C], [-33, 0, CH], [-33, 1, C], [-33, 2, CS], [-32, -1, C], [-32, 0, CH], [-32, 1, C], [-31, 0, CS]]) g.set(X(off), Y(ly), cc);

    // ---- arms
    // right arm bent round the hammer shaft
    fillLimb(g, 10, 14, Y(-38), Y(-29), sk, hi, sh);
    fillLimb(g, 12, 17, Y(-30), Y(-26), sk, hi, sh);
    // left arm hanging with clawed fingers
    L(-22, -18, -38, -23, sk, hi, sh);
    g.hline(X(-21), X(-19), Y(-30), sh);
    L(-22, -18, -22, -18, sk, hi, sh);
    g.hline(X(-21), X(-19), Y(-18), dk);
    g.vline(X(-20), Y(-21), Y(-19), sh);
    for (const f of [-22, -20, -18]) {
      const len = f === -20 ? -16 : -17;
      for (let y = -17; y <= len; y++) g.set(X(f), Y(y), y === len ? sh : sk);
    }

    // ---- crystal shoulder pads (over the shoulders)
    const padL = [[-40, -16, -13], [-39, -18, -12], [-38, -18, -12], [-37, -17, -12], [-36, -16, -13]];
    const padR = [[-40, 13, 16], [-39, 12, 18], [-38, 12, 18], [-37, 12, 17], [-36, 13, 16]];
    for (const rows of [padL, padR]) for (const [y, x0, x1] of rows) {
      for (let lx = x0; lx <= x1; lx++) {
        let c = C;
        if (lx <= x0 + 1) c = CH;
        else if (lx >= x1 - 1) c = CS;
        if (y === -40) c = lx === x0 ? CH : C;
        g.set(X(lx), Y(y), c);
      }
    }
    // pad facet glints
    for (const [lx, y, c] of [[-17, -39, CS], [-14, -38, CH], [-16, -37, CS], [14, -39, CH], [16, -38, CS], [15, -37, CH]]) g.set(X(lx), Y(y), c);

    // ---- silver crystal hair/helmet mass behind the face
    const back = { '-57': 3, '-56': 5, '-55': 6, '-54': 7, '-53': 8, '-52': 9, '-51': 9, '-50': 9, '-49': 9, '-48': 9, '-47': 9, '-46': 9, '-45': 9, '-44': 9, '-43': 9, '-42': 8, '-41': 8, '-40': 7, '-39': 7, '-38': 6, '-37': 6, '-36': 5, '-35': 5, '-34': 4 };
    for (let y = -57; y <= -34; y++) {
      const w = back[y];
      for (let lx = -w; lx <= w; lx++) {
        let c = P.wHair;
        if (lx <= -w + 1) c = hi;
        else if (lx >= w - 1) c = P.wHairSh;
        g.set(X(lx), Y(y), c);
      }
    }
    // crystal ear fins
    for (const s of [-1, 1]) {
      g.set(X(s * 10), Y(-51), s < 0 ? CH : C);
      g.set(X(s * 11), Y(-52), s < 0 ? CH : CS);
      g.set(X(s * 10), Y(-50), s < 0 ? C : CS);
      g.set(X(s * 10), Y(-49), s < 0 ? C : CS);
      g.set(X(s * 11), Y(-50), s < 0 ? CS : C);
    }

    // ---- face: pale, sleek and slightly angular
    const face = { '-53': 5, '-52': 6, '-51': 7, '-50': 8, '-49': 8, '-48': 8, '-47': 8, '-46': 8, '-45': 8, '-44': 8, '-43': 7, '-42': 6, '-41': 4 };
    for (let y = -53; y <= -41; y++) {
      const w = face[y];
      for (let lx = -w; lx <= w; lx++) {
        let c = sk;
        if (lx === w && w >= 5) c = sh;
        if (y === -41) c = sh;
        if (lx >= -5 && lx <= -3 && (y === -52 || y === -51)) c = hi;
        if (lx >= 4 && lx <= w - 1 && y >= -46 && y <= -43) c = sh;
        g.set(X(lx), Y(y), c);
      }
    }

    // angled silver brows
    for (const s of [-1, 1]) {
      for (const [lx, y] of [[7, -52], [6, -52], [5, -51], [4, -51], [3, -50]]) g.set(X(s * lx), Y(y), P.wHairSh);
      g.set(X(s * 7), Y(-51), P.wHairSh); g.set(X(s * 6), Y(-51), P.wHairSh);
    }

    // glowing gold eyes (5 wide x 4 tall), mirrored
    for (const s of [-1, 1]) {
      const ox = s < 0 ? -7 : 7, d = s < 0 ? 1 : -1;
      const rows = ['.GGG.', 'GGHGG', 'GGGGG', '.gGg.'];
      const map = { G: P.wGlow, H: P.wGlowHi, g: P.wGlowDk };
      for (let r = 0; r < rows.length; r++) for (let c = 0; c < 5; c++) {
        const ch = rows[r][c];
        if (ch !== '.') g.set(X(ox + d * c), Y(-50 + r), map[ch]);
      }
    }

    // nose
    g.set(X(0), Y(-46), sh); g.set(X(0), Y(-45), dk);
    g.set(X(-1), Y(-45), sh); g.set(X(1), Y(-45), sh);

    // wide toothy grin: dark lips, two-pixel ice teeth with gaps
    g.hline(X(-6), X(6), Y(-44), P.wMouth);
    for (let lx = -5; lx <= 5; lx++) g.set(X(lx), Y(-43), ((lx + 5) % 3 === 2) ? P.wMouth : P.wSkinHi);
    g.hline(X(-4), X(4), Y(-42), P.wMouth);
    g.hline(X(-2), X(2), Y(-42), P.wGlowDk);
    g.hline(X(-4), X(4), Y(-41), sh);

    // ---- front silver hair / crystal crown
    const fTop = [-52, -54, -55, -56, -57, -57, -57, -57, -57, -57, -57, -57, -57, -57, -57, -57, -56, -55, -54];
    const fLine = [-34, -38, -50, -52, -53, -54, -54, -54, -54, -54, -54, -54, -54, -54, -54, -53, -52, -50, -38];
    for (let i = 0; i < 19; i++) {
      const lx = -9 + i;
      for (let y = fTop[i]; y <= fLine[i]; y++) {
        let c = P.wHair;
        if (lx >= 5) c = P.wHairSh;
        g.set(X(lx), Y(y), c);
      }
    }
    // crystal crown crest on top
    g.set(X(-1), Y(-58), CH); g.set(X(0), Y(-58), hi); g.set(X(1), Y(-58), C);
    g.set(X(0), Y(-59), CH);
    for (const [lx, y, c] of [[-7, -53, CH], [-6, -55, hi], [-5, -56, hi], [-4, -56, hi], [-3, -56, CH], [-2, -55, hi], [2, -56, hi], [3, -56, hi], [4, -55, hi], [5, -54, P.wHairSh], [-8, -44, CH], [-8, -42, hi], [-8, -40, hi], [-9, -37, CH], [-9, -35, hi], [8, -45, P.wHairSh], [8, -43, P.wHairSh], [8, -41, P.wHairSh], [9, -37, P.wHairSh], [9, -35, P.wHairSh]]) {
      if (g.get(X(lx), Y(y)) === P.wHair || g.get(X(lx), Y(y)) === P.wHairSh) g.set(X(lx), Y(y), c);
    }
    for (const [lx, y, c] of [[0, -57, P.wHairSh], [0, -56, P.wHairSh], [0, -55, P.wHairSh], [-1, -55, CH], [1, -55, CH], [7, -51, P.wHairSh], [7, -50, P.wHairSh], [7, -49, P.wHairSh], [-8, -38, P.wHairSh], [8, -38, P.wHairSh]]) {
      const cur = g.get(X(lx), Y(y));
      if (cur === P.wHair || cur === P.wHairSh) g.set(X(lx), Y(y), c);
    }

    // ---- right hand gripping the hammer shaft (in front of the shaft)
    fillLimb(g, 14, 18, Y(-29), Y(-25), sk, hi, sh);
    g.hline(14, 18, Y(-28), sh);
    g.hline(14, 18, Y(-26), sh);
    g.set(15, Y(-27), hi); g.set(17, Y(-27), sh);
  }

  window.PET_TITAN_ART = {
    drawTitan: function (g, pose) {
      if (pose.titan === 'founding') drawFoundingTitan(g, pose);
      else if (pose.titan === 'warhammer') drawWarhammerTitan(g, pose);
      else drawAttackTitan(g, pose);
    }
  };
})();
