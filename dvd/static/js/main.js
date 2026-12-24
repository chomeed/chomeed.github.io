// DVD project page: selectors, the curve draw-in, the interactive method figure, the walk-through, small bar charts.
(function () {
  'use strict';

  var each = function (sel, fn, root) { Array.prototype.slice.call((root || document).querySelectorAll(sel)).forEach(fn); };
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Run `fn` once when `el` is first scrolled into view.
  function whenSeen(el, fn, threshold) {
    if (!('IntersectionObserver' in window)) { fn(); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { io.disconnect(); fn(); } });
    }, { threshold: threshold || 0.35 });
    io.observe(el);
  }

  function activate(buttons, current) {
    buttons.forEach(function (b) {
      var on = b === current;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  // ---------------------------------------------------------------- videos with a task selector
  var playerButtons = Array.prototype.slice.call(document.querySelectorAll('[data-player]'));
  playerButtons.forEach(function (b) {
    b.addEventListener('click', function () {
      var video = document.getElementById(b.getAttribute('data-player'));
      var base = b.getAttribute('data-base');
      video.pause();
      video.setAttribute('poster', base + '.jpg');
      var sources = video.querySelectorAll('source');
      sources[0].setAttribute('src', base + '.webm');
      sources[1].setAttribute('src', base + '.mp4');
      video.load();
      if (video.hasAttribute('data-autoplay') && !reducedMotion) { video.play().catch(function () {}); }
      activate(playerButtons.filter(function (o) { return o.getAttribute('data-player') === b.getAttribute('data-player'); }), b);
    });
  });

  // A video marked data-autoplay plays while it is on screen and pauses when it is not.
  if ('IntersectionObserver' in window && !reducedMotion) {
    each('video[data-autoplay]', function (v) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { v.play().catch(function () {}); } else { v.pause(); }
        });
      }, { threshold: 0.6 }).observe(v);
    });
  }

  // ---------------------------------------------------------------- collapsible table, copy button
  each('.toggle', function (t) {
    var target = document.getElementById(t.getAttribute('aria-controls'));
    t.addEventListener('click', function () {
      var open = target.hidden;
      target.hidden = !open;
      var cap = document.getElementById('vinit-caption');
      if (cap) { cap.hidden = !open; }
      t.setAttribute('aria-expanded', open ? 'true' : 'false');
      t.textContent = open ? 'Hide the full table' : 'Show the full table';
    });
  });

  each('.copy', function (c) {
    c.addEventListener('click', function () {
      var text = document.getElementById(c.getAttribute('data-copy')).textContent;
      var done = function () { c.textContent = 'Copied'; setTimeout(function () { c.textContent = 'Copy'; }, 1500); };
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, function () {}); }
    });
  });

  // ---------------------------------------------------------------- sidebar: mark the section in view
  var links = Array.prototype.slice.call(document.querySelectorAll('.sidebar a'));
  if (links.length && 'IntersectionObserver' in window) {
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          links.forEach(function (a) { a.classList.remove('is-active'); });
          byId[e.target.id].classList.add('is-active');
        }
      });
    }, { rootMargin: '-20% 0px -70% 0px' });
    Object.keys(byId).forEach(function (id) { var el = document.getElementById(id); if (el) { spy.observe(el); } });
  }

  // ---------------------------------------------------------------- curve draw-in
  // Each plot is the paper's own figure. An "axes only" copy of every panel sits on top of it and is wiped away
  // from left to right when the figure is first seen, so the axes are there from the start and the curves draw in.
  // Boxes are [left, top, width, height] of each panel's inside, in percent of the image.
  var PANELS = {
    sim_results: [[6.855, 13.333, 15.875, 28.116], [24.654, 13.333, 15.875, 28.116], [42.514, 13.333, 15.875, 28.116], [60.373, 13.333, 15.815, 28.116], [82.441, 13.333, 15.875, 28.116],
                  [6.855, 53.043, 15.875, 28.261], [24.654, 53.043, 15.875, 28.261], [42.514, 53.043, 15.875, 28.261], [60.373, 53.043, 15.815, 28.261], [82.441, 53.043, 15.875, 28.261]],
    real_results: [[14.444, 8.819, 39.145, 62.362], [58.803, 8.819, 39.06, 62.362]],
    longer_chunks: [[20.764, 9.689, 76.815, 70.75]],
    wm_step_ablation: [[17.61, 8.759, 80.252, 76.095]],
    ranking: [[10.987, 2.965, 88.397, 77.358]]
  };

  each('[data-draw]', function (el) {
    var name = el.getAttribute('data-draw');
    var boxes = PANELS[name];
    if (!boxes || reducedMotion) { return; }
    boxes.forEach(function (b) {
      var cover = document.createElement('span');
      cover.className = 'cover';
      cover.style.left = b[0] + '%'; cover.style.top = b[1] + '%'; cover.style.width = b[2] + '%'; cover.style.height = b[3] + '%';
      var im = document.createElement('img');
      im.src = 'static/images/' + name + '_axes.png'; im.alt = '';
      im.style.width = (10000 / b[2]) + '%'; im.style.height = (10000 / b[3]) + '%';
      im.style.left = (-100 * b[0] / b[2]) + '%'; im.style.top = (-100 * b[1] / b[3]) + '%';
      cover.appendChild(im); el.appendChild(cover);
    });
    whenSeen(el, function () { setTimeout(function () { el.classList.add('is-drawn'); }, 250); }, 0.4);
  });

  // "Replay" buttons (preview page): data-replay names the id of a draw-in figure or a bar chart.
  each('[data-replay]', function (b) {
    b.addEventListener('click', function () {
      var el = document.getElementById(b.getAttribute('data-replay'));
      var cls = el.hasAttribute('data-draw') ? 'is-drawn' : 'is-grown';
      el.classList.add('no-transition'); el.classList.remove(cls);
      void el.offsetWidth;                                  // restart the transition
      el.classList.remove('no-transition');
      setTimeout(function () { el.classList.add(cls); }, 60);
    });
  });

  // ---------------------------------------------------------------- interactive method figure
  each('.hotspots', function (wrap) {
    var info = document.getElementById(wrap.getAttribute('data-info'));
    var idle = info ? info.innerHTML : '';
    var spots = Array.prototype.slice.call(wrap.querySelectorAll('.hotspot'));
    var pinned = null;
    function show(s) {
      spots.forEach(function (o) { o.classList.toggle('is-on', o === s); });
      if (info) { info.innerHTML = s ? '<strong>' + s.getAttribute('data-title') + '</strong> ' + s.getAttribute('data-text') : idle; }
    }
    spots.forEach(function (s) {
      s.addEventListener('mouseenter', function () { show(s); });
      s.addEventListener('focus', function () { show(s); });
      s.addEventListener('click', function () { pinned = (pinned === s) ? null : s; show(pinned); });     // tap to pin on touch screens
    });
    wrap.addEventListener('mouseleave', function () { show(pinned); });
  });

  // ---------------------------------------------------------------- walk-through: previous / next buttons and dots
  each('.walk', function (walk) {
    var track = walk.querySelector('.walk-track');
    var cards = Array.prototype.slice.call(track.children);
    var dots = Array.prototype.slice.call(walk.querySelectorAll('.walk-dot'));
    var prev = walk.querySelector('.walk-prev'), next = walk.querySelector('.walk-next');
    function current() {
      var x = track.scrollLeft + track.clientWidth / 2, best = 0, dist = Infinity;
      cards.forEach(function (c, i) { var d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - x); if (d < dist) { dist = d; best = i; } });
      return best;
    }
    function go(i) {
      i = Math.max(0, Math.min(cards.length - 1, i));
      track.scrollTo({ left: cards[i].offsetLeft - (track.clientWidth - cards[i].offsetWidth) / 2, behavior: reducedMotion ? 'auto' : 'smooth' });
    }
    function mark() {
      var i = current();
      dots.forEach(function (d, k) { d.classList.toggle('is-active', k === i); });
      if (prev) { prev.disabled = i === 0; }
      if (next) { next.disabled = i === cards.length - 1; }
    }
    if (prev) { prev.addEventListener('click', function () { go(current() - 1); }); }
    if (next) { next.addEventListener('click', function () { go(current() + 1); }); }
    dots.forEach(function (d, k) { d.addEventListener('click', function () { go(k); }); });
    track.addEventListener('scroll', function () { window.requestAnimationFrame(mark); });
    mark();
  });

  // ---------------------------------------------------------------- small grouped bar charts (preview page)
  // <div class="bars" data-bars='{"max":100,"unit":"%","groups":[...],"series":[{"name":..,"color":..,"values":[...]}]}'>
  each('.bars[data-bars]', function (el) {
    var cfg = JSON.parse(el.getAttribute('data-bars'));
    var W = 760, H = 330, L = 46, R = 12, T = 22, B = 46, ns = 'http://www.w3.org/2000/svg';
    var pw = W - L - R, ph = H - T - B, G = cfg.groups.length, S = cfg.series.length;
    var gw = pw / G, bw = Math.min(46, (gw * 0.74) / S), gap = 2;
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', cfg.label || 'Bar chart');
    function add(tag, attrs, text) {
      var n = document.createElementNS(ns, tag);
      Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
      if (text !== undefined) { n.textContent = text; }
      svg.appendChild(n); return n;
    }
    var y = function (v) { return T + ph * (1 - v / cfg.max); };
    for (var t = 0; t <= cfg.max; t += cfg.max / 4) {
      add('line', { x1: L, x2: W - R, y1: y(t), y2: y(t), class: t === 0 ? 'axis' : 'grid' });
      add('text', { x: L - 8, y: y(t) + 4, class: 'tick', 'text-anchor': 'end' }, String(t));
    }
    cfg.groups.forEach(function (g, gi) {
      var x0 = L + gi * gw + (gw - (S * bw + (S - 1) * gap)) / 2;
      add('text', { x: L + gi * gw + gw / 2, y: H - B + 22, class: 'group', 'text-anchor': 'middle' }, g);
      cfg.series.forEach(function (s, si) {
        var v = s.values[gi]; if (v === null || v === undefined) { return; }
        var x = x0 + si * (bw + gap), h = Math.max(1, ph * v / cfg.max);
        var r = add('rect', { x: x, y: y(v), width: bw, height: h, rx: Math.min(4, h / 2), fill: s.color, class: 'bar', style: 'transition-delay:' + (gi * 90 + si * 40) + 'ms' });
        var tip = document.createElementNS(ns, 'title'); tip.textContent = s.name + ', ' + g + ': ' + v.toFixed(1) + (cfg.unit || ''); r.appendChild(tip);
        if (h > 6) { add('rect', { x: x, y: T + ph - 4, width: bw, height: 4, fill: s.color, class: 'bar bar-foot', style: 'transition-delay:' + (gi * 90 + si * 40) + 'ms' }); }
        add('text', { x: x + bw / 2, y: y(v) - 6, class: 'value', 'text-anchor': 'middle', style: 'transition-delay:' + (500 + gi * 90 + si * 40) + 'ms' }, v.toFixed(1));
      });
    });
    el.appendChild(svg);
    if (reducedMotion) { el.classList.add('is-grown'); } else { whenSeen(el, function () { setTimeout(function () { el.classList.add('is-grown'); }, 200); }, 0.4); }
  });
})();
