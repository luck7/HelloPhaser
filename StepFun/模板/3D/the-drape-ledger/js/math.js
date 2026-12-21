export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function v3(x = 0, y = 0, z = 0) { return [x, y, z]; }
export function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
export function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
export function scale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
export function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
export function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
export function length(a) { return Math.hypot(a[0], a[1], a[2]); }
export function normalize(a) {
  const n = length(a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
}
export function mix3(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }

export function mat4Identity() {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

export function mat4Multiply(a, b) {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      out[col * 4 + row] =
        a[row] * b[col * 4] +
        a[4 + row] * b[col * 4 + 1] +
        a[8 + row] * b[col * 4 + 2] +
        a[12 + row] * b[col * 4 + 3];
    }
  }
  return out;
}

export function perspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

export function cameraBasis(eye, forward) {
  const f = normalize(forward);
  const r = normalize(cross(f, [0, 0, 1]));
  const u = normalize(cross(r, f));
  return { eye, forward: f, right: r, up: u };
}

export function viewMatrix(eye, forward, up) {
  const f = normalize(forward);
  const r = normalize(cross(f, [0, 0, 1]));
  const u = up ? normalize(up) : normalize(cross(r, f));
  return new Float32Array([
    r[0], u[0], -f[0], 0,
    r[1], u[1], -f[1], 0,
    r[2], u[2], -f[2], 0,
    -dot(r, eye), -dot(u, eye), dot(f, eye), 1,
  ]);
}

export function makeCamera(eye, yaw, pitch, aspect, fovY = 62 * Math.PI / 180, near = 0.075, far = 82) {
  const forward = [
    Math.sin(yaw) * Math.cos(pitch),
    Math.cos(yaw) * Math.cos(pitch),
    Math.sin(pitch),
  ];
  const basis = cameraBasis(eye, forward);
  const view = viewMatrix(eye, forward, basis.up);
  const proj = perspective(fovY, aspect, near, far);
  return { ...basis, vp: mat4Multiply(proj, view), aspect, fovY, near, far };
}

export function cameraFromEyeForward(eye, forward, aspect) {
  const basis = cameraBasis(eye, forward);
  const view = viewMatrix(eye, forward, basis.up);
  const proj = perspective(62 * Math.PI / 180, aspect, 0.075, 82);
  return { ...basis, vp: mat4Multiply(proj, view), aspect };
}

export function cropMatrix(base, cropX, cropY) {
  const out = new Float32Array(base);
  for (let i = 0; i < 4; i++) {
    out[i] *= cropX;
    out[4 + i] *= cropY;
  }
  return out;
}

export function frustumPlanes(vp) {
  const m = vp;
  return [
    [m[3] + m[0], m[7] + m[4], m[11] + m[8], m[15] + m[12]],
    [m[3] - m[0], m[7] - m[4], m[11] - m[8], m[15] - m[12]],
    [m[3] + m[1], m[7] + m[5], m[11] + m[9], m[15] + m[13]],
    [m[3] - m[1], m[7] - m[5], m[11] - m[9], m[15] - m[13]],
    [m[3] + m[2], m[7] + m[6], m[11] + m[10], m[15] + m[14]],
    [m[3] - m[2], m[7] - m[6], m[11] - m[10], m[15] - m[14]],
  ];
}

export function aabbInFrustum(planes, min, max) {
  for (const p of planes) {
    const x = p[0] >= 0 ? max[0] : min[0];
    const y = p[1] >= 0 ? max[1] : min[1];
    const z = p[2] >= 0 ? max[2] : min[2];
    if (p[0] * x + p[1] * y + p[2] * z + p[3] < 0) return false;
  }
  return true;
}

export function lerpArray(a, b, t, out = new Float32Array(a.length)) {
  for (let i = 0; i < a.length; i++) out[i] = lerp(a[i], b[i], t);
  return out;
}
