(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  $$('.filter button').forEach(function (b) {
    b.addEventListener('click', function () {
      var a = b.getAttribute('data-filter');
      $$('.filter button').forEach(function (x) { x.classList.toggle('on', x === b); });
      $$('section.area[data-area]').forEach(function (s) { s.hidden = !!a && s.getAttribute('data-area') !== a; });
    });
  });
  var KW = /^(?:False|None|True|and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield|self)$/;
  var TOK = /(#.*$)|("""|''')|("(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?)|(@[\w.]+)|(\b\d[\w.]*\b)|([A-Za-z_]\w*)/g;
  function python(lines, open) {
    var out = []; open = open || null;
    for (var i = 0; i < lines.length; i++) {
      var s = lines[i], h = '', last = 0, prev = '';
      if (open) {
        var e = s.indexOf(open);
        if (e < 0) { out.push('<span class="tk-s">' + esc(s) + '</span>'); continue; }
        h = '<span class="tk-s">' + esc(s.slice(0, e + 3)) + '</span>'; last = e + 3; open = null;
      }
      TOK.lastIndex = last; var m;
      while ((m = TOK.exec(s))) {
        h += esc(s.slice(last, m.index)); last = TOK.lastIndex;
        if (m[1]) h += '<span class="tk-c">' + esc(m[1]) + '</span>';
        else if (m[2]) {
          var e2 = s.indexOf(m[2], last);
          if (e2 < 0) { h += '<span class="tk-s">' + esc(s.slice(m.index)) + '</span>'; open = m[2]; last = s.length; break; }
          h += '<span class="tk-s">' + esc(s.slice(m.index, e2 + 3)) + '</span>'; last = e2 + 3; TOK.lastIndex = last;
        }
        else if (m[3]) h += '<span class="tk-s">' + esc(m[3]) + '</span>';
        else if (m[4]) h += '<span class="tk-d">' + esc(m[4]) + '</span>';
        else if (m[5]) h += '<span class="tk-n">' + esc(m[5]) + '</span>';
        else if (KW.test(m[6])) h += '<span class="tk-k">' + m[6] + '</span>';
        else if (prev === 'def' || prev === 'class') h += '<span class="tk-f">' + m[6] + '</span>';
        else h += m[6];
        prev = m[6] || '';
      }
      out.push(h + esc(s.slice(last)));
    }
    python.open = open;
    return out;
  }
  function hl(lines, lang, open) { return (lang || 'python') === 'python' ? python(lines, open) : lines.map(esc); }
  var cache = {};
  function load(url) {
    if (!cache[url]) cache[url] = fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    return cache[url];
  }
  var LIMIT = 1500;
  function table(rows, box) {
    var cv = document.createElement('div'); cv.className = 'cv';
    var sc = document.createElement('div'); sc.className = 'scroller';
    var t = document.createElement('table'), shown = 0;
    function more() {
      var part = rows.slice(shown, shown + LIMIT).join(''); shown += LIMIT;
      t.insertAdjacentHTML('beforeend', part);
      if (shown >= rows.length && btn) btn.remove();
    }
    var btn = null;
    sc.appendChild(t); cv.appendChild(sc);
    if (rows.length > LIMIT) {
      btn = document.createElement('button'); btn.type = 'button'; btn.className = 'more';
      btn.textContent = 'Show the rest (' + (rows.length - LIMIT) + ' more lines)';
      btn.addEventListener('click', function () { while (shown < rows.length) more(); });
      cv.appendChild(btn);
    }
    more();
    box.innerHTML = ''; box.appendChild(cv);
    return sc;
  }
  function showFile(f, box) {
    var ed = {}, rows = [], last = 0;
    (f.ranges || []).forEach(function (r) { for (var i = r.start; i <= r.end; i++) ed[i] = 1; });
    var segs = f.segments || [{ start: 1, lines: f.code.replace(/\n$/, '').split('\n') }];
    var total = f.total || (segs[0].lines.length);
    var fold = function (n) { if (n > 0) rows.push('<tr class="fold"><td class="n"></td><td>⋮ ' + n + ' line' + (n > 1 ? 's' : '') + ' of the task\u2019s fixed code</td></tr>'); };
    segs.forEach(function (s) {
      fold(s.start - 1 - last);
      hl(s.lines, f.language, s.open).forEach(function (x, i) {
        var n = s.start + i;
        rows.push('<tr' + (ed[n] ? ' class="ed"' : '') + '><td class="n">' + n + '</td><td>' + (x || ' ') + '</td></tr>');
      });
      last = s.start + s.lines.length - 1;
    });
    fold(total - last);
    table(rows, box);
  }
  function showDiff(files, box) {
    var rows = [];
    files.forEach(function (f) {
      if (!f.diff) return;
      if (files.length > 1) rows.push('<tr class="fh"><td class="n"></td><td>' + esc(f.file) + '</td></tr>');
      var py = (f.language || 'python') === 'python' && !/\.(md|txt|json|ya?ml|toml|cfg|sh|c|cc|cpp|h|cu|cuh)$/.test(f.file);
      var a = 0, b = 0, blank = 0, hk = 0, sn = null, so = null;
      f.diff.replace(/\n$/, '').split('\n').forEach(function (l) {
        if (/^(---|\+\+\+) /.test(l)) return;
        var m = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(l);
        if (m) { a = +m[1]; b = +m[2]; blank = 0; sn = so = (f.opens || [])[hk++] || null;
          rows.push('<tr class="hunk"><td class="n"></td><td>' + esc(l) + '</td></tr>'); return; }
        var c = l.charAt(0), body = l.slice(1), h;
        if (!py) h = esc(body);
        else if (c === '-') { h = python([body], so)[0]; so = python.open; }
        else { h = python([body], sn)[0]; sn = python.open; if (c !== '+') { python([body], so); so = python.open; } }
        if (c === '+' && body.trim() === '') { blank++; b++; if (blank > 2) { if (blank === 3) rows.push('<tr class="add fold"><td class="n"></td><td>  ⋮ blank lines</td></tr>'); return; } }
        else { blank = 0; if (c === '+') b++; else if (c === '-') a++; else { a++; b++; } }
        rows.push('<tr class="' + (c === '+' ? 'add' : c === '-' ? 'del' : '') + '"><td class="n">' + (c === '-' ? '−' : b - 1) + '</td><td>' + (h || ' ') + '</td></tr>');
      });
    });
    table(rows, box);
  }
  function open(box) {
    var url = box.getAttribute('data-code'), k = +(box.getAttribute('data-file') || 0), mode = box.getAttribute('data-mode');
    box.setAttribute('aria-busy', 'true');
    load(url).then(function (d) {
      var f = d.files[k] || d.files[0];
      box.removeAttribute('aria-busy');
      if (mode === 'file') showFile(f, box); else showDiff(box.hasAttribute('data-file') ? [f] : d.files, box);
    }).catch(function () { box.innerHTML = '<p class="note">The code could not be loaded.</p>'; });
  }
  $$('.codebox').forEach(function (box) {
    var b = $('.open', box);
    if (b) b.addEventListener('click', function () { open(box); });
  });
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); if ($('.open', e.target)) open(e.target); } });
    }, { rootMargin: '200px' });
    $$('.codebox.auto').forEach(function (b) { io.observe(b); });
  }
  $$('.env').forEach(function (env) {
    var doc = $('.env-doc', env), pane = $('.env-code', env), path = $('.env-path', env), lines = $('.env-lines', env);
    $$('.file', env).forEach(function (b) {
      b.addEventListener('click', function () {
        $$('.file', env).forEach(function (x) { x.classList.toggle('on', x === b); });
        if (b.hasAttribute('data-prompt')) { doc.hidden = false; pane.hidden = true; path.textContent = 'The task prompt'; lines.textContent = ''; return; }
        doc.hidden = true; pane.hidden = false; path.textContent = b.getAttribute('data-path');
        lines.textContent = b.hasAttribute('data-lines') ? 'editable: ' + (/^\d/.test(b.getAttribute('data-lines')) ? 'lines ' : '') + b.getAttribute('data-lines') : 'fixed';
        pane.innerHTML = '<p class="note">Loading…</p>';
        load(b.getAttribute('data-env')).then(function (f) {
          if (!b.classList.contains('on')) return;
          if (f.whole) { var n = f.code.replace(/\n$/, '').split('\n').length; f.ranges = [{ start: 1, end: n }]; }
          showFile(f, pane);
          var first = (f.ranges && f.ranges[0]) ? f.ranges[0].start : 0, sc = $('.scroller', pane);
          if (first > 12 && sc) { var tr = sc.querySelectorAll('tr')[Math.max(0, first - 4)]; if (tr) sc.scrollTop = tr.offsetTop; }
        }).catch(function () { pane.innerHTML = '<p class="note">The file could not be loaded.</p>'; });
        if (window.matchMedia('(max-width: 860px)').matches) env.querySelector('.env-pane').scrollIntoView({ block: 'nearest' });
      });
    });
  });
  $$('pre.code').forEach(function (p) {
    var c = $('code', p); if (!c) return;
    c.innerHTML = hl(c.textContent.split('\n'), p.getAttribute('data-lang')).join('\n');
  });
  $$('[data-views]').forEach(function (box) {
    var pick = function (v) {
      $$('.fv', box).forEach(function (p) { p.hidden = p.getAttribute('data-view') !== v; });
      $$('[data-show]', box).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-show') === v); });
    };
    $$('[data-show]', box).forEach(function (b) { b.addEventListener('click', function () { pick(b.getAttribute('data-show')); }); });
    var sel = $('select[data-pick]', box);
    if (sel) sel.addEventListener('change', function () { pick(sel.value); });
  });
  $$('.fig').forEach(function (f) {
    var tip = $('.fig-tip', f);
    $$('[data-only-set]', f).forEach(function (b) {
      b.addEventListener('click', function () {
        var v = b.getAttribute('data-only-set');
        if (f.getAttribute('data-only') === v) f.removeAttribute('data-only'); else f.setAttribute('data-only', v);
        $$('[data-only-set]', f).forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-only-set') === f.getAttribute('data-only')); });
      });
    });
    var show = function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
      if (tip && t && f.contains(t)) tip.textContent = t.getAttribute('data-tip');
    };
    f.addEventListener('mouseover', show); f.addEventListener('click', show);
  });
  $$('.toc').forEach(function (nav) {
    var links = $$('a', nav), heads = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
    var due = 0, cur;
    var mark = function () {
      due = 0;
      var k = -1, i;
      for (i = 0; i < heads.length; i++) { if (heads[i] && heads[i].getBoundingClientRect().top <= 112) k = i; }
      var a = k < 0 ? null : links[k];
      if (a === cur) return;
      cur = a;
      links.forEach(function (x) { x.removeAttribute('aria-current'); x.classList.remove('on'); });
      if (!a) return;
      a.setAttribute('aria-current', 'location');
      var up = a.parentNode.parentNode.parentNode;
      if (up && up.tagName === 'LI' && up.firstElementChild !== a) up.firstElementChild.classList.add('on');
    };
    window.addEventListener('scroll', function () { if (!due) due = window.requestAnimationFrame(mark); }, { passive: true });
    mark();
  });
})();
