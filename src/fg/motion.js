/*
  Forge home — scroll-through sequence (bundled to assets/fg-motion.js by `npm run build:fg`).

  What it drives (everything else on the page lives in assets/fg.js):
  - Lenis smooth scroll (lerp .065 at >=768px, lerp 1 / no wheel smoothing below; touch synced so a snap can lock it)
  - the fixed stage: pre-rendered camera move (assets/video/seq-{dk,mb}.mp4, 240 frames @24fps) scrubbed by scroll,
    HQ rest stills R1–R4 that cross-fade in whenever the scroll rests on a rest frame, the hero env + 6 orbiting glass cards
  - snap autoplay: a segment plays to its end in a fixed, linear, locked time once you nudge into it
  - the pinned steps: chips, title char re-reveal, body swap, outro, copy blur-out, shrink into a rounded card, CTA bar, soft release
  - 5-bar sequence progress on the right
  Asset contract: crew/seq_contract.md. Swapping renders needs no code change (same names, sizes, frame ranges).
*/
import Lenis from "lenis";

const D = document, H = D.documentElement, W = window;
const RM = H.classList.contains("rm") || matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, c = D) => c.querySelector(s);
const $$ = (s, c = D) => Array.prototype.slice.call(c.querySelectorAll(s));
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const mix = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const inOut2 = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const inOut3 = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const now = () => performance.now();
const VER = (() => { try { return new URL(import.meta.url).searchParams.get("v") || ""; } catch (e) { return ""; } })();
const q = (u) => (VER ? u + "?v=" + VER : u);

/* ------------------------------------------------------------------ contract */
const FPS = 24, LAST = 239;
const REST = [0, 71, 119, 179, 239]; // R0 = hero env (frame 0), R1..R4
// scroll windows. A: fraction of the hero; B/C/E/S: fraction of the steps element height (reference ScrollTrigger start/end)
const SEG = [
  { k: "A", f0: 0, f1: 71, dur: 2.5 },
  { k: "B", a: 0.005, b: 0.2, f0: 71, f1: 119, dur: 1.5 },
  { k: "C", a: 0.205, b: 0.45, f0: 119, f1: 179, dur: 2.25 },
  { k: "E", a: 0.455, b: 0.725, f0: 179, f1: 239, dur: 2.5 },
  { k: "S", a: 0.725, b: 0.905, dur: 1.25 } // the shrink: no frames, R4 holds
];
const SHRINK = [0.815, 0.905];
// steps copy, as the reference steps.ts: step distances 1 / 3.5 / 12, the last step counts .6 of its distance
const DIST = [1, 3.5, 12], LASTK = 0.6, SD = DIST[0] + DIST[1] + DIST[2] * LASTK; // 11.7 viewports of scroll
const OUTRO = 0.2, BAR = 0.52, P0 = 0.4, P1 = 0.6; // fractions of the last step's distance

/* ------------------------------------------------------------------ dom */
const seq = $("#seq"), stage = $("#stage"), hero = $(".hero"), steps = $("#process"), pin = $("#stPin");
if (!seq || !stage || !hero || !steps || !pin) {
  H.classList.add("fgm-off");
  throw new Error("fg-motion: markup missing");
}
const clip = $(".sg-clip", stage), zoomEl = $("#sgZoom"), v = $("#sgV"), envImg = $("#heroImg");
const envBox = $(".sg-env", stage), shade = $(".sg-shade", stage);
const rests = $$(".sg-r", stage); // 4 imgs, R1..R4
const cardsBox = $("#sgCards"), cards = cardsBox ? $$("img", cardsBox) : [];
const stClip = $(".st-clip", pin), stTxt = $("#stTxt"), blocks = $$(".st-c", pin), chips = $$("#stN li", pin);
const fun = $("#stFun"), bar = $("#stBar"), arc = $("#arc"), arcP = $("#arcP"), arcF = $("#arcF"), arcR = $("#arcR");
const themed = $$("[data-theme]");
H.classList.add("fgm");
if ((navigator.hardwareConcurrency || 8) <= 2 || (navigator.connection && navigator.connection.saveData)) H.classList.add("lowp"); // drop the overlay layer on weak devices

