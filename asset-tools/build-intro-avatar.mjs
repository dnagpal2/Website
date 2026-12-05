import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const [source, output] = process.argv.slice(2);
if (!source || !output) throw new Error('Usage: node build-intro-avatar.mjs <MakeHuman asset folder> <output.bin>');
const read = (file) => readFileSync(join(source, file), 'utf8');
const lines = (file) => read(file).split(/\r?\n/).map((line) => line.trim());
const parts = ['skin', 'shirt', 'pants', 'shoes', 'hair', 'eyes', 'beard'];
const rig = JSON.parse(read('default.mhskel'));

function obj(path, bodyOnly = false) {
  const vertices = [];
  const uvs = [];
  const faces = [];
  let group = '';
  for (const line of lines(path)) {
    if (!/^[vfg]/.test(line)) continue;
    const [kind, ...values] = line.split(/\s+/);
    if (kind === 'v') vertices.push(values.map(Number));
    if (kind === 'vt') uvs.push(values.map(Number));
    if (kind === 'g') group = values[0];
    if (kind === 'f' && (!bodyOnly || group === 'body')) {
      faces.push(values.map((item) => item.split('/').slice(0, 2).map((n) => Number(n) - 1)));
    }
  }
  return { vertices, uvs, faces };
}

const body = obj('base.obj', true);
for (const [file, influence] of [['caucasian-male-young.target', .34], ['asian-male-young.target', .66]]) {
  for (const line of lines(file).filter((line) => /^\d/.test(line))) {
    const [index, ...offset] = line.split(/\s+/).map(Number);
    for (let axis = 0; axis < 3; axis += 1) body.vertices[index][axis] += influence * offset[axis];
  }
}
const joint = (name) => {
  const indices = rig.joints[name];
  return [0, 1, 2].map((axis) => indices.reduce((sum, index) => sum + body.vertices[index][axis], 0) / indices.length);
};
const root = joint(rig.bones.root.head);
const normalize = (xyz) => xyz.map((n, axis) => n * .121 - root[axis] * .121);
const selected = new Set(['root', 'spine05', 'spine03', 'spine01', 'neck01', 'head']);
for (const side of ['L', 'R']) {
  for (const joint of ['shoulder01', 'upperarm01', 'lowerarm01', 'wrist', 'upperleg01', 'lowerleg01', 'foot']) {
    selected.add(joint + '.' + side);
  }
  for (let finger = 1; finger <= 5; finger += 1) {
    for (let joint = 1; joint <= 3; joint += 1) selected.add(`finger${finger}-${joint}.${side}`);
  }
}
function retained(name) {
  let current = name;
  while (current && !selected.has(current)) current = rig.bones[current]?.parent;
  return current || 'root';
}
const names = [...selected];
const bones = names.map((name) => {
  const spec = rig.bones[name];
  if (!spec) throw new Error('Missing rig joint: ' + name);
  return {
    name,
    parent: spec.parent ? names.indexOf(retained(spec.parent)) : -1,
    head: normalize(joint(spec.head)),
    tail: normalize(joint(spec.tail))
  };
});

const sourceWeights = body.vertices.map(() => new Map());
const weights = JSON.parse(read('default_weights.mhw')).weights;
for (const [name, entries] of Object.entries(weights)) {
  const jointIndex = names.indexOf(retained(name));
  for (const [vertex, weight] of entries) {
    const vertexWeights = sourceWeights[vertex];
    vertexWeights.set(jointIndex, (vertexWeights.get(jointIndex) || 0) + weight);
  }
}

