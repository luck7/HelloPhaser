import {
  aabbInFrustum, clamp, cropMatrix, frustumPlanes, lerpArray, normalize, smoothstep, sub,
} from './math.js';
import { ThreeRuntimeRenderer } from './three-runtime.js';

const FLOAT = 5126;
const UNSIGNED_BYTE = 5121;
const UNSIGNED_INT = 5125;
const FLOAT_VEC2 = 35664;
const FLOAT_VEC3 = 35665;
const FLOAT_VEC4 = 35666;
const FLOAT_MAT4 = 35676;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(message || 'Shader compilation failed');
  }
  return shader;
}

function createProgram(gl, vertexSource, fragmentSource) {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(message || 'Program link failed');
  }
  const uniforms = new Map();
  const attribs = new Map();
  const uniformCount = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < uniformCount; i++) {
    const info = gl.getActiveUniform(program, i);
    uniforms.set(info.name, gl.getUniformLocation(program, info.name));
  }
  const attribCount = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES);
  for (let i = 0; i < attribCount; i++) {
    const info = gl.getActiveAttrib(program, i);
    attribs.set(info.name, gl.getAttribLocation(program, info.name));
  }
  return { program, uniforms, attribs };
}

export class Renderer {
  constructor(canvas, assets) {
    this.canvas = canvas;
    this.assets = assets;
    this.gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: true,
      depth: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    if (!this.gl) throw new Error('WebGL 1 is not available in this browser.');
    this.gl.getExtension('OES_element_index_uint');
    this.programs = new Map();
    this.pixelRatio = 1;
    this.lastStaticShadowTime = -Infinity;
    this.crossfadeStart = 0;
    this.crossfadeActive = false;
    this.exactMode = false;
    this.counts = {
      leaves: assets.content.leafCount,
      shards: assets.content.shardCount,
      dust: assets.content.dustCount,
      shadowLeaves: 3294,
      tears: 10080,
      solarDust: 2300,
      halo: 4,
      pickBox: 36,
    };
  }

  async init() {
    for (const [name, { vert, frag }] of Object.entries(this.assets.shaders)) {
      this.programs.set(name, createProgram(this.gl, vert, frag));
    }
    this.createShadowTarget();
    this.createPickTarget();
    this.createCrossfade();
    this.three = new ThreeRuntimeRenderer(this.canvas, this.gl, this.assets);
    await this.three.init();
    this.resize();
  }

