/* Paper cursor: a small arrow cut from grainy card. White over dark areas, black over light ones.
   Mouse and trackpad only; touch screens keep things as they are. */
(function () {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches || !window.DOMMatrix) return;

  var script = document.currentScript;
  var W = 28, H = 34, TIP = 6; /* the canvas is a little bigger than the arrow, to hold its shadow */
  function jit(n) { var s = Math.sin(n * 127.1) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; }

  /* a tile of speckle and short fibres, one speck to each screen pixel */
  function tile(base, dark, light) {
    var t = document.createElement('canvas'), n = 96, g, i, x, y, a;
    t.width = t.height = n;
    g = t.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, n, n);
    for (i = 0; i < 2600; i++) {
      x = (jit(i + 1) + 1) / 2 * n; y = (jit(i + 5001) + 1) / 2 * n;
      g.fillStyle = i % 2 ? dark : light; g.fillRect(x, y, i % 7 ? 1 : 2, i % 11 ? 1 : 2);
    }
    g.lineWidth = .8;
    for (i = 0; i < 130; i++) {
      x = (jit(i + 9001) + 1) / 2 * n; y = (jit(i + 12001) + 1) / 2 * n; a = jit(i + 15001) * 3.14;
      g.strokeStyle = i % 2 ? dark : light; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); g.stroke();
    }
    return t;
  }

  /* drawn once: after that the cursor only moves, so it never lags behind the hand */
  function arrow(white) {
    var d = window.devicePixelRatio || 1, el = document.createElement('canvas'), c = el.getContext('2d');
    el.width = W * d; el.height = H * d;
    el.className = 'paper-cursor__' + (white ? 'white' : 'black');
    c.scale(d, d); c.translate(TIP, TIP);
    var pts = [[0, 0], [0, 19.5], [5, 15], [14, 14.2]].map(function (p, i) {
      var r = i ? .12 : 0, n = i * 10; /* the tip stays exact */
      return [p[0] + jit(n + 3) * r, p[1] + jit(n + 77) * r];
    });
    function path(dx, dy) {
      c.beginPath();
      pts.forEach(function (p, i) { if (i) c.lineTo(p[0] + dx, p[1] + dy); else c.moveTo(p[0] + dx, p[1] + dy); });
      c.closePath();
    }
    var paper = c.createPattern(white ? tile('#eeebe2', 'rgba(70,60,45,.34)', 'rgba(255,255,255,.9)')
                                      : tile('#232224', 'rgba(0,0,0,.55)', 'rgba(245,244,240,.22)'), 'repeat');
    paper.setTransform(new DOMMatrix().scale(1 / d));
    /* the cut side of the card, with its shadow on the page */
    c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 2; c.shadowOffsetX = 1.2; c.shadowOffsetY = 1.6;
    path(1, 1.3); c.fillStyle = white ? '#9c978a' : '#77736c'; c.fill();
    c.shadowColor = 'transparent';
    path(0, 0); c.fillStyle = paper; c.fill();
    c.strokeStyle = white ? 'rgba(25,24,26,.6)' : 'rgba(245,244,240,.8)'; c.lineWidth = .75; c.lineJoin = 'round'; c.stroke();
    return el;
  }

  var cursor = document.createElement('div'), card = document.createElement('div');
  cursor.className = 'paper-cursor'; cursor.setAttribute('aria-hidden', 'true');
  card.appendChild(arrow(true)); card.appendChild(arrow(false));
  cursor.appendChild(card);
  var root = document.documentElement;
  root.appendChild(cursor); /* outside <body>, so page-wide rules cannot make it catch clicks */

  var x = 0, y = 0, under = null, queued = false;

  /* the first solid background beneath the pointer decides black or white */
  function isLight(el) {
    for (; el && el.nodeType === 1; el = el.parentElement) {
      var m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g);
      if (m && (m.length < 4 || +m[3] > .5)) return .299 * m[0] + .587 * m[1] + .114 * m[2] > 160;
    }
    return false;
  }
  /* the emblem is a picture, not a background colour: ask its own shape, so the eye holes stay dark */
  var shape = null, emblem = new Image();
  emblem.onload = function () {
    var t = document.createElement('canvas'), g = t.getContext('2d');
    t.width = 250; t.height = Math.round(250 * emblem.height / emblem.width);
    g.drawImage(emblem, 0, 0, t.width, t.height);
    try { shape = g.getImageData(0, 0, t.width, t.height); } catch (e) {} /* not readable when opened straight from a file */
  };
  emblem.src = new URL('../assets/emblem.png', script.src).href; /* from the script, so it works at any address */
  function loading() { return root.classList.contains('is-loading'); }
  function onEmblem(el) {
    /* on the loading screen the emblem ignores the mouse, so the page behind it is what gets reported */
    var box = loading() ? document.querySelector('.emblem') : el && el.closest && el.closest('.emblem, .lost'), face = box && box.querySelector('.emblem__face, img');
    if (!face || !shape) return false;
    var r = face.getBoundingClientRect(), px = Math.floor((x - r.left) / r.width * shape.width), py = Math.floor((y - r.top) / r.height * shape.height);
    return px >= 0 && py >= 0 && px < shape.width && py < shape.height && shape.data[(py * shape.width + px) * 4 + 3] > 127;
  }

  function read(el) {
    under = el;
    cursor.classList.toggle('on-light', onEmblem(el) || isLight(el));
    cursor.classList.toggle('is-over', !!(el && el.closest && el.closest('a, button, summary, [role="button"], .sticker, .cutout, .emblem')));
  }
  function hide() { root.classList.remove('has-paper-cursor'); }

  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return hide();
    x = e.clientX; y = e.clientY;
    cursor.style.transform = 'translate3d(' + (x - TIP) + 'px,' + (y - TIP) + 'px,0)';
    root.classList.add('has-paper-cursor');
    if (e.target !== under || loading() || (e.target.closest && e.target.closest('.emblem, .lost'))) read(e.target);
  }, { passive: true, capture: true });
  /* the page can move, or change colour, under a still hand */
  function recheck() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; read(document.elementFromPoint(x, y)); });
  }
  window.addEventListener('scroll', recheck, { passive: true, capture: true });
  window.addEventListener('pointerup', function () { cursor.classList.remove('is-down'); setTimeout(recheck, 250); }, true);
  window.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') hide(); else cursor.classList.add('is-down'); }, true);
  document.addEventListener('mouseout', function (e) { if (!e.relatedTarget) hide(); });
  window.addEventListener('blur', hide);
})();