/* ------------------------------------------------------------------ geometry */
const mqMob = matchMedia("(max-aspect-ratio: 4/5)"); // must equal the <picture> media in fg_body.html
let G = { win: [] };
function offTop(el) { let y = 0; while (el) { y += el.offsetTop; el = el.offsetParent; } return y; }
function layout() {
  const vw = innerWidth, vh = innerHeight, pinH = pin.offsetHeight || vh;
  const heroTop = offTop(hero), heroH = hero.offsetHeight, sTop = offTop(steps), sH = steps.offsetHeight;
  const small = vw < 768;
  G = {
    vw, vh, pinH, clipH: clip.offsetHeight || vh, small, mob: mqMob.matches,
    heroTop, heroH, sTop, sH, Dd: Math.max(1, sH - pinH), seqEnd: sTop + sH - pinH,
    maxS: Math.max(1, H.scrollHeight - vh)
  };
  G.win = [[heroTop + heroH * (small ? 0.05 : 0.1), heroTop + heroH]];
  for (let i = 1; i < SEG.length; i++) G.win.push([sTop + sH * SEG[i].a, sTop + sH * SEG[i].b]);
  G.shr = [sTop + sH * SHRINK[0], sTop + sH * SHRINK[1]];
  G.themes = themed.map((el) => { const t = offTop(el); return [t, t + el.offsetHeight, el.getAttribute("data-theme")]; });
  { // final card insets, so the CTA bar sits inside the finished card without moving while the card shrinks (no layout shift)
    const ar = vw / pinH;
    seq.style.setProperty("--bx", (RM ? 0 : 0.025 * vw).toFixed(1) + "px");
    seq.style.setProperty("--bb", (RM ? 0 : Math.max(0.012, 0.05 - 0.015 * ar) * pinH).toFixed(1) + "px");
  }
  cardLayout();
  arcShape(); arcMeasure();
  dirty = true;
}

/* frame for a scroll position: linear inside a window, held in the gaps between windows */
function frameAt(y) {
  const w = G.win;
  if (!w.length || y <= w[0][0]) return 0;
  for (let i = 0; i < 4; i++) {
    const a = w[i][0], b = w[i][1], s = SEG[i];
    if (y < a) return s.f0;
    if (y < b) return mix(s.f0, s.f1, (y - a) / (b - a));
  }
  return LAST;
}
const tSeg = (i, y) => clamp((y - G.win[i][0]) / (G.win[i][1] - G.win[i][0]));

/* ------------------------------------------------------------------ video + rest stills */
let mob = mqMob.matches, videoOK = false, vErr = false, vLoading = false, seeking = false, seekT = 0;
let wantF = 0, reqF = -1, haveF = -1, shownF = -1, unlocked = false;
const conn = navigator.connection || {};
const noVideo = RM || conn.saveData === true || /(^|-)2g$/.test(conn.effectiveType || "");
const restSrc = (k) => q("assets/img/fg/rest" + k + (mob ? "-ph" : "") + ".webp");
const vidSrc = () => q("assets/video/seq-" + (mob ? "mb" : "dk") + ".mp4");
function setRest(k) { const r = rests[k - 1]; if (r && r.getAttribute("src") !== restSrc(k)) r.src = restSrc(k); }
function loadRests(all) { setRest(1); if (all) { setRest(2); setRest(3); setRest(4); } }

// the clip is fetched whole into a Blob URL (as the reference does): every seek is then local and exact,
// whatever the host does with Range requests. If fetch fails we fall back to streaming the file directly.
let blobUrl = "", fetchCtl = null, badSeeks = 0;
function loadVideo() {
  if (noVideo || vErr || vLoading || !v) return;
  if (!v.canPlayType || !(v.canPlayType('video/mp4; codecs="avc1.640028"') || v.canPlayType("video/mp4"))) { vErr = true; dirty = true; return; }
  vLoading = true; videoOK = false; badSeeks = 0;
  v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.preload = "auto";
  const url = vidSrc(), want = mob;
  if (fetchCtl) fetchCtl.abort();
  fetchCtl = "AbortController" in W ? new AbortController() : null;
  fetch(url, fetchCtl ? { signal: fetchCtl.signal } : {}).then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.blob(); })
    .then((b) => { if (want !== mob) return; if (blobUrl) URL.revokeObjectURL(blobUrl); blobUrl = URL.createObjectURL(b); v.src = blobUrl; v.load(); })
    .catch((e) => { if (e && e.name === "AbortError") return; if (e && /^HTTP/.test(e.message)) { vErr = true; dirty = true; return; } v.src = url; v.load(); });
}
if (v) {
  v.addEventListener("loadeddata", () => { reqF = -1; seekTo(wantF, true); });
  v.addEventListener("seeked", () => {
    seeking = false;
    const got = Math.round(v.currentTime * FPS - 0.5);
    if (Math.abs(got - reqF) > 1) { if (++badSeeks > 2) { vErr = true; videoOK = false; stage.classList.remove("v-ok"); dirty = true; return; } } else badSeeks = 0;
    haveF = got;
    if (!videoOK && v.readyState >= 2) { videoOK = true; stage.classList.add("v-ok"); }
    stage.dataset.vh = haveF; dirty = true;
    if (wantF !== reqF) doSeek();
  });
  v.addEventListener("error", () => { vErr = true; videoOK = false; seeking = false; stage.classList.remove("v-ok"); dirty = true; });
  if ("requestVideoFrameCallback" in v) {
    const cb = (t, md) => { shownF = Math.round(md.mediaTime * FPS); stage.dataset.vf = shownF; v.requestVideoFrameCallback(cb); };
    v.requestVideoFrameCallback(cb);
  }
}
function seekTo(f, force) {
  wantF = f;
  if (!v || !vLoading || v.readyState < 1) return;
  if (force || (!seeking && f !== reqF)) doSeek();
}
function doSeek() {
  reqF = wantF; seeking = true; seekT = now();
  try { v.currentTime = (reqF + 0.5) / FPS; } catch (e) { seeking = false; }
}
function unlockVideo() { // iOS: a paused inline video only paints seeks after one play()
  if (unlocked || !v || !vLoading) return; unlocked = true;
  const p = v.play(); if (p && p.then) p.then(() => { v.pause(); seekTo(wantF, true); }).catch(() => {});
}
function swapVariant() {
  const m = mqMob.matches; if (m === mob) return; mob = m;
  rests.forEach((r, i) => { if (r.getAttribute("src")) r.src = restSrc(i + 1); });
  if (vLoading && !vErr) { videoOK = false; stage.classList.remove("v-ok"); reqF = -1; vLoading = false; loadVideo(); }
}

