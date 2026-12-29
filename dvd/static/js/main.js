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
      b.setAttribute(b.hasAttribute('aria-pressed') ? 'aria-pressed' : 'aria-selected', on ? 'true' : 'false');
    });
  }

  // ---------------------------------------------------------------- videos with a task selector
  // data-player names one video id, or several separated by commas, with one data-base per video. In a rollout block with a
  // Method row, a button may also carry data-base-<method>: the clip of the method that is selected there.
  var playerButtons = Array.prototype.slice.call(document.querySelectorAll('[data-player]'));
  playerButtons.forEach(function (b) {
    b.addEventListener('click', function () {
      var box = b.closest ? b.closest('.rollouts') : null, m = box ? box.getAttribute('data-method') : null;
      var ids = b.getAttribute('data-player').split(','), bases = (box && box.clipBase ? box.clipBase(b) : ((m && b.getAttribute('data-base-' + m)) || b.getAttribute('data-base'))).split(',');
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

  // A video with class "embedded" has no controls: a click pauses or plays it. Under reduced motion it does not start
  // by itself, so it gets its controls back.
  each('video.embedded', function (v) {
    if (reducedMotion) { v.controls = true; return; }
    v.addEventListener('click', function () { if (v.paused) { v.play().catch(function () {}); } else { v.pause(); } });
  });

  // The value-initialization objective: hovering one of its two terms explains it in the line below the equation. KaTeX
  // renders the terms after this script has run, so the listeners sit on the equation and look for the term's class.
  each('.equation[data-terms]', function (eq) {
    var info = document.getElementById(eq.getAttribute('data-terms'));
    if (!info) { return; }
    var notes = Array.prototype.slice.call(info.querySelectorAll('[data-term]'));
    function termOf(node) {
      var t = node && node.closest ? node.closest('.term-obs, .term-pred') : null;
      return t && eq.contains(t) ? (t.classList.contains('term-obs') ? 'obs' : 'pred') : null;
    }
    function show(name) {
      notes.forEach(function (n) { n.hidden = n.getAttribute('data-term') !== (name || 'hint'); });
      eq.classList.toggle('has-focus', !!name);
      each('.term-obs, .term-pred', function (t) { t.classList.toggle('is-on', !!name && t.classList.contains('term-' + name)); }, eq);
    }
    eq.addEventListener('mouseover', function (e) { show(termOf(e.target)); });
    eq.addEventListener('mouseleave', function () { show(null); });
  });

  // The steps of an embedded video: one dot per step (data-t = its start in seconds). A click jumps there and plays on,
  // and the dot of the step being shown is marked while the video runs.
  each('.scene-dots', function (nav) {
    var v = document.getElementById(nav.getAttribute('data-video'));
    var dots = Array.prototype.slice.call(nav.querySelectorAll('button'));
    var starts = dots.map(function (d) { return parseFloat(d.getAttribute('data-t')); });
    function mark() {
      var k = 0; starts.forEach(function (st, i) { if (v.currentTime >= st - 0.05) { k = i; } });
      dots.forEach(function (d, i) { d.classList.toggle('is-active', i === k); d.setAttribute('aria-current', i === k ? 'step' : 'false'); });
    }
    dots.forEach(function (d, i) {
      d.addEventListener('click', function () { v.currentTime = starts[i] + 0.01; mark(); v.play().catch(function () {}); });
    });
    v.addEventListener('timeupdate', mark); v.addEventListener('seeked', mark); mark();
  });

  // ---------------------------------------------------------------- what the dynamics model predicts
  // A rollout block with two views: the rollout clips, and the dynamics model's DINOv2 feature view of the same task. Its task
  // buttons (data-player, above) also carry data-feat, the base name of that task's feature video.
  each('.rollouts[data-views]', function (box) {
    var panes = Array.prototype.slice.call(box.querySelectorAll('[data-view-pane]'));
    var viewButtons = Array.prototype.slice.call(box.querySelectorAll('[data-view]'));
    var feat = box.querySelector('video.feat-video');
    function showing() { var b = box.querySelector('[data-view].is-active'); return b ? b.getAttribute('data-view') : 'rollout'; }
    // The two views sit in one stage, so that its height can glide from one to the other while they cross-fade.
    var stage = document.createElement('div'), busy = false;
    stage.className = 'view-stage'; panes[0].parentNode.insertBefore(stage, panes[0]);
    panes.forEach(function (p) { stage.appendChild(p); });
    function swap(next, done) {
      var from = panes.filter(function (p) { return !p.hidden; })[0];
      var to = panes.filter(function (p) { return p.getAttribute('data-view-pane') === next; })[0];
      if (reducedMotion || !from || !to) { panes.forEach(function (p) { p.hidden = p !== to; }); done(); return; }
      busy = true;
      stage.style.height = stage.offsetHeight + 'px';
      from.classList.add('is-fading');
      setTimeout(function () {
        from.hidden = true; from.classList.remove('is-fading');
        to.classList.add('is-fading'); to.hidden = false;
        stage.style.height = to.offsetHeight + 'px';
        void to.offsetWidth;                                   // the new view starts transparent, then fades in
        to.classList.remove('is-fading');
        done();
        setTimeout(function () { stage.style.height = ''; busy = false; }, 400);
      }, 210);
    }
    each('[data-feat]', function (b) {
      b.addEventListener('click', function () {
        var base = b.getAttribute('data-feat'), s = feat.querySelectorAll('source');
        box.classList.toggle('is-solo', b.hasAttribute('data-solo'));       // one rollout in place of the three-policy clip
        var size = (b.getAttribute('data-size') || '').split('x'), clip = box.querySelector('[data-view-pane="rollout"] video');
        if (size.length === 2) { clip.setAttribute('width', size[0]); clip.setAttribute('height', size[1]); }
        feat.pause(); feat.setAttribute('poster', base + '.jpg');
        s[0].setAttribute('src', base + '.webm'); s[1].setAttribute('src', base + '.mp4');
        feat.load();
        if (showing() === 'feat' && !reducedMotion) { feat.play().catch(function () {}); }
        syncMethod(); syncOverlay();
      });
    }, box);
    // The Method row (DICE-RL or DSRL). The first method is the one every three-policy clip has (data-base); another one is on
    // offer for a task whose button carries data-base-<method>. For a task with one rollout only, both are switched off.
    var methodButtons = Array.prototype.slice.call(box.querySelectorAll('[data-method]'));
    function syncMethod() {
      if (!methodButtons.length) { return; }
      var task = box.querySelector('[data-feat].is-active'), solo = task.hasAttribute('data-solo'), first = methodButtons[0];
      methodButtons.forEach(function (b) { b.disabled = solo || (b !== first && !task.hasAttribute('data-base-' + b.getAttribute('data-method'))); });
      var want = box.getAttribute('data-method');
      var on = methodButtons.filter(function (b) { return b.getAttribute('data-method') === want && !b.disabled; })[0] || first;
      box.setAttribute('data-method', on.getAttribute('data-method'));
      activate(methodButtons, on);
      each('[data-method-name]', function (el) { el.textContent = on.getAttribute('data-name'); }, box);
    }
    // The Overlay row: "Action sampling" shows the clip with the action sampling drawn in (the same scene, pausing at every
    // decision). Such a clip is named by data-base-bon on the task button, or data-base-<method>-bon for another method.
    var overlayButtons = Array.prototype.slice.call(box.querySelectorAll('[data-overlay-set]'));
    function clipKey() {                                    // the attribute that names the clip of the method on show
      var m = box.getAttribute('data-method'), first = methodButtons.length ? methodButtons[0].getAttribute('data-method') : '';
      return 'data-base' + (m && m !== first ? '-' + m : '');
    }
    if (methodButtons.length || overlayButtons.length) {
      box.clipBase = function (task) {
        var key = clipKey(), plain = task.getAttribute(key) || task.getAttribute('data-base');
        return (box.getAttribute('data-overlay') === 'on' && task.getAttribute(key + '-bon')) || plain;
      };
    }
    function syncOverlay() {
      if (!overlayButtons.length) { return; }
      var task = box.querySelector('[data-feat].is-active'), can = !task.hasAttribute('data-solo') && task.hasAttribute(clipKey() + '-bon');
      var on = can && box.getAttribute('data-overlay') === 'on';
      box.setAttribute('data-overlay', on ? 'on' : 'off'); box.classList.toggle('is-overlay', on);
      overlayButtons.forEach(function (b) {
        var mine = b.getAttribute('data-overlay-set') === (on ? 'on' : 'off');
        b.disabled = b.getAttribute('data-overlay-set') === 'on' && !can;
        b.classList.toggle('is-active', mine); b.setAttribute('aria-pressed', mine ? 'true' : 'false');
      });
    }
    function reloadClip() {
      var task = box.querySelector('[data-feat].is-active'), clip = box.querySelector('[data-view-pane="rollout"] video');
      var base = box.clipBase(task), s = clip.querySelectorAll('source');
      clip.pause(); clip.setAttribute('poster', base + '.jpg');
      s[0].setAttribute('src', base + '.webm'); s[1].setAttribute('src', base + '.mp4');
      clip.load();
    }
    methodButtons.forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.disabled || b.getAttribute('data-method') === box.getAttribute('data-method')) { return; }
        box.setAttribute('data-method', b.getAttribute('data-method'));
        syncMethod(); syncOverlay(); reloadClip();
      });
    });
    overlayButtons.forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.disabled || b.getAttribute('data-overlay-set') === (box.getAttribute('data-overlay') || 'off')) { return; }
        box.setAttribute('data-overlay', b.getAttribute('data-overlay-set'));
        syncOverlay(); reloadClip();
      });
    });
    syncMethod(); syncOverlay();
    viewButtons.forEach(function (b) {
      b.addEventListener('click', function () {
        var next = b.getAttribute('data-view');
        if (next === showing() || busy) { return; }
        each('video', function (v) { v.pause(); }, box);
        activate(viewButtons, b);
        swap(next, function () { if (next === 'feat' && !reducedMotion) { feat.play().catch(function () {}); } });
      });
    });
  });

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
  // The section marked is the one that lies under a line 30% below the top of the window: the last section whose top is above
  // that line. So the mark follows the position on the page in both directions, also where no section title is on screen
  // (a little above the Citation it is Experiments). Only with the page scrolled to its very end is it the last section.
  var links = Array.prototype.slice.call(document.querySelectorAll('.sidebar a'));
  if (links.length) {
    var spots = links.map(function (a) { return { link: a, el: document.getElementById(a.getAttribute('href').slice(1)) }; })
                     .filter(function (s) { return s.el; });
    var spy = function () {
      var h = window.innerHeight || document.documentElement.clientHeight, line = 0.3 * h, cur = spots[0];
      spots.forEach(function (s) { if (s.el.getBoundingClientRect().top <= line) { cur = s; } });
      var doc = document.documentElement;
      if (window.scrollY + h >= doc.scrollHeight - 2) { cur = spots[spots.length - 1]; }
      links.forEach(function (a) { a.classList.toggle('is-active', a === cur.link); });
    };
    if (spots.length) {
      window.addEventListener('scroll', spy, { passive: true });
      window.addEventListener('resize', spy);
      window.addEventListener('load', spy);
      spy();
    }
  }

  // ---------------------------------------------------------------- method demonstration: one step at a time
  // The steps share one stage, and a pointer under it (dots and two arrows) moves between them. A step does not simply
  // replace the one before: a formula token or a keyed part of the picture that both steps have (data-k, or data-from
  // naming the part it grows out of) glides from its old place to its new one, what is gone fades out, and what is new
  // comes in from left to right. The steps advance on their own while the block is on screen (the active dot fills up).
  // A click on the pointer jumps to a step and the play goes on from there. The button at its end pauses and resumes it.
  each('.mdemo[data-stepper]', function (root) {
    var stage = root.querySelector('.mdemo-stage');
    var steps = Array.prototype.slice.call(root.querySelectorAll('.mdemo-step'));
    if (!stage || steps.length < 2) { return; }
    var motion = !reducedMotion && typeof stage.animate === 'function';
    var cur = 0, inView = false, started = false, playing = motion;
    var live = { anims: [], ghosts: [], hidden: [], timer: null, leaving: null };
    // A transition runs through the picture from left to right: every part starts SWEEP * (its place, 0 at the left edge and
    // 1 at the right edge) after the first one, whether it glides from its old place, comes in new or goes out.
    var MORPH = 1000, SWEEP = 1300, OUT = 400, IN = 600, DONE = 3400, EASE = 'cubic-bezier(0.45, 0, 0.15, 1)';

    function list(nodes) { return Array.prototype.slice.call(nodes); }
    function artParts(step) {
      var svg = step.querySelector('.mdemo-art svg');
      return svg ? list(svg.children).filter(function (el) { return el.tagName.toLowerCase() !== 'defs' && !el.hasAttribute('data-ghost'); }) : [];
    }
    function tokens(step) { return list(step.querySelectorAll('.mdemo-math .katex-html [class*="mk-"]')); }
    function tokenKey(el) { var m = /(?:^|\s)(mk-[\w-]+)/.exec(el.getAttribute('class') || ''); return m ? m[1] : ''; }
    function partKey(el) { return el.getAttribute('data-k') || el.outerHTML; }
    function opacityOf(el) { var v = parseFloat(getComputedStyle(el).opacity); return isNaN(v) ? 1 : v; }
    // the transform that puts a box drawn at `self` onto `target`; unit: screen pixels per unit of the element's own lengths
    function onto(self, target, unit) {
      var sx = self.width > 4 ? target.width / self.width : 1, sy = self.height > 4 ? target.height / self.height : 1;
      return 'translate(' + ((target.left - self.left) / unit) + 'px, ' + ((target.top - self.top) / unit) + 'px) scale(' + sx + ', ' + sy + ')';
    }
    function pivot(el) { el.style.transformBox = 'fill-box'; el.style.transformOrigin = '0 0'; }
    function play(el, frames, opts) { var a = el.animate(frames, opts); live.anims.push(a); return a; }
    function stop() {                                                     // ends the transition that is running, if any
      if (live.timer) { clearTimeout(live.timer); }
      live.anims.forEach(function (a) { try { a.cancel(); } catch (e) {} });
      live.ghosts.forEach(function (g) { if (g.parentNode) { g.parentNode.removeChild(g); } });
      live.hidden.forEach(function (el) { el.style.visibility = ''; });
      if (live.leaving) { live.leaving.classList.remove('is-leaving'); }
      live = { anims: [], ghosts: [], hidden: [], timer: null, leaving: null };
    }
    // every new part with the old part it continues, if any, and where both are drawn
    function measure(olds, news, keyOf) {
      var byKey = {};
      olds.forEach(function (el) { var k = keyOf(el); if (k && !(k in byKey)) { byKey[k] = el; } });
      return news.map(function (el) {
        var old = byKey[keyOf(el)] || null;
        if (!old) { (el.getAttribute('data-from') || '').split(/\s+/).some(function (k) { old = byKey[k] || null; return !!old; }); }
        return { el: el, old: old, a: old ? old.getBoundingClientRect() : null, b: el.getBoundingClientRect() };
      });
    }

    function morphArt(from, to) {
      var svg = to.querySelector('.mdemo-art svg');
      if (!svg) { return; }
      var olds = from ? artParts(from) : [], items = measure(olds, artParts(to), partKey);
      var box = svg.getBoundingClientRect(), unit = (box.width / (svg.viewBox.baseVal.width || box.width)) || 1;
      var taken = [];
      function wave(r) { return SWEEP * Math.max(0, Math.min(1, ((r.left + r.right) / 2 - box.left) / box.width)); }   // when the sweep gets there
      items.forEach(function (it) {
        var el = it.el, end = opacityOf(el), wait = wave(it.b);
        if (!it.old) {                                                    // new in this step
          play(el, [{ opacity: 0 }, { opacity: end }], { duration: IN, delay: wait + 140, easing: 'ease', fill: 'backwards' });
          return;
        }
        taken.push(it.old);
        var still = Math.abs(it.a.left - it.b.left) < 0.6 && Math.abs(it.a.top - it.b.top) < 0.6 &&
                    Math.abs(it.a.width - it.b.width) < 0.6 && Math.abs(it.a.height - it.b.height) < 0.6;
        if (still && it.old.outerHTML === el.outerHTML) { return; }      // the same part in the same place: it stays
        var ghost = it.old.cloneNode(true), was = opacityOf(it.old);     // a copy of the old part fades away along the same path
        ghost.setAttribute('data-ghost', ''); el.parentNode.insertBefore(ghost, el);
        var g = ghost.getBoundingClientRect();
        pivot(el); pivot(ghost); live.ghosts.push(ghost);
        play(el, [{ transform: onto(it.b, it.a, unit), opacity: 0 }, { transform: 'none', opacity: end }], { duration: MORPH, delay: wait, easing: EASE, fill: 'backwards' });
        play(ghost, [{ transform: onto(g, it.a, unit), opacity: was }, { transform: onto(g, it.b, unit), opacity: 0 }], { duration: MORPH, delay: wait, easing: EASE, fill: 'both' });
      });
      olds.forEach(function (el) {
        if (taken.indexOf(el) >= 0) { el.style.visibility = 'hidden'; live.hidden.push(el); }
        else { play(el, [{ opacity: opacityOf(el) }, { opacity: 0 }], { duration: OUT, delay: wave(el.getBoundingClientRect()), easing: 'ease', fill: 'both' }); }
      });
    }

    function morphMath(from, to) {
      var math = to.querySelector('.mdemo-math');
      if (!math) { return; }
      var items = from ? measure(tokens(from), tokens(to), tokenKey) : [];
      var any = items.some(function (it) { return it.old; }), n = 0;
      list(math.children).forEach(function (line) {                       // the lines without a continued token come up one by one
        if (any && line.querySelector('.katex-html [class*="mk-"]')) {
          list(line.querySelectorAll('small')).forEach(function (s) { play(s, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 0.7 * MORPH, easing: 'ease', fill: 'backwards' }); });
          return;
        }
        play(line, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
             { duration: 480, delay: (any && n ? 0.55 * MORPH : 60) + 110 * n, easing: 'ease', fill: 'backwards' });
        n += 1;
      });
      if (!any) { return; }
      var sbox = stage.getBoundingClientRect();
      items.forEach(function (it) {
        var el = it.el;
        if (!it.old) { play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 450, delay: 0.5 * MORPH, easing: 'ease', fill: 'backwards' }); return; }
        var same = it.old.textContent === el.textContent;
        pivot(el);
        play(el, [{ transform: onto(it.b, it.a, 1), opacity: same ? 1 : 0 }, { transform: 'none', opacity: 1 }], { duration: MORPH, easing: EASE, fill: 'backwards' });
        if (same) { return; }
        var ghost = document.createElement('span'), copy = it.old.cloneNode(true);    // the old symbol fades into the new one
        ghost.className = 'katex mdemo-ghost'; ghost.setAttribute('aria-hidden', 'true');
        copy.style.fontSize = getComputedStyle(it.old).fontSize;
        ghost.appendChild(copy); stage.appendChild(ghost);
        ghost.style.left = (it.a.left - sbox.left) + 'px'; ghost.style.top = (it.a.top - sbox.top) + 'px';
        var g = copy.getBoundingClientRect();
        pivot(copy); live.ghosts.push(ghost);
        play(copy, [{ transform: onto(g, it.a, 1), opacity: 1 }, { transform: onto(g, it.b, 1), opacity: 0 }], { duration: MORPH, easing: EASE, fill: 'forwards' });
      });
    }

    function morphTitle(from, to) {
      var a = from ? from.querySelector('.mdemo-title') : null, b = to.querySelector('.mdemo-title');
      if (a) { play(a, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-8px)' }], { duration: OUT, easing: 'ease', fill: 'forwards' }); }
      if (b) { play(b, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 480, delay: a ? 240 : 60, easing: 'ease', fill: 'backwards' }); }
    }

    function title(step, i) {
      var h = step.querySelector('h3');
      return 'Step ' + (i + 1) + (h ? ': ' + h.textContent.replace(/^\s*\d+\s*/, '') : '');
    }
    var nav = document.createElement('div');
    nav.className = 'mdemo-nav'; nav.setAttribute('role', 'group'); nav.setAttribute('aria-label', 'Steps of the method');
    function arrow(dir, label) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'mdemo-arrow'; b.setAttribute('aria-label', label); b.title = label;
      b.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="' + (dir < 0 ? 'M10 3L5 8l5 5' : 'M6 3l5 5-5 5') +
        '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      b.addEventListener('click', function () { go(cur + dir); });
      return b;
    }
    var dots = steps.map(function (s, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'mdemo-dot'; b.setAttribute('aria-label', title(s, i)); b.title = title(s, i);
      b.innerHTML = '<i><b></b></i>';
      b.addEventListener('click', function () { go(i); });
      return b;
    });
    nav.appendChild(arrow(-1, 'Previous step'));
    dots.forEach(function (d) { nav.appendChild(d); });
    nav.appendChild(arrow(1, 'Next step'));
    var toggle = document.createElement('button');
    toggle.type = 'button'; toggle.className = 'mdemo-arrow mdemo-play';
    toggle.addEventListener('click', function () { playing = !playing; paint(); });
    nav.appendChild(toggle);
    stage.parentNode.insertBefore(nav, stage.nextSibling);

    function mark() {
      dots.forEach(function (d, i) {
        d.classList.toggle('is-active', i === cur);
        if (i === cur) { d.setAttribute('aria-current', 'step'); } else { d.removeAttribute('aria-current'); }
      });
      steps.forEach(function (s, i) { s.setAttribute('aria-hidden', i === cur ? 'false' : 'true'); });
    }
    function go(i) {
      i = (i + steps.length) % steps.length;
      if (i === cur) { return; }
      var from = steps[cur], to = steps[i];
      stop();
      from.classList.remove('is-active'); to.classList.add('is-active'); cur = i; mark();
      if (!motion || !started) { return; }
      from.classList.add('is-leaving'); live.leaving = from;
      morphTitle(from, to); morphArt(from, to); morphMath(from, to);
      live.timer = setTimeout(stop, DONE);
    }
    function paint() {                                                                      // the play button and the state it stands for
      var label = playing ? 'Pause' : 'Play';
      toggle.setAttribute('aria-label', label); toggle.title = label;
      toggle.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true">' + (playing
        ? '<path d="M5.5 3.5v9M10.5 3.5v9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
        : '<path d="M5.5 3.4v9.2L12.4 8z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>') + '</svg>';
      root.classList.toggle('is-auto', playing && started);
    }
    function hold() { root.classList.toggle('is-held', !inView || document.hidden); }
    function begin() {                                                                      // the block is seen for the first time
      if (started) { return; }
      started = true; root.classList.remove('is-waiting');
      if (motion) {
        morphTitle(null, steps[cur]); morphArt(null, steps[cur]); morphMath(null, steps[cur]);
        live.timer = setTimeout(stop, DONE);
      }
      paint();
    }
    function look() {                                                                       // is at least half of the block on screen?
      var r = root.getBoundingClientRect(), h = window.innerHeight || document.documentElement.clientHeight;
      var seen = Math.min(r.bottom, h) - Math.max(r.top, 0);
      inView = r.height > 0 && seen >= 0.5 * Math.min(r.height, h);
      hold();
      if (inView) { begin(); }
    }

    root.classList.add('is-stepper');
    if (motion) { root.classList.add('is-waiting'); }
    steps[0].classList.add('is-active'); mark(); paint();
    nav.addEventListener('animationend', function (e) {                                     // the active dot has filled up
      if (e.animationName === 'mdemo-fill' && root.classList.contains('is-auto')) { go(cur + 1); }
    });
    nav.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') { return; }
      e.preventDefault();
      go(cur + (e.key === 'ArrowRight' ? 1 : -1)); dots[cur].focus();
    });
    var sx = null, sy = 0;
    stage.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      if (sx === null) { return; }
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
      if (Math.abs(dx) > 44 && Math.abs(dx) > 1.5 * Math.abs(dy)) { go(cur + (dx < 0 ? 1 : -1)); }
    }, { passive: true });
    document.addEventListener('visibilitychange', hold);
    window.addEventListener('scroll', look, { passive: true });
    window.addEventListener('resize', look);
    setInterval(look, 500); look();
  });

  // ---------------------------------------------------------------- method demonstration as rows
  // data-rows: every step is a row of its own (title, formulas, picture, a sentence under it), all on the page at once. A row
  // builds up when it comes into view: its picture comes in from left to right and its bars grow from zero. It builds up
  // again when it comes back after it had left the screen, and when its picture is clicked.
  each('.mdemo[data-rows]', function (root) {
    var steps = Array.prototype.slice.call(root.querySelectorAll('.mdemo-step'));
    if (reducedMotion || !steps.length || typeof root.animate !== 'function') { return; }
    var SWEEP = 1300, IN = 600, GROW = 800, EASE = 'cubic-bezier(0.45, 0, 0.15, 1)';
    function list(nodes) { return Array.prototype.slice.call(nodes); }
    function build(step) {
      (step.mdemoAnims || []).forEach(function (a) { try { a.cancel(); } catch (e) {} });
      var anims = step.mdemoAnims = [], last = 0;
      function play(el, frames, opts) { anims.push(el.animate(frames, opts)); }
      step.classList.remove('is-waiting');
      var head = step.querySelector('.mdemo-title'), math = step.querySelector('.mdemo-math');
      var note = step.querySelector('.mdemo-note'), svg = step.querySelector('.mdemo-art svg');
      if (head) { play(head, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 480, easing: 'ease', fill: 'backwards' }); }
      if (math) {
        list(math.children).forEach(function (line, n) {
          play(line, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 480, delay: 160 + 130 * n, easing: 'ease', fill: 'backwards' });
        });
      }
      if (svg) {
        var box = svg.getBoundingClientRect();
        list(svg.children).forEach(function (el) {
          var r = el.getBoundingClientRect();
          var x = box.width ? Math.max(0, Math.min(1, ((r.left + r.right) / 2 - box.left) / box.width)) : 0, wait = 280 + SWEEP * x;
          var end = parseFloat(getComputedStyle(el).opacity); if (isNaN(end)) { end = 1; }
          if (/^bar\d/.test(el.getAttribute('data-k') || '')) {                 // a score or a true return: grows out of zero
            el.style.transformBox = 'fill-box'; el.style.transformOrigin = '0 50%';
            play(el, [{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: GROW, delay: wait, easing: EASE, fill: 'backwards' });
            last = Math.max(last, wait + GROW);
          } else {
            play(el, [{ opacity: 0 }, { opacity: end }], { duration: IN, delay: wait, easing: 'ease', fill: 'backwards' });
            last = Math.max(last, wait + IN);
          }
        });
      }
      if (note) { play(note, [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: Math.max(500, last - 700), easing: 'ease', fill: 'backwards' }); }
    }
    function look() {
      var h = window.innerHeight || document.documentElement.clientHeight;
      steps.forEach(function (step) {
        var r = step.getBoundingClientRect();
        if (!r.height) { return; }
        var seen = Math.min(r.bottom, h) - Math.max(r.top, 0);
        if (seen >= 0.4 * Math.min(r.height, h)) {
          if (!step.mdemoSeen) { step.mdemoSeen = true; build(step); }
        } else if (r.bottom <= 0 || r.top >= h) {                                // off the screen: the next visit builds it up again
          step.mdemoSeen = false; step.classList.add('is-waiting');
        }
      });
    }
    steps.forEach(function (step) {
      step.classList.add('is-waiting');
      var art = step.querySelector('.mdemo-art');
      if (art) { art.title = 'Play again'; art.addEventListener('click', function () { build(step); }); }
    });
    window.addEventListener('scroll', look, { passive: true });
    window.addEventListener('resize', look);
    setInterval(look, 500); look();
  });

  // ---------------------------------------------------------------- curve draw-in
  // Each plot is the paper's own figure. An "axes only" copy of every panel sits on top of it and is wiped away
  // from left to right when the figure is first seen, so the axes are there from the start and the curves draw in.
  // Boxes are [left, top, width, height] of each panel's inside, in percent of the image.
  var PANELS = {
    sim_results: [[11.649, 13.903, 15.38, 27.912], [28.615, 13.903, 15.38, 27.912], [45.582, 13.903, 15.38, 27.912], [62.549, 13.903, 15.38, 27.912], [83.564, 13.903, 15.38, 27.912], [11.649, 52.421, 15.38, 27.912], [28.615, 52.421, 15.38, 27.912], [45.582, 52.421, 15.38, 27.912], [62.549, 52.421, 15.38, 27.912], [83.564, 52.421, 15.38, 27.912]],
    real_results: [[27.881, 8.819, 32.997, 62.362], [65.273, 8.819, 32.925, 62.362]],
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
      var own = el.querySelector('img'), q = own ? (own.getAttribute('src') || '') : '';       // the figure's ?v= tag, so the cover is never an older copy
      im.src = 'static/images/' + name + '_axes.png' + (q.indexOf('?') >= 0 ? q.slice(q.indexOf('?')) : ''); im.alt = '';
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
    function show(part) {
      if (part) { svg.setAttribute('data-active', part); } else { svg.removeAttribute('data-active'); }
      if (info) { info.innerHTML = part ? '<strong>' + TEXT[part][0] + '</strong> ' + TEXT[part][1] : idle; }
    }
    each('[data-hit]', function (hit) {
      var part = hit.getAttribute('data-hit');
      hit.addEventListener('mouseenter', function () { show(part); });                                             // hover only: no click, no pinning
      hit.addEventListener('focus', function () { show(part); });
      hit.addEventListener('blur', function () { show(null); });
    }, svg);
    svg.addEventListener('mouseleave', function () { show(null); });
  });

  // ---------------------------------------------------------------- small grouped bar charts (preview page)
  // <div class="bars" data-bars='{"max":100,"unit":"%","groups":[...],"series":[{"name":..,"color":..,"values":[...]}]}'>
  each('.bars[data-bars]', function (el) {
    // Optional: "decimals", "step" (tick spacing), "ref" {value,label} (dotted reference line), "lo"/"hi" per series (error bars),
    // "seq" (ms between groups: the groups are revealed one after another), "sepLast" (set the last group apart),
    // "type":"dots" (a marker with its interval in place of a bar; per series "marker":"circle"|"triangle" and "ink" for
    // its value labels), "min" (where the value axis starts: a dot plot need not start at zero).
    // Everything drawn for a series carries data-series, so hovering a bar or a legend entry can highlight that series.
    // The inline transition-delay lists give the grow-in its delay and the hover fade none.
    var cfg = JSON.parse(el.getAttribute('data-bars'));
    var twoLine = cfg.groups.some(function (g) { return g.indexOf('\n') >= 0; });     // a group name may take two lines: "Square\nD0"
    var W = cfg.width || 760, H = cfg.height || 330, L = 46, R = cfg.ref ? 58 : 12, T = 22, B = (cfg.stagger || twoLine) ? 62 : 46, ns = 'http://www.w3.org/2000/svg';
    var pw = W - L - R, ph = H - T - B, G = cfg.groups.length, S = cfg.series.length, dec = cfg.decimals === undefined ? 1 : cfg.decimals;
    var seq = cfg.seq || 0, gDelay = seq || 90, sDelay = seq ? 140 : 40;
    var dots = cfg.type === 'dots', lo0 = cfg.min || 0;
    var slots = G + (cfg.sepLast ? 0.35 : 0), gw = pw / slots, bw = Math.min(dots ? 30 : 46, (gw * 0.74) / S), gap = 2;
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', cfg.label || 'Bar chart');
    function add(tag, attrs, text) {
      var n = document.createElementNS(ns, tag);
      Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
      if (text !== undefined) { n.textContent = text; }
      svg.appendChild(n); return n;
    }
    var y = function (v) { return T + ph * (1 - (v - lo0) / (cfg.max - lo0)); };
    var step = cfg.step || (cfg.max - lo0) / 4;
    for (var k = 0; lo0 + k * step <= cfg.max + 1e-9; k++) {
      var t = lo0 + k * step;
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
      var gx = L + off + gi * gw + gw / 2, lines = g.split('\n');
      var gt = add('text', { x: gx, y: H - B + 22 + (cfg.stagger && gi % 2 ? 16 : 0), class: 'group' + (seq ? ' value' : '') + (off ? ' strong' : ''), 'text-anchor': 'middle', style: 'transition-delay:' + d0 + 'ms' }, lines.length > 1 ? undefined : g);
      if (lines.length > 1) { lines.forEach(function (ln, li) { var ts = document.createElementNS(ns, 'tspan'); ts.setAttribute('x', gx); if (li) { ts.setAttribute('dy', 15); } ts.textContent = ln; gt.appendChild(ts); }); }
      g = lines.join('-');                                      // the name as one word, for the tooltips
      cfg.series.forEach(function (s, si) {
        var v = s.values[gi]; if (v === null || v === undefined) { return; }
        var x = x0 + si * (bw + gap), h = Math.max(1, ph * (v - lo0) / (cfg.max - lo0)), d = d0 + si * sDelay, top = v;
        if (dots) {
          var mx = x + bw / 2, my = y(v), fade = 'transition-delay:' + d + 'ms,0ms,0ms';
          if (s.lo && s.hi) {
            top = s.hi[gi];
            add('path', { d: 'M' + mx + ' ' + y(s.lo[gi]) + 'V' + y(s.hi[gi]) + 'M' + (mx - 4.5) + ' ' + y(s.lo[gi]) + 'h9M' + (mx - 4.5) + ' ' + y(s.hi[gi]) + 'h9', stroke: s.color, class: 'mark ci', 'data-series': si, style: fade });
          }
          var mk = s.marker === 'triangle'
            ? add('path', { d: 'M' + (mx - 6.5) + ' ' + (my - 5.5) + 'h13l-6.5 11.5z', fill: s.color, class: 'mark', 'data-series': si, style: fade })
            : add('circle', { cx: mx, cy: my, r: 6, fill: s.color, class: 'mark', 'data-series': si, style: fade });
          var mt = document.createElementNS(ns, 'title'); mt.textContent = s.name + ', ' + g + ': ' + v.toFixed(dec) + (cfg.unit || ''); mk.appendChild(mt);
          add('text', { x: mx, y: y(top) - 6, class: 'value', 'data-series': si, 'text-anchor': 'middle', style: 'fill:' + (s.ink || s.color) + ';transition-delay:' + (300 + d) + 'ms,0ms,0ms' }, v.toFixed(dec));
          return;
        }
        var r = add('rect', { x: x, y: y(v), width: bw, height: h, rx: Math.min(4, h / 2), fill: s.color, class: 'bar', 'data-series': si, style: 'transition-delay:' + d + 'ms,0ms' });
        var tip = document.createElementNS(ns, 'title'); tip.textContent = s.name + ', ' + g + ': ' + v.toFixed(dec) + (cfg.unit || ''); r.appendChild(tip);
        if (h > 6) { add('rect', { x: x, y: T + ph - 4, width: bw, height: 4, fill: s.color, class: 'bar bar-foot', 'data-series': si, style: 'transition-delay:' + d + 'ms,0ms' }); }
        if (s.lo && s.hi) {
          var cx = x + bw / 2; top = s.hi[gi];
          add('path', { d: 'M' + cx + ' ' + y(s.lo[gi]) + 'V' + y(s.hi[gi]) + 'M' + (cx - 5) + ' ' + y(s.lo[gi]) + 'h10M' + (cx - 5) + ' ' + y(s.hi[gi]) + 'h10', class: 'whisker value', 'data-series': si, style: 'transition-delay:' + (d + 650) + 'ms,0ms,0ms' });
        }
        add('text', { x: x + bw / 2, y: y(top) - 6, class: 'value', 'data-series': si, 'text-anchor': 'middle', style: 'transition-delay:' + (500 + d) + 'ms,0ms,0ms' }, v.toFixed(dec));
      });
    });
    el.appendChild(svg);

    // Highlight one series: its bars, values and legend entry stay, the other series fade. The legend is the block
    // right above the chart; its entries are matched to the series by colour. Hover only: a click pins nothing.
    var legend = el.previousElementSibling;
    if (!legend || !legend.classList.contains('legend')) { legend = null; }
    var keys = legend ? Array.prototype.slice.call(legend.children) : [];
    // Elements elsewhere on the page can act as legend entries of this chart: data-key-for="<chart id>" and the series colour in --c.
    if (el.id) { each('[data-key-for="' + el.id + '"]', function (k) { keys.push(k); }); }
    var keySeries = keys.map(function (k, i) {
      var c = (k.style.getPropertyValue('--c') || '').trim().toLowerCase(), found = -1;
      cfg.series.forEach(function (sr, si) { if (found < 0 && String(sr.color).toLowerCase() === c) { found = si; } });
      return found >= 0 ? found : ((legend && k.parentNode === legend && legend.children.length === S) ? i : -1);
    });
    function highlight(si) {
      var on = si !== null;
      el.classList.toggle('has-focus', on);
      each('[data-series]', function (n) { n.classList.toggle('is-on', on && +n.getAttribute('data-series') === si); }, svg);
      keys.forEach(function (k, i) { k.parentNode.classList.toggle('has-focus', on); k.classList.toggle('is-on', on && keySeries[i] === si); });
    }
    function seriesOf(node) { var a = node && node.getAttribute ? node.getAttribute('data-series') : null; return a === null ? null : +a; }
    svg.addEventListener('mouseover', function (e) { highlight(seriesOf(e.target)); });
    svg.addEventListener('mouseleave', function () { highlight(null); });
    keys.forEach(function (k, i) {
      var si = keySeries[i]; if (si < 0) { return; }
      k.addEventListener('mouseenter', function () { highlight(si); });
      k.addEventListener('mouseleave', function () { highlight(null); });
    });

    if (reducedMotion) { el.classList.add('is-grown'); } else { whenSeen(el, function () { setTimeout(function () { el.classList.add('is-grown'); }, 200); }, 0.4); }
  });
})();
