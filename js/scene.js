/* scene.js: the 4-frame rainy day clip, drawn from time t (seconds) so preview, scrubbing and export match */
window.Scene = (function () {
  const T = window.T;
  const SHOTS = [0, 3.2, 6.2, 9.2], TOTAL = 13;
  const C = { red: '#e3263b', sky: '#57c4f2', yel: '#ffd23f', ink: '#1d2a5c', pink: '#ff7fb0', blue: '#3d8fe0', white: '#ffffff' };
  const SKY = {            // dull, washed-out skies
    silly: ['#a4b3c4', '#c5cbd0', '#dcd8cf'],
    sad: ['#7f8896', '#a3a9b2', '#c3c4c4'],
    tsundere: ['#ab9ea9', '#c9bdc0', '#ddd3c7']
  };
  const GLYPHS = ['π', '∑', '∞', '√', '∫', '÷', '+', '=', 'θ', 'Δ', 'λ', '%', 'x²', '1', '0', '≠', '∂', 'φ'];

  /* pixel sprites: one symbol per character. Built with an ink outline, dithered shading on the
     lower right, a few dropped pixels for a printed feel, and a pink misregistered copy */
  const SPR = {
    heart: ['.rr.rr.', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'],
    anger: ['..r...r..', '.rr...rr.', 'rr.....rr', '.........', '.........', '.........', 'rr.....rr', '.rr...rr.', '..r...r..'],
    note: ['..kk..', '..kkk.', '..k.kk', '..k..k', '..k...', 'kkk...', 'kkk...', '.k....'],
    tear: ['..b..', '.bbb.', '.bwb.', 'bbbbb', 'bbbbb', '.bbb.'],
    bang: ['yyy', 'yyy', 'yyy', 'yyy', 'yyy', '.y.', '...', 'yyy', 'yyy']
  };
  const PAL = { r: '#d94a5c', w: '#fbf8f2', k: '#2b2f4a', y: '#e3c24f', b: '#6f9ad8' };
  const SHADE = { r: '#9e3046', w: '#d8d2cc', k: '#2b2f4a', y: '#a88a2c', b: '#465f9e' };
  const INK = '#2b2f4a', MIS = '#ec7f9e';
  const sprites = {}, ghosts = {};
  {
    const rr = T.rng(21);
    for (const k in SPR) {
      const rows = SPR[k], h = rows.length, w = rows[0].length;
      const c = document.createElement('canvas'); c.width = w + 2; c.height = h + 2;
      const g = document.createElement('canvas'); g.width = w + 2; g.height = h + 2;
      const x = c.getContext('2d'), gx = g.getContext('2d');
      const filled = (i, j) => j >= 0 && i >= 0 && j < h && i < w && rows[j][i] !== '.';
      for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) {
        if (filled(i, j)) {
          const key = rows[j][i], shade = (i / w + j / h) > 1.05 && (i + j) % 2 === 0;
          x.fillStyle = rr() < .07 ? PAL.w : shade ? SHADE[key] : PAL[key];
          x.fillRect(i + 1, j + 1, 1, 1);
          gx.fillStyle = MIS; gx.fillRect(i + 1, j + 1, 1, 1);
        } else if (filled(i - 1, j) || filled(i + 1, j) || filled(i, j - 1) || filled(i, j + 1)) {
          if (rr() < .9) { x.fillStyle = INK; x.fillRect(i + 1, j + 1, 1, 1); }
        }
      }
      sprites[k] = c; ghosts[k] = g;
    }
  }
  function spr(ctx, name, x, y, px, rot, sc, alpha) {
    const s = sprites[name]; if (sc <= 0) return;
    ctx.save(); ctx.globalAlpha *= alpha == null ? 1 : alpha;
    ctx.translate(x, y); ctx.rotate(rot || 0); ctx.scale(sc, sc);
    ctx.imageSmoothingEnabled = false;
    const w = s.width * px, h = s.height * px;
    ctx.globalAlpha *= .55; ctx.drawImage(ghosts[name], -w / 2 + px * .7, -h / 2 + px * .5, w, h);
    ctx.globalAlpha /= .55; ctx.drawImage(s, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  /* rain drops are fixed by seed, position is a pure function of t */
  const DROPS = (function () {
    const r = T.rng(42), out = [];
    for (let i = 0; i < 400; i++) out.push({ x: r() * 1.3 - .15, y: r(), v: .5 + r() * .5, s: r(), g: GLYPHS[Math.floor(r() * GLYPHS.length)], line: r() < .3, tint: r() });
    return out;
  })();
  /* clouds: procedural cumulus. Density = cumulus envelope (sum of gaussians, flat base) + domain-warped
     5-octave noise. Light comes from the upper left: density sampled toward the sun darkens a pixel,
     the base gets ambient shadow, thin edges stay bright and wispy. Rendered once at half size, cached. */
  const fbm5 = (x, y, z) => { let a = .5, f = 1, v = 0; for (let o = 0; o < 5; o++) { v += a * T.noise(x * f, y * f, z + o * 7.1); a *= .5; f *= 2.03; } return v; };
  const CLOUDS = (function () {
    const r = T.rng(9), out = [];
    const mk = (layer, big) => {
      const n = big ? 6 : 4, g = [];
      for (let i = 0; i < n; i++) {
        const cx = .2 + .6 * i / (n - 1) + (r() - .5) * .08, top = Math.sin(Math.PI * (.2 + .6 * i / (n - 1)));
        g.push([cx, .62 - .3 * top * (.7 + .5 * r()), .1 + .06 * r(), .16 + .1 * top]);
      }
      return { layer, seed: r() * 100, g, x: r(), y: layer ? .36 + r() * .12 : .2 + r() * .12, s: layer ? .62 + r() * .2 : .34 + r() * .12, sp: layer ? .5 + r() * .3 : .25 + r() * .2 };
    };
    out.push(mk(0, false), mk(0, false), mk(0, true), mk(1, true), mk(1, true));
    return out;
  })();
  const CTONE = {   // lit, shadow, ambient tint
    silly: [[246, 245, 241], [128, 140, 160], [196, 204, 214]],
    sad: [[226, 227, 228], [98, 106, 122], [170, 176, 186]],
    tsundere: [[248, 242, 240], [146, 130, 146], [210, 198, 204]]
  };
  const cloudCache = new Map();
  function cloudSprite(c, w, mood) {
    const key = CLOUDS.indexOf(c) + '|' + Math.round(w) + '|' + mood;
    if (cloudCache.has(key)) return cloudCache.get(key);
    if (cloudCache.size > 40) cloudCache.clear();
    const sw = Math.max(16, Math.round(w / 2)), sh = Math.round(sw * .6);
    const small = document.createElement('canvas'); small.width = sw; small.height = sh;
    const sx = small.getContext('2d'), im = sx.createImageData(sw, sh), d = im.data;
    const [lit, shd, amb] = CTONE[mood] || CTONE.silly, z = c.seed;
    const dens = (u, v) => {
      let e = 0;
      for (const [cx, cy, rx, ry] of c.g) e += Math.exp(-(((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2));
      e = Math.min(1.2, e) * (1 - T.clamp((v - .72) / .1, 0, 1));                 // flat-ish base
      const wx = fbm5(u * 3 + z, v * 3, 1.7), wy = fbm5(u * 3, v * 3 + z, 4.3);    // domain warp
      const n = fbm5(u * 7 + wx * 1.6, v * 7 + wy * 1.6, z);
      return e * 1.1 - .42 + (n - .5) * 1.25;
    };
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      const u = x / sw, v = y / sh * .6 / .6 * .9, dd = dens(u, v), i = (y * sw + x) * 4;
      if (dd <= 0) { d[i + 3] = 0; continue; }
      const a = T.clamp(dd / .32, 0, 1);
      const toSun = dens(u - .02, v - .04);                                        // density toward the light
      const L = T.clamp(.62 + (dd - toSun) * 2.4 - .4 * T.clamp((v - .3) / .5, 0, 1) + .2 * (1 - a), 0, 1);
      for (let k = 0; k < 3; k++) d[i + k] = Math.round(shd[k] + (lit[k] - shd[k]) * L);
      d[i + 3] = Math.round(a * 255);
    }
    sx.putImageData(im, 0, 0);
    const cv = document.createElement('canvas'); cv.width = sw * 2; cv.height = sh * 2;
    const x = cv.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(small, 0, 0, cv.width, cv.height);
    cloudCache.set(key, cv);
    return cv;
  }

  const clamp01 = v => T.clamp(v, 0, 1);
  const shotOf = t => t >= SHOTS[3] ? 3 : t >= SHOTS[2] ? 2 : t >= SHOTS[1] ? 1 : 0;

  const L0max = ch => Math.max(ch[0].h, ch[1].h);
  function layout(W, H, t, S) {
    const base = Math.min(H * .54, W * .66), G = H * .86;
    const k4 = T.ease.io(clamp01((t - 9.5) / 1.4));
    const xs = [T.lerp(.3, .39, k4) * W, T.lerp(.7, .61, k4) * W];
    const ch = S.chars.map((c, i) => {
      let h = base * c.scale, w = h * c.img.width / c.img.height;
      if (w > W * .48 * c.scale) { w = W * .48 * c.scale; h = w * c.img.height / c.img.width; }
      const f = c.face, fx = (f.x + f.w / 2) / c.img.width * w - w / 2, fy = (f.y + f.h / 2) / c.img.height * h - h;
      return { c, x: xs[i], h, w, fx: c.flip ? -fx : fx, fy, fw: Math.max(f.w / c.img.width * w, h * .08), fh: f.h / c.img.height * h };
    });
    const hold = S.holder, other = 1 - hold, hc = ch[hold];
    const side = Math.sign(ch[other].x - hc.x) || 1;
    const img = T.umbrella, ar = img.naturalHeight ? img.naturalHeight / img.naturalWidth : .754;
    const k5 = T.ease.io(clamp01((t - 9.7) / 1.6));
    const um0 = S.umb || { x: 0, y: 0, s: 1 }, sc = T.lerp(1, 1.25, k5) * um0.s;
    const uw = base * .8 * sc, uh = uw * ar;
    const handX = T.lerp(hc.x + side * hc.h * .22, (ch[0].x + ch[1].x) / 2, k5);
    const handY = G - Math.max(hc.h, L0max(ch)) * 1.04 + um0.y * base;
    const handX2 = handX + um0.x * base;
    const um = { uw, uh, handX: handX2, handY, rimY: handY - (.8 - .42) * uh, topY: handY - (.8 - .02) * uh, hw: uw * .5, rot: .05 * Math.sin(t * 1.7) * (1 - k5) };
    return { G, ch, um, base };
  }

  function camera(W, H, t, L) {
    const tgt = s => {
      if (s === 0) return { x: W / 2, y: H / 2, z: 1 };
      if (s === 3) return { x: W / 2, y: H / 2 + H * .02, z: 1.08 };
      const c = L.ch[s === 1 ? 0 : 1];
      const fx = c.x + c.fx, fy = L.G + c.fy;
      const z = T.clamp(Math.min(W, H) * .26 / c.fw, 1.5, 2.4);
      return { x: fx, y: fy + H * .1 / z, z };
    };
    const s = shotOf(t), cam = tgt(s);   // hard cut between shots, no blend
    cam.z *= 1 + (t - SHOTS[s]) * .012;     // slow push-in inside a shot
    const hx = W / (2 * cam.z), hy = H / (2 * cam.z);
    cam.x = T.clamp(cam.x, hx, W - hx) + Math.sin(t * .7) * W * .003;
    cam.y = T.clamp(cam.y, hy, H - hy) + Math.cos(t * .9) * H * .002;
    return cam;
  }

  function drawSky(ctx, W, H, t, S, cam) {
    const p = SKY[S.mood] || SKY.silly, g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, p[0]); g.addColorStop(.6, p[1]); g.addColorStop(1, p[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W * .72, H * .12, 0, W * .72, H * .12, Math.max(W, H) * .6);
    glow.addColorStop(0, 'rgba(255,250,236,.45)'); glow.addColorStop(1, 'rgba(255,250,236,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    const hz = H * .92 - (cam.y - H / 2) * .1;
    for (const [amp, col, f, off] of [[.13, 'rgba(120,132,150,.35)', 2.2, 3], [.08, 'rgba(100,110,128,.45)', 3.6, 9]]) {
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 6) {
        const u = (x - (cam.x - W / 2) * .08) / W;
        ctx.lineTo(x, hz - H * amp * (.35 + fbm5(u * f, off, 0) * .9));
      }
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    }
    const haze = ctx.createLinearGradient(0, hz - H * .2, 0, hz);
    haze.addColorStop(0, 'rgba(230,232,232,0)'); haze.addColorStop(1, 'rgba(230,232,232,.7)');
    ctx.fillStyle = haze; ctx.fillRect(0, hz - H * .2, W, H * .2 + 2);
    const u2 = Math.max(W, H * .8);
    for (const L of [0, 1]) for (const c of CLOUDS) {
      if (c.layer !== L) continue;
      const cw = Math.round(u2 * c.s / 8) * 8, spr = cloudSprite(c, cw, S.mood), par = [.12, .25][L];
      ctx.globalAlpha = L ? 1 : .9;
      const span = W + spr.width;
      const x = (((c.x * span + t * c.sp * W * .02 - (cam.x - W / 2) * par) % span) + span) % span - spr.width;
      ctx.drawImage(spr, Math.round(x), Math.round(c.y * H - spr.height * .7 - (cam.y - H / 2) * par));
    }
    ctx.globalAlpha = 1;
  }

  // wet ground: darkening gradient, faint mirrored characters and umbrella, ripples where drops land
  function drawGround(ctx, W, H, t, L, S) {
    const G = L.G, g = ctx.createLinearGradient(0, G, 0, H * 1.3);
    const p = SKY[S.mood] || SKY.silly;
    g.addColorStop(0, p[2]); g.addColorStop(1, '#6f7886');
    ctx.fillStyle = g; ctx.fillRect(-W, G, W * 3, H);
    ctx.save();
    ctx.beginPath(); ctx.rect(-W, G, W * 3, H); ctx.clip();
    ctx.globalAlpha = .2;
    for (const c of L.ch) {
      ctx.save(); ctx.translate(c.x, G); ctx.scale(c.c.flip ? -1 : 1, -.55);
      ctx.drawImage(c.c.img, -c.w / 2, -c.h, c.w, c.h); ctx.restore();
    }
    const img = T.umbrella, um = L.um;
    if (img.naturalWidth) { ctx.save(); ctx.translate(um.handX, G + (G - um.handY) * .55); ctx.scale(1, -.55); ctx.drawImage(img, -.505 * um.uw, -.8 * um.uh, um.uw, um.uh); ctx.restore(); }
    ctx.restore();
    ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = Math.max(1, W * .002);
    for (let i = 0; i < 12; i++) {
      const k = (t * .9 + i * .37) % 1, x = W * (.05 + ((i * .618) % 1) * .9), y = G + H * (.01 + ((i * .382) % 1) * .06);
      ctx.globalAlpha = (1 - k) * .8;
      ctx.beginPath(); ctx.ellipse(x, y, W * .045 * k, H * .006 * k, 0, 0, 7); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }


  function jelly(t, phase, pop, J) {
    let j = .02 * J * Math.sin(t * 4.2 + phase);
    for (const tp of pop) if (t > tp) j += .07 * J * Math.exp(-(t - tp) * 3.2) * Math.sin((t - tp) * 17);
    return j;
  }

  function drawChar(ctx, t, c, G, phase, pop, J, over) {
    const j = jelly(t, phase, pop, J);
    ctx.save();
    ctx.translate(c.x, G);
    ctx.scale(1 + j, 1 - j * .9);
    ctx.fillStyle = '#1d2a5c22';
    ctx.beginPath(); ctx.ellipse(0, 0, c.w * .38, c.h * .025, 0, 0, 7); ctx.fill();
    ctx.save(); if (c.c.flip) ctx.scale(-1, 1);
    ctx.drawImage(c.c.img, -c.w / 2, -c.h, c.w, c.h);
    ctx.restore();
    over && over(c);
    ctx.restore();
  }

  function blush(ctx, c, a, t) {
    if (a <= 0) return;
    const fw = c.fw, px = Math.max(2, Math.round(fw * .04));
    for (const s of [-1, 1]) {
      const x = c.fx + s * fw * .4, y = c.fy + Math.max(c.fh * .9, fw * .2);
      ctx.globalAlpha = .3 * a; ctx.fillStyle = '#e88aa0';
      ctx.beginPath(); ctx.ellipse(x, y, fw * .19, fw * .08, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = .9 * a; ctx.fillStyle = '#c9405e';
      for (let l = -1; l <= 1; l++) for (let k = 0; k < 3; k++)
        if ((l + k) % 2 === 0 || k === 1) ctx.fillRect(Math.round(x + l * fw * .09 + (1 - k) * px), Math.round(y - px * 1.5 + k * px), px, px);
    }
    ctx.globalAlpha = 1;
  }

  // one symbol per character and mood, small wobble, no particle clouds
  const EMO = { silly: ['note', 'heart'], sad: [null, 'tear'], tsundere: ['anger', 'bang'] };
  function emotions(ctx, who, c, t, tp, mood) {
    const k = clamp01((t - tp) / .3); if (k <= 0) return;
    const pop = T.ease.back(k), fw = c.fw, px = fw * .065, x = c.fx, y = c.fy;
    const wob = .08 * Math.sin(t * 6 + who), name = (EMO[mood] || EMO.silly)[who];
    if (mood === 'sad' && who === 0) {           // gloom lines over the forehead
      ctx.save(); ctx.globalAlpha = .55 * k; ctx.fillStyle = '#4a5a8a';
      for (let i = 0; i < 5; i++) if (i !== 2) ctx.fillRect(Math.round(x - fw * .36 + i * fw * .18), Math.round(y - fw * .7), Math.max(2, Math.round(px * .5)), fw * (.3 + (i % 2) * .12));
      ctx.restore(); return;
    }
    if (name === 'tear') { const d = (t * .5) % 1; spr(ctx, 'tear', x - fw * .26, y + c.fh * .5 + d * fw * .4, px * .7, 0, pop, 1 - d * .7); return; }
    spr(ctx, name, x + fw * .8, y - fw * .7 + Math.sin(t * 3) * fw * .03, px, wob, pop * (name === 'anger' ? 1 + .06 * Math.sin(t * 9) : 1));
  }

  function drawUmbrella(ctx, um) {
    const img = T.umbrella; if (!img.naturalWidth) return;
    ctx.save(); ctx.translate(um.handX, um.handY); ctx.rotate(um.rot);
    ctx.drawImage(img, -.505 * um.uw, -.8 * um.uh, um.uw, um.uh);
    ctx.restore();
  }

  function drawRain(ctx, W, H, t, S, L) {
    const n = Math.round(T.clamp(110 * S.rain * Math.sqrt(W * H / (720 * 1280)), 20, 400));
    const u = Math.min(W, H), um = L.um;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < n; i++) {
      const d = DROPS[i], span = H + 120;
      const y = ((d.y * span + t * d.v * H * .75) % span) - 60;
      const x = d.x * W - y * .12;
      const dx = x - um.handX;
      if (Math.abs(dx) < um.hw * .97) {
        const curve = um.rimY - (um.rimY - um.topY) * Math.sqrt(1 - (dx / um.hw) ** 2);
        if (y > curve) {
          if (y < curve + u * .03) { ctx.fillStyle = '#ffffffcc'; const s = u * .006; ctx.fillRect(x - s * 2, curve - s, s, s); ctx.fillRect(x + s, curve - s * 1.6, s, s); }
          continue;
        }
      }
      if (y > L.G + u * .01) continue;
      if (d.line) {
        ctx.strokeStyle = '#f2efe9a0'; ctx.lineWidth = Math.max(1, u * .003);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + u * .006, y - u * .05); ctx.stroke();
      } else {
        const fs = u * (.026 + d.s * .022);
        ctx.font = `${fs}px "DotGothic16", monospace`;
        ctx.fillStyle = '#2b2f4a40'; ctx.fillText(d.g, x + fs * .08, y + fs * .08);
        ctx.fillStyle = d.tint < .08 ? '#e8a0b4' : '#f2efe9';
        ctx.fillText(d.g, x, y);
      }
    }
  }

  function hearts(ctx, W, H, t, L) {
    if (t < 10.8) return;
    const mx = (L.ch[0].x + L.ch[1].x) / 2, top = L.G - L.base * 1.0, px = L.base * .011;
    for (let i = 0; i < 3; i++) {
      const age = t - 10.8 - i * .5; if (age < 0) continue;
      const k = Math.min(1, age / 2.2);
      spr(ctx, 'heart', mx + (i - 1) * W * .06, top - k * H * .1, px, 0, 1, 1 - k * .8);
    }
  }

  function render(ctx, W, H, t, S) {
    const L = layout(W, H, t, S), cam = camera(W, H, t, L);
    last = { L, cam, W, H };
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawSky(ctx, W, H, t, S, cam);
    ctx.translate(W / 2, H / 2); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y);
    drawGround(ctx, W, H, t, L, S);
    const tA = 3.75, tB = 6.75;
    const order = L.ch[0].x < L.ch[1].x ? [0, 1] : [1, 0];
    for (const i of order) {
      const c = L.ch[i], tp = i === 0 ? tA : tB;
      drawChar(ctx, t, c, L.G, i * 1.7, [tp, 10.2 + i * .2], S.jelly, cc => {
        blush(ctx, cc, clamp01((t - (tp - .35)) / .6), t);
        emotions(ctx, i, cc, t, tp, S.mood);
      });
    }
    drawUmbrella(ctx, L.um);
    drawRain(ctx, W, H, t, S, L);
    hearts(ctx, W, H, t, L);
    ctx.restore();
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);

    ctx.restore();
  }

  let last = null;
  return { render, TOTAL, SHOTS, last: () => last };
})();