/* ------------------------------------------------------------------ hero cards (DOM 3D) */
// base angle on the ring (deg), height (x mark height), width (x mark width); order = img order in #sgCards
const CARD = [
  { a: 200, y: 0.55, w: 0.5 },   // site (kept off the mark's triangle)
  { a: 34, y: 0.42, w: 0.54 },   // chart
  { a: 94, y: -0.3, w: 0.48 },   // chat
  { a: 152, y: 0.5, w: 0.36 },   // ad
  { a: 212, y: -0.56, w: 0.52 }, // search
  { a: 272, y: 0.22, w: 0.46 }   // book
];
const CS = cards.map(() => ({ f: "", z: 0, o: -1, zi: 0, w: 0, h: 0 }));
let mk = { cx: 0, cy: 0, w: 1, h: 1, R: 1, P: 1 }, orbitT = 0, mx = 0, my = 0, tmx = 0, tmy = 0, introAt = 0;
function cardLayout() {
  if (!cardsBox) return;
  const m = mqMob.matches, a = (cardsBox.getAttribute(m ? "data-mb" : "data-dk") || "66 53 27 41").split(/\s+/).map(Number);
  const iw = m ? 1080 : 2560, ih = m ? 1920 : 1440, cw = G.vw, ch = G.clipH;
  const sc = Math.max(cw / iw, ch / ih), bw = iw * sc, bh = ih * sc;
  const ox = (parseFloat(getComputedStyle(stage).getPropertyValue("--opx")) || (m ? 50 : 62)) / 100, bx = (cw - bw) * ox, by = (ch - bh) * 0.5;
  mk = { cx: bx + (a[0] / 100) * bw, cy: by + (a[1] / 100) * bh, w: (a[2] / 100) * bw, h: (a[3] / 100) * bh };
  // ring + card sizes follow the mark, clamped to the viewport so a hard crop (portrait tablets) keeps the cards on screen
  const fit = Math.min(1, (0.36 * cw) / (0.86 * mk.w));
  mk.R = mk.w * (m ? 0.8 : 0.86) * fit; mk.Rz = mk.w * (m ? 0.9 : 1.0) * fit; mk.P = mk.Rz * 5.5;
  const k = (m ? 1.25 : 1) * Math.max(0.75, fit);
  cards.forEach((c, i) => {
    const w = CARD[i].w * mk.w * k, ar = (c.naturalHeight || +c.getAttribute("height")) / (c.naturalWidth || +c.getAttribute("width"));
    CS[i].w = w; CS[i].h = w * ar; c.style.width = w.toFixed(1) + "px";
  });
}
let cardsKey = "";
function drawCards(dt, tA) {
  if (!cards.length) return;
  const exitA = 1 - sstep(0.13, 0.4, tA);
  const intro = introAt ? sstep(0, 1, (now() - introAt - 300) / 500) : 0;
  if (RM) { const key = tA.toFixed(4) + "|" + intro.toFixed(3) + "|" + G.vw + "x" + G.clipH; if (key === cardsKey) return; cardsKey = key; } // static under reduced motion
  const alpha = exitA * intro;
  if (alpha <= 0.001) { if (cardsBox.style.visibility !== "hidden") cardsBox.style.visibility = "hidden"; return; }
  if (cardsBox.style.visibility) cardsBox.style.visibility = "";
  if (!RM) { orbitT += dt; mx += (tmx - mx) * 0.1; my += (tmy - my) * 0.1; }
  const e = clamp(tA / 0.4), e2 = e * e; // power2.in
  const spin = RM ? 0 : (Math.PI / 8) * e2, push = mk.Rz * 0.9 * e2;
  const yaw = 0.1 * mx, pitch = 0.05 * my, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const R = mk.R, Rz = mk.Rz, P = mk.P;
  const order = [];
  cards.forEach((c, i) => {
    const th = (CARD[i].a * Math.PI) / 180 + (RM ? 0 : 0.1 * orbitT) + spin;
    let x = R * Math.sin(th), z = Rz * Math.cos(th) + push, y = CARD[i].y * mk.h - 0.12 * Rz * Math.cos(th);
    const x2 = x * cy + z * sy, z2 = -x * sy + z * cy;
    const y3 = y * cp - z2 * sp, z3 = y * sp + z2 * cp;
    const s = P / Math.max(P * 0.25, P - z3);
    const sx = mk.cx + x2 * s, syy = mk.cy + y3 * s, st = CS[i];
    // fake occlusion: a card behind the mark dissolves while it overlaps the mark
    const ox = Math.abs(sx - mk.cx) / (0.5 * mk.w + 0.5 * st.w * s), oy = Math.abs(syy - mk.cy) / (0.5 * mk.h + 0.5 * st.h * s);
    const behind = sstep(0, -0.3 * Rz, z3), occ = (1 - sstep(0.55, 1, ox)) * (1 - sstep(0.55, 1, oy));
    const o = alpha * (1 - sstep(0.2, 0.5, behind * occ)); // a card behind the mark is gone, not a grey smudge
    const ry = 0.35 * Math.sin(th) + yaw * 1.6, rx = -pitch * 1.6 + 0.06 * Math.cos(th * 2 + i);
    st.f = "translate3d(" + (sx - st.w / 2).toFixed(1) + "px," + (syy - st.h / 2).toFixed(1) + "px,0) perspective(" + (P * 2).toFixed(0) + "px) rotateY(" + ry.toFixed(4) + "rad) rotateX(" + rx.toFixed(4) + "rad) scale(" + s.toFixed(4) + ")";
    c.style.transform = st.f;
    const oo = Math.round(o * 100) / 100; if (oo !== st.o) { st.o = oo; c.style.opacity = oo; }
    // depth of field + depth dimming, quantised so the filter only re-rasterises now and then
    const bl = Math.round(clamp(Math.abs(z3 - 0.55 * Rz) / Rz - 0.15, 0, 1.6) * 1.8 * 2) / 2, br = Math.round(mix(0.6, 1, sstep(-Rz, 0.4 * Rz, z3)) * 20) / 20;
    const f = (bl > 0 ? "blur(" + bl + "px) " : "") + (br < 1 ? "brightness(" + br + ")" : "");
    if (f !== st.flt) { st.flt = f; c.style.filter = f; }
    order.push([z3, i]);
  });
  order.sort((p, q2) => p[0] - q2[0]).forEach((p, j) => { const st = CS[p[1]]; if (st.zi !== j + 1) { st.zi = j + 1; cards[p[1]].style.zIndex = j + 1; } });
}
if (!RM && matchMedia("(pointer: fine)").matches) {
  addEventListener("pointermove", (e) => { tmx = (e.clientX / innerWidth - 0.5) * 2; tmy = (e.clientY / innerHeight - 0.5) * 2; }, { passive: true });
}

