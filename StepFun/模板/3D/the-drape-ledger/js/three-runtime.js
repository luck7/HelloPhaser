import * as THREE from '../vendor/three.module.js';
import { clamp, smoothstep } from './math.js';
import { ProceduralAtelier } from './procedural-atelier.js';

const FLOAT = 5126;
const FLOAT_VEC2 = 35664;
const FLOAT_VEC3 = 35665;
const FLOAT_VEC4 = 35666;
const FLOAT_MAT4 = 35676;

function matrixFrom(value) { return new THREE.Matrix4().fromArray(value); }
function vectorFrom(type, value) {
  if (type === FLOAT_VEC2) return new THREE.Vector2(value[0], value[1]);
  if (type === FLOAT_VEC3) return new THREE.Vector3(value[0], value[1], value[2]);
  return new THREE.Vector4(value[0], value[1], value[2], value[3]);
}

function blendFactor(value) {
  if (value === 0) return THREE.ZeroFactor;
  if (value === 1) return THREE.OneFactor;
  if (value === 768) return THREE.SrcColorFactor;
  if (value === 769) return THREE.OneMinusSrcColorFactor;
  if (value === 770) return THREE.SrcAlphaFactor;
  if (value === 771) return THREE.OneMinusSrcAlphaFactor;
  if (value === 772) return THREE.DstAlphaFactor;
  if (value === 773) return THREE.OneMinusDstAlphaFactor;
  if (value === 774) return THREE.DstColorFactor;
  if (value === 775) return THREE.OneMinusDstColorFactor;
  if (value === 776) return THREE.SrcAlphaSaturateFactor;
  return THREE.ZeroFactor;
}

function interleavedGeometry(data, strideBytes, attributes, index = null) {
  const buffer = new THREE.InterleavedBuffer(data, strideBytes / 4);
  const geometry = new THREE.BufferGeometry();
  for (const [name, size, offsetBytes, normalized] of attributes) {
    geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, size, offsetBytes / 4, normalized));
  }
  if (index) geometry.setIndex(new THREE.BufferAttribute(index, 1));
  return geometry;
}

export class ThreeRuntimeRenderer {
  constructor(canvas, gl, assets) {
    this.canvas = canvas;
    this.gl = gl;
    this.assets = assets;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      context: gl,
      alpha: false,
      antialias: true,
      depth: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.renderer.autoClear = false;
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererName = debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : '';
    const params = new URLSearchParams(window.location.search);
    this.lowQuality = !params.has('hq') && (/swiftshader|llvmpipe|software/i.test(rendererName) || params.has('low'));
    if (this.lowQuality) this.disableShadows = true;
    this.scene = new THREE.Scene();
    this.camera = new THREE.Camera();
    this.materials = new Map();
    this.meshes = new Map();
    this.geometries = new Map();
    this.textures = new Map();
    this.pixel = 1;
    this.lastStaticShadowTime = -Infinity;
    this.crossfadeStart = 0;
    this.crossfadeActive = false;
    this.disableShadows = this.disableShadows || new URLSearchParams(window.location.search).has('noshadow');
    this.disableAtmosphere = new URLSearchParams(window.location.search).has('noatmosphere');
    this.counts = {
      leaves: assets.content.leafCount,
      shards: assets.content.shardCount,
      dust: assets.content.dustCount,
      shadowLeaves: 3294,
      tears: 10080,
      solarDust: 2300,
      halo: 4,
    };
    if (this.lowQuality) {
      this.counts.leaves = Math.floor(this.counts.leaves * 0.22);
      this.counts.shards = Math.floor(this.counts.shards * 0.25);
      this.counts.dust = Math.floor(this.counts.dust * 0.25);
      this.counts.tears = Math.floor(this.counts.tears * 0.30);
      this.counts.solarDust = Math.floor(this.counts.solarDust * 0.25);
    }
  }