function packWeights(raw, point) {
  if (!raw.size) {
    // Some clothing proxies reference helper vertices absent from this rig.
    let distance = Infinity;
    let closest = 0;
    for (const [index, bone] of bones.entries()) {
      const squared = bone.head.reduce((sum, value, axis) => sum + (value - point[axis]) ** 2, 0);
      if (squared < distance) {
        distance = squared;
        closest = index;
      }
    }
    raw = new Map([[closest, 1]]);
  }
  const sorted = [...raw].sort(([, a], [, b]) => b - a).slice(0, 4);
  const total = sorted.reduce((sum, [, w]) => sum + w, 0);
  const indices = [...sorted.map(([i]) => i), 0, 0, 0].slice(0, 4);
  const packed = [...sorted.map(([, w]) => Math.round(255 * w / total)), 0, 0, 0].slice(0, 4);
  packed[0] += 255 - packed.reduce((sum, w) => sum + w, 0);
  return [indices, packed];
}

function attached(path) {
  const fit = lines(path + '.mhclo');
  const sourceName = fit.find((line) => line.startsWith('obj_file '))?.slice(9);
  const geometry = obj(sourceName ? join(dirname(path), sourceName) : path + '.obj');
  const start = fit.findIndex((line) => line.startsWith('verts ')) + 1;
  const scales = [1, 1, 1];
  for (const line of fit.slice(0, start)) {
    const [axis, a, b, length] = line.split(/\s+/);
    if (!/^[xyz]_scale$/.test(axis)) continue;
    const index = 'xyz'.indexOf(axis[0]);
    scales[index] = Math.abs(body.vertices[Number(a)][index] - body.vertices[Number(b)][index]) / Number(length);
  }
  const fitRows = fit.slice(start).filter((line) => /^\d/.test(line)).slice(0, geometry.vertices.length);
  if (fitRows.length !== geometry.vertices.length) throw new Error('Incomplete fit map for ' + path);
  const maps = [];
  geometry.vertices = fitRows.map((line, index) => {
    const data = line.split(/\s+/).map(Number);
    const ref = data.length === 1 ? [data[0]] : data.slice(0, 3);
    const influence = data.length === 1 ? [1] : data.slice(3, 6);
    const position = [0, 1, 2].map((axis) => ref.reduce((sum, i, n) => sum + body.vertices[i][axis] * influence[n], 0) + (data[6 + axis] || 0) * scales[axis]);
    const mapped = new Map();
    ref.forEach((i, n) => {
      for (const [joint, weight] of sourceWeights[i]) {
        mapped.set(joint, (mapped.get(joint) || 0) + weight * Math.max(0, influence[n]));
      }
    });
    if (path.startsWith('hair/') || path.includes('beard') || path.startsWith('eyes/')) {
      mapped.clear();
      mapped.set(names.indexOf('head'), 1);
    }
    maps[index] = mapped;
    return position;
  });
  const removed = new Set();
  const deleted = fit.findIndex((line) => line === 'delete_verts');
  if (deleted >= 0) {
    for (const token of fit.slice(deleted + 1).join(' ').matchAll(/(\d+)(?:\s+-\s+(\d+))?/g)) {
      for (let i = Number(token[1]); i <= Number(token[2] || token[1]); i += 1) removed.add(i);
    }
  }
  return { ...geometry, maps, removed };
}

const suit = attached('clothes/male_casualsuit04/male_casualsuit04');
const shoes = attached('clothes/shoes02/shoes02');
const hair = attached('hair/short02/short02');
for (const vertex of hair.vertices) {
  const [x, y, z] = normalize(vertex);
  const crown = Math.max(0, Math.min(1, (y - .839) / .11));
  const front = Math.max(0, Math.min(1, (z - .104) / .14));
  vertex[0] += (.010 * crown + .004 * front) / .121;
  vertex[1] += crown * (.007 + front * (.012 + .010 * Math.sin(x * 44 + z * 17))) / .121;
}
const eyes = attached('eyes/low-poly/low-poly');
const beardPath = 'clothes/wdg_scruffy_beard/wdg_scruffy_beard';
const beard = existsSync(join(source, beardPath + '.mhclo')) ? attached(beardPath) : null;
if (beard) {
  const chin = root[1] + .743 / .121;
  for (const vertex of beard.vertices) {
    const [x, y, z] = normalize(vertex);
    if (vertex[1] < chin) vertex[1] = chin + (vertex[1] - chin) * .56;
    if (y < .79) {
      vertex[0] -= x * .025 / .121;
      vertex[2] -= Math.max(0, z - .18) * .035 / .121;
    }
  }
}
const hidden = new Set([...suit.removed, ...shoes.removed]);
body.maps = sourceWeights;
body.faces = body.faces.filter((face) => !face.every(([index]) => hidden.has(index)));