/* ------------------------------------------------------------------ steps copy */
function splitChars(el, cls) { // keeps the text for assistive tech in a visually hidden copy
  const txt = el.textContent.trim(); el.textContent = "";
  const sr = D.createElement("span"); sr.className = "sr"; sr.textContent = txt;
  const vis = D.createElement("span"); vis.setAttribute("aria-hidden", "true"); vis.className = cls || "chs";
  let n = 0;
  txt.split(/(\s+)/).forEach((w) => {
    if (!w) return;
    if (/^\s+$/.test(w)) { vis.appendChild(D.createTextNode(" ")); return; }
    const wd = D.createElement("span"); wd.className = "wd";
    for (const ch of w) { const c = D.createElement("span"); c.className = "ch"; c.textContent = ch; c.style.setProperty("--ci", n++); c.style.setProperty("--cr", Math.random().toFixed(3)); wd.appendChild(c); }
    vis.appendChild(wd);
  });
  el.appendChild(sr); el.appendChild(vis);
  el.style.setProperty("--st", clamp(260 / Math.max(1, n), 8, 30).toFixed(1) + "ms");
  return n;
}
blocks.forEach((b) => { const h = $("h2", b); if (h) splitChars(h); });
if (fun) splitChars(fun);
let curK = -1, started = false, outroOn = false, barOn = false;
function setStep(k) {
  if (k === curK) return;
  const prev = curK; curK = k;
  steps.style.setProperty("--active-step", k);
  chips.forEach((li, i) => {
    const on = i === k; li.classList.toggle("on", on);
    const sp = $("span", li); if (sp) sp.textContent = on ? "Step 0" + (i + 1) : "0" + (i + 1);
  });
  blocks.forEach((b, i) => {
    const on = i === k;
    if (on) { b.classList.remove("on"); void b.offsetWidth; b.classList.add("on"); }
    else b.classList.remove("on");
    b.classList.toggle("was", i === prev);
  });
  if (shade) shade.classList.toggle("deep", k === 2);
}

