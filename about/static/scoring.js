(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function framed(draw) {
    var pend = 0;
    return function () { if (!pend) pend = window.requestAnimationFrame(function () { pend = 0; draw(); }); };
  }
  $$('.sc-rec').forEach(function (fig) {
    var hot = [];
    function clear() { hot.forEach(function (x) { x.classList.remove('hot'); }); hot = []; }
    function mark(e) {
      var t = e.target && e.target.closest ? e.target.closest('.sc-dot') : null;
      if (t && hot.indexOf(t) >= 0) return;
      clear();
      if (!t) return;
      hot = $$('.sc-dot[data-s="' + t.getAttribute('data-s') + '"][data-k="' + t.getAttribute('data-k') + '"]', fig);
      hot.forEach(function (x) { x.classList.add('hot'); });
    }
    fig.addEventListener('mouseover', mark); fig.addEventListener('click', mark); fig.addEventListener('mouseleave', clear);
    $$('.sc-k', fig).forEach(function (b) {
      b.addEventListener('click', function () {
        var s = b.getAttribute('data-s'), on = fig.getAttribute('data-on') === s;
        if (on) fig.removeAttribute('data-on'); else fig.setAttribute('data-on', s);
        $$('.sc-k', fig).forEach(function (x) { x.setAttribute('aria-pressed', !on && x === b ? 'true' : 'false'); });
      });
    });
  });
  $$('.sc-sum').forEach(function (fig) {
    var sets = $$('.sc-set', fig).map(function (el) {
      return {
        el: el, fail: $('.sc-fail', el), pv: $('.sc-pv', el), po: $('.sc-term.pen output', el), eq: $('.sc-eq', el), val: $('.sc-set-v', el), bar: $('.sc-bar i', el),
        terms: $$('.sc-term:not(.pen)', el).map(function (t) { return { v: $('.sc-tv', t), out: $('output', t), w: $('.sc-w', t) }; })
      };
    });
    var marks = $$('.sc-tm', fig), tv = $('.sc-task-v', fig), tb = $('.sc-bar.big > i:not(.sc-tm)', fig);
    function draw() {
      var sum = 0;
      sets.forEach(function (s, i) {
        var a = 0, b = 0;
        s.terms.forEach(function (t) {
          var v = +t.v.value / 100, w = +t.w.getAttribute('data-w');
          t.out.textContent = v.toFixed(2); a += v * w; b += w;
        });
        var mean = a / b, pen = +s.pv.value / 100, failed = s.fail.checked, v = failed ? 0 : mean * pen;
        s.po.textContent = '\u00d7 ' + pen.toFixed(2);
        s.eq.textContent = failed ? 'fails on this setting' : 'mean ' + mean.toFixed(2) + ' \u00d7 penalty ' + pen.toFixed(2);
        s.val.textContent = v.toFixed(2); s.bar.style.transform = 'scaleX(' + v.toFixed(4) + ')';
        s.el.classList.toggle('failed', failed);
        marks[i].style.left = (100 * v).toFixed(2) + '%';
        sum += v;
      });
      var task = sum / sets.length;
      tv.textContent = task.toFixed(2); tb.style.transform = 'scaleX(' + task.toFixed(4) + ')';
    }
    var ask = framed(draw);
    fig.addEventListener('input', ask); fig.addEventListener('change', ask);
    $$('.sc-w', fig).forEach(function (b) {
      b.addEventListener('click', function () {
        var w = +b.getAttribute('data-w') % 3 + 1;
        b.setAttribute('data-w', String(w)); b.textContent = 'w = ' + w; ask();
      });
    });
  });
})();
