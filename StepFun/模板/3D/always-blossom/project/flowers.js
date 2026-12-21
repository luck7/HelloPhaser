/* Flower geometry is shared across cards, emerging ink and finished arrangements.
   The scene owner may transform or remove a stem; these cached GPU assets are
   retained for reuse when customers restart an order or change a colour. */
import * as THREE from 'three';
export function createFlowerFactory(catalog,encodedFlowers){
  const geometryByShade = new Map();
  let material;
  function bytes(str) {
    return Uint8Array.from(atob(str), ch => ch.charCodeAt(0));
  }
  function linear(v) {
    v = Math.min(255, Math.max(0, v)) / 255;
    return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4);
  }
  function pigment(hex) {
    return [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2),16));
  }
  function geometry(i, shade) {
    const key = i + '/' + shade;
    if (geometryByShade.has(key)) return geometryByShade.get(key);
    const encoded = encodedFlowers[i];
    const v = bytes(encoded[0]), faces = bytes(encoded[1]);
    const view = new DataView(v.buffer), count = v.length / 13;
    const positions = new Float32Array(count * 3);
    const normals = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const opt = catalog[i].colors.map(pigment);
    for (let vertex = 0; vertex < count; vertex++) {
      const off = vertex * 13;
      for (let axis = 0; axis < 3; axis++) {
        const j = vertex * 3 + axis;
        positions[j] = view.getInt16(off + axis * 2, true) / 16000;
        normals[j] = view.getInt8(off + 6 + axis) / 125;
        const shift = shade && v[off + 12] ? opt[1][axis] - opt[0][axis] : 0;
        colors[j] = linear(v[off + 9 + axis] + shift);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(faces.buffer), 1));
    g.computeBoundingSphere();
    geometryByShade.set(key,g);
    return g;
  }
  return (index, shade = 0) => {
    if (!material) material = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: .77, metalness: 0, side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geometry(index, +!!shade), material);
    mesh.name = catalog[index].name;
    return mesh;
  };
}