/* ------------------------------------------------------------------ arc (segment E) */
let arcLen = 0, arcCum = [], arcSL = 0, arcW = 0, arcH = 0, arcFT = 0;
function arcShape() {
  if (!arcP) return;
  const d = innerWidth < 620 ? "M-20 600 C 220 590 420 560 600 480 S 880 330 1040 290" : "M-20 600 C 260 560 460 460 640 300 S 900 40 1040 -20";
  arcP.setAttribute("d", d); if (arcF) arcF.setAttribute("d", d + " L1040 600 L-20 600 Z");
}
function arcMeasure() { // screen-space lengths (the svg is stretched, so user-space fractions don't match the dashes)
  if (!arcP || !arc) return;
  arcLen = arcP.getTotalLength(); arcCum = [0]; arcSL = 0; arcW = arc.clientWidth; arcH = arc.clientHeight * 0.78;
  let prev = arcP.getPointAtLength(0);
  for (let i = 1; i <= 160; i++) { const p = arcP.getPointAtLength((arcLen * i) / 160); arcSL += Math.hypot(((p.x - prev.x) / 1000) * arcW, ((p.y - prev.y) / 600) * arcH); arcCum.push(arcSL); prev = p; }
  arcP.style.strokeDasharray = arcSL.toFixed(1) + " " + (arcSL + 10).toFixed(1);
  // screen y of the mark's top at the last rest (from the render: 45.7% down the desktop clip, 60.4% down the phone clip),
  // through the stage zoom (1.03 about 72% 28%) and object-fit:cover, so the dot's drop-line lands on the mark
  const m = mqMob.matches, iw = m ? 540 : 1280, ih = m ? 960 : 720, z = RM ? 1 : 1.03;
  const eW = G.vw * z, eH = G.clipH * z, eT = -G.clipH * (z - 1) * 0.28, sc = Math.max(eW / iw, eH / ih), cH = ih * sc;
  arcFT = eT + (eH - cH) * 0.5 + (m ? 0.604 : 0.457) * cH;
}
function drawArc(tE) {
  if (!arc || !arcLen) return;
  const ao = sstep(0, 0.12, tE), ad = sstep(0.15, 0.85, tE);
  arc.style.setProperty("--ao", ao.toFixed(3)); arc.style.setProperty("--ad", ad.toFixed(3));
  if (ao <= 0) return;
  const af = 0.06 + ad * 0.56, pt = arcP.getPointAtLength(arcLen * af);
  const fi = af * (arcCum.length - 1), i0 = Math.floor(fi), cl = arcCum[i0] + ((arcCum[i0 + 1] || arcCum[i0]) - arcCum[i0]) * (fi - i0);
  arcP.style.strokeDashoffset = (arcSL - cl).toFixed(1);
  if (arcR) arcR.setAttribute("width", (pt.x + 20).toFixed(1));
  arc.style.setProperty("--dx", ((pt.x / 1000) * arcW).toFixed(1) + "px");
  const dyPx = (pt.y / 600) * arcH;
  arc.style.setProperty("--dy", dyPx.toFixed(1) + "px");
  arc.style.setProperty("--lh", Math.max(0, arcFT - dyPx - 21).toFixed(0) + "px");
}

/* ------------------------------------------------------------------ 5-bar sequence progress */
const sqp = D.createElement("ol"); sqp.className = "sqp is-hidden"; sqp.setAttribute("aria-hidden", "true");
for (let i = 0; i < 5; i++) { const li = D.createElement("li"); if (i === 4) { const f = D.createElement("i"); li.appendChild(f); } sqp.appendChild(li); }
D.body.appendChild(sqp);
const sqpLi = $$("li", sqp); let sqpIdx = -1, sqpTh = "", sqpP = "";

/* ------------------------------------------------------------------ soft release (reference sticky-soft, 25vh) */
const bump = (a, e) => { const t = e > 0 ? 1 - Math.abs(a) / e : 0; return t > 0 ? (e * t * t * t * (4 - t)) / 16 : 0; };
let softPin = NaN, softStage = NaN;

