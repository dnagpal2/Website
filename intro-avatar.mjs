import * as THREE from './vendor/three/three.module.min.js';

const { MathUtils, Vector3, Quaternion, Matrix4 } = THREE;
const ease = (t, start, end) => MathUtils.smoothstep(t, start, end);
const lerp = MathUtils.lerp;
const sides = ['L', 'R'];
const modelUrl = (name) => new URL(`./models/intro/${name}?v=2`, import.meta.url);

function image(name) {
  return new Promise((resolve, reject) => {
    const bitmap = new Image();
    bitmap.addEventListener('load', () => resolve(bitmap), { once: true });
    bitmap.addEventListener('error', reject, { once: true });
    bitmap.src = modelUrl(`${name}.webp`).href;
  });
}

export async function loadIntroAvatar() {
  const [buffer, skin] = await Promise.all([
    fetch(modelUrl('devraj.bin')).then((response) => {
      if (!response.ok) throw new Error('Avatar mesh unavailable');
      return response.arrayBuffer();
    }),
    image('skin')
  ]);
  const length = new DataView(buffer).getUint32(0, true);
  const schema = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length)));
  let offset = Math.ceil((4 + length) / 4) * 4;
  function take(Type, count) {
    const array = new Type(buffer, offset, count);
    offset += array.byteLength;
    return array;
  }
  return {
    schema, skin,
    positions: take(Float32Array, schema.vertices * 3),
    normals: take(Float32Array, schema.vertices * 3),
    uv: take(Float32Array, schema.vertices * 2),
    skinIndex: take(Uint8Array, schema.vertices * 4),
    skinWeight: take(Uint8Array, schema.vertices * 4),
    indices: take(Uint16Array, schema.indices)
  };
}

