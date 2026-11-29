/* Hero background: an illustrative eye under cobalt-blue light, rendered procedurally.
   A corneal ulcer takes up fluorescein dye and glows yellow-green under that light.
   Outside the lens the image is noisy and low-contrast. Inside it the structure
   resolves and an attention map appears, strongest on the stained region.
   The lens follows the cursor (or a finger). Nothing here is patient data, and the page says so. */
(function () {
  'use strict';
  var canvas = document.getElementById('scan');
  var cover = document.getElementById('top');
  if (!canvas || !canvas.getContext || !cover) return;

  var ctx = canvas.getContext('2d', { alpha: false });
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var wide = window.matchMedia('(min-width: 1000px)');

  /* ---- value noise ---- */
  function hash(ix, iy) {
    var h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967295;
  }
  function vnoise(x, y) {
    var ix = Math.floor(x), iy = Math.floor(y);
    var fx = x - ix, fy = y - iy;
    var sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    var a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  function fbm(x, y) {
    var v = 0, a = 0.5;
    for (var i = 0; i < 4; i++) { v += a * vnoise(x, y); x *= 2.03; y *= 2.03; a *= 0.5; }
    return v;
  }
  function smooth(e0, e1, x) {
    var t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }

  /* ---- attention colormap (purple, magenta, orange, pale yellow) ---- */
  var LUT = new Uint8ClampedArray(256 * 4);
  (function lut() {
    var stops = [
      [0.00, 0, 0, 0, 0.00],
      [0.22, 88, 28, 135, 0.28],
      [0.50, 200, 50, 90, 0.55],
      [0.75, 250, 140, 20, 0.70],
      [1.00, 252, 240, 150, 0.80]
    ];
    for (var k = 0; k < 256; k++) {
      var t = k / 255, s = 0;
      while (s < stops.length - 2 && t > stops[s + 1][0]) s++;
      var a = stops[s], b = stops[s + 1];
      var u = (t - a[0]) / (b[0] - a[0]);
      for (var c = 1; c <= 4; c++) LUT[k * 4 + c - 1] = c < 4 ? a[c] + (b[c] - a[c]) * u : (a[4] + (b[4] - a[4]) * u) * 255;
    }
  })();

  /* ---- state, rebuilt whenever the hero changes size ---- */
  var SX = 0.24, SY = 0.20;                    /* ulcer centre, in eye units (1 unit = half the eye's width) */
  var W = 0, H = 0, k = 1;                     /* canvas size in pixels, and canvas pixels per CSS pixel */
  var EX = 0, EY = 0, S = 0;                   /* eye centre and half-width, in canvas pixels */
  var R = 0;                                   /* lens radius, in canvas pixels */
  var lum, stain, prox, noise, img, px;
  var lx = 0, ly = 0, tx = 0, ty = 0;
  var ready = false, lastInput = -1e9;

  function layout() {
    var cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (!cw || !ch) return false;
    var rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    var budget = cw < 700 ? 140000 : 260000;   /* pixels drawn per frame */
    k = Math.min(1, Math.sqrt(budget / (cw * ch)));
    W = Math.max(80, Math.round(cw * k));
    H = Math.max(80, Math.round(ch * k));
    var s, ex, ey;
    if (wide.matches) {
      /* text on the left, the eye fills the right of the page and may run off its edge */
      var vh = Math.min(ch, window.innerHeight);
      s = Math.min(vh * 0.54, cw * 0.35);
      ex = cw * 0.67;
      ey = Math.min(ch * 0.5, window.innerHeight * 0.53);
    } else {
      /* eye above the text: leave room for the header and the caption */
      var head = 3.75 * rem, tail = 2 * rem + 3.4 * rem;
      var avail = Math.max(80, ch - head - tail);
      s = Math.min(cw * 0.58, avail / 1.62);
      ex = cw / 2;
      ey = head + avail / 2;
    }
    EX = ex * k; EY = ey * k; S = s * k;
    R = Math.max(56 * k, s * 0.52 * k);
    canvas.width = W;
    canvas.height = H;
    return true;
  }

  function build() {
    var N = W * H;
    lum = new Float32Array(N);
    stain = new Float32Array(N);
    prox = new Float32Array(N);
    noise = new Float32Array(N);
    img = ctx.createImageData(W, H);
    px = img.data;
    var i, y, x;
    for (i = 0; i < N; i++) lum[i] = 0.08;      /* skin outside the eye */

    var x0 = Math.max(0, Math.floor(EX - S * 1.03)), x1 = Math.min(W - 1, Math.ceil(EX + S * 1.03));
    var y0 = Math.max(0, Math.floor(EY - S * 0.88)), y1 = Math.min(H - 1, Math.ceil(EY + S * 0.88));
    var irisR = 0.60, pupilR = 0.21;
    for (y = y0; y <= y1; y++) {
      for (x = x0; x <= x1; x++) {
        var nx = (x - EX) / S, ny = (y - EY) / S;
        var r = Math.sqrt(nx * nx + ny * ny) + 1e-6;
        var ca = nx / r, sa = ny / r;

        /* eyelid opening: an almond that closes at both corners */
        var q = Math.max(0, 1 - nx * nx);
        var qp = Math.pow(q, 0.55);
        var top = -0.80 * qp, bot = 0.78 * qp;
        var open = smooth(top - 0.03, top + 0.05, ny) * (1 - smooth(bot - 0.05, bot + 0.03, ny)) * smooth(0, 0.06, q);
        var lidShade = 0.07 + 0.05 * fbm(nx * 4 + 7, ny * 4 + 2);

        /* sclera, with a soft shadow toward the corners */
        var sclera = 0.40 + 0.14 * fbm(nx * 3.1 + 11, ny * 3.1 + 5) - 0.20 * smooth(0.55, 1.15, r);

        /* iris: radial fibres, a collarette ring and a dark limbal edge */
        var fib = fbm(ca * 6.0 + r * 1.6, sa * 6.0 + r * 1.1);
        var fine = vnoise(ca * 22 + r * 2, sa * 22);
        var iris = 0.32 + 0.50 * Math.pow(fib, 1.15) + 0.10 * fine;
        iris += 0.22 * Math.exp(-Math.pow((r - 0.34) / 0.05, 2));
        iris *= 0.62 + 0.38 * smooth(pupilR, 0.40, r);
        iris *= 1 - 0.62 * smooth(irisR - 0.07, irisR + 0.01, r);

        var inIris = 1 - smooth(irisR - 0.012, irisR + 0.012, r);
        var v = sclera * (1 - inIris) + iris * inIris;

        /* pupil */
        v *= smooth(pupilR - 0.012, pupilR + 0.012, r) * 0.97 + 0.03;

        /* specular glint from the slit lamp, upper left */
        var gx = (nx + 0.30) / 0.16, gy = (ny + 0.32) / 0.055;
        v += 0.95 * Math.exp(-(gx * gx + gy * gy)) + 0.10 * Math.exp(-Math.pow((r - 0.70) / 0.025, 2)) * smooth(-0.9, 0.1, -nx);

        v = lidShade * (1 - open) + v * open;

        /* fluorescein: an irregular patch on the cornea, with a faint halo of dye in the tears */
        var wob = 0.045 * (fbm(nx * 7 + 3, ny * 7 + 9) - 0.5) * 2 + 0.02 * (vnoise(nx * 19, ny * 19) - 0.5);
        var dx = nx - SX, dy = ny - SY;
        var d = Math.sqrt(dx * dx + dy * dy * 1.25) + wob;
        var core = 1 - smooth(0.10, 0.165, d);
        var rim = Math.exp(-Math.pow((d - 0.13) / 0.045, 2)) * 0.35;
        var halo = Math.exp(-(dx * dx + dy * dy) / (2 * 0.24 * 0.24)) * 0.22;
        var s1x = nx - (SX - 0.12), s1y = ny - (SY + 0.13);
        var speck = Math.exp(-(s1x * s1x + s1y * s1y) / (2 * 0.028 * 0.028)) * 0.55;
        var st = Math.min(1, core * (0.82 + 0.35 * fbm(nx * 13, ny * 13)) + rim + halo + speck) * open;

        var j = y * W + x;
        lum[j] = Math.min(1, Math.max(0, v));
        stain[j] = st;
        prox[j] = Math.exp(-(dx * dx + dy * dy) / (2 * 0.17 * 0.17));
      }
    }
    refreshNoise();
  }

  function refreshNoise() { for (var i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1; }

  /* ---- render ---- */
  var NOISE_OUT = 0.10;                          /* grain outside the lens, kept low so text stays readable */
  function render() {
    var R2 = R * R, core = R * 0.5, i = 0;
    for (var y = 0; y < H; y++) {
      var dy = y - ly, dy2 = dy * dy;
      for (var x = 0; x < W; x++, i++) {
        var dx = x - lx, d2 = dx * dx + dy2;
        var L = d2 < R2 ? 1 - smooth(core, R, Math.sqrt(d2)) : 0;
        var g = 0.5 + (lum[i] - 0.5) * (0.50 + 0.50 * L);
        var n = noise[i] * (NOISE_OUT * (1 - L) + 0.012 * L);
        var s = stain[i] * (0.80 + 0.20 * L);
        /* cobalt-lit tissue plus yellow-green dye */
        var r = g * 150 + s * 200 + n * 204;
        var gr = g * 190 + s * 245 + n * 204;
        var b = g * 255 + s * 30 + n * 230;
        r = r > 255 ? 255 : r < 0 ? 0 : r;
        gr = gr > 255 ? 255 : gr < 0 ? 0 : gr;
        b = b > 255 ? 255 : b < 0 ? 0 : b;
        var p = i * 4;
        if (L > 0) {
          var li = (((L * (0.10 + 0.90 * prox[i])) * 255) | 0) * 4;
          var a = LUT[li + 3] / 255 * 0.62;
          r = r * (1 - a) + LUT[li] * a;
          gr = gr * (1 - a) + LUT[li + 1] * a;
          b = b * (1 - a) + LUT[li + 2] * a;
        }
        px[p] = r; px[p + 1] = gr; px[p + 2] = b; px[p + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    /* lens outline */
    var ro = R * 0.82, tick = 8 * k;
    ctx.save();
    ctx.strokeStyle = 'rgba(200,229,44,0.95)';
    ctx.lineWidth = Math.max(1, 2 * k);
    ctx.setLineDash([7 * k, 9 * k]);
    ctx.beginPath();
    ctx.arc(lx, ly, ro, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    var t4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (var m = 0; m < 4; m++) {
      ctx.moveTo(lx + t4[m][0] * (ro - tick), ly + t4[m][1] * (ro - tick));
      ctx.lineTo(lx + t4[m][0] * (ro + tick), ly + t4[m][1] * (ro + tick));
    }
    ctx.stroke();
    ctx.restore();
  }

  /* ---- input: the lens follows the pointer anywhere over the hero ---- */
  function setTarget(ev) {
    if (!ready) return;
    var rect = canvas.getBoundingClientRect();
    tx = Math.min(W, Math.max(0, ((ev.clientX - rect.left) / rect.width) * W));
    ty = Math.min(H, Math.max(0, ((ev.clientY - rect.top) / rect.height) * H));
    lastInput = performance.now();
    if (reduce) { lx = tx; ly = ty; render(); }
  }
  cover.addEventListener('pointermove', setTarget);
  cover.addEventListener('pointerdown', setTarget);

  /* ---- loop ---- */
  var running = false, visible = true, lastFrame = 0, lastNoise = 0, raf = 0;
  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (t - lastFrame < 33) return;
    lastFrame = t;
    if (t - lastNoise > 110) { refreshNoise(); lastNoise = t; }
    if (t - lastInput > 1800) {
      /* idle: drift over the eye, passing across the stained region */
      tx = EX + S * (0.10 + 0.55 * Math.sin(t / 3300));
      ty = EY + S * (0.08 + 0.42 * Math.sin(t / 2500 + 1.2));
    }
    lx += (tx - lx) * 0.14;
    ly += (ty - ly) * 0.14;
    render();
  }
  function start() { if (ready && !running && visible && !document.hidden && !reduce) { running = true; raf = requestAnimationFrame(frame); } }
  function stop() { running = false; cancelAnimationFrame(raf); }

  function rest() {
    /* lens parked on the stained region */
    lx = tx = EX + SX * S * 0.6;
    ly = ty = EY + SY * S * 0.6;
  }
  function setup() {
    if (!layout()) return;
    build();
    rest();
    render();
    ready = true;
    canvas.classList.add('on');
    start();
  }

  /* first paint shows the text at once; the canvas fades in when it is ready */
  requestAnimationFrame(function () { setTimeout(setup, 0); });

  var timer = 0, lastW = 0, lastH = 0;
  function onResize() {
    var w = canvas.clientWidth, h = canvas.clientHeight;
    if (!ready || (Math.abs(w - lastW) < 3 && Math.abs(h - lastH) < 3)) { lastW = w; lastH = h; return; }
    lastW = w; lastH = h;
    clearTimeout(timer);
    timer = setTimeout(function () {
      stop();
      if (layout()) { build(); rest(); render(); start(); }
    }, 220);
  }
  if ('ResizeObserver' in window) new ResizeObserver(onResize).observe(canvas);
  else window.addEventListener('resize', onResize);

  if (!reduce) {
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        visible ? start() : stop();
      }, { threshold: 0.05 }).observe(cover);
    }
    document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
  }
})();