/* ------------------------------------------------------------------ the per-scroll update */
let dirty = true, lastY = -1, lastF = -1, dir = 1, stageHidden = false, copyKey = "", shadeKey = "", zoomKey = "";
const restOp = [1, 0, 0, 0, 0], restCur = [-1, -1, -1, -1, -1];
function update(y) {
  const g = G; if (!g.win.length) return;
  // stage visibility (skip painting once the sequence has scrolled away)
  const past = y > g.seqEnd + g.pinH * 1.1;
  if (past !== stageHidden) { stageHidden = past; stage.style.visibility = past ? "hidden" : ""; }

  const f = frameAt(y), fr = Math.round(f);
  if (fr !== lastF) { lastF = fr; stage.dataset.frame = fr; seekTo(fr); }
  const tA = tSeg(0, y), tE = tSeg(3, y);

  // which still is on top: hero env, rest R1..R4, or the video between them
  const vGood = videoOK && !(seeking && now() - seekT > 700);
  if (vGood) {
    restOp[0] = 1 - sstep(1, 16, f);
    const lag = haveF >= 0 && Math.abs(haveF - f) > 1.5;
    for (let k = 1; k <= 4; k++) {
      let d = Math.abs(f - REST[k]);
      if (lag) d = Math.min(d, Math.abs(haveF - REST[k]) + 0.01);
      restOp[k] = 1 - sstep(0.5, 2, d);
    }
  } else { // no video (reduced motion, error, slow network, save-data): cross-fade the stills at the segment middles
    let i = 0; while (i < 4 && f > REST[i + 1]) i++;
    const u = i < 4 ? sstep(0.4, 0.6, (f - REST[i]) / (REST[i + 1] - REST[i])) : 1;
    for (let k = 0; k <= 4; k++) restOp[k] = k === i ? 1 : k === i + 1 ? u : 0;
    if (i >= 4) restOp[4] = 1;
  }
  for (let k = 0; k <= 4; k++) {
    const o = Math.round(restOp[k] * 100) / 100, el = k ? rests[k - 1] : envBox;
    if (!el || o === restCur[k]) continue;
    el.style.transitionDuration = o > restCur[k] ? ".2s" : vGood ? ".08s" : ".2s";
    el.style.opacity = o; restCur[k] = o;
    if (k && o > 0 && !el.getAttribute("src")) setRest(k);
  }

  // hero: cards + env parallax are drawn in tick(); keep tA for them
  G.tA = tA;
  // the hero shade scrolls with the hero while the stage stays fixed: fade it out early so no edge rises through the screen
  { const hs = (1 - clamp(tA * 2.4)).toFixed(3); if (hs !== G.hsKey) { G.hsKey = hs; hero.style.setProperty("--hs", hs); } }

  // steps
  const ps = clamp((y - g.sTop) / g.Dd), h = ps * SD;
  const st = y >= g.sTop - 2;
  if (st !== started) { started = st; steps.classList.toggle("on", st); curK = -1; if (!st) blocks.forEach((b) => b.classList.remove("on", "was")); }
  if (st) setStep(h < DIST[0] ? 0 : h < DIST[0] + DIST[1] ? 1 : 2);
  let acc = 0;
  chips.forEach((li, i) => { const s0 = acc, s1 = i === DIST.length - 1 ? s0 + DIST[i] * P0 : s0 + DIST[i], v2 = clamp((h - s0) / (s1 - s0)).toFixed(3); if (li._sp !== v2) { li._sp = v2; li.style.setProperty("--step-progress", v2); } acc += DIST[i]; });
  const DE = clamp((h - DIST[0] - DIST[1]) / DIST[2]), pv = clamp((DE - P0) / (P1 - P0));
  const oOn = DE >= OUTRO - 1e-3; if (oOn !== outroOn) { outroOn = oOn; fun && fun.classList.toggle("on", oOn); }
  const bOn = DE >= BAR - 1e-3;
  if (bOn !== barOn) { barOn = bOn; if (bar) { bar.classList.toggle("on", bOn); if (bOn) bar.removeAttribute("inert"); else bar.setAttribute("inert", ""); } }
  const co = clamp(1 - 2 * pv).toFixed(3), cb = RM ? 0 : Math.min(1, 2 * pv) * 8;
  const cf = cb > 0.05 ? "blur(" + cb.toFixed(1) + "px)" : "";
  if (co + cf !== copyKey) { copyKey = co + cf; if (stTxt) { stTxt.style.opacity = co; stTxt.style.filter = cf; } if (fun) { fun.style.opacity = co; fun.style.filter = cf; } }
  const sho = (sstep(0.35, 1, tA) * (1 - pv * 0.6)).toFixed(3);
  if (shade && sho !== shadeKey) { shadeKey = sho; shade.style.opacity = sho; }

  // arc during E (stays drawn through the shrink)
  drawArc(y < g.win[3][0] ? 0 : tE);

  // zoom: gentle push toward the top-right in E + 1→1.03 during the shrink; then the shrink itself
  const shk = RM ? 0 : inOut2(clamp((y - g.shr[0]) / (g.shr[1] - g.shr[0])));
  const z = RM ? 1 : (1 + 0.03 * inOut3(tE)) * (1 + 0.03 * shk);
  const zk = z > 1.0001 ? "scale(" + z.toFixed(4) + ")" : "";
  if (zoomEl && zk !== zoomKey) { zoomKey = zk; zoomEl.style.transform = zk; }
  if (shk > 0.0005) {
    const a = g.vw / g.pinH;
    const sx = 0.025 * g.vw * shk, sb = Math.max(0.012, 0.05 - 0.015 * a) * g.pinH * shk, sr = 25 * Math.max(0.6, 1.35 + (a - 1) / 2) * shk;
    seq.style.setProperty("--sx", sx.toFixed(1) + "px"); seq.style.setProperty("--sb", sb.toFixed(1) + "px"); seq.style.setProperty("--sr", sr.toFixed(1) + "px");
    if (!seq.classList.contains("shrunk")) seq.classList.add("shrunk");
  } else if (seq.classList.contains("shrunk")) seq.classList.remove("shrunk");

  // soft release of the stage + pinned copy at the end of the sequence (and a soft landing of the copy)
  const E = 0.25 * g.pinH, end = -bump(y - g.seqEnd, Math.min(E, g.maxS - g.seqEnd)), start = bump(y - g.sTop, Math.min(E, g.sTop));
  const dpr = devicePixelRatio || 1, sp = Math.round((start + end) * dpr) / dpr, ss = Math.round(end * dpr) / dpr;
  if (sp !== softPin) { softPin = sp; pin.style.transform = sp ? "translate3d(0," + sp + "px,0)" : ""; }
  if (ss !== softStage) { softStage = ss; stage.style.transform = ss ? "translate3d(0," + ss + "px,0)" : ""; }

  // progress bars
  const idx = y < g.sTop - 2 ? 0 : pv >= 0.6 || y > g.seqEnd ? 4 : 1 + Math.max(0, curK);
  if (idx !== sqpIdx) { sqpIdx = idx; sqpLi.forEach((li, i) => li.classList.toggle("on", i === idx)); sqp.classList.toggle("is-expanded", idx === 4); }
  const spp = clamp((y - g.seqEnd) / Math.max(1, g.maxS - g.seqEnd)).toFixed(3);
  if (spp !== sqpP) { sqpP = spp; sqp.style.setProperty("--sequence-progress", spp); }
  let th = "dark"; const mid = y + g.vh / 2; // cached offsets: no layout reads in the frame loop
  for (let i = 0; i < g.themes.length; i++) { const t = g.themes[i]; if (t[0] <= mid && t[1] > mid) { th = t[2]; break; } }
  if (th !== sqpTh) { sqpTh = th; sqp.classList.toggle("lt", th === "light"); }
}

