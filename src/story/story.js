/*
 * Forge — "The Impression Trail"
 * A scroll-driven, real-time 3D story: a founder nobody can find online walks a trail
 * through six stations (website, app, AI assistant, ads) and ends on the summit,
 * where his impression is forged. Built with three.js, bundled by esbuild.
 *
 * Source:  src/story/story.js   Build:  npm run build  ->  assets/story.js
 */
import {
  ACESFilmicToneMapping, AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry,
  CanvasTexture, CapsuleGeometry, CatmullRomCurve3, Clock, Color, ConeGeometry, CylinderGeometry,
  DirectionalLight, DoubleSide, ExtrudeGeometry, FogExp2, Group, HemisphereLight, IcosahedronGeometry,
  InstancedMesh, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PCFSoftShadowMap,
  PerspectiveCamera, PlaneGeometry, PointLight, Points, PointsMaterial, Scene, ShaderMaterial, Shape,
  SphereGeometry, SpotLight, SRGBColorSpace, WebGLRenderTarget, HalfFloatType, TorusGeometry, TubeGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { PMREMGenerator, LatheGeometry } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const D = document;
const root = D.querySelector('.story');
if (root) start(root);

function start(section) {
  const canvas = section.querySelector('#st-c');
  const chapters = [...section.querySelectorAll('.st-ch')];
  const railBtns = [...section.querySelectorAll('.st-rail button')];
  const mapDot = section.querySelector('#st-dot');
  const mapPath = section.querySelector('#st-path');
  const mapLbl = section.querySelector('#st-lbl');
  const mapEl = section.querySelector('.st-map');
  const N = chapters.length;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 760px)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  const touch = matchMedia('(pointer: coarse)').matches;
  const forced = /[?&]storytier=(\d)/.exec(location.search);
  const tier = forced ? +forced[1] : small || touch || cores <= 4 || mem <= 4 ? 0 : cores >= 8 && mem >= 8 ? 2 : 1;


  /* ---------- scroll → chapter, text, rail, minimap (works even without WebGL) ---------- */
  let target = 0, shown = 0;
  const readScroll = () => {
    const r = section.getBoundingClientRect();
    const span = section.offsetHeight - innerHeight;
    target = span > 0 ? MathUtils.clamp(-r.top / span, 0, 1) : 0;
    D.body.classList.toggle('in-story', r.bottom > innerHeight * 0.4);
  };
  addEventListener('scroll', readScroll, { passive: true });
  addEventListener('resize', readScroll);
  readScroll();
  shown = target;

  let lastK = -1;
  const setUI = (p) => {
    const c = Math.min(p * N, N - 0.0001), k = Math.floor(c), t = c - k;
    section.style.setProperty('--p', p.toFixed(4));
    if (k !== lastK) {
      chapters.forEach((el, i) => { const on = i === k; el.classList.toggle('on', on); el.querySelectorAll('a,button').forEach((x) => { if (on) x.removeAttribute('tabindex'); else x.tabIndex = -1; }); });
      railBtns.forEach((b, i) => { b.classList.toggle('on', i === k); b.classList.toggle('done', i < k); if (i === k) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
      if (mapLbl) mapLbl.textContent = railBtns[k] ? railBtns[k].dataset.name : '';
      section.style.setProperty('--k', `"0${k + 1} / 0${N} · ${railBtns[k] ? railBtns[k].dataset.name : ''}"`);
      if (mapEl) mapEl.classList.toggle('off', k === N - 1);
      lastK = k;
    }
    railBtns.forEach((b, i) => b.style.setProperty('--f', i < k ? 1 : i === k ? t.toFixed(3) : 0));
    if (mapDot && mapPath) {
      const L = mapPath.getTotalLength(), pt = mapPath.getPointAtLength(L * p);
      mapDot.setAttribute('cx', pt.x.toFixed(1)); mapDot.setAttribute('cy', pt.y.toFixed(1));
    }
  };
  railBtns.forEach((b, i) => b.addEventListener('click', () => {
    const span = section.offsetHeight - innerHeight;
    const y = section.getBoundingClientRect().top + scrollY + span * ((i + 0.42) / N);
    scrollTo({ top: y, behavior: RM ? 'auto' : 'smooth' });
  }));
  setUI(shown);
  if (/[?&]storydebug/.test(location.search)) window.__story = (v) => { target = shown = v; };

  /* ---------- WebGL ---------- */
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
  } catch (e) { renderer = null; }
  if (!renderer || !renderer.getContext()) {
    section.classList.add('st-nogl');
    readScroll();
    const loop = () => { shown += (target - shown) * (RM ? 1 : 0.12); setUI(shown); requestAnimationFrame(loop); };
    loop();
    return;
  }
  const maxDpr = 2;
  let dpr = Math.min(devicePixelRatio || 1, maxDpr);
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = tier > 0;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  { const pm = new PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35; pm.dispose(); }
  const camera = new PerspectiveCamera(42, 1, 0.1, 900);
  const fog = new FogExp2(0x0a1240, 0.012);
  scene.fog = fog;

  /* palette — Forge blue, lime, ink, sky */
  const C = { blue: 0x1238ff, lime: 0xc6ff2e, ink: 0x0a0f2c, sky: 0xd6e9ff, cream: 0xfbf6ec };

  /* ---------- sky: gradient dome with stars and a dawn sun ---------- */
  const skyMat = new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new Color() }, bot: { value: new Color() }, hor: { value: new Color() }, sun: { value: 0 }, stars: { value: 1 }, moon: { value: 1 }, time: { value: 0 } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `
      uniform vec3 top, bot, hor; uniform float sun, stars, moon, time; varying vec3 vP;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
      void main(){
        float y = clamp(vP.y, -0.2, 1.0);
        vec3 c = mix(bot, top, smoothstep(-0.05, 0.75, y));
        c = mix(c, hor, exp(-abs(y) * 9.0) * 0.85);
        vec3 sd = normalize(vec3(0.0, 0.16, -1.0));
        float d = max(dot(vP, sd), 0.0);
        c += sun * (pow(d, 900.0) * 3.0 + pow(d, 24.0) * 0.45) * vec3(1.0, 0.96, 0.82);
        vec3 md = normalize(vec3(-0.42, 0.42, -1.0));
        float mm = dot(vP, md);
        float disc = smoothstep(0.99935, 0.99955, mm);
        float crater = 0.88 + 0.12 * h(floor(vP * 900.0));
        c = mix(c, vec3(0.92, 0.94, 1.0) * crater, disc * moon);
        c += moon * (pow(max(mm, 0.0), 220.0) * 0.35 + pow(max(mm, 0.0), 18.0) * 0.06) * vec3(0.7, 0.8, 1.0);
        vec3 g = floor(vP * 260.0);
        float s = step(0.9975, h(g)) * smoothstep(0.02, 0.3, y) * (0.6 + 0.4 * sin(time * 2.0 + h(g + 1.0) * 30.0));
        c += s * stars * 0.9;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  scene.add(new Mesh(new SphereGeometry(500, 48, 24), skyMat));

  /* sky colours per chapter: [top, bottom, horizon, sun, stars, fogDensity, exposure] */
  const SKY = [
    [0x03061a, 0x0a1446, 0x1b2a8a, 0, 1, 0.014, 1.0],
    [0x02040f, 0x080f33, 0x15206a, 0, 1, 0.02, 0.95],
    [0x04103f, 0x0e1f7a, 0x2440ff, 0, 0.7, 0.014, 1.05],
    [0x061654, 0x132a9a, 0x3b55ff, 0, 0.5, 0.012, 1.08],
    [0x010208, 0x060b2a, 0x101a5a, 0, 1, 0.016, 0.95],
    [0x0b1a7a, 0x1d2fc0, 0x6f5cff, 0.15, 0.3, 0.01, 1.02],
    [0x0f2fe0, 0x5f8dff, 0xffd9a0, 1, 0, 0.0045, 1.0],
  ];
  const tmpA = new Color(), tmpB = new Color();
  const mixHex = (a, b, t, out) => out.copy(tmpA.set(a)).lerp(tmpB.set(b), t);

  /* ---------- lights ---------- */
  const hemi = new HemisphereLight(0x8fa6ff, 0x0a0f2c, 0.55);
  scene.add(hemi);
  const moon = new DirectionalLight(0xbfd0ff, 1.2);
  moon.position.set(30, 60, 20);
  moon.castShadow = tier > 0;
  moon.shadow.mapSize.set(tier === 2 ? 2048 : 1024, tier === 2 ? 2048 : 1024);
  Object.assign(moon.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 160 });
  moon.shadow.bias = -0.0006;
  scene.add(moon, moon.target);

  /* ---------- ground: dark floor with a soft digital grid ---------- */
  const ground = new Mesh(new PlaneGeometry(700, 700), new MeshStandardMaterial({ color: 0x0b1240, roughness: 0.92, metalness: 0.05 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const gridMat = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false,
    uniforms: { col: { value: new Color(C.blue) }, a: { value: 0.5 }, cam: { value: new Vector3() } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 col, cam; uniform float a; varying vec3 vW;
      void main(){ vec2 g = abs(fract(vW.xz / 4.0 - 0.5) - 0.5) / fwidth(vW.xz / 4.0);
        float l = 1.0 - min(min(g.x, g.y), 1.0);
        float f = exp(-distance(vW.xz, cam.xz) * 0.022);
        gl_FragColor = vec4(col * l * a * f, 1.0); }`,
  });
  const grid = new Mesh(new PlaneGeometry(700, 700), gridMat);
  grid.rotation.x = -Math.PI / 2; grid.position.y = 0.02; scene.add(grid);

  /* ---------- the trail ---------- */
  const H = [
    new Vector3(0, 0, 18), new Vector3(0, 0, 6), new Vector3(0.5, 0, -20), new Vector3(11, 0, -48),
    new Vector3(1, 0, -78), new Vector3(-9, 0, -104), new Vector3(0, 4.25, -143),
  ];
  const trail = new CatmullRomCurve3([...H.slice(0, 6), new Vector3(-2, 0.1, -132), H[6]].map((v) => v.clone()), false, 'centripetal');
  /* hero stop points sit on the curve at these parameters */
  const STOP = [0, 1, 2, 3, 4, 5, 7].map((i) => i / 7);
  const trailGeo = new TubeGeometry(trail, 400, 0.16, 8, false);
  const trailMat = new MeshBasicMaterial({ color: new Color(C.lime).multiplyScalar(1.5), transparent: true, opacity: 0.95, toneMapped: false });
  const trailMesh = new Mesh(trailGeo, trailMat); trailMesh.position.y = 0.12; scene.add(trailMesh);
  const trailIdx = trailGeo.index.count;
  const ghost = new Mesh(trailGeo.clone(), new MeshBasicMaterial({ color: C.blue, transparent: true, opacity: 0.22, toneMapped: false }));
  ghost.position.y = 0.11; scene.add(ghost);

  /* ---------- helpers ---------- */
  const std = (color, o = {}) => new MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1, ...o });
  const glow = (color, intensity = 2) => new MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: intensity, roughness: 1 });
  const shadow = (m) => { m.traverse((o) => { if (o.isMesh) { o.castShadow = tier > 0; o.receiveShadow = tier > 0; } }); return m; };
  const textures = [];
  /* every screen is drawn at up to 2x its layout size (max 2048 px a side) so text stays sharp when the camera gets close */
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  function canvasTex(w, h, draw) {
    const s = Math.min(2, 2048 / Math.max(w, h));
    const cv = D.createElement('canvas'); cv.width = Math.round(w * s); cv.height = Math.round(h * s);
    const tex = new CanvasTexture(cv); tex.colorSpace = SRGBColorSpace; tex.anisotropy = maxAniso;
    const paint = () => { const g = cv.getContext('2d'); g.setTransform(s, 0, 0, s, 0, 0); g.clearRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; draw(g, w, h); tex.needsUpdate = true; };
    paint(); textures.push(paint); return tex;
  }
  const font = (wt, px, fam = 'Manrope') => `${wt} ${px}px ${fam}, system-ui, sans-serif`;
  function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
  /* screens show their picture as-is: unlit, outside tone mapping, and below the glow threshold so text stays readable */
  function screenPlane(w, h, tex, level = 0.9) {
    const m = new MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true });
    m.color.setScalar(level); m.userData.level = level;
    return new Mesh(new PlaneGeometry(w, h), m);
  }
  const setLevel = (mesh, v) => mesh.material.color.setScalar(v);
  const LIMB = new CapsuleGeometry(0.1, 0.5, 4, 10);
  const SHOE = new BoxGeometry(0.24, 0.14, 0.42);
  const TORSO = new LatheGeometry([[0, 0], [0.3, 0.02], [0.36, 0.3], [0.42, 0.72], [0.46, 0.86], [0.3, 0.98], [0.12, 1.04], [0, 1.05]].map(([x, y]) => new Vector2(x, y)), 24);
  const HEAD = new SphereGeometry(0.27, 28, 20);
  const HAIR = new SphereGeometry(0.29, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
  function figure(body = C.blue, head = 0xf3d6b6, scarf = null, legs = C.ink, hair = 0x1a1410) {
    const g = new Group();
    const torso = new Mesh(TORSO, std(body, { roughness: 0.62 })); torso.position.y = 0.98; g.add(torso);
    const hd = new Mesh(HEAD, std(head, { roughness: 0.6 })); hd.position.y = 2.32; g.add(hd);
    const hr = new Mesh(HAIR, std(hair, { roughness: 0.9 })); hr.position.y = 2.36; hr.rotation.x = -0.25; g.add(hr);
    const neck = new Mesh(new CylinderGeometry(0.09, 0.11, 0.16, 10), std(head)); neck.position.y = 2.06; g.add(neck);
    const legMat = std(legs, { roughness: 0.8 }), shoeMat = std(0xf4f4f0, { roughness: 0.5 });
    const leg = (x) => { const p = new Group(); p.position.set(x, 1.02, 0); const l = new Mesh(LIMB, legMat); l.position.y = -0.4; const sh = new Mesh(SHOE, shoeMat); sh.position.set(0, -0.92, 0.07); p.add(l, sh); g.add(p); return p; };
    const arm = (x) => { const p = new Group(); p.position.set(x, 1.86, 0); const a = new Mesh(LIMB, std(body, { roughness: 0.62 })); a.scale.set(0.85, 0.95, 0.85); a.position.y = -0.38; const hnd = new Mesh(new SphereGeometry(0.09, 12, 8), std(head)); hnd.position.y = -0.76; p.add(a, hnd); p.rotation.z = x > 0 ? 0.1 : -0.1; g.add(p); return p; };
    const l1 = leg(-0.14), l2 = leg(0.14), a1 = arm(-0.5), a2 = arm(0.5);
    if (scarf) {
      const s = new Mesh(new TorusGeometry(0.2, 0.075, 10, 28), glow(scarf, 1.3)); s.rotation.x = Math.PI / 2; s.position.y = 1.98; g.add(s);
      const tail = new Mesh(new BoxGeometry(0.14, 0.5, 0.05), glow(scarf, 1.3)); tail.position.set(0.12, 1.72, -0.2); tail.rotation.x = 0.35; g.add(tail);
    }
    g.userData = { l1, l2, a1, a2 };
    return shadow(g);
  }

  /* ---------- hero ---------- */
  const hero = figure(0xd9ff6b, 0xe9b98e, 0xfbf6ec, 0x0a0f2c);
  hero.scale.setScalar(1.15);
  scene.add(hero);
  const tipTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(198,255,46,1)'); r.addColorStop(1, 'rgba(198,255,46,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const tip = new Mesh(new PlaneGeometry(3, 3), new MeshBasicMaterial({ map: tipTex, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
  tip.rotation.x = -Math.PI / 2; scene.add(tip);
  const heroLight = new PointLight(0xc6ff2e, 14, 10, 2); heroLight.position.set(0, 3.2, -1.2); hero.add(heroLight);
  const rim = new PointLight(0x7f95ff, 22, 12, 2); rim.position.set(-1.5, 3, -2.5); hero.add(rim);

  /* ---------- station 1: the unseen shop ---------- */
  const shop = new Group(); shop.position.set(-3.6, 0, 3);
  const walls = new Mesh(new BoxGeometry(4.2, 3, 3.2), std(0x26306a, { roughness: 0.85 }));
  walls.position.y = 1.5; shop.add(walls);
  const awnTex = canvasTex(256, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fbf6ec' : '#1238ff'; g.fillRect(i * w / 8, 0, w / 8, h); } });
  const awning = new Mesh(new BoxGeometry(4.6, 0.12, 1.4), new MeshStandardMaterial({ map: awnTex, roughness: 0.8 }));
  awning.position.set(0, 3.05, 1.9); awning.rotation.x = 0.28; shop.add(awning);
  const winTex = canvasTex(256, 160, (g, w, h) => { g.fillStyle = '#060a22'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2a3680'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6); for (let i = 0; i < 3; i++) { g.fillStyle = '#1b2460'; g.fillRect(24, 40 + i * 42, w - 48, 6); for (let j = 0; j < 5; j++) { g.fillStyle = ['#e8b26a', '#d9905a', '#f1cf8a'][(i + j) % 3]; g.beginPath(); g.ellipse(46 + j * 42, 32 + i * 42, 15, 9, 0, 0, 7); g.fill(); } } });
  const shopWin = screenPlane(2.6, 1.6, winTex); shopWin.position.set(0, 1.5, 1.61); shop.add(shopWin);
  const signTex = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#0a0f2c'; rr(g, 0, 0, w, h, 28); g.fill(); g.fillStyle = '#c6ff2e'; g.font = font(900, 64, 'Unbounded'); g.textAlign = 'center'; g.fillText('OPEN', w / 2, h / 2 + 22); });
  const sign = screenPlane(2.4, 0.6, signTex); sign.position.set(0, 3.55, 1.7); shop.add(sign);
  const door = new Mesh(new BoxGeometry(0.9, 2, 0.08), std(0x1238ff, { roughness: 0.5 })); door.position.set(1.55, 1, 1.62); shop.add(door);
  const roof = new Mesh(new BoxGeometry(4.5, 0.25, 3.5), std(0x161c4a)); roof.position.y = 3.12; shop.add(roof);
  scene.add(shadow(shop));
  /* street lamp */
  const lamp = new Group(); lamp.position.set(2.8, 0, 5.5);
  const pole = new Mesh(new CylinderGeometry(0.07, 0.1, 5, 10), std(0x1b2250)); pole.position.y = 2.5; lamp.add(pole);
  const bulb = new Mesh(new SphereGeometry(0.25, 16, 12), glow(0xffe3a8, 3)); bulb.position.y = 5; lamp.add(bulb);
  const lampLight = new SpotLight(0xffd08a, 40, 16, 0.75, 0.6, 1.6); lampLight.position.set(0, 4.9, 0); lampLight.target.position.set(-2, 0, -1);
  lampLight.castShadow = tier > 0; lamp.add(lampLight, lampLight.target); scene.add(lamp);
  /* the search result nobody sees */
  const searchTex = canvasTex(1024, 360, (g, w, h) => {
    g.fillStyle = 'rgba(251,246,236,.96)'; rr(g, 0, 0, w, h, 48); g.fill();
    g.fillStyle = '#0a0f2c'; g.font = font(700, 44); g.fillText('🔍  best bakery near me', 56, 96);
    g.fillStyle = '#d6dcf0'; rr(g, 56, 140, w - 112, 22, 11); g.fill(); rr(g, 56, 180, w - 260, 22, 11); g.fill();
    g.fillStyle = '#d7262f'; g.font = font(800, 40); g.fillText('Your business: page 9', 56, 290);
  });
  const top1Tex = canvasTex(1024, 360, (g, w, h) => {
    g.fillStyle = 'rgba(251,246,236,.97)'; rr(g, 0, 0, w, h, 48); g.fill();
    g.fillStyle = '#0a0f2c'; g.font = font(700, 44); g.fillText('🔍  best bakery near me', 56, 96);
    g.fillStyle = '#c6ff2e'; rr(g, 56, 140, 150, 64, 32); g.fill(); g.fillStyle = '#0a0f2c'; g.font = font(900, 40, 'Unbounded'); g.fillText('#1', 92, 186);
    g.fillStyle = '#1238ff'; g.font = font(800, 44); g.fillText('Your business · top result', 230, 186);
    g.fillStyle = '#4a5682'; g.font = font(700, 32); g.fillText('★★★★★  Open now · Book online', 56, 290);
  });
  const top1 = screenPlane(5.2, 1.83, top1Tex); top1.position.set(5.5, 11.5, -143); scene.add(top1);
  const search = screenPlane(5.2, 1.83, searchTex); search.position.set(-1.6, 6.2, 3.6); scene.add(search);
  /* passers-by who never look */
  const walkers = [];
  for (let i = 0; i < (tier ? 7 : 4); i++) {
    const w = figure([0x2a3478, 0x39418a, 0x242b66][i % 3], 0x8890b8);
    w.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.55; } });
    w.userData.off = i * 5.3; scene.add(w); walkers.push(w);
  }

  /* ---------- station 2: the storefront (a website rises) ---------- */
  const site = new Group(); site.position.set(-1, 0, -34);
  const siteTex = canvasTex(1600, 1000, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#eef2ff'; g.fillRect(0, 0, w, 70);
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(40 + i * 34, 35, 11, 0, 7); g.fill(); });
    g.fillStyle = '#ffffff'; rr(g, 180, 18, 620, 34, 17); g.fill(); g.fillStyle = '#4a5682'; g.font = font(600, 22); g.fillText('🔒  yourbrand.com', 205, 43);
    g.fillStyle = '#1238ff'; g.fillRect(0, 70, w, 520);
    g.fillStyle = '#c6ff2e'; g.font = font(900, 92, 'Unbounded'); g.fillText('Your brand.', 90, 270); g.fillStyle = '#ffffff'; g.fillText('Open 24/7.', 90, 380);
    g.fillStyle = '#c6ff2e'; rr(g, 90, 440, 330, 84, 42); g.fill(); g.fillStyle = '#0a0f2c'; g.font = font(800, 34); g.fillText('Book now  →', 130, 494);
    g.fillStyle = 'rgba(255,255,255,.14)'; rr(g, 980, 140, 520, 380, 30); g.fill();
    g.fillStyle = '#c6ff2e'; g.font = font(900, 84, 'Unbounded'); g.fillText('★★★★★', 1030, 300); g.fillStyle = '#ffffff'; g.font = font(700, 40); g.fillText('Loved by customers', 1040, 400);
    for (let i = 0; i < 3; i++) { const x = 90 + i * 490; g.fillStyle = '#f2f5ff'; rr(g, x, 640, 440, 300, 26); g.fill(); g.fillStyle = ['#1238ff', '#c6ff2e', '#0a0f2c'][i]; rr(g, x + 30, 670, 120, 120, 24); g.fill(); g.fillStyle = '#0a0f2c'; g.font = font(800, 34); g.fillText(['Products', 'Bookings', 'Reviews'][i], x + 30, 850); g.fillStyle = '#c4cbe4'; rr(g, x + 30, 880, 300, 18, 9); g.fill(); }
  });
  const siteFrame = new Mesh(new BoxGeometry(17, 10.9, 0.5), std(C.ink, { roughness: 0.35, metalness: 0.5 }));
  const screen = screenPlane(16.2, 10.1, siteTex); screen.position.z = 0.26;
  const siteInner = new Group(); siteInner.add(siteFrame, screen); siteInner.position.y = 6.2; site.add(siteInner);
  const siteLight = new PointLight(0x5f7cff, 0, 40, 1.6); siteLight.position.set(0, 6, 6); site.add(siteLight);
  scene.add(shadow(site));

  /* ---------- station 3: an app in every pocket ---------- */
  const apps = new Group(); apps.position.set(13, 0, -58);
  const APP_ALL = [
    ['Bookings', (g, w, h) => { g.fillStyle = '#0a0f2c'; g.font = font(800, 40); g.fillText('Book a slot', 40, 120); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { g.fillStyle = (r * 4 + c) % 5 === 2 ? '#1238ff' : '#eef2ff'; rr(g, 40 + c * 105, 170 + r * 105, 90, 90, 18); g.fill(); } g.fillStyle = '#c6ff2e'; rr(g, 40, 620, 420, 90, 45); g.fill(); g.fillStyle = '#0a0f2c'; g.fillText('Confirm ✓', 150, 680); }],
    ['Payments', (g, w, h) => { g.fillStyle = '#1238ff'; g.fillRect(0, 0, w, h); g.fillStyle = '#c6ff2e'; g.beginPath(); g.arc(w / 2, 330, 120, 0, 7); g.fill(); g.strokeStyle = '#0a0f2c'; g.lineWidth = 22; g.beginPath(); g.moveTo(w / 2 - 55, 330); g.lineTo(w / 2 - 10, 375); g.lineTo(w / 2 + 60, 285); g.stroke(); g.fillStyle = '#fff'; g.font = font(800, 46); g.textAlign = 'center'; g.fillText('Payment received', w / 2, 560); }],
    ['Members', (g, w, h) => { g.fillStyle = '#0a0f2c'; g.fillRect(0, 0, w, h); g.fillStyle = '#c6ff2e'; rr(g, 40, 140, w - 80, 260, 30); g.fill(); g.fillStyle = '#0a0f2c'; g.font = font(900, 46, 'Unbounded'); g.fillText('MEMBER', 80, 240); g.font = font(700, 30); g.fillText('Gold · active', 80, 300); g.fillStyle = '#ffffff'; g.font = font(700, 34); g.fillText('Next class 7:00', 60, 500); }],
    ['Dashboard', (g, w, h) => { g.fillStyle = '#fbf6ec'; g.fillRect(0, 0, w, h); g.fillStyle = '#0a0f2c'; g.font = font(800, 40); g.fillText('This week', 40, 110); for (let i = 0; i < 6; i++) { const bh = 90 + ((i * 53) % 230); g.fillStyle = i === 5 ? '#1238ff' : '#c9d3ff'; rr(g, 50 + i * 72, 560 - bh, 50, bh, 12); g.fill(); } g.fillStyle = '#1238ff'; g.font = font(900, 56, 'Unbounded'); g.fillText('Growing', 40, 700); }],
    ['Orders', (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { g.fillStyle = '#eef2ff'; rr(g, 40, 90 + i * 130, w - 80, 108, 22); g.fill(); g.fillStyle = '#1238ff'; rr(g, 60, 110 + i * 130, 68, 68, 16); g.fill(); g.fillStyle = '#0a0f2c'; g.font = font(700, 32); g.fillText('New order #' + (2041 + i), 150, 155 + i * 130); } }],
  ];
  const APP = [APP_ALL[0], APP_ALL[1], APP_ALL[3]];
  const appRow = new Group(); apps.add(appRow);
  const phones = APP.map(([, draw], i) => {
    const tex = canvasTex(500, 1000, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); draw(g, w, h); g.fillStyle = '#0a0f2c'; rr(g, w / 2 - 70, 24, 140, 30, 15); g.fill(); });
    const p = new Group();
    const body = new Mesh(new BoxGeometry(1.9, 3.8, 0.18), std(C.ink, { roughness: 0.3, metalness: 0.6 }));
    const sc = screenPlane(1.72, 3.6, tex); sc.position.z = 0.1;
    p.add(body, sc); appRow.add(p);
    return shadow(p);
  });
  const appLight = new PointLight(C.lime, 0, 30, 1.5); appLight.position.set(0, 5, 0); apps.add(appLight);
  scene.add(apps);

  /* ---------- station 4: the assistant that never sleeps ---------- */
  const ai = new Group(); ai.position.set(3, 0, -88);
  const core = new Mesh(new IcosahedronGeometry(1.6, 4), new MeshStandardMaterial({ color: 0x0a0f2c, emissive: C.lime, emissiveIntensity: 2.2, roughness: 0.25, metalness: 0.2 }));
  const shell = new Mesh(new IcosahedronGeometry(2.4, 1), new MeshBasicMaterial({ color: 0x7f95ff, wireframe: true, transparent: true, opacity: 0.45, toneMapped: false }));
  const ring = new Mesh(new TorusGeometry(3.3, 0.05, 8, 96), new MeshBasicMaterial({ color: C.lime, toneMapped: false }));
  ring.rotation.x = Math.PI / 2.4;
  const orb = new Group(); orb.add(core, shell, ring); orb.position.y = 5.2; ai.add(orb);
  const aiLight = new PointLight(C.lime, 0, 26, 1.6); aiLight.position.y = 5.2; ai.add(aiLight);
  const BUB = [['Are you open on Sunday?', 0], ['Yes, 10 AM to 6 PM. Want a slot?', 1], ['Booked ✓  2:14 AM', 1], ['New lead emailed to the owner', 1]];
  const bubbles = BUB.map(([txt, me], i) => {
    const tex = canvasTex(900, 180, (g, w, h) => { g.fillStyle = me ? '#c6ff2e' : '#fbf6ec'; rr(g, 6, 6, w - 12, h - 12, 70); g.fill(); g.fillStyle = '#0a0f2c'; g.font = font(800, 54); g.textAlign = 'center'; g.fillText(txt, w / 2, h / 2 + 18); });
    const m = screenPlane(5, 1, tex); m.position.set(me ? 5.2 : -4.6, 9.4 - i * 1.4, 0.5); m.scale.setScalar(0.001); ai.add(m); return m;
  });
  scene.add(ai);

  /* ---------- station 5: ads bring the crowd ---------- */
  const ads = new Group(); ads.position.set(-12, 0, -114);
  const AD = [
    ['META ADS', '#1238ff', '#ffffff', 'More leads, tracked'],
    ['REELS', '#c6ff2e', '#0a0f2c', '▶  Watch · Follow · Visit'],
    ['GOOGLE ADS', '#fbf6ec', '#0a0f2c', 'Top of search'],
  ];
  const boards = AD.map(([t, bg, fg, sub], i) => {
    const tex = canvasTex(1200, 700, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = font(900, 120, 'Unbounded'); g.fillText(t, 70, 260); g.font = font(800, 64); g.fillText(sub, 70, 420); g.fillStyle = bg === '#c6ff2e' ? '#1238ff' : '#c6ff2e'; rr(g, 70, 500, 360, 110, 55); g.fill(); g.fillStyle = '#0a0f2c'; g.font = font(800, 46); g.fillText('Learn more', 110, 570); });
    const b = new Group();
    const post = new Mesh(new CylinderGeometry(0.18, 0.22, 5, 10), std(0x1b2250)); post.position.y = 2.5;
    const bd = new Mesh(new BoxGeometry(8.4, 4.9, 0.3), std(C.ink, { metalness: 0.4 })); bd.position.y = 7.2;
    const fc = screenPlane(8, 4.66, tex); fc.position.set(0, 7.2, 0.16);
    b.add(post, bd, fc);
    const a = (i - 1) * 0.62; b.position.set(Math.sin(a) * 13, 0, -Math.cos(a) * 9); b.rotation.y = -a;
    b.userData.final = b.position.clone(); ads.add(b); return shadow(b);
  });
  const beams = [0, 1, 2].map((i) => {
    const m = new Mesh(new ConeGeometry(3, 40, 24, 1, true), new MeshBasicMaterial({ color: i === 1 ? C.lime : 0x6f84ff, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false }));
    m.position.set((i - 1) * 10, 20, -6); m.rotation.z = (i - 1) * -0.25; ads.add(m); return m;
  });
  scene.add(ads);
  /* the crowd that walks toward him */
  const CROWD = tier === 2 ? 90 : tier === 1 ? 60 : 36;
  const crowdBody = new InstancedMesh(new CapsuleGeometry(0.3, 0.7, 4, 8), std(0xffffff, { roughness: 0.7 }), CROWD);
  const crowdHead = new InstancedMesh(new SphereGeometry(0.26, 12, 8), std(0xf1cfa9, { roughness: 0.8 }), CROWD);
  const crowdCols = [0xc6ff2e, 0xfbf6ec, 0x7f95ff, 0xffb0c8, 0x1238ff, 0xffd56b];
  const crowdSeed = [];
  for (let i = 0; i < CROWD; i++) {
    crowdBody.setColorAt(i, new Color(crowdCols[i % crowdCols.length]));
    crowdSeed.push({ lag: Math.random(), side: (Math.random() - 0.5) * 7, sp: 0.8 + Math.random() * 0.5, ph: Math.random() * 6.28 });
  }
  crowdBody.castShadow = crowdHead.castShadow = tier > 0;
  scene.add(crowdBody, crowdHead);

  /* ---------- station 6: the summit, where the impression is forged ---------- */
  const summit = new Group(); summit.position.set(0, 0, -146);
  const steps = [[10, 1.4, 0x141c55], [7.5, 1.4, 0x1a2468], [5.2, 1.4, 0x22307f]];
  steps.forEach(([r, hgt, col], i) => { const m = new Mesh(new CylinderGeometry(r, r + 0.4, hgt, 48), std(col, { roughness: 0.6 })); m.position.y = hgt / 2 + i * hgt; summit.add(m); });
  const rimRing = new Mesh(new TorusGeometry(5.25, 0.08, 8, 96), new MeshBasicMaterial({ color: C.lime, toneMapped: false })); rimRing.rotation.x = Math.PI / 2; rimRing.position.y = 4.21; summit.add(rimRing);
  const ramp = new Mesh(new BoxGeometry(2.6, 0.3, 1), std(0x22307f, { roughness: 0.6 }));
  { const a = new Vector3(-2, 0, 14), b = new Vector3(0, 4.1, 3); ramp.scale.z = a.distanceTo(b) + 1; ramp.position.copy(a).add(b).multiplyScalar(0.5); ramp.lookAt(b); }
  summit.add(ramp);
  /* the Forge mark, extruded from the logo paths (viewBox 1230 x 1045) */
  const sh = (pts) => { const s = new Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, -y) : s.moveTo(x, -y))); s.closePath(); return s; };
  const ex = { depth: 120, bevelEnabled: true, bevelSize: 14, bevelThickness: 14, bevelSegments: 2 };
  const fMat = std(0x1238ff, { roughness: 0.3, metalness: 0.35, emissive: 0x0a1a8a, emissiveIntensity: 0.35 });
  const mark = new Group();
  mark.add(new Mesh(new ExtrudeGeometry([sh([[376, 8], [648, 8], [279, 1037], [6, 1037]]), sh([[538, 466], [918, 466], [852, 649], [472, 649]])], ex), fMat));
  const tri = new Mesh(new ExtrudeGeometry(sh([[724, 5], [1222, 5], [973, 520]]), ex), new MeshStandardMaterial({ color: 0x0a0f2c, emissive: C.lime, emissiveIntensity: 1.6, roughness: 0.3, toneMapped: false }));
  mark.add(tri);
  mark.scale.setScalar(0.0105); mark.position.set(-6.4, 15.2, -7); summit.add(mark);
  shadow(mark);
  /* five stars of reviews */
  const starShape = new Shape();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 0.42 : 1; const x = Math.cos(a) * r, y = -Math.sin(a) * r; i ? starShape.lineTo(x, y) : starShape.moveTo(x, y); }
  const starGeo = new ExtrudeGeometry(starShape, { depth: 0.25, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 });
  const starMat = new MeshStandardMaterial({ color: 0xffcf3a, emissive: 0xffb300, emissiveIntensity: 1.1, roughness: 0.3, metalness: 0.6 });
  const stars = [0, 1, 2, 3, 4].map((i) => { const s = new Mesh(starGeo, starMat); s.scale.setScalar(0.001); summit.add(s); return s; });
  const sunLight = new DirectionalLight(0xfff1d6, 0); sunLight.position.set(0, 40, -260); scene.add(sunLight);
  scene.add(shadow(summit));

  /* ---------- air: fireflies and confetti ---------- */
  const FF = tier === 2 ? 700 : tier === 1 ? 450 : 260;
  const ffPos = new Float32Array(FF * 3), ffSeed = new Float32Array(FF);
  for (let i = 0; i < FF; i++) { const p = trail.getPoint(Math.random()); ffPos[i * 3] = p.x + (Math.random() - 0.5) * 50; ffPos[i * 3 + 1] = Math.random() * 14 + 0.5; ffPos[i * 3 + 2] = p.z + (Math.random() - 0.5) * 30; ffSeed[i] = Math.random() * 6.28; }
  const ffGeo = new BufferGeometry(); ffGeo.setAttribute('position', new BufferAttribute(ffPos, 3));
  const dotTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const ffMat = new PointsMaterial({ size: 0.32, map: dotTex, color: 0xd9ff7a, transparent: true, opacity: 0.85, depthWrite: false, blending: AdditiveBlending, toneMapped: false });
  const fireflies = new Points(ffGeo, ffMat); scene.add(fireflies);
  const CF = tier ? 260 : 140;
  const cfPos = new Float32Array(CF * 3), cfVel = [];
  for (let i = 0; i < CF; i++) cfVel.push(new Vector3((Math.random() - 0.5) * 2, Math.random() * 2.5 + 1.5, (Math.random() - 0.5) * 2));
  const cfGeo = new BufferGeometry(); cfGeo.setAttribute('position', new BufferAttribute(cfPos, 3));
  const cfMat = new PointsMaterial({ size: 0.28, map: dotTex, color: 0xffffff, vertexColors: false, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending, toneMapped: false });
  const confetti = new Points(cfGeo, cfMat); confetti.position.set(0, 4.4, -146); scene.add(confetti);

  /* ---------- camera keys (position, look-at) per chapter ---------- */
  const CAM = [
    [new Vector3(-5.5, 3.6, 35), new Vector3(1.5, 5, -60)],
    [new Vector3(7.5, 3.4, 15), new Vector3(-4.6, 2.6, 1)],
    [new Vector3(-10, 4.2, -6), new Vector3(-1, 6, -32)],
    [new Vector3(5.5, 4.4, -44.5), new Vector3(13, 3.9, -57)],
    [new Vector3(-7, 3.4, -66), new Vector3(3, 5.4, -88)],
    [new Vector3(10, 5.4, -90), new Vector3(-12, 6.5, -114)],
    [new Vector3(14, 8.5, -126), new Vector3(3, 8.5, -147)],
  ];
  const camCurve = new CatmullRomCurve3(CAM.map((k) => k[0]), false, 'centripetal', 0.5);
  const lookCurve = new CatmullRomCurve3(CAM.map((k) => k[1]), false, 'centripetal', 0.5);

  /* ---------- easing ---------- */
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const back = (x) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  const seg = (c, from, len) => clamp01((c - from) / len);

  /* ---------- post-processing ---------- */
  let composer = null, bloom = null;
  if (tier > 0) try {
    composer = new EffectComposer(renderer, new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 }));
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new Vector2(256, 256), 0.55, 0.45, 1.0);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  } catch (e) { composer = null; }

  /* ---------- sizing ---------- */
  const stage = section.querySelector('.st-stage');
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    /* portrait screens see less sideways: widen the lens so each station still fits */
    camera.fov = camera.aspect < 0.8 ? 62 : camera.aspect < 1.2 ? 52 : 42;
    /* the text sits bottom-left (desktop) or bottom (phone): shift the picture so the subject sits clear of it */
    if (camera.aspect >= 1.1) camera.setViewOffset(w, h, -w * 0.17, h * 0.02, w, h);
    else camera.setViewOffset(w, h, 0, h * 0.2, w, h);
    camera.updateProjectionMatrix();
    if (composer) { composer.setPixelRatio(dpr); composer.setSize(w, h); bloom.resolution.set(w * dpr * 0.5, h * dpr * 0.5); }
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  /* repaint canvas text once the brand fonts arrive */
  (D.fonts ? D.fonts.ready : Promise.resolve()).then(() => textures.forEach((p) => p()));

  /* ---------- run only while visible ---------- */
  let visible = true;
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) kick(); }, { rootMargin: '120px' }).observe(stage);
  D.addEventListener('visibilitychange', () => { if (!D.hidden) kick(); });

  const clock = new Clock();
  const v3 = new Vector3(), look = new Vector3(), lookS = new Vector3(), dummy = new Object3D(), prevHero = new Vector3();
  let running = false, slow = 0, time = 0, lost = false;
  function kick() { if (lost) return; if (!running) { running = true; clock.getDelta(); requestAnimationFrame(frame); } }

  function frame() {
    if (lost || !visible || D.hidden) { running = false; return; }
    const dt = Math.min(clock.getDelta(), 0.05);
    time += RM ? 0 : dt;
    shown += (target - shown) * (RM ? 1 : 1 - Math.exp(-dt * 5.5));
    if (Math.abs(target - shown) < 1e-5) shown = target;
    setUI(shown);
    update(shown, dt);
    if (composer) composer.render(); else renderer.render(scene, camera);
    if (!section.classList.contains('st-gl')) section.classList.add('st-gl');
    /* adaptive quality: if frames stay slow, lower the resolution once or twice */
    if (dt > 0.034) slow++; else slow = Math.max(0, slow - 1);
    if (slow > 60 && dpr > 1.25) { dpr = Math.max(1.25, dpr - 0.25); renderer.setPixelRatio(dpr); resize(); slow = 0; }
    requestAnimationFrame(frame);
  }

  function update(p, dt) {
    const c = Math.min(p * N, N - 0.0001), k = Math.floor(c), t = c - k;

    /* sky + fog + exposure blend between this chapter and the next */
    const k2 = Math.min(N - 1, k + 1), m = ease(clamp01((t - 0.55) / 0.45));
    const A = SKY[k], B = SKY[k2];
    mixHex(A[0], B[0], m, skyMat.uniforms.top.value);
    mixHex(A[1], B[1], m, skyMat.uniforms.bot.value);
    mixHex(A[2], B[2], m, skyMat.uniforms.hor.value);
    skyMat.uniforms.sun.value = MathUtils.lerp(A[3], B[3], m);
    skyMat.uniforms.stars.value = MathUtils.lerp(A[4], B[4], m);
    skyMat.uniforms.time.value = time;
    fog.color.copy(skyMat.uniforms.bot.value);
    fog.density = MathUtils.lerp(A[5], B[5], m);
    renderer.toneMappingExposure = MathUtils.lerp(A[6], B[6], m);
    const dawn = clamp01(c - 5.4);
    hemi.intensity = 0.45 + dawn * 0.9; hemi.color.setHex(0x8fa6ff).lerp(tmpA.set(0xfff1d6), dawn);
    moon.intensity = 1.1 * (1 - dawn * 0.6);
    sunLight.intensity = dawn * 2.2;
    skyMat.uniforms.moon.value = 1 - clamp01((c - 4.6) / 0.8);
    gridMat.uniforms.a.value = 0.35 + 0.35 * clamp01(c - 1.4) * (1 - dawn * 0.6);

    /* camera along its curve: travel happens early in each chapter, then a slow drift */
    const travel = k === 0 ? 0 : RM ? k / (N - 1) : (k - 1 + ease(clamp01(t / 0.6))) / (N - 1);
    const u = travel;
    camCurve.getPoint(Math.min(u, 1), v3); lookCurve.getPoint(Math.min(u, 1), look);
    const drift = RM ? 0 : Math.sin(time * 0.25) * 0.35;
    v3.x += drift; v3.y += Math.sin(time * 0.33) * 0.18 + (k === N - 1 ? ease(t) * 2.5 : 0);
    camera.position.copy(v3);
    if (lookS.lengthSq() === 0) lookS.copy(look); else lookS.lerp(look, RM ? 1 : 0.2);
    camera.lookAt(lookS);
    moon.position.set(v3.x + 30, 60, v3.z + 20); moon.target.position.set(v3.x, 0, v3.z - 20);
    gridMat.uniforms.cam.value.copy(v3);

    /* hero walks the trail */
    const hu = k === 0 ? 0 : RM ? STOP[k] : MathUtils.lerp(STOP[k - 1], STOP[k], ease(clamp01((t - 0.04) / 0.55)));
    trail.getPoint(hu, hero.position);
    const moved = hero.position.distanceTo(prevHero);
    if (moved > 0.0005) { const tg = trail.getTangent(Math.max(0.001, hu)); hero.rotation.y = Math.atan2(tg.x, tg.z); }
    const walk = Math.min(1, moved / Math.max(dt, 0.001) / 6);
    const sw = Math.sin(time * 9) * 0.55 * walk;
    hero.userData.l1.rotation.x = sw; hero.userData.l2.rotation.x = -sw; hero.userData.a1.rotation.x = -sw * 0.8; hero.userData.a2.rotation.x = sw * 0.8;
    hero.position.y += Math.abs(Math.sin(time * 9)) * 0.08 * walk + (RM ? 0 : Math.sin(time * 1.6) * 0.02);
    prevHero.copy(hero.position);
    tip.position.set(hero.position.x, hero.position.y + 0.16, hero.position.z); tip.scale.setScalar(1 + Math.sin(time * 3) * 0.12);
    trailGeo.setDrawRange(0, Math.floor(trailIdx * clamp01(hu + 0.02) / 6) * 6);

    /* 1 — the unseen shop */
    const lit = clamp01((c - 1.7) * 2);
    setLevel(sign, 0.25 + lit * 0.75);
    setLevel(shopWin, 0.45 + lit * 0.45);
    const sIn = back(seg(c, 0.75, 0.35)) * (1 - seg(c, 1.75, 0.3));
    search.scale.setScalar(Math.max(0.001, sIn)); search.lookAt(camera.position);
    walkers.forEach((w, i) => {
      const x = (((time * 1.6 + w.userData.off) % 34) - 17) * (i % 2 ? 1 : -1);
      w.position.set(x, 0, 9 + (i % 3) * 1.4); w.rotation.y = i % 2 ? Math.PI / 2 : -Math.PI / 2;
      const s = Math.sin(time * 8 + i) * 0.5; w.userData.l1.rotation.x = s; w.userData.l2.rotation.x = -s; w.userData.a1.rotation.x = -s; w.userData.a2.rotation.x = s;
      w.visible = c < 2.2;
    });

    /* 2 — the website rises */
    const rise = back(seg(c, 1.85, 0.55));
    siteInner.position.y = MathUtils.lerp(-6, 6.2, rise); siteInner.rotation.x = (1 - rise) * 0.5;
    setLevel(screen, 0.25 + rise * 0.65);
    siteLight.intensity = rise * 90;

    /* 3 — phones orbit */
    const pIn = seg(c, 2.85, 0.5);
    appRow.rotation.y = Math.atan2(camera.position.x - apps.position.x, camera.position.z - apps.position.z);
    phones.forEach((ph, i) => {
      const off = i - 1, e = back(clamp01(pIn * 1.5 - i * 0.16));
      const float = RM ? 0 : Math.sin(time * 1.1 + i * 1.7) * 0.18;
      ph.position.set(off * 2.75, MathUtils.lerp(-5, 3.4 + float + (off === 0 ? 0.35 : 0), e), off === 0 ? 0.7 : 0);
      ph.rotation.set(0, -off * 0.16, 0);
      ph.scale.setScalar(Math.max(0.001, e * (off === 0 ? 1.18 : 1)));
    });
    appLight.intensity = pIn * 40;

    /* 4 — the AI orb and its night shift */
    const oIn = seg(c, 3.8, 0.5);
    const oOut = 1 - seg(c, 5.05, 0.35);
    orb.scale.setScalar(Math.max(0.001, back(oIn) * oOut));
    orb.rotation.y = time * 0.4; shell.rotation.x = time * 0.25; ring.rotation.z = time * 0.6;
    core.material.emissiveIntensity = 1.15 + Math.sin(time * 3) * 0.25;
    aiLight.intensity = oIn * oOut * 50;
    bubbles.forEach((b, i) => { const e = back(seg(c, 4.05 + i * 0.13, 0.12)) * oOut; b.scale.setScalar(Math.max(0.001, e)); b.lookAt(camera.position); });

    /* 5 — billboards, beams, and the crowd arrives */
    const aIn = seg(c, 4.8, 0.55);
    boards.forEach((b, i) => { const e = back(clamp01(aIn * 1.5 - i * 0.18)); b.position.y = MathUtils.lerp(-14, 0, e); });
    beams.forEach((bm, i) => { bm.material.opacity = 0.09 * clamp01(aIn * 2 - i * 0.3) * (1 - dawn * 0.7); bm.rotation.z = (i - 1) * -0.25 + Math.sin(time * 0.6 + i) * 0.12; });
    const crowdOn = clamp01((c - 4.9) * 1.2);
    for (let i = 0; i < CROWD; i++) {
      const sd = crowdSeed[i];
      const along = clamp01(crowdOn * sd.sp * 1.15 - sd.lag * 0.45);
      const uu = MathUtils.lerp(0.55, 0.985, along);
      trail.getPoint(uu, v3);
      const tg = trail.getTangent(uu);
      const side = sd.side * (1 - 0.5 * along);
      dummy.position.set(v3.x - tg.z * side, 1.0 + Math.abs(Math.sin(time * 8 + sd.ph)) * 0.08 * (along < 1 ? 1 : 0), v3.z + tg.x * side);
      const face = along >= 1 ? Math.atan2(hero.position.x - dummy.position.x, hero.position.z - dummy.position.z) : Math.atan2(tg.x, tg.z);
      dummy.rotation.set(0, face, 0);
      dummy.scale.setScalar(crowdOn > 0 ? 1 : 0.0001);
      dummy.updateMatrix(); crowdBody.setMatrixAt(i, dummy.matrix);
      dummy.position.y += 0.78; dummy.updateMatrix(); crowdHead.setMatrixAt(i, dummy.matrix);
    }
    crowdBody.instanceMatrix.needsUpdate = crowdHead.instanceMatrix.needsUpdate = true;

    /* 6 — summit: the mark glows, stars circle, confetti */
    const fIn = seg(c, 5.85, 0.6);
    tri.material.emissiveIntensity = 0.6 + fIn * 1.1;
    const mUp = ease(seg(c, 5.45, 0.55));
    mark.visible = mUp > 0.001; mark.position.y = MathUtils.lerp(-12, 15.2, mUp);
    stars.forEach((s, i) => {
      const e = back(clamp01(fIn * 1.6 - i * 0.12));
      const a = (i / 5) * Math.PI * 2 + time * 0.5;
      s.position.set(Math.sin(a) * 3.2, 9.4 + Math.sin(time * 2 + i) * 0.25, Math.cos(a) * 3.2);
      s.lookAt(camera.position.x, camera.position.y, camera.position.z); s.position.x += 0; s.rotateZ(Math.sin(time + i) * 0.2); s.scale.setScalar(Math.max(0.001, e * 0.7));
    });
    const cfOn = clamp01((c - 6.15) * 3);
    cfMat.opacity = cfOn * 0.9;
    if (cfOn > 0) {
      const arr = cfGeo.attributes.position.array, life = (time % 4) / 4;
      for (let i = 0; i < CF; i++) { const v = cfVel[i], tt = (life + i / CF) % 1; arr[i * 3] = v.x * tt * 4; arr[i * 3 + 1] = v.y * tt * 4 - 4.9 * tt * tt * 2; arr[i * 3 + 2] = v.z * tt * 4; }
      cfGeo.attributes.position.needsUpdate = true;
    }

    const tIn = back(seg(c, 6.25, 0.3)); top1.scale.setScalar(Math.max(0.001, tIn)); top1.lookAt(camera.position);

    /* fireflies drift */
    if (!RM) {
      const arr = ffGeo.attributes.position.array;
      for (let i = 0; i < FF; i++) arr[i * 3 + 1] += Math.sin(time * 0.8 + ffSeed[i]) * 0.004;
      ffGeo.attributes.position.needsUpdate = true;
    }
    ffMat.opacity = 0.85 * (1 - dawn * 0.75);
  }

  kick();
  addEventListener('pagehide', () => { visible = false; });
  addEventListener('pageshow', (e) => { if (e.persisted) { visible = true; kick(); } });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); lost = true; running = false;
    section.classList.remove('st-gl'); section.classList.add('st-nogl');
    const uiLoop = () => { shown += (target - shown) * (RM ? 1 : 0.12); setUI(shown); requestAnimationFrame(uiLoop); };
    uiLoop();
  });
}
