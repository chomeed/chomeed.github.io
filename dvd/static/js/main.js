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
  // data-player names one video id, or several separated by commas, with one data-base per video.
  var playerButtons = Array.prototype.slice.call(document.querySelectorAll('[data-player]'));
  playerButtons.forEach(function (b) {
    b.addEventListener('click', function () {
      var ids = b.getAttribute('data-player').split(','), bases = b.getAttribute('data-base').split(',');
      ids.forEach(function (id, k) {
        var video = document.getElementById(id), base = bases[k];
        video.pause();
        video.setAttribute('poster', base + '.jpg');
        var sources = video.querySelectorAll('source');
        sources[0].setAttribute('src', base + '.webm');
        sources[1].setAttribute('src', base + '.mp4');
        video.load();
        if (video.hasAttribute('data-autoplay') && !reducedMotion) { video.play().catch(function () {}); }
      });
      (b.getAttribute('data-notes') || '').split('|').forEach(function (pair) {      // one-line description under each video
        var k = pair.indexOf('='); if (k < 0) { return; }
        var el = document.getElementById(pair.slice(0, k)); if (el) { el.textContent = pair.slice(k + 1); }
      });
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
      var cap = document.getElementById(t.getAttribute('data-caption') || '');
      if (cap) { cap.hidden = !open; }
      t.setAttribute('aria-expanded', open ? 'true' : 'false');
      t.textContent = open ? (t.getAttribute('data-hide') || 'Hide the table') : (t.getAttribute('data-show') || 'Show the table');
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
    if (!boxes) { return; }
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
    if (reducedMotion) { el.classList.add('no-transition'); el.classList.add('is-drawn'); return; }     // shown complete; Replay still works
    whenSeen(el, function () { setTimeout(function () { el.classList.add('is-drawn'); }, 350); }, 0.6);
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
  // The figure is an inline SVG whose elements carry data-part. Hovering a component sets data-active on the SVG and the
  // stylesheet dims everything that does not belong to it (see .method-svg in style.css).
  each('.method-inline', function (wrap) {
    var svg = wrap.querySelector('svg');
    var info = document.getElementById(wrap.getAttribute('data-info'));
    if (!svg) { return; }
    var idle = info ? info.innerHTML : '';
    var TEXT = {
      distill: ['RoboMeter distillation.', 'RoboMeter, a reward model, watches each offline rollout and labels every frame with task progress. The value model is trained to predict that progress from the image and the proprioception, on failed rollouts too.'],
      dynamics: ['Dynamics model training.', 'The dynamics model takes the latent state and an action chunk and predicts the latent state after the chunk. It is fitted on the same offline rollouts with a prediction loss.'],
      ours: ['Online RL with DVD.', 'Both models start from their initialization. The policy\'s action chunk goes through the dynamics model, the value model scores the predicted state, and the gradient of that score updates the policy. Both models keep training on real transitions.'],
      standard: ['Standard RL.', 'A Q-function scores the state and the action chunk directly, and its gradient updates the policy. DVD replaces this one piece.']
    };
    var pinned = null;
    function show(part) {
      if (part) { svg.setAttribute('data-active', part); } else { svg.removeAttribute('data-active'); }
      if (info) { info.innerHTML = part ? '<strong>' + TEXT[part][0] + '</strong> ' + TEXT[part][1] : idle; }
    }
    each('[data-hit]', function (hit) {
      var part = hit.getAttribute('data-hit');
      hit.addEventListener('mouseenter', function () { show(part); });
      hit.addEventListener('focus', function () { show(part); });
      hit.addEventListener('blur', function () { show(pinned); });
      hit.addEventListener('click', function () { pinned = (pinned === part) ? null : part; show(pinned); });       // tap to pin on touch screens
    }, svg);
    svg.addEventListener('mouseleave', function () { show(pinned); });
  });

  // ---------------------------------------------------------------- small grouped bar charts (preview page)
  // <div class="bars" data-bars='{"max":100,"unit":"%","groups":[...],"series":[{"name":..,"color":..,"values":[...]}]}'>
  each('.bars[data-bars]', function (el) {
    // Optional: "decimals", "step" (tick spacing), "ref" {value,label} (dotted reference line), "lo"/"hi" per series (error bars),
    // "seq" (ms between groups: the groups are revealed one after another), "sepLast" (set the last group apart).
    var cfg = JSON.parse(el.getAttribute('data-bars'));
    var W = cfg.width || 760, H = cfg.height || 330, L = 46, R = cfg.ref ? 58 : 12, T = 22, B = cfg.stagger ? 62 : 46, ns = 'http://www.w3.org/2000/svg';
    var pw = W - L - R, ph = H - T - B, G = cfg.groups.length, S = cfg.series.length, dec = cfg.decimals === undefined ? 1 : cfg.decimals;
    var seq = cfg.seq || 0, gDelay = seq || 90, sDelay = seq ? 140 : 40;
    var slots = G + (cfg.sepLast ? 0.35 : 0), gw = pw / slots, bw = Math.min(46, (gw * 0.74) / S), gap = 2;
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', cfg.label || 'Bar chart');
    function add(tag, attrs, text) {
      var n = document.createElementNS(ns, tag);
      Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
      if (text !== undefined) { n.textContent = text; }
      svg.appendChild(n); return n;
    }
    var y = function (v) { return T + ph * (1 - v / cfg.max); };
    var step = cfg.step || cfg.max / 4;
    for (var k = 0; k * step <= cfg.max + 1e-9; k++) {
      var t = k * step;
      add('line', { x1: L, x2: W - R, y1: y(t), y2: y(t), class: k === 0 ? 'axis' : 'grid' });
      add('text', { x: L - 8, y: y(t) + 4, class: 'tick', 'text-anchor': 'end' }, cfg.decimals === undefined ? String(t) : t.toFixed(dec));
    }
    if (cfg.ref) {
      add('line', { x1: L, x2: W - R, y1: y(cfg.ref.value), y2: y(cfg.ref.value), class: 'refline' });
      add('text', { x: W - R + 6, y: y(cfg.ref.value) + 4, class: 'tick', 'text-anchor': 'start' }, cfg.ref.label || '');
    }
    cfg.groups.forEach(function (g, gi) {
      var off = (cfg.sepLast && gi === G - 1) ? 0.35 * gw : 0, d0 = gi * gDelay;
      var x0 = L + off + gi * gw + (gw - (S * bw + (S - 1) * gap)) / 2;
      if (off) { add('line', { x1: L + gi * gw + off / 2, x2: L + gi * gw + off / 2, y1: T, y2: T + ph, class: 'grid' }); }
      add('text', { x: L + off + gi * gw + gw / 2, y: H - B + 22 + (cfg.stagger && gi % 2 ? 16 : 0), class: 'group' + (seq ? ' value' : '') + (off ? ' strong' : ''), 'text-anchor': 'middle', style: 'transition-delay:' + d0 + 'ms' }, g);
      cfg.series.forEach(function (s, si) {
        var v = s.values[gi]; if (v === null || v === undefined) { return; }
        var x = x0 + si * (bw + gap), h = Math.max(1, ph * v / cfg.max), d = d0 + si * sDelay, top = v;
        var r = add('rect', { x: x, y: y(v), width: bw, height: h, rx: Math.min(4, h / 2), fill: s.color, class: 'bar', style: 'transition-delay:' + d + 'ms' });
        var tip = document.createElementNS(ns, 'title'); tip.textContent = s.name + ', ' + g + ': ' + v.toFixed(dec) + (cfg.unit || ''); r.appendChild(tip);
        if (h > 6) { add('rect', { x: x, y: T + ph - 4, width: bw, height: 4, fill: s.color, class: 'bar bar-foot', style: 'transition-delay:' + d + 'ms' }); }
        if (s.lo && s.hi) {
          var cx = x + bw / 2; top = s.hi[gi];
          add('path', { d: 'M' + cx + ' ' + y(s.lo[gi]) + 'V' + y(s.hi[gi]) + 'M' + (cx - 5) + ' ' + y(s.lo[gi]) + 'h10M' + (cx - 5) + ' ' + y(s.hi[gi]) + 'h10', class: 'whisker value', style: 'transition-delay:' + (d + 650) + 'ms' });
        }
        add('text', { x: x + bw / 2, y: y(top) - 6, class: 'value', 'text-anchor': 'middle', style: 'transition-delay:' + (500 + d) + 'ms' }, v.toFixed(dec));
      });
    });
    el.appendChild(svg);
    if (reducedMotion) { el.classList.add('is-grown'); } else { whenSeen(el, function () { setTimeout(function () { el.classList.add('is-grown'); }, 200); }, 0.4); }
  });
})();
