/* No Sé! — "Do ? ao !"
   Topo da Loja: pontos de interrogação nas cores da marca flutuam e
   tropeçam devagar (a dúvida de quem diz "no sé"); de tempos a tempos um
   endireita-se e vira "!". O cursor, ou um toque, decide os que estão perto.
   Desenhado num <canvas>; pára quando sai do ecrã ou o separador não está
   visível; com "reduzir movimento" fica uma imagem parada. */
(function () {
  "use strict";
  var wrap = document.querySelector("[data-duvidas]");
  if (!wrap) return;
  var hero = wrap.closest(".hero") || wrap;
  var cv = wrap.querySelector("canvas");
  var ctx = cv.getContext("2d");
  var media = window.matchMedia("(prefers-reduced-motion: reduce)");
  var reduce = media.matches;

  /* Areia, verde-garrafa clareado, rosé e cru: legíveis sobre o bordô escuro. */
  var COLORS = ["#E8DEC9", "#9DB497", "#E8B4BC", "#D9C7A6"];
  var BANG = "#F4EDDC";
  var RADIUS = 150;

  var W = 0, H = 0, dpr = 1, parts = [];
  var mouse = { x: -1e4, y: -1e4, on: false };
  var last = 0, raf = 0, visible = true, nextDecide = 0, burstTimer = 0;

  function rnd(a, b) { return a + Math.random() * (b - a); }

  function make(i) {
    var depth = Math.random();
    return {
      x: rnd(0, W), y: rnd(0, H),
      depth: depth,
      size: 20 + depth * depth * 100,
      vy: -(5 + depth * 16),
      vx: rnd(-4, 4),
      rot: rnd(-0.55, 0.55),
      ph: rnd(0, Math.PI * 2),
      sw: rnd(0.6, 1.4),
      color: COLORS[i % COLORS.length],
      alpha: 0.16 + depth * 0.46,
      t: 0, target: 0, hold: 0
    };
  }

  function resize() {
    var r = wrap.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.round(Math.min(44, Math.max(10, W * H / 26000)));
    if (parts.length !== n) {
      parts = [];
      for (var i = 0; i < n; i++) parts.push(make(i));
      /* Os pequenos (ao fundo) desenham-se primeiro. */
      parts.sort(function (a, b) { return a.depth - b.depth; });
    } else {
      parts.forEach(function (p) { p.x = Math.min(p.x, W); p.y = Math.min(p.y, H); });
    }
  }

  function draw(p, time) {
    var e = p.t * p.t * (3 - 2 * p.t);
    var wob = Math.sin(time * 0.0011 * p.sw + p.ph);
    var rot = (p.rot + wob * 0.24) * (1 - e);
    var bob = Math.sin(time * 0.0017 * p.sw + p.ph) * p.size * 0.06 * (1 - e);
    /* A troca faz-se como uma carta a virar: estreita, troca, alarga. */
    var flip = Math.abs(1 - 2 * e);
    var bang = e > 0.5;
    var s = p.size * (1 + 0.2 * Math.sin(Math.PI * e)) * (bang ? 1.08 : 1);
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.rotate(rot);
    ctx.scale(Math.max(0.04, flip), 1);
    /* Na zona do título, os sinais ficam mais apagados para o texto se ler bem. */
    var cx = Math.abs(p.x / W - 0.5), cy = p.y / H;
    var calm = cx < 0.34 && cy > 0.36 && cy < 0.92 ? 0.32 : 1;
    ctx.globalAlpha = Math.min(1, p.alpha + e * 0.4) * calm;
    ctx.fillStyle = bang ? BANG : p.color;
    ctx.font = (bang ? "500 " : "italic 300 ") + s.toFixed(1) + "px Fraunces, Georgia, serif";
    ctx.fillText(bang ? "!" : "?", 0, 0);
    ctx.restore();
  }

  function frame(time) {
    ctx.clearRect(0, 0, W, H);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (var i = 0; i < parts.length; i++) draw(parts[i], time);
  }

  function update(dt, time) {
    if (time > nextDecide) {
      var free = parts.filter(function (p) { return p.target === 0 && p.t < 0.05; });
      if (free.length) {
        var p0 = free[Math.floor(Math.random() * free.length)];
        p0.target = 1; p0.hold = rnd(2.4, 4.6);
      }
      nextDecide = time + rnd(650, 1400);
    }
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      var e = p.t;
      /* Um "!" decidido fica quieto; um "?" anda à deriva. */
      p.y += p.vy * dt * (1 - e * 0.85);
      p.x += (p.vx + Math.sin(time * 0.0005 + p.ph) * 6) * dt * (1 - e * 0.85);
      if (p.y < -p.size) { p.y = H + p.size; p.x = rnd(0, W); }
      if (p.x < -p.size) p.x = W + p.size; else if (p.x > W + p.size) p.x = -p.size;

      if (mouse.on) {
        var dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        if (d < RADIUS) {
          p.target = 1; p.hold = Math.max(p.hold, 1.4);
          var push = (RADIUS - d) / RADIUS * 46 * dt;
          p.x += dx / d * push; p.y += dy / d * push;
        }
      }
      if (p.target === 1 && p.t >= 1) {
        p.hold -= dt;
        if (p.hold <= 0) p.target = 0;
      }
      var speed = p.target ? 3.2 : 1.6;
      p.t = Math.max(0, Math.min(1, p.t + (p.target ? 1 : -1) * speed * dt));
    }
  }

  function loop(now) {
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    update(dt, now);
    frame(now);
    raf = requestAnimationFrame(loop);
  }
  function play() {
    if (reduce || raf || !visible || document.hidden) return;
    last = 0; raf = requestAnimationFrame(loop);
  }
  function pause() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  function still() {
    /* Imagem parada: uns já decididos, outros ainda não. */
    parts.forEach(function (p, i) { p.t = i % 3 === 0 ? 1 : 0; });
    frame(0);
  }

  hero.addEventListener("pointermove", function (ev) {
    if (ev.pointerType !== "mouse") return;
    var r = wrap.getBoundingClientRect();
    mouse.x = ev.clientX - r.left; mouse.y = ev.clientY - r.top; mouse.on = true;
  });
  hero.addEventListener("pointerleave", function () { mouse.on = false; });
  hero.addEventListener("pointerdown", function (ev) {
    if (ev.pointerType === "mouse") return;
    var r = wrap.getBoundingClientRect();
    mouse.x = ev.clientX - r.left; mouse.y = ev.clientY - r.top; mouse.on = true;
    clearTimeout(burstTimer);
    burstTimer = setTimeout(function () { mouse.on = false; }, 650);
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (en) {
      visible = en[0] && en[0].isIntersecting;
      if (visible) play(); else pause();
    }).observe(wrap);
  }
  document.addEventListener("visibilitychange", function () { if (document.hidden) pause(); else play(); });
  window.addEventListener("resize", function () { resize(); if (reduce) still(); });
  if (media.addEventListener) media.addEventListener("change", function () {
    reduce = media.matches;
    if (reduce) { pause(); still(); } else play();
  });

  function start() {
    resize();
    if (reduce) still(); else play();
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start); else start();
})();
