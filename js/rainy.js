/* rainy.js: the Rainy Day editor (uploads, eye marking, settings, preview, video export) */
{
  const T = window.T, Scene = window.Scene;
  const $ = id => document.getElementById(id);
  let active = false;

  /* ---------- downloads: the artifact host gives a save capability, a normal host uses <a download> ---------- */
  let dl = null;
  if (window.claude && typeof window.claude.use === 'function') window.claude.use('downloads').then(d => { dl = d; }).catch(() => {});
  async function saveFile(blob, name) {
    if (dl) {
      try { await dl.save({ filename: name, data: blob }); return 'saved ♡'; }
      catch (e) { return e && e.code === 'declined' ? 'download cancelled' : 'could not save here: ' + (e && e.code || 'error'); }
    }
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return 'saved ♡ check your downloads';
  }

  /* ---------- settings (remembered in this browser) ---------- */
  const S = { mood: 'silly', holder: 0, fmt: '9:16', speed: 1, rain: 1, jelly: 1, umb: { x: 0, y: 0, s: 1 }, chars: [] };
  const KEY = 'tonman-rainy-v1';
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}'), { chars: [] }); } catch (e) {}
  const store = () => { try { const { chars, ...rest } = S; localStorage.setItem(KEY, JSON.stringify(rest)); } catch (e) {} };

  /* ---------- characters ---------- */
  function placeholder(i) {
    const c = document.createElement('canvas'); c.width = 300; c.height = 640;
    const x = c.getContext('2d'), col = i ? '#57c4f2' : '#e3263b';
    x.fillStyle = col; x.strokeStyle = '#1d2a5c'; x.lineWidth = 8;
    x.beginPath(); x.moveTo(70, 630); x.lineTo(80, 330); x.quadraticCurveTo(150, 270, 220, 330); x.lineTo(230, 630); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#fff3e8'; x.beginPath(); x.arc(150, 190, 105, 0, 7); x.fill(); x.stroke();
    x.fillStyle = col; x.beginPath(); x.arc(150, 170, 110, Math.PI * 1.05, Math.PI * 1.95); x.lineTo(150, 120); x.closePath(); x.fill();
    x.fillStyle = '#1d2a5c'; for (const ex of [112, 188]) { x.beginPath(); x.ellipse(ex, 205, 11, 17, 0, 0, 7); x.fill(); }
    x.font = '34px "DotGothic16", monospace'; x.textAlign = 'center'; x.fillStyle = '#fff'; x.fillText(i ? 'f/o' : 'oc', 150, 480);
    return { canvas: c, face: { x: 85 / 300, y: 180 / 640, w: 130 / 300, h: 50 / 640 } };
  }
  function makeChar(i) {
    const p = placeholder(i);
    const ch = { i, orig: p.canvas, faceN: p.face, removeBg: false, tol: 45, scale: 1, flip: false, ph: true };
    rebuild(ch); return ch;
  }
  function cutBackground(src, tol) {
    const w = src.width, h = src.height, c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0);
    const im = x.getImageData(0, 0, w, h), d = im.data;
    const refs = [[0, 0], [w - 6, 0], [0, h - 6], [w - 6, h - 6]].map(([cx, cy]) => {
      let r = 0, g = 0, b = 0; for (let yy = 0; yy < 6; yy++) for (let xx = 0; xx < 6; xx++) { const k = ((cy + yy) * w + cx + xx) * 4; r += d[k]; g += d[k + 1]; b += d[k + 2]; }
      return [r / 36, g / 36, b / 36];
    });
    const bgLike = k => refs.some(([r, g, b]) => Math.abs(d[k] - r) + Math.abs(d[k + 1] - g) + Math.abs(d[k + 2] - b) < tol * 1.6);
    const seen = new Uint8Array(w * h), q = new Int32Array(w * h); let qh = 0, qt = 0;
    const push = p => { if (!seen[p]) { seen[p] = 1; q[qt++] = p; } };
    for (let xx = 0; xx < w; xx++) { push(xx); push((h - 1) * w + xx); }
    for (let yy = 0; yy < h; yy++) { push(yy * w); push(yy * w + w - 1); }
    const gone = new Uint8Array(w * h);
    while (qh < qt) {
      const p = q[qh++], k = p * 4;
      if (!bgLike(k)) continue;
      gone[p] = 1; d[k + 3] = 0;
      const px = p % w, py = (p / w) | 0;
      if (px > 0) push(p - 1); if (px < w - 1) push(p + 1); if (py > 0) push(p - w); if (py < h - 1) push(p + w);
    }
    for (let p = 0; p < w * h; p++) if (!gone[p]) {   // soft edge
      const px = p % w;
      if ((px > 0 && gone[p - 1]) || (px < w - 1 && gone[p + 1]) || (p >= w && gone[p - w]) || (p < w * h - w && gone[p + w])) d[p * 4 + 3] = 170;
    }
    x.putImageData(im, 0, 0); return c;
  }
  function rebuild(ch) {
    ch.cut = ch.removeBg ? cutBackground(ch.orig, ch.tol) : ch.orig;
    const w = ch.cut.width, h = ch.cut.height;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    try {
      const d = ch.cut.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 30) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    } catch (e) {}
    if (x1 < 0) { x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1; }
    const img = document.createElement('canvas'); img.width = x1 - x0 + 1; img.height = y1 - y0 + 1;
    img.getContext('2d').drawImage(ch.cut, -x0, -y0);
    ch.img = img; ch.bx = x0; ch.by = y0;
    syncFace(ch);
  }
  function syncFace(ch) {
    const W0 = ch.orig.width, H0 = ch.orig.height, f = ch.faceN;
    ch.face = { x: f.x * W0 - ch.bx, y: f.y * H0 - ch.by, w: f.w * W0, h: f.h * H0 };
  }
  function loadFile(ch, file) {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const k = Math.min(1, 900 / Math.max(im.width, im.height));
      const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      let transparent = false;
      try { const d = x.getImageData(0, 0, c.width, 1).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 250) { transparent = true; break; } } catch (e) {}
      ch.orig = c; ch.ph = false; ch.removeBg = !transparent;
      ch.faceN = { x: .32, y: .16, w: .36, h: .08 };
      rebuild(ch); ui[ch.i].sync();
    };
    im.onerror = () => { URL.revokeObjectURL(url); $('recMsg').textContent = 'that file did not open as a picture'; };
    im.src = url;
  }

  const ui = [];
  function buildSlot(ch) {
    const name = ch.i ? 'f/o' : 'oc';
    const el = document.createElement('div'); el.className = 'slot';
    el.innerHTML = `<div class="lbl"><span>${name}</span><span>${ch.i ? '☂' : '♡'}</span></div>
      <div class="pic"><canvas></canvas><div class="fb" tabindex="0" aria-label="eyes area, use arrow keys"><i></i></div></div>
      <label class="up"><input type="file" accept="image/*">upload ${name}</label>
      <label class="row"><input type="checkbox" class="bgc"> cut background</label>
      <label class="row">edge <input type="range" class="tol" min="10" max="120" value="45" aria-label="background cut strength"></label>
      <label class="row">size <input type="range" class="scl" min="0.6" max="1.4" step="0.05" value="1" aria-label="${name} size"></label>
      <label class="row"><input type="checkbox" class="flp"> mirror</label>`;
    $('slots').appendChild(el);
    const pic = el.querySelector('.pic'), cv = pic.querySelector('canvas'), fb = pic.querySelector('.fb');
    const bgc = el.querySelector('.bgc'), tol = el.querySelector('.tol'), scl = el.querySelector('.scl'), flp = el.querySelector('.flp');
    let fit = { s: 1, ox: 0, oy: 0 };
    function draw() {
      const r = pic.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      if (!r.width) return;
      cv.width = r.width * dpr; cv.height = r.height * dpr;
      const x = cv.getContext('2d'), iw = ch.cut.width, ih = ch.cut.height;
      const s = Math.min(r.width / iw, r.height / ih);
      fit = { s, ox: (r.width - iw * s) / 2, oy: (r.height - ih * s) / 2 };
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, r.width, r.height);
      x.drawImage(ch.cut, fit.ox, fit.oy, iw * s, ih * s);
      placeBox();
    }
    function placeBox() {
      const f = ch.faceN, iw = ch.cut.width, ih = ch.cut.height;
      fb.style.left = fit.ox + f.x * iw * fit.s + 'px'; fb.style.top = fit.oy + f.y * ih * fit.s + 'px';
      fb.style.width = f.w * iw * fit.s + 'px'; fb.style.height = Math.max(14, f.h * ih * fit.s) + 'px';
    }
    function sync() { bgc.checked = ch.removeBg; tol.value = ch.tol; tol.disabled = !ch.removeBg; scl.value = ch.scale; flp.checked = ch.flip; draw(); }
    let drag = null;
    fb.addEventListener('pointerdown', e => {
      e.preventDefault(); fb.setPointerCapture(e.pointerId);
      drag = { mode: e.target.tagName === 'I' ? 'size' : 'move', x: e.clientX, y: e.clientY, f: { ...ch.faceN } };
    });
    fb.addEventListener('pointermove', e => {
      if (!drag) return;
      const iw = ch.cut.width * fit.s, ih = ch.cut.height * fit.s, dx = (e.clientX - drag.x) / iw, dy = (e.clientY - drag.y) / ih, f = ch.faceN;
      if (drag.mode === 'move') { f.x = T.clamp(drag.f.x + dx, -.1, 1 - f.w * .5); f.y = T.clamp(drag.f.y + dy, -.05, 1 - f.h); }
      else { f.w = T.clamp(drag.f.w + dx, .06, 1); f.h = T.clamp(drag.f.h + dy, .02, .5); }
      syncFace(ch); placeBox();
    });
    const end = () => { drag = null; };
    fb.addEventListener('pointerup', end); fb.addEventListener('pointercancel', end);
    fb.addEventListener('keydown', e => {
      const st = e.shiftKey ? .005 : .02, f = ch.faceN, m = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
      if (!m) return; e.preventDefault(); f.x += m[0]; f.y += m[1]; syncFace(ch); placeBox();
    });
    el.querySelector('input[type=file]').addEventListener('change', e => { const f = e.target.files[0]; if (f) loadFile(ch, f); e.target.value = ''; });
    bgc.addEventListener('change', () => { ch.removeBg = bgc.checked; rebuild(ch); sync(); });
    let tq = 0; tol.addEventListener('input', () => { ch.tol = +tol.value; clearTimeout(tq); tq = setTimeout(() => { rebuild(ch); draw(); }, 120); });
    scl.addEventListener('input', () => { ch.scale = +scl.value; });
    flp.addEventListener('change', () => { ch.flip = flp.checked; });
    new ResizeObserver(draw).observe(pic);
    return { sync, draw };
  }

  /* ---------- preview ---------- */
  const pv = $('pv'), px = pv.getContext('2d');
  const SIZES = { '9:16': [720, 1280], '1:1': [960, 960], '16:9': [1280, 720] };
  let t = 0, playing = !T.reduced, last = 0, raf = 0;
  function setFormat() { const [w, h] = SIZES[S.fmt] || SIZES['9:16']; pv.width = w; pv.height = h; }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - (last || now)) / 1000); last = now;
    if (playing) { t += dt * S.speed; if (t >= Scene.TOTAL) t = 0; }
    Scene.render(px, pv.width, pv.height, t, S);
    $('scrub').value = Math.round(t / Scene.TOTAL * 1000);
    $('tm').textContent = (t / S.speed).toFixed(1) + 's';
  }
  function setPlay(p) { playing = p; $('play').textContent = p ? '❚❚' : '▶'; $('play').setAttribute('aria-label', p ? 'Pause' : 'Play'); }
  $('play').addEventListener('click', () => setPlay(!playing));
  $('scrub').addEventListener('input', e => { setPlay(false); t = e.target.value / 1000 * Scene.TOTAL; });

  function seg(id, key, conv) {
    const box = $(id);
    const paint = () => box.querySelectorAll('.btn').forEach(b => b.setAttribute('aria-pressed', String(String(S[key]) === (b.dataset.v ?? b.dataset.mood))));
    box.addEventListener('click', e => {
      const b = e.target.closest('.btn'); if (!b) return;
      S[key] = conv(b.dataset.v ?? b.dataset.mood); paint(); store();
      if (key === 'fmt') setFormat();
    });
    paint();
  }
  seg('mood', 'mood', v => v); seg('holder', 'holder', v => +v); seg('fmt', 'fmt', v => v);
  for (const [id, key] of [['sSpeed', 'speed'], ['sRain', 'rain'], ['sJelly', 'jelly']]) {
    const el = $(id); el.value = S[key];
    el.addEventListener('input', () => { S[key] = +el.value; store(); });
  }

  /* ---------- move the umbrella: drag it on the preview, size from the slider ---------- */
  if (!S.umb || typeof S.umb.x !== 'number') S.umb = { x: 0, y: 0, s: 1 };
  $('sUmb').value = S.umb.s;
  $('sUmb').addEventListener('input', e => { S.umb.s = +e.target.value; store(); });
  $('umbReset').addEventListener('click', () => { S.umb = { x: 0, y: 0, s: 1 }; $('sUmb').value = 1; store(); });
  function toWorld(e) {
    const f = Scene.last(); if (!f) return null;
    const r = pv.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * f.W, py = (e.clientY - r.top) / r.height * f.H;
    return { x: (px - f.W / 2) / f.cam.z + f.cam.x, y: (py - f.H / 2) / f.cam.z + f.cam.y, f };
  }
  function onUmb(p) {
    const um = p.f.L.um;
    return p.x > um.handX - .505 * um.uw && p.x < um.handX + .495 * um.uw && p.y > um.handY - .8 * um.uh && p.y < um.handY + .22 * um.uh;
  }
  let udrag = null;
  pv.style.touchAction = 'none';
  pv.addEventListener('pointerdown', e => {
    const p = toWorld(e); if (!p || !onUmb(p)) return;
    e.preventDefault(); pv.setPointerCapture(e.pointerId);
    udrag = { x: p.x, y: p.y, ux: S.umb.x, uy: S.umb.y, base: p.f.L.base };
    pv.style.cursor = 'grabbing';
  });
  pv.addEventListener('pointermove', e => {
    const p = toWorld(e); if (!p) return;
    if (!udrag) { pv.style.cursor = onUmb(p) ? 'grab' : ''; return; }
    S.umb.x = T.clamp(udrag.ux + (p.x - udrag.x) / udrag.base, -1.5, 1.5);
    S.umb.y = T.clamp(udrag.uy + (p.y - udrag.y) / udrag.base, -1, .6);
  });
  const uend = () => { if (udrag) { udrag = null; pv.style.cursor = ''; store(); } };
  pv.addEventListener('pointerup', uend); pv.addEventListener('pointercancel', uend);

  /* ---------- export: render the clip in real time into MediaRecorder ---------- */
  function pickMime() {
    if (!window.MediaRecorder) return null;
    for (const m of ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'])
      if (MediaRecorder.isTypeSupported(m)) return m;
    return null;
  }
  let recording = false;
  $('rec').addEventListener('click', async () => {
    if (recording) return;
    const mime = pickMime(), msg = $('recMsg'), bar = $('recBar');
    const ec = document.createElement('canvas');
    if (!mime || !ec.captureStream) { msg.textContent = 'this browser cannot record video, try chrome or firefox on a computer'; return; }
    recording = true; $('rec').disabled = true; setPlay(false);
    [ec.width, ec.height] = SIZES[S.fmt];
    ec.style.cssText = 'position:fixed;left:-9999px;top:0;width:10px;height:10px';
    document.body.appendChild(ec);
    const ex = ec.getContext('2d'), stream = ec.captureStream(30), chunks = [];
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6e6 });
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    const done = new Promise(r => { rec.onstop = r; });
    Scene.render(ex, ec.width, ec.height, 0, S);
    rec.start(250);
    msg.textContent = 'recording… keep this tab open ☂';
    const start = performance.now(), dur = Scene.TOTAL / S.speed;
    await new Promise(res => {
      const tick = () => {
        const el = (performance.now() - start) / 1000, tt = Math.min(Scene.TOTAL, el * S.speed);
        Scene.render(ex, ec.width, ec.height, tt, S);
        bar.style.width = (el / dur * 100).toFixed(1) + '%';
        if (el >= dur + .25) return res();
        setTimeout(tick, 1000 / 30);
      };
      tick();
    });
    rec.stop(); await done;
    stream.getTracks().forEach(tr => tr.stop()); ec.remove();
    const ext = mime.includes('mp4') ? 'mp4' : 'webm', blob = new Blob(chunks, { type: mime.split(';')[0] });
    msg.textContent = 'saving…';
    msg.textContent = await saveFile(blob, `rainy-day-${S.mood}.${ext}`);
    recording = false; $('rec').disabled = false; bar.style.width = '0'; setPlay(true);
  });

  /* ---------- ascii cloud background + floating phrases ---------- */
  const ac = $('ascii'), ax = ac.getContext('2d');
  let aTimer = 0;
  let aBase = null;
  function ascii() {
    const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    if (ac.width !== Math.round(W * dpr) || ac.height !== Math.round(H * dpr)) { ac.width = Math.round(W * dpr); ac.height = Math.round(H * dpr); aBase = null; }
    if (!aBase) aBase = T.collage(W, H, 8, true);
    ax.setTransform(dpr, 0, 0, dpr, 0, 0);
    ax.drawImage(aBase, 0, 0, W, H);
    ax.font = '13px "Courier New", monospace'; ax.textBaseline = 'top';
    const cw = ax.measureText('M').width || 7.8, cols = Math.ceil(W / cw), rows = Math.ceil(H * .62 / 14), tt = performance.now() / 1000;
    for (let r = 0; r < rows; r++) {
      const line = T.asciiRow(cols, r, rows, T.reduced ? 3 : tt, .07);
      ax.fillStyle = '#7d93c9'; ax.fillText(line, 1, r * 14 + 1);
      ax.fillStyle = '#ffffff'; ax.fillText(line, 0, r * 14);
    }
  }
  const PHR = ['your yumeship is canon ♡', 'umbrella for two ☂', 'f/o approved ✓', 'certified canon event', 'rain check? never.', 'you + me = ∞', 'sharing is caring (๑•̀ㅂ•́)و', 'π% in love'];
  const POS = [[3, 12], [72, 8], [6, 46], [80, 40], [2, 82], [70, 78], [38, 92], [44, 4]];
  $('phr').innerHTML = PHR.map((p, i) => `<span style="left:${POS[i][0]}%;top:${POS[i][1]}%;animation-delay:${-i * .7}s">${p}</span>`).join('');

  /* ---------- view switching ---------- */
  T.views.rainy = on => {
    active = on;
    cancelAnimationFrame(raf); clearInterval(aTimer);
    if (!on) return;
    setFormat(); last = 0; raf = requestAnimationFrame(frame);
    ascii(); if (!T.reduced) aTimer = setInterval(ascii, 90);
    ui.forEach(u => u.draw());
  };
  addEventListener('resize', () => { if (active) ascii(); });

  S.chars = [makeChar(0), makeChar(1)];
  S.chars.forEach(c => ui.push(buildSlot(c)));
  ui.forEach(u => u.sync());
  Promise.all([T.fonts, T.umbrellaReady]).then(() => {
    S.chars.forEach(c => { if (c.ph) { const p = placeholder(c.i); c.orig = p.canvas; rebuild(c); } });
    ui.forEach(u => u.sync());
    // default characters shown until the viewer uploads their own
    const DEF = [['assets/ch/oc.webp', { x: .28, y: .349, w: .441, h: .078 }], ['assets/ch/fo.webp', { x: .333, y: .314, w: .371, h: .096 }]];
    DEF.forEach(([src, face], i) => {
      const im = new Image();
      im.onload = () => {
        const ch = S.chars[i]; if (!ch.ph) return;
        const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
        c.getContext('2d').drawImage(im, 0, 0);
        ch.orig = c; ch.faceN = { ...face }; ch.removeBg = false;
        rebuild(ch); ui[i].sync();
      };
      im.src = src;
    });
    T.route();
  });
}
