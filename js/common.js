/* common.js: shared math helpers, assets and the hash router */
window.T = (function () {
  const T = {};
  T.rng = function (seed) {           // mulberry32
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  T.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  T.lerp = (a, b, k) => a + (b - a) * k;
  T.ease = {
    io: k => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
    out: k => 1 - Math.pow(1 - k, 3),
    back: k => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); }
  };
  // smooth value noise in 3D (x, y, time)
  const P = new Uint8Array(512);
  (function () { const r = T.rng(7), p = []; for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    for (let i = 0; i < 512; i++) P[i] = p[i & 255]; })();
  const fade = t => t * t * (3 - 2 * t);
  const h = (x, y, z) => P[(P[(P[x & 255] + y) & 255] + z) & 255] / 255;
  T.noise = function (x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = fade(x - xi), yf = fade(y - yi), zf = fade(z - zi);
    const L = T.lerp;
    return L(L(L(h(xi, yi, zi), h(xi + 1, yi, zi), xf), L(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), xf), yf),
             L(L(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), xf), L(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), xf), yf), zf);
  };
  T.fbm = (x, y, z) => .55 * T.noise(x, y, z) + .3 * T.noise(2.1 * x, 2.1 * y, z * 1.3) + .15 * T.noise(4.3 * x, 4.3 * y, z * 1.7);
  T.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  T.umbrella = new Image();
  T.umbrellaReady = new Promise(res => { T.umbrella.onload = res; T.umbrella.onerror = res; });
  T.umbrella.src = 'assets/umbrella.png';
  T.fonts = (document.fonts ? Promise.all([
    document.fonts.load('40px "Mochiy Pop One"'),
    document.fonts.load('20px "DotGothic16"')
  ]).catch(() => {}) : Promise.resolve());

  // ascii cloud ramp, shared by the tile and the editor background
  T.RAMP = ' .,:;-=+*o#%@';
  T.asciiRow = function (cols, row, rows, t, sx) {
    let s = '';
    for (let c = 0; c < cols; c++) {
      const n = T.fbm(c * sx + t * .25, row * sx * 1.9, t * .08);
      const v = T.clamp((n - .45) * 3.2 - row / rows * .25, 0, .999);
      s += T.RAMP[Math.floor(v * T.RAMP.length)];
    }
    return s;
  };

  // film grain tile, reused by the site background and the clip
  T.grain = (function () {
    const c = document.createElement('canvas'); c.width = c.height = 192;
    const x = c.getContext('2d'), im = x.createImageData(192, 192), d = im.data, r = T.rng(31);
    for (let i = 0; i < d.length; i += 4) { const v = r() < .5 ? 0 : 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = Math.floor(r() * r() * 90); }
    x.putImageData(im, 0, 0); return c;
  })();

  // riso-print collage (person's references): chunky posterized noise in paper / pastel / ink tones,
  // a misregistered second pass, halftone patches, photocopy streaks, ruled lines and grain.
  // Deliberately low resolution: k px per noise cell, upscaled without smoothing.
  T.collage = function (W, H, seed, opt) {
    opt = opt || {};
    const k = opt.k || 4, w = Math.ceil(W / k), h = Math.ceil(H / k);
    const small = document.createElement('canvas'); small.width = w; small.height = h;
    const sx = small.getContext('2d'), im = sx.createImageData(w, h), d = im.data;
    const PAPER = [251, 248, 242];
    const PASTEL = [[244, 198, 211], [188, 214, 242], [244, 231, 161], [250, 214, 200]];
    const INK = [[224, 74, 88], [86, 128, 214], [238, 136, 168], [230, 196, 60]];
    const o = seed * 13.7, f = 5.2 / Math.max(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const qx = T.fbm(x * f + o, y * f, 1.3), qy = T.fbm(x * f, y * f + o, 4.1);
      const n = T.fbm(x * f * 1.5 + qx * 2.4, y * f * 1.5 + qy * 2.4, o);
      const hue = Math.min(3, Math.floor(T.noise(x * f * .5 + 9, y * f * .5, o) * 4.4));
      const c = n < (opt.ink ?? .31) ? INK[hue] : n < .43 ? PASTEL[hue] : PAPER, i = (y * w + x) * 4;
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
    }
    sx.putImageData(im, 0, 0);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.drawImage(small, 0, 0, W, H);
    x.globalCompositeOperation = 'multiply'; x.globalAlpha = .22;        // misregistered second pass
    x.drawImage(small, 6, 4, W, H);
    x.globalAlpha = 1;
    const r = T.rng(seed + 3);
    for (let p = 0; p < 3; p++) {                                         // halftone patches
      const cx = W * r(), cy = H * r(), R = Math.max(W, H) * (.14 + r() * .12), step = 7;
      x.fillStyle = ['#5680d6', '#e04a58', '#e9a1b8'][p];
      for (let yy = cy - R; yy < cy + R; yy += step) for (let xx = cx - R; xx < cx + R; xx += step) {
        const dd = Math.hypot(xx - cx, yy - cy) / R; if (dd > 1) continue;
        const rad = (1 - dd) * step * .42 * (.6 + .4 * T.noise(xx * .03, yy * .03, p));
        if (rad > .4) { x.beginPath(); x.arc(xx, yy, rad, 0, 7); x.fill(); }
      }
    }
    x.globalCompositeOperation = 'source-over';
    x.fillStyle = 'rgba(244,198,211,.45)'; x.fillRect(0, H * (.05 + r() * .04), W, H * .045);
    x.fillStyle = 'rgba(188,214,242,.5)'; x.fillRect(0, H * (.76 + r() * .05), W, H * (.07 + r() * .04));
    x.fillStyle = 'rgba(244,231,161,.4)'; x.fillRect(W * (.06 + r() * .08), 0, W * .07, H);
    for (let i = 0; i < 7; i++) {                                         // photocopy streaks
      x.fillStyle = r() < .5 ? 'rgba(255,255,255,.35)' : 'rgba(40,40,60,.06)';
      x.fillRect(Math.floor(W * r()), 0, 1 + Math.floor(r() * 3), H);
    }
    x.strokeStyle = 'rgba(70,70,90,.55)'; x.lineWidth = 1;
    let y = H * .12;
    while (y < H) { x.beginPath(); x.moveTo(0, Math.round(y) + .5); x.lineTo(W, Math.round(y) + .5); x.stroke(); y += H * (.1 + r() * .12); }
    for (let i = 0; i < 3; i++) { const vx = Math.round(W * (.2 + r() * .65)) + .5; x.beginPath(); x.moveTo(vx, H * r() * .4); x.lineTo(vx, H); x.stroke(); }
    x.globalCompositeOperation = 'multiply'; x.globalAlpha = .9;
    x.fillStyle = x.createPattern(T.grain, 'repeat'); x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    return cv;
  };

  // stylised clouds: flat fill, halftone shading at the base, misregistered pink outline + ink outline
  T.cloudShape = function (r, big) {
    const n = big ? 7 : 5, puffs = [], tops = [];
    for (let i = 0; i < n; i++) {
      const x = .12 + .76 * i / (n - 1) + (r() - .5) * .05, bell = Math.sin(Math.PI * (.15 + .7 * i / (n - 1)));
      puffs.push([x, 0, (.09 + .07 * r()) * (.6 + .6 * bell)]);
    }
    for (let i = 0; i < (big ? 3 : 2); i++) tops.push([.3 + .4 * r(), .1 + .06 * r(), .08 + .05 * r()]);
    return [...puffs, ...tops];
  };
  T.cloudSprite = function (blobs, w, tone) {
    const h = Math.round(w * .62), pad = w * .2, cv = document.createElement('canvas');
    cv.width = Math.max(2, Math.round(w * 1.4)); cv.height = Math.max(2, h);
    const x = cv.getContext('2d'), base = h * .86;
    const path = (dx, dy) => {
      x.beginPath();
      for (const [px, py, pr] of blobs) { const cx = pad + px * w + dx, cy = base - py * w - pr * w * .3 + dy, R = pr * w; x.moveTo(cx + R, cy); x.arc(cx, cy, R, 0, 7); }
    };
    const clipBase = () => { x.beginPath(); x.rect(0, 0, cv.width, base); x.clip(); };
    x.save(); clipBase();
    const lw = Math.max(1.5, w * .008);
    x.lineWidth = lw * 2;                                                  // strokes first, fill on top: only the outer edge stays
    path(w * .018, w * .012); x.strokeStyle = tone.mis; x.stroke();
    path(0, 0); x.strokeStyle = tone.line; x.stroke();
    path(0, 0); x.fillStyle = tone.fill; x.fill();
    x.save(); path(0, 0); x.clip();                                       // halftone, denser near the base
    x.fillStyle = tone.dot; const st = Math.max(4, w * .022);
    for (let yy = 0; yy < base; yy += st) for (let xx = (yy / st) % 2 ? st / 2 : 0; xx < cv.width; xx += st) {
      const k = (yy - base * .5) / (base * .5); if (k <= 0) continue;
      x.beginPath(); x.arc(xx, yy, st * .45 * Math.min(1, k), 0, 7); x.fill();
    }
    x.restore();
    x.restore();
    x.strokeStyle = tone.line; x.lineWidth = lw;
    const low = blobs.filter(b => b[1] === 0), L = low[0], R = low[low.length - 1];
    const span = (b, s) => pad + b[0] * w + s * Math.sqrt(Math.max(0, (b[2] * w) ** 2 - (b[2] * w * .3) ** 2));
    x.beginPath(); x.moveTo(span(L, -1), base); x.lineTo(span(R, 1), base); x.stroke();
    return cv;
  };

  // background deco: kana grid, a phone-UI scrap, and the person's stickers laid out down both
  // margins like a node map (labels on blue tags, thin lines to a hub, dotted lines between neighbours)
  T.buildDeco = function () {
    const box = document.getElementById('deco');
    const wifi = '<svg viewBox="0 0 24 18" width="22"><path d="M12 17l3-3.4a4.5 4.5 0 0 0-6 0zM5.6 10.5l1.9 2.1a6.6 6.6 0 0 1 9 0l1.9-2.1a9.4 9.4 0 0 0-12.8 0zM1.8 6.3l1.9 2.1a12.3 12.3 0 0 1 16.6 0l1.9-2.1a15.2 15.2 0 0 0-20.4 0z" fill="#111"/></svg>';
    const kana = 'とんまんあめのひ'.split('').map(k => `<span>${k}</span>`).join('');
    box.innerHTML = `<svg class="net" id="net"></svg>
      <div class="fr f-done">完了</div>
      <div class="fr f-stat">✈ ${wifi}</div>
      <div class="fr f-kana">${kana}</div>
      <div class="tag hub r" id="hub2">yume / stuff</div>`;
    const ST = [['s00', 'clover'], ['s08', 'camera'], ['s02', 'apple soda'], ['s05', 'chef bear'], ['s09', 'pastels'], ['s07', 'loft receipt'], ['s04', 'washi tape'],
      ['s12', 'milk coffee'], ['s03', 'block'], ['s13', 'bungeoppang'], ['s11', 'bento charm'], ['s01', 'plant'], ['s10', 'calendar'], ['s14', 'chalk'], ['s06', 'dot tape']];
    const nodes = ST.map(([f, name], i) => {
      const im = document.createElement('img');
      im.src = `assets/st/${f}.webp`; im.alt = ''; im.className = 'stk'; im.draggable = false;
      const tag = document.createElement('div'); tag.className = 'tag'; tag.textContent = name;
      box.appendChild(im); box.appendChild(tag);
      return { im, tag, i, moved: false };
    });
    const net = box.querySelector('#net'), hub2 = box.querySelector('#hub2');
    function center(el) { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
    function lines() {
      const W = innerWidth, H = innerHeight, hcs = [null, center(hub2)];
      net.setAttribute('viewBox', `0 0 ${W} ${H}`);
      let d1 = '', d2 = '';
      nodes.forEach((n, i) => {
        const a = center(n.im), t = center(n.tag);
        d1 += `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${t[0].toFixed(1)} ${t[1].toFixed(1)}`;
        if (i % 3 === 0 && n.side) { const hc = hcs[n.side]; d1 += `M${t[0].toFixed(1)} ${t[1].toFixed(1)}L${hc[0].toFixed(1)} ${hc[1].toFixed(1)}`; }
        const nx = nodes[i + 1];
        if (nx && n.side === nx.side) { const b = center(nx.im); d2 += `M${a[0].toFixed(1)} ${a[1].toFixed(1)}Q${(a[0] + b[0]) / 2 + 40 * (n.side ? -1 : 1)} ${(a[1] + b[1]) / 2} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`; }
      });
      net.innerHTML = `<path d="${d1}" stroke="#1c2a8a" stroke-width=".8" fill="none"/><path d="${d2}" stroke="#1c2a8a" stroke-width=".8" stroke-dasharray="2 3" fill="none" opacity=".7"/>`;
    }
    function layout() {
      const W = innerWidth, H = innerHeight, cw = Math.min(760, W - 24), colL = (W - cw) / 2, colR = colL + cw;
      const narrow = colL < 120;
      const per = Math.ceil(nodes.length / 2), r = T.rng(4);
      nodes.forEach((n, i) => {
        const side = i < per ? 0 : 1, k = side ? i - per : i, cnt = side ? nodes.length - per : per;
        n.side = side;
        if (n.moved) return;
        const size = narrow ? 58 : T.clamp(colL * .42, 70, 120);
        const slot = (H * .82) / cnt, y = H * .14 + slot * k + (r() - .5) * slot * .25;
        const ar = n.im.naturalWidth ? n.im.naturalWidth / n.im.naturalHeight : 1;
        const w = size * Math.sqrt(ar) * .95;
        let x = side ? colR + (W - colR) * (.18 + r() * .3) : colL * (.12 + r() * .3);
        if (narrow) x = side ? W - w * .55 : -w * .45;
        n.im.style.cssText = `left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;width:${w.toFixed(0)}px;--r:${((r() - .5) * 12).toFixed(1)}deg`;
        const tx = side ? x - 14 : x + w + 14;
        n.tag.style.cssText = `top:${(y + slot * .22).toFixed(0)}px;${side ? 'right:' + (W - tx).toFixed(0) : 'left:' + tx.toFixed(0)}px`;
        n.tag.hidden = narrow;
      });
      hub2.style.cssText = `left:${(colR + 10).toFixed(0)}px;top:${(H * .06).toFixed(0)}px`;
      hub2.hidden = narrow;
      net.style.display = narrow ? 'none' : '';
      requestAnimationFrame(lines);
    }
    addEventListener('resize', layout);
    nodes.forEach(n => n.im.addEventListener('load', layout, { once: true }));
    layout();
    let drag = null;
    box.addEventListener('pointerdown', e => {
      const im = e.target.closest('.stk'); if (!im) return;
      e.preventDefault(); e.stopPropagation(); im.setPointerCapture(e.pointerId);
      drag = { n: nodes.find(n => n.im === im), dx: e.clientX - im.offsetLeft, dy: e.clientY - im.offsetTop };
      const tg = drag.n.tag; tg.style.left = tg.offsetLeft + 'px'; tg.style.right = '';
      im.classList.add('on'); im.style.zIndex = 3;
    });
    box.addEventListener('pointermove', e => {
      if (!drag) return;
      const im = drag.n.im, nx = e.clientX - drag.dx, ny = e.clientY - drag.dy;
      drag.n.tag.style.left = (drag.n.tag.offsetLeft + nx - im.offsetLeft) + 'px';
      drag.n.tag.style.top = (drag.n.tag.offsetTop + ny - im.offsetTop) + 'px';
      im.style.left = nx + 'px'; im.style.top = ny + 'px';
      drag.n.moved = true; lines();
    });
    const up = () => { if (drag) { drag.n.im.classList.remove('on'); drag.n.im.style.zIndex = ''; } drag = null; };
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  };

  // router: #rainy-day shows the editor, anything else the homepage
  T.views = {};
  T.route = function () {
    const rainy = location.hash === '#rainy-day';
    document.getElementById('home').hidden = rainy;
    document.getElementById('rainy').hidden = !rainy;
    document.getElementById('bg').hidden = rainy;
    document.getElementById('ascii').hidden = !rainy;
    document.getElementById('deco').classList.toggle('quiet', rainy);
    document.getElementById('letters').hidden = rainy;
    for (const k in T.views) T.views[k](k === (rainy ? 'rainy' : 'home'));
    window.scrollTo(0, 0);
  };
  addEventListener('hashchange', T.route);
  T.buildDeco();
  return T;
})();
