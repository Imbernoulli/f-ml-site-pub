(function () {
  'use strict';
  var box = document.querySelector('.sess');
  if (!box) return;
  var tty = box.querySelector('.tty'), skin = box.dataset.skin, model = box.dataset.model || '';
  var pos = box.querySelector('.tty-pos'), fill = box.querySelector('.tty-rail i'), rail = box.querySelector('.tty-rail');
  var allBtn = box.querySelector('.tty-all');
  var LIMIT = +box.dataset.limit || 0;
  var steps = [], shown = 0, open = false, CHUNK = 60;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls.split(' ').filter(Boolean).map(function (c) { return 'y-' + c; }).join(' '); if (html != null) e.innerHTML = html; return e; }
  function clean(s) {
    s = String(s == null ? '' : s).replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/\r\n/g, '\n');
    if (s.indexOf('\r') >= 0) s = s.split('\n').map(function (l) { var k = l.lastIndexOf('\r'); return k >= 0 ? l.slice(k + 1) : l; }).join('\n');
    return s.replace(/\s+$/, '');
  }
  function one(s, n) { s = clean(s).split('\n')[0]; return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function count(n, word) { return n.toLocaleString('en-US') + ' ' + word + (n === 1 ? '' : 's'); }
  function inline(s) {
    return esc(s).replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/[*][*]([^*\n]+)[*][*]/g, '<b>$1</b>')
      .replace(/\[([^\]\n]+)\]\((https?:[^)\s]+)\)/g, '$1 <span class="y-dim">($2)</span>');
  }
  function md(text) {
    var out = [], parts = clean(text).split(/```[^\n]*\n?/);
    for (var k = 0; k < parts.length; k++) {
      if (k % 2) { out.push('<span class="y-cb">' + esc(parts[k].replace(/\n$/, '')) + '</span>'); continue; }
      out.push(parts[k].split('\n').map(function (l) {
        var h = /^(#{1,6})\s+(.*)$/.exec(l);
        if (h) return '<b class="y-h">' + inline(h[2]) + '</b>';
        return inline(l).replace(/^(\s*)[-*] /, '$1• ');
      }).join('\n'));
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n');
  }
  function fold(text, keep, cls, more) {
    var lines = clean(text).split('\n'), wrap = el('div', 'fold ' + (cls || ''));
    var pre = el('pre'), hidden = lines.length - keep;
    function draw(all) {
      pre.textContent = (all || hidden <= 0 ? lines : lines.slice(0, keep)).join('\n');
      if (btn) btn.textContent = all ? '▴ fewer lines' : (more || '… +') + count(hidden, 'line');
    }
    var btn = hidden > 0 ? el('button', 'more') : null;
    if (btn) { btn.type = 'button'; btn.onclick = function () { wrap.classList.toggle('y-on'); draw(wrap.classList.contains('y-on')); }; }
    if (open && hidden > 0) wrap.classList.add('y-on');
    draw(open);
    wrap.appendChild(pre); if (btn) wrap.appendChild(btn);
    return wrap;
  }
  function gut(mark, node, cls) {
    var row = el('div', 'row ' + (cls || '')); row.appendChild(el('span', 'gut', mark)); var b = el('div', 'body'); b.appendChild(node); row.appendChild(b); return row;
  }
  var THK = { claude: '✻', codex: '•', agy: '✦', kimi: '○', muse: '▹' };
  function think(x) {
    x = clean(x); var t = /^[*][*]([^*\n]+)[*][*][ \t]*\n{0,}/.exec(x), d = el('div');
    if (t) { d.appendChild(el('div', 'hd', esc(t[1]))); x = x.slice(t[0].length); }
    if (x) d.appendChild(fold(x, 3, 'thk'));
    return gut(THK[skin] || '✻', d, 'think');
  }
  function diff(a, b) {
    a = clean(a).split('\n'); b = clean(b).split('\n');
    var rows = [], n = a.length, m = b.length, i, j;
    if (n * m <= 60000) {
      var L = []; for (i = 0; i <= n; i++) { L.push(new Uint16Array(m + 1)); }
      for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
      i = 0; j = 0;
      while (i < n && j < m) {
        if (a[i] === b[j]) { rows.push([' ', a[i]]); i++; j++; }
        else if (L[i + 1][j] >= L[i][j + 1]) rows.push(['-', a[i++]]); else rows.push(['+', b[j++]]);
      }
      while (i < n) rows.push(['-', a[i++]]); while (j < m) rows.push(['+', b[j++]]);
    } else { a.forEach(function (l) { rows.push(['-', l]); }); b.forEach(function (l) { rows.push(['+', l]); }); }
    var add = rows.filter(function (r) { return r[0] === '+'; }).length, del = rows.filter(function (r) { return r[0] === '-'; }).length;
    var wrap = el('div', 'diff'), keep = 14, hidden = rows.length - keep;
    function draw(all) {
      wrap.innerHTML = '';
      (all || hidden <= 0 ? rows : rows.slice(0, keep)).forEach(function (r) {
        wrap.appendChild(el('div', r[0] === '+' ? 'add' : r[0] === '-' ? 'del' : 'ctx', '<i>' + r[0] + '</i>' + esc(r[1]) + '\n'));
      });
      if (hidden > 0) { var b2 = el('button', 'more', all ? '▴ fewer lines' : '… +' + count(hidden, 'line')); b2.type = 'button'; b2.onclick = function () { draw(!all); }; wrap.appendChild(b2); }
    }
    draw(open);
    return { node: wrap, add: add, del: del };
  }
  function added(text) { var d = diff('', text); d.del = 0; return d; }
  var KIND = { Bash: 'sh', bash: 'sh', run_command: 'sh', exec: 'sh', Read: 'read', read_file: 'read', ReadMediaFile: 'read', Write: 'write', write_file: 'write',
    Edit: 'edit', edit_file: 'edit', Grep: 'find', Glob: 'find', search: 'find', WebSearch: 'web', web_search: 'web', search_web: 'web', WebFetch: 'web',
    web_fetch: 'web', FetchURL: 'web', TodoList: 'todo', write_todos: 'todo', Agent: 'agent', invoke_subagent: 'agent', subagent_spawn: 'agent' };
  function arg(c) {
    var i = c.i; if (i == null) return ''; if (typeof i === 'string') return i;
    return { path: i.file_path || i.path || i.Path || '', cmd: i.command || i.CommandLine || '', note: i.description || i.toolSummary || '',
      old: i.old_string != null ? i.old_string : i.find != null ? i.find : i.Target, neu: i.new_string != null ? i.new_string : i.replace != null ? i.replace : i.Replacement,
      text: i.content != null ? i.content : i.Content, q: i.query || i.pattern || i.url || '' };
  }
  function first(i) {
    if (i == null) return ''; if (typeof i === 'string') return one(i, 140);
    var v = i.description || i.query || i.pattern || i.url || i.task_id || i.TaskId || i.prompt || i.Prompt || i.message || i.Message || i.reason || i.objective || '';
    if (!v) { var ks = Object.keys(i); v = ks.length ? ks.map(function (k) { return k + '=' + (typeof i[k] === 'object' ? JSON.stringify(i[k]) : i[k]); }).join(' ') : ''; }
    return one(v, 140);
  }
  function todos(i) {
    var mark = { completed: '☑', done: '☑', in_progress: '◐', pending: '☐' };
    return (i && i.todos || []).map(function (t) { return (mark[t.status] || '☐') + ' ' + (t.title || t.text || t.content || ''); }).join('\n');
  }
  function long(s, n) { s = clean(s); return s.indexOf('\n') >= 0 || s.length > n; }
  function unjson(s) {
    return s.replace(/\\(u[0-9a-fA-F]{4}|[^])/g, function (m, c) {
      return c === 'n' ? '\n' : c === 't' ? '\t' : c === 'r' ? '' : c.charAt(0) === 'u' && c.length === 5 ? String.fromCharCode(parseInt(c.slice(1), 16)) : c; });
  }
  function unwrap(o) {
    var m = /"output":\s*"/.exec(o); if (!m || !/^\s*\{/.test(o)) return null;
    var head = o.slice(0, m.index), body = o.slice(m.index + m[0].length), end = -1, i;
    for (i = 0; i < body.length; i++) { if (body.charAt(i) === '\\') { i++; continue; } if (body.charAt(i) === '"') { end = i; break; } }
    var lab = /"label":\s*"([^"]*)"/.exec(head), ex = /"exit_code":\s*(-?\d+)/.exec(head);
    return { label: lab ? lab[1] : '', exit: ex ? +ex[1] : 0, out: unjson(end >= 0 ? body.slice(0, end) : body).replace(/\s+$/, '') };
  }
  function codexOut(o) {
    o = clean(o).replace(/^Script (?:completed|failed)[^\n]*\n(?:Wall time [^\n]*\n)?(?:Output:\n)?\n?/, '');
    return o.split('\n').map(function (l) {
      var u = unwrap(l); if (!u) return l;
      var h = (u.label ? '[' + u.label + ']' : '') + (u.exit ? (u.label ? ' ' : '') + 'exit code ' + u.exit : '');
      return (h ? h + '\n' : '') + u.out;
    }).join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\s+|\s+$/g, '');
  }
  function museOut(o) { var u = unwrap(clean(o)); return u ? u.out + (u.exit ? '\nexit code ' + u.exit : '') : clean(o); }
  function agyOut(o) {
    return clean(o).replace(/^(?:(?:Created|Completed) At: \S+\n?)+/, '').replace(/^Command exited with code 0\.\n+(?:Command output:\n?)?/, '')
      .replace(/^Command exited with code (-?\d+)\.\n+(?:Command output:\n?)?/, 'exit code $1\n').replace(/^Log: file:\S+\n?/m, '');
  }
  var S = {
    claude: {
      banner: function () { return '<div class="y-bx"><span class="y-bt">Claude Code</span><span class="y-b1">' + esc(model) + '</span><span class="y-dim">/workspace</span></div>'; },
      say: function (x) { return gut('●', el('div', 'md', md(x)), 'say'); },
      user: function (x) { return gut('&gt;', fold(x, 2, 'u'), 'usr'); },
      task: function (t) { var d = el('div'); d.appendChild(gut('●', el('div', 'dim', esc(t.h)), 'tk')); if (t.o) d.appendChild(gut('⎿', fold(t.o, 3), 'res')); return d; },
      cmp: '✻ Conversation compacted',
      call: function (c) {
        var a = arg(c), k = KIND[c.n], d = el('div'), nm = { edit: 'Update' }[k] || c.n || 'Result', head, body = [];
        if (k === 'sh') { head = '<b>' + esc(c.n) + '</b>(' + esc(one(a.cmd, 240)) + ')'; if (long(a.cmd, 240)) body.push(fold(a.cmd, 0, 'cmd', '… the whole command, ')); }
        else if (k === 'edit') { var f = diff(a.old || '', a.neu || ''); head = '<b>Update</b>(' + esc(a.path) + ')'; body.push(el('div', 'sum', 'Updated ' + esc(a.path) + ' with ' + count(f.add, 'addition') + ' and ' + count(f.del, 'removal'))); body.push(f.node); }
        else if (k === 'write') { var w = added(a.text || ''); head = '<b>Write</b>(' + esc(a.path) + ')'; body.push(el('div', 'sum', 'Wrote ' + count(clean(a.text || '').split('\n').length, 'line') + ' to ' + esc(a.path))); body.push(w.node); }
        else if (k === 'read') head = '<b>' + esc(c.n) + '</b>(' + esc(a.path) + ')';
        else head = '<b>' + esc(nm) + '</b>(' + esc(first(c.i)) + ')';
        d.appendChild(gut('●', el('div', 'hd', head), 'tool'));
        if (k === 'agent' && /^\s*(?:\{"type": ?"text", ?"text": ?")?Async agent launched successfully/.test(c.o || '')) body.push(el('div', 'dim', 'Running in the background'));
        else if (k !== 'edit' && k !== 'write' && clean(c.o)) body.push(fold(c.o, k === 'read' ? 3 : 4));
        body.forEach(function (b, n) { d.appendChild(gut(n ? '' : '⎿', b, 'res')); });
        return d;
      }
    },
    codex: {
      banner: function () { return '<div class="y-bx"><span class="y-b1">&gt;_ OpenAI Codex</span><span><span class="y-dim">model:     </span>' + esc(model) + '</span><span><span class="y-dim">directory: </span>/workspace</span></div>'; },
      say: function (x) { return gut('•', el('div', 'md', md(x)), 'say'); },
      user: function (x) { return gut('›', fold(x, 2, 'u'), 'usr'); },
      task: function (t) { var d = el('div'); d.appendChild(gut('•', el('div', 'dim', esc(t.h)), 'tk')); if (t.o) d.appendChild(gut('└', fold(t.o, 3), 'res')); return d; },
      cmp: '• Context compacted',
      call: function (c) {
        var d = el('div'), head, body = [], o = c.n === 'exec' ? codexOut(c.o) : clean(c.o);
        if (c.n === 'exec') { var src = clean(arg(c)); head = '<b>Ran</b> <span class="y-cmd">' + esc(one(src, 240)) + '</span>'; if (long(src, 240)) body.push(fold(src, 0, 'cmd', '… the whole script, ')); }
        else if (c.n === 'clock.sleep') head = '<b>Waited</b> ' + Math.round(((c.i || {}).duration_ms || 0) / 1000) + 's';
        else if (c.n === 'wait') head = '<b>Waited</b> for cell ' + esc((c.i || {}).cell_id || '');
        else if (c.n === 'send_message_to_user_async') return S.codex.say((c.i || {}).message || '');
        else head = '<b>' + esc(c.n || 'Result') + '</b> ' + esc(first(c.i));
        d.appendChild(gut('•', el('div', 'hd', head), 'tool'));
        if (o) body.push(fold(o, 4));
        body.forEach(function (b, n) { d.appendChild(gut(n ? '' : '└', b, 'res')); });
        return d;
      }
    },
    agy: {
      banner: function () { return '<div class="y-ln"><span class="y-b1">Antigravity CLI</span>  <span class="y-dim">' + esc(model) + '  ·  /workspace</span></div>'; },
      say: function (x) { return gut('', el('div', 'md', md(x)), 'say'); },
      user: function (x) { var f = fold(x, 2, 'u'); f.querySelector('pre').insertAdjacentHTML('afterbegin', '<b class="y-you">you: </b>'); return gut('&gt;', f, 'usr'); },
      task: function (t) { var d = el('div'), o = agyOut(t.o); d.appendChild(gut('◉', el('div', 'hd', '<span class="y-k2">task:</span> ' + esc(t.h)), 'tk')); if (o) d.appendChild(gut('', fold(o, 4), 'res')); return d; },
      cmp: '· context compacted',
      call: function (c) {
        var a = arg(c), k = KIND[c.n], d = el('div'), i = c.i || {}, head = '<span class="y-k1">tool:</span> ' + esc(c.n), body = [], mark = '⚙';
        if (k === 'sh') { head += ' <span class="y-dim">' + esc(one(a.note, 120)) + '</span>'; body.push(fold('$ ' + clean(a.cmd), 2, 'cmd')); }
        else if (k === 'read') head += ' ' + esc(a.path) + (i.StartLine ? '<span class="y-dim">:' + i.StartLine + '-' + (i.EndLine || '') + '</span>' : '');
        else if (k === 'write') { head += ' ' + esc(a.path); body.push(added(a.text || '').node); }
        else if (k === 'edit') { head += ' ' + esc(a.path); body.push(diff(a.old || '', a.neu || '').node); }
        else if (c.n === 'manage_task' || c.n === 'schedule' || c.n === 'manage_subagents' || k === 'agent' || c.n === 'send_message') {
          mark = '◉'; head = '<span class="y-k2">task:</span> ' + esc(c.n) + ' ' + esc(c.n === 'manage_task' ? (i.Action || '') + ' ' + String(i.TaskId || '').replace(/^.*\//, '')
            : c.n === 'schedule' ? (i.DurationSeconds || '') + 's · ' + one(i.Prompt || '', 110) : first(i)); }
        else head += ' ' + esc(first(i));
        d.appendChild(gut(mark, el('div', 'hd', head), mark === '⚙' ? 'tool' : 'tk'));
        var o = agyOut(c.o);
        if (k !== 'write' && k !== 'edit' && o) body.push(fold(o, k === 'read' ? 3 : 4));
        body.forEach(function (b) { d.appendChild(gut('', b, 'res')); });
        return d;
      }
    },
    kimi: {
      banner: function () { return '<div class="y-bx"><span class="y-b1">Welcome to Kimi Code!</span><span><b class="y-dim">Directory: </b>/workspace</span><span><b class="y-dim">Model:     </b>' + esc(model) + '</span></div>'; },
      say: function (x) { return gut('●', el('div', 'md', md(x)), 'say'); },
      user: function (x) { return gut('❯', fold(x, 2, 'u'), 'usr'); },
      task: function (t) { var d = el('div'); d.appendChild(gut('●', el('div', 'hd', '<b class="y-p">' + esc(t.h) + '</b>'), 'tool')); if (t.o) d.appendChild(gut('', fold(t.o, 3), 'res')); return d; },
      cmp: 'Context compacted',
      call: function (c) {
        var a = arg(c), k = KIND[c.n], d = el('div'), head, body = [];
        if (k === 'sh') { head = '<b class="y-p">Ran a command</b><span class="y-dim"> · $ ' + esc(one(a.cmd, 220)) + '</span>'; if (long(a.cmd, 220)) body.push(fold(a.cmd, 0, 'cmd', '… the whole command, ')); }
        else { var v = k === 'todo' ? '' : a.path || a.q || first(c.i); head = 'Used <b class="y-p">' + esc(c.n || 'Tool') + '</b>' + (v ? '<span class="y-dim"> (' + esc(one(v, 120)) + ')</span>' : ''); }
        if (k === 'edit') body.push(diff(a.old || '', a.neu || '').node);
        else if (k === 'write') body.push(added(a.text || '').node);
        else if (k === 'todo' && todos(c.i)) body.push(fold(todos(c.i), 12));
        d.appendChild(gut('●', el('div', 'hd', head), 'tool'));
        if (k !== 'edit' && k !== 'write' && k !== 'todo' && clean(c.o)) body.push(fold(c.o, k === 'read' ? 3 : 4));
        body.forEach(function (b) { d.appendChild(gut('', b, 'res')); });
        return d;
      }
    },
    muse: {
      banner: function () { return '<div class="y-ln"><span class="y-b1">Muse Code</span>\n<span class="y-dim">muse: model ' + esc(model) + '\nmuse: workspace root: /workspace</span></div>'; },
      say: function (x) { return gut('', el('div', 'md', md(x)), 'say'); },
      user: function (x) { return gut('&gt;', fold(x, 2, 'u'), 'usr'); },
      task: function (t) { var d = el('div'); d.appendChild(gut('▸', el('div', 'dim', esc(t.h)), 'tk')); if (t.o) d.appendChild(gut('', fold(t.o, 3), 'res')); return d; },
      cmp: 'muse: context compacted',
      call: function (c) {
        var a = arg(c), k = KIND[c.n], d = el('div'), head = '<b>' + esc(c.n || 'result') + '</b>', body = [];
        if (k === 'sh') { head += ' <span class="y-dim">' + esc(one(a.note, 120)) + '</span>'; body.push(fold('$ ' + clean(a.cmd), 2, 'cmd')); }
        else if (k === 'edit') { head += ' ' + esc(a.path); body.push(diff(a.old || '', a.neu || '').node); }
        else if (k === 'write') { head += ' ' + esc(a.path); body.push(added(a.text || '').node); }
        else if (k === 'todo') { if (todos(c.i)) body.push(fold(todos(c.i), 12)); }
        else head += ' ' + esc(a.path || first(c.i));
        d.appendChild(gut('▸', el('div', 'hd', head), 'tool'));
        var o = museOut(c.o);
        if (k !== 'edit' && k !== 'write' && k !== 'todo' && o) body.push(fold(o, k === 'read' ? 3 : 4));
        body.forEach(function (b) { d.appendChild(gut('', b, 'res')); });
        return d;
      }
    }
  };
  var K = S[skin] || S.claude;
  function step(s, n) {
    var d = el('div', 'st st-' + s.r); d.id = 's' + (n + 1);
    if (s.r === 'gap') { d.innerHTML = '<span>⋯ ' + (s.n ? count(s.n, 'step') : 'later steps') + ' not shown ⋯</span>'; return d; }
    if (s.r === 'cmp') { d.innerHTML = '<span>' + esc(K.cmp) + '</span>'; return d; }
    if (s.r === 'u') { d.appendChild(K.user(s.x)); return d; }
    if (s.r === 't') { d.appendChild(K.task(s)); return d; }
    if (s.k) d.appendChild(think(s.k));
    if (s.x) d.appendChild(K.say(s.x));
    (s.c || []).forEach(function (c) { d.appendChild(K.call(c)); });
    return d;
  }
  var grp = null;
  function group(n) {
    var k = n; while (k < steps.length && steps[k].r === 's') k++;
    var g = el('div', 'grp'), b = el('button', 'more grp-h'), body = el('div', 'grp-b');
    b.type = 'button'; g.body = body; g.head = b; g.count = k - n;
    b.addEventListener('click', function () { unfold(g, body.hidden); });
    g.appendChild(b); g.appendChild(body); unfold(g, open);
    return g;
  }
  function unfold(g, on) {
    g.body.hidden = !on; g.head.setAttribute('aria-expanded', on);
    g.head.textContent = '⎿  ' + count(g.count, 'step') + ' of a helper agent' + (on ? '' : ' …');
  }
  function render(upto) {
    upto = Math.min(upto, LIMIT || steps.length, steps.length);
    var frag = document.createDocumentFragment();
    for (; shown < upto; shown++) {
      var node = step(steps[shown], shown);
      if (steps[shown].r !== 's') { grp = null; frag.appendChild(node); continue; }
      if (!grp) { grp = group(shown); frag.appendChild(grp); }
      grp.body.appendChild(node);
    }
    tty.insertBefore(frag, tail);
    if (shown >= (LIMIT || steps.length)) { tail.remove(); io && io.disconnect(); }
  }
  function redraw() { var n = shown; tty.querySelectorAll('.y-st, .y-grp').forEach(function (e) { e.remove(); }); shown = 0; grp = null; if (!tail.parentNode) tty.appendChild(tail); render(n); }
  function box_of(e) { return (e.offsetParent ? e : e.closest('.y-grp') || e).getBoundingClientRect(); }
  function where() {
    if (!pos || !steps.length) return;
    var top = (box.querySelector('.tty-bar') || box).getBoundingClientRect().bottom + 4, list = tty.querySelectorAll('.y-st'), lo = 0, hi = list.length - 1;
    while (lo < hi) { var mid = (lo + hi) >> 1; if (box_of(list[mid]).bottom > top) hi = mid; else lo = mid + 1; }
    var n = Math.min(steps.length, lo + 1);
    pos.textContent = 'step ' + n.toLocaleString('en-US') + ' of ' + steps.length.toLocaleString('en-US');
    if (fill) fill.style.width = (100 * n / steps.length) + '%';
  }
  function go(n) {
    n = Math.max(1, Math.min(steps.length, n)); render(n + CHUNK);
    var e = document.getElementById('s' + n), g = e && e.closest('.y-grp');
    if (g && g.body.hidden) unfold(g, true);
    if (e) e.scrollIntoView({ block: 'start' });
  }
  var top = document.querySelector('header.top'); if (top) box.style.setProperty('--top', top.offsetHeight + 'px');
  var tail = el('div', 'tail', '<span class="y-dim">…</span>'), io = null;
  tty.innerHTML = ''; tty.appendChild(el('div', 'ban', K.banner())); tty.appendChild(tail);
  fetch(box.dataset.src).then(function (r) { return r.json(); }).then(function (d) {
    steps = d.steps || [];
    if (d.kgap && !LIMIT) { var kg = el('div', 'st-gap kgap', '<span>⋯ reasoning of ' + count(d.kgap, 'step') + ' not shown ⋯</span>'); tty.insertBefore(kg, tail); }
    render(LIMIT || CHUNK);
    if (LIMIT) return;
    if ('IntersectionObserver' in window) { io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) render(shown + CHUNK); }, { rootMargin: '1200px' }); io.observe(tail); }
    else render(steps.length);
    var jump = function () { var h = /^#s(\d+)$/.exec(location.hash); if (h) { go(+h[1]); where(); } }; jump(); window.addEventListener('hashchange', jump);
    where(); window.addEventListener('scroll', where, { passive: true });
    if (rail) rail.addEventListener('click', function (e) { var r = rail.getBoundingClientRect(); go(Math.round(steps.length * (e.clientX - r.left) / r.width) || 1); });
    if (allBtn) allBtn.addEventListener('click', function () { open = !open; allBtn.setAttribute('aria-pressed', open); allBtn.textContent = open ? 'Fold output' : 'Unfold output'; redraw(); where(); });
  }).catch(function () { tail.innerHTML = '<span class="y-dim">The session could not be loaded.</span>'; });
})();
