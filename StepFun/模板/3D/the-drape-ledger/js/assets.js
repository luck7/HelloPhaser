const MAGIC_GZIP = [0x1f, 0x8b];

async function maybeGunzip(buffer) {
  const bytes = new Uint8Array(buffer, 0, Math.min(2, buffer.byteLength));
  if (bytes.length < 2 || bytes[0] !== MAGIC_GZIP[0] || bytes[1] !== MAGIC_GZIP[1]) return buffer;
  if (!('DecompressionStream' in window)) {
    throw new Error('This browser does not support gzip decompression. Please use a current Chromium, Edge, Firefox, or Safari build.');
  }
  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

async function fetchJSON(url) {
  const response = await fetch(url, { cache: 'force-cache' });
  if (!response.ok) throw new Error(`Unable to load ${url} (${response.status})`);
  return response.json();
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Unable to decode ${url}`));
    image.src = url;
  });
}

function columnMajorFromRows(rows) {
  const out = new Float32Array(16);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) out[col * 4 + row] = rows[row][col];
  }
  return out;
}

export class AssetManager {
  constructor(gl, root = 'assets/') {
    this.gl = gl;
    this.root = root;
    this.textures = new Map();
    this.images = new Map();
    this.buffers = new Map();
    this.bufferData = new Map();
    this.manifest = null;
    this.shaders = null;
    this.content = null;
    this.probes = null;
    this.clusters = null;
    this.specs = new Map();
    this.cameras = new Map();
    this.scene = null;
  }

  url(path) { return this.root + path; }

  async loadBinary(path) {
    const chunkUrl = (index) => this.url(`runtime/${path}.part-${index}.json`);
    const first = await fetchJSON(chunkUrl(0));
    const bytes = new Uint8Array(first.totalBytes);
    let offset = 0;
    for (let index = 0; index < first.totalParts; index++) {
      const part = index === 0 ? first : await fetchJSON(chunkUrl(index));
      const decoded = atob(part.base64);
      for (let i = 0; i < decoded.length; i++) bytes[offset + i] = decoded.charCodeAt(i);
      offset += decoded.length;
    }
    if (offset !== bytes.length) throw new Error(`Incomplete binary asset: ${path}`);
    return maybeGunzip(bytes.buffer);
  }

  async load(onProgress = () => {}) {
    const manifest = await fetchJSON(this.url('manifest.json'));
    this.manifest = manifest;
    onProgress('Reading the atelier records', 0.04);

    const [content, probes, clusters, shaders] = await Promise.all([
      fetchJSON(this.url('spec/content.json')),
      fetchJSON(this.url('light/probes.json')),
      fetchJSON(this.url('scene/clusters.json')),
      fetchJSON(this.url('runtime/shaders.json')),
    ]);
    this.content = content;
    this.shaders = shaders;
    this.probes = probes.map((probe, index) => ({
      index,
      eye: probe.eye,
      m: columnMajorFromRows(probe.m),
    }));
    this.clusters = clusters;

    const cameraNames = ['autoplay-960x600', 'book-to-entry', 'orbit', 'overhead'];
    await Promise.all(cameraNames.map(async (name) => {
      this.cameras.set(name, await fetchJSON(this.url(`cameras/${name}.json`)));
    }));

    const specNames = ['entrance', 'cover', 'unwind', 'assembly', 'release', 'burn', 'restore'];
    await Promise.all(specNames.map(async (name) => {
      this.specs.set(name, await fetchJSON(this.url(`spec/${name}.json`)));
    }));
    onProgress('Uploading the light probes', 0.16);

    const textureEntries = Object.entries(manifest.textures).filter(([, path]) => path);
    let completed = 0;
    await Promise.all(textureEntries.map(async ([id, path]) => {
      const texture = await this.createTexture(id, path);
      this.textures.set(id, texture);
      completed++;
      onProgress('Uploading the light probes', 0.16 + 0.46 * completed / textureEntries.length);
    }));

    onProgress('Building the room mesh', 0.66);
    await this.loadScene();
    onProgress('Preparing cloth, paper and dust', 0.82);

    const bufferNames = Object.keys(manifest.fxBuffers);
    completed = 0;
    await Promise.all(bufferNames.map(async (name) => {
      const data = await this.loadBinary(manifest.fxBuffers[name]);
      this.bufferData.set(name, new Float32Array(data));
      const buffer = this.gl.createBuffer();
      this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffer);
      this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(data), this.gl.STATIC_DRAW);
      this.buffers.set(name, buffer);
      completed++;
      onProgress('Preparing cloth, paper and dust', 0.82 + 0.16 * completed / bufferNames.length);
    }));

    onProgress('The atelier is ready', 1);
  }

  async createTexture(id, path) {
    const gl = this.gl;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    if (id === 'depthAtlas') {
      const data = await this.loadBinary(path);
      this.images.set(id, { data: new Uint8Array(data), width: 3072, height: 3840 });
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE_ALPHA, 3072, 3840, 0, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, new Uint8Array(data));
    } else {
      const image = await loadImage(this.url(path));
      this.images.set(id, image);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      const mipmapped = id === 'cover' || id === 'pages';
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmapped ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
      if (mipmapped) gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    return texture;
  }

  async loadScene() {
    const gl = this.gl;
    const data = await this.loadBinary('scene/atelier.mesh.gz');
    const header = new Uint32Array(data, 0, 2);
    const vertexCount = header[0];
    const indexCount = header[1];
    const vertexBytes = vertexCount * 12;
    const vertices = new Uint8Array(data, 8, vertexBytes);
    const indices = new Uint32Array(data, 8 + vertexBytes, indexCount);

    const vertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

    this.scene = {
      vertexCount,
      indexCount,
      vertexBuffer,
      indexBuffer,
      vertices,
      indices,
    };
    this.buffers.set('sceneV', vertexBuffer);
    this.buffers.set('sceneI', indexBuffer);
  }

  texture(id) { return this.textures.get(id) || null; }
  buffer(id) { return this.buffers.get(id) || null; }
}
