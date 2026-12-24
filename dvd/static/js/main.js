// DVD project page: task selectors, one collapsible table, copy button, sidebar highlight.
(function () {
  'use strict';

  function activate(buttons, current) {
    buttons.forEach(function (b) {
      var on = b === current;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  // Rollout video: swap the sources. The video never starts by itself.
  var video = document.getElementById('rollout-video');
  var videoButtons = Array.prototype.slice.call(document.querySelectorAll('[data-video]'));
  videoButtons.forEach(function (b) {
    b.addEventListener('click', function () {
      var name = b.getAttribute('data-video');
      var base = 'static/videos/rollout_' + name;
      video.pause();
      video.setAttribute('poster', base + '.jpg');
      var sources = video.querySelectorAll('source');
      sources[0].setAttribute('src', base + '.webm');
      sources[1].setAttribute('src', base + '.mp4');
      video.load();
      activate(videoButtons, b);
    });
  });

  // Ranking examples: swap the image.
  var sweep = document.getElementById('sweep-image');
  var sweepButtons = Array.prototype.slice.call(document.querySelectorAll('[data-sweep]'));
  sweepButtons.forEach(function (b) {
    b.addEventListener('click', function () {
      sweep.setAttribute('src', 'static/images/sweep_' + b.getAttribute('data-sweep') + '.png');
      activate(sweepButtons, b);
    });
  });

  // Collapsible table.
  Array.prototype.slice.call(document.querySelectorAll('.toggle')).forEach(function (t) {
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

  // Copy BibTeX.
  Array.prototype.slice.call(document.querySelectorAll('.copy')).forEach(function (c) {
    c.addEventListener('click', function () {
      var text = document.getElementById(c.getAttribute('data-copy')).textContent;
      var done = function () { c.textContent = 'Copied'; setTimeout(function () { c.textContent = 'Copy'; }, 1500); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () {});
      }
    });
  });

  // Sidebar: mark the section in view.
  var links = Array.prototype.slice.call(document.querySelectorAll('.sidebar a'));
  if (links.length && 'IntersectionObserver' in window) {
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          links.forEach(function (a) { a.classList.remove('is-active'); });
          byId[e.target.id].classList.add('is-active');
        }
      });
    }, { rootMargin: '-20% 0px -70% 0px' });
    Object.keys(byId).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) { observer.observe(el); }
    });
  }
})();
