/* ============================================================
   ECHELON'36 — Cyberpunk city (Three.js)
   A procedural neon skyline rendered behind the whole page.
   The camera flies through the city as the visitor scrolls.
   Palette (locked): #050608 #0A1A2F #0F4C75 #00C8FF
                    #4DD8FF #D9DDE3 #C9A24A #FFFFFF
   ============================================================ */

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const HEX = {
  black: 0x050608, midnight: 0x0a1a2f, tech: 0x0f4c75, cyan: 0x00c8ff,
  neon: 0x4dd8ff, silver: 0xd9dde3, gold: 0xc9a24a, white: 0xffffff,
};
const CSS = {
  black: '#050608', midnight: '#0a1a2f', tech: '#0f4c75', cyan: '#00c8ff',
  neon: '#4dd8ff', silver: '#d9dde3', gold: '#c9a24a', white: '#ffffff',
};

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.getElementById('city');

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) {
    return false;
  }
}

if (canvas && !reduced && hasWebGL() && !document.body.classList.contains('plain-page')) {
  try {
    init();
  } catch (err) {
    console.warn('[city] WebGL scene could not start, using fallback.', err);
  }
}

function init() {
  /* ---------- helpers ---------- */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const isMobile = window.innerWidth < 760 || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);

  /* ---------- renderer ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.6));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(HEX.tech, 0.0026);

  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.5, 2400);

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(window.innerWidth, window.innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.62, 0.62, 0.3);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  /* ---------- sky dome ---------- */
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1000, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uBlack: { value: new THREE.Color(HEX.black) },
        uMid: { value: new THREE.Color(HEX.midnight) },
        uTech: { value: new THREE.Color(HEX.tech) },
        uCyan: { value: new THREE.Color(HEX.cyan) },
        uNeon: { value: new THREE.Color(HEX.neon) },
      },
      vertexShader: /* glsl */`
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */`
        precision highp float;
        varying vec3 vDir;
        uniform float uTime;
        uniform vec3 uBlack, uMid, uTech, uCyan, uNeon;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i), b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        float fbm(vec2 p) {
          float s = 0.0, a = 0.5;
          for (int i = 0; i < 5; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; }
          return s;
        }

        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;

          // deep black zenith -> midnight -> tech blue -> cyan horizon glow
          vec3 col = mix(uMid, uBlack, smoothstep(0.05, 0.72, h));
          col = mix(uTech, col, smoothstep(0.02, 0.3, h));
          float band = exp(-max(h, 0.0) * 13.0);
          col += uCyan * band * 0.3;
          col += uNeon * exp(-max(h, 0.0) * 30.0) * 0.16;

          // drifting clouds, lit from below by the city
          if (h > 0.01) {
            vec2 p = d.xz / (h + 0.28) * 1.35 + vec2(uTime * 0.008, uTime * 0.003);
            float c = fbm(p);
            float mask = smoothstep(0.42, 0.82, c) * smoothstep(0.02, 0.22, h) * (1.0 - smoothstep(0.55, 0.95, h));
            col += mix(uTech, uNeon, 0.35) * mask * 0.34;
            col += uCyan * mask * mask * 0.14;
          }

          // ground fade below the horizon (meets the fog colour, so no hard edge)
          col = mix(col, uTech, smoothstep(0.02, -0.03, h));
          col = mix(col, uMid, smoothstep(0.0, -0.22, h));

          gl_FragColor = vec4(col, 1.0);
        }`,
    })
  );
  sky.frustumCulled = false;
  scene.add(sky);

  /* ---------- stars ---------- */
  {
    const N = isMobile ? 500 : 1100;
    const r = mulberry32(77);
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const c = new THREE.Color();
    const picks = [HEX.white, HEX.white, HEX.white, HEX.neon, HEX.cyan, HEX.silver];
    for (let i = 0; i < N; i++) {
      const theta = r() * Math.PI * 2;
      const y = 0.06 + r() * 0.94;
      const rad = Math.sqrt(1 - y * y);
      pos[i * 3] = Math.cos(theta) * rad * 900;
      pos[i * 3 + 1] = y * 900;
      pos[i * 3 + 2] = Math.sin(theta) * rad * 900;
      c.setHex(picks[Math.floor(r() * picks.length)]);
      const b = 0.45 + r() * 0.55;
      col[i * 3] = c.r * b; col[i * 3 + 1] = c.g * b; col[i * 3 + 2] = c.b * b;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.PointsMaterial({
      size: 1.7, sizeAttenuation: true, vertexColors: true, transparent: true,
      opacity: 0.9, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, toneMapped: false,
    });
    scene.add(new THREE.Points(g, m));
  }

  /* ---------- moon (crescent + halo sprite) ---------- */
  {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    const g = cv.getContext('2d');
    const halo = g.createRadialGradient(128, 128, 34, 128, 128, 126);
    halo.addColorStop(0, 'rgba(77,216,255,0.42)');
    halo.addColorStop(0.45, 'rgba(0,200,255,0.14)');
    halo.addColorStop(1, 'rgba(0,200,255,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, 256, 256);

    g.fillStyle = CSS.silver;
    g.beginPath(); g.arc(122, 130, 58, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.arc(146, 110, 54, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'source-over';

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, transparent: true, depthWrite: false, fog: false, toneMapped: false,
    }));
    sprite.position.set(-340, 352, -440);
    sprite.scale.set(140, 140, 1);
    scene.add(sprite);
  }

  /* ---------- shared materials ---------- */
  const edgeMats = {
    cyan: new THREE.MeshBasicMaterial({ color: HEX.cyan, toneMapped: false }),
    neon: new THREE.MeshBasicMaterial({ color: HEX.neon, toneMapped: false }),
    white: new THREE.MeshBasicMaterial({ color: HEX.white, toneMapped: false }),
    gold: new THREE.MeshBasicMaterial({ color: HEX.gold, toneMapped: false }),
    tech: new THREE.MeshBasicMaterial({ color: HEX.tech, toneMapped: false }),
    dark: new THREE.MeshBasicMaterial({ color: HEX.midnight }),
  };
  const beaconGeo = new THREE.SphereGeometry(1.15, 8, 6);
  const beacons = [];

  /* ---------- window textures ---------- */
  function makeWindowTex(cols, rows, density, seed) {
    const r = mulberry32(seed);
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 256;
    const g = cv.getContext('2d');
    g.fillStyle = CSS.black;
    g.fillRect(0, 0, 128, 256);
    const cw = 128 / cols, ch = 256 / rows;
    const palette = [CSS.cyan, CSS.cyan, CSS.neon, CSS.neon, CSS.white, CSS.tech, CSS.tech, CSS.tech, CSS.gold];
    for (let row = 0; row < rows; row++) {
      const dark = r() < 0.17;
      for (let col = 0; col < cols; col++) {
        if (dark || r() > density) continue;
        g.globalAlpha = 0.32 + 0.68 * r();
        g.fillStyle = palette[Math.floor(r() * palette.length)];
        g.fillRect(
          Math.round(col * cw + cw * 0.2), Math.round(row * ch + ch * 0.22),
          Math.max(2, Math.round(cw * 0.6)), Math.max(2, Math.round(ch * 0.46))
        );
      }
    }
    g.globalAlpha = 1;
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }
  const winMats = [
    makeWindowTex(6, 14, 0.46, 11),
    makeWindowTex(8, 18, 0.34, 23),
    makeWindowTex(5, 12, 0.52, 37),
    makeWindowTex(7, 16, 0.3, 51),
  ].map((t) => new THREE.MeshBasicMaterial({ map: t }));

  /* ---------- city ---------- */
  const rng = mulberry32(2703);
  const cell = 26;
  const xMin = isMobile ? -6 : -9;
  const xMax = isMobile ? 6 : 9;
  const zMin = isMobile ? -19 : -22;
  const zMax = 5;
  const buildings = [];

  for (let gx = xMin; gx <= xMax; gx++) {
    for (let gz = zMin; gz <= zMax; gz++) {
      if (((gz % 5) + 5) % 5 === 0) continue; // cross avenues
      const x = gx * cell + (rng() - 0.5) * 7;
      const z = gz * cell + (rng() - 0.5) * 7;
      if (Math.abs(x) < 11) continue; // main avenue
      if (gz <= -14 && Math.abs(x) < 27) continue; // ECHELON plaza at the far end

      const dist = Math.hypot(x, (z + 110) * 1.15);
      const core = Math.exp(-Math.pow(dist / 150, 2));
      let h = 11 + 28 * rng() * rng() + core * (38 + 92 * rng());
      const far = Math.exp(-Math.pow((z + 430) / 120, 2)); // taller towers framing the far plaza
      h += far * (20 + 52 * rng());
      if (rng() < 0.08 && core > 0.35) h += 36 + 58 * rng();
      h = Math.min(h, isMobile ? 185 : 205);

      const w = 9 + rng() * 6 + (h > 100 ? 3.5 : 0);
      const d = 9 + rng() * 6 + (h > 100 ? 3.5 : 0);

      const geo = new THREE.BoxGeometry(w, h, d);
      const uv = geo.attributes.uv;
      const su = Math.max(1, Math.round(w / 8));
      const sv = Math.max(1, Math.round(h / 11));
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
      uv.needsUpdate = true;

      const mesh = new THREE.Mesh(geo, winMats[Math.floor(rng() * winMats.length)]);
      mesh.position.set(x, h / 2, z);
      scene.add(mesh);
      buildings.push({ x, z, w, d, h });
    }
  }

  /* ---------- hero towers: crowns, neon strips, spires, beacons ---------- */
  const towers = buildings.slice().sort((a, b) => b.h - a.h).slice(0, 14);
  towers.forEach((b, i) => {
    const top = b.h;
    const crownColor = i < 3 ? 'gold' : ['cyan', 'neon', 'white'][i % 3];

    const crown = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1, 0.7, b.d + 1), edgeMats[crownColor]);
    crown.position.set(b.x, top + 0.3, b.z);
    scene.add(crown);

    // vertical neon strips on the four corners
    const stripH = top * 0.8;
    const stripMat = edgeMats[['cyan', 'neon', 'white', 'cyan'][i % 4]];
    const stripGeo = new THREE.BoxGeometry(0.42, stripH, 0.42);
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
      const m = new THREE.Mesh(stripGeo, stripMat);
      m.position.set(b.x + sx * (b.w / 2 + 0.05), stripH / 2 + top * 0.06, b.z + sz * (b.d / 2 + 0.05));
      scene.add(m);
    });

    // mid-height light band on some towers
    if (i < 9 && i % 2 === 0) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.7, 0.55, b.d + 0.7), edgeMats[i % 4 === 0 ? 'neon' : 'gold']);
      band.position.set(b.x, top * (0.34 + 0.3 * rng()), b.z);
      scene.add(band);
    }

    if (i < 8) {
      const sh = 16 + rng() * 28;
      const spireMat = i < 3 ? edgeMats.gold : edgeMats.cyan;
      const spire = new THREE.Mesh(new THREE.BoxGeometry(0.55, sh, 0.55), spireMat);
      spire.position.set(b.x, top + sh / 2 + 0.4, b.z);
      scene.add(spire);

      const beacon = new THREE.Mesh(beaconGeo, i < 3 ? edgeMats.gold : edgeMats.cyan);
      beacon.position.set(b.x, top + sh + 1.4, b.z);
      scene.add(beacon);
      beacons.push({ mesh: beacon, phase: rng() * Math.PI * 2, speed: 1.4 + rng() * 1.8 });
    }
  });

  /* ---------- ground + road glow ---------- */
  {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g = cv.getContext('2d');
    g.fillStyle = CSS.black; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = CSS.tech; g.globalAlpha = 0.85; g.lineWidth = 2;
    g.strokeRect(1, 1, 126, 126);
    g.globalAlpha = 0.35; g.fillStyle = CSS.cyan;
    g.fillRect(62, 0, 4, 128); g.fillRect(0, 62, 128, 4);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(86, 86);
    tex.anisotropy = 4;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000), new THREE.MeshBasicMaterial({ map: tex }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    scene.add(ground);

    // main avenue light rails
    const railMat = new THREE.MeshBasicMaterial({ color: HEX.cyan, toneMapped: false, transparent: true, opacity: 0.6 });
    [-9.6, 9.6].forEach((x) => {
      const rail = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1200), railMat);
      rail.rotation.x = -Math.PI / 2;
      rail.position.set(x, 0.03, -250);
      scene.add(rail);
    });
    // cross avenue light rails
    const crossMat = new THREE.MeshBasicMaterial({ color: HEX.tech, toneMapped: false, transparent: true, opacity: 0.85 });
    [-390, -260, -130, 0, 130].forEach((z) => {
      const rail = new THREE.Mesh(new THREE.PlaneGeometry(1200, 0.6), crossMat);
      rail.rotation.x = -Math.PI / 2;
      rail.position.set(0, 0.03, z);
      scene.add(rail);
    });
  }

  /* ---------- traffic streaks (instanced) ---------- */
  const TRAFFIC = isMobile ? 120 : 260;
  const traffic = (() => {
    const geo = new THREE.BoxGeometry(0.5, 0.14, 3.4);
    const mat = new THREE.MeshBasicMaterial({ color: HEX.white, toneMapped: false });
    const mesh = new THREE.InstancedMesh(geo, mat, TRAFFIC);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    const r = mulberry32(909);
    const colorHex = [HEX.cyan, HEX.cyan, HEX.cyan, HEX.neon, HEX.neon, HEX.white, HEX.white, HEX.gold];
    const lanes = [];
    // main avenue, along Z
    [-8.4, -5.2, -1.9, 1.9, 5.2, 8.4].forEach((x) => {
      lanes.push({ axis: 'z', lane: x, dir: x > 0 ? -1 : 1 });
    });
    // cross avenues, along X
    [-390, -260, -130, 0, 130].forEach((z) => {
      lanes.push({ axis: 'x', lane: z - 2.6, dir: 1 });
      lanes.push({ axis: 'x', lane: z + 2.6, dir: -1 });
    });
    const items = [];
    for (let i = 0; i < TRAFFIC; i++) {
      const ln = lanes[Math.floor(r() * lanes.length)];
      const range = ln.axis === 'z' ? [-440, 160] : [-320, 320];
      items.push({
        axis: ln.axis,
        lane: ln.lane + (r() - 0.5) * 0.7,
        dir: ln.dir,
        pos: range[0] + r() * (range[1] - range[0]),
        min: range[0], max: range[1],
        speed: 16 + r() * 55,
        len: 2 + r() * 3.4,
        s: 1, // visibility factor (avenue streaks hide in ground-level shots)
        color: colorHex[Math.floor(r() * colorHex.length)],
      });
    }
    const c = new THREE.Color();
    items.forEach((it, i) => {
      c.setHex(it.color);
      mesh.setColorAt(i, c);
    });
    mesh.instanceColor.needsUpdate = true;
    scene.add(mesh);
    return { mesh, items };
  })();

  /* ---------- flying vehicles ---------- */
  const vehicles = [];
  {
    const r = mulberry32(4242);
    const bodyGeo = new THREE.BoxGeometry(3.4, 0.55, 1.25);
    const bodyMat = new THREE.MeshBasicMaterial({ color: HEX.midnight });
    const tailGeo = new THREE.BoxGeometry(0.22, 0.2, 1.1);
    const headGeo = new THREE.BoxGeometry(0.2, 0.16, 0.9);
    const bellyGeo = new THREE.BoxGeometry(1.6, 0.1, 0.42);
    const count = isMobile ? 10 : 18;
    for (let i = 0; i < count; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(bodyGeo, bodyMat));
      const tail = new THREE.Mesh(tailGeo, edgeMats[['cyan', 'neon', 'white'][i % 3]]);
      tail.position.x = -1.74;
      g.add(tail);
      const head = new THREE.Mesh(headGeo, edgeMats.white);
      head.position.x = 1.74;
      g.add(head);
      const belly = new THREE.Mesh(bellyGeo, edgeMats[i % 5 === 0 ? 'gold' : 'neon']);
      belly.position.y = -0.32;
      g.add(belly);

      const dir = r() < 0.5 ? 1 : -1;
      const v = {
        g, dir,
        x: -320 + r() * 640,
        y: 34 + r() * 62,
        z: -330 + r() * 380,
        speed: 22 + r() * 46,
        bob: r() * Math.PI * 2,
      };
      g.position.set(v.x, v.y, v.z);
      g.rotation.y = dir > 0 ? 0 : Math.PI;
      scene.add(g);
      vehicles.push(v);
    }
  }

  /* ---------- elevated monorail ---------- */
  const rail = (() => {
    // low, level track that runs far past the fog on both sides, so the ends never show
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1150, 34, -70),
      new THREE.Vector3(-340, 34, -70),
      new THREE.Vector3(340, 34, -70),
      new THREE.Vector3(1150, 34, -70),
    ]);
    const body = new THREE.Mesh(new THREE.TubeGeometry(curve, 160, 1.7, 6, false), edgeMats.dark);
    scene.add(body);
    const neon = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 160, 0.3, 5, false),
      new THREE.MeshBasicMaterial({ color: HEX.cyan, toneMapped: false, transparent: true, opacity: 0.45 })
    );
    neon.position.y = 2.1;
    scene.add(neon);

    const pods = [];
    const podGeo = new THREE.BoxGeometry(5.2, 1.2, 1.8);
    for (let i = 0; i < 7; i++) {
      const pod = new THREE.Mesh(podGeo, edgeMats[i % 3 === 0 ? 'white' : 'neon']);
      scene.add(pod);
      pods.push({ mesh: pod, t: i / 7, dir: i % 2 === 0 ? 1 : -1, yOff: 2.7 + (i % 2) * 1.1 });
    }
    return { curve, pods };
  })();

  /* ---------- holo rings around the tallest tower ---------- */
  const rings = [];
  {
    const t = towers[0];
    if (t) {
      const r1 = new THREE.Mesh(
        new THREE.TorusGeometry(34, 0.3, 6, 110),
        new THREE.MeshBasicMaterial({ color: HEX.cyan, toneMapped: false, transparent: true, opacity: 0.8 })
      );
      r1.position.set(t.x, t.h * 0.72, t.z);
      r1.rotation.x = Math.PI / 2.25;
      scene.add(r1);
      rings.push({ mesh: r1, speedX: 0.16, speedY: 0.1 });

      const r2 = new THREE.Mesh(
        new THREE.TorusGeometry(25, 0.24, 6, 90),
        new THREE.MeshBasicMaterial({ color: HEX.gold, toneMapped: false, transparent: true, opacity: 0.7 })
      );
      r2.position.set(t.x, t.h * 0.78, t.z);
      r2.rotation.x = Math.PI / 2.6; r2.rotation.z = 0.5;
      scene.add(r2);
      rings.push({ mesh: r2, speedX: -0.22, speedY: 0.14 });
    }
  }

  /* ============================================================
     HERO CAR — the camera trails this car along the avenue
     ============================================================ */
  const basic = (hex, opts) => new THREE.MeshBasicMaterial({ color: hex, toneMapped: false, ...(opts || {}) });
  const additive = (hex, opacity) => new THREE.MeshBasicMaterial({
    color: hex, toneMapped: false, transparent: true, opacity, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const box = (parent, w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x || 0, y || 0, z || 0);
    parent.add(m);
    return m;
  };
  const makeGlowTex = (inner, mid) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    grd.addColorStop(0, inner); grd.addColorStop(0.45, mid); grd.addColorStop(1, 'rgba(0,200,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const HERO = { x: 3.6, z: 104, minZ: -352, maxZ: 104 };

  function makeCar(accent) {
    const g = new THREE.Group();
    const shell = basic(HEX.midnight), tech = basic(HEX.tech), dark = basic(HEX.black), glass = basic(0x0b2238);
    const acc = edgeMats[accent] || edgeMats.cyan;

    // low, wide body + wedge nose and tail
    box(g, 2.4, 0.42, 5.4, shell, 0, 0.62, 0);
    box(g, 2.5, 0.16, 5.0, tech, 0, 0.44, 0);
    const nose = box(g, 2.2, 0.3, 1.3, shell, 0, 0.78, -2.5); nose.rotation.x = -0.14;
    const tail = box(g, 2.24, 0.34, 1.0, shell, 0, 0.86, 2.35); tail.rotation.x = 0.12;

    // glasshouse
    box(g, 1.86, 0.5, 2.2, glass, 0, 1.16, 0.1);
    box(g, 2.02, 0.08, 2.0, shell, 0, 1.44, 0.15);
    box(g, 1.2, 0.05, 0.07, acc, 0, 1.5, 0.15);

    // side skirts and neon strips
    [-1.24, 1.24].forEach((x) => {
      box(g, 0.06, 0.12, 4.9, acc, x, 0.86, 0);
      box(g, 0.05, 0.06, 2.4, edgeMats.cyan, x, 0.26, 0);
    });

    // full-width rear light bar, headlights
    box(g, 2.16, 0.1, 0.08, edgeMats.gold, 0, 0.96, 2.92);
    box(g, 2.28, 0.05, 0.06, acc, 0, 0.86, 2.93);
    [-0.74, 0.74].forEach((x) => {
      box(g, 0.52, 0.12, 0.08, edgeMats.white, x, 0.74, -3.1);
      box(g, 0.56, 0.06, 0.06, acc, x, 0.66, -3.11);
    });

    // rear wing
    box(g, 2.2, 0.07, 0.48, shell, 0, 1.26, 2.72);
    [-0.86, 0.86].forEach((x) => box(g, 0.08, 0.34, 0.1, shell, x, 1.06, 2.72));
    box(g, 2.24, 0.045, 0.08, acc, 0, 1.3, 2.94);

    // exhausts, splitter and diffuser
    [-0.5, -0.32, 0.32, 0.5].forEach((x) => box(g, 0.09, 0.09, 0.12, dark, x, 0.5, 2.98));
    box(g, 2.3, 0.06, 0.34, dark, 0, 0.36, -3.0);
    box(g, 2.0, 0.16, 0.2, dark, 0, 0.4, 2.96);

    const wheels = [];
    const wheelGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.34, 18); wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.36, 14); rimGeo.rotateZ(Math.PI / 2);
    const spokeGeo = new THREE.BoxGeometry(0.37, 0.07, 0.46);
    [[-1.16, -1.78], [1.16, -1.78], [-1.16, 1.74], [1.16, 1.74]].forEach(([x, z]) => {
      const w = new THREE.Mesh(wheelGeo, dark); w.position.set(x, 0.44, z); g.add(w);
      const rim = new THREE.Mesh(rimGeo, acc); w.add(rim);
      for (let s = 0; s < 3; s++) {
        const sp = new THREE.Mesh(spokeGeo, dark); sp.rotation.x = (s / 3) * Math.PI; rim.add(sp);
      }
      wheels.push(w);
    });

    const under = new THREE.Mesh(
      new THREE.PlaneGeometry(6.0, 9.0),
      new THREE.MeshBasicMaterial({ map: makeGlowTex('rgba(0,200,255,0.7)', 'rgba(0,200,255,0.2)'), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    );
    under.rotation.x = -Math.PI / 2; under.position.y = 0.06; g.add(under);

    // scissor door on the camera side
    const doorPivot = new THREE.Group();
    doorPivot.position.set(1.19, 1.16, -0.9);
    box(doorPivot, 0.09, 0.62, 1.35, tech, 0, -0.05, 0.62);
    box(doorPivot, 0.11, 0.07, 1.2, acc, 0, 0.18, 0.62);
    g.add(doorPivot);

    g.position.set(HERO.x, 0, HERO.z);
    scene.add(g);
    return { g, wheels, doorPivot };
  }
  const heroCar = makeCar('cyan');

  // rival race cars
  const rivals = [-3.4, -6.8, 0.2, 6.4].map((lane, i) => {
    const car = makeCar(['gold', 'silver', 'cyan', 'neon'][i]);
    return Object.assign(car, { lane, idx: i });
  });

  // finish line and city entry gates
  function makeGate(color) {
    const g = new THREE.Group();
    const m = basic(color), add = additive(color, 0.42);
    const postGeo = new THREE.BoxGeometry(0.8, 12, 0.8);
    [-10.5, 10.5].forEach((x) => {
      const p = new THREE.Mesh(postGeo, m); p.position.set(x, 6, 0); g.add(p);
    });
    const top = new THREE.Mesh(new THREE.BoxGeometry(22, 1.0, 0.9), m); top.position.set(0, 12, 0); g.add(top);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(20.4, 10.6), add); glow.position.set(0, 6, 0); g.add(glow);
    for (let i = 0; i < 6; i++) box(g, 3.0, 0.5, 0.2, add, -8 + i * 3.2, 12.9, 0);
    scene.add(g);
    return g;
  }
  const finishGate = makeGate(HEX.gold);
  const entryGate = makeGate(HEX.cyan);

  /* ============================================================
     PEOPLE — simple stylised figures built from boxes
     ============================================================ */
  function makePerson() {
    const g = new THREE.Group();
    const jacket = basic(HEX.tech), pants = basic(HEX.midnight), skin = basic(HEX.silver);
    box(g, 0.54, 0.22, 0.3, pants, 0, 0.92, 0);
    const torso = box(g, 0.62, 0.78, 0.32, jacket, 0, 1.38, 0);
    box(g, 0.1, 0.62, 0.02, edgeMats.cyan, 0.15, 1.4, 0.17);
    box(g, 0.12, 0.58, 0.03, edgeMats.neon, 0, 1.42, -0.17); // glowing spine strip
    box(g, 0.66, 0.07, 0.34, edgeMats.neon, 0, 1.02, 0);
    box(g, 0.14, 0.12, 0.14, skin, 0, 1.82, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), skin); head.position.set(0, 2.0, 0); g.add(head);
    box(g, 0.42, 0.14, 0.42, pants, 0, 2.13, -0.01);
    box(g, 0.34, 0.075, 0.06, edgeMats.cyan, 0, 2.02, 0.18);

    const limb = (x, y, w, h, mat) => {
      const p = new THREE.Group(); p.position.set(x, y, 0); g.add(p);
      box(p, w, h, w * 1.05, mat, 0, -h / 2, 0);
      return p;
    };
    const legL = limb(-0.15, 0.86, 0.22, 0.84, pants);
    const legR = limb(0.15, 0.86, 0.22, 0.84, pants);
    [legL, legR].forEach((leg) => {
      box(leg, 0.24, 0.12, 0.4, edgeMats.white, 0, -0.8, 0.07);
      box(leg, 0.26, 0.035, 0.42, edgeMats.cyan, 0, -0.87, 0.07);
    });
    const armL = limb(-0.4, 1.68, 0.16, 0.7, jacket);
    const armR = limb(0.4, 1.68, 0.16, 0.7, jacket);
    [armL, armR].forEach((arm) => {
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), skin); hand.position.y = -0.73; arm.add(hand);
      box(arm, 0.18, 0.06, 0.19, edgeMats.cyan, 0, -0.4, 0);
    });
    return { g, legL, legR, armL, armR, torso, head };
  }

  function poseWalk(person, phase, amt) {
    const s = Math.sin(phase);
    person.legL.rotation.x = s * 0.62 * amt;
    person.legR.rotation.x = -s * 0.62 * amt;
    person.armL.rotation.x = -s * 0.45 * amt;
    person.armR.rotation.x = s * 0.45 * amt;
    person.armR.rotation.z = 0;
  }

  /* ============================================================
     DOMAIN SHOWCASE — the car stops, a person steps out and
     performs a domain action as a hologram
     ============================================================ */
  const SHOW = { x: HERO.x, z: -30 };
  const P_HIDE = new THREE.Vector3(SHOW.x + 1.5, 0, SHOW.z - 0.1);
  const P_MID = new THREE.Vector3(SHOW.x + 2.2, 0, SHOW.z - 3.3);
  const P_STAND = new THREE.Vector3(SHOW.x + 2.0, 0, SHOW.z - 5.6);
  const HOLO = new THREE.Vector3(SHOW.x + 2.9, 3.3, SHOW.z - 5.8);
  const FACE_CAM = 0.22;

  const heroPerson = makePerson();
  heroPerson.g.visible = false;
  scene.add(heroPerson.g);
  const holoGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTex('rgba(0,200,255,0.5)', 'rgba(0,200,255,0.14)'),
    transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  holoGlow.position.copy(HOLO); holoGlow.scale.set(7.5, 7.5, 1); holoGlow.visible = false;
  scene.add(holoGlow);

  function actionCommunication() {
    const g = new THREE.Group();
    const rings = [];
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 6, 56), additive(HEX.cyan, 0.9));
      ring.rotation.set(0.14, FACE_CAM, 0);
      g.add(ring); rings.push(ring);
    }
    const packets = [];
    for (let i = 0; i < 3; i++) {
      const pk = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), basic(i === 1 ? HEX.gold : HEX.white));
      g.add(pk); packets.push(pk);
    }
    const bars = [];
    for (let i = 0; i < 5; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1, 0.14), basic(i < 2 ? HEX.white : HEX.cyan));
      bar.position.set(-0.72 + i * 0.36, -1.05, 0);
      g.add(bar); bars.push(bar);
    }
    box(g, 0.3, 0.5, 0.12, basic(HEX.silver), 0.5, -1.3, 0.5);
    box(g, 0.2, 0.16, 0.14, edgeMats.cyan, 0.5, -1.14, 0.52);
    return {
      group: g,
      update(t) {
        for (let i = 0; i < rings.length; i++) {
          const p = (t * 0.55 + i / rings.length) % 1;
          rings[i].scale.setScalar(0.35 + p * 2.6);
          rings[i].position.y = 0.1 + p * 0.7;
          rings[i].material.opacity = (1 - p) * 0.95;
        }
        for (let i = 0; i < packets.length; i++) {
          const a = t * 1.3 + i * 2.1;
          packets[i].position.set(Math.cos(a) * (1.5 + i * 0.35), 0.35 + Math.sin(a * 1.7 + i) * 0.75, Math.sin(a) * 0.6);
          packets[i].rotation.set(a, a * 0.7, 0);
        }
        for (let i = 0; i < bars.length; i++) {
          const h = 0.25 + Math.abs(Math.sin(t * 3.4 + i * 0.9)) * 1.1;
          bars[i].scale.y = h; bars[i].position.y = -1.05 + h / 2;
        }
      },
    };
  }

  function actionVlsi() {
    const g = new THREE.Group();
    const chip = new THREE.Group(); g.add(chip);
    box(chip, 2.1, 0.16, 2.1, basic(HEX.midnight), 0, 0, 0);
    box(chip, 2.24, 0.05, 0.05, edgeMats.cyan, 0, 0.1, 1.07);
    box(chip, 2.24, 0.05, 0.05, edgeMats.cyan, 0, 0.1, -1.07);
    box(chip, 0.05, 0.05, 2.24, edgeMats.cyan, 1.07, 0.1, 0);
    box(chip, 0.05, 0.05, 2.24, edgeMats.cyan, -1.07, 0.1, 0);
    box(chip, 0.95, 0.22, 0.95, basic(HEX.tech), 0, 0.08, 0);
    const core = box(chip, 0.45, 0.26, 0.45, edgeMats.white, 0, 0.09, 0);
    for (let i = 0; i < 7; i++) {
      const o = -0.84 + i * 0.28;
      box(chip, 0.4, 0.1, 0.12, edgeMats.gold, 1.18, 0, o);
      box(chip, 0.4, 0.1, 0.12, edgeMats.gold, -1.18, 0, o);
      box(chip, 0.12, 0.1, 0.4, edgeMats.gold, o, 0, 1.18);
      box(chip, 0.12, 0.1, 0.4, edgeMats.gold, o, 0, -1.18);
    }
    const frames = [];
    for (let i = 0; i < 2; i++) {
      const fr = new THREE.Group();
      [[0, 1.4, 3.0, 0.05], [0, -1.4, 3.0, 0.05], [1.5, 0, 0.05, 2.8], [-1.5, 0, 0.05, 2.8]].forEach(([x, y, w, h]) => {
        box(fr, w, h, 0.05, additive(HEX.cyan, 0.85), x, y, 0);
      });
      fr.rotation.y = FACE_CAM;
      g.add(fr); frames.push(fr);
    }
    return {
      group: g,
      update(t) {
        chip.rotation.set(-1.15, 0, t * 0.55);
        chip.position.y = Math.sin(t * 1.6) * 0.12;
        core.scale.setScalar(1 + 0.18 * Math.sin(t * 5));
        for (let i = 0; i < frames.length; i++) {
          const p = (t * 0.5 + i / frames.length) % 1;
          frames[i].scale.setScalar(0.75 + p * 1.5);
          frames[i].children.forEach((m) => { m.material.opacity = (1 - p) * 0.8; });
        }
      },
    };
  }

  function actionDefence() {
    const g = new THREE.Group();
    const drone = new THREE.Group(); g.add(drone);
    box(drone, 0.8, 0.24, 0.8, basic(HEX.midnight), 0, 0, 0);
    box(drone, 0.34, 0.16, 0.34, basic(HEX.tech), 0, 0.18, 0);
    box(drone, 0.5, 0.06, 0.5, edgeMats.cyan, 0, 0.28, 0);
    const rotors = [];
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
      const arm = box(drone, 0.9, 0.07, 0.09, basic(HEX.tech), sx * 0.5, 0.02, sz * 0.5);
      arm.rotation.y = sx * sz > 0 ? -Math.PI / 4 : Math.PI / 4;
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.03, 18), additive(HEX.cyan, 0.4));
      disc.position.set(sx * 0.85, 0.1, sz * 0.85); drone.add(disc);
      const blade = box(drone, 0.95, 0.025, 0.07, edgeMats.white, sx * 0.85, 0.13, sz * 0.85);
      rotors.push(blade);
    });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), edgeMats.gold); lamp.position.set(0, 0.38, 0); drone.add(lamp);

    const beamGeo = new THREE.ConeGeometry(1.15, 3.3, 22, 1, true); beamGeo.translate(0, -1.65, 0);
    const beam = new THREE.Mesh(beamGeo, additive(HEX.cyan, 0.16)); g.add(beam);

    const rings = [];
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.04, 6, 56), additive(HEX.neon, 0.8));
      ring.rotation.x = Math.PI / 2; ring.position.y = -3.22; g.add(ring); rings.push(ring);
    }
    return {
      group: g,
      update(t) {
        drone.position.set(Math.cos(t * 0.9) * 0.95, 0.7 + Math.sin(t * 2.1) * 0.2, Math.sin(t * 0.9) * 0.7);
        drone.rotation.y = Math.sin(t * 0.6) * 0.25;
        beam.position.copy(drone.position);
        beam.rotation.set(0.1, 0, 0.22 + Math.sin(t * 0.9) * 0.08);
        beam.material.opacity = 0.12 + 0.08 * Math.sin(t * 6);
        rotors.forEach((b, i) => { b.rotation.y = t * 34 * (i % 2 ? 1 : -1); });
        lamp.material = Math.sin(t * 8) > 0 ? edgeMats.gold : edgeMats.white;
        for (let i = 0; i < rings.length; i++) {
          const p = (t * 0.45 + i / rings.length) % 1;
          rings[i].scale.setScalar(0.5 + p * 3.4);
          rings[i].material.opacity = (1 - p) * 0.75;
        }
      },
    };
  }

  function actionAi() {
    const g = new THREE.Group();
    const net = new THREE.Group(); net.rotation.y = FACE_CAM; g.add(net);
    const layers = [[-1.3, 3], [0, 4], [1.3, 3]];
    const nodes = [];
    const nodeMats = [basic(HEX.cyan), basic(HEX.white), basic(HEX.gold)];
    layers.forEach(([lx, n], li) => {
      const arr = [];
      for (let j = 0; j < n; j++) {
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), nodeMats[li]);
        m.position.set(lx, (j - (n - 1) / 2) * 0.72, 0);
        net.add(m); arr.push(m);
      }
      nodes.push(arr);
    });
    const edges = [];
    for (let li = 0; li < layers.length - 1; li++) {
      nodes[li].forEach((a) => nodes[li + 1].forEach((b) => edges.push([a.position, b.position])));
    }
    const linePos = new Float32Array(edges.length * 6);
    edges.forEach(([a, b], i) => { linePos.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6); });
    const lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
    net.add(new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: HEX.cyan, transparent: true, opacity: 0.45, toneMapped: false })));
    const shell = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(2.15, 0)), new THREE.LineBasicMaterial({ color: HEX.neon, transparent: true, opacity: 0.35, toneMapped: false }));
    net.add(shell);
    const pulses = [];
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), basic(i % 2 ? HEX.gold : HEX.white));
      net.add(p); pulses.push(p);
    }
    return {
      group: g,
      update(t) {
        shell.rotation.y = t * 0.35; shell.rotation.x = t * 0.2;
        for (let i = 0; i < pulses.length; i++) {
          const cyc = t * 0.85 + i * 0.37;
          const e = edges[Math.floor(cyc * 3 + i * 5) % edges.length];
          const p = cyc % 1;
          pulses[i].position.set(lerp(e[0].x, e[1].x, p), lerp(e[0].y, e[1].y, p), lerp(e[0].z, e[1].z, p));
        }
        nodes.forEach((arr, li) => arr.forEach((n, j) => n.scale.setScalar(1 + 0.25 * Math.sin(t * 3 + li + j))));
      },
    };
  }

  function actionHealthcare() {
    const g = new THREE.Group();
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
    const c = cv.getContext('2d');
    c.strokeStyle = CSS.cyan; c.lineWidth = 5; c.lineJoin = 'round'; c.shadowColor = CSS.cyan; c.shadowBlur = 12;
    c.beginPath();
    for (let x = 0; x <= 512; x += 4) {
      const u = (x % 256) / 256;
      let y = 64;
      if (u >= 0.24 && u < 0.32) y = 64 - (u - 0.24) / 0.08 * 12;
      else if (u >= 0.32 && u < 0.38) y = 52 + (u - 0.32) / 0.06 * 12;
      else if (u >= 0.38 && u < 0.44) y = 64 - (u - 0.38) / 0.06 * 52;
      else if (u >= 0.44 && u < 0.50) y = 12 + (u - 0.44) / 0.06 * 70;
      else if (u >= 0.50 && u < 0.56) y = 82 - (u - 0.50) / 0.06 * 30;
      else if (u >= 0.56 && u < 0.62) y = 52 + (u - 0.56) / 0.06 * 12;
      else if (u >= 0.70 && u < 0.86) y = 64 - Math.sin((u - 0.70) / 0.16 * Math.PI) * 10;
      c.lineTo(x, y);
    }
    c.stroke();
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    const ecgMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
    const ecg = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), ecgMat);
    ecg.position.set(0, 1.0, 0); ecg.rotation.y = FACE_CAM; g.add(ecg);

    const cross = new THREE.Group(); g.add(cross);
    box(cross, 1.15, 0.36, 0.14, edgeMats.white, 0, 0, 0);
    box(cross, 0.36, 1.15, 0.14, edgeMats.white, 0, 0, 0);
    box(cross, 1.3, 0.06, 0.06, edgeMats.cyan, 0, 0.62, 0.05);
    box(cross, 1.3, 0.06, 0.06, edgeMats.cyan, 0, -0.62, 0.05);

    const rings = [];
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.04, 6, 56), additive(HEX.neon, 0.85));
      ring.rotation.y = FACE_CAM; ring.position.y = -0.1; g.add(ring); rings.push(ring);
    }
    return {
      group: g,
      update(t) {
        tex.offset.x = (t * 0.22) % 1;
        cross.rotation.y = Math.sin(t * 1.1) * 0.45;
        cross.scale.setScalar(1 + 0.07 * Math.sin(t * 5.2));
        for (let i = 0; i < rings.length; i++) {
          const p = (t * 0.9 + i / rings.length) % 1;
          rings[i].scale.setScalar(0.45 + p * 2.4);
          rings[i].material.opacity = (1 - p) * 0.85;
        }
      },
    };
  }

  function actionRobotics() {
    const g = new THREE.Group(); g.rotation.y = FACE_CAM;
    const base = new THREE.Group(); g.add(base);
    box(base, 1.7, 0.3, 1.7, basic(HEX.midnight), 0, -1.3, 0);
    box(base, 1.9, 0.12, 1.9, edgeMats.cyan, 0, -1.44, 0);
    const arm1 = new THREE.Group(); arm1.position.set(0, -1.12, 0); g.add(arm1);
    box(arm1, 0.34, 1.2, 0.34, basic(HEX.tech), 0, 0.6, 0);
    const arm2 = new THREE.Group(); arm2.position.set(0, 1.15, 0); arm1.add(arm2);
    box(arm2, 0.28, 1.05, 0.28, basic(HEX.silver), 0, 0.5, 0);
    const claw = new THREE.Group(); claw.position.set(0, 1.05, 0); arm2.add(claw);
    box(claw, 0.52, 0.16, 0.32, edgeMats.gold, 0, 0, 0);
    [-0.24, 0.24].forEach((x) => {
      const f = box(claw, 0.1, 0.44, 0.12, edgeMats.cyan, x, -0.22, 0);
      f.rotation.z = x * -1.2;
    });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), basic(HEX.gold));
    orb.position.set(0, -0.7, 0); claw.add(orb);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.04, 6, 56), additive(HEX.cyan, 0.8));
    ring.rotation.x = Math.PI / 2; ring.position.y = -1.4; g.add(ring);
    return {
      group: g,
      update(t) {
        arm1.rotation.z = Math.sin(t * 0.8) * 0.35;
        arm2.rotation.z = -0.7 + Math.sin(t * 1.1 + 0.6) * 0.55;
        claw.rotation.y = t * 1.4;
        orb.scale.setScalar(1 + 0.25 * Math.sin(t * 6));
        ring.rotation.z = t * 0.5;
      },
    };
  }

  function actionEnergy() {
    const g = new THREE.Group(); g.rotation.y = FACE_CAM;
    const batt = new THREE.Group(); g.add(batt);
    box(batt, 1.0, 1.7, 0.34, basic(HEX.midnight), 0, 0, 0);
    box(batt, 1.12, 0.12, 0.4, edgeMats.cyan, 0, 0.9, 0);
    box(batt, 1.12, 0.12, 0.4, edgeMats.cyan, 0, -0.9, 0);
    box(batt, 0.12, 1.7, 0.4, edgeMats.cyan, 0.56, 0, 0);
    box(batt, 0.12, 1.7, 0.4, edgeMats.cyan, -0.56, 0, 0);
    box(batt, 0.4, 0.16, 0.3, edgeMats.gold, 0, 1.0, 0);
    const bars = [];
    for (let i = 0; i < 4; i++) {
      bars.push(box(batt, 0.72, 0.22, 0.12, i < 3 ? edgeMats.gold : edgeMats.cyan, 0, -0.52 + i * 0.36, 0.2));
    }
    const bolt = new THREE.Group(); g.add(bolt);
    [[0, 1.5, 0.5, 0.28], [0.2, 0.9, -0.4, 0.24], [0, 0.2, 0.45, 0.2]].forEach(([x, y, r, w]) => {
      const b = box(bolt, w, 0.7, 0.12, edgeMats.gold, x, y + 1.3, 0.1);
      b.rotation.z = r;
    });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.05, 6, 56), additive(HEX.gold, 0.9));
    halo.position.y = 0.2; g.add(halo);
    return {
      group: g,
      update(t) {
        batt.rotation.y = Math.sin(t * 1.2) * 0.4;
        bars.forEach((b, i) => { b.scale.x = 0.7 + 0.3 * Math.max(0, Math.sin(t * 3 - i * 0.9)); });
        bolt.position.y = 0.4 + Math.sin(t * 5) * 0.08;
        bolt.rotation.y = t * 0.8;
        halo.rotation.z = t * 0.7;
        halo.scale.setScalar(1 + 0.06 * Math.sin(t * 4));
      },
    };
  }

  const ACTIONS = {
    communication: actionCommunication(),
    vlsi: actionVlsi(),
    defence: actionDefence(),
    ai: actionAi(),
    healthcare: actionHealthcare(),
    robotics: actionRobotics(),
    energy: actionEnergy(),
  };
  for (const k in ACTIONS) {
    ACTIONS[k].group.position.copy(HOLO);
    ACTIONS[k].group.visible = false;
    scene.add(ACTIONS[k].group);
  }

  // glowing domain card thrown from the character toward the camera
  const throwCard = new THREE.Group();
  {
    const cardMat = new THREE.MeshBasicMaterial({ color: HEX.gold, transparent: true, opacity: 0.95, side: THREE.DoubleSide, toneMapped: false });
    const innerMat = new THREE.MeshBasicMaterial({ color: HEX.midnight, side: THREE.DoubleSide });
    throwCard.add(new THREE.Mesh(new THREE.PlaneGeometry(0.82, 1.18), cardMat));
    const inner = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.96), innerMat);
    inner.position.z = 0.01; throwCard.add(inner);
    const mark = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.34, 28), additive(HEX.cyan, 0.95));
    mark.position.z = 0.02; throwCard.add(mark);
    throwCard.visible = false;
    scene.add(throwCard);
  }

  const showcase = { active: false, slug: null, t: 0, out: false };
  window.addEventListener('echelon:showcase', (e) => {
    const d = e.detail || {};
    if (d.open && d.slug && ACTIONS[d.slug]) {
      if (!showcase.active) {
        showcase.t = 0; showcase.out = false;
        heroPerson.g.visible = false;
        heroPerson.g.position.copy(P_HIDE);
        heroPerson.g.rotation.y = Math.PI / 2;
        heroCar.g.position.set(SHOW.x, 0, SHOW.z);
        heroCar.doorPivot.rotation.x = 0;
      }
      showcase.active = true;
      showcase.slug = d.slug;
    } else {
      showcase.active = false;
      showcase.out = false;
      showcase.slug = null;
      heroPerson.g.visible = false;
      for (const k in ACTIONS) ACTIONS[k].group.visible = false;
      holoGlow.visible = false;
      throwCard.visible = false;
    }
  });

  const showPos = new THREE.Vector3(), showTgt = new THREE.Vector3();
  const tmpV = new THREE.Vector3();

  function updateShowcase(dt, t) {
    showcase.t += dt;
    const st = showcase.t;
    const P = heroPerson.g;
    heroCar.g.position.set(SHOW.x, 0, SHOW.z);

    if (!showcase.out) {
      heroCar.doorPivot.rotation.x = -1.12 * smooth(clamp(st / 0.55, 0, 1));
      if (st > 0.4) {
        P.visible = true;
        let walking = true;
        if (st < 1.45) {
          // step out of the door and round the nose of the car
          P.position.lerpVectors(P_HIDE, P_MID, smooth(clamp((st - 0.4) / 1.05, 0, 1)));
          P.rotation.y = lerp(1.9, 3.05, smooth(clamp((st - 0.4) / 0.5, 0, 1)));
        } else if (st < 2.7) {
          P.position.lerpVectors(P_MID, P_STAND, smooth(clamp((st - 1.45) / 1.25, 0, 1)));
          P.rotation.y = lerp(3.05, FACE_CAM, smooth(clamp((st - 1.95) / 0.75, 0, 1)));
        } else {
          P.position.copy(P_STAND);
          P.rotation.y = FACE_CAM;
          showcase.out = true;
          walking = false;
        }
        const phase = st * 9;
        poseWalk(heroPerson, phase, walking ? 1 : 0);
        P.position.y = walking ? Math.abs(Math.cos(phase)) * 0.05 : 0;
        if (showcase.out) {
          heroPerson.armR.rotation.x = -2.3;
          heroPerson.armR.rotation.z = -0.25;
        }
      }
    } else {
      P.visible = true;
      P.position.copy(P_STAND);
      P.rotation.y = FACE_CAM;
      poseWalk(heroPerson, 0, 0);
      heroPerson.armR.rotation.x = -2.3 + Math.sin(t * 1.7) * 0.07;
      heroPerson.armR.rotation.z = -0.25;
      heroPerson.armL.rotation.x = Math.sin(t * 1.3) * 0.06;
      heroPerson.torso.rotation.y = Math.sin(t * 0.9) * 0.05;
      heroCar.doorPivot.rotation.x = -1.12;
    }

    const act = showcase.out ? ACTIONS[showcase.slug] : null;
    for (const k in ACTIONS) ACTIONS[k].group.visible = (ACTIONS[k] === act);
    holoGlow.visible = !!act;
    if (act) {
      const at = Math.max(0, st - 2.7);
      const grow = smooth(clamp(at / 0.55, 0, 1));
      act.group.scale.setScalar(0.001 + grow);
      act.update(at, t);
      holoGlow.material.opacity = 0.35 + 0.15 * Math.sin(t * 2.4) + grow * 0.15;
    }

    // card throw: the character flicks a domain card toward the camera
    if (showcase.out) {
      const ct = clamp((st - 2.85) / 0.85, 0, 1);
      if (ct > 0 && ct < 1) {
        throwCard.visible = true;
        const fx = P_STAND.x + 0.45, fy = P_STAND.y + 1.7, fz = P_STAND.z + 0.6;
        throwCard.position.set(lerp(fx, camera.position.x, ct), lerp(fy, camera.position.y, ct), lerp(fz, camera.position.z, ct));
        throwCard.lookAt(camera.position);
        throwCard.rotateZ(ct * 6.5);
        throwCard.scale.setScalar(0.45 + ct * 2.2);
      } else {
        throwCard.visible = false;
      }
    } else {
      throwCard.visible = false;
    }

    // showcase camera: from the right side of the avenue, looking down the road.
    // The car, the person and the hologram sit on the left; the city stays behind.
    const aspect = camera.aspect;
    const pull = clamp(1.62 - aspect * 0.38, 1.0, 1.55);
    const G = tmpV.set(SHOW.x + 1.7, 2.5, SHOW.z - 3.3); // centre of car + person + hologram
    const ox = 3.2, oy = 0.9, oz = 12.5;                 // camera offset from G (right, up, behind)
    showPos.set(
      G.x + ox * pull,
      G.y + oy + Math.sin(t * 0.5) * 0.1,
      G.z + oz * pull
    );
    // push the look-at point right so the group sits at about a third of the screen
    const dist = Math.hypot(ox, oy, oz) * pull;
    const shift = 0.42 * 0.887 * dist * clamp((aspect - 0.75) / 0.85, 0, 1);
    const rl = Math.hypot(oz, ox);
    showTgt.set(G.x + (oz / rl) * shift, G.y - 0.05, G.z - (ox / rl) * shift);
  }

  /* ---------- scroll-driven shots (one per page section) ----------
     hero: top view from a rooftop · about: front row street view ·
     domains: road view chasing the car · timeline: side race shot ·
     prizes: finish line · sponsors: top view of the city ·
     faq: another building · end: car at the city entry gate. */
  const SHOTS = {
    top: (z) => ({ pos: [HERO.x - 22, 86, z + 92], tgt: [0, 14, z - 80] }),
    about: (z) => ({ pos: [-25, 10, z + 34], tgt: [2, 12, z - 55] }),
    domains: (z) => ({ pos: [HERO.x, 4.6, z + 15], tgt: [HERO.x, 3.2, z - 32] }),
    timeline: (z) => ({ pos: [-16, 4.0, z + 6], tgt: [2.4, 3.4, z - 6] }),
    prizes: (z) => ({ pos: [9.5, 4.2, z - 28], tgt: [HERO.x, 3.4, z] }),
    sponsors: (z) => ({ pos: [0, 178, z + 26], tgt: [0, 0, z - 60] }),
    faq: (z) => ({ pos: [-28, 32, z + 22], tgt: [26, 66, z - 78] }),
    contact: (z) => ({ pos: [HERO.x - 7.5, 2.6, z - 14], tgt: [HERO.x, 2.4, z] }),
  };
  const TRACK_IDS = ['top', 'about', 'domains', 'timeline', 'prizes', 'sponsors', 'faq', 'contact'];
  const TRACK_SECTIONS = ['top', 'about', 'domains', 'timeline', 'prizes', 'sponsors', 'faq', 'contact'];
  const trackP = TRACK_IDS.map((_, i) => i / (TRACK_IDS.length - 1));

  function measureTrack() {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    TRACK_SECTIONS.forEach((id, i) => {
      const el = document.getElementById(id);
      if (!el) { trackP[i] = i / (TRACK_SECTIONS.length - 1); return; }
      const r = el.getBoundingClientRect();
      const center = r.top + window.scrollY + r.height / 2 - window.innerHeight / 2;
      trackP[i] = clamp(center / max, 0, 1);
    });
    trackP[0] = 0;
    trackP[trackP.length - 1] = 1;
    for (let i = 1; i < trackP.length; i++) {
      if (trackP[i] <= trackP[i - 1]) trackP[i] = Math.min(1, trackP[i - 1] + 0.01);
    }
  }
  window.addEventListener('resize', measureTrack, { passive: true });
  setTimeout(measureTrack, 400);
  measureTrack();

  const Z_START = 118, Z_END = -220;
  function raceZAt(p) { return lerp(Z_START, Z_END, clamp(p, 0, 1)); }

  const curPos = new THREE.Vector3(0, 86, 200);
  const curTgt = new THREE.Vector3(0, 14, 0);
  const wantPos = new THREE.Vector3();
  const wantTgt = new THREE.Vector3();

  function sampleCamera(p) {
    const z = raceZAt(p);
    let i = 0;
    while (i < trackP.length - 2 && p > trackP[i + 1]) i++;
    const a = clamp(trackP[i], 0, 1);
    const b = clamp(trackP[i + 1], 0, 1);
    const t = smooth(clamp((p - a) / Math.max(1e-5, b - a), 0, 1));
    const A = SHOTS[TRACK_IDS[i]](z), B = SHOTS[TRACK_IDS[i + 1]](z);
    wantPos.set(lerp(A.pos[0], B.pos[0], t), lerp(A.pos[1], B.pos[1], t), lerp(A.pos[2], B.pos[2], t));
    wantTgt.set(lerp(A.tgt[0], B.tgt[0], t), lerp(A.tgt[1], B.tgt[1], t), lerp(A.tgt[2], B.tgt[2], t));
    finishGate.position.z = raceZAt(trackP[4]);
    entryGate.position.z = raceZAt(1) - 8;
  }

  function updateRace(p, dt) {
    const t = aT;
    const z = raceZAt(p);
    if (!showcase.active) {
      heroCar.g.position.set(HERO.x, Math.sin(t * 9) * 0.015, z);
      heroCar.g.rotation.set(Math.sin(p * 40) * 0.004, 0, Math.sin(p * 26) * 0.012);
      heroCar.doorPivot.rotation.x = 0;
      heroCar.wheels.forEach((w) => { w.rotation.x -= dt * 28; });
    }
    const tlA = trackP[3], tlB = trackP[4];
    const tl = clamp((p - tlA) / Math.max(1e-5, tlB - tlA), 0, 1);
    rivals.forEach((r, i) => {
      const pass = smooth(clamp(p * 1.15 + 0.02, 0, 1));
      const ahead = lerp(-26 - i * 15, 26 + i * 21, pass);
      const deadAt = 0.2 + i * 0.17;
      const fall = i < 3 ? smooth(clamp((tl - deadAt) / 0.24, 0, 1)) : 0;
      r.g.position.set(
        r.lane + Math.sin(t * 0.6 + i) * 0.35,
        -fall * 7,
        z + ahead + Math.sin(t * 1.3 + i * 2) * 1.2 + fall * 90
      );
      r.g.rotation.z = fall * (0.9 + i * 0.25) * (i % 2 ? -1 : 1) + Math.sin(t * 2 + i) * 0.015;
      r.g.rotation.y = fall * 0.7 * (i % 2 ? -1 : 1);
      r.g.visible = !showcase.active && fall < 0.96;
      r.wheels.forEach((w) => { w.rotation.x -= dt * (20 + i * 3); });
      r.doorPivot.rotation.x = 0;
    });
  }

  /* ---------- pointer parallax ---------- */
  let mx = 0, my = 0, smx = 0, smy = 0;
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    mx = (e.clientX / window.innerWidth) * 2 - 1;
    my = (e.clientY / window.innerHeight) * 2 - 120 / window.innerHeight;
  }, { passive: true });

  /* ---------- resize ---------- */
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.6));
    renderer.setSize(w, h, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
  }
  window.addEventListener('resize', resize, { passive: true });

  /* ---------- animation loop ---------- */
  const dummy = new THREE.Object3D();
  let scrollP = 0;
  let last = performance.now();
  let first = true;
  let aT = 0;

  function frame(now) {
    const rawDt = Math.min(0.25, Math.max(0, (now - last) / 1000));
    const dt = Math.min(0.05, rawDt);
    last = now;
    const t = now / 1000;

    // scroll progress (smoothed)
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const target = clamp(window.scrollY / maxScroll, 0, 1);
    scrollP += (target - scrollP) * Math.min(1, dt * 2.2);
    aT += dt;
    updateRace(scrollP, dt);

    // camera
    sampleCamera(scrollP);
    let camK = 2.6;
    if (showcase.active) {
      // the showcase clock follows real time so the exit sequence never drags on slow GPUs
      updateShowcase(rawDt, t);
      wantPos.copy(showPos);
      wantTgt.copy(showTgt);
      camK = 5.5;
    }
    smx += (mx - smx) * Math.min(1, dt * 2.6);
    smy += (my - smy) * Math.min(1, dt * 2.6);
    const par = showcase.active ? 0.05 : 1;
    wantPos.x += smx * 5.5 * par;
    wantPos.y += -smy * 3.2 * par;
    wantTgt.x += smx * 15 * par;
    wantTgt.y += -smy * 9 * par;

    if (first) { curPos.copy(wantPos); curTgt.copy(wantTgt); first = false; }
    const k = Math.min(1, dt * camK);
    curPos.lerp(wantPos, k);
    curTgt.lerp(wantTgt, k);
    camera.position.copy(curPos);
    camera.lookAt(curTgt);

    // sky + stars
    sky.material.uniforms.uTime.value = aT;
    sky.position.copy(camera.position);

    // beacons
    for (const b of beacons) {
      const s = 0.75 + 0.55 * Math.max(0, Math.sin(aT * b.speed + b.phase));
      b.mesh.scale.setScalar(s);
    }

    // traffic (avenue streaks hide while the camera is at street level)
    {
      const items = traffic.items;
      const groundMode = showcase.active;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        it.pos += it.dir * it.speed * dt;
        if (it.pos > it.max) it.pos = it.min;
        if (it.pos < it.min) it.pos = it.max;
        it.s += ((groundMode && it.axis === 'z' ? 0 : 1) - it.s) * Math.min(1, dt * 5);
        const s = Math.max(0.0001, it.s);
        if (it.axis === 'z') {
          dummy.position.set(it.lane, 0.4, it.pos);
          dummy.rotation.set(0, 0, 0);
        } else {
          dummy.position.set(it.pos, 0.4, it.lane);
          dummy.rotation.set(0, Math.PI / 2, 0);
        }
        dummy.scale.set(s, s, it.len * s);
        dummy.updateMatrix();
        traffic.mesh.setMatrixAt(i, dummy.matrix);
      }
      traffic.mesh.instanceMatrix.needsUpdate = true;
    }

    // flying vehicles
    for (const v of vehicles) {
      v.x += v.dir * v.speed * dt;
      if (v.x > 340) v.x = -340;
      if (v.x < -340) v.x = 340;
      v.g.position.set(v.x, v.y + Math.sin(aT * 0.9 + v.bob) * 1.3, v.z);
    }

    // monorail pods
    for (const p of rail.pods) {
      p.t += p.dir * 0.022 * dt;
      if (p.t > 1) p.t = 0;
      if (p.t < 0) p.t = 1;
      const pt = rail.curve.getPointAt(p.t);
      p.mesh.position.set(pt.x, pt.y + p.yOff, pt.z);
      p.mesh.rotation.y = p.dir > 0 ? 0 : Math.PI;
    }

    // holo rings
    for (const r of rings) {
      r.mesh.rotation.z += r.speedY * dt;
      r.mesh.rotation.y += r.speedX * dt;
    }

    composer.render();
    requestAnimationFrame(frame);
  }

  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  document.documentElement.classList.add('webgl-ready');
  requestAnimationFrame(frame);
}
