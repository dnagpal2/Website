import * as THREE from './vendor/three/three.module.min.js';
import { drawStrawHatPrint } from './intro-straw-hat.mjs';

export function dressStudio({ scene, save, surface, box, bevel, mesh, rod, wood, ink, artwork: illustration }) {
  const charcoal = surface('#202329', .86);
  const walnut = surface('#765039', .69);
  const metal = surface('#343a42', .48, { metalness: .36 });
  const mint = save(new THREE.MeshBasicMaterial({ color: '#94dccd' }));
  const amber = save(new THREE.MeshBasicMaterial({ color: '#f1af6e' }));
  function bar(a, b, radius, material) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
    const mid = start.clone().lerp(end, .5);
    const item = rod(scene, material, mid.x, mid.y, mid.z);
    item.scale.set(radius, start.distanceTo(end), radius);
    item.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.sub(start).normalize());
  }
  function print(width, height, draw) {
    const c = document.createElement('canvas');
    c.width = width; c.height = height;
    draw(c.getContext('2d'));
    const map = save(new THREE.CanvasTexture(c));
    map.colorSpace = THREE.SRGBColorSpace;
    return save(new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  }

  // Felt-backed timber diffuser and a single shelf light on the recording wall.
  box(scene, charcoal, -2.85, 1.65, -2.10, 3.82, 3.25, .09);
  for (let n = 0; n < 32; n++) box(scene, walnut, -4.69+n*.119, 1.65, -2.025, .064, 3.25, .064);
  box(scene, wood, -2.61, 1.54, -1.87, 2.22, .061, .34);
  box(scene, amber, -2.61, 1.501, -1.74, 2.09, .012, .014);
  const sleeves = [surface('#798f90'), surface('#c7aa7d'), surface('#5b6468')];
  for (let i=0;i<7;i++) {
    const h=.23+.045*(i%3);
    box(scene,sleeves[i%3],-3.42+i*.065,1.57+h/2,-1.83,.052,h,.19);
  }
  function paintPrint(ctx, time) {
    if (!illustration) return drawStrawHatPrint(ctx,time);
    ctx.fillStyle = '#f7eccf'; ctx.fillRect(0,0,360,460);
    const crop = illustration.width * 390 / 344;
    ctx.drawImage(illustration,0,(illustration.height-crop)/2,illustration.width,crop,8,8,344,390);
    // Small light catches on the printed ocean; the hat and typography stay still.
    for (let i=0;i<8;i++) {
      ctx.fillStyle = 'rgba(255,247,218,' + (.32 + .3*Math.sin(time*3+i*1.9)) + ')';
      ctx.fillRect(138 + (i*31)%190, 88 + (i*7)%16, 2+i%3, .8);
    }
    ctx.fillStyle = '#162f3c'; ctx.font = 'bold 39px Georgia,serif';
    ctx.textAlign = 'center'; ctx.fillText('ONE PIECE',180,441);
  }
  const artwork = print(720,920,ctx=>{ctx.scale(2,2); paintPrint(ctx,0);});
  const posterContext = artwork.map.image.getContext('2d');
  box(scene,ink,-2.44,2.066,-1.92,.79,.99,.044);
  mesh(scene,save(new THREE.PlaneGeometry(.762,.962)),artwork,-2.44,2.066,-1.895);

  // Near-field monitors and a recording display sit behind the laptop.
  const screen = print(768,320,ctx=>{
    ctx.fillStyle='#152033';ctx.fillRect(0,0,768,320);
    ctx.fillStyle='#22324c';ctx.fillRect(0,0,768,50);
    ctx.fillStyle='#91baff';ctx.font='bold 28px sans-serif';ctx.fillText('JobLoop',18,34);
    ctx.font='17px monospace';ctx.fillStyle='#c4d4e3';ctx.fillText('workspace / pipeline.py',163,32);
    const code = [
      ['from jobloop import Stage, Task','#c5a7ff'],
      ['','#dbe8f1'],
      ['def next_step(application):','#c5a7ff'],
      ['    stage = application.stage','#dbe8f1'],
      ['    if stage is Stage.INTERVIEW:','#a5d9be'],
      ['        return Task.PREP_INTERVIEW','#ffd78d'],
      ['    if stage is Stage.APPLIED:','#a5d9be'],
      ['        return Task.FOLLOW_UP','#ffd78d'],
      ['    return Task.TAILOR_RESUME','#b7d1ee']
    ];
    ctx.font='17px monospace';
    ctx.fillStyle='#22334a';ctx.fillRect(0,154,404,22);
    code.forEach(([line,color],i)=>{
      ctx.fillStyle='#829ab4';ctx.fillText(String(i+1).padStart(2,'0'),9,83+i*20);
      ctx.fillStyle=color;ctx.fillText(line,38,83+i*20);
    });
    ctx.fillStyle='#edf3fa';ctx.fillRect(411,61,344,244);
    ctx.fillStyle='#244983';ctx.font='bold 24px sans-serif';ctx.fillText('Application board',423,95);
    for(const [j,label] of ['Saved','Applied','Interview'].entries()){
      const x=424+j*108;ctx.fillStyle='#405572';ctx.font='bold 15px sans-serif';ctx.fillText(label,x,131);
      for(let i=0;i<[2,3,1][j];i++){
        ctx.fillStyle=['#cddffa','#c9e5dd','#eedbc5'][j];ctx.fillRect(x,147+i*42,96,33);
        ctx.fillStyle='#455a71';ctx.fillRect(x+8,158+i*42,52,3);ctx.fillRect(x+8,166+i*42,34,2);
      }
    }
    ctx.font='16px monospace';ctx.fillStyle='#99d5a9';ctx.fillText('pytest   3 passed',18,296);
  });
  box(scene,metal,.05,.975,-.47,.42,.032,.24);
  box(scene,metal,.05,1.15,-.50,.064,.34,.065);
  bevel(scene,charcoal,.05,1.45,-.48,1.18,.52,.047,.023);
  mesh(scene,save(new THREE.PlaneGeometry(1.144,.477)),screen,.05,1.45,-.448);
  const cone=save(new THREE.CylinderGeometry(1,.8,1,28));
  for(const x of [-.79,.88]){
    bevel(scene,charcoal,x,1.141,-.45,.216,.35,.18,.021);
    for(const [y,r] of [[1.10,.071],[1.238,.030]]){
      const driver=mesh(scene,cone,metal,x,y,-.35);
      driver.rotation.x=Math.PI/2;driver.scale.set(r,.016,r);
      const cap=mesh(scene,cone,ink,x,y,-.337);
      cap.rotation.x=Math.PI/2;cap.scale.set(r*.46,.01,r*.46);
    }
  }
  // Articulated mic boom, shock mount, and horizontal grille ribs.
  bar([1.24,.96,-.05],[1.24,1.17,-.05],.031,metal);
  for(const offset of [0,.032]){
    bar([1.24,1.15+offset,-.05],[1.03,1.57+offset,-.08],.012,ink);
    bar([1.03,1.57+offset,-.08],[.65,1.45+offset,.10],.012,ink);
  }
  const mic=new THREE.Group();scene.add(mic);mic.position.set(.65,1.37,.10);mic.rotation.z=-.40;
  rod(mic,metal).scale.set(.041,.157,.041);
  const ring=save(new THREE.TorusGeometry(.040,.002,5,20));
  for(let n=0;n<8;n++)mesh(mic,ring,ink,0,-.072+n*.008,0).rotation.x=Math.PI/2;
  box(mic,mint,0,.032,.041,.015,.006,.003);
  let lastStep = -1;
  let posterFrame = 0;
  return function updateWorkspace(time) {
    const tick = Math.floor(time * 15);
    if (tick !== posterFrame && time < 2) {
      posterFrame = tick;
      paintPrint(posterContext,tick/15);
      artwork.map.needsUpdate = true;
    }
    const step = Math.min(3, Math.floor(time / .60));
    if (step === lastStep) return;
    lastStep = step;
    const ctx = screen.map.image.getContext('2d');
    ctx.fillStyle = '#152033';
    ctx.fillRect(0, 271, 408, 45);
    ctx.font = '17px monospace';
    ctx.fillStyle = step === 3 ? '#a1dba8' : '#c4d4e3';
    ctx.fillText(['$ pytest tests/pipeline', 'test_save ........ ok', 'test_follow_up ... ok', '3 passed   /   JobLoop'][step], 18, 297);
    screen.map.needsUpdate = true;
  };
}
