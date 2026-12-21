import * as THREE from '../vendor/three.module.js';

const COLORS = {
  plaster: 0xb9ad96,
  plasterLight: 0xcabfa8,
  floor: 0x8b8170,
  floorDark: 0x6f6658,
  iron: 0x2d332f,
  wood: 0x5a3d29,
  woodLight: 0x8a6544,
  wine: 0x4a1822,
  brass: 0xb88a4a,
  fabric: 0x9b8b72,
  glass: 0xb7c6c4,
};

function standard(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.86, metalness: 0.02, ...options });
}

function box(parent, size, position, material, rotation = null) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  if (rotation) mesh.rotation.set(...rotation);
  parent.add(mesh);
  return mesh;
}

function cylinder(parent, radiusTop, radiusBottom, height, position, material, segments = 10) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function sphere(parent, radius, position, material, segments = 12) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, segments, 8), material);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function beam(parent, start, end, radius, material) {
  const a = new THREE.Vector3(...start);
  const b = new THREE.Vector3(...end);
  const direction = b.clone().sub(a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 6), material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  parent.add(mesh);
  return mesh;
}

function contactShadow(parent, x, y, width, depth, opacity = 0.14) {
  const material = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
  mesh.position.set(x, y, 0.012);
  parent.add(mesh);
}

function table(parent, x, y, width, depth, height, wood = COLORS.wood) {
  const material = standard(wood);
  contactShadow(parent, x, y, width * 1.15, depth * 1.15);
  box(parent, [width, depth, 0.09], [x, y, height], material);
  const legX = width * 0.39;
  const legY = depth * 0.36;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) box(parent, [0.07, 0.07, height], [x + sx * legX, y + sy * legY, height / 2], material);
  }
}

function mannequin(parent, x, y, color = COLORS.fabric, scale = 1) {
  const group = new THREE.Group();
  group.position.set(x, y, 0);
  group.scale.setScalar(scale);
  parent.add(group);
  const material = standard(color);
  contactShadow(group, 0, 0, 0.8, 0.8, 0.16);
  cylinder(group, 0.2, 0.24, 0.08, [0, 0, 0.04], standard(COLORS.iron));
  cylinder(group, 0.045, 0.045, 0.72, [0, 0, 0.42], standard(COLORS.iron));
  cylinder(group, 0.17, 0.24, 0.62, [0, 0, 1.02], material);
  cylinder(group, 0.24, 0.34, 0.56, [0, 0, 0.62], material);
  sphere(group, 0.115, [0, 0, 1.43], standard(0xb8a084));
  beam(group, [-0.18, 0, 1.25], [-0.28, 0, 0.92], 0.045, material);
  beam(group, [0.18, 0, 1.25], [0.28, 0, 0.92], 0.045, material);
}

function bookshelf(parent, x, y, width, height) {
  const material = standard(COLORS.wood);
  contactShadow(parent, x, y, width * 1.1, 0.9);
  box(parent, [width, 0.08, height], [x, y + 0.38, height / 2], material);
  for (const sx of [-1, 1]) box(parent, [0.08, 0.72, height], [x + sx * width / 2, y, height / 2], material);
  const bookColors = [0x4a1822, 0x293b34, 0x6b4a2f, 0x3a2f2a, 0x7a6a4f];
  for (let shelf = 0; shelf < 4; shelf++) {
    const z = 0.18 + shelf * (height - 0.25) / 4;
    box(parent, [width - 0.1, 0.62, 0.05], [x, y, z], material);
    for (let i = 0; i < 12; i++) {
      const bookWidth = 0.07 + (i % 3) * 0.012;
      const bookHeight = 0.26 + ((i * 7 + shelf * 3) % 5) * 0.035;
      box(parent, [bookWidth, 0.34, bookHeight], [x - width * 0.42 + i * width * 0.073, y - 0.02, z + bookHeight / 2 + 0.03], standard(bookColors[(i + shelf) % bookColors.length]));
    }
  }
}

