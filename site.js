(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };

  // Measured pump flow map (Test A, 12 V). Between 0.20 and 0.30 the line is interpolated.
  var FD = [0, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0];
  var FQ = [0, 0, 6.84, 10.58, 13.39, 15.54, 17.22, 18.52, 20.16, 22.28];
  function flow(u) {
    if (u <= 0.2) return 0;
    for (var i = 1; i < FD.length; i++) {
      if (u <= FD[i]) return FQ[i - 1] + (FQ[i] - FQ[i - 1]) * (u - FD[i - 1]) / (FD[i] - FD[i - 1]);
    }
    return FQ[FQ.length - 1];
  }

  /* ---------------------------------------------------------- scroll progress */
  function progress() {
    var h = root.scrollHeight - window.innerHeight;
    var p = h > 0 ? clamp(window.scrollY / h, 0, 1) : 0;
    root.style.setProperty('--p', p.toFixed(4));
  }
  window.addEventListener('scroll', progress, { passive: true });
  window.addEventListener('resize', progress);
  progress();

  /* ---------------------------------------------------------- hero bubbles */
  function bubbles() {
    var hero = document.querySelector('.hero');
    if (!hero || reduce) return;
    var c = document.createElement('canvas');
    c.className = 'bubbles';
    c.setAttribute('aria-hidden', 'true');
    hero.insertBefore(c, hero.firstChild);
    var ctx = c.getContext('2d'), W = 0, H = 0, list = [], visible = true, last = 0, spawn = 0;
    function size() {
      var d = Math.min(2, window.devicePixelRatio || 1);
      W = hero.clientWidth; H = hero.clientHeight;
      c.width = W * d; c.height = H * d; c.style.width = W + 'px'; c.style.height = H + 'px';
      ctx.setTransform(d, 0, 0, d, 0, 0);
    }
    function add(x, y, big) {
      list.push({ bx: x, x: x, y: y, r: big ? 3 + Math.random() * 8 : 1.5 + Math.random() * 4.5,
        vy: 16 + Math.random() * 34, ph: Math.random() * 6.28, sw: 4 + Math.random() * 12,
        a: 0.22 + Math.random() * 0.35, age: 0 });
    }
    size();
    for (var i = 0; i < 22; i++) add(Math.random() * W, Math.random() * H, false);
    hero.addEventListener('pointerdown', function (e) {
      if (e.target.closest('a, button')) return;
      var r = hero.getBoundingClientRect();
      for (var k = 0; k < 16; k++) add(e.clientX - r.left + (Math.random() - 0.5) * 36, e.clientY - r.top + (Math.random() - 0.5) * 24, true);
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(hero);
    }
    window.addEventListener('resize', size);
    function frame(ts) {
      requestAnimationFrame(frame);
      var dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
      if (!visible || document.hidden) return;
      spawn += dt;
      if (spawn > 0.7) { spawn = 0; add(Math.random() * W, H + 10, false); }
      ctx.clearRect(0, 0, W, H);
      for (var j = list.length - 1; j >= 0; j--) {
        var b = list[j];
        b.age += dt; b.y -= b.vy * dt; b.x = b.bx + Math.sin(b.ph + b.age * 1.6) * b.sw;
        if (b.y < -20) { list.splice(j, 1); continue; }
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.283);
        ctx.strokeStyle = 'rgba(238,248,252,' + b.a + ')'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.beginPath(); ctx.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.28, 0, 6.283);
        ctx.fillStyle = 'rgba(238,248,252,' + (b.a + 0.15) + ')'; ctx.fill();
      }
    }
    requestAnimationFrame(frame);
  }

  /* ---------------------------------------------------------- figure lightbox */
  function lightbox() {
    var imgs = document.querySelectorAll('.plate img, .frame img');
    if (!imgs.length) return;
    var box = document.createElement('div');
    box.className = 'lb'; box.hidden = true;
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Enlarged figure');
    box.innerHTML = '<button class="lb-x" type="button" aria-label="Close">×</button><figure><img alt=""><figcaption></figcaption></figure>';
    document.body.appendChild(box);
    var bi = box.querySelector('img'), bc = box.querySelector('figcaption'), back = null;
    function open(img) {
      back = img; bi.src = img.currentSrc || img.src; bi.alt = img.alt;
      var f = img.closest('figure'), cap = f && f.querySelector('figcaption');
      bc.textContent = cap ? cap.textContent : '';
      box.hidden = false; document.body.classList.add('lb-open');
      box.querySelector('.lb-x').focus();
    }
    function close() {
      if (box.hidden) return;
      box.hidden = true; document.body.classList.remove('lb-open');
      if (back) back.focus();
    }
    Array.prototype.forEach.call(imgs, function (img) {
      img.tabIndex = 0;
      img.setAttribute('role', 'button');
      img.addEventListener('click', function () { open(img); });
      img.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(img); } });
    });
    box.addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }

  /* ---------------------------------------------------------- pump explorer */
  function pumpExplorer() {
    var box = document.getElementById('pumpx');
    if (!box) return;
    var svg = box.querySelector('svg'), inp = document.getElementById('duty'), out = document.getElementById('dutyOut');
    var W = 520, H = 300, L = 54, R = 16, T = 18, B = 46;
    var X = function (u) { return L + (W - L - R) * u; };
    var Y = function (q) { return T + (H - T - B) * (1 - q / 24); };
    var s = '';
    s += '<rect class="dead" x="' + X(0) + '" y="' + T + '" width="' + (X(0.2) - X(0)) + '" height="' + (Y(0) - T) + '"/>';
    s += '<rect class="ctl" x="' + X(0.25) + '" y="' + T + '" width="' + (X(0.6) - X(0.25)) + '" height="' + (Y(0) - T) + '"/>';
    [0, 5, 10, 15, 20].forEach(function (q) {
      s += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(q) + '" y2="' + Y(q) + '"/>';
      s += '<text class="txt" x="' + (L - 8) + '" y="' + (Y(q) + 4) + '" text-anchor="end">' + q + '</text>';
    });
    [0, 0.2, 0.4, 0.6, 0.8, 1].forEach(function (u) {
      s += '<text class="txt" x="' + X(u) + '" y="' + (Y(0) + 18) + '" text-anchor="middle">' + u.toFixed(1) + '</text>';
    });
    s += '<line class="ax" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(0) + '" y2="' + Y(0) + '"/>';
    s += '<text class="txt" x="' + ((L + W - R) / 2) + '" y="' + (H - 6) + '" text-anchor="middle">Pump duty u</text>';
    s += '<text class="txt" transform="translate(14 ' + ((T + Y(0)) / 2) + ') rotate(-90)" text-anchor="middle">Flow Q (mL/s)</text>';
    s += '<text class="zl" x="' + X(0.1) + '" y="' + (T + 16) + '" text-anchor="middle">dead band</text>';
    s += '<text class="zl" x="' + X(0.425) + '" y="' + (T + 16) + '" text-anchor="middle">controller range</text>';
    s += '<path class="curve est" d="M' + X(0) + ' ' + Y(0) + ' L' + X(0.2) + ' ' + Y(0) + ' L' + X(0.3) + ' ' + Y(6.84) + '"/>';
    var d = '';
    for (var i = 2; i < FD.length; i++) d += (i === 2 ? 'M' : 'L') + X(FD[i]) + ' ' + Y(FQ[i]);
    s += '<path class="curve" d="' + d + '"/>';
    for (var j = 2; j < FD.length; j++) s += '<circle class="pt" cx="' + X(FD[j]) + '" cy="' + Y(FQ[j]) + '" r="4"/>';
    s += '<line class="guide" id="pxGuide" y1="' + T + '" y2="' + Y(0) + '"/>';
    s += '<circle class="halo" id="pxHalo" r="13"/><circle class="dot" id="pxDot" r="7"/>';
    svg.innerHTML = s;
    var guide = document.getElementById('pxGuide'), dot = document.getElementById('pxDot'), halo = document.getElementById('pxHalo');
    var vQ = document.getElementById('pxQ'), vR = document.getElementById('pxRise'), vZ = document.getElementById('pxZone'), vN = document.getElementById('pxNote');
    var jet = box.querySelector('.pumpx-jet i');
    function update() {
      var u = +inp.value, q = flow(u);
      out.textContent = u.toFixed(2);
      guide.setAttribute('x1', X(u)); guide.setAttribute('x2', X(u));
      dot.setAttribute('cx', X(u)); dot.setAttribute('cy', Y(q));
      halo.setAttribute('cx', X(u)); halo.setAttribute('cy', Y(q));
      vQ.textContent = q.toFixed(1) + ' mL/s';
      vR.textContent = (q / 5.7).toFixed(2) + ' mm/s';
      var z, n;
      if (u < 0.2) { z = 'Dead band'; n = 'The motor spins but no water comes out.'; }
      else if (u < 0.25) { z = 'Below the floor'; n = 'The controller never commands less than 0.25, just above the dead band.'; }
      else if (u <= 0.6) { z = 'Controller range'; n = 'The surface stays calm enough to measure through. The fill runs saturated at 0.60.'; }
      else if (u < 0.8) { z = 'Above the cap'; n = 'Churn grows and the sensor reading runs deeper.'; }
      else { z = 'Stalls'; n = 'At 0.80 to 0.90 the reading stalled or the fill faulted with "level not rising".'; }
      vZ.textContent = z; vN.textContent = n;
      box.setAttribute('data-zone', z.toLowerCase().replace(/ /g, '-'));
      if (jet) { jet.style.width = (q / 22.28 * 100).toFixed(1) + '%'; }
    }
    inp.addEventListener('input', update);
    update();
  }

  /* ---------------------------------------------------------- fill simulator */
  function simulator() {
    var el = document.getElementById('sim');
    if (!el) return;
    var cv = el.querySelector('.sim-bottle'), tcv = el.querySelector('.sim-trace');
    var ctx = cv.getContext('2d'), tctx = tcv.getContext('2d');
    var ringEl = el.querySelector('.ring'), dots = [];
    for (var i = 0; i < 12; i++) {
      var sp = document.createElement('span'), a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      sp.style.transform = 'translate(' + (Math.cos(a) * 32).toFixed(1) + 'px,' + (Math.sin(a) * 32).toFixed(1) + 'px)';
      ringEl.appendChild(sp); dots.push(sp);
    }
    var q = function (id) { return document.getElementById(id); };
    var ui = { t: q('simT'), st: q('simSt'), u: q('simU'), b: q('simB'), r: q('simR'), e: q('simE'), go: q('simGo'), reset: q('simReset') };
    var msg = el.querySelector('.sim-msg'), hist = el.querySelector('.sim-hist');
    var opts = { alg: 'C', start: 'empty', speed: 4 };
    var DEPTH = 210, NECK = 35, SHOULDER = 55, A_BODY = 5.7, A_NECK = 2.4, TARGET = 15, DT = 1 / 15;
    var NAMES = { IDLE: 'Idle', FILL: 'Filling', CALM: 'Calm check', SETTLE: 'Calm check', DONE: 'Done', FAULT: 'Fault' };
    function gauss() { var u = 0; while (!u) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random()); }
    function law(e) { return e > 30 ? clamp(0.25 + 0.01 * e, 0.25, 0.6) : 0.32; }
    function fmtErr(e) { return (e >= 0 ? '+' : '−') + Math.abs(e).toFixed(1) + ' mm'; }
    var S, runs = 0, bub = [];

    function fresh() {
      var b0 = opts.start === 'empty' ? 205 : 95;
      S = { t: 0, b: b0, b0: b0, c: 0, u: 0, Q: 0, onT: 0, delay: 2.5, raw: b0, rf: b0, reads: [b0, b0, b0], calmBuf: [],
        mode: 'IDLE', phase: 1, calmT: 0, atStop: 0, bias: 0, trace: [], churnMax: 4 + Math.random() * 14, running: false };
      bub = [];
    }
    function say(t) { msg.textContent = t; }
    function addHist(t, warn) {
      var e = hist.querySelector('.empty'); if (e) e.remove();
      var li = document.createElement('li'); li.textContent = t; if (warn) li.className = 'warn';
      hist.insertBefore(li, hist.firstChild);
      while (hist.children.length > 6) hist.removeChild(hist.lastChild);
    }
    function finish() {
      var s = S; s.mode = 'DONE'; s.running = false; s.u = 0; runs++;
      var err = s.b - TARGET, near = s.b < 8;
      say('Done in ' + s.t.toFixed(0) + ' s. The true level is ' + s.b.toFixed(1) + ' mm below the rim, ' + fmtErr(err) + ' from the target' + (near ? ', a near spill.' : '.'));
      addHist(runs + '. ' + opts.alg + ' · ' + (opts.start === 'empty' ? 'empty' : 'half full') + ' · ' + s.t.toFixed(0) + ' s · ' + fmtErr(err) + (near ? ' · near spill' : ''), near);
      syncBtn();
    }
    function fault(why) {
      var s = S; s.mode = 'FAULT'; s.running = false; s.u = 0; runs++;
      say('Fault: ' + why + '. The pump is off.');
      addHist(runs + '. ' + opts.alg + ' · fault · ' + why, true);
      syncBtn();
    }
    function step() {
      var s = S, e = s.rf - TARGET;
      if (s.mode === 'FILL') {
        if (s.t > 180) return fault('fill longer than 180 s');
        if (s.rf < 8) return fault('overfill guard');
        if (opts.alg === 'A') {
          if (e <= 0) { s.mode = 'SETTLE'; s.calmT = s.t; s.u = 0; } else s.u = law(e);
        } else if (s.phase === 1) {
          if (e <= 12) { s.atStop = s.rf; s.mode = 'CALM'; s.calmT = s.t; s.u = 0; } else s.u = law(e);
        } else {
          if (s.rf - s.bias - TARGET <= 0) { s.mode = 'CALM'; s.calmT = s.t; s.u = 0; } else s.u = 0.32;
        }
      } else s.u = 0;
      if ((s.mode === 'CALM' || s.mode === 'SETTLE') && s.t - s.calmT >= 3.5) {
        var last = s.calmBuf.slice(-30).sort(function (x, y) { return x - y; });
        var calm = last.length > 1 ? last[1] : last[0];
        if (s.mode === 'SETTLE' || s.phase === 2 || calm - TARGET <= 4) return finish();
        s.bias = s.atStop - calm; s.phase = 2; s.mode = 'FILL'; s.onT = 0;
        say('Calm check: the live reading ran ' + s.bias.toFixed(1) + ' mm deep. Pumping again at 0.32 with that bias removed.');
      }
      if (s.u > 0) s.onT += DT; else s.onT = 0;
      s.Q = s.onT >= s.delay ? flow(s.u) : 0;
      if (s.Q > 0) s.delay = 1.0;
      s.b -= s.Q / (s.b < NECK ? A_NECK : A_BODY) * DT;
      if (s.b < 0) s.b = 0;
      var ct = s.Q > 0 ? s.churnMax * s.Q / 15.54 : 0;
      s.c += (ct - s.c) * (1 - Math.exp(-DT / (s.Q > 0 ? 0.7 : 1.6)));
      var raw = s.b + s.c + gauss() * 2.2;
      if (s.Q > 0 && Math.random() < 0.04) raw += Math.random() * 14;
      s.raw = raw;
      s.reads.push(raw); if (s.reads.length > 3) s.reads.shift();
      s.rf = s.reads.slice().sort(function (x, y) { return x - y; })[1];
      s.calmBuf.push(raw); if (s.calmBuf.length > 60) s.calmBuf.shift();
      s.trace.push([s.t, s.b, raw, s.u]);
      s.t += DT;
    }
    function syncBtn() {
      ui.go.textContent = S.running ? 'Pause' : S.mode === 'IDLE' ? 'Start fill' : (S.mode === 'DONE' || S.mode === 'FAULT') ? 'Fill again' : 'Resume';
    }
    ui.go.addEventListener('click', function () {
      if (S.mode === 'DONE' || S.mode === 'FAULT') fresh();
      if (S.mode === 'IDLE') {
        S.mode = 'FILL'; S.running = true;
        say(opts.alg === 'C' ? 'Filling. Algorithm C stops 12 mm short, takes a calm reading, then corrects for the bias.'
                             : 'Filling. Algorithm A stops as soon as the live reading reaches the target.');
      } else S.running = !S.running;
      syncBtn();
    });
    ui.reset.addEventListener('click', function () { fresh(); say('Reset. Press Start fill.'); syncBtn(); });
    Array.prototype.forEach.call(el.querySelectorAll('.seg'), function (seg) {
      seg.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        Array.prototype.forEach.call(seg.querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        var k = seg.getAttribute('data-key');
        if (k === 'speed') { opts.speed = +b.getAttribute('data-v'); return; }
        opts[k] = b.getAttribute('data-v');
        fresh(); syncBtn();
        say('Bottle 2, ' + (opts.start === 'empty' ? 'starting empty' : 'starting half full') + ', algorithm ' + opts.alg + '. Press Start fill.');
      });
    });

    var W = 0, H = 0, TW = 0, TH = 0;
    function size() {
      var d = Math.min(2, window.devicePixelRatio || 1);
      W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.round(W * d); cv.height = Math.round(H * d); ctx.setTransform(d, 0, 0, d, 0, 0);
      TW = tcv.clientWidth; TH = tcv.clientHeight; tcv.width = Math.round(TW * d); tcv.height = Math.round(TH * d); tctx.setTransform(d, 0, 0, d, 0, 0);
    }
    function geom() {
      var y0 = H * 0.27, sc = (H * 0.68) / DEPTH, cx = W * 0.5;
      var wB = Math.min(W * 0.52, sc * 92), wN = wB * 0.62;
      return { y0: y0, sc: sc, cx: cx, wB: wB, wN: wN, yN: y0 + NECK * sc, yS: y0 + SHOULDER * sc, yB: y0 + DEPTH * sc };
    }
    function bottlePath(g, close) {
      var r = 16, L = g.cx - g.wB / 2, Rr = g.cx + g.wB / 2, nl = g.cx - g.wN / 2, nr = g.cx + g.wN / 2;
      ctx.beginPath();
      ctx.moveTo(nl, g.y0); ctx.lineTo(nl, g.yN);
      ctx.quadraticCurveTo(L, g.yN, L, g.yS);
      ctx.lineTo(L, g.yB - r); ctx.quadraticCurveTo(L, g.yB, L + r, g.yB);
      ctx.lineTo(Rr - r, g.yB); ctx.quadraticCurveTo(Rr, g.yB, Rr, g.yB - r);
      ctx.lineTo(Rr, g.yS); ctx.quadraticCurveTo(Rr, g.yN, nr, g.yN);
      ctx.lineTo(nr, g.y0);
      if (close) ctx.closePath();
    }
    function widthAt(g, b) { return b < NECK ? g.wN : g.wB; }
    function draw(T, rdt) {
      var g = geom(), s = S;
      ctx.clearRect(0, 0, W, H);
      var ySurf = g.y0 + s.b * g.sc, yRead = g.y0 + clamp(s.raw, -4, DEPTH + 6) * g.sc;
      var sy = H * 0.04;
      // sensor beam and body
      ctx.fillStyle = 'rgba(255,178,155,0.10)';
      ctx.beginPath(); ctx.moveTo(g.cx - 5, sy + 14); ctx.lineTo(g.cx + 5, sy + 14);
      ctx.lineTo(g.cx + g.wN * 0.4, yRead); ctx.lineTo(g.cx - g.wN * 0.4, yRead); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(238,248,252,0.92)'; ctx.fillRect(g.cx - 24, sy, 48, 14);
      ctx.fillStyle = '#0c3a4f'; ctx.font = '600 9px "IBM Plex Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText('ToF', g.cx, sy + 10.5);
      // tube to spout
      var ox = g.cx - g.wN * 0.18, oy = g.y0 - 10, tyy = H * 0.15, tx0 = Math.max(8, g.cx - g.wB * 0.95);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(238,248,252,0.35)'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(tx0, tyy); ctx.lineTo(ox, tyy); ctx.lineTo(ox, oy); ctx.stroke();
      if (s.u > 0) {
        var len = (ox - tx0) + (oy - tyy), p = Math.min(1, s.onT / s.delay);
        ctx.strokeStyle = '#6ec0de'; ctx.lineWidth = 3; ctx.setLineDash([len * p, len + 10]);
        ctx.beginPath(); ctx.moveTo(tx0, tyy); ctx.lineTo(ox, tyy); ctx.lineTo(ox, oy); ctx.stroke(); ctx.setLineDash([]);
      }
      // jet
      if (s.Q > 0) {
        ctx.strokeStyle = 'rgba(159,216,236,0.9)'; ctx.lineWidth = 1.5 + s.Q / 7;
        ctx.beginPath(); ctx.moveTo(ox, oy);
        for (var y = oy; y < ySurf; y += 5) ctx.lineTo(ox + Math.sin(T * 28 + y * 0.35) * 1.3, y);
        ctx.lineTo(ox, ySurf); ctx.stroke();
        if (!reduce && Math.random() < 0.5 + s.Q / 30) bub.push({ x: ox + (Math.random() - 0.5) * 14, y: ySurf + 6 + Math.random() * 50, r: 1 + Math.random() * 2.5 });
      }
      // water
      ctx.save(); bottlePath(g, true); ctx.clip();
      var grd = ctx.createLinearGradient(0, ySurf, 0, g.yB);
      grd.addColorStop(0, '#6ec0de'); grd.addColorStop(1, '#1d6f93');
      ctx.fillStyle = grd;
      var amp = reduce ? 0.6 : 1 + s.c * 0.3;
      ctx.beginPath(); ctx.moveTo(g.cx - g.wB, g.yB + 4); ctx.lineTo(g.cx - g.wB, ySurf);
      for (var x = g.cx - g.wB; x <= g.cx + g.wB; x += 3) {
        ctx.lineTo(x, ySurf + Math.sin(x * 0.07 + T * 3.1) * amp * 0.6 + Math.sin(x * 0.15 - T * 4.4) * amp * 0.4);
      }
      ctx.lineTo(g.cx + g.wB, g.yB + 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(238,248,252,0.55)';
      for (var k = bub.length - 1; k >= 0; k--) {
        var bb = bub[k]; bb.y -= 34 * rdt; bb.x += Math.sin(T * 6 + k) * 0.2;
        if (bb.y < ySurf + 1) { bub.splice(k, 1); continue; }
        ctx.beginPath(); ctx.arc(bb.x, bb.y, bb.r, 0, 6.283); ctx.fill();
      }
      ctx.restore();
      // glass
      bottlePath(g, false);
      ctx.strokeStyle = 'rgba(238,248,252,0.85)'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.font = '11px "IBM Plex Mono", monospace';
      // rim
      ctx.fillStyle = 'rgba(238,248,252,0.75)'; ctx.textAlign = 'right';
      ctx.fillText('rim', g.cx - g.wN / 2 - 10, g.y0 + 4);
      // target
      var yT = g.y0 + TARGET * g.sc;
      ctx.strokeStyle = '#f2cb7c'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(g.cx - g.wN / 2 - 6, yT); ctx.lineTo(g.cx + g.wN / 2 + 6, yT); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#f2cb7c'; ctx.textAlign = 'left'; ctx.fillText('target', g.cx + g.wN / 2 + 10, yT + 4);
      // sensor reading
      if (s.mode !== 'IDLE') {
        var wr = widthAt(g, clamp(s.raw, 0, DEPTH));
        ctx.strokeStyle = '#ffa88f'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(g.cx - wr / 2 - 8, yRead); ctx.lineTo(g.cx + wr / 2 + 8, yRead); ctx.stroke();
        ctx.fillStyle = '#ffa88f'; ctx.textAlign = 'right';
        ctx.fillText('sensor', g.cx - wr / 2 - 12, yRead + 4);
      }
    }
    function drawTrace() {
      var c = tctx, w = TW, h = TH, s = S;
      c.clearRect(0, 0, w, h);
      var pl = 40, pr = 8, pt = 8, uh = 26, gap = 12, pb = 20, ph = h - pt - uh - gap - pb;
      var tmax = Math.max(90, Math.ceil((s.t + 5) / 15) * 15);
      var Xf = function (t) { return pl + (w - pl - pr) * t / tmax; };
      var Yf = function (b) { return pt + ph * clamp(b, -4, DEPTH) / DEPTH; };
      var ub = pt + ph + gap + uh;
      var Uf = function (u) { return ub - uh * clamp(u, 0, 0.6) / 0.6; };
      c.font = '10px "IBM Plex Mono", monospace'; c.fillStyle = 'rgba(238,248,252,0.6)'; c.textAlign = 'right';
      c.strokeStyle = 'rgba(238,248,252,0.14)'; c.lineWidth = 1;
      [0, 100, 200].forEach(function (b) { c.beginPath(); c.moveTo(pl, Yf(b)); c.lineTo(w - pr, Yf(b)); c.stroke(); c.fillText(b + '', pl - 6, Yf(b) + 3); });
      c.fillText('u', pl - 6, ub - uh / 2 + 3);
      c.beginPath(); c.moveTo(pl, ub); c.lineTo(w - pr, ub); c.stroke();
      var stepT = tmax <= 120 ? 15 : 30; c.textAlign = 'center';
      for (var t = 0; t <= tmax; t += stepT) c.fillText(t + ' s', Xf(t), h - 5);
      c.strokeStyle = '#f2cb7c'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(pl, Yf(TARGET)); c.lineTo(w - pr, Yf(TARGET)); c.stroke(); c.setLineDash([]);
      var tr = s.trace, n = tr.length, i;
      if (n > 1) {
        c.strokeStyle = 'rgba(255,168,143,0.6)'; c.lineWidth = 1; c.beginPath();
        for (i = 0; i < n; i++) { var p = tr[i]; i ? c.lineTo(Xf(p[0]), Yf(p[2])) : c.moveTo(Xf(p[0]), Yf(p[2])); } c.stroke();
        c.strokeStyle = '#6ec0de'; c.lineWidth = 2.2; c.beginPath();
        for (i = 0; i < n; i++) { var p2 = tr[i]; i ? c.lineTo(Xf(p2[0]), Yf(p2[1])) : c.moveTo(Xf(p2[0]), Yf(p2[1])); } c.stroke();
        c.strokeStyle = '#c6e1ed'; c.lineWidth = 1.5; c.beginPath();
        for (i = 0; i < n; i++) {
          var p3 = tr[i];
          if (!i) c.moveTo(Xf(p3[0]), Uf(p3[3]));
          else { c.lineTo(Xf(p3[0]), Uf(tr[i - 1][3])); c.lineTo(Xf(p3[0]), Uf(p3[3])); }
        }
        c.stroke();
      }
    }
    var prev = {};
    function set(k, v) { if (prev[k] !== v) { prev[k] = v; ui[k].textContent = v; } }
    function readout() {
      var s = S;
      set('t', s.t.toFixed(1) + ' s'); set('st', NAMES[s.mode]); set('u', s.u.toFixed(2));
      set('b', s.b.toFixed(1) + ' mm'); set('r', s.mode === 'IDLE' ? '—' : s.raw.toFixed(1) + ' mm');
      set('e', s.mode === 'IDLE' ? '—' : (s.rf - TARGET).toFixed(1) + ' mm');
      el.setAttribute('data-mode', s.mode.toLowerCase());
    }
    function ring(T) {
      var s = S;
      for (var i = 0; i < 12; i++) {
        var col = 'rgba(238,248,252,0.16)', glow = 'none';
        if (s.mode === 'FILL') {
          var p = clamp((s.b0 - s.rf) / (s.b0 - TARGET), 0, 1);
          if (i < Math.max(1, Math.round(p * 12))) { col = 'hsl(' + Math.round(i / 11 * 120) + ',85%,56%)'; glow = '0 0 10px ' + col; }
        } else if (s.mode === 'CALM' || s.mode === 'SETTLE') {
          var a = reduce ? 0.85 : 0.45 + 0.45 * Math.sin(T * 6);
          col = 'rgba(86,164,255,' + a.toFixed(2) + ')'; glow = '0 0 12px rgba(86,164,255,' + a.toFixed(2) + ')';
        } else if (s.mode === 'DONE') { col = '#3ddc84'; glow = '0 0 10px #3ddc84'; }
        else if (s.mode === 'FAULT') { if (reduce || Math.floor(T * 4) % 2) { col = '#ff5a45'; glow = '0 0 12px #ff5a45'; } }
        dots[i].style.background = col; dots[i].style.boxShadow = glow;
      }
    }
    var lastTs = 0, acc = 0, visible = true;
    if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(el);
    function frame(ts) {
      requestAnimationFrame(frame);
      var rdt = Math.min(0.1, (ts - lastTs) / 1000 || 0); lastTs = ts;
      if (!visible || document.hidden) return;
      if (S.running) {
        acc += rdt * opts.speed;
        var n = 0;
        while (acc >= DT && n < 200 && S.running) { step(); acc -= DT; n++; }
      } else acc = 0;
      draw(ts / 1000, rdt); drawTrace(); readout(); ring(ts / 1000);
    }
    fresh(); size(); syncBtn(); readout(); draw(0, 0); drawTrace(); ring(0);
    if ('ResizeObserver' in window) { var ro = new ResizeObserver(size); ro.observe(cv); ro.observe(tcv); }
    else window.addEventListener('resize', size);
    requestAnimationFrame(frame);
  }

  /* ---------------------------------------------------------- timeline fill */
  function timeline() {
    var ol = document.querySelector('.tl-full');
    if (!ol) return;
    var items = ol.querySelectorAll('li');
    function upd() {
      var r = ol.getBoundingClientRect(), mid = window.innerHeight * 0.6;
      ol.style.setProperty('--tlp', clamp((mid - r.top) / r.height, 0, 1).toFixed(4));
      Array.prototype.forEach.call(items, function (li) {
        li.classList.toggle('past', li.getBoundingClientRect().top + 24 < mid);
      });
    }
    window.addEventListener('scroll', upd, { passive: true });
    window.addEventListener('resize', upd);
    upd();
  }

  bubbles();
  timeline();
  lightbox();
  pumpExplorer();
  simulator();
})();