  createShadowTarget() {
    const gl = this.gl;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 2048, 2560, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, 2048, 2560);
    const framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('Unable to create the shadow framebuffer.');
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.shadowTarget = { framebuffer, texture, depth, width: 2048, height: 2560 };
  }

  createPickTarget() {
    const gl = this.gl;
    this.pickTarget = { framebuffer: gl.createFramebuffer(), texture: gl.createTexture(), depth: gl.createRenderbuffer(), width: 1, height: 1 };
    gl.bindTexture(gl.TEXTURE_2D, this.pickTarget.texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  createCrossfade() {
    const gl = this.gl;
    this.crossfadeTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.crossfadeTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const vertex = `
      attribute vec2 position;
      attribute vec2 texcoord;
      varying vec2 vTexcoord;
      void main(){ vTexcoord=texcoord; gl_Position=vec4(position,0.,1.); }
    `;
    const fragment = `
      precision mediump float;
      varying vec2 vTexcoord;
      uniform sampler2D previousFrame;
      uniform float opacity;
      void main(){ gl_FragColor=vec4(texture2D(previousFrame,vTexcoord).rgb,opacity); }
    `;
    this.crossfadeProgram = createProgram(gl, vertex, fragment);
    this.crossfadeBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.crossfadeBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -1, -1, 0, 0,
       1, -1, 1, 0,
      -1,  1, 0, 1,
       1,  1, 1, 1,
    ]), gl.STATIC_DRAW);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor((rect.width || window.innerWidth) * dpr));
    const height = Math.max(1, Math.floor((rect.height || window.innerHeight) * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.pixelRatio = dpr;
    this.pixel = height / 600;
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.crossfadeTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

    const pickWidth = Math.min(width, 1024);
    const pickHeight = Math.max(1, Math.round(pickWidth * height / width));
    this.pickTarget.width = pickWidth;
    this.pickTarget.height = pickHeight;
    gl.bindTexture(gl.TEXTURE_2D, this.pickTarget.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, pickWidth, pickHeight, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.pickTarget.depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, pickWidth, pickHeight);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pickTarget.framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.pickTarget.texture, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.pickTarget.depth);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('Unable to create the picking framebuffer.');
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.three?.resize();
  }

  bindTarget(target) {
    const gl = this.gl;
    if (target === 'shadowAtlas') {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowTarget.framebuffer);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
  }

  clearTarget(target, color, depth = true) {
    const gl = this.gl;
    this.bindTarget(target);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.colorMask(true, true, true, true);
    gl.clearColor(...color, 1);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | (depth ? gl.DEPTH_BUFFER_BIT : 0));
  }

  clearShadowRegion(x, y, width, height) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowTarget.framebuffer);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x, y, width, height);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.clearColor(1, 1, 1, 1);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.SCISSOR_TEST);
  }

  setUniform(program, name, type, value) {
    const gl = this.gl;
    let location = program.uniforms.get(name);
    if (!location && name.endsWith('[0]')) location = program.uniforms.get(name.slice(0, -3));
    if (location === null || location === undefined) return;
    if (type === FLOAT) {
      gl.uniform1f(location, Array.isArray(value) || ArrayBuffer.isView(value) ? value[0] : value);
    } else if (type === FLOAT_VEC2) {
      gl.uniform2fv(location, value);
    } else if (type === FLOAT_VEC3) {
      gl.uniform3fv(location, value);
    } else if (type === FLOAT_VEC4) {
      gl.uniform4fv(location, value);
    } else if (type === FLOAT_MAT4) {
      gl.uniformMatrix4fv(location, false, value);
    }
  }

  bindSamplers(program, samplers) {
    const gl = this.gl;
    for (const [name, [unit, id]] of Object.entries(samplers)) {
      const location = program.uniforms.get(name);
      if (location === null || location === undefined) continue;
      const texture = id === 'shadowAtlas' ? this.shadowTarget.texture : this.assets.texture(id);
      if (!texture) continue;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(location, unit);
    }
  }

  bindAttributes(program, attrs) {
    const gl = this.gl;
    for (const [name, attr] of Object.entries(attrs)) {
      const location = program.attribs.get(name);
      if (location === null || location === undefined) continue;
      if (attr.constant) {
        gl.disableVertexAttribArray(location);
        gl.vertexAttrib4fv(location, attr.constant);
        continue;
      }
      const buffer = this.assets.buffer(attr.buffer);
      if (!buffer) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, attr.size, attr.type, attr.normalized, attr.stride, attr.offset);
    }
  }

  drawPass(pass, overrides = {}, options = {}) {
    const gl = this.gl;
    const program = this.programs.get(pass.program);
    if (!program) return;
    this.bindTarget(pass.target);
    gl.useProgram(program.program);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(!!pass.depthWrite);
    if (pass.blend) {
      gl.enable(gl.BLEND);
      gl.blendFunc(pass.blend[0], pass.blend[1]);
    } else {
      gl.disable(gl.BLEND);
    }
    const viewport = options.viewport || (pass.target === 'screen' && !this.exactMode
      ? [0, 0, this.canvas.width, this.canvas.height]
      : pass.viewport);
    gl.viewport(...viewport);

    const uniforms = { ...pass.uniforms };
    for (const [name, value] of Object.entries(overrides)) {
      const base = pass.uniforms[name];
      if (base) uniforms[name] = { type: base.type, value };
      else if (value && typeof value === 'object' && 'type' in value && 'value' in value) uniforms[name] = value;
    }
    for (const [name, desc] of Object.entries(uniforms)) {
      this.setUniform(program, name, desc.type, desc.value);
    }
    this.bindSamplers(program, options.samplers || pass.samplers || {});
    this.bindAttributes(program, pass.attrs);

    const draws = options.draws || pass.draws || [];
    if (pass.attrs.point && pass.attrs.point.buffer === 'sceneV' && draws.some((draw) => draw[3])) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.assets.buffer('sceneI'));
    }
    for (const [mode, first, count, indexed] of draws) {
      if (indexed) gl.drawElements(mode, count, UNSIGNED_INT, first);
      else gl.drawArrays(mode, first, count);
    }
  }

  findPass(spec, program, target) {
    return spec.passes.find((pass) => pass.program === program && (!target || pass.target === target));
  }

  sunUniforms(dayTime) {
    const ray = normalize([1, 0.15 + 0.015 * Math.sin(dayTime * 0.022), -0.662 + 0.008 * Math.sin(dayTime * 0.019)]);
    const tangent = normalize([-ray[1], ray[0], 0]);
    const skyUp = [
      ray[1] * tangent[2] - ray[2] * tangent[1],
      ray[2] * tangent[0] - ray[0] * tangent[2],
      ray[0] * tangent[1] - ray[1] * tangent[0],
    ];
    return { ray, tangent, skyUp };
  }

  visibleClusterDraws(vp) {
    const planes = frustumPlanes(vp);
    const draws = [];
    let offset = 0;
    let runStart = -1;
    let runCount = 0;
    for (const cluster of this.assets.clusters) {
      const count = cluster[6];
      const min = [cluster[0] * 0.001, cluster[1] * 0.001, cluster[2] * 0.001];
      const max = [cluster[3] * 0.001, cluster[4] * 0.001, cluster[5] * 0.001];
      if (aabbInFrustum(planes, min, max)) {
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
    return draws;
  }

  selectProbes(camera) {
    const scored = this.assets.probes.map((probe) => {
      const delta = sub(probe.eye, camera.eye);
      const distance = Math.hypot(...delta);
      const direction = normalize(delta);
      const agreement = direction[0] * camera.forward[0] + direction[1] * camera.forward[1] + direction[2] * camera.forward[2];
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
    selected.forEach((probe, index) => {
      samplers[`photo${index}`] = [index, `probe${String(probe.index).padStart(2, '0')}`];
    });
    samplers.shadowMap = [6, 'shadowAtlas'];
    samplers.metric = [7, 'depthAtlas'];
    return samplers;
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

  isOverhead(t) {
    return (t >= 10.45 && t < 19.05) || (t >= 25.72 && t < 29.8);
  }

  resetNativeState() {
    const gl = this.gl;
    const vao = gl.getExtension('OES_vertex_array_object');
    if (vao) vao.bindVertexArrayOES(null);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.colorMask(true, true, true, true);
  }

  renderExact(name) {
    this.three?.syncState();
    this.resetNativeState();
    this.exactMode = true;
    const spec = this.assets.specs.get(name);
    if (!spec) throw new Error(`Unknown reference frame: ${name}`);
    const gl = this.gl;
    const screenColor = spec.overhead ? [0.075, 0.066, 0.055] : [0.45, 0.49, 0.51];
    this.clearTarget('shadowAtlas', [1, 1, 1]);
    for (const pass of spec.passes.filter((entry) => entry.target === 'shadowAtlas')) {
      if (pass.program !== 'sunCaster') this.clearShadowRegion(0, 2048, 512, 512);
      this.drawPass(pass);
    }
    this.clearTarget('screen', screenColor);
    for (const pass of spec.passes.filter((entry) => entry.target === 'screen')) {
      this.drawPass(pass);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  renderRuntime(camera, t, dayTime, options = {}) {
    if (this.three) return this.three.render(camera, t, dayTime, options);
    this.exactMode = false;
    const gl = this.gl;
    const stageName = this.stageForTime(t);
    const spec = this.assets.specs.get(stageName);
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

    if (options.forceShadow || dayTime - this.lastStaticShadowTime >= 2.8 || this.lastStaticShadowTime === -Infinity) {
      this.clearTarget('shadowAtlas', [1, 1, 1]);
      const sunPass = this.findPass(this.assets.specs.get('entrance'), 'sunCaster', 'shadowAtlas');
      this.drawPass(sunPass, sun, { draws: [[4, 0, this.assets.scene.indexCount, true]] });
      this.lastStaticShadowTime = dayTime;
    }

    const bookVisible = t < 13.8 || t > 35.4 || (t > 17 && t < 36.45);
    const tearWindows = [
      { second: 0, active: t > 10.7 && t < 17.9 },
      { second: 1, active: t > 25.4 && t < 32.7 },
    ];
    const dynamicShadows = [];
    if (bookVisible) {
      const folioPass = this.findPass(spec, 'folioCaster', 'shadowAtlas') || this.findPass(this.assets.specs.get('entrance'), 'folioCaster', 'shadowAtlas');
      dynamicShadows.push({
        pass: folioPass,
        overrides: {
          ...sun,
          time: t,
          eye: effectCamera.eye,
          camR: effectCamera.right,
          camU: effectCamera.up,
          camF: effectCamera.forward,
          widePass,
          reform,
        },
        draws: [[4, 0, widePass ? this.counts.shadowLeaves : 108, false]],
      });
    }
    for (const window of tearWindows) {
      if (!window.active) continue;
      const tearSpec = window.second === 0 ? this.assets.specs.get('unwind') : this.assets.specs.get('release');
      const tearPass = this.findPass(tearSpec, 'tearCaster', 'shadowAtlas');
      if (tearPass) dynamicShadows.push({ pass: tearPass, overrides: { ...sun, time: t, second: window.second }, draws: [[4, 0, this.counts.tears, false]] });
    }
    if (dynamicShadows.length) {
      this.clearShadowRegion(0, 2048, 512, 512);
      for (const shadow of dynamicShadows) this.drawPass(shadow.pass, shadow.overrides, { draws: shadow.draws });
    }

    const screenColor = overhead ? [0.075, 0.066, 0.055] : [0.45, 0.49, 0.51];
    this.clearTarget('screen', screenColor);
    const roomSamplers = options.stageProbes
      ? { ...roomPassTemplate.samplers }
      : overhead
        ? { ...roomPassTemplate.samplers }
        : this.dynamicProbeSamplers(selectedProbes);

    for (const pass of spec.passes.filter((entry) => entry.target === 'screen')) {
      const program = pass.program;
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
      const drawOptions = {};
      if (program === 'roomProgram') {
        drawOptions.draws = options.stageProbes ? roomPassTemplate.draws : this.visibleClusterDraws(camera.vp);
        drawOptions.samplers = roomSamplers;
      } else if (program === 'leavesProg') {
        drawOptions.draws = [[4, 0, this.counts.leaves, false]];
      } else if (program === 'shard') {
        drawOptions.draws = [[4, 0, this.counts.shards, false]];
      } else if (program === 'spark') {
        drawOptions.draws = [[0, 0, this.counts.dust, false]];
      } else if (program === 'daylightMotes') {
        drawOptions.draws = [[0, 0, this.counts.solarDust, false]];
      } else if (program === 'bookTear') {
        drawOptions.draws = [[4, 0, this.counts.tears, false]];
      } else if (program === 'haloMesh') {
        drawOptions.draws = [[5, 0, this.counts.halo, false]];
      }
      this.drawPass(pass, overrides, drawOptions);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  captureCrossfade() {
    if (this.three) return this.three.captureCrossfade();
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.crossfadeTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGB, gl.UNSIGNED_BYTE, this.canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    this.crossfadeStart = performance.now();
    this.crossfadeActive = true;
  }

  drawCrossfade(now = performance.now()) {
    if (this.three) return this.three.drawCrossfade(now);
    if (!this.crossfadeActive) return;
    const progress = clamp((now - this.crossfadeStart) / 340, 0, 1);
    if (progress >= 1) {
      this.crossfadeActive = false;
      return;
    }
    const gl = this.gl;
    const program = this.crossfadeProgram;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(program.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.crossfadeTexture);
    gl.uniform1i(program.uniforms.get('previousFrame'), 0);
    gl.uniform1f(program.uniforms.get('opacity'), 1 - smoothstep(0, 1, progress));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.crossfadeBuffer);
    const position = program.attribs.get('position');
    const texcoord = program.attribs.get('texcoord');
    gl.enableVertexAttribArray(position);
    gl.enableVertexAttribArray(texcoord);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 16, 0);
    gl.vertexAttribPointer(texcoord, 2, gl.FLOAT, false, 16, 8);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
  }

  pick(clientX, clientY, camera) {
    if (this.three) return this.three.pick(clientX, clientY, camera);
    this.resetNativeState();
    const gl = this.gl;
    const target = this.pickTarget;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
    gl.viewport(0, 0, target.width, target.height);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 1);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const roomPass = {
      target: 'screen',
      program: 'roomPick',
      viewport: [0, 0, target.width, target.height],
      blend: null,
      depthWrite: true,
      uniforms: { vp: { type: FLOAT_MAT4, value: camera.vp } },
      samplers: {},
      attrs: {
        point: { buffer: 'sceneV', size: 3, type: 5122, normalized: false, stride: 12, offset: 0 },
      },
      draws: this.visibleClusterDraws(camera.vp),
    };
    this.drawPass(roomPass, {}, { viewport: [0, 0, target.width, target.height] });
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
        eye: { type: FLOAT_VEC3, value: camera.eye },
        camR: { type: FLOAT_VEC3, value: camera.right },
        camU: { type: FLOAT_VEC3, value: camera.up },
        camF: { type: FLOAT_VEC3, value: camera.forward },
      },
      samplers: {},
      attrs: {
        point: { buffer: 'pickBox', size: 3, type: FLOAT, normalized: false, stride: 0, offset: 0 },
      },
      draws: [[4, 0, this.counts.pickBox, false]],
    };
    this.drawPass(bookPass, {}, { viewport: [0, 0, target.width, target.height] });

    const rect = this.canvas.getBoundingClientRect();
    const px = clamp(Math.floor((clientX - rect.left) / rect.width * target.width), 0, target.width - 1);
    const py = clamp(Math.floor((clientY - rect.top) / rect.height * target.height), 0, target.height - 1);
    const pixel = new Uint8Array(4);
    gl.readPixels(px, target.height - 1 - py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.three?.syncState();
    if (pixel[0] > 240 && pixel[2] > 240 && pixel[1] < 40) return { book: true, pixel };
    if (pixel[0] + pixel[1] + pixel[2] < 12) return { book: false, world: null, pixel };
    const world = [
      -4.5 + pixel[0] / 255 * 9.20,
      -6.6 + pixel[1] / 255 * 19.10,
      -0.25 + pixel[2] / 255 * 7.0,
    ];
    return { book: false, world, pixel };
  }
}