/* ------------------------------------------------------------------ smooth scroll + snap autoplay */
let lenis = null, snapping = false, snapTimer = 0, snapSafety = 0, snapTarget = 0, snapEndAt = -1e9;
let lastInput = "", lastInputT = -1e9, suppressUntil = 0, barDrag = false, prevY = -1, gateOn = false, gateT = 0, lastWheelT = 0, lastWheelAbs = 0;
const SCROLL_KEYS = { ArrowDown: 1, ArrowUp: 1, PageDown: 1, PageUp: 1, " ": 1, Spacebar: 1, Home: 1, End: 1 };
const typing = (t) => t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|SUMMARY|A)$/.test(t.tagName));
function noteInput(kind) { lastInput = kind; lastInputT = now(); if (!unlocked) unlockVideo(); }

if (!RM) {
  // eats the inertia tail of a trackpad flick once a snap has landed, so one flick = one segment
  addEventListener("wheel", (e) => {
    const t = now(), ab = Math.abs(e.deltaY);
    if (gateOn) {
      const fresh = t - lastWheelT > 160 || ab > lastWheelAbs * 1.2 + 2 || t - gateT > 600;
      if (fresh) gateOn = false; else { lastWheelT = t; lastWheelAbs = ab; if (e.cancelable) e.preventDefault(); e.stopPropagation(); return; }
    }
    lastWheelT = t; lastWheelAbs = ab; noteInput("wheel");
  }, { capture: true, passive: false });
  addEventListener("touchstart", () => noteInput("touch"), { capture: true, passive: true });
  addEventListener("touchmove", () => noteInput("touch"), { capture: true, passive: true });
  addEventListener("keydown", (e) => {
    if (!SCROLL_KEYS[e.key] || e.altKey || e.ctrlKey || e.metaKey) return;
    if ((e.key === " " || e.key === "Spacebar") && typing(e.target)) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || "")) return;
    if (snapping) { e.preventDefault(); finishSnap(); suppressUntil = now() + 60; return; } // never trap a keyboard user: skip to the rest frame
    noteInput(e.key === "Home" || e.key === "End" ? "jump" : "key");
  }, { capture: true });
  addEventListener("pointerdown", (e) => { if (e.target === H || e.clientX >= H.clientWidth) { barDrag = true; noteInput("bar"); } else unlockVideo(); }, { passive: true });
  addEventListener("pointerup", () => { barDrag = false; }, { passive: true });
  addEventListener("hashchange", () => { cancelSnap(); suppressUntil = now() + 800; });

  lenis = new Lenis({
    lerp: innerWidth < 768 ? 1 : 0.065, smoothWheel: innerWidth >= 768, syncTouch: true, syncTouchLerp: 0.075,
    touchMultiplier: 1, wheelMultiplier: 1, autoRaf: false, anchors: false, autoResize: true,
    allowNestedScroll: true, // a sideways swipe on the work cards scrolls the cards natively (momentum + snap), even when the finger drifts a little
    prevent: (n) => !!(n.closest && n.closest("#log,#mpanel,#chat,#lead,dialog,[data-lenis-prevent]"))
  });
  if (H.classList.contains("ld-on") && !W.__fgIntroAt) { lenis.stop(); }
}