export function createIntroAvatar(scene, data, save, anisotropy) {
  const texture = (image, srgb = true) => {
    const item = save(new THREE.Texture(image));
    item.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    item.anisotropy = anisotropy;
    item.needsUpdate = true;
    return item;
  };
  const m = (options) => save(new THREE.MeshStandardMaterial({ roughness: .78, ...options }));
  const materials = [
    m({ color: '#d5ab8e', map: texture(data.skin), roughness: .69 })
  ];
  const { bones: specs, groups } = data.schema;
  const geometry = save(new THREE.BufferGeometry());
  for (const [name, array, size, normalized] of [
    ['position', data.positions, 3], ['normal', data.normals, 3], ['uv', data.uv, 2],
    ['skinIndex', data.skinIndex, 4], ['skinWeight', data.skinWeight, 4, true]
  ]) geometry.setAttribute(name, new THREE.BufferAttribute(array, size, normalized));
  // The near camera can see inside shirt sleeves. Only render the exposed arm surface.
  const armBones = specs.map(({name}) => /^(upperarm|lowerarm|wrist|finger)/.test(name));
  const indices = [];
  const rightGroups = [];
  for (const { start, count, material } of groups.filter(group => group.material === 0)) {
    for (const rightHand of [false, true]) {
      const sideStart = indices.length;
      for (let i = start; i < start + count; i += 3) {
        const tri = data.indices.subarray(i, i + 3);
        if ((data.positions[tri[0] * 3] < 0) === rightHand &&
            tri.every(v => armBones[data.skinIndex[v * 4]])) indices.push(...tri);
      }
      geometry.addGroup(sideStart, indices.length - sideStart, material);
      if (rightHand) rightGroups.push([geometry.groups.at(-1), indices.length - sideStart]);
    }
  }
  geometry.setIndex(indices);
  const avatar = new THREE.Group();
  scene.add(avatar);
  const mesh = new THREE.SkinnedMesh(geometry, materials);
  mesh.frustumCulled = false;
  avatar.add(mesh);
  const rest = new Map(specs.map(({ name, head, tail }) => [name, { head: new Vector3(...head), tail: new Vector3(...tail) }]));
  const bones = specs.map(({ name }) => Object.assign(new THREE.Bone(), { name }));
  const byName = new Map(bones.map((bone) => [bone.name, bone]));
  specs.forEach(({ parent, name }, index) => {
    const bone = bones[index];
    bone.position.copy(rest.get(name).head);
    if (parent < 0) mesh.add(bone);
    else {
      bone.position.sub(rest.get(specs[parent].name).head);
      bones[parent].add(bone);
    }
  });
  avatar.updateMatrixWorld(true);
  const skeleton = save(new THREE.Skeleton(bones));
  mesh.bind(skeleton);

  const q = new Quaternion();
  const q2 = new Quaternion();
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  const target = new Vector3();
  const pole = new Vector3();
  const solvedElbow = new Vector3();
  const delta = new Vector3();
  const bend = new Vector3();
  const start = new Vector3();
  const direction = new Vector3();
  const tip = new Vector3();
  const adjustment = new Vector3();
  const worldUp = new Vector3(0, 1, 0);
  const wristForward = new Vector3();
  const restForward = new Vector3();
  const restUp = new Vector3();
  const right = new Vector3();
  const up = new Vector3();
  const basis = new Matrix4();
  const twist = new Quaternion();
  const axis = new Vector3();
  const neutral = new Quaternion();

  function toward(bone, next, worldPoint) {
    bone.getWorldPosition(a);
    bone.parent.getWorldQuaternion(q).invert();
    b.copy(worldPoint).sub(a).applyQuaternion(q).normalize();
    c.copy(rest.get(next.name).head).sub(rest.get(bone.name).head).normalize();
    if (b.lengthSq() > .01) bone.quaternion.setFromUnitVectors(c, b);
    bone.updateMatrixWorld(true);
  }

  function solveChain(upper, lower, end, goal, poleDirection) {
    upper.getWorldPosition(start);
    delta.copy(goal).sub(start);
    const first = rest.get(lower.name).head.distanceTo(rest.get(upper.name).head);
    const second = rest.get(end.name).head.distanceTo(rest.get(lower.name).head);
    const length = MathUtils.clamp(delta.length(), Math.abs(first - second) + .002, first + second - .002);
    direction.copy(delta).normalize();
    bend.copy(poleDirection).addScaledVector(direction, -poleDirection.dot(direction)).normalize();
    const along = (first * first - second * second + length * length) / (2 * length);
    solvedElbow.copy(start).addScaledVector(direction, along).addScaledVector(bend, Math.sqrt(Math.max(0, first * first - along * along)));
    toward(upper, lower, solvedElbow);
    toward(lower, end, goal);
  }

  function wristOrientation(wrist, side, desk) {
    const knuckle = rest.get(`finger3-1.${side}`).head;
    restForward.copy(knuckle).sub(rest.get(wrist.name).head).normalize();
    restUp.copy(rest.get(`finger2-1.${side}`).head).sub(rest.get(`finger5-1.${side}`).head)
      .cross(restForward).normalize();
    if (restUp.y < 0) restUp.negate();
    right.crossVectors(restUp, restForward).normalize();
    up.crossVectors(restForward, right);
    q2.setFromRotationMatrix(basis.makeBasis(right, up, restForward)).invert();
    wristForward.set(0, lerp(-.92, -.045, desk), lerp(-.39, -.999, desk)).normalize();
    right.crossVectors(worldUp, wristForward).normalize();
    up.crossVectors(wristForward, right);
    q2.premultiply(q.setFromRotationMatrix(basis.makeBasis(right, up, wristForward)));
    wrist.parent.getWorldQuaternion(q).invert();
    const desired = q.multiply(q2);
    // Let the forearm pronate before bending the wrist; a single full twist pinches the skin.
    axis.copy(wrist.position).normalize();
    const along = desired.x * axis.x + desired.y * axis.y + desired.z * axis.z;
    twist.set(axis.x * along, axis.y * along, axis.z * along, desired.w).normalize();
    twist.slerp(neutral, 1 - .70 * desk);
    wrist.parent.quaternion.multiply(twist);
    wrist.parent.updateMatrixWorld(true);
    wrist.quaternion.copy(neutral).slerp(twist.invert().multiply(desired), desk);
    wrist.updateMatrixWorld(true);
  }

  const arms = sides.map((side, index) => ({
    side, index, sign: index === 0 ? -1 : 1,
    shoulder: byName.get(`upperarm01.${side}`),
    elbow: byName.get(`lowerarm01.${side}`),
    wrist: byName.get(`wrist.${side}`),
    fingers: Array.from({ length: 5 }, (_, finger) => Array.from({ length: 3 }, (_, joint) => {
      const name = `finger${finger + 1}-${joint + 1}.${side}`;
      const spec = rest.get(name);
      const axis = new Vector3(0, 1, 0).cross(spec.tail.clone().sub(spec.head)).normalize();
      return { bone: byName.get(name), axis, end: spec.tail.clone().sub(spec.head) };
    })),
    hip: byName.get(`upperleg01.${side}`),
    knee: byName.get(`lowerleg01.${side}`),
    foot: byName.get(`foot.${side}`)
  }));

  function pose(time, laptopTime, eye, chair, laptop, strokes, taps, keys) {
    for (const [group, count] of rightGroups) group.count = laptopTime < 2.94 ? 0 : count;
    avatar.position.set(eye.x, eye.y - .84, eye.z + .045);
    avatar.rotation.y = Math.PI;
    avatar.updateMatrixWorld(true);
    for (const { index, side, sign, shoulder, elbow, wrist, fingers } of arms) {
      const strokeIndex = taps.findIndex((at, i) =>
        strokes[i][1] === index && laptopTime >= at - .16 && laptopTime < at + .14);
      const stroke = strokes[strokeIndex];
      const phase = stroke ? laptopTime - taps[strokeIndex] : 1;
      const lift = ease(phase, -.16, -.085) * (1 - ease(phase, -.085, -.02));
      const press = ease(phase, -.085, 0) * (1 - ease(phase, .018, .14));
      const reachKey = ease(phase, -.16, -.04) * (1 - ease(phase, .025, .14));
      const desk = index === 1 ? ease(laptopTime, 3.74, 4.16) : ease(laptopTime, 3.54, 4.05);
      wrist.scale.setScalar(.90);
      const hang = target.set(sign * -.27, -.10, .08 + .045 * Math.sin(time * 5 + index * Math.PI) * (1 - ease(time, 1.35, 1.7)));
      avatar.localToWorld(hang);
      const release = ease(time, 2.03, 2.28);
      const gripAmount = index === 0 ? ease(time, 1.1, 1.70) * (1 - ease(time, 2.21, 2.52)) : 0;
      if (index === 0) {
        // Place the wrist outside the padded backrest, not at the fingertip contact point.
        const grip = chair.localToWorld(tip.set(.29, 1.31 + .105 * release, -.58 - .18 * release));
        target.lerp(grip, gripAmount);
        target.y += .055 * Math.sin(Math.PI * gripAmount);
      }
      const reach = index === 1 ? ease(laptopTime, 2.94, 3.20) : 0;
      const lid = laptop.getObjectByName('laptop-lid');
      if (reach > 0 && lid) {
        lid.localToWorld(tip.set(.56, 1.34, .06));
        tip.z += .126;
        tip.y += .026;
        target.lerp(tip, reach);
      }
      const restHeight = laptop.position.y + .13 * laptop.scale.y;
      target.lerp(tip.set(laptop.position.x + sign * .116, restHeight + .040, laptop.position.z + .126), desk);
      if (stroke) {
        keys[stroke[0]].getWorldPosition(adjustment);
        target.x += (adjustment.x - target.x) * reachKey * .60;
        target.z += (adjustment.z + .178 - target.z) * reachKey * .60;
      }
      target.y += .055 * Math.sin(desk * Math.PI);
      pole.set(sign * .8, -.85, .24);
      solveChain(shoulder, elbow, wrist, target, pole);
      wristOrientation(wrist, side, Math.max(desk, gripAmount * .75, reach * .90));
      fingers.forEach((chain, number) => {
        chain.forEach(({ bone, axis, end }, joint) => {
          const curve = number === 0 ? .12 + desk * .08 : .17 + gripAmount * (.25 + number * .036) + desk * number * .014;
          bone.quaternion.setFromAxisAngle(axis, curve);
          if (desk > 0) {
            // Fan the fingers across the home row instead of adding curl to a pre-curled bind pose.
            const selected = number === stroke?.[2];
            const spread = number === 0 ? -.38 : (number - 2.4) * .052;
            const slope = number === 0 ? -.20 - joint * .10
              : .16 - joint * .56 - (number === 4 ? .10 : 0)
                + (selected ? lift * .46 - press * .36 : 0);
            direction.set(sign * spread, slope, -1).normalize();
            bone.parent.getWorldQuaternion(q).invert();
            direction.applyQuaternion(q);
            q2.setFromUnitVectors(c.copy(end).normalize(), direction);
            bone.quaternion.slerp(q2, desk);
            bone.updateWorldMatrix(false, false);
          }
        });
      });
      wrist.updateMatrixWorld(true);
      if (stroke && press > 0) {
        // Settle the fingertip onto the moving keycap without translating the palm.
        const chain = fingers[stroke[2]];
        const distal = chain[2];
        keys[stroke[0]].getWorldPosition(adjustment);
        adjustment.y += .013 * laptop.scale.y + .003;
        const goal = target.copy(distal.end);
        distal.bone.localToWorld(goal).lerp(adjustment, press);
        for (let pass = 0; pass < 3; pass++) {
          for (let j = 2; j >= 0; j--) {
            const bone = chain[j].bone;
            bone.getWorldPosition(start);
            distal.bone.localToWorld(tip.copy(distal.end));
            bone.parent.getWorldQuaternion(q).invert();
            a.copy(tip).sub(start).applyQuaternion(q).normalize();
            b.copy(goal).sub(start).applyQuaternion(q).normalize();
            q2.setFromUnitVectors(a, b);
            q.identity().rotateTowards(q2, .16);
            bone.quaternion.premultiply(q);
            bone.updateMatrixWorld(true);
          }
        }
      }
    }
  }
  return { pose };
}
