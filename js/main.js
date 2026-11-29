(function () {
  'use strict';
  var root = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ---------- theme ---------- */
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  var saved = store('sb-theme');
  if (saved === 'dark' || saved === 'light') root.setAttribute('data-theme', saved);
  var themeBtn = $('#theme');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var current = root.getAttribute('data-theme') ||
        (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      var next = current === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      store('sb-theme', next);
      drawTrace();
    });
  }

  /* ---------- mobile menu ---------- */
  var menuBtn = $('#menu'), nav = $('#nav');
  if (menuBtn && nav) {
    var setMenu = function (open) {
      menuBtn.setAttribute('aria-expanded', String(open));
      nav.setAttribute('data-open', String(open));
    };
    menuBtn.addEventListener('click', function () { setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'); });
    nav.addEventListener('click', function (e) { if (e.target.tagName === 'A') setMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
  }

  /* ---------- header: clear over the cover photo, glass after it ---------- */
  var bar = $('.bar'), cover = $('.cover');
  if (bar && cover) {
    var ticking = false;
    var syncBar = function () {
      ticking = false;
      var over = window.scrollY < cover.offsetHeight - bar.offsetHeight - 24;
      bar.classList.toggle('over-cover', over);
      root.classList.toggle('on-cover', over);
    };
    syncBar();
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(syncBar); } }, { passive: true });
    window.addEventListener('resize', syncBar);
  }

  /* ---------- current section in nav ---------- */
  var links = $$('.nav a');
  var targets = links.map(function (a) { return $(a.getAttribute('href')); }).filter(Boolean);
  if ('IntersectionObserver' in window && targets.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) {
          var on = a.getAttribute('href') === '#' + en.target.id;
          if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-35% 0px -60% 0px' });
    targets.forEach(function (t) { io.observe(t); });
  }

  /* ---------- career trace (wide screens) ---------- */
  var traceBox = $('#trace');
  var NS = 'http://www.w3.org/2000/svg';
  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  /* months since August 2024 (Aug 2024 = 0) */
  function mo(y, m, d) { return (y - 2024) * 12 + (m - 8) + (d || 0); }
  function drawTrace() {
    if (!traceBox) return;
    var W = traceBox.clientWidth;
    if (W < 600) return;
    var now = new Date();
    var nowIdx = Math.max(mo(2026, 10, 0.3), mo(now.getFullYear(), now.getMonth() + 1, (now.getDate() - 1) / 30));
    var H = 300, pl = 6, pr = 6, axisY = H - 34;
    var domain = nowIdx + 2.6;
    var x = function (i) { return pl + (i / domain) * (W - pl - pr); };
    var y0 = H - 78, y1 = y0 - 80, y2 = y1 - 80;
    var pA = mo(2025, 10), pB = mo(2026, 10);

    traceBox.textContent = '';
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, focusable: 'false' }, traceBox);

    var line = 'M' + x(0) + ',' + y0 +
      ' H' + (x(pA) - 14) + ' C' + (x(pA) + 6) + ',' + y0 + ' ' + (x(pA) - 6) + ',' + y1 + ' ' + (x(pA) + 14) + ',' + y1 +
      ' H' + (x(pB) - 14) + ' C' + (x(pB) + 6) + ',' + y1 + ' ' + (x(pB) - 6) + ',' + y2 + ' ' + (x(pB) + 14) + ',' + y2 +
      ' H' + x(nowIdx);
    el('path', { d: line + ' V' + axisY + ' H' + x(0) + ' Z', 'class': 't-area' }, svg);

    /* axis and dotted drops */
    el('line', { x1: pl, x2: W - pr, y1: axisY, y2: axisY, 'class': 't-axis' }, svg);
    var drops = [[0, y0, 'Aug 2024', 'start'], [pA, (y0 + y1) / 2, 'Oct 2025', 'middle'], [pB, (y1 + y2) / 2, 'Oct 2026', 'middle'], [nowIdx, y2, 'Now', 'middle']];
    drops.forEach(function (d) {
      el('line', { x1: x(d[0]), x2: x(d[0]), y1: d[1], y2: axisY, 'class': 't-grid' }, svg);
      el('line', { x1: x(d[0]), x2: x(d[0]), y1: axisY, y2: axisY + 6, 'class': 't-axis' }, svg);
      var t = el('text', { x: x(d[0]) + (d[3] === 'start' ? 0 : 0), y: axisY + 24, 'text-anchor': d[3], 'class': 't-date' }, svg);
      t.textContent = d[2];
    });

    el('path', { d: line, 'class': 't-line' }, svg);

    /* role labels above each plateau */
    var r0 = el('text', { x: x(0), y: y0 - 20, 'class': 't-role' }, svg); r0.textContent = 'Business Analyst';
    var r1 = el('text', { x: x(pA) + 22, y: y1 - 34, 'class': 't-role' }, svg); r1.textContent = 'Senior Business Analyst';
    var r2 = el('text', { x: x(nowIdx), y: y2 - 20, 'text-anchor': 'end', 'class': 't-role' }, svg); r2.textContent = 'Senior Business Analyst II';

    function marker(shape, cx, cy, cls, label) {
      var g = el('g', {}, svg);
      var n;
      if (shape === 'diamond') n = el('rect', { x: cx - 6.5, y: cy - 6.5, width: 13, height: 13, transform: 'rotate(45 ' + cx + ' ' + cy + ')', 'class': cls }, g);
      else n = el('circle', { cx: cx, cy: cy, r: shape === 'big' ? 8 : 6, 'class': cls }, g);
      var t = el('title', {}, g); t.textContent = label;
      return g;
    }
    marker('dot', x(0), y0, 't-start', 'Joined Apex DMIT as Business Analyst, August 2024');
    marker('big', x(pA), (y0 + y1) / 2, 't-promo', 'Promoted to Senior Business Analyst, October 2025');
    marker('diamond', x(mo(2025, 11, 0.5)), y1, 't-award', 'Manager’s Excellence Award, Q4 2025');
    marker('dot', x(mo(2026, 3, 0.84)), y1, 't-cert', 'Conflict Management, Alison, 27 March 2026');
    marker('diamond', x(mo(2026, 5, 0.5)), y1, 't-award', 'Certificate of Appreciation, Q2 2026');
    marker('dot', x(mo(2026, 6, 0.97)), y1, 't-cert', 'Advanced Prompt Engineering, 30 June 2026');
    marker('big', x(pB), (y1 + y2) / 2, 't-promo', 'Promoted to Senior Business Analyst II, October 2026');
    marker('big', x(nowIdx), y2, 't-promo', 'Now');
  }
  if (traceBox) {
    drawTrace();
    if ('ResizeObserver' in window) {
      var lastW = traceBox.clientWidth;
      new ResizeObserver(function () { if (traceBox.clientWidth !== lastW) { lastW = traceBox.clientWidth; drawTrace(); } }).observe(traceBox);
    } else { window.addEventListener('resize', drawTrace); }
  }

  /* ---------- lightbox ---------- */
  var box = $('#lightbox');
  if (box && box.showModal) {
    var bImg = $('#lightbox-img'), bCap = $('#lightbox-cap');
    $$('.zoom').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var small = $('img', btn);
        bImg.src = btn.getAttribute('data-full');
        bImg.alt = small ? small.alt : '';
        bCap.textContent = btn.getAttribute('data-caption') || '';
        box.showModal();
      });
    });
    box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
  } else {
    $$('.zoom').forEach(function (b) { b.style.cursor = 'default'; });
  }

  /* ---------- copy email ---------- */
  var copyBtn = $('#copy'), copied = $('#copied'), mail = $('#mail');
  if (copyBtn && mail) {
    copyBtn.addEventListener('click', function () {
      var text = mail.textContent.trim();
      var done = function (ok) {
        copied.textContent = ok ? 'Copied' : 'Select the address above to copy it';
        if (!ok) { var r = document.createRange(); r.selectNodeContents(mail); var s = getSelection(); s.removeAllRanges(); s.addRange(r); }
        setTimeout(function () { copied.textContent = ''; }, 2500);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      } else { done(false); }
    });
  }

  /* ---------- quotes ----------
     A short list from the quotes on my previous portfolio. Only lines with a well-sourced
     attribution are kept here. */
  var quotes = [
    ['The important thing is not to stop questioning. Curiosity has its own reason for existing.', 'Albert Einstein'],
    ['I have no special talent. I am only passionately curious.', 'Albert Einstein'],
    ['Imagination is more important than knowledge. For knowledge is limited, whereas imagination embraces the entire world, stimulating progress, giving birth to evolution.', 'Albert Einstein'],
    ['Strive not to be a success, but rather to be of value.', 'Albert Einstein'],
    ['Life is like riding a bicycle. To keep your balance, you must keep moving.', 'Albert Einstein'],
    ['Education is what remains after one has forgotten what one has learned in school.', 'Albert Einstein'],
    ['The most beautiful experience we can have is the mysterious. It is the fundamental emotion that stands at the cradle of true art and true science.', 'Albert Einstein'],
    ['He who can no longer pause to wonder and stand rapt in awe, is as good as dead; his eyes are closed.', 'Albert Einstein'],
    ['The value of a man should be seen in what he gives and not in what he is able to receive.', 'Albert Einstein'],
    ['The best way to predict the future is to invent it.', 'Alan Kay'],
    ['The good life is one inspired by love and guided by knowledge.', 'Bertrand Russell'],
    ['The beginning of knowledge is the discovery of something we do not understand.', 'Frank Herbert'],
    ['The unexamined life is not worth living.', 'Socrates'],
    ['There is only one good, knowledge, and one evil, ignorance.', 'Socrates'],
    ['The roots of education are bitter, but the fruit is sweet.', 'Aristotle'],
    ['The weak can never forgive. Forgiveness is the attribute of the strong.', 'Mahatma Gandhi'],
    ['The successful warrior is the average man, with laser-like focus.', 'Bruce Lee'],
    ['All that we are is the result of what we have thought.', 'The Dhammapada'],
    ['Hatred does not cease by hatred, but only by love; this is the eternal rule.', 'The Dhammapada'],
    ['Kindness is a language which the deaf can hear and the blind can see.', 'Mark Twain']
  ];
  var qBtn = $('#quote-btn'), qCard = $('#quote-card');
  if (qBtn && qCard) {
    var qText = $('#quote-text'), qGhost = $('#quote-ghost'), qAuthor = $('#quote-author'), qSr = $('#quote-sr'), qStage = $('#quote-stage');
    var qLast = -1, qTimer = 0, qCur = null;
    var calm = window.matchMedia('(prefers-reduced-motion: reduce)');

    var finishTyping = function () {
      clearTimeout(qTimer);
      if (!qCur) return;
      qText.textContent = qCur[0];
      qText.classList.remove('typing'); qText.classList.add('done');
      qAuthor.textContent = qCur[1];
    };
    /* the quote is typed one letter at a time, then the author. A click on the text finishes it at once. */
    var typeQuote = function (q) {
      clearTimeout(qTimer);
      qCur = q;
      qGhost.textContent = q[0];
      qText.textContent = ''; qAuthor.textContent = '';
      qText.classList.remove('done');
      qSr.textContent = '';
      /* screen readers get the whole quote once, not letter by letter */
      setTimeout(function () { if (qCur === q) qSr.textContent = q[0] + ' ' + q[1]; }, 60);
      if (calm.matches) { finishTyping(); return; }
      qText.classList.add('typing');
      var step = Math.max(14, Math.min(34, 3200 / q[0].length));
      var n = 0;
      var tick = function () {
        n++;
        qText.textContent = q[0].slice(0, n);
        if (n >= q[0].length) {
          qTimer = setTimeout(function () {
            qText.classList.remove('typing'); qText.classList.add('done');
            var m = 0;
            var typeAuthor = function () {
              m++;
              qAuthor.textContent = q[1].slice(0, m);
              if (m < q[1].length) qTimer = setTimeout(typeAuthor, 38);
            };
            typeAuthor();
          }, 260);
          return;
        }
        var ch = q[0].charAt(n - 1);
        qTimer = setTimeout(tick, step + (/[.!?;:]/.test(ch) ? 230 : ch === ',' ? 110 : 0));
      };
      qTimer = setTimeout(tick, 220);
    };
    var showQuote = function () {
      var i;
      do { i = Math.floor(Math.random() * quotes.length); } while (i === qLast && quotes.length > 1);
      qLast = i;
      typeQuote(quotes[i]);
    };
    var setQuote = function (open) {
      qCard.hidden = !open;
      qBtn.setAttribute('aria-expanded', String(open));
      if (open) { showQuote(); $('#quote-next').focus({ preventScroll: true }); }
      else { clearTimeout(qTimer); qCur = null; }
    };
    qBtn.addEventListener('click', function () { setQuote(qCard.hidden); });
    qStage.addEventListener('click', finishTyping);
    $('#quote-next').addEventListener('click', showQuote);
    $('#quote-close').addEventListener('click', function () { setQuote(false); qBtn.focus(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !qCard.hidden) { setQuote(false); qBtn.focus(); } });
  }

  /* ---------- GitHub: the profile photo loads from GitHub; if it cannot, it is left out ---------- */
  $$('img[data-gh]').forEach(function (im) {
    var gone = function () { im.remove(); };
    im.addEventListener('error', gone);
    if (im.complete && im.naturalWidth === 0) gone();
  });

  /* ---------- review notes: items that still need your confirmation ---------- */
  var items = $$('[data-confirm]');
  var enabled = root.hasAttribute('data-review') || location.hash === '#review';
  if (enabled && items.length) {
    root.setAttribute('data-review', '');
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'review-btn';
    btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'review-panel');
    btn.textContent = 'Review notes (' + items.length + ')';
    var panel = document.createElement('aside');
    panel.className = 'review-panel'; panel.id = 'review-panel'; panel.setAttribute('aria-label', 'Items that need confirmation');
    var h = document.createElement('h2'); h.textContent = 'Needs your confirmation'; panel.appendChild(h);
    var ol = document.createElement('ol');
    items.forEach(function (it, n) {
      it.id = it.id || 'confirm-' + (n + 1);
      var li = document.createElement('li');
      var a = document.createElement('a'); a.href = '#' + it.id; a.textContent = it.getAttribute('data-confirm');
      li.appendChild(a); ol.appendChild(li);
    });
    panel.appendChild(ol);
    var h3 = document.createElement('h3'); h3.textContent = 'Still needed'; panel.appendChild(h3);
    var ul = document.createElement('ul');
    ['Brain-tumor repository: I could not find one on your GitHub (it may be private or named differently)', 'Your GitHub profile photo as a file, if you want it stored inside the site instead of loaded from GitHub', 'Optional: promotion ceremony photos (the LinkedIn dates are already used)', 'Optional: project screenshots or result figures, such as confusion matrices or segmentation overlays', 'The 3.50 CGPA scale, and 2 or 3 factual lines about your duties at Apex DMIT'].forEach(function (t) {
      var li = document.createElement('li'); li.textContent = t; ul.appendChild(li);
    });
    panel.appendChild(ul);
    document.body.appendChild(panel); document.body.appendChild(btn);
    btn.addEventListener('click', function () {
      var on = root.hasAttribute('data-reviewing');
      if (on) root.removeAttribute('data-reviewing'); else root.setAttribute('data-reviewing', '');
      btn.setAttribute('aria-expanded', String(!on));
    });
  }
})();
