/* home.js: math background, physical TONMAN letters, umbrella minesweeper */
{
  const T = window.T;
  const bg = document.getElementById('bg'), bgx = bg.getContext('2d');
  const lc = document.getElementById('letters'), lx = lc.getContext('2d');
  let W = 0, H = 0, DPR = 1, active = true, raf = 0;
  const C = { red: '#e3263b', sky: '#57c4f2', yel: '#ffd23f', ink: '#1d2a5c', pink: '#ff8fc6' };

  function size() {
    DPR = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    for (const c of [bg, lc]) { c.width = W * DPR; c.height = H * DPR; }
  }
  addEventListener('resize', size); size();

  /* ---------- background: graph paper + dot lens + ripples + rose curves ---------- */
  const mouse = { x: -999, y: -999 };
  const ripples = [], roses = [], sparks = [];
  const SP = 36;
  let collage = null, clouds = null, grainPat = null;
  function drawBg(now) {
    const t = now / 1000;
    bgx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const MW = Math.ceil(W * 1.16), MH = Math.ceil(H * 1.16);
    if (!collage || collage.width !== MW || collage.height !== MH) { collage = T.collage(MW, MH, 1); clouds = null; }
    const am = T.reduced ? 0 : 1;
    bgx.drawImage(collage, Math.round(-(MW - W) / 2 * (1 + am * Math.sin(t * .045))), Math.round(-(MH - H) / 2 * (1 + am * Math.sin(t * .031 + 1.3))));
    if (am) {                                       // boiling grain + a slow scan band, like a photocopier
      const f = Math.floor(t * 10);
      bgx.save(); bgx.globalCompositeOperation = 'multiply'; bgx.globalAlpha = .7;
      bgx.translate((f * 53) % 192 - 192, (f * 97) % 192 - 192);
      bgx.fillStyle = grainPat || (grainPat = bgx.createPattern(T.grain, 'repeat')); bgx.fillRect(0, 0, W + 384, H + 384);
      bgx.restore();
      const by = ((t * 40) % (H + 200)) - 100;
      bgx.fillStyle = 'rgba(255,255,255,.16)'; bgx.fillRect(0, by, W, 60);
      bgx.fillStyle = 'rgba(35,64,255,.05)'; bgx.fillRect(0, by + 60, W, 3);
    }
    if (!clouds) {
      const r = T.rng(12), tone = { fill: '#fbf8f2', dot: '#9fb6e0', mis: '#ec7f9e', line: '#2b3a86' };
      clouds = [0, 1, 2, 3].map(i => { const cw = Math.max(W, 700) * (.16 + r() * .1); return { spr: T.cloudSprite(T.cloudShape(r, i % 2 === 0), cw, tone), x: r(), y: .04 + r() * .5, sp: 4 + r() * 6 }; });
    }
    for (const c of clouds) {
      const span = W + c.spr.width, x = ((c.x * span + t * c.sp) % span) - c.spr.width;
      bgx.drawImage(c.spr, Math.round(x), Math.round(c.y * H));
    }
    // dots pushed by the pointer lens and by expanding ripples
    for (let i = ripples.length - 1; i >= 0; i--) if (t - ripples[i].t0 > 3) ripples.splice(i, 1);
    const idle = T.reduced ? 0 : 1;
    for (let y = SP, r = 0; y < H; y += SP, r++) for (let x = SP, c = 0; x < W; x += SP, c++) {
      let dx = x - mouse.x, dy = y - mouse.y, d = Math.hypot(dx, dy) || 1;
      let push = 24 * Math.exp(-(d * d) / (2 * 110 * 110));
      let px = dx / d * push, py = dy / d * push;
      for (const R of ripples) {
        const ex = x - R.x, ey = y - R.y, dd = Math.hypot(ex, ey) || 1, age = t - R.t0, rad = 420 * age;
        const a = 18 * Math.exp(-(((dd - rad) / 42) ** 2)) * Math.exp(-age * 1.1);
        px += ex / dd * a; py += ey / dd * a; push += a;
      }
      const wob = idle * 2 * Math.sin(t * 1.3 + c * .45 + r * .3);
      const m = push + Math.abs(wob);
      bgx.fillStyle = m < 4 ? '#7b8296' : ((r + c) % 2 ? '#3b7ae0' : C.red);
      bgx.globalAlpha = m < 4 ? .35 : .85;
      const s = 1.1 + Math.min(m, 30) * .1;
      bgx.fillRect(x + px - s, y + py + wob - s, s * 2, s * 2);
    }
    bgx.globalAlpha = 1;
    // rose curves r = R cos(kθ), drawn growing then fading
    for (let i = roses.length - 1; i >= 0; i--) {
      const o = roses[i], age = t - o.t0;
      if (age > 2.4) { roses.splice(i, 1); continue; }
      const p = Math.min(1, age / .8), alpha = age < 1.2 ? 1 : 1 - (age - 1.2) / 1.2;
      const R = o.R * (1 + age * .15), steps = 220, end = Math.PI * 2 * p;
      bgx.beginPath();
      for (let j = 0; j <= steps; j++) {
        const th = end * j / steps + o.rot, rr = R * Math.cos(o.k * th);
        const X = o.x + rr * Math.cos(th), Y = o.y + rr * Math.sin(th);
        j ? bgx.lineTo(X, Y) : bgx.moveTo(X, Y);
      }
      bgx.globalAlpha = alpha; bgx.lineJoin = 'round';
      bgx.strokeStyle = o.col; bgx.lineWidth = 1.5; bgx.stroke();
    }
    // pixel sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i], age = t - s.t0;
      if (age > 1) { sparks.splice(i, 1); continue; }
      bgx.globalAlpha = 1 - age; bgx.fillStyle = s.col;
      bgx.fillRect(Math.round(s.x + s.vx * age), Math.round(s.y + s.vy * age + 120 * age * age), 6, 6);
    }
    bgx.globalAlpha = 1;
  }
  function burst(x, y) {
    const t = performance.now() / 1000, cols = ['#3b7ae0', '#1d2a5c', C.red, '#8fb0ff'];
    ripples.push({ x, y, t0: t });
    if (ripples.length > 6) ripples.shift();
    roses.push({ x, y, t0: t, k: [2, 3, 4, 5, 6, 7][Math.floor(Math.random() * 6)], R: 50 + Math.random() * 70, rot: Math.random() * 6.28, col: cols[roses.length % 3] });
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; sparks.push({ x, y, t0: t, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, col: cols[i % 4] }); }
  }

  /* ---------- TONMAN letters with circle physics in page coordinates ---------- */
  const WORD = 'tonmanstuff', COLS = [C.red, C.sky, C.yel, '#ff8fc6'];
  let bodies = [], grab = null;
  function letterR() { return T.clamp(Math.min(760, innerWidth - 24) / 26.5, 12, 30); }
  function spawn() {
    const r = letterR(), cx = innerWidth / 2, sw = Math.min(760, innerWidth - 24), step = r * 2.12;
    bodies = [...WORD].map((ch, i) => ({
      ch, r, col: COLS[i % COLS.length], x: cx + (i - 5.45 + (i > 5 ? .9 : 0)) * step,
      y: -r - 40 - (i % 2) * 6, vx: 0, vy: 0, a: (Math.random() - .5) * .4, w: 0
    }));
  }
  function obstacles() {
    const out = [];
    for (const el of document.querySelectorAll('#home .solid')) {
      const b = el.getBoundingClientRect();
      out.push({ l: b.left + scrollX, t: b.top + scrollY, r: b.right + scrollX, b: b.bottom + scrollY });
    }
    return out;
  }
  const G = 2000, E = .35;
  function collideBox(o, n_x, n_y, depth) {
    o.x += n_x * depth; o.y += n_y * depth;
    const vn = o.vx * n_x + o.vy * n_y;
    if (vn < 0) { o.vx -= (1 + E) * vn * n_x; o.vy -= (1 + E) * vn * n_y; }
    const tx = -n_y, ty = n_x, vt = o.vx * tx + o.vy * ty;
    o.vx -= tx * vt * .04; o.vy -= ty * vt * .04;
    o.w = T.lerp(o.w, vt / o.r, .08);
  }
  function step(dt) {
    const obs = obstacles();
    const floor = Math.max(document.documentElement.scrollHeight, innerHeight), wallR = document.documentElement.clientWidth;
    for (const o of bodies) {
      if (o === grab) {
        const vx = (grab.gx - o.x) * 22, vy = (grab.gy - o.y) * 22;
        o.vx = vx; o.vy = vy; o.w *= .9;
      } else {
        o.vy += G * dt; o.vx *= .999;
        const an = Math.atan2(Math.sin(o.a), Math.cos(o.a));   // weeble: letters right themselves so the word stays readable
        o.w += (-an * 16 - o.w * 3.5) * dt;
      }
      o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.w * dt;
    }
    for (let it = 0; it < 3; it++) {
      for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
        const A = bodies[i], B = bodies[j];
        let dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy);
        const min = A.r + B.r;
        if (d >= min || d === 0) continue;
        const nx = dx / d, ny = dy / d, ov = min - d;
        const ia = A === grab ? 0 : 1, ib = B === grab ? 0 : 1, s = ia + ib || 1;
        A.x -= nx * ov * ia / s; A.y -= ny * ov * ia / s; B.x += nx * ov * ib / s; B.y += ny * ov * ib / s;
        const vn = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny;
        if (vn < 0) {
          const jv = -(1 + E) * vn / s;
          A.vx -= jv * nx * ia; A.vy -= jv * ny * ia; B.vx += jv * nx * ib; B.vy += jv * ny * ib;
          const vt = (B.vx - A.vx) * -ny + (B.vy - A.vy) * nx;
          A.w += vt / A.r * .15 * ia; B.w -= vt / B.r * .15 * ib;
        }
      }
      for (const o of bodies) {
        if (o === grab) continue;
        for (const b of obs) {
          const qx = T.clamp(o.x, b.l, b.r), qy = T.clamp(o.y, b.t, b.b);
          let dx = o.x - qx, dy = o.y - qy, d = Math.hypot(dx, dy);
          if (d >= o.r) continue;
          if (d === 0) {               // centre inside the box: push out through the nearest side
            const opts = [[o.x - b.l, -1, 0], [b.r - o.x, 1, 0], [o.y - b.t, 0, -1], [b.b - o.y, 0, 1]].sort((p, q) => p[0] - q[0])[0];
            collideBox(o, opts[1], opts[2], opts[0] + o.r);
          } else collideBox(o, dx / d, dy / d, o.r - d);
        }
        if (o.y + o.r > floor) collideBox(o, 0, -1, o.y + o.r - floor);
        if (o.x - o.r < 0) collideBox(o, 1, 0, o.r - o.x);
        if (o.x + o.r > wallR) collideBox(o, -1, 0, o.x + o.r - wallR);
      }
    }
  }
  function drawLetters() {
    lx.setTransform(DPR, 0, 0, DPR, 0, 0);
    lx.clearRect(0, 0, W, H);
    lx.translate(-scrollX, -scrollY);
    for (const o of bodies) {
      if (o.y + o.r < scrollY - 40 || o.y - o.r > scrollY + H + 40) continue;
      const s = o.r * 2.5;
      lx.save(); lx.translate(o.x, o.y); lx.rotate(o.a);
      lx.font = `${s}px "Mochiy Pop One", "Arial Rounded MT Bold", sans-serif`;
      lx.textAlign = 'center'; lx.textBaseline = 'middle'; lx.lineJoin = 'round';
      const y0 = s * .06;
      lx.strokeStyle = '#1d2a5c55'; lx.lineWidth = s * .24; lx.strokeText(o.ch, s * .07, y0 + s * .09);
      lx.strokeStyle = C.ink; lx.lineWidth = s * .24; lx.strokeText(o.ch, 0, y0);
      lx.strokeStyle = '#fff'; lx.lineWidth = s * .13; lx.strokeText(o.ch, 0, y0);
      const g = lx.createLinearGradient(0, -s / 2, 0, s / 2);
      g.addColorStop(0, '#fff'); g.addColorStop(.28, o.col); g.addColorStop(1, o.col);
      lx.fillStyle = g; lx.fillText(o.ch, 0, y0);
      lx.restore();
    }
  }
  function pagePt(e) { return { x: e.clientX + scrollX, y: e.clientY + scrollY }; }
  function hit(p) { for (let i = bodies.length - 1; i >= 0; i--) { const o = bodies[i]; if (Math.hypot(p.x - o.x, p.y - o.y) < o.r * 1.1) return o; } return null; }
  addEventListener('pointerdown', e => {
    if (!active) return;
    const p = pagePt(e), o = hit(p);
    if (o) { grab = o; o.gx = p.x; o.gy = p.y; e.preventDefault(); document.body.style.cursor = 'grabbing'; return; }
    if (!e.target.closest('.solid, a, button, input, .stk')) burst(e.clientX, e.clientY);
  }, true);
  addEventListener('pointermove', e => {
    if (!active) return;
    mouse.x = e.clientX; mouse.y = e.clientY;
    const p = pagePt(e);
    if (grab) { grab.gx = p.x; grab.gy = p.y; }
    else if (e.pointerType === 'mouse') document.body.style.cursor = hit(p) ? 'grab' : '';
  });
  const release = () => {
    if (!grab) return;
    grab.vx = T.clamp(grab.vx, -2600, 2600); grab.vy = T.clamp(grab.vy, -2600, 2600);
    grab = null; document.body.style.cursor = '';
  };
  addEventListener('pointerup', release); addEventListener('pointercancel', release);
  addEventListener('touchstart', e => { if (active && e.touches.length === 1) { const t = e.touches[0]; if (hit({ x: t.clientX + scrollX, y: t.clientY + scrollY })) e.preventDefault(); } }, { passive: false });
  addEventListener('touchmove', e => { if (grab) e.preventDefault(); }, { passive: false });
  addEventListener('pointerleave', () => { mouse.x = mouse.y = -999; });

  let last = 0, acc = 0;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
    acc += dt;
    while (acc > 1 / 120) { step(1 / 120); acc -= 1 / 120; }
    drawBg(now); drawLetters();
  }
  T.views.home = on => {
    active = on;
    cancelAnimationFrame(raf);
    if (on) { last = 0; raf = requestAnimationFrame(loop); }
  };
  addEventListener('resize', () => { const r = letterR(); for (const o of bodies) o.r = r; });

  /* ---------- minesweeper on the umbrella silhouette ---------- */
  const MS = { cols: 10, rows: 10 };
  const board = document.getElementById('msBoard'), face = document.getElementById('msFace');
  const ledL = document.getElementById('msLeft'), ledT = document.getElementById('msTime'), flagBtn = document.getElementById('msFlag');
  let on = [], mine = [], open = [], flag = [], cnt = [], cells = [], state = 'idle', mines = 0, timer = 0, t0 = 0, flagMode = false;
  const led = n => String(T.clamp(n, -99, 999)).padStart(3, '0');
  function nb(i) {
    const x = i % MS.cols, y = Math.floor(i / MS.cols), out = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const X = x + dx, Y = y + dy;
      if (X >= 0 && Y >= 0 && X < MS.cols && Y < MS.rows && on[Y * MS.cols + X]) out.push(Y * MS.cols + X);
    }
    return out;
  }
  function fit() {
    const avail = board.parentElement.parentElement.clientWidth - 28 - 22 - 6 - 6;
    board.style.setProperty('--cs', T.clamp(Math.floor(avail / MS.cols), 18, 28) + 'px');
  }
  function newGame() {
    const n = on.length;
    mine = new Array(n).fill(0); open = new Array(n).fill(0); flag = new Array(n).fill(0); cnt = new Array(n).fill(0);
    mines = 14;
    state = 'idle'; clearInterval(timer); ledT.textContent = '000'; face.textContent = '(^_^)';
    board.style.gridTemplateColumns = `repeat(${MS.cols}, var(--cs))`;
    board.innerHTML = '';
    cells = on.map((v, i) => {
      const el = document.createElement(v ? 'button' : 'span');
      el.className = v ? 'c h' : 'c x';
      if (v) { el.type = 'button'; el.dataset.i = i; el.setAttribute('aria-label', 'hidden'); }
      board.appendChild(el); return el;
    });
    paint(); fit();
  }
  function plant(safe) {
    const ban = new Set([safe, ...nb(safe)]), pool = [];
    on.forEach((v, i) => { if (v && !ban.has(i)) pool.push(i); });
    for (let k = 0; k < mines && pool.length; k++) { const j = Math.floor(Math.random() * pool.length); mine[pool.splice(j, 1)[0]] = 1; }
    on.forEach((v, i) => { if (v) cnt[i] = nb(i).filter(j => mine[j]).length; });
  }
  function paint() {
    let f = 0;
    cells.forEach((el, i) => {
      if (!on[i]) return;
      if (flag[i]) f++;
      if (open[i]) {
        el.className = 'c o' + (mine[i] ? ' m' : '') + (cnt[i] && !mine[i] ? ' n' + cnt[i] : '');
        el.textContent = mine[i] ? '✹' : (cnt[i] || '');
        el.setAttribute('aria-label', mine[i] ? 'mine' : String(cnt[i]));
      } else {
        el.className = 'c h';
        el.textContent = flag[i] ? '⚑' : (state === 'lost' && mine[i] ? '✹' : '');
        el.style.color = flag[i] ? C.red : '';
        el.setAttribute('aria-label', flag[i] ? 'flag' : 'hidden');
      }
    });
    ledL.textContent = led(mines - f);
  }
  function reveal(i) {
    if (state === 'lost' || state === 'won' || open[i] || flag[i]) return;
    if (state === 'idle') {
      plant(i); state = 'play'; t0 = Date.now();
      timer = setInterval(() => { ledT.textContent = led(Math.floor((Date.now() - t0) / 1000)); }, 250);
    }
    if (mine[i]) {
      state = 'lost'; clearInterval(timer); face.textContent = '(x_x)';
      on.forEach((v, j) => { if (v && mine[j] && !flag[j]) open[j] = 1; });
      paint(); return;
    }
    const q = [i];
    while (q.length) {
      const j = q.pop();
      if (open[j] || flag[j]) continue;
      open[j] = 1;
      if (!cnt[j]) for (const k of nb(j)) if (!open[k]) q.push(k);
    }
    if (on.every((v, j) => !v || mine[j] || open[j])) {
      state = 'won'; clearInterval(timer); face.textContent = '(^o^)v';
      on.forEach((v, j) => { if (v && mine[j]) flag[j] = 1; });
    }
    paint();
  }
  function toggleFlag(i) {
    if (state === 'lost' || state === 'won' || open[i]) return;
    flag[i] = flag[i] ? 0 : 1; paint();
  }
  let press = 0, longDone = false;
  board.addEventListener('pointerdown', e => {
    const el = e.target.closest('.c.h'); if (!el) return;
    if (state === 'idle' || state === 'play') face.textContent = '(o_o)';
    longDone = false; clearTimeout(press);
    if (e.pointerType !== 'mouse') press = setTimeout(() => { longDone = true; toggleFlag(+el.dataset.i); if (navigator.vibrate) navigator.vibrate(15); }, 380);
  });
  const unpress = () => { clearTimeout(press); if (state === 'idle' || state === 'play') face.textContent = '(^_^)'; };
  board.addEventListener('pointerup', unpress); board.addEventListener('pointerleave', unpress); board.addEventListener('pointercancel', unpress);
  board.addEventListener('click', e => {
    const el = e.target.closest('.c.h'); if (!el) return;
    if (longDone) { longDone = false; return; }
    const i = +el.dataset.i;
    flagMode ? toggleFlag(i) : reveal(i);
  });
  board.addEventListener('contextmenu', e => { const el = e.target.closest('.c'); e.preventDefault(); if (el && el.dataset.i) toggleFlag(+el.dataset.i); });
  face.addEventListener('click', newGame);
  flagBtn.addEventListener('click', () => { flagMode = !flagMode; flagBtn.setAttribute('aria-pressed', String(flagMode)); });
  addEventListener('resize', fit);

  on = new Array(MS.cols * MS.rows).fill(1); newGame();
  Promise.race([T.fonts, new Promise(r => setTimeout(r, 1500))]).then(spawn);
}
