/* Forge subpages: header colour follows the section under it, and long articles get an "On this page" list on wide screens.
   No dependencies. The shared menu, chat and lead form live in common.js. */
(function () {
  "use strict";
  var D = document, hd = D.getElementById("hd");
  var $$ = function (s, c) { return [].slice.call((c || D).querySelectorAll(s)); };

  /* header: dark text on light pages, light text while a dark band ([data-theme=dark]) is under it */
  if (hd) {
    var dark = $$("[data-theme=dark]"), raf = 0;
    var up = function () {
      raf = 0; var y = 34, on = false;
      for (var i = 0; i < dark.length; i++) { var r = dark[i].getBoundingClientRect(); if (r.top <= y && r.bottom > y && r.left < 90) { on = true; break; } }
      hd.classList.toggle("lt", !on); hd.classList.toggle("at0", scrollY < 8);
    };
    addEventListener("scroll", function () { if (!raf) raf = requestAnimationFrame(up); }, { passive: true });
    addEventListener("resize", up); up();
  }

  /* article: build the table of contents from the H2s (no markup to maintain) */
  var body = D.querySelector(".art-b"), prose = body && body.querySelector(".prose");
  if (!prose) return;
  var hs = $$(":scope > h2", prose);
  if (hs.length < 3) return;
  var nav = D.createElement("nav"), ol = D.createElement("ol"), links = [];
  nav.className = "toc"; nav.setAttribute("aria-label", "On this page");
  var k = D.createElement("p"); k.textContent = "On this page"; nav.appendChild(k);
  hs.forEach(function (h, i) {
    if (!h.id) { var sl = h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "s"; h.id = D.getElementById(sl) ? sl + "-" + i : sl; }
    var li = D.createElement("li"), a = D.createElement("a");
    a.href = "#" + h.id; a.textContent = h.textContent; li.appendChild(a); ol.appendChild(li); links.push(a);
  });
  nav.appendChild(ol); body.insertBefore(nav, prose);
  var on = -1, tick = 0;
  var spy = function () {
    tick = 0; var k = -1;
    for (var i = 0; i < hs.length; i++) { if (hs[i].getBoundingClientRect().top < Math.max(140, innerHeight * .3)) k = i; else break; }
    if (k !== on) { if (links[on]) links[on].classList.remove("on"); if (links[k]) links[k].classList.add("on"); on = k; }
  };
  addEventListener("scroll", function () { if (!tick) tick = requestAnimationFrame(spy); }, { passive: true });
  spy();
})();