function startSnap(i, p) {
  const s = SEG[i], w = G.win[i], fwd = dir > 0;
  snapTarget = fwd ? w[1] + 1 : w[0] - 1;
  const dur = Math.max(0.2, s.dur * (fwd ? 1 - p : p));
  snapping = true; H.classList.add("fgm-snap"); stage.dataset.snap = s.k + (fwd ? "+" : "-");
  lenis.scrollTo(snapTarget, { duration: dur, easing: (t) => t, lock: true, force: true, onComplete: endSnap });
  clearTimeout(snapSafety); snapSafety = setTimeout(endSnap, dur * 1000 + 450);
}
function endSnap() {
  if (!snapping) return;
  snapping = false; clearTimeout(snapSafety); H.classList.remove("fgm-snap"); delete stage.dataset.snap;
  snapEndAt = now(); gateOn = lastInput === "wheel"; gateT = snapEndAt; suppressUntil = snapEndAt + 60; dirty = true;
}
function finishSnap() { if (!snapping) return; lenis.scrollTo(snapTarget, { immediate: true, force: true }); endSnap(); }
function cancelSnap() { clearTimeout(snapTimer); if (snapping) { lenis.stop(); lenis.start(); endSnap(); } }
function maybeSnap(y) {
  if (!lenis || snapping || barDrag) return;
  const t = now();
  if (t < suppressUntil || t - lastInputT > 1200 || lastInput === "jump" || lastInput === "bar") return;
  for (let i = 0; i < SEG.length; i++) {
    const w = G.win[i], p = (y - w[0]) / (w[1] - w[0]);
    if (p > 0.01 && p < 0.99) {
      if (snapTimer) return;
      const d0 = dir;
      snapTimer = setTimeout(() => {
        snapTimer = 0;
        if (snapping || barDrag) return;
        const y2 = scrollY, p2 = (y2 - w[0]) / (w[1] - w[0]);
        if (p2 <= 0 || p2 >= 1) return;
        if (dir !== d0 && Math.abs(y2 - y) < 2) dir = d0;
        startSnap(i, clamp(p2));
      }, lastInput === "touch" ? 150 : 25);
      return;
    }
  }
}

/* ------------------------------------------------------------------ loop */
let lastT = now(), envKey = "";
function tick(t) {
  const dt = Math.min(0.1, Math.max(0, (t - lastT) / 1000)); lastT = t;
  if (lenis) lenis.raf(t);
  const y = W.scrollY;
  if (y !== lastY || dirty) {
    if (prevY >= 0 && y !== prevY) {
      const dy = y - prevY; dir = dy > 0 ? 1 : -1;
      if (Math.abs(dy) > G.pinH * 0.35 && !snapping) suppressUntil = now() + 250; // a jump (Home/End, anchor, restore): no snap
    }
    prevY = y; lastY = y; dirty = false;
    update(y);
    if (!RM) maybeSnap(y);
  }
  // hero layers (only while the hero can be seen)
  if (y < G.win[0][1] + 4 && !stageHidden) {
    drawCards(dt, G.tA || 0);
    if (envImg && !RM) { const et = "translate3d(" + (-mx * 0.75).toFixed(2) + "%," + (-my * 0.75).toFixed(2) + "%,0) scale(1.03)"; if (et !== envKey) { envKey = et; envImg.style.transform = et; } }
  } else if (cardsBox && cardsBox.style.visibility !== "hidden") cardsBox.style.visibility = "hidden";
  requestAnimationFrame(tick);
}

/* ------------------------------------------------------------------ boot */
function onIntro() {
  if (introAt) return; introAt = W.__fgIntroAt || now();
  sqp.classList.remove("is-hidden");
  if (lenis && lenis.isStopped) setTimeout(() => lenis.start(), RM ? 0 : 1100);
}
D.addEventListener("fg:intro", onIntro);
if (W.__fgIntroAt || !H.classList.contains("ld-on")) onIntro();
setTimeout(() => { if (lenis && lenis.isStopped) lenis.start(); onIntro(); }, 6500); // fail-safe

layout();
addEventListener("resize", () => {
  swapVariant(); layout();
  if (lenis) { lenis.options.lerp = innerWidth < 768 ? 1 : 0.065; lenis.options.smoothWheel = innerWidth >= 768; }
});
addEventListener("load", () => { layout(); });
if ("ResizeObserver" in W) new ResizeObserver(() => { const m = Math.max(1, H.scrollHeight - innerHeight); if (Math.abs(m - G.maxS) > 2) { G.maxS = m; dirty = true; } }).observe(D.body);
cards.forEach((c) => { if (!c.complete) c.addEventListener("load", cardLayout, { once: true }); });

// start fetching the sequence once the hero still has painted (never before the LCP image)
function afterHero(fn) {
  const go = () => requestAnimationFrame(() => setTimeout(fn, 150));
  if (!envImg || (envImg.complete && envImg.naturalWidth)) go(); else { envImg.addEventListener("load", go, { once: true }); envImg.addEventListener("error", go, { once: true }); }
}
afterHero(() => { loadRests(false); loadVideo(); setTimeout(() => loadRests(true), RM || noVideo ? 0 : 1200); });

requestAnimationFrame(tick);

W.__fgm = {
  get G() { return G; },
  state: () => ({ y: W.scrollY, frame: lastF, want: wantF, have: haveF, shown: shownF, videoOK, vErr, seeking, snapping, step: curK, outro: outroOn, bar: barOn, rest: restCur.slice(), lenis: !!lenis, mob, dir })
};