  async init() {
    this.shadowTarget = new THREE.WebGLRenderTarget(2048, 2560, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    });
    this.shadowTarget.texture.generateMipmaps = false;
    this.pickTarget = new THREE.WebGLRenderTarget(512, 320, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    });
    this.screenTarget = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    });
    await this.createTextures();
    this.createGeometries();
    this.createMaterials();
    this.procedural = new ProceduralAtelier(this.assets);
    if (!this.disableAtmosphere) this.createProceduralAtmosphere();
    this.createCrossfade();
    this.resize();
  }

  async createTextures() {
    for (const [id, path] of Object.entries(this.assets.manifest.textures)) {
      if (!path) continue;
      const source = this.assets.images.get(id);
      if (!source) continue;
      let texture;
      if (id === 'depthAtlas') {
        texture = new THREE.DataTexture(source.data, source.width, source.height, THREE.LuminanceAlphaFormat, THREE.UnsignedByteType);
        texture.flipY = false;
        texture.minFilter = THREE.NearestFilter;
        texture.magFilter = THREE.NearestFilter;
      } else {
        texture = new THREE.Texture(source);
        texture.flipY = true;
        const mipmapped = id === 'cover' || id === 'pages';
        texture.minFilter = mipmapped ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = mipmapped;
      }
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.needsUpdate = true;
      this.textures.set(id, texture);
    }
  }

  createGeometries() {
    const scene = this.assets.scene;
    const view = new DataView(scene.vertices.buffer, scene.vertices.byteOffset, scene.vertices.byteLength);
    const points = new Int16Array(scene.vertexCount * 3);
    const tints = new Uint8Array(scene.vertexCount * 3);
    const faces = new Int8Array(scene.vertexCount * 2);
    const materials = new Uint8Array(scene.vertexCount);
    for (let i = 0; i < scene.vertexCount; i++) {
      const offset = i * 12;
      points[i * 3] = view.getInt16(offset, true);
      points[i * 3 + 1] = view.getInt16(offset + 2, true);
      points[i * 3 + 2] = view.getInt16(offset + 4, true);
      tints[i * 3] = scene.vertices[offset + 6];
      tints[i * 3 + 1] = scene.vertices[offset + 7];
      tints[i * 3 + 2] = scene.vertices[offset + 8];
      materials[i] = scene.vertices[offset + 9];
      faces[i * 2] = view.getInt8(offset + 10);
      faces[i * 2 + 1] = view.getInt8(offset + 11);
    }
    const roomGeometry = new THREE.BufferGeometry();
    roomGeometry.setAttribute('point', new THREE.BufferAttribute(points, 3, false));
    roomGeometry.setAttribute('tint', new THREE.BufferAttribute(tints, 3, true));
    roomGeometry.setAttribute('material', new THREE.BufferAttribute(materials, 1, false));
    roomGeometry.setAttribute('face', new THREE.BufferAttribute(faces, 2, true));
    roomGeometry.setIndex(new THREE.BufferAttribute(scene.indices, 1));
    this.geometries.set('scene', roomGeometry);

    const definitions = {
      leaves: [20, [['uv', 2, 0, false], ['id', 1, 8, false], ['side', 1, 12, false], ['offsetZ', 1, 16, false]]],
      shards: [44, [['corner', 2, 0, false], ['sourceUV', 2, 8, false], ['start', 3, 16, false], ['rnd', 4, 28, false]]],
      dust: [36, [['start', 3, 0, false], ['sourceUV', 2, 12, false], ['rnd', 4, 20, false]]],
      solarDust: [16, [['seed', 4, 0, false]]],
      shadowLeaves: [12, [['uv', 2, 0, false], ['id', 1, 8, false]]],
      tears: [36, [['uv', 2, 0, false], ['centre', 2, 8, false], ['layer', 1, 16, false], ['seed', 4, 20, false]]],
      halo: [8, [['pos', 2, 0, false]]],
      pickBox: [12, [['point', 3, 0, false]]],
    };
    for (const [name, [stride, attributes]] of Object.entries(definitions)) {
      const geometry = interleavedGeometry(this.assets.bufferData.get(name), stride, attributes);
      if (name === 'halo') geometry.setIndex([0, 1, 2, 2, 1, 3]);
      this.geometries.set(name, geometry);
    }
  }

  createMaterials() {
    for (const [name, { vert, frag }] of Object.entries(this.assets.shaders)) {
      const template = this.findPassAnywhere(name);
      const uniforms = this.createUniforms();
      const material = new THREE.RawShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        uniforms,
        side: THREE.DoubleSide,
        depthTest: true,
        depthWrite: template ? !!template.depthWrite : true,
        transparent: template ? !!template.blend : false,
        blending: template && template.blend ? THREE.CustomBlending : THREE.NoBlending,
        toneMapped: false,
      });
      if (template && template.blend) {
        material.blendSrc = blendFactor(template.blend[0]);
        material.blendDst = blendFactor(template.blend[1]);
        material.blendEquation = THREE.AddEquation;
        material.blendSrcAlpha = blendFactor(template.blend[0]);
        material.blendDstAlpha = blendFactor(template.blend[1]);
      }
      this.materials.set(name, material);
    }
  }

  createUniforms() {
    const uniforms = {
      vp: { value: new THREE.Matrix4() },
      VP: { value: new THREE.Matrix4() },
      ray: { value: new THREE.Vector3() },
      tangent: { value: new THREE.Vector3() },
      skyUp: { value: new THREE.Vector3() },
      phase: { value: 0 },
      liftShot: { value: 0 },
      dayTime: { value: 0 },
      shadowPixel: { value: 1 / 2048 },
      visitor: { value: new THREE.Vector3() },
      cameras: { value: Array.from({ length: 7 }, () => new THREE.Matrix4()) },
      eyes: { value: Array.from({ length: 7 }, () => new THREE.Vector4()) },
      crop: { value: new THREE.Vector2(1, 1) },
      time: { value: 0 },
      eye: { value: new THREE.Vector3() },
      camR: { value: new THREE.Vector3() },
      camU: { value: new THREE.Vector3() },
      camF: { value: new THREE.Vector3() },
      widePass: { value: 0 },
      reform: { value: 0 },
      second: { value: 0 },
      mode: { value: 0 },
      amount: { value: 0 },
      pixel: { value: 1 },
      photo0: { value: null },
      photo1: { value: null },
      photo2: { value: null },
      photo3: { value: null },
      photo4: { value: null },
      photo5: { value: null },
      shadowMap: { value: this.shadowTarget.texture },
      metric: { value: this.textures.get('depthAtlas') },
      leather: { value: this.textures.get('cover') },
      pages: { value: this.textures.get('pages') },
      snapshot: { value: this.textures.get('wide') },
    };
    return uniforms;
  }

  findPassAnywhere(program) {
    for (const spec of this.assets.specs.values()) {
      const pass = spec.passes.find((entry) => entry.program === program);
      if (pass) return pass;
    }
    return null;
  }

  geometryFor(program) {
    if (program === 'roomProgram') return 'scene';
    if (program === 'leavesProg') return 'leaves';
    if (program === 'shard') return 'shards';
    if (program === 'spark') return 'dust';
    if (program === 'daylightMotes') return 'solarDust';
    if (program === 'folioCaster') return 'shadowLeaves';
    if (program === 'tearCaster') return 'tears';
    if (program === 'bookTear') return 'tears';
    if (program === 'haloMesh') return 'halo';
    if (program === 'sunCaster') return 'scene';
    if (program === 'roomPick') return 'scene';
    if (program === 'bookPick') return 'pickBox';
    return null;
  }

  createProceduralAtmosphere() {
    const count = 420;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 4);
    let state = 0x9e3779b9;
    const random = () => {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return (state >>> 0) / 4294967296;
    };
    for (let i = 0; i < count; i++) {
      positions[i * 3] = -3.45 + random() * 6.2;
      positions[i * 3 + 1] = -5.6 + random() * 17.2;
      positions[i * 3 + 2] = 0.45 + random() * 4.5;
      seeds[i * 4] = random();
      seeds[i * 4 + 1] = random();
      seeds[i * 4 + 2] = random();
      seeds[i * 4 + 3] = random();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color: 0xd8b77a,
      size: 0.012,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.atmosphere = new THREE.Points(geometry, material);
    this.atmosphere.frustumCulled = false;
    this.atmosphereSeeds = seeds;
    this.atmosphereBase = positions.slice();
  }

  createCrossfade() {
    this.previousTexture = new THREE.CanvasTexture(this.canvas);
    this.previousTexture.flipY = true;
    this.previousTexture.generateMipmaps = false;
    this.previousTexture.minFilter = THREE.LinearFilter;
    this.previousTexture.magFilter = THREE.LinearFilter;
    const material = new THREE.ShaderMaterial({
      uniforms: {
        previousFrame: { value: this.previousTexture },
        opacity: { value: 1 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }
      `,
      fragmentShader: `
        precision mediump float;
        varying vec2 vUv;
        uniform sampler2D previousFrame;
        uniform float opacity;
        void main(){ gl_FragColor=vec4(texture2D(previousFrame,vUv).rgb,opacity); }
      `,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NormalBlending,
      toneMapped: false,
    });
    this.crossfadeScene = new THREE.Scene();
    this.crossfadeCamera = new THREE.Camera();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    this.crossfadeScene.add(quad);
    this.crossfadeMaterial = material;

    this.blitMaterial = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: this.screenTarget.texture } },
      vertexShader: `
        varying vec2 vUv;
        void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }
      `,
      fragmentShader: `
        precision mediump float;
        varying vec2 vUv;
        uniform sampler2D tDiffuse;
        void main(){ gl_FragColor=texture2D(tDiffuse,vUv); }
      `,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.blitScene = new THREE.Scene();
    this.blitCamera = new THREE.Camera();
    const blitQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blitMaterial);
    blitQuad.frustumCulled = false;
    this.blitScene.add(blitQuad);
  }

  resize() {
    this.pixel = this.canvas.height / 600;
    const pickWidth = Math.min(this.canvas.width, 512);
    const pickHeight = Math.max(1, Math.round(pickWidth * this.canvas.height / this.canvas.width));
    this.pickTarget.setSize(pickWidth, pickHeight);
    this.screenTarget.setSize(this.canvas.width, this.canvas.height);
    this.renderer.setViewport(0, 0, this.canvas.width, this.canvas.height);
  }

  syncState() { this.renderer.state.reset(); }

  setUniform(name, type, value) {
    const uniforms = this.materials.get(this.currentProgram).uniforms;
    if (name === 'cameras[0]') {
      for (let i = 0; i < 7; i++) uniforms.cameras.value[i].fromArray(value, i * 16);
      return;
    }
    if (name === 'eyes[0]') {
      for (let i = 0; i < 7; i++) uniforms.eyes.value[i].set(value[i * 4], value[i * 4 + 1], value[i * 4 + 2], value[i * 4 + 3]);
      return;
    }
    const uniform = uniforms[name];
    if (!uniform) return;
    if (type === FLOAT) uniform.value = Array.isArray(value) || ArrayBuffer.isView(value) ? value[0] : value;
    else if (type === FLOAT_VEC2) uniform.value.set(value[0], value[1]);
    else if (type === FLOAT_VEC3) uniform.value.set(value[0], value[1], value[2]);
    else if (type === FLOAT_VEC4) uniform.value.set(value[0], value[1], value[2], value[3]);
    else if (type === FLOAT_MAT4) uniform.value.fromArray(value);
  }

  applyPass(pass, overrides = {}, samplers = null) {
    this.currentProgram = pass.program;
    const uniforms = { ...pass.uniforms };
    for (const [name, value] of Object.entries(overrides)) {
      const base = pass.uniforms[name];
      if (base) uniforms[name] = { type: base.type, value };
    }
    for (const [name, desc] of Object.entries(uniforms)) this.setUniform(name, desc.type, desc.value);
    const material = this.materials.get(pass.program);
    const samplerMap = samplers || pass.samplers || {};
    for (const [name, [, id]] of Object.entries(samplerMap)) {
      if (material.uniforms[name]) material.uniforms[name].value = id === 'shadowAtlas' ? this.shadowTarget.texture : this.textures.get(id);
    }
  }

  drawGeometry(program, geometryName, draws) {
    const geometry = this.geometries.get(geometryName);
    const material = this.materials.get(program);
    if (!geometry || !material) return;
    for (const [mode, first, count, indexed] of draws) {
      this.scene.clear();
      const object = mode === 0 ? new THREE.Points(geometry, material) : new THREE.Mesh(geometry, material);
      object.frustumCulled = false;
      if (indexed) geometry.setDrawRange(first / 4, count);
      else geometry.setDrawRange(first, count);
      this.scene.add(object);
      this.renderer.render(this.scene, this.camera);
    }
  }

  sunUniforms(dayTime) {
    const ray = new THREE.Vector3(1, 0.15 + 0.015 * Math.sin(dayTime * 0.022), -0.662 + 0.008 * Math.sin(dayTime * 0.019)).normalize();
    const tangent = new THREE.Vector3(-ray.y, ray.x, 0).normalize();
    const skyUp = new THREE.Vector3().crossVectors(ray, tangent);
    return { ray: ray.toArray(), tangent: tangent.toArray(), skyUp: skyUp.toArray() };
  }

  visibleClusterDraws(vp) {
    const planes = frustumPlanesLocal(vp);
    const draws = [];
    let offset = 0;
    let runStart = -1;
    let runCount = 0;
    for (const cluster of this.assets.clusters) {
      const count = cluster[6];
      const min = [cluster[0] * 0.001, cluster[1] * 0.001, cluster[2] * 0.001];
      const max = [cluster[3] * 0.001, cluster[4] * 0.001, cluster[5] * 0.001];
      if (aabbInFrustumLocal(planes, min, max)) {
        if (runStart < 0) runStart = offset;
        runCount += count;
      } else if (runStart >= 0) {
        draws.push([4, runStart, runCount, true]);
        runStart = -1;
        runCount = 0;
      }
      offset += count * 4;
    }
    if (runStart >= 0) draws.push([4, runStart, runCount, true]);
    if (!draws.length) draws.push([4, 0, this.assets.scene.indexCount, true]);
    return draws;
  }

  stageForTime(t) {
    if (t < 5.7) return 'entrance';
    if (t < 10.45) return 'cover';
    if (t < 19.05) return 'unwind';
    if (t < 25.72) return 'assembly';
    if (t < 29.8) return 'release';
    if (t < 35.4) return 'burn';
    return 'restore';
  }

  isOverhead(t) { return (t >= 10.45 && t < 19.05) || (t >= 25.72 && t < 29.8); }

  selectProbes(camera) {
    const scored = this.assets.probes.map((probe) => {
      const delta = new THREE.Vector3().fromArray(probe.eye).sub(new THREE.Vector3().fromArray(camera.eye));
      const distance = delta.length();
      const direction = delta.normalize();
      const forward = new THREE.Vector3().fromArray(camera.forward);
      const agreement = direction.dot(forward);
      return { probe, score: distance * 0.63 + 2.2 * (1 - agreement) };
    });
    scored.sort((a, b) => a.score - b.score);
    return scored.slice(0, 6).map((entry) => entry.probe);
  }

  probeUniforms(selected) {
    const cameras = new Float32Array(16 * 7);
    const eyes = new Float32Array(4 * 7);
    selected.forEach((probe, index) => {
      cameras.set(probe.m, index * 16);
      eyes.set([probe.eye[0], probe.eye[1], probe.eye[2], probe.index], index * 4);
    });
    const overhead = this.assets.cameras.get('overhead');
    cameras.set(overhead.m, 6 * 16);
    eyes.set([overhead.eye[0], overhead.eye[1], overhead.eye[2], 0], 6 * 4);
    return { cameras, eyes };
  }

  dynamicProbeSamplers(selected) {
    const samplers = {};
    selected.forEach((probe, index) => { samplers[`photo${index}`] = [index, `probe${String(probe.index).padStart(2, '0')}`]; });
    samplers.shadowMap = [6, 'shadowAtlas'];
    samplers.metric = [7, 'depthAtlas'];
    return samplers;
  }

  render(camera, t, dayTime, options = {}) {
    this.renderer.state.reset();
    this.camera.projectionMatrix.fromArray(camera.vp);
    this.camera.matrixWorld.identity();
    this.camera.matrixWorldInverse.identity();
    const spec = this.assets.specs.get(this.stageForTime(t));
    const overhead = this.isOverhead(t);
    const sun = this.sunUniforms(dayTime);
    const crop = camera.crop || [1, 1];
    const widePass = t >= 17 && t < 36.45 ? 1 : 0;
    const reform = smoothstep(35.4, 36.8, t);
    const effectCamera = options.effectCamera || camera;
    const roomPassTemplate = spec.passes.find((pass) => pass.program === 'roomProgram');
    const selectedProbes = options.selectedProbes || (options.stageProbes ? null : this.selectProbes(camera));
    const probeData = options.stageProbes ? {
      cameras: roomPassTemplate.uniforms['cameras[0]'].value,
      eyes: roomPassTemplate.uniforms['eyes[0]'].value,
    } : this.probeUniforms(selectedProbes);

    if (!this.disableShadows && (options.forceShadow || dayTime - this.lastStaticShadowTime >= 2.8 || this.lastStaticShadowTime === -Infinity)) {
      this.renderer.setRenderTarget(this.shadowTarget);
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, 2048, 2048);
      this.renderer.setClearColor(0xffffff, 1);
      this.renderer.clear(true, true, false);
      const sunPass = this.assets.specs.get('entrance').passes.find((pass) => pass.program === 'sunCaster');
      this.applyPass(sunPass, sun);
      this.drawGeometry('sunCaster', 'scene', [[4, 0, this.assets.scene.indexCount, true]]);
      this.lastStaticShadowTime = dayTime;
    }

    const bookVisible = t < 13.8 || t > 35.4 || (t > 17 && t < 36.45);
    const tearWindows = [
      { second: 0, active: t > 10.7 && t < 17.9 },
      { second: 1, active: t > 25.4 && t < 32.7 },
    ];
    const dynamicShadows = [];
    if (!this.disableShadows && bookVisible) {
      const folioPass = spec.passes.find((pass) => pass.program === 'folioCaster') || this.assets.specs.get('entrance').passes.find((pass) => pass.program === 'folioCaster');
      dynamicShadows.push({
        pass: folioPass,
        overrides: { ...sun, time: t, eye: effectCamera.eye, camR: effectCamera.right, camU: effectCamera.up, camF: effectCamera.forward, widePass, reform },
        draws: [[4, 0, widePass ? this.counts.shadowLeaves : 108, false]],
      });
    }
    for (const window of tearWindows) {
      if (this.disableShadows || !window.active) continue;
      const tearSpec = window.second === 0 ? this.assets.specs.get('unwind') : this.assets.specs.get('release');
      const tearPass = tearSpec.passes.find((pass) => pass.program === 'tearCaster');
      if (tearPass) dynamicShadows.push({ pass: tearPass, overrides: { ...sun, time: t, second: window.second }, draws: [[4, 0, this.counts.tears, false]] });
    }
    if (dynamicShadows.length) {
      this.renderer.setRenderTarget(this.shadowTarget);
      this.renderer.setScissor(0, 2048, 512, 512);
      this.renderer.setScissorTest(true);
      this.renderer.setViewport(0, 2048, 512, 512);
      this.renderer.setClearColor(0xffffff, 1);
      this.renderer.clear(true, true, false);
      for (const shadow of dynamicShadows) {
        this.applyPass(shadow.pass, shadow.overrides);
        this.drawGeometry(shadow.pass.program, this.geometryFor(shadow.pass.program), shadow.draws);
      }
      this.renderer.setScissorTest(false);
    }

    this.renderer.setRenderTarget(this.screenTarget);
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, this.canvas.width, this.canvas.height);
    this.renderer.setClearColor(overhead ? 0x13110e : 0x737d82, 1);
    this.renderer.clear(true, true, false);
    if (this.lowQuality) this.renderer.render(this.procedural.scene, this.camera);
    const roomSamplers = options.stageProbes || overhead
      ? { ...roomPassTemplate.samplers }
      : this.dynamicProbeSamplers(selectedProbes);

    for (const pass of spec.passes.filter((entry) => entry.target === 'screen')) {
      const program = pass.program;
      if (program === 'roomProgram' && this.lowQuality) continue;
      if (program === 'leavesProg' && !bookVisible) continue;
      if (program === 'haloMesh' && !(t < 13.8 || t > 35.4)) continue;
      if (program === 'daylightMotes' && !(t < 12.5 || t > 35.8)) continue;
      if (program === 'spark' && !(t > 4.8 && t < 38.1)) continue;
      if (program === 'shard' && !(t > 9.5 && t < 37.3)) continue;
      if (program === 'bookTear') {
        const second = pass.uniforms.second.value[0];
        if (!(second === 0 ? t > 10.7 && t < 17.9 : t > 25.4 && t < 32.7)) continue;
      }
      const overrides = {
        ...sun,
        VP: camera.vp,
        vp: camera.vp,
        crop,
        time: t,
        phase: t,
        visitor: camera.eye,
        eye: effectCamera.eye,
        camR: effectCamera.right,
        camU: effectCamera.up,
        camF: effectCamera.forward,
        widePass,
        reform,
        liftShot: overhead ? 1 : 0,
        dayTime,
        shadowPixel: 1 / 2048,
        pixel: this.pixel,
        'cameras[0]': probeData.cameras,
        'eyes[0]': probeData.eyes,
      };
      if (program === 'haloMesh') {
        overrides.amount = t < 13.8 ? 0.74 + 0.22 * smoothstep(0, 6, t) : 0.96;
        overrides.mode = 0;
      }
      this.applyPass(pass, overrides, program === 'roomProgram' ? roomSamplers : null);
      let draws;
      if (program === 'roomProgram') draws = options.stageProbes ? roomPassTemplate.draws : this.visibleClusterDraws(camera.vp);
      else if (program === 'leavesProg') draws = [[4, 0, this.counts.leaves, false]];
      else if (program === 'shard') draws = [[4, 0, this.counts.shards, false]];
      else if (program === 'spark') draws = [[0, 0, this.counts.dust, false]];
      else if (program === 'daylightMotes') draws = [[0, 0, this.counts.solarDust, false]];
      else if (program === 'bookTear') draws = [[4, 0, this.counts.tears, false]];
      else if (program === 'haloMesh') draws = [[5, 0, this.counts.halo, false]];
      else draws = pass.draws;
      this.drawGeometry(program, this.geometryFor(program), draws);
    }

    if (!this.disableAtmosphere) this.renderAtmosphere(dayTime);
    this.blitToScreen();
  }

  blitToScreen() {
    this.renderer.setRenderTarget(null);
    this.renderer.setViewport(0, 0, this.canvas.width, this.canvas.height);
    this.renderer.render(this.blitScene, this.blitCamera);
  }

  proceduralPickDistance(camera, ndcX = 0, ndcY = 0) {
    const rect = this.canvas.getBoundingClientRect();
    const aspect = rect.width / rect.height;
    const forward = new THREE.Vector3().fromArray(camera.forward);
    const right = new THREE.Vector3().fromArray(camera.right);
    const up = new THREE.Vector3().fromArray(camera.up);
    const tangent = Math.tan(31 * Math.PI / 180);
    const direction = forward.clone()
      .addScaledVector(right, ndcX * tangent * aspect)
      .addScaledVector(up, ndcY * tangent)
      .normalize();
    const raycaster = new THREE.Raycaster(new THREE.Vector3().fromArray(camera.eye), direction);
    const hits = raycaster.intersectObject(this.procedural.group, true);
    const visible = hits.find((hit) => {
      const material = hit.object.material;
      return !material || !material.transparent || material.opacity >= 0.5;
    });
    return visible ? visible.distance : 999;
  }

  pick(clientX, clientY, camera) {
    this.renderer.state.reset();
    const target = this.pickTarget;
    this.renderer.setRenderTarget(target);
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, target.width, target.height);
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.clear(true, true, false);
    const roomPass = {
      target: 'screen',
      program: 'roomPick',
      viewport: [0, 0, target.width, target.height],
      blend: null,
      depthWrite: true,
      uniforms: { vp: { type: FLOAT_MAT4, value: camera.vp } },
      samplers: {},
      attrs: {},
      draws: this.visibleClusterDraws(camera.vp),
    };
    this.applyPass(roomPass, {});
    this.drawGeometry('roomPick', 'scene', roomPass.draws);
    const bookPass = {
      target: 'screen',
      program: 'bookPick',
      viewport: [0, 0, target.width, target.height],
      blend: null,
      depthWrite: true,
      uniforms: {
        VP: { type: FLOAT_MAT4, value: camera.vp },
        crop: { type: FLOAT_VEC2, value: camera.crop || [1, 1] },
        time: { type: FLOAT, value: [0] },
      },
      samplers: {},
      attrs: {},
      draws: [[4, 0, 36, false]],
    };
    this.applyPass(bookPass, {});
    this.drawGeometry('bookPick', 'pickBox', bookPass.draws);
    const rect = this.canvas.getBoundingClientRect();
    const px = clamp(Math.floor((clientX - rect.left) / rect.width * target.width), 0, target.width - 1);
    const py = clamp(Math.floor((clientY - rect.top) / rect.height * target.height), 0, target.height - 1);
    const pixel = new Uint8Array(4);
    this.renderer.readRenderTargetPixels(target, px, target.height - 1 - py, 1, 1, pixel);
    this.renderer.setRenderTarget(null);
    if (pixel[0] > 240 && pixel[2] > 240 && pixel[1] < 40) return { book: true, pixel };
    if (pixel[0] + pixel[1] + pixel[2] < 12) return { book: false, world: null, pixel };
    const world = [
      -4.5 + pixel[0] / 255 * 9.20,
      -6.6 + pixel[1] / 255 * 19.10,
      -0.25 + pixel[2] / 255 * 7.0,
    ];
    return { book: false, world, pixel };
  }

  renderAtmosphere(dayTime) {
    const position = this.atmosphere.geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const seed = this.atmosphereSeeds;
      position.array[i * 3] = this.atmosphereBase[i * 3] + Math.sin(dayTime * 0.21 + seed[i * 4] * 12) * 0.05;
      position.array[i * 3 + 1] = this.atmosphereBase[i * 3 + 1] + Math.cos(dayTime * 0.17 + seed[i * 4 + 1] * 15) * 0.06;
      position.array[i * 3 + 2] = this.atmosphereBase[i * 3 + 2] + Math.sin(dayTime * 0.25 + seed[i * 4 + 2] * 9) * 0.04;
    }
    position.needsUpdate = true;
    this.atmosphere.material.opacity = 0.12 + 0.06 * (0.5 + 0.5 * Math.sin(dayTime * 0.12));
    this.renderer.setRenderTarget(this.screenTarget);
    this.renderer.render(this.atmosphere, this.camera);
  }

  captureCrossfade() {
    this.previousTexture.needsUpdate = true;
    this.renderer.initTexture(this.previousTexture);
    this.crossfadeStart = performance.now();
    this.crossfadeActive = true;
  }

  drawCrossfade(now = performance.now()) {
    if (!this.crossfadeActive) return;
    const progress = clamp((now - this.crossfadeStart) / 340, 0, 1);
    if (progress >= 1) {
      this.crossfadeActive = false;
      return;
    }
    this.crossfadeMaterial.uniforms.opacity.value = 1 - smoothstep(0, 1, progress);
    this.renderer.setRenderTarget(null);
    this.renderer.setViewport(0, 0, this.canvas.width, this.canvas.height);
    this.renderer.render(this.crossfadeScene, this.crossfadeCamera);
  }
}

function frustumPlanesLocal(vp) {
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

function aabbInFrustumLocal(planes, min, max) {
  for (const p of planes) {
    const x = p[0] >= 0 ? max[0] : min[0];
    const y = p[1] >= 0 ? max[1] : min[1];
    const z = p[2] >= 0 ? max[2] : min[2];
    if (p[0] * x + p[1] * y + p[2] * z + p[3] < 0) return false;
  }
  return true;
}