function buildGeometry(mesh, classify) {
  const normals = mesh.vertices.map(() => [0, 0, 0]);
  const perPart = parts.map(() => []);
  for (const face of mesh.faces) {
    const kind = classify(face);
    for (let n = 1; n + 1 < face.length; n += 1) {
      const tri = [face[0], face[n], face[n + 1]];
      const [a, b, c] = tri.map(([index]) => mesh.vertices[index]);
      const u = b.map((n, index) => n - a[index]);
      const v = c.map((n, index) => n - a[index]);
      const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      for (const [index] of tri) cross.forEach((value, axis) => { normals[index][axis] += value; });
      perPart[kind].push(...tri);
    }
  }
  return { mesh, normals, perPart };
}

const meshes = [
  buildGeometry(body, () => 0),
  buildGeometry(suit, (face) => face.reduce((sum, [index]) => sum + suit.vertices[index][1], 0) / face.length > 1.16 ? 1 : 2),
  buildGeometry(shoes, () => 3),
  buildGeometry(hair, () => 4),
  buildGeometry(eyes, () => 5)
];
if (beard) meshes.push(buildGeometry(beard, () => 6));
const positions = [];
const normals = [];
const uvs = [];
const joints = [];
const influences = [];
const indexBuffer = [];
const groups = [];
for (const { mesh, normals: smooth, perPart } of meshes) {
  const unique = new Map();
  for (const [material, triangleCorners] of perPart.entries()) {
    if (!triangleCorners.length) continue;
    groups.push({ start: indexBuffer.length, count: triangleCorners.length, material });
    for (const [vertex, uv] of triangleCorners) {
      const key = `${vertex}/${uv}`;
      if (!unique.has(key)) {
        unique.set(key, positions.length / 3);
        const point = normalize(mesh.vertices[vertex]);
        positions.push(...point);
        const value = smooth[vertex];
        const length = Math.hypot(...value) || 1;
        normals.push(...value.map((n) => n / length));
        uvs.push(...(mesh.uvs[uv] || [0, 0]));
        const [indices, values] = packWeights(mesh.maps[vertex], point);
        joints.push(...indices);
        influences.push(...values);
      }
      indexBuffer.push(unique.get(key));
    }
  }
}
if (positions.length / 3 > 65535) throw new Error('Avatar exceeds 16-bit mesh index capacity');
const eye = (side) => normalize(joint(rig.bones[`eye.${side}`].head));
const meta = Buffer.from(JSON.stringify({ bones, groups, eyes: [eye('L'), eye('R')], vertices: positions.length / 3, indices: indexBuffer.length }));
const header = Buffer.alloc(4);
header.writeUInt32LE(meta.length, 0);
const padding = Buffer.alloc((4 - meta.length % 4) % 4);
const bytes = (array) => Buffer.from(array.buffer);
writeFileSync(output, Buffer.concat([
  header, meta, padding,
  bytes(Float32Array.from(positions)), bytes(Float32Array.from(normals)), bytes(Float32Array.from(uvs)),
  bytes(Uint8Array.from(joints)), bytes(Uint8Array.from(influences)), bytes(Uint16Array.from(indexBuffer))
]));
console.log(`Avatar: ${positions.length / 3} vertices, ${indexBuffer.length / 3} triangles, ${bones.length} bones`);