function archedWindowGeometry(x, centerY, baseZ, width, height) {
  const radius = width / 2;
  const spring = height - radius;
  const shape = new THREE.Shape();
  shape.moveTo(-radius, 0);
  shape.lineTo(-radius, spring);
  shape.absarc(0, spring, radius, Math.PI, 0, true);
  shape.lineTo(radius, 0);
  shape.closePath();
  const geometry = new THREE.ShapeGeometry(shape, 10);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i);
    const v = position.getY(i);
    position.setXYZ(i, x, centerY + u, baseZ + v);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function windowBay(parent, centerY, index) {
  const x = -3.72;
  const width = 2.82;
  const height = 3.72;
  const baseZ = 0.62;
  const glass = new THREE.Mesh(archedWindowGeometry(x, centerY, baseZ, width, height), new THREE.MeshBasicMaterial({ color: COLORS.glass, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
  parent.add(glass);
  const frame = standard(COLORS.iron);
  const radius = width / 2;
  const spring = baseZ + height - radius;
  beam(parent, [x, centerY - radius, baseZ], [x, centerY - radius, spring], 0.028, frame);
  beam(parent, [x, centerY + radius, baseZ], [x, centerY + radius, spring], 0.028, frame);
  beam(parent, [x, centerY - radius, baseZ], [x, centerY + radius, baseZ], 0.032, frame);
  beam(parent, [x, centerY - radius, baseZ + 1.55], [x, centerY + radius, baseZ + 1.55], 0.022, frame);
  beam(parent, [x, centerY, baseZ], [x, centerY, baseZ + height], 0.022, frame);
  for (let i = 0; i <= 10; i++) {
    const angle = Math.PI - i / 10 * Math.PI;
    const y = centerY + Math.cos(angle) * radius;
    const z = spring + Math.sin(angle) * radius;
    if (i === 0) continue;
    const prevAngle = Math.PI - (i - 1) / 10 * Math.PI;
    const py = centerY + Math.cos(prevAngle) * radius;
    const pz = spring + Math.sin(prevAngle) * radius;
    beam(parent, [x, py, pz], [x, y, z], 0.026, frame);
  }
  // Pale exterior beyond the glass.
  box(parent, [0.04, width, height], [x - 0.08, centerY, baseZ + height / 2], new THREE.MeshBasicMaterial({ color: index % 2 ? 0xc7c0ae : 0xb8b19f }));
}

export class ProceduralAtelier {
  constructor(assets) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9aa4a3);
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.buildShell();
    this.buildFurniture(assets);
    this.buildLights();
  }

  buildShell() {
    const plaster = standard(COLORS.plaster);
    const lightPlaster = standard(COLORS.plasterLight);
    const floor = standard(COLORS.floor);
    const iron = standard(COLORS.iron);
    box(this.group, [9.2, 19.1, 0.18], [0, 2.95, -0.09], floor);
    box(this.group, [9.2, 19.1, 0.16], [0, 2.95, 5.42], lightPlaster);
    box(this.group, [0.22, 19.1, 5.4], [4.55, 2.95, 2.7], plaster);
    box(this.group, [9.2, 0.22, 5.4], [0, 12.48, 2.7], plaster);
    box(this.group, [9.2, 0.22, 5.4], [0, -6.58, 2.7], plaster);

    // Left arcade wall.
    box(this.group, [0.22, 19.1, 0.62], [-3.82, 2.95, 0.31], plaster);
    box(this.group, [0.22, 19.1, 0.72], [-3.82, 2.95, 5.02], plaster);
    for (let i = 0; i < 6; i++) {
      const y = -4.6 + i * 3.08;
      windowBay(this.group, y, i);
      box(this.group, [0.26, 0.26, 4.6], [-3.8, y + 1.54, 2.75], plaster);
    }

    // Wainscot panels on the right wall.
    for (let i = 0; i < 10; i++) {
      const y = -5.3 + i * 1.85;
      box(this.group, [0.05, 1.55, 1.05], [4.41, y, 0.62], standard(0xa89b83));
      box(this.group, [0.06, 1.62, 0.05], [4.38, y, 1.18], lightPlaster);
    }

    // Mezzanine and railing.
    box(this.group, [3.0, 9.0, 0.18], [3.0, 7.9, 2.63], standard(COLORS.woodLight));
    box(this.group, [0.12, 9.0, 0.12], [1.48, 7.9, 3.72], iron);
    box(this.group, [0.1, 9.0, 0.1], [1.48, 7.9, 3.12], iron);
    for (let i = 0; i < 24; i++) box(this.group, [0.035, 0.035, 0.72], [1.48, 3.5 + i * 0.38, 3.42], iron);

    // Stair.
    for (let i = 0; i < 16; i++) {
      const height = (i + 1) * 0.17;
      box(this.group, [1.12, 0.276, height], [3.55, -0.94 + i * 0.276, height / 2], standard(COLORS.woodLight));
    }
    beam(this.group, [2.96, -1.0, 0.9], [2.96, 3.42, 3.62], 0.035, iron);
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      box(this.group, [0.03, 0.03, 0.8], [2.96, -0.9 + t * 4.3, 0.9 + t * 2.72], iron);
    }

    // Floor joints.
    for (let i = 0; i < 13; i++) box(this.group, [9.0, 0.012, 0.006], [0, -5.8 + i * 1.45, 0.006], standard(COLORS.floorDark));
    for (let i = 0; i < 7; i++) box(this.group, [0.012, 18.8, 0.006], [-4.2 + i * 1.4, 2.95, 0.006], standard(COLORS.floorDark));
  }

  buildFurniture(assets) {
    table(this.group, -0.72, -2.18, 1.25, 1.0, 0.92, COLORS.woodLight);
    const book = new THREE.Group();
    book.position.set(-0.72, -2.18, 1.02);
    book.rotation.z = -0.18;
    this.group.add(book);
    box(book, [0.64, 0.88, 0.11], [0, 0, 0.09], standard(COLORS.wine));
    const coverTexture = new THREE.Texture(assets.images.get('cover'));
    coverTexture.flipY = true;
    coverTexture.needsUpdate = true;
    const cover = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.86), new THREE.MeshBasicMaterial({ map: coverTexture }));
    cover.position.z = 0.148;
    book.add(cover);

    table(this.group, 0.45, 2.45, 2.15, 1.15, 0.82);
    table(this.group, 0.45, 5.55, 2.15, 1.15, 0.82);
    table(this.group, -1.2, 8.7, 1.8, 1.0, 0.82);
    bookshelf(this.group, 3.95, 6.2, 1.0, 2.25);
    bookshelf(this.group, 3.95, 10.6, 1.0, 2.25);
    mannequin(this.group, -3.0, 0.8, 0xa59478, 1.0);
    mannequin(this.group, -2.1, 1.4, 0x6f5545, 0.92);
    mannequin(this.group, 1.2, 8.8, 0x3d4742, 1.0);
    mannequin(this.group, 2.2, 9.4, 0x7a6a55, 0.9);

    // Fabric rolls and cutting table clutter.
    for (let i = 0; i < 5; i++) cylinder(this.group, 0.09, 0.09, 0.55, [-0.25 + i * 0.22, 2.35, 0.94], standard([0x8d7c64, 0x4a1822, 0x38443e, 0xb0a084, 0x6b4a2f][i]), 10);
    box(this.group, [0.48, 0.34, 0.025], [0.75, 2.55, 0.88], standard(0xd8cdb7), [0, 0.12, 0]);
  }

  buildLights() {
    this.scene.add(new THREE.AmbientLight(0xfff1d6, 1.25));
    const sun = new THREE.DirectionalLight(0xffd39a, 2.1);
    sun.position.set(-8, -2, 9);
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight(0xb7c6d0, 0.65);
    fill.position.set(5, 8, 6);
    this.scene.add(fill);
  }
}
