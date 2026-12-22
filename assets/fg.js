/* Forge home — motion: loader, blur-reveal text, hero parallax, pinned steps, claims panel, work rail, stats, closing phones. No dependencies. */
(function () {
  "use strict";
  var D = document, H = D.documentElement, B = D.body;
  var RM = H.classList.contains("rm") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, c) { return (c || D).querySelector(s); };
  var $$ = function (s, c) { return [].slice.call((c || D).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var hero = $(".hero");

  /* ---- split words for blur reveal ---- */
  $$("[data-split]").forEach(function (el) {
    var words = el.textContent.trim().split(/\s+/), frag = D.createDocumentFragment();
    words.forEach(function (w, i) {
      var s = D.createElement("span"); s.className = "w"; s.style.setProperty("--i", i); s.textContent = w;
      frag.appendChild(s); if (i < words.length - 1) frag.appendChild(D.createTextNode(" "));
    });
    el.textContent = ""; el.appendChild(frag); el.classList.add("sp");
  });
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
    es.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } });
  }, { threshold: 0.2, rootMargin: "0px 0px -8% 0px" }) : null;
  var pinned = $(".st-fun");
  $$("[data-split]").forEach(function (el) {
    if (el === pinned) return;
    if (hero && hero.contains(el)) return; // hero text reveals after the loader
    io ? io.observe(el) : el.classList.add("in");
  });

  /* ---- rolling labels on pills (hover) ---- */
  if (!RM) $$(".pill").forEach(function (b) {
    var tn = [].slice.call(b.childNodes).filter(function (n) { return n.nodeType === 3 && n.textContent.trim(); })[0];
    if (!tn) return;
    var t = tn.textContent.trim(), o = D.createElement("span"), i = D.createElement("span");
    o.className = "rl"; i.textContent = t; i.setAttribute("data-t", t); o.appendChild(i);
    b.replaceChild(o, tn);
  });

  /* ---- page progress ticks (right edge) ---- */
  var pg = D.createElement("div"); pg.className = "prog"; pg.setAttribute("aria-hidden", "true");
  for (var pi = 0; pi < 24; pi++) pg.appendChild(D.createElement("i"));
  B.appendChild(pg); var pTicks = [].slice.call(pg.children), pLast = -1;

  /* ---- loader ---- */
  var ld = $("#ld");
  function heroIn() {
    hero && hero.classList.add("ready");
    $$("[data-split]", hero).forEach(function (el, i) { setTimeout(function () { el.classList.add("in"); }, 120 + i * 220); });
  }
  if (ld && H.classList.contains("ld-on")) {
    var num = $("#ldn"), img = $("#heroImg"), t0 = performance.now(), n = 0, out = false;
    var tick = function () {
      var el = performance.now() - t0, ready = img && img.complete && img.naturalWidth > 0;
      var target = ready ? 100 : Math.min(92, el / 22);
      if (el > 3200) target = 100;
      n += (target - n) * (ready ? 0.14 : 0.08);
      num.textContent = Math.round(n);
      if (!out && n > 99.3 && el > 650) {
        out = true; num.textContent = "100"; ld.classList.add("out"); heroIn();
        setTimeout(function () { ld.parentNode && ld.parentNode.removeChild(ld); }, 900);
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  } else {
    if (ld) ld.parentNode.removeChild(ld);
    heroIn();
  }

  /* ---- hero mouse parallax ---- */
  if (!RM && matchMedia("(pointer:fine)").matches && hero) {
    hero.addEventListener("pointermove", function (e) {
      var x = (e.clientX / innerWidth - 0.5) * -18, y = (e.clientY / innerHeight - 0.5) * -12;
      hero.style.setProperty("--mx", x.toFixed(1) + "px"); hero.style.setProperty("--my", y.toFixed(1) + "px");
    });
  }

  /* ---- header theme + scroll-linked scenes ---- */
  var hd = $("#hd"), themed = $$("[data-theme]");
  var steps = $(".steps"), frame = $("#stFrame"), sImgs = $$(".st-img"), sTxt = $$(".st-c"), sNum = $$(".st-n li"), arc = $("#arc"), arcP = $("#arcP"), bar = $("#stBar"), stTxt = $(".st-txt");
  var claims = $(".claims"), panel = $(".cl-panel");
  var close = $(".close"), phones = $$("#phones img"), closeBg = $(".close-bg");
  var arcF = $("#arcF"), arcR = $("#arcR");
  function arcShape() {
    if (!arcP) return;
    var d = innerWidth < 620 ? "M-20 600 C 220 590 420 560 600 480 S 880 330 1040 290" : "M-20 600 C 260 560 460 460 640 300 S 900 40 1040 -20";
    arcP.setAttribute("d", d); if (arcF) arcF.setAttribute("d", d + " L1040 600 L-20 600 Z");
  }
  arcShape();
  var arcLen = arcP ? arcP.getTotalLength() : 0, curK = -1, arcCum = [], arcSL = 0;
  function arcMeasure() { // screen-space lengths (the svg is stretched, so user-space fractions don't match the dashes)
    if (!arcP) return; arcLen = arcP.getTotalLength(); arcCum = [0]; arcSL = 0;
    var aw = arc.clientWidth, ah = arc.clientHeight * 0.78, N = 160, prev = arcP.getPointAtLength(0);
    for (var i = 1; i <= N; i++) { var q = arcP.getPointAtLength(arcLen * i / N); arcSL += Math.hypot((q.x - prev.x) / 1000 * aw, (q.y - prev.y) / 600 * ah); arcCum.push(arcSL); prev = q; }
    arcP.style.strokeDasharray = arcSL.toFixed(1) + " " + (arcSL + 10).toFixed(1);
  }
  arcMeasure();
  if (sImgs[0]) sImgs[0].classList.add("on"), sTxt[0] && sTxt[0].classList.add("on");

  function prog(el) { var r = el.getBoundingClientRect(), t = r.height - innerHeight; return t > 0 ? clamp(-r.top / t, 0, 1) : (r.top < 0 ? 1 : 0); }

  function update() {
    // header colour: theme of whatever is under the header line
    var y = 34, th = "dark";
    for (var i = 0; i < themed.length; i++) { var r = themed[i].getBoundingClientRect(); if (r.top <= y && r.bottom > y) { th = themed[i].getAttribute("data-theme"); break; } }
    hd.classList.toggle("lt", th === "light");
    var hr = hero ? hero.getBoundingClientRect() : null;
    B.classList.toggle("in-hero", !!hr && hr.bottom > innerHeight * 0.4);
    var bkS = $("#book"), endR = bkS ? bkS.getBoundingClientRect() : null;
    B.classList.toggle("in-end", !!endR && endR.top < innerHeight * 0.85);

    // page progress
    var pp = clamp(scrollY / Math.max(1, D.documentElement.scrollHeight - innerHeight), 0, 1), pk = Math.round(pp * (pTicks.length - 1));
    if (pk !== pLast) { if (pTicks[pLast]) pTicks[pLast].className = ""; pTicks[pk].className = "on"; pLast = pk; }
    pg.classList.toggle("lt", th === "light");

    // hero scroll zoom
    if (hr && hr.bottom > 0) hero.style.setProperty("--hs", clamp(-hr.top / hr.height, 0, 1).toFixed(3));

    // pinned steps
    if (steps) {
      var sr = steps.getBoundingClientRect();
      B.classList.toggle("in-steps", sr.top < innerHeight * 0.5 && sr.bottom > innerHeight * 0.5);
      if (sr.bottom > 0 && sr.top < innerHeight) {
        var p = prog(steps);
        var k = p < 0.24 ? 0 : p < 0.48 ? 1 : 2;
        if (k !== curK) {
          curK = k;
          sImgs.forEach(function (m, j) { m.classList.toggle("on", j === k); });
          sTxt.forEach(function (m, j) { m.classList.toggle("on", j === k); });
          sNum.forEach(function (m, j) { m.style.opacity = j === k ? 1 : 0.35; m.classList.toggle("on", j === k); });
        }
        var p3 = clamp((p - 0.48) / 0.3, 0, 1), ao = clamp((p - 0.5) / 0.06, 0, 1), ad = clamp((p - 0.53) / 0.22, 0, 1);
        var sk = clamp((p - 0.8) / 0.13, 0, 1), bk = clamp((p - 0.86) / 0.1, 0, 1);
        frame.style.setProperty("--p3", p3.toFixed(3));
        frame.style.setProperty("--sk", sk.toFixed(3));
        arc.style.setProperty("--ao", ao.toFixed(3));
        arc.style.setProperty("--ad", ad.toFixed(3));
        bar.style.setProperty("--bk", bk.toFixed(3)); bar.style.setProperty("--bv", bk > 0.04 ? "visible" : "hidden");
        if (bk > 0.04) bar.removeAttribute("inert"); else bar.setAttribute("inert", "");
        var tf = clamp((p - 0.76) / 0.06, 0, 1);
        stTxt.style.opacity = (1 - tf).toFixed(3); stTxt.style.filter = tf > 0.01 ? "blur(" + (tf * 10).toFixed(1) + "px)" : "";
        if (pinned) pinned.style.opacity = (1 - tf).toFixed(3);
        if (arcLen) {
          var af = 0.12 + ad * 0.5, pt = arcP.getPointAtLength(arcLen * af), aw = arc.clientWidth, ah = arc.clientHeight * 0.78;
          var fi = af * (arcCum.length - 1), i0 = Math.floor(fi), cl = arcCum[i0] + ((arcCum[i0 + 1] || arcCum[i0]) - arcCum[i0]) * (fi - i0);
          arcP.style.strokeDashoffset = (arcSL - cl).toFixed(1);
          if (arcR) arcR.setAttribute("width", (pt.x + 20).toFixed(1));
          arc.style.setProperty("--dx", (pt.x / 1000 * aw).toFixed(1) + "px");
          arc.style.setProperty("--dy", (pt.y / 600 * ah).toFixed(1) + "px");
        }
        if (pinned) pinned.classList.toggle("in", p > 0.6 && p < 0.9);
      }
    }

    // claims panel drift
    if (claims && panel) { var cr = claims.getBoundingClientRect(); if (cr.bottom > 0 && cr.top < innerHeight) panel.style.setProperty("--cp", clamp(-cr.top / Math.max(1, cr.height - innerHeight), 0, 1).toFixed(3)); }

    // closing phones
    if (close) {
      var q = prog(close), lr = close.getBoundingClientRect();
      if (lr.top < innerHeight && lr.bottom > 0) {
        var enter = clamp(1 - lr.top / innerHeight, 0, 1); // 0→1 while the scene scrolls into view
        var t = clamp(enter * 0.45 + q * 0.75, 0, 1.2);
        closeBg.style.setProperty("--cl", clamp(enter * 0.6 + q * 0.4, 0, 1).toFixed(3));
        var W = phones.length ? phones[0].parentNode.clientWidth : 0, mob = innerWidth < 760;
        phones.forEach(function (ph, j) {
          var s = j * 0.11, lt = clamp((t - s) / 0.42, 0, 1), e = 1 - Math.pow(1 - lt, 3);
          var fx = mob ? W * (0.04 + j * 0.15) : W * (0.02 + j * 0.135), sx = W + 140 + j * 60;
          var x = sx + (fx - sx) * e;
          ph.style.setProperty("--x", x.toFixed(1) + "px");
          ph.style.setProperty("--y", ((j % 2 ? 34 : -34) * e + (mob ? 40 : 0)).toFixed(1) + "px");
          ph.style.setProperty("--ry", (-38 + 24 * e).toFixed(1) + "deg");
          ph.style.setProperty("--rz", ((j % 2 ? 3 : -3) * e).toFixed(1) + "deg");
          ph.style.setProperty("--o", clamp(lt * 3, 0, 1).toFixed(2));
        });
      }
    }
  }
  var raf = 0;
  function onScroll() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; update(); }); }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", function () { arcShape(); arcMeasure(); onScroll(); });
  update();

  /* ---- work rail: buttons + mouse drag ---- */
  var rail = $("#rail");
  if (rail) {
    var step = function () { var c = rail.querySelector(".rc"); return c ? c.getBoundingClientRect().width + 16 : 400; };
    var pv = $("#prev"), nx = $("#next");
    pv && pv.addEventListener("click", function () { rail.scrollBy({ left: -step(), behavior: RM ? "auto" : "smooth" }); });
    nx && nx.addEventListener("click", function () { rail.scrollBy({ left: step(), behavior: RM ? "auto" : "smooth" }); });
    var down = false, sx0 = 0, sl0 = 0, moved = 0;
    rail.addEventListener("pointerdown", function (e) { if (e.pointerType !== "mouse" || e.button !== 0) return; down = true; moved = 0; sx0 = e.clientX; sl0 = rail.scrollLeft; });
    addEventListener("pointermove", function (e) { if (!down) return; var dx = e.clientX - sx0; moved = Math.max(moved, Math.abs(dx)); if (moved > 6) rail.classList.add("drag"); rail.scrollLeft = sl0 - dx; });
    addEventListener("pointerup", function () { if (!down) return; down = false; setTimeout(function () { rail.classList.remove("drag"); moved = 0; }, 0); });
    rail.addEventListener("click", function (e) { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } }, true);
    rail.addEventListener("keydown", function (e) { var bh = RM ? "auto" : "smooth"; if (e.key === "ArrowRight") { rail.scrollBy({ left: step(), behavior: bh }); e.preventDefault(); } if (e.key === "ArrowLeft") { rail.scrollBy({ left: -step(), behavior: bh }); e.preventDefault(); } });
  }

  /* ---- admin video covers: play muted while visible ---- */
  var vids = $$("video[data-auto]");
  if (vids.length && "IntersectionObserver" in window && !RM) {
    var vio = new IntersectionObserver(function (es) { es.forEach(function (x) { var v = x.target; if (x.isIntersecting) { v.preload = "auto"; var pr = v.play(); pr && pr.catch(function () {}); } else v.pause(); }); }, { threshold: 0.3 });
    vids.forEach(function (v) { v.muted = true; vio.observe(v); });
  }

  /* ---- stats count-up ---- */
  var nums = $$(".stt .num");
  var nio = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
    es.forEach(function (x) {
      if (!x.isIntersecting) return; nio.unobserve(x.target);
      var el = x.target, end = parseInt(el.getAttribute("data-v") || el.textContent, 10) || 0; if (!el.getAttribute("data-v")) return; var suf = el.getAttribute("data-suf") || "", t1 = performance.now();
      if (RM) { el.textContent = end + suf; return; }
      (function f(now) { var k = clamp((now - t1) / 1400, 0, 1), e = 1 - Math.pow(1 - k, 4); el.textContent = Math.round(end * e) + suf; if (k < 1) requestAnimationFrame(f); })(t1);
    });
  }, { threshold: 0.5 }) : null;
  nums.forEach(function (n) { var suf = n.getAttribute("data-suf") || "", v = n.textContent.trim(); if (nio && !RM && n.getBoundingClientRect().top > innerHeight) { n.setAttribute("data-v", v); n.textContent = "0" + suf; } else n.textContent = v + suf; nio && nio.observe(n); });

  /* ---- accordions: one open at a time in the FAQ ---- */
  $$(".faq details").forEach(function (d, i, all) {
    d.addEventListener("toggle", function () { if (d.open) all.forEach(function (o) { if (o !== d) o.open = false; }); });
  });
})();
