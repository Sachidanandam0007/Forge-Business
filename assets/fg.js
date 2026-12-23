/* Forge home — page motion outside the scroll sequence: loader (+ "Forge" FLIP into the hero mark), intro groups, word/char reveals,
   rolling pill labels, menu item reveal, header theme, work rail, stats count-up, FAQ line reveal, industries rail, closing phones
   slot machine, footer parallax. The sequence itself (Lenis, stage video, snap, steps) is assets/fg-motion.js. No dependencies. */
(function () {
  "use strict";
  var D = document, H = D.documentElement, B = D.body, W = window;
  var RM = H.classList.contains("rm") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  var FINE = matchMedia("(pointer: fine)").matches;
  var $ = function (s, c) { return (c || D).querySelector(s); };
  var $$ = function (s, c) { return [].slice.call((c || D).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var hero = $(".hero"), steps = $("#process");

  /* ---- splitting (text stays readable: words stay real text; char splits keep a visually hidden copy) ---- */
  function splitWords(el) {
    var words = el.textContent.trim().split(/\s+/), frag = D.createDocumentFragment();
    words.forEach(function (w, i) {
      var s = D.createElement("span"); s.className = "w"; s.style.setProperty("--i", i); s.textContent = w;
      frag.appendChild(s); if (i < words.length - 1) frag.appendChild(D.createTextNode(" "));
    });
    el.textContent = ""; el.appendChild(frag); el.classList.add("sp");
  }
  function splitChars(el, opts) {
    opts = opts || {};
    var txt = el.textContent.trim(), n = 0;
    var sr = D.createElement("span"); sr.className = "sr"; sr.textContent = txt;
    var vis = D.createElement("span"); vis.className = "chs"; vis.setAttribute("aria-hidden", "true");
    txt.split(/(\s+)/).forEach(function (w) {
      if (!w) return;
      if (/^\s+$/.test(w)) { vis.appendChild(D.createTextNode(" ")); return; }
      var wd = D.createElement("span"); wd.className = "wd";
      Array.from(w).forEach(function (ch) {
        var c = D.createElement("span"); c.className = "ch"; c.textContent = ch;
        c.style.setProperty("--ci", n++); c.style.setProperty("--cr", Math.random().toFixed(3)); wd.appendChild(c);
      });
      vis.appendChild(wd);
    });
    el.textContent = ""; el.appendChild(sr); el.appendChild(vis); el.classList.add("sp");
    return n;
  }
  var io = "IntersectionObserver" in W ? new IntersectionObserver(function (es) {
    es.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } });
  }, { threshold: 0.2, rootMargin: "0px 0px -8% 0px" }) : null;
  $$("[data-split]").forEach(function (el) {
    if (steps && steps.contains(el)) return; // the sequence splits its own copy
    if (hero && hero.contains(el)) { splitWords(el); return; } // intro groups, revealed after the loader
    splitChars(el); el.classList.add("crv"); // headline "random" char reveal
    io ? io.observe(el) : el.classList.add("in");
  });

  /* ---- rolling pill labels: chars roll, .3s, 16ms per char ---- */
  if (!RM) $$(".pill").forEach(function (b) {
    var tn = [].slice.call(b.childNodes).filter(function (n) { return n.nodeType === 3 && n.textContent.trim(); })[0];
    if (!tn) return;
    var t = tn.textContent.trim(), sr = D.createElement("span"), rl = D.createElement("span");
    sr.className = "sr"; sr.textContent = t; rl.className = "rl"; rl.setAttribute("aria-hidden", "true");
    Array.from(t).forEach(function (ch, i) { var c = D.createElement("i"); c.textContent = ch; c.style.setProperty("--i", i); rl.appendChild(c); });
    b.replaceChild(rl, tn); b.insertBefore(sr, rl);
  });

  /* ---- menu: items reveal char by char from .2s, +30ms each ---- */
  $$("#mpanel .mp-1 li, #mpanel .mp-2 li").forEach(function (li, i, all) { li.style.setProperty("--li", i); });
  var mpPill = $("#mpanel > .pill"); if (mpPill) mpPill.style.setProperty("--li", 11);
  if (!RM) $$("#mpanel .mp-1 a").forEach(function (a) { splitChars(a); });

  /* ---- loader: stroke-drawn logo + %, then the % drops, the logo scales out and "Forge" flies into the hero mark ---- */
  var ld = $("#ld"), ldW = $("#ldWord"), mark = $("#heroMark");
  function introDone() { if (W.__fgIntroAt) return; W.__fgIntroAt = performance.now(); D.dispatchEvent(new CustomEvent("fg:intro")); }
  function heroIn(flip) {
    if (flip && mark && ldW && !RM) {
      var a = ldW.getBoundingClientRect(), b = mark.getBoundingClientRect();
      var s = parseFloat(getComputedStyle(ldW).fontSize) / parseFloat(getComputedStyle(mark).fontSize);
      mark.classList.add("flip"); mark.style.transition = "none";
      mark.style.transform = "translate(" + (a.left - b.left).toFixed(1) + "px," + (a.bottom - b.bottom).toFixed(1) + "px) scale(" + s.toFixed(4) + ")";
      void mark.offsetWidth; mark.style.transition = "";
      hero.style.zIndex = 301; // the mark flies above the fading loader
      requestAnimationFrame(function () { mark.style.transform = ""; });
      setTimeout(function () { hero.style.zIndex = ""; mark.classList.remove("flip"); }, 1000);
    }
    if (hero) {
      hero.classList.add("ready");
      $$("[data-split]", hero).forEach(function (el, i) { el.style.setProperty("--gd", (i * 0.4) + "s"); el.classList.add("in"); });
    }
    introDone();
  }
  if (ld && H.classList.contains("ld-on")) {
    var num = $("#ldn"), img = $("#heroImg"), t0 = performance.now(), n = 0, out = false;
    var tick = function () {
      var el = performance.now() - t0, ready = img && img.complete && img.naturalWidth > 0;
      var target = ready ? 100 : Math.min(92, el / 24);
      if (el > 3400) target = 100;
      n += (target - n) * (ready ? 0.09 : 0.07);
      num.textContent = Math.round(n);
      if (!out && n > 99.3 && el > 1700) {
        out = true; num.textContent = "100"; ld.classList.add("out"); heroIn(true);
        setTimeout(function () { ld.parentNode && ld.parentNode.removeChild(ld); }, 1000);
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  } else {
    if (ld) ld.parentNode.removeChild(ld);
    heroIn(false);
  }

  /* ---- header theme + section states ---- */
  var hd = $("#hd"), themed = $$("[data-theme]"), bkS = $("#book");
  var close = $(".close"), closeBg = $(".close-bg img");
  // section offsets are cached (re-measured on resize/load/content size changes) so the scroll handler never forces layout
  var OF = null;
  function offTop(el) { var t = 0; while (el) { t += el.offsetTop; el = el.offsetParent; } return t; }
  function box(el) { if (!el) return null; var t = offTop(el); return [t, t + el.offsetHeight]; }
  function measure() {
    OF = { th: themed.map(function (el) { var b2 = box(el); return [b2[0], b2[1], el.getAttribute("data-theme")]; }), hero: box(hero), steps: box(steps), book: box(bkS), close: box(close) };
  }
  function toggle(c, on) { if (B.classList.contains(c) !== on) B.classList.toggle(c, on); }
  function update() {
    if (!OF) measure();
    var sy = scrollY, vh = innerHeight, y = sy + 34, th = "dark";
    for (var i = 0; i < OF.th.length; i++) { var t = OF.th[i]; if (t[0] <= y && t[1] > y) { th = t[2]; break; } }
    if (hd.classList.contains("lt") !== (th === "light")) hd.classList.toggle("lt", th === "light");
    toggle("in-hero", !!OF.hero && OF.hero[1] - sy > vh * 0.4);
    if (OF.steps) toggle("in-steps", OF.steps[0] - sy < vh * 0.5 && OF.steps[1] - sy > vh * 0.5);
    toggle("in-end", !!OF.book && OF.book[0] - sy < vh * 0.85);
    if (close && closeBg && OF.close) {
      var lt = OF.close[0] - sy, lh = OF.close[1] - OF.close[0];
      if (lt < vh && lt + lh > 0) {
        var enter = clamp(1 - lt / vh, 0, 1), q = clamp(-lt / Math.max(1, lh - vh), 0, 1);
        closeBg.style.setProperty("--cl", clamp(enter * 0.6 + q * 0.4, 0, 1).toFixed(3));
        if (!RM) closeBg.style.setProperty("--cy", (-4 + 4 * enter).toFixed(2) + "%");
      }
    }
  }
  var raf = 0;
  function onScroll() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; update(); }); }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", function () { OF = null; onScroll(); });
  addEventListener("load", function () { OF = null; onScroll(); });
  if ("ResizeObserver" in W) new ResizeObserver(function () { OF = null; onScroll(); }).observe(B);
  update();

  /* ---- work rail: buttons + mouse drag ---- */
  var rail = $("#rail");
  if (rail) {
    var step = function () { var c = rail.querySelector(".rc"); return c ? c.getBoundingClientRect().width + 16 : 400; };
    var pv = $("#prev"), nx = $("#next");
    pv && pv.addEventListener("click", function () { rail.scrollBy({ left: -step(), behavior: RM ? "auto" : "smooth" }); });
    nx && nx.addEventListener("click", function () { rail.scrollBy({ left: step(), behavior: RM ? "auto" : "smooth" }); });
    var down = false, sx0 = 0, sl0 = 0, moved = 0, vx = 0, lx = 0, lt = 0;
    rail.addEventListener("pointerdown", function (e) { if (e.pointerType !== "mouse" || e.button !== 0) return; down = true; moved = 0; vx = 0; sx0 = lx = e.clientX; lt = performance.now(); sl0 = rail.scrollLeft; });
    addEventListener("pointermove", function (e) {
      if (!down) return; var dx = e.clientX - sx0, t = performance.now(), dt = Math.max(1, t - lt);
      vx = 0.8 * ((e.clientX - lx) / dt) + 0.2 * vx; lx = e.clientX; lt = t;
      moved = Math.max(moved, Math.abs(dx)); if (moved > 6) rail.classList.add("drag"); rail.scrollLeft = sl0 - dx;
    });
    addEventListener("pointerup", function () {
      if (!down) return; down = false;
      if (moved > 6) { // throw: project the release speed, then land on the nearest card centre
        var cards = rail.querySelectorAll(".rc"), want = rail.scrollLeft - (RM ? 0 : vx * 260), best = rail.scrollLeft, bd = 1e9, mid = rail.clientWidth / 2;
        Array.prototype.forEach.call(cards, function (c) { var x = c.offsetLeft + c.offsetWidth / 2 - mid, d = Math.abs(x - want); if (d < bd) { bd = d; best = x; } });
        rail.scrollTo({ left: Math.max(0, best), behavior: RM ? "auto" : "smooth" });
        setTimeout(function () { rail.classList.remove("drag"); moved = 0; }, RM ? 0 : 520);
      } else { rail.classList.remove("drag"); moved = 0; }
    });
    rail.addEventListener("click", function (e) { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } }, true);
    rail.addEventListener("keydown", function (e) { var bh = RM ? "auto" : "smooth"; if (e.key === "ArrowRight") { rail.scrollBy({ left: step(), behavior: bh }); e.preventDefault(); } if (e.key === "ArrowLeft") { rail.scrollBy({ left: -step(), behavior: bh }); e.preventDefault(); } });
  }

  /* ---- admin video covers: play muted while visible ---- */
  var vids = $$("video[data-auto]");
  if (vids.length && "IntersectionObserver" in W && !RM) {
    var vio = new IntersectionObserver(function (es) { es.forEach(function (x) { var v = x.target; if (x.isIntersecting) { v.preload = "auto"; var pr = v.play(); pr && pr.catch(function () {}); } else v.pause(); }); }, { threshold: 0.3 });
    vids.forEach(function (v) { v.muted = true; vio.observe(v); });
  }

  /* ---- stats count-up: 2s expo.out once 30% visible ---- */
  var nums = $$(".stt .num");
  var nio = "IntersectionObserver" in W ? new IntersectionObserver(function (es) {
    es.forEach(function (x) {
      if (!x.isIntersecting) return; nio.unobserve(x.target);
      var el = x.target, end = parseInt(el.getAttribute("data-v") || el.textContent, 10) || 0; if (!el.getAttribute("data-v")) return;
      var suf = el.getAttribute("data-suf") || "", t1 = performance.now();
      if (RM) { el.textContent = end + suf; return; }
      (function f(now) { var k = clamp((now - t1) / 2000, 0, 1), e = k === 1 ? 1 : 1 - Math.pow(2, -10 * k); el.textContent = Math.round(end * e) + suf; if (k < 1) requestAnimationFrame(f); })(t1);
    });
  }, { threshold: 0.3 }) : null;
  nums.forEach(function (n) { var suf = n.getAttribute("data-suf") || "", v = n.textContent.trim(); if (nio && !RM && n.getBoundingClientRect().top > innerHeight) { n.setAttribute("data-v", v); n.textContent = "0" + suf; } else n.textContent = v + suf; nio && nio.observe(n); });

  /* ---- #plan-* links open the matching service panel ---- */
  function openHash() {
    var h = location.hash, d = h && h.length > 1 ? D.getElementById(h.slice(1)) : null;
    if (d && d.tagName === "DETAILS") {
      $$("details", d.parentNode).forEach(function (o) { o.open = o === d; });
      requestAnimationFrame(function () { d.scrollIntoView({ block: "start", behavior: "auto" }); });
    }
  }
  addEventListener("hashchange", openHash); openHash();
  D.addEventListener("click", function (e) { var l = e.target.closest && e.target.closest('a[href^="#plan-"]'); if (l && l.getAttribute("href") === location.hash) setTimeout(openHash, 0); });

  /* ---- FAQ: one open at a time; the answer's lines rise out of a clip (.6s) ---- */
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function lineReveal(p) {
    if (!p || p.getAttribute("data-busy")) return;
    var txt = p.textContent; p.setAttribute("data-busy", "1");
    p.innerHTML = txt.split(/(\s+)/).map(function (w) { return /^\s+$/.test(w) || !w ? w : '<span class="lw">' + esc(w) + "</span>"; }).join("");
    var lines = [], cur = [], top = null;
    $$(".lw", p).forEach(function (w) { var t = w.offsetTop; if (top === null || Math.abs(t - top) > 2) { if (cur.length) lines.push(cur); cur = []; top = t; } cur.push(w.textContent); });
    if (cur.length) lines.push(cur);
    p.innerHTML = lines.map(function (l, i) { return '<span class="ln" style="--l:' + i + '"><span>' + esc(l.join(" ")) + "</span></span>"; }).join("");
    p.setAttribute("data-txt", txt);
  }
  function lineRestore(p) { if (p && p.getAttribute("data-busy")) { p.textContent = p.getAttribute("data-txt"); p.removeAttribute("data-busy"); p.removeAttribute("data-txt"); } }
  addEventListener("resize", function () { $$(".faq .acc-b p[data-busy]").forEach(lineRestore); });
  $$(".faq details").forEach(function (d, i, all) {
    d.addEventListener("toggle", function () {
      if (!d.open) { lineRestore($(".acc-b p", d)); return; } // lines are put back only while hidden: no reflow in view
      all.forEach(function (o) { if (o !== d) o.open = false; });
      if (!RM) lineReveal($(".acc-b p", d));
    });
  });

  /* ---- industries: infinite rail, ~33px/s, speeds up with scroll velocity and follows scroll direction ---- */
  var indW = $("#indW");
  if (indW && !RM && "IntersectionObserver" in W) {
    var ul = $(".ind-r", indW), track = D.createElement("div"); track.className = "ind-k";
    ul.parentNode.insertBefore(track, ul); track.appendChild(ul); indW.classList.add("mq");
    var fillRail = function () {
      var guard = 0;
      while (track.scrollWidth < innerWidth * 2 + ul.offsetWidth && guard++ < 8) {
        var c = ul.cloneNode(true); c.setAttribute("aria-hidden", "true"); $$("img", c).forEach(function (im) { im.alt = ""; }); track.appendChild(c);
      }
    };
    fillRail(); addEventListener("resize", fillRail);
    var rx = 0, rvis = false, rdir = 1, rlastY = scrollY, rlastT = 0, rboost = 0, rraf = 0;
    var rloop = function (t) {
      var dt = rlastT ? Math.min(0.05, (t - rlastT) / 1000) : 0; rlastT = t;
      var sy = scrollY, dy = sy - rlastY; rlastY = sy;
      if (dy) rdir = dy > 0 ? 1 : -1;
      rboost += (Math.min(12, Math.abs(dy) / Math.max(dt, 0.008) / 120) - rboost) * 0.08;
      var w = ul.offsetWidth; rx -= rdir * 33 * (1 + rboost) * dt;
      if (rx <= -w) rx += w; if (rx > 0) rx -= w;
      track.style.transform = "translate3d(" + rx.toFixed(2) + "px,0,0)";
      rraf = rvis ? requestAnimationFrame(rloop) : 0;
    };
    new IntersectionObserver(function (es) { rvis = es[0].isIntersecting; if (rvis && !rraf) { rlastT = 0; rraf = requestAnimationFrame(rloop); } }).observe(indW);
  }

  /* ---- closing phones: vertical slot machine (hold 1.8s, move .6s) ---- */
  var phT = $("#phT");
  if (phT && !RM && "IntersectionObserver" in W) {
    var base = $$("img", phT), pn = base.length;
    base.slice(0, 2).forEach(function (im) { var c = im.cloneNode(); c.alt = ""; phT.appendChild(c); });
    var all = $$("img", phT), pk = 0, ptimer = 0;
    var place = function (anim) {
      var h = all[0].offsetHeight || 1, g = parseFloat(getComputedStyle(phT).rowGap) || 0;
      phT.classList.toggle("go", anim);
      phT.style.transform = "translate3d(0," + (-(pk * (h + g)) - h / 2).toFixed(1) + "px,0)";
      all.forEach(function (im, i) { im.classList.toggle("on", i === pk || (pk === pn && i === 0)); });
    };
    var pstep = function () { pk++; place(true); if (pk >= pn) setTimeout(function () { pk = 0; place(false); }, 650); };
    new IntersectionObserver(function (es) {
      if (es[0].isIntersecting) { if (!ptimer) { phT.classList.add("run"); place(false); ptimer = setInterval(pstep, 2400); } }
      else if (ptimer) { clearInterval(ptimer); ptimer = 0; }
    }, { threshold: 0.15 }).observe(phT.parentNode);
    addEventListener("resize", function () { place(false); });
  }

  /* ---- closing image: ±5px mouse parallax at scale 1.05 ---- */
  if (closeBg && close && FINE && !RM) {
    var fx = 0, fy = 0, tfx = 0, tfy = 0, fraf = 0, fvis = false;
    var floop = function () { fx += (tfx - fx) * 0.05; fy += (tfy - fy) * 0.05; closeBg.style.setProperty("--fx", fx.toFixed(2) + "px"); closeBg.style.setProperty("--fy", fy.toFixed(2) + "px"); fraf = fvis && (Math.abs(tfx - fx) > 0.02 || Math.abs(tfy - fy) > 0.02) ? requestAnimationFrame(floop) : 0; };
    close.addEventListener("pointermove", function (e) { tfx = (e.clientX / innerWidth - 0.5) * -10; tfy = (e.clientY / innerHeight - 0.5) * -10; if (!fraf) fraf = requestAnimationFrame(floop); });
    new IntersectionObserver(function (es) { fvis = es[0].isIntersecting; }).observe(close);
  }

  /* ---- if the motion module never ran (very old browser / blocked), fall back to the static steps layout ---- */
  addEventListener("load", function () { setTimeout(function () { if (!H.classList.contains("fgm")) H.classList.add("fgm-off"); }, 3000); });
})();
