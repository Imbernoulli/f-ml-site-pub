(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  $$('.vc').forEach(function (root) {
    var cfg = JSON.parse($('.vc-data', root).textContent);
    var stage = $('.vc-stage', root), ca = $('.vc-ca', stage), cb = $('.vc-cb', stage), opaque = { alpha: false };
    var actx = ca.getContext('2d', opaque), bctx = cb.getContext('2d', opaque);
    var boxEl = $('.vc-box', root), divEl = $('.vc-div', root), tagL = $('.vc-tagl', root), tagR = $('.vc-tagr', root);
    var selA = $('.vc-a', root), selB = $('.vc-b', root);
    var playBtn = $('.vc-play', root), seek = $('.vc-seek', root), timeEl = $('.vc-time', root);
    var video = $('.vc-video', root), bar = $('.vc-bar', root);
    var details = $$('.vc-d', root).map(function (el) { var c = $('canvas', el); return { el: el, c: c, ctx: c.getContext('2d', opaque), m: +el.getAttribute('data-m') }; });
    var SW = cfg.src[0], SH = cfg.src[1], TW = cfg.tile[0], TH = cfg.tile[1], last = cfg.frames - 1;
    var rows = 1 + Math.floor(Math.max.apply(null, cfg.methods.map(function (m) { return m.tile; })) / cfg.cols);
    var film = document.createElement('canvas'), fctx; film.width = TW * cfg.cols; film.height = TH * rows; fctx = film.getContext('2d', opaque);
    var clip = null, still = null, A = +selA.value, B = +selB.value, split = 0.5, box = null, cut = null, frame = 0, have = false;
    var ready = false, wanted = false, seeking = false, next = null, playing = false, primed = false, dead = false;
    ca.width = cb.width = TW; ca.height = cb.height = TH;
    [actx, bctx].concat(details.map(function (d) { return d.ctx; })).forEach(function (c) { c.imageSmoothingEnabled = false; });
    function tile(m) { var t = cfg.methods[m].tile; return { x: (t % cfg.cols) * TW, y: Math.floor(t / cfg.cols) * TH }; }
    function source() {
      if (ready && video.readyState >= 2) return video;
      return still && still.complete && still.naturalWidth ? still : null;
    }
    function take() {
      var s = source(); if (!s) return false;
      fctx.drawImage(s, 0, 0, film.width, film.height); have = true; return true;
    }
    function paintA() { var t = tile(A); if (have) actx.drawImage(film, t.x, t.y, TW, TH, 0, 0, TW, TH); }
    function paintB() { var t = tile(B); if (have) bctx.drawImage(film, t.x, t.y, TW, TH, 0, 0, TW, TH); }
    function paintD() {
      if (!have) return;
      details.forEach(function (d) { var t = tile(d.m); d.ctx.drawImage(film, t.x + cut[0], t.y + cut[1], cut[2], cut[3], 0, 0, cut[2], cut[3]); });
    }
    function paint() { paintA(); paintB(); paintD(); }
    function draw() { if (take()) paint(); }
    function fit() {
      var w = Math.round(box[2] * TW / SW), h = Math.round(box[3] * TH / SH);
      cut = [clamp(Math.round(box[0] * TW / SW), 0, TW - w), clamp(Math.round(box[1] * TH / SH), 0, TH - h), w, h];
      details.forEach(function (d) {
        if (d.c.width !== w || d.c.height !== h) { d.c.width = w; d.c.height = h; d.c.style.aspectRatio = box[2] + ' / ' + box[3]; d.ctx.imageSmoothingEnabled = false; }
      });
    }
    function labels() {
      tagL.textContent = cfg.methods[A].name; tagR.textContent = cfg.methods[B].name;
      selA.value = String(A); selB.value = String(B);
      details.forEach(function (d) {
        d.el.classList.toggle('on-a', d.m === A); d.el.classList.toggle('on-b', d.m === B);
        var mark = $('em', d.el);
        mark.textContent = d.m === A && d.m === B ? 'both sides' : d.m === A ? 'left' : d.m === B ? 'right' : '';
      });
    }
    function place() {
      boxEl.style.left = (box[0] / SW * 100) + '%'; boxEl.style.top = (box[1] / SH * 100) + '%';
      boxEl.style.width = (box[2] / SW * 100) + '%'; boxEl.style.height = (box[3] / SH * 100) + '%';
      line();
    }
    function line() {
      var at = (split * 100).toFixed(2) + '%', by = 'inset(0 0 0 ' + at + ')';
      divEl.style.left = at; cb.style.webkitClipPath = by; cb.style.clipPath = by;
      divEl.setAttribute('aria-valuenow', String(Math.round(split * 100)));
    }
    function clock() {
      seek.value = String(frame); timeEl.textContent = (frame / cfg.fps).toFixed(2) + ' s';
      seek.setAttribute('aria-valuetext', timeEl.textContent);
    }
    function want() {
      if (wanted || dead) return; wanted = true;
      root.classList.add('busy'); video.preload = 'auto'; video.src = cfg.base + clip.video; video.load();
    }
    function kick() {
      if (ready || dead) return;
      want();
      var p = null;
      try { p = video.play(); } catch (e) { p = null; }
      if (p && p.then) p.then(function () {}, function () {});
    }
    function settle() {
      ready = true; root.classList.remove('busy');
      if (playing) start(); else go(frame);
    }
    video.addEventListener('loadeddata', function () {
      if (primed) return; primed = true;
      if (playing) { settle(); return; }
      var hold = function () { video.pause(); settle(); };
      if (!video.paused) { hold(); return; }
      var p = null;
      try { p = video.play(); } catch (e) { p = null; }
      if (p && p.then) p.then(hold, settle); else hold();
    });
    video.addEventListener('error', function () {
      if (!video.getAttribute('src')) return;
      dead = true; ready = false; playing = false; root.classList.remove('busy'); bar.hidden = true; draw();
    });
    video.addEventListener('seeked', function () {
      seeking = false; draw();
      if (next !== null) { var f = next; next = null; go(f); }
    });
    function go(f) {
      frame = clamp(Math.round(f), 0, last); clock();
      if (!ready) { want(); return; }
      if (seeking) { next = frame; return; }
      seeking = true; video.currentTime = (frame + 0.5) / cfg.fps;
    }
    var drawn = -1;
    function tick(now, meta) {
      if (!playing) return;
      var t = meta && typeof meta.mediaTime === 'number' ? meta.mediaTime : video.currentTime;
      var f = clamp(Math.floor(t * cfg.fps + 0.001), 0, last);
      if (f !== drawn) { drawn = f; frame = f; clock(); draw(); }
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(tick); else window.requestAnimationFrame(tick);
    }
    function start() {
      drawn = -1;
      var p = video.play();
      if (p && p.then) p.then(tick, function () { stop(); }); else tick();
    }
    function play() {
      playing = true; playBtn.textContent = 'Pause'; playBtn.setAttribute('aria-pressed', 'true');
      if (ready) start(); else kick();
    }
    function stop() {
      playing = false; playBtn.textContent = 'Play'; playBtn.setAttribute('aria-pressed', 'false');
      if (ready) { video.pause(); go(clamp(Math.floor(video.currentTime * cfg.fps + 0.001), 0, last)); }
    }
    function show(i, load) {
      clip = cfg.clips[i];
      if (playing) stop();
      if (video.getAttribute('src')) { video.pause(); video.removeAttribute('src'); video.load(); }
      ready = false; wanted = false; seeking = false; next = null; primed = false;
      box = clip.box.slice(); frame = clip.frame; split = 0.5;
      $$('.vc-clip', root).forEach(function (b, k) { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
      var img = new Image(); still = img;
      var shown = function () { if (still === img && !(ready && video.readyState >= 2)) draw(); };
      img.src = cfg.base + clip.still;
      if (img.decode) img.decode().then(shown, shown); else img.onload = shown;
      fit(); place(); clock(); labels();
      if (take()) paint(); else paintD();
      if (load) want();
    }
    var down = null, due = 0, held = null, dueBox = 0;
    function setSplit(e) {
      split = clamp((e.clientX - down.left) / down.width, 0, 1);
      if (!due) due = window.requestAnimationFrame(function () { due = 0; line(); });
    }
    function moveBox(x, y) {
      box = [Math.round(clamp(x, 0, SW - box[2])), Math.round(clamp(y, 0, SH - box[3])), box[2], box[3]];
      if (!dueBox) dueBox = window.requestAnimationFrame(function () { dueBox = 0; fit(); place(); paintD(); });
    }
    boxEl.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      var r = stage.getBoundingClientRect();
      held = { id: e.pointerId, x: e.clientX, y: e.clientY, bx: box[0], by: box[1], kx: SW / r.width, ky: SH / r.height };
      try { boxEl.setPointerCapture(held.id); } catch (err) { held.free = true; }
      boxEl.classList.add('held'); e.preventDefault(); e.stopPropagation();
    });
    boxEl.addEventListener('pointermove', function (e) {
      if (!held || e.pointerId !== held.id) return;
      moveBox(held.bx + (e.clientX - held.x) * held.kx, held.by + (e.clientY - held.y) * held.ky);
    });
    function letGo(e) {
      if (!held || e.pointerId !== held.id) return;
      held = null; boxEl.classList.remove('held');
    }
    boxEl.addEventListener('pointerup', function (e) { letGo(e); e.stopPropagation(); });
    boxEl.addEventListener('pointercancel', letGo);
    boxEl.addEventListener('keydown', function (e) {
      var dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0, dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
      if (!dx && !dy) return;
      e.preventDefault(); moveBox(box[0] + dx * 16, box[1] + dy * 16);
    });
    stage.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      var r = stage.getBoundingClientRect();
      down = { x: e.clientX, id: e.pointerId, left: r.left, top: r.top, width: r.width, height: r.height, moved: e.target === divEl || divEl.contains(e.target) };
      if (down.moved) { try { stage.setPointerCapture(down.id); } catch (err) { down.moved = true; } e.preventDefault(); }
    });
    stage.addEventListener('pointermove', function (e) {
      if (!down || e.pointerId !== down.id) return;
      if (!down.moved && Math.abs(e.clientX - down.x) > 6) { down.moved = true; try { stage.setPointerCapture(down.id); } catch (err) { down.moved = true; } }
      if (down.moved) setSplit(e);
    });
    stage.addEventListener('pointerup', function (e) {
      if (!down || e.pointerId !== down.id) return;
      if (!down.moved) {
        var px = (e.clientX - down.left) / down.width * SW, py = (e.clientY - down.top) / down.height * SH;
        box = [Math.round(clamp(px - box[2] / 2, 0, SW - box[2])), Math.round(clamp(py - box[3] / 2, 0, SH - box[3])), box[2], box[3]];
        fit(); place(); paintD();
      }
      down = null;
    });
    stage.addEventListener('pointercancel', function () { down = null; });
    divEl.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowLeft' ? -0.02 : e.key === 'ArrowRight' ? 0.02 : 0;
      if (!d) return;
      e.preventDefault(); split = clamp(split + d, 0, 1); line();
    });
    selA.addEventListener('change', function () { A = +selA.value; labels(); paintA(); });
    selB.addEventListener('change', function () { B = +selB.value; labels(); paintB(); });
    details.forEach(function (d) {
      d.el.addEventListener('click', function () { if (d.m === 0) { A = 0; labels(); paintA(); } else { B = d.m; labels(); paintB(); } });
    });
    playBtn.addEventListener('click', function () { if (playing) stop(); else play(); });
    seek.addEventListener('input', function () { if (playing) stop(); kick(); go(+seek.value); });
    $$('.vc-step', root).forEach(function (b) {
      b.addEventListener('click', function () { if (playing) stop(); kick(); go(frame + (+b.getAttribute('data-d'))); });
    });
    $('.vc-reset', root).addEventListener('click', function () {
      if (playing) stop();
      box = clip.box.slice(); fit(); place(); paintD(); kick(); go(clip.frame);
    });
    $$('.vc-clip', root).forEach(function (b, k) { b.addEventListener('click', function () { show(k, true); kick(); }); });
    show(0, false);
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (en) { if (en.isIntersecting) { io.disconnect(); want(); } });
      }, { rootMargin: '300px' });
      io.observe(root);
    } else want();
  });
})();
