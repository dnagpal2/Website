import * as THREE from './vendor/three/three.module.min.js';
import { createIntroAvatar, loadIntroAvatar } from './intro-avatar.mjs?v=pov8';
import { dressStudio } from './intro-studio.mjs?v=pov7';

const { Vector3, MathUtils } = THREE;
const lerp = MathUtils.lerp;
const pi = Math.PI;
const frame = (t, from, to) => MathUtils.smoothstep(t, from, to);
const taps = [4.13, 4.33, 4.56, 4.77, 5.02, 5.25, 5.57];
const seatedPause = .72;
const sceneEnd = 6.40 + seatedPause;

export async function prepareIntroScene() {
  const poster = new Image();
  poster.src = new URL('./images/straw-hat-voyage.webp', import.meta.url).href;
  const [avatar, artwork] = await Promise.all([loadIntroAvatar(), poster.decode().then(() => poster, () => null)]);
  return (host, callbacks) => createIntroScene(host, callbacks, avatar, artwork);
}

function createIntroScene(host, { onComplete, onError, getTime }, avatarData, artwork) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#49716a');
  const camera = new THREE.PerspectiveCamera(42, 1, .04, 32);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'default' });
  renderer.setClearColor(scene.background);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.append(renderer.domElement);

  const resources = new Set();
  const save = (item) => (resources.add(item), item);
  const surface = (color, roughness = .8, extra = {}) => save(new THREE.MeshStandardMaterial({ color, roughness, ...extra }));
  const ink = surface('#202e32');
  const alloy = surface('#62666a', .43, { metalness: .36 });
  const keyMat = surface('#20282b');
  const trim = surface('#141b1e', .44);
  const leather = surface('#604332', .66);
  const stitching = surface('#704f3a', .78);
  const white = surface('#e9e2d3');
  const sphere = save(new THREE.SphereGeometry(1, 22, 14));
  const unitBox = save(new THREE.BoxGeometry(1, 1, 1));
  const cylinder = save(new THREE.CylinderGeometry(1, 1, 1, 18));
  const aim = new Vector3();
  const center = new Vector3();
  const temp = new Vector3();
  const mesh = (parent, geo, material, x, y, z) => {
    const item = new THREE.Mesh(geo, material);
    item.position.set(x, y, z);
    parent.add(item);
    return item;
  };
  const ellipsoid = (p, m, x, y, z, w, h, d) => {
    const item = mesh(p, sphere, m, x, y, z);
    item.scale.set(w, h, d);
    return item;
  };
  const box = (p, m, x, y, z, w, h, d) => {
    const item = mesh(p, unitBox, m, x, y, z);
    item.scale.set(w, h, d);
    return item;
  };
  const rod = (p, m, x = 0, y = 0, z = 0) => mesh(p, cylinder, m, x, y, z);
  function bevel(p, m, x, y, z, w, h, d, r = .06) {
    const a = w / 2;
    const b = h / 2;
    const shape = new THREE.Shape();
    shape.moveTo(-a + r, -b);
    shape.lineTo(a - r, -b);
    shape.quadraticCurveTo(a, -b, a, -b + r);
    shape.lineTo(a, b - r);
    shape.quadraticCurveTo(a, b, a - r, b);
    shape.lineTo(-a + r, b);
    shape.quadraticCurveTo(-a, b, -a, b - r);
    shape.lineTo(-a, -b + r);
    shape.quadraticCurveTo(-a, -b, -a + r, -b);
    const geometry = save(new THREE.ExtrudeGeometry(shape, {
      depth: d, bevelEnabled: true, bevelSize: .006, bevelThickness: .004, bevelSegments: 2, curveSegments: 5, steps: 1
    }));
    geometry.translate(0, 0, -d / 2);
    return mesh(p, geometry, m, x, y, z);
  }

  const hemi = new THREE.HemisphereLight('#e4eef7', '#9c7b67', 1.7);
  const sun = new THREE.DirectionalLight('#ffe5c8', 2.4);
  sun.position.set(-3, 4.5, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: .1, far: 13 });
  sun.shadow.normalBias = .025;
  sun.shadow.bias = -.0004;
  const rim = new THREE.DirectionalLight('#cde4f0', 1.1);
  rim.position.set(2, 2.5, .3);
  scene.add(hemi, sun, rim);
  const wall = surface('#ffffff');
  box(scene, surface('#354549'), -5, 2, 0, .11, 6, 20);
  box(scene, wall, 0, 2.25, -2.2, 34, 8, .1);
  box(scene, surface('#8a7e70'), 0, -.04, 0, 34, .08, 26);
  box(scene, surface('#6d827a'), 0, .09, -2.13, 34, .18, .07);

  const textureCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const wallCanvas = textureCanvas(1024, 512);
  const wallContext = wallCanvas.getContext('2d');
  wallContext.fillStyle = '#416760';
  wallContext.fillRect(0, 0, 1024, 512);
  wallContext.save();
  wallContext.translate(420, 260);
  wallContext.transform(1, .45, -.26, 1, 0, 0);
  const light = wallContext.createLinearGradient(-120, 0, 135, 0);
  light.addColorStop(0, 'rgba(239,220,166,.52)');
  light.addColorStop(1, 'rgba(239,220,166,0)');
  wallContext.fillStyle = light;
  wallContext.filter = 'blur(6px)';
  for (const x of [-113, -7]) {
    for (const y of [-130, -26, 73]) wallContext.fillRect(x, y, 98, 92);
  }
  wallContext.restore();
  const wallMap = save(new THREE.CanvasTexture(wallCanvas));
  wallMap.colorSpace = THREE.SRGBColorSpace;
  wall.map = wallMap;
  const woodCanvas = textureCanvas(512, 256);
  const woodContext = woodCanvas.getContext('2d');
  woodContext.fillStyle = '#946744';
  woodContext.fillRect(0, 0, 512, 256);
  let seed = 1729;
  const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 820; i += 1) {
    const y = random() * 256;
    const x = random() * 512;
    woodContext.strokeStyle = i % 3 ? `rgba(63,37,25,${.03 + random() * .10})` : 'rgba(232,184,125,.10)';
    woodContext.lineWidth = .35 + random();
    woodContext.beginPath();
    woodContext.moveTo(x - 160, y);
    woodContext.bezierCurveTo(x - 70, y - 4, x + 30, y + 4, x + 145, y - 1);
    woodContext.stroke();
  }
  const woodMap = save(new THREE.CanvasTexture(woodCanvas));
  woodMap.colorSpace = THREE.SRGBColorSpace;
  woodMap.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const wood = surface('#ffffff', .67, { map: woodMap });
  const updateWorkspace = dressStudio({ scene, save, surface, box, bevel, mesh, rod, wood, ink, artwork });
  const table = new THREE.Group();
  table.position.y = -.228;
  scene.add(table);
  const tabletop = bevel(table, wood, 0, 1.14, .01, 2.86, 1.60, .09, .08);
  tabletop.rotation.x = -pi / 2;
  const uv = tabletop.geometry.getAttribute('uv');
  const xyz = tabletop.geometry.getAttribute('position');
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, xyz.getX(i) / 2.86 + .5, xyz.getY(i) / 1.60 + .5);
  for (const x of [-1.25, 1.25]) {
    for (const z of [-.67, .67]) box(table, ink, x, .66, z, .073, .86, .073);
    box(table, ink, x, 1.03, .01, .073, .066, 1.39);
  }
  const shadowCanvas = textureCanvas(64, 64);
  const shadowContext = shadowCanvas.getContext('2d');
  const falloff = shadowContext.createRadialGradient(32, 32, 2, 32, 32, 30);
  falloff.addColorStop(0, 'rgba(32,20,15,.43)');
  falloff.addColorStop(1, 'rgba(32,20,15,0)');
  shadowContext.fillStyle = falloff;
  shadowContext.fillRect(0, 0, 64, 64);
  const shadowMap = save(new THREE.CanvasTexture(shadowCanvas));
  const contact = save(new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false }));
  const shadowPlane = save(new THREE.PlaneGeometry(1, 1));
  function shadow(parent, x, y, z, w, d) {
    const item = mesh(parent, shadowPlane, contact, x, y, z);
    item.rotation.x = -pi / 2;
    item.scale.set(w, d, 1);
  }
  shadow(table, -.19, 1.188, .48, .79, .53);
  shadow(table, -.76, 1.189, .21, .28, .27);
  shadow(table, .58, 1.189, .46, .52, .43);
  shadow(scene, -.12, .003, 1.37, 2.1, 2.3);
  const mug = new THREE.Group();
  mug.position.set(-.76, .958, .21);
  mug.scale.setScalar(.37);
  scene.add(mug);
  const ceramic = surface('#a34c39', .32);
  const contour = [[0,.006],[.149,.006],[.172,.012],[.185,.032],[.196,.075],
    [.211,.354],[.211,.373],[.207,.383],[.201,.386],[.195,.382],[.191,.374],
    [.19,.354],[.177,.091],[.161,.065],[0,.065]];
  mesh(mug, save(new THREE.LatheGeometry(contour.map(([x, y]) => new THREE.Vector2(x, y)), 64)), ceramic, 0, 0, 0);
  const loop = new THREE.CatmullRomCurve3([
    [-.205,.308],[-.252,.318],[-.310,.295],[-.331,.244],[-.317,.181],[-.269,.135],[-.194,.117]
  ].map(([x,y]) => new Vector3(x,y,0)));
  mesh(mug, save(new THREE.TubeGeometry(loop, 32, .022, 12, false)), ceramic, 0, 0, 0);
  const coffee = mesh(mug, save(new THREE.CircleGeometry(.19, 64)), surface('#35251d', .25), 0, .334, 0);
  coffee.rotation.x = -pi / 2;
  const book = new THREE.Group();
  book.position.set(.58, .958, .46);
  book.scale.setScalar(.48);
  book.rotation.y = .23;
  scene.add(book);
  box(book, surface('#a88c61'), 0, .018, 0, .96, .036, .66);
  box(book, white, 0, .045, 0, .94, .043, .647);
  box(book, surface('#d4bf97'), 0, .077, 0, .97, .02, .66);
  const ringGeometry = save(new THREE.TorusGeometry(.027, .005, 7, 12));
  for (let i = 0; i < 12; i += 1) mesh(book, ringGeometry, trim, -.45, .082, -.27 + i * .048).rotation.y = pi / 2;
  const pencil = rod(book, surface('#e8ad3b'), .03, .103, .02);
  pencil.scale.set(.014, .66, .014);
  pencil.rotation.set(pi / 2, 0, -.6);

  // Desk accessories share the laptop's scale; their small details use local coordinates.
  const phone = new THREE.Group();
  scene.add(phone);
  phone.position.set(-.68, .967, .50);
  phone.rotation.order = 'YXZ';
  phone.rotation.set(-pi / 2, -.18, 0);
  phone.scale.setScalar(.17);
  const sage = surface('#aec1a6', .36);
  const chassis = surface('#93a58c', .3, { metalness: .65 });
  bevel(phone, chassis, 0, 0, 0, .715, 1.496, .0795, .11);
  bevel(phone, sage, 0, 0, .038, .697, 1.477, .012, .105);
  bevel(phone, chassis, -.184, .48, .062, .202, .405, .031, .10);
  const lens = surface('#13232c', .16, { metalness: .33 });
  for (const y of [.385, .575]) {
    const rim = rod(phone, trim, -.184, y, .094);
    rim.rotation.x = pi / 2;
    rim.scale.set(.084, .028, .084);
    ellipsoid(phone, lens, -.184, y, .109, .067, .067, .016);
  }
  ellipsoid(phone, white, -.006, .49, .049, .033, .033, .008);
  shadow(scene, -.68, .962, .50, .19, .32);

  const pods = new THREE.Group();
  scene.add(pods);
  pods.position.set(.238, .962, .44);
  pods.scale.setScalar(.17);
  pods.rotation.y = -.28;
  const porcelain = surface('#eeefed', .21);
  const liner = surface('#dbdeda', .34);
  const recess = surface('#8f9794', .56);
  // Rounded oval sections make a continuous hard-shell case with a rolled lip.
  function moldedShell(parent, material, profile) {
    const geo = save(new THREE.LatheGeometry(profile.map(([r,y]) => new THREE.Vector2(r,y)), 48));
    const part = mesh(parent,geo,material,0,0,0);
    part.scale.z = .58;
    return part;
  }
  moldedShell(pods, porcelain, [[0,0],[.19,0],[.24,.012],[.275,.044],[.29,.1],
    [.296,.226],[.291,.247],[.283,.252],[.266,.245],[.262,.219],[0,.214]]);
  ellipsoid(pods, liner, 0,.228,0,.28,.017,.157);
  const diode = save(new THREE.MeshBasicMaterial({color:'#80d596'}));
  ellipsoid(pods,diode,0,.143,.171,.009,.009,.003);
  const lid = new THREE.Group();
  pods.add(lid);
  lid.position.set(0,.244,-.134);
  lid.rotation.x = -1.95;
  const dome = moldedShell(lid, porcelain, [[0,.003],[.274,.003],[.289,.009],
    [.296,.019],[.29,.055],[.272,.09],[.233,.122],[.18,.139],[0,.149]]);
  dome.position.z = .132;
  ellipsoid(lid,liner,0,.003,.132,.278,.006,.151);
  for (const side of [-1, 1]) {
    ellipsoid(lid,recess,side*.124,-.002,.131,.084,.006,.084);
    ellipsoid(pods,recess,side*.127,.241,.003,.098,.008,.086);
    const bud = new THREE.Group();
    pods.add(bud);
    bud.position.set(side*.127,.255,.005);
    bud.rotation.set(.12,side*.47,side*.24);
    ellipsoid(bud,porcelain,side*.032,.004,.037,.033,.083,.034);
    ellipsoid(bud,porcelain,0,.052,0,.085,.069,.069);
    ellipsoid(bud,trim,-side*.042,.074,.044,.031,.018,.017);
    ellipsoid(bud,trim,side*.031,.110,-.006,.022,.006,.011);
  }
  shadow(scene, .244, .962, .43, .15, .12);

  const laptopScale = .29;
  const laptop = new THREE.Group();
  laptop.position.set(-.19, .973, .48);
  laptop.scale.setScalar(laptopScale);
  scene.add(laptop);
  bevel(laptop, alloy, 0, 0, 0, 2.35, 1.49, .06, .072).rotation.x = -pi / 2;
  bevel(laptop, trim, 0, .035, -.164, 2.09, .845, .009, .035).rotation.x = -pi / 2;
  bevel(laptop, surface('#646d6c', .59), 0, .039, .475, .76, .34, .008, .046).rotation.x = -pi / 2;
  const keyShape = save(new THREE.BoxGeometry(.16, .023, .103));
  const labels = '1234567890-QWERTYUIOP[ASDFGHJKL;\'ZXCVBNM,./';
  const legendGeometry = save(new THREE.PlaneGeometry(.055, .054));
  const legendMaterials = new Map();
  function legend(label) {
    if (!legendMaterials.has(label)) {
      const canvas = textureCanvas(32, 32);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#e1e7ec';
      ctx.font = '600 24px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 16, 16);
      const map = save(new THREE.CanvasTexture(canvas));
      map.colorSpace = THREE.SRGBColorSpace;
      legendMaterials.set(label, save(new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false })));
    }
    return legendMaterials.get(label);
  }
  const keys = [];
  for (let row = 0; row < 5; row += 1) {
    for (let column = 0; column < 11; column += 1) {
      const item = mesh(laptop, keyShape, keyMat, (column - 5) * .179, .054, -.512 + row * .157);
      keys.push(item);
      const label = row === 2 && column === 10 ? '\u21b5' : labels[row * 11 + column] || (column % 2 ? '-' : '=');
      mesh(item, legendGeometry, legend(label), 0, .012, -.008).rotation.x = -pi / 2;
    }
  }
  const space = mesh(laptop, keyShape, keyMat, 0, .052, .245);
  space.scale.x = 4.85;
  for (const x of [-.58, .58]) mesh(laptop, keyShape, keyMat, x, .052, .245).scale.x = 2.05;
  const hinge = new THREE.Group();
  hinge.name = 'laptop-lid';
  hinge.position.set(0, .028, -.711);
  laptop.add(hinge);
  bevel(hinge, alloy, 0, .668, 0, 2.35, 1.35, .068, .066);
  bevel(hinge, trim, 0, .668, .037, 2.31, 1.31, .015, .053);
  ellipsoid(hinge, surface('#70848e', .4), 0, 1.29, .052, .022, .01, .006);

  const displayCanvas = textureCanvas(960, 540);
  const display = displayCanvas.getContext('2d');
  const displayMap = save(new THREE.CanvasTexture(displayCanvas));
  displayMap.colorSpace = THREE.SRGBColorSpace;
  const screenMaterial = save(new THREE.MeshBasicMaterial({ map: displayMap, toneMapped: false }));
  const displayMesh = mesh(hinge, save(new THREE.PlaneGeometry(2.2, 1.214)), screenMaterial, 0, .66, .049);
  const portrait = new Image();
  portrait.src = new URL('./images/profile-devraj.webp', import.meta.url).href;
  let screenState = '';
  function renderDisplay(dots, entering) {
    const now = getTime();
    const state = `${dots}:${entering}:${now}:${portrait.naturalWidth}`;
    if (state === screenState) return;
    screenState = state;
    display.fillStyle = entering ? '#1c253a' : '#17283e';
    display.fillRect(0, 0, 960, 540);
    if (entering) {
      display.fillStyle = '#202b43';
      display.fillRect(0, 0, 960, 50);
      display.fillStyle = '#192238';
      display.fillRect(0, 51, 168, 489);
      display.fillRect(715, 51, 245, 335);
      display.fillRect(169, 387, 791, 153);
      display.fillStyle = '#34415d';
      display.fillRect(0, 50, 960, 2);
      display.fillRect(168, 50, 2, 490);
      display.fillRect(714, 50, 2, 337);
      display.fillRect(169, 386, 791, 2);
      display.textAlign = 'left';
      display.font = '17px monospace';
      display.fillStyle = '#abbdd9';
      display.fillText('Portfolio', 16, 33);
      display.fillText('EXPLORER', 12, 84);
      display.fillText('src/', 18, 127);
      display.fillText('portfolio.ts', 24, 155);
      display.fillText('Codex', 730, 83);
      display.fillText('TERMINAL', 184, 417);
      display.fillStyle = '#bcd4ff';
      display.fillText('// src/portfolio.ts', 184, 95);
      display.fillText('const projects = [', 184, 133);
      display.fillStyle = '#bbdc97';
      display.fillText('  { name: "JobLoop" }', 184, 167);
      display.fillText('];', 184, 201);
    } else {
      display.save();
      display.beginPath();
      display.arc(480, 144, 70, 0, 2 * pi);
      display.fillStyle = '#304967';
      display.fill();
      display.clip();
      if (portrait.naturalWidth) {
        const size = Math.min(portrait.naturalWidth, portrait.naturalHeight);
        display.drawImage(portrait, (portrait.naturalWidth - size) / 2,
          (portrait.naturalHeight - size) / 2, size, size, 410, 74, 140, 140);
      } else {
        display.fillStyle = '#eff5ff';
        display.font = '600 48px system-ui';
        display.textAlign = 'center';
        display.fillText('DN', 480, 162);
      }
      display.restore();
      display.strokeStyle = '#b8cbdc';
      display.lineWidth = 2;
      display.stroke();
      display.fillStyle = '#f0f5fc';
      display.textAlign = 'center';
      display.font = '500 29px system-ui';
      display.fillText(now, 480, 254);
      display.font = '650 33px system-ui';
      display.fillText('Devraj Nagpal', 480, 299);
      display.fillStyle = '#233e56';
      display.beginPath();
      display.roundRect(336, 332, 288, 54, 9);
      display.fill();
      display.strokeStyle = '#8aa8bf';
      display.lineWidth = 1.5;
      display.stroke();
      display.fillStyle = '#f0f5fc';
      for (let i = 0; i < dots; i += 1) {
        display.beginPath();
        display.arc(357 + i * 15, 359, 3.6, 0, 2 * pi);
        display.fill();
      }
      display.font = '23px system-ui';
      display.fillText('\u2192', 596, 366);
    }
    displayMap.needsUpdate = true;
  }

  const chair = new THREE.Group();
  chair.scale.set(.74, 1, .78);
  scene.add(chair);
  rod(chair, ink, 0, .32, 0).scale.set(.074, .5, .074);
  for (let i = 0; i < 5; i += 1) {
    const swivel = new THREE.Group();
    chair.add(swivel);
    swivel.rotation.y = i * pi * .4;
    box(swivel, ink, 0, .10, .27, .075, .052, .55);
    ellipsoid(swivel, trim, 0, .055, .53, .068, .048, .06);
  }
  bevel(chair, leather, 0, .623, 0, .92, .85, .09, .127).rotation.x = -pi / 2;
  bevel(chair, leather, 0, .973, -.392, .89, .55, .070, .13).rotation.x = -.12;
  bevel(chair, stitching, 0, .968, -.432, .77, .45, .013, .105).rotation.x = -.12;
  for (const x of [-.38, .38]) box(chair, ink, x, .813, -.329, .055, .45, .059);

  const avatar = createIntroAvatar(scene, avatarData, save, Math.min(4, renderer.capabilities.getMaxAnisotropy()));
  scene.traverse((object) => {
    if (!object.isMesh || object.material.isMeshBasicMaterial) return;
    object.castShadow = true;
    object.receiveShadow = true;
  });

  let mobile = false;
  let raf = 0;
  let active = true;
  let finished = false;
  let lastWidth = 0;
  let lastHeight = 0;
  let startedAt;
  const resize = () => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    if (w === lastWidth && h === lastHeight) return;
    lastWidth = w;
    lastHeight = h;
    mobile = w / h < 1.17;
    camera.aspect = w / h;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.2 : 1.35));
    renderer.setSize(w, h, false);
  };

  // Each stroke has a physical key and a matching rig finger (thumb = 0).
  const strokes = [[25,0,1], [28,1,1], [24,0,2], [29,1,2], [23,0,3], [30,1,3], [32,1,4]];
  const doorway = new Vector3(-1.32, 1.81, 3.62);
  const byChair = new Vector3(-.59, 1.68, 1.76);
  const seatSide = new Vector3(-.90, 1.67, 1.16);
  const seated = new Vector3(-.19, 1.54, 1.09);
  const sitPath = new THREE.QuadraticBezierCurve3(byChair, seatSide, seated);
  const eye = new Vector3();
  const closeCamera = new Vector3();
  const monitorAim = new Vector3(.02, 1.39, -.34);
  const railAim = new Vector3(-.32, 1.19, 1.14);
  const typingAim = new Vector3(-.19, 1.115, .43);

  function draw(t) {
    resize();
    updateWorkspace(t);
    const step = MathUtils.clamp(t / 1.65, 0, 1);
    const walk = lerp(frame(step, 0, 1), 1 - (1 - step) ** 2, .24);
    const sit = frame(t, 1.86, 3.25);
    const laptopTime = t - seatedPause;
    const push = frame(t, 5.65 + seatedPause, sceneEnd);
    const stride = Math.sin(walk * Math.PI);
    if (sit > 0) sitPath.getPoint(sit, eye);
    else eye.copy(doorway).lerp(byChair, walk);
    eye.x += .014 * stride * Math.sin(t * 5.8);
    eye.y += .015 * stride * Math.sin(t * 9.8);
    hinge.rotation.x = lerp(1.49, -.025, frame(laptopTime, 3.21, 3.74));
    hinge.updateWorldMatrix(true, true);
    displayMesh.getWorldPosition(center);
    camera.fov = lerp(mobile ? 77 : 62, mobile ? 76 : 60, sit);
    const depth = Math.min(1.214, 2.2 / camera.aspect) * laptopScale * .88 / (2 * Math.tan(camera.fov * pi / 360));
    closeCamera.copy(center).add(temp.set(0, depth * .10, depth));
    camera.position.copy(eye);
    if (mobile) camera.position.z += .13 * sit;
    // Even perceived magnification: a linear dolly accelerates sharply near the glass.
    const ratio = camera.position.distanceTo(center) / depth;
    const dolly = ratio > 1.001 ? (1 - ratio ** -push) / (1 - 1 / ratio) : push;
    camera.position.lerp(closeCamera, dolly);
    aim.copy(monitorAim).lerp(railAim, frame(t, .70, 1.66))
      .lerp(monitorAim, frame(t, 2.55, 3.25))
      .lerp(typingAim, frame(t, 3.52, 4.02)).lerp(center, dolly);
    // A portrait crop needs a short pan to include both the shelf and the monitor.
    if (mobile) aim.x -= 1.32 * (1 - frame(t, .18, 1.10));
    camera.lookAt(aim);
    camera.updateProjectionMatrix();
    let dots = 0;
    taps.forEach((at, index) => {
      const travel = frame(laptopTime, at - .035, at) * (1 - frame(laptopTime, at + .015, at + .080));
      keys[strokes[index][0]].position.y = .054 - travel * .015;
      if (index < 6 && laptopTime >= at) dots += 1;
    });
    const pull = frame(t, 1.72, 2.09);
    chair.position.set(lerp(-.12, -.20, pull), 0, lerp(.83, 1.05, pull));
    chair.rotation.y = lerp(-2.92, -pi, pull);
    chair.updateMatrixWorld(true);
    avatar.pose(t, laptopTime, eye, chair, laptop, strokes, taps, keys);
    renderDisplay(dots, laptopTime >= taps[6]);
    renderer.render(scene, camera);
  }

  function stop() {
    if (!active) return;
    active = false;
    cancelAnimationFrame(raf);
    renderer.domElement.removeEventListener('webglcontextlost', failed);
    resources.forEach((item) => item.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  }
  function failed(event) {
    event?.preventDefault();
    stop();
    onError();
  }
  function animate(now) {
    if (!active || finished) return;
    startedAt ??= now;
    const t = Math.min(sceneEnd, (now - startedAt) / 1000);
    try {
      draw(t);
    } catch {
      failed();
      return;
    }
    if (t < sceneEnd) {
      raf = requestAnimationFrame(animate);
    } else {
      finished = true;
      onComplete();
    }
  }
  try {
    draw(0);
    renderer.domElement.addEventListener('webglcontextlost', failed, { once: true });
    raf = requestAnimationFrame(animate);
  } catch (error) {
    stop();
    throw error;
  }
  return stop;
}
