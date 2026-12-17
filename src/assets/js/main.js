/* Ahmed Nabil Toba — portfolio interactions (vanilla JS, no dependencies) */
(function () {
  'use strict';
  var doc = document.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Theme toggle ---------- */
  var themeBtn = document.querySelector('.theme-btn');
  function applyThemeLabel() {
    if (!themeBtn) return;
    var dark = doc.getAttribute('data-theme') !== 'light';
    themeBtn.setAttribute('aria-label', dark ? themeBtn.dataset.labelLight : themeBtn.dataset.labelDark);
  }
  if (themeBtn) {
    applyThemeLabel();
    themeBtn.addEventListener('click', function () {
      var next = doc.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      doc.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) { /* storage unavailable */ }
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', next === 'light' ? '#F8FAFC' : '#0B1220');
      applyThemeLabel();
    });
  }

  /* ---------- Mobile menu ---------- */
  var header = document.querySelector('.site-header');
  var menuBtn = document.querySelector('.menu-btn');
  function setMenu(open) {
    if (!header || !menuBtn) return;
    header.classList.toggle('nav-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? menuBtn.dataset.labelClose : menuBtn.dataset.labelOpen);
  }
  if (menuBtn) {
    menuBtn.addEventListener('click', function () { setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'); });
    document.querySelectorAll('.site-nav a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') { setMenu(false); menuBtn.focus(); }
    });
    window.addEventListener('resize', function () { if (window.innerWidth > 980) setMenu(false); });
  }

  /* ---------- Project filter ---------- */
  var chips = document.querySelectorAll('.chip[data-filter]');
  var cards = document.querySelectorAll('.project-card');
  var empty = document.querySelector('.filter-empty');
  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      var f = chip.dataset.filter, shown = 0;
      chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c === chip)); });
      cards.forEach(function (card) {
        var match = f === 'all' || card.dataset.category === f;
        card.hidden = !match;
        if (match) shown++;
      });
      if (empty) empty.hidden = shown !== 0;
    });
  });

  /* ---------- Back to top ---------- */
  var toTop = document.querySelector('.to-top');
  if (toTop) {
    var onScroll = function () { toTop.classList.toggle('is-visible', window.scrollY > 900); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    toTop.addEventListener('click', function (e) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      var main = document.getElementById('main');
      if (main) main.focus({ preventScroll: true });
    });
  }

  /* ---------- Reveal on scroll ---------- */
  var reveals = document.querySelectorAll('.reveal');
  if (!reduceMotion && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.04 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-visible'); });
  }
  // If the page loads scrolled to an anchor, show everything above it immediately.
  if (location.hash) reveals.forEach(function (el) { el.classList.add('is-visible'); });

  /* ---------- Table of contents highlight ---------- */
  var tocLinks = document.querySelectorAll('.toc a');
  if (tocLinks.length && 'IntersectionObserver' in window) {
    var map = {};
    tocLinks.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var tocIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          tocLinks.forEach(function (a) { a.classList.remove('is-active'); a.removeAttribute('aria-current'); });
          var link = map[en.target.id];
          if (link) { link.classList.add('is-active'); link.setAttribute('aria-current', 'true'); }
        }
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    document.querySelectorAll('.case-section').forEach(function (s) { tocIO.observe(s); });
  }

  /* ---------- Lightbox (images and diagrams) ---------- */
  var dialog = document.querySelector('.lightbox');
  if (dialog && typeof dialog.showModal === 'function') {
    var body = dialog.querySelector('.lightbox-body');
    var caption = dialog.querySelector('.lightbox-caption');
    var lastFocus = null;
    var open = function (node, text) {
      lastFocus = document.activeElement;
      body.innerHTML = '';
      body.appendChild(node);
      caption.textContent = text || '';
      dialog.showModal();
      body.scrollTop = 0; body.scrollLeft = 0;
    };
    dialog.querySelector('.lightbox-close').addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', function () { body.innerHTML = ''; if (lastFocus) lastFocus.focus(); });

    document.querySelectorAll('.lb-link').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var img = new Image();
        img.src = a.getAttribute('href');
        var thumb = a.querySelector('img');
        img.alt = thumb ? thumb.alt : '';
        open(img, a.dataset.caption);
      });
    });
    document.querySelectorAll('[data-zoomable]').forEach(function (fig) {
      var btn = fig.querySelector('.zoom-btn');
      var svg = fig.querySelector('svg.diagram');
      var title = fig.querySelector('.diagram-title');
      if (!btn || !svg) return;
      btn.addEventListener('click', function () {
        open(svg.cloneNode(true), title ? title.textContent : '');
      });
    });
  }

  /* ---------- Copy email address ---------- */
  var copyStatus = document.querySelector('.copy-status');
  document.querySelectorAll('.copy-btn').forEach(function (btn) {
    var label = btn.querySelector('span');
    var original = label ? label.textContent : '';
    var done = doc.lang === 'ar' ? 'تم النسخ' : 'Copied';
    btn.addEventListener('click', function () {
      var value = btn.dataset.copy;
      var finish = function () {
        btn.classList.add('is-copied');
        if (label) label.textContent = done;
        if (copyStatus) copyStatus.textContent = done + ': ' + value;
        setTimeout(function () { btn.classList.remove('is-copied'); if (label) label.textContent = original; }, 2000);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(value).then(finish, function () { window.prompt('', value); });
      } else {
        window.prompt('', value);
      }
    });
  });
})();
